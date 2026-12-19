from functools import lru_cache

from fastapi import APIRouter
from fastapi.responses import JSONResponse, Response

from app.config import get_settings
from app.schemas.tts import TTSSpeakRequest
from app.services.tts_service import TTSService

router = APIRouter(prefix="/api/tts", tags=["tts"])


@lru_cache(maxsize=1)
def get_tts_service() -> TTSService:
    """Return cached 3-tier TTS service (YarnGPT live + RAM cache + static fallback)."""
    settings = get_settings()
    return TTSService(
        api_key=settings.yarngpt_api_key,
        voice_id=settings.yarngpt_voice_id,
        timeout_seconds=settings.yarngpt_timeout_seconds,
        demo_safe_mode=settings.demo_safe_mode,
        static_audio_dir=settings.static_audio_dir,
        disk_cache_dir=settings.tts_disk_cache_dir,
    )


@router.post("/speak")
async def speak_text(req: TTSSpeakRequest) -> Response:
    """Synthesize MP3 audio via YarnGPT or return static MP3 / web_speech fallback JSON."""
    service = get_tts_service()
    result = await service.synthesize(text=req.text, language=req.language)
    headers = {"X-TTS-Source": result.source}
    if result.audio_bytes is not None:
        return Response(
            content=result.audio_bytes,
            media_type="audio/mpeg",
            headers=headers,
        )
    return JSONResponse(
        content={"fallback": "web_speech"},
        status_code=200,
        headers=headers,
    )
