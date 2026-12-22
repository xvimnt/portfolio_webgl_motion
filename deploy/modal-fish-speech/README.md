# Fish Audio S2-Pro Voice Worker (Modal + SGLang-Omni)

Serverless TTS worker powering Spanish (`es`), English (`en`), and French (`fr`) voice cloning for the portfolio avatar.

- **Active app:** `modal_app.py` (`sglang-omni==0.3.0`, `fishaudio/s2-pro`, `SM89` `L4` / `L40S`, `max_containers=1`, `scaledown_window=120`)
- **Legacy backup:** `modal_app_legacy.py`
- **Auto-deploy:** `.github/workflows/deploy-modal.yml` (runs on changes under `deploy/modal-fish-speech/**`)

## Required GitHub Actions Secrets
- `MODAL_TOKEN_ID`
- `MODAL_TOKEN_SECRET`
