import io
import os
import traceback
import modal

app = modal.App("fish-speech-xavi")

ES_REF_TEXT = (
    "Hola, estoy grabando esta muestra para entrenar un modelo con mi voz natural. "
    "¿Te has fijado en cómo cambia el ritmo cuando contamos una historia? "
    "El martes 14 de octubre a las nueve y media de la mañana"
)
EN_REF_TEXT = (
    "Hello, I am recording this audio sample to capture the natural tone and rhythm "
    "of my voice. Have you ever noticed how differently we speak when we ask a "
    "question versus when we tell an exciting story?"
)
FR_REF_TEXT = (
    "Bonjour, j'enregistre cet échantillon audio afin de capturer le timbre naturel "
    "et la mélodie de ma voix. Avez-vous déjà remarqué à quel point notre intonation change"
)

image = (
    modal.Image.from_registry(
        "pytorch/pytorch:2.5.1-cuda12.4-cudnn9-runtime",
        add_python="3.11",
    )
    .apt_install(
        "git",
        "ffmpeg",
        "libsndfile1",
        "portaudio19-dev",
        "build-essential",
        "curl",
        "ca-certificates",
    )
    .env(
        {
            "DEBIAN_FRONTEND": "noninteractive",
            "PYTHONUNBUFFERED": "1",
            "HF_HUB_ENABLE_HF_TRANSFER": "1",
        }
    )
    .run_commands(
        "git clone --depth 1 https://github.com/fishaudio/fish-speech.git /app/fish-speech",
        "cd /app/fish-speech && pip install --no-cache-dir -e . && pip install --no-cache-dir 'fastapi[standard]' huggingface_hub hf_transfer soundfile numpy",
        "cd /app/fish-speech && python3 -c \"from huggingface_hub import snapshot_download; snapshot_download('fishaudio/s2-pro', local_dir='checkpoints/s2-pro')\"",
        (
            "mkdir -p /app/fish-speech/references/es /app/fish-speech/references/en /app/fish-speech/references/fr && "
            "curl -fsSL 'https://raw.githubusercontent.com/xvimnt/portfolio_webgl_motion/main/public/sounds/xavi_voice_14s.wav' -o /app/fish-speech/references/es/ref.wav && "
            "curl -fsSL 'https://raw.githubusercontent.com/xvimnt/portfolio_webgl_motion/main/public/sounds/xavi_en_14s.wav' -o /app/fish-speech/references/en/ref.wav && "
            "curl -fsSL 'https://raw.githubusercontent.com/xvimnt/portfolio_webgl_motion/main/public/sounds/xavi_fr_14s.wav' -o /app/fish-speech/references/fr/ref.wav && "
            f"printf '%s' \"{ES_REF_TEXT}\" > /app/fish-speech/references/es/ref.lab && "
            f"printf '%s' \"{EN_REF_TEXT}\" > /app/fish-speech/references/en/ref.lab && "
            f"printf '%s' \"{FR_REF_TEXT}\" > /app/fish-speech/references/fr/ref.lab"
        ),
    )
    .workdir("/app/fish-speech")
)

SUPPORTED_LANGS = ("es", "en", "fr")


def _normalize_audio(audio_np, np):
    arr = np.asarray(audio_np, dtype=np.float32)
    if arr.ndim > 1:
        arr = arr.mean(axis=0)
    peak = float(np.max(np.abs(arr))) if arr.size else 0.0
    if peak > 1e-4:
        gain = min(0.88 / peak, 20.0)
        arr = arr * gain
    return np.clip(arr, -1.0, 1.0)


