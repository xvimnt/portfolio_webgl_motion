import io
import os
import subprocess
import time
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

REF_CONFIG = {
    "es": {"audio_path": "/app/references/es/ref.wav", "text": ES_REF_TEXT},
    "en": {"audio_path": "/app/references/en/ref.wav", "text": EN_REF_TEXT},
    "fr": {"audio_path": "/app/references/fr/ref.wav", "text": FR_REF_TEXT},
}

image = (
    modal.Image.from_registry(
        "lmsysorg/sglang@sha256:a5e89fd879e37fe08dedf8f764c3a9af54a018350b5e316b73f4dea3942f1850"
    )
    .env(
        {
            "DEBIAN_FRONTEND": "noninteractive",
            "PYTHONUNBUFFERED": "1",
            "PYTORCH_CUDA_ALLOC_CONF": "expandable_segments:True",
            "FLASHINFER_WORKSPACE_BASE": "/root",
            "FLASHINFER_JIT_DEBUG": "0",
            "PATH": "/opt/sglang/bin:/usr/local/nvidia/bin:/usr/local/cuda/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
            "LD_LIBRARY_PATH": "/opt/sglang/lib/python3.12/site-packages/nvidia/nccl/lib:/usr/local/nvidia/lib:/usr/local/nvidia/lib64",
        }
    )
    .run_commands(
        "apt-get update && apt-get install -y --no-install-recommends sox && rm -rf /var/lib/apt/lists/*",
        "git clone --depth 1 https://github.com/sgl-project/sglang-omni.git /app/sglang-omni",
        "/opt/sglang/bin/python3 -c 'import tomllib; print(\"\\n\".join(tomllib.load(open(\"/app/sglang-omni/pyproject.toml\", \"rb\"))[\"tool\"][\"uv\"][\"override-dependencies\"]))' > /tmp/omni-overrides.txt && "
        "uv pip install --python /opt/sglang/bin/python3 --no-build-isolation --overrides /tmp/omni-overrides.txt -e /app/sglang-omni 'descript-audiotools==0.7.2' 'descript-audio-codec==1.0.0' 'fastapi[standard]' httpx numpy soundfile huggingface_hub && "
        "uv pip install --python /opt/sglang/bin/python3 --no-deps --reinstall 'flashinfer-python==0.7.7' && "
        "rm -f /tmp/omni-overrides.txt",
        "mkdir -p /app/checkpoints/s2-pro /app/references/es /app/references/en /app/references/fr",
        "cp /app/sglang-omni/examples/configs/s2pro_tts.yaml /app/s2pro_tts.yaml",
        "/opt/sglang/bin/python3 -c \"from huggingface_hub import snapshot_download; snapshot_download('fishaudio/s2-pro', local_dir='/app/checkpoints/s2-pro')\"",
        (
            "curl -fsSL 'https://raw.githubusercontent.com/xvimnt/portfolio_webgl_motion/main/public/sounds/xavi_voice_14s.wav' -o /app/references/es/ref.wav && "
            "curl -fsSL 'https://raw.githubusercontent.com/xvimnt/portfolio_webgl_motion/main/public/sounds/xavi_en_14s.wav' -o /app/references/en/ref.wav && "
            "curl -fsSL 'https://raw.githubusercontent.com/xvimnt/portfolio_webgl_motion/main/public/sounds/xavi_fr_14s.wav' -o /app/references/fr/ref.wav"
        ),
    )
    .workdir("/app")
)

SGL_OMNI_BASE = "http://127.0.0.1:8000"


