import hashlib
import logging
import uuid
from collections import OrderedDict
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import httpx

from app.schemas.scam import LanguageCode

logger = logging.getLogger(__name__)

YARNGPT_STREAMING_URL = "https://api.yarngpt.ai/api/v1/streaming/conversation"
MAX_TTS_CACHE_ENTRIES = 128

TTSSource = Literal[
    "yarngpt_live",
    "memory_cache",
    "disk_cache",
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
    """Match core demo prompts across yo/pcm/en to pre-cached static MP3 clips."""
    lowered = " ".join(text.lower().split())

    if language == "en":
        english_pack_rules: tuple[tuple[tuple[str, ...], str], ...] = (
            (
                ("2025/2026 kwara state bursary closed on november 16, 2026", "bursary rules"),
                "english/ibrahim_01_bursary_closed_en.mp3",
            ),
            (
                ("hidden bit.ly shortener", "closed kwara bursary is still open"),
                "english/ibrahim_02_scam_bursary_en.mp3",
            ),
            (
                ("surname mismatch", "musa ibrahim balogun"),
                "english/ibrahim_03_doc_mismatch_en.mp3",
            ),
            (
                ("bursary waitlist readiness pack",),
                "english/ibrahim_04_pack_waitlist_en.mp3",
            ),
            (
                ("online-only businesses without a physical shop", "strictly excluded"),
                "english/amina_01_online_rule_trap_en.mp3",
            ),
            (
                ("zero-id loan", "no official program matching"),
                "english/abstain_01_unverified_en.mp3",
            ),
        )
        for tokens, rel_path in english_pack_rules:
            if any(tok in lowered for tok in tokens):
                return rel_path
        return None

    if language == "pcm":
        pidgin_pack_rules: tuple[tuple[tuple[str, ...], str], ...] = (
            (
                ("tailoring workshop at mandate market", "which papers you get right now"),
                "pidgin/sola_01_ask_docs_pcm.mp3",
            ),
            (
                ("kwapreneur artisan grant", "tailoring work"),
                "pidgin/sola_02_match_coaching_pcm.mp3",
            ),
            (
                ("mandate market tailor pack don ready",),
                "pidgin/sola_03_pack_ready_pcm.mp3",
            ),
        )
        for tokens, rel_path in pidgin_pack_rules:
            if any(tok in lowered for tok in tokens):
                return rel_path
        return None

    # Persistent Yorùbá intake & edge-case prompt pack (under static_audio_dir/yoruba/prompts/)
    yoruba_prompt_rules: tuple[tuple[tuple[str, ...], str], ...] = (
        (("iṣẹ́ wo ni ẹ ń ṣe", "oníṣòwò, oníṣẹ́-ọwọ́"), "yoruba/prompts/ask_occupation_yo.mp3"),
        (("ìjọba ìbílẹ̀ (lga) wo",), "yoruba/prompts/ask_location_yo.mp3"),
        (
            ("ṣé ẹ ní ṣọ́ọ̀bù tàbí ibi ìtajà gidi, àti pé ọdún mélòó",),
            "yoruba/prompts/ask_shop_years_generic_yo.mp3",
        ),
        (
            ("ibi ìtajà gidi tí ènìyàn lè rí ní ojúkòró",),
            "yoruba/prompts/ask_physical_shop_yo.mp3",
        ),
        (
            ("ọdún mélòó ni ẹ ti ń ṣe iṣẹ́ tàbí òwò yìí",),
            "yoruba/prompts/ask_years_operating_yo.mp3",
        ),
        (
            ("níní ṣọ́ọ̀bù gidi ṣe pàtàkì gan-an",),
            "yoruba/prompts/ask_docs_generic_yo.mp3",
        ),
        (("káàdì ìdánimọ̀ orílẹ̀-èdè (nin)",), "yoruba/prompts/ask_nin_yo.mp3"),
        (("àkáǹtì báǹkì ti ara yín",), "yoruba/prompts/ask_bank_account_yo.mp3"),
        (
            ("káàdì ìforúkọsílẹ̀ olùgbé ìpínlẹ̀ kwara (kwasrra id)",),
            "yoruba/prompts/ask_kwasrra_yo.mp3",
        ),
        (("ọmọ bíbí ìpínlẹ̀ kwara",), "yoruba/prompts/ask_indigene_yo.mp3"),
        (("akẹ́kọ̀ọ́ ilé-ẹ̀kọ́ gíga ni yín",), "yoruba/prompts/ask_tertiary_yo.mp3"),
        (("ilé-ẹ̀kọ́ gíga ìjọba àpapọ̀",), "yoruba/prompts/ask_gov_school_yo.mp3"),
        (
            ("ẹ má bínú mà! ìrànlọ́wọ́ ń ṣàyẹ̀wò",),
            "yoruba/prompts/edge_out_of_context_yo.mp3",
        ),
        (("mi ò gbọ́ ohùn yín dáadáa",), "yoruba/prompts/edge_unclear_audio_yo.mp3"),
        (
            ("ẹ jọ̀wọ́ ẹ ṣàyẹ̀wò líǹkì tàbí ìfiránṣẹ́ yìí nínú scam shield",),
            "yoruba/prompts/edge_scam_redirect_yo.mp3",
        ),
    )
    for tokens, rel_path in yoruba_prompt_rules:
        if any(tok in lowered for tok in tokens):
            return rel_path

    # New 9-clip Iya Oloja stage pack (under static_audio_dir/yoruba/)
    yoruba_pack_rules: tuple[tuple[tuple[str, ...], str], ...] = (
        (("ẹ káàsán mà", "ẹ káàbọ̀ sí ìrànlọ́wọ́"), "yoruba/01_welcome_yo.mp3"),
        (("ẹ kú iṣẹ́ mà", "ibi ìtajà gidi"), "yoruba/02_ask_shop_years_yo.mp3"),
        (("ó dára púpọ̀ mà", "àwọn ìwé wo ni ẹ ní"), "yoruba/03_ask_docs_yo.mp3"),
        (
            ("àwọn àǹfààní méjì ló bá", "kwassip petty trader money"),
            "yoruba/04_match_coaching_yo.mp3",
        ),
        (("ewu ni mà", "ẹ má san owó kankan rárá"), "yoruba/05_scam_danger_yo.mp3"),
        (("kò ṣe kedere díẹ̀", "lọ síbi ìmọ́lẹ̀ níta"), "yoruba/06_doc_blurry_yo.mp3"),
        (("mọ́ gaara", "pa á rẹ́ kúrò nínú ẹ̀rọ"), "yoruba/07_doc_clear_yo.mp3"),
        (("ìbéèrè ìkẹyìn mà", "kí ni ẹ óò fi ṣe lórí iṣẹ́"), "yoruba/08_ask_goal_yo.mp3"),
        (("àpò ìbéèrè yín", "my pack — ti ṣetán"), "yoruba/09_pack_ready_yo.mp3"),
    )
    for tokens, rel_path in yoruba_pack_rules:
        if any(tok in lowered for tok in tokens):
            return rel_path

    # Legacy 2-clip static backups (directly under static_audio_dir/)
    if any(token in lowered for token in ("jìbìtì", "jibiti", "scam", "ẹ ṣọ́ra", "e sora")):
        return "scam_alert_yo.mp3"
    if any(token in lowered for token in ("kwasrra", "káàdì", "kaadi", "olùgbé")):
        return "mama_q_kwasrra_yo.mp3"
    return None


class TTSService:
    """3-tier resilient TTS: YarnGPT live + LRU RAM cache + static MP3 + Web Speech fallback."""

    def __init__(
        self,
        *,
        api_key: str,
        voice_id: str = "",
        timeout_seconds: float = 4.5,
        demo_safe_mode: bool = False,
        static_audio_dir: Path,
        disk_cache_dir: Path | None = None,
        max_cache_entries: int = MAX_TTS_CACHE_ENTRIES,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.api_key = api_key
        self.voice_id = voice_id
        self.timeout_seconds = timeout_seconds
        self.demo_safe_mode = demo_safe_mode
        self.static_audio_dir = static_audio_dir
        self.disk_cache_dir = disk_cache_dir
        self.max_cache_entries = max(1, max_cache_entries)
        self._transport = transport
        self._cache: OrderedDict[tuple[LanguageCode, str, str], bytes] = OrderedDict()

    def _disk_cache_path(self, key: tuple[LanguageCode, str, str]) -> Path | None:
        if self.disk_cache_dir is None:
            return None
        language, voice_slug, digest = key
        cleaned_voice = "".join(ch for ch in voice_slug if ch.isalnum() or ch in ("-", "_"))
        safe_voice = cleaned_voice or "default"
        return self.disk_cache_dir / f"{language}_{safe_voice}_{digest[:16]}.mp3"

    def _disk_cache_get(self, key: tuple[LanguageCode, str, str]) -> bytes | None:
        path = self._disk_cache_path(key)
        if path is None or not path.is_file():
            return None
        try:
            data = path.read_bytes()
            return data if data else None
        except OSError:
            return None

    def _disk_cache_put(self, key: tuple[LanguageCode, str, str], audio_bytes: bytes) -> None:
        path = self._disk_cache_path(key)
        if path is None or not audio_bytes:
            return
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            tmp_path = path.with_suffix(f".{uuid.uuid4().hex[:8]}.tmp")
            tmp_path.write_bytes(audio_bytes)
            tmp_path.replace(path)
        except OSError as exc:
            logger.warning("Failed to persist TTS disk cache (%s).", type(exc).__name__)

    def _cache_key(self, text: str, language: LanguageCode) -> tuple[LanguageCode, str, str]:
        normalized = " ".join(text.strip().lower().split())
        digest = hashlib.sha256(normalized.encode("utf-8")).hexdigest()
        return (language, self.voice_id.strip().lower(), digest)

    def _cache_put(self, key: tuple[LanguageCode, str, str], audio_bytes: bytes) -> None:
        self._cache[key] = audio_bytes
        self._cache.move_to_end(key)
        while len(self._cache) > self.max_cache_entries:
            self._cache.popitem(last=False)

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
            # If a new yoruba/*.mp3 clip isn't generated yet, check legacy fallback clips
            lowered = text.lower()
            fallback_candidates: list[str] = []
            if any(token in lowered for token in ("jìbìtì", "jibiti", "scam", "ẹ ṣọ́ra")):
                fallback_candidates.append("scam_alert_yo.mp3")
            if "ibi ìtajà gidi" in lowered or "ṣọ́ọ̀bù tàbí ibi ìtajà" in lowered:
                fallback_candidates.append("yoruba/02_ask_shop_years_yo.mp3")
            if "níní ṣọ́ọ̀bù gidi" in lowered:
                fallback_candidates.append("yoruba/03_ask_docs_yo.mp3")
            if any(token in lowered for token in ("kwasrra", "káàdì", "kaadi", "olùgbé")):
                fallback_candidates.append("mama_q_kwasrra_yo.mp3")
            for legacy_rel in fallback_candidates:
                legacy = self.static_audio_dir / legacy_rel
                if legacy.is_file():
                    data = legacy.read_bytes()
                    if data:
                        return TTSResult(
                            audio_bytes=data,
                            source="static_backup",
                            static_filename=legacy_rel,
                        )
        return TTSResult(audio_bytes=None, source="web_speech_fallback")

    async def synthesize(self, *, text: str, language: LanguageCode) -> TTSResult:
        """Synthesize MP3 audio via YarnGPT or gracefully fall back offline."""
        cleaned = text.strip()
        cache_key = self._cache_key(cleaned, language)

        cached = self._cache.get(cache_key)
        if cached is not None:
            self._cache.move_to_end(cache_key)
            return TTSResult(audio_bytes=cached, source="memory_cache")

        disk_cached = self._disk_cache_get(cache_key)
        if disk_cached is not None:
            self._cache_put(cache_key, disk_cached)
            return TTSResult(audio_bytes=disk_cached, source="disk_cache")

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
                self._cache_put(cache_key, response.content)
                self._disk_cache_put(cache_key, response.content)
                return TTSResult(audio_bytes=response.content, source="yarngpt_live")

            if response.status_code == 402:
                logger.warning("YarnGPT TTS credits exhausted (HTTP 402); falling back silently.")
            elif response.status_code >= 500:
                logger.warning(
                    "YarnGPT TTS upstream error (HTTP %s); falling back silently.",
                    response.status_code,
                )
            else:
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