@app.cls(
    image=image,
    gpu=["L4", "A10G"],
    max_containers=1,
    scaledown_window=60,
    timeout=300,
    secrets=[modal.Secret.from_name("fish-speech-auth")],
)
class FishSpeechWorker:
    @modal.enter()
    def load_models(self):
        import torch
        from fish_speech.inference_engine import TTSInferenceEngine
        from fish_speech.models.dac.inference import load_model as load_decoder_model
        from fish_speech.models.text2semantic.inference import (
            launch_thread_safe_queue,
            resolve_codec_path,
        )

        os.chdir("/app/fish-speech")
        os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")
        device = "cuda" if torch.cuda.is_available() else "cpu"
        if device == "cuda":
            precision = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
        else:
            precision = torch.float32
        checkpoint_dir = "checkpoints/s2-pro"
        codec_path = resolve_codec_path(checkpoint_dir, None)
        print(
            f"[fish-s2-pro-modal] Loading on device={device}, precision={precision}, codec={codec_path}"
        )

        llama_queue = launch_thread_safe_queue(
            checkpoint_path=checkpoint_dir,
            device=device,
            precision=precision,
            compile=False,
        )
        decoder_model = load_decoder_model(
            config_name="modded_dac_vq",
            checkpoint_path=codec_path,
            device=device,
        )
        self.sample_rate = int(
            getattr(
                decoder_model,
                "sample_rate",
                getattr(getattr(decoder_model, "spec_transform", None), "sample_rate", 44100),
            )
        )
        self.engine = TTSInferenceEngine(
            llama_queue=llama_queue,
            decoder_model=decoder_model,
            precision=precision,
            compile=False,
            model_family="s2",
        )

        with torch.inference_mode():
            for lang in SUPPORTED_LANGS:
                self.engine.load_by_id(lang, "on")
                if device == "cuda":
                    torch.cuda.empty_cache()
                print(f"[fish-s2-pro-modal] Cached speaker reference: {lang}")

    @modal.asgi_app()
    def web(self):
        from fastapi import FastAPI, Header, Request
        from fastapi.responses import JSONResponse, Response, StreamingResponse
        import numpy as np
        import soundfile as sf
        from fish_speech.utils.schema import ServeTTSRequest

        web_app = FastAPI()

        def _is_authorized(authorization: str | None) -> bool:
            expected = os.environ.get("TTS_API_KEY", "").strip()
            if not expected:
                return True
            token = (authorization or "").replace("Bearer ", "").strip()
            return token == expected

        @web_app.post("/")
        @web_app.post("/tts")
        async def tts(request: Request, authorization: str | None = Header(default=None)):
            if not _is_authorized(authorization):
                return JSONResponse({"error": "Unauthorized"}, status_code=401)

            try:
                body = await request.json()
            except Exception:
                body = {}

            if body.get("warmup"):
                return JSONResponse({"status": "warm", "model": "fishaudio/s2-pro"})

            text = str(body.get("text") or "").strip()
            if not text:
                return JSONResponse({"error": "Missing non-empty 'text'"}, status_code=400)

            lang = str(body.get("language") or "es").strip().lower()
            if lang not in SUPPORTED_LANGS:
                lang = "es"

            try:
                req = ServeTTSRequest(
                    text=text,
                    reference_id=lang,
                    use_memory_cache="on",
                    chunk_length=200,
                    max_new_tokens=1024,
                    top_p=0.8,
                    repetition_penalty=1.1,
                    temperature=0.8,
                    format="wav",
                    streaming=False,
                )

                final_audio = None
                last_error = None
                for result in self.engine.inference(req):
                    if result.code == "final" and result.audio is not None:
                        final_audio = result.audio
                    elif result.code == "error" and result.error is not None:
                        last_error = result.error

                if final_audio is None:
                    return JSONResponse(
                        {"error": str(last_error or "No audio generated")},
                        status_code=500,
                    )

                sample_rate, audio_np = final_audio
                arr = _normalize_audio(audio_np, np)
                buf = io.BytesIO()
                sf.write(buf, arr, int(sample_rate), format="WAV", subtype="PCM_16")
                return Response(content=buf.getvalue(), media_type="audio/wav")
            except Exception as exc:
                traceback.print_exc()
                return JSONResponse({"error": str(exc)}, status_code=500)

        @web_app.post("/tts-stream")
        async def tts_stream(
            request: Request, authorization: str | None = Header(default=None)
        ):
            if not _is_authorized(authorization):
                return JSONResponse({"error": "Unauthorized"}, status_code=401)

            try:
                body = await request.json()
            except Exception:
                body = {}

            if body.get("warmup"):
                return JSONResponse({"status": "warm", "model": "fishaudio/s2-pro"})

            text = str(body.get("text") or "").strip()
            if not text:
                return JSONResponse({"error": "Missing non-empty 'text'"}, status_code=400)

            lang = str(body.get("language") or "es").strip().lower()
            if lang not in SUPPORTED_LANGS:
                lang = "es"

            req = ServeTTSRequest(
                text=text,
                reference_id=lang,
                use_memory_cache="on",
                chunk_length=80,
                max_new_tokens=1024,
                top_p=0.8,
                repetition_penalty=1.1,
                temperature=0.8,
                format="wav",
                streaming=True,
            )

            def pcm_generator():
                try:
                    for result in self.engine.inference(req):
                        if result.code == "segment" and result.audio is not None:
                            _sr, audio_np = result.audio
                            arr = _normalize_audio(audio_np, np)
                            pcm = (arr * 32767.0).astype("<i2")
                            yield pcm.tobytes()
                        elif result.code == "error" and result.error is not None:
                            print(f"[tts-stream] inference error: {result.error}")
                            break
                except Exception:
                    traceback.print_exc()

            return StreamingResponse(
                pcm_generator(),
                media_type="application/octet-stream",
                headers={
                    "X-Sample-Rate": str(self.sample_rate),
                    "Cache-Control": "no-store",
                },
            )

        @web_app.get("/health")
        async def health():
            return {"status": "ok", "model": "fishaudio/s2-pro"}

        return web_app