@app.cls(
    image=image,
    gpu=["L4", "L40S"],
    max_containers=1,
    scaledown_window=60,
    timeout=300,
    startup_timeout=360,
    secrets=[modal.Secret.from_name("fish-speech-auth")],
)
class FishSpeechWorker:
    @modal.enter()
    def start_server(self):
        import urllib.request

        cmd = [
            "/opt/sglang/bin/sgl-omni",
            "serve",
            "--model-path",
            "/app/checkpoints/s2-pro",
            "--config",
            "/app/s2pro_tts.yaml",
            "--preprocessing.gpu",
            "null",
            "--preprocessing.total_reserve_bytes",
            "null",
            "--tts_engine.factory.enable_async_decode",
            "true",
            "--allowed-local-media-path",
            "/app/references",
            "--port",
            "8000",
        ]
        print("[sglang-omni-modal] Starting:", " ".join(cmd))
        self.proc = subprocess.Popen(cmd)

        deadline = time.time() + 300
        while time.time() < deadline:
            if self.proc.poll() is not None:
                raise RuntimeError(
                    f"sgl-omni exited early with code {self.proc.returncode}"
                )
            for probe in ("/health", "/v1/models"):
                try:
                    with urllib.request.urlopen(
                        f"{SGL_OMNI_BASE}{probe}", timeout=2
                    ) as resp:
                        if resp.status == 200:
                            print(f"[sglang-omni-modal] Ready via {probe}!")
                            return
                except Exception:
                    pass
            time.sleep(1.5)
        raise TimeoutError("Timed out waiting for sgl-omni server to become ready")

    @modal.exit()
    def stop_server(self):
        proc = getattr(self, "proc", None)
        if proc and proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()

    @modal.asgi_app()
    def web(self):
        from fastapi import FastAPI, Header, Request
        from fastapi.responses import JSONResponse, Response, StreamingResponse
        import httpx
        import numpy as np
        import soundfile as sf

        web_app = FastAPI()

        def _is_authorized(authorization: str | None) -> bool:
            expected = os.environ.get("TTS_API_KEY", "").strip()
            if not expected:
                return True
            token = (authorization or "").replace("Bearer ", "").strip()
            return token == expected

        def _build_payload(text: str, lang: str, response_format: str, stream: bool):
            ref = REF_CONFIG.get(lang, REF_CONFIG["es"])
            return {
                "model": "fishaudio/s2-pro",
                "voice": "default",
                "input": text,
                "references": [ref],
                "response_format": response_format,
                "stream": stream,
            }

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
                return JSONResponse(
                    {"status": "warm", "engine": "sglang-omni", "model": "fishaudio/s2-pro"}
                )
            text = str(body.get("text") or "").strip()
            if not text:
                return JSONResponse({"error": "Missing non-empty 'text'"}, status_code=400)
            lang = str(body.get("language") or "es").strip().lower()
            if lang not in REF_CONFIG:
                lang = "es"

            payload = _build_payload(text, lang, "wav", False)
            async with httpx.AsyncClient(timeout=120.0) as client:
                r = await client.post(f"{SGL_OMNI_BASE}/v1/audio/speech", json=payload)
            if r.status_code != 200:
                return JSONResponse(
                    {"error": f"sgl-omni error {r.status_code}: {r.text[:300]}"},
                    status_code=502,
                )

            # Peak-normalize WAV for consistent loud output without clipping
            try:
                audio_np, sr = sf.read(io.BytesIO(r.content), dtype="float32")
                if audio_np.ndim > 1:
                    audio_np = audio_np.mean(axis=1)
                peak = float(np.max(np.abs(audio_np))) if audio_np.size else 0.0
                if peak > 1e-4:
                    audio_np = np.clip(audio_np * min(0.88 / peak, 20.0), -1.0, 1.0)
                buf = io.BytesIO()
                sf.write(buf, audio_np, int(sr), format="WAV", subtype="PCM_16")
                return Response(content=buf.getvalue(), media_type="audio/wav")
            except Exception:
                return Response(content=r.content, media_type="audio/wav")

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
                return JSONResponse(
                    {"status": "warm", "engine": "sglang-omni", "model": "fishaudio/s2-pro"}
                )
            text = str(body.get("text") or "").strip()
            if not text:
                return JSONResponse({"error": "Missing non-empty 'text'"}, status_code=400)
            lang = str(body.get("language") or "es").strip().lower()
            if lang not in REF_CONFIG:
                lang = "es"

            payload = _build_payload(text, lang, "pcm", True)

            async def stream_gen():
                carry = b""
                async with httpx.AsyncClient(timeout=120.0) as client:
                    async with client.stream(
                        "POST", f"{SGL_OMNI_BASE}/v1/audio/speech", json=payload
                    ) as r:
                        if r.status_code != 200:
                            err = await r.aread()
                            print(f"[tts-stream] sgl-omni error {r.status_code}: {err[:200]}")
                            return
                        async for raw in r.aiter_bytes():
                            if not raw:
                                continue
                            data = carry + raw
                            if len(data) % 2 == 1:
                                carry = data[-1:]
                                data = data[:-1]
                            else:
                                carry = b""
                            if not data:
                                continue
                            samples = np.frombuffer(data, dtype="<i2").astype(np.float32)
                            boosted = np.clip(samples * 4.0, -32767.0, 32767.0).astype("<i2")
                            yield boosted.tobytes()

            return StreamingResponse(
                stream_gen(),
                media_type="application/octet-stream",
                headers={
                    "X-Sample-Rate": "44100",
                    "X-Engine": "sglang-omni",
                    "Cache-Control": "no-store",
                },
            )

        @web_app.get("/health")
        async def health():
            return {"status": "ok", "engine": "sglang-omni", "model": "fishaudio/s2-pro"}

        return web_app
