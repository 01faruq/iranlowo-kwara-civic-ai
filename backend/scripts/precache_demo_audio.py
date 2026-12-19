"""Pre-cache core Yorùbá demo MP3 clips into frontend/public/audio/ via YarnGPT.

Run from backend/:
    uv run python scripts/precache_demo_audio.py
"""

import asyncio
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config import get_settings  # noqa: E402
from app.services.tts_service import TTSService  # noqa: E402

DEMO_CLIPS: list[tuple[str, str]] = [
    (
        "mama_q_kwasrra_yo.mp3",
        "Ẹ ṣé gan-an Mama! Ìbéèrè kan ṣoṣo kù: Ṣé ẹ ti ní káàdì ìforúkọsílẹ̀ olùgbé "
        "Ìpínlẹ̀ Kwara (KWASRRA ID)?",
    ),
    (
        "scam_alert_yo.mp3",
        "Ẹ ṣọ́ra! Èyí jẹ́ jìbìtì. Ẹ má tẹ link yìí, ẹ má sanwó kankan, ẹ má sì fi "
        "BVN tàbí PIN yín ránṣẹ́. Ọ̀fẹ́ ni gbogbo ìrànlọ́wọ́ ìjọba Kwara.",
    ),
]


async def main() -> int:
    settings = get_settings()
    output_dir = settings.static_audio_dir
    output_dir.mkdir(parents=True, exist_ok=True)

    if not settings.yarngpt_api_key.strip():
        print("ERROR: YARNGPT_API_KEY is not configured in .env.", file=sys.stderr)
        return 1

    voice_id = settings.yarngpt_voice_id.strip() or "adaora"
    service = TTSService(
        api_key=settings.yarngpt_api_key,
        voice_id=voice_id,
        timeout_seconds=settings.yarngpt_timeout_seconds,
        demo_safe_mode=False,
        static_audio_dir=output_dir,
    )

    generated = 0
    for filename, text in DEMO_CLIPS:
        result = await service.synthesize(text=text, language="yo")
        if result.audio_bytes is not None and result.source == "yarngpt_live":
            target = output_dir / filename
            target.write_bytes(result.audio_bytes)
            print(f"OK: Saved {target} ({len(result.audio_bytes)} bytes)")
            generated += 1
        else:
            print(
                f"WARN: Failed to generate live YarnGPT audio for {filename} "
                f"(source={result.source})",
                file=sys.stderr,
            )

    return 0 if generated == len(DEMO_CLIPS) else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
