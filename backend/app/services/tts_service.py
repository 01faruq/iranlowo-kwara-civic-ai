import hashlib
import logging
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import httpx

from app.schemas.scam import LanguageCode

logger = logging.getLogger(__name__)

YARNGPT_STREAMING_URL = "https://api.yarngpt.ai/api/v1/streaming/conversation"

TTSSource = Literal[
    "yarngpt_live",
    "memory_cache",
    "static_backup",
    "web_speech_fallback",
]


@dataclass(frozen=True)
class TTSResult:
    """Result of 3-tier TTS synthesis (live YarnGPT -> static MP3 -> Web Speech fallback)."""

    audio_bytes: bytes | None
    source: TTSSource
    static_filename: str | None = None


def match_static_backup_filename(text: str, language: LanguageCode) -> str | None:
    """Match core Yorùbá demo prompts to pre-cached static MP3 clips."""
    if language != "yo":
        return None
    lowered = text.lower()
    if any(token in lowered for token in ("jìbìtì", "jibiti", "scam", "ẹ ṣọ́ra", "e sora")):
        return "scam_alert_yo.mp3"
    if any(token in lowered for token in ("kwasrra", "káàdì", "kaadi", "olùgbé")):
        return "mama_q_kwasrra_yo.mp3"
    return None


class TTSService:
    """3-tier resilient TTS service: YarnGPT live + RAM cache + static MP3 + Web Speech fallback."""

    def __init__(
        self,
        *,
        api_key: str,
        voice_id: str = "",
        timeout_seconds: float = 12.0,
        demo_safe_mode: bool = False,
        static_audio_dir: Path,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.api_key = api_key
        self.voice_id = voice_id
        self.timeout_seconds = timeout_seconds
        self.demo_safe_mode = demo_safe_mode
        self.static_audio_dir = static_audio_dir
        self._transport = transport
        self._cache: dict[tuple[LanguageCode, str], bytes] = {}

    def _cache_key(self, text: str, language: LanguageCode) -> tuple[LanguageCode, str]:
        digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
        return (language, digest)

    def _try_static_backup(self, text: str, language: LanguageCode) -> TTSResult:
        filename = match_static_backup_filename(text, language)
        if filename is not None:
            candidate = self.static_audio_dir / filename
            if candidate.is_file():
                data = candidate.read_bytes()
                if data:
                    return TTSResult(
                        audio_bytes=data,
                        source="static_backup",
                        static_filename=filename,
                    )
        return TTSResult(audio_bytes=None, source="web_speech_fallback")

    async def synthesize(self, *, text: str, language: LanguageCode) -> TTSResult:
        """Synthesize MP3 audio via YarnGPT or gracefully fall back offline."""
        cleaned = text.strip()
        cache_key = self._cache_key(cleaned, language)

        cached = self._cache.get(cache_key)
        if cached is not None:
            return TTSResult(audio_bytes=cached, source="memory_cache")

        if self.demo_safe_mode or not self.api_key.strip():
            return self._try_static_backup(cleaned, language)

        payload: dict[str, str] = {
            "text": cleaned,
            "output_format": "mp3",
        }
        if self.voice_id.strip():
            payload["voice"] = self.voice_id.strip()

        headers = {
            "Authorization": f"Bearer {self.api_key.strip()}",
            "Idempotency-Key": str(uuid.uuid4()),
            "Content-Type": "application/json",
        }

        try:
            async with httpx.AsyncClient(
                timeout=self.timeout_seconds,
                transport=self._transport,
            ) as client:
                response = await client.post(
                    YARNGPT_STREAMING_URL,
                    headers=headers,
                    json=payload,
                )

            content_type = response.headers.get("content-type", "").lower()
            if (
                response.status_code == 200
                and response.content
                and "application/json" not in content_type
            ):
                self._cache[cache_key] = response.content
                return TTSResult(audio_bytes=response.content, source="yarngpt_live")

            logger.warning(
                "YarnGPT TTS returned non-audio status=%s content_type=%s; falling back.",
                response.status_code,
                content_type,
            )
        except Exception as exc:
            logger.warning(
                "YarnGPT TTS request failed (%s); falling back to static/web_speech.",
                type(exc).__name__,
            )

        return self._try_static_backup(cleaned, language)
