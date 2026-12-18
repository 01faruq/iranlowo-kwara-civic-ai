import json
from functools import lru_cache

from fastapi import APIRouter, HTTPException, Request
from pydantic import ValidationError
from starlette.datastructures import UploadFile as StarletteUploadFile

from app.config import get_settings
from app.engines.eligibility import evaluate_eligibility
from app.routers.programs import get_program_registry
from app.schemas.eligibility import CitizenProfile
from app.schemas.intake import IntakeRequest, IntakeResponse
from app.services.gemini_service import (
    GeminiIntakeService,
    determine_next_missing_slot,
    select_single_followup_question,
)
from app.services.session_store import SessionState, SessionStore, merge_citizen_profile

MAX_AUDIO_BYTES = 10 * 1024 * 1024
MAX_INTAKE_TURNS = 6

router = APIRouter(prefix="/api/voice", tags=["intake"])


@lru_cache(maxsize=1)
def get_session_store() -> SessionStore:
    """Return cached ephemeral SQLite session store."""
    settings = get_settings()
    return SessionStore(settings.session_db_path)


@lru_cache(maxsize=1)
def get_gemini_service() -> GeminiIntakeService:
    """Return cached Gemini 2.5 Flash intake service."""
    settings = get_settings()
    return GeminiIntakeService(
        api_key=settings.gemini_api_key,
        model=settings.gemini_model,
        timeout_seconds=settings.gemini_timeout_seconds,
        demo_safe_mode=settings.demo_safe_mode,
        demo_fixtures_path=settings.demo_fixtures_path,
    )


@router.post("/intake", response_model=IntakeResponse)
async def voice_or_text_intake(request: Request) -> IntakeResponse:
    """Process Yorùbá, Pidgin, or English voice/text intake and hand off to eligibility."""
    content_type = request.headers.get("content-type", "").lower()
    audio_bytes: bytes | None = None
    audio_mime_type: str | None = None

    if "multipart/form-data" in content_type or "application/x-www-form-urlencoded" in content_type:
        form = await request.form()
        raw_session_id = form.get("session_id")
        raw_language = form.get("language", "en")
        raw_text = form.get("text")
        audio_file = form.get("audio")

        try:
            req = IntakeRequest.model_validate(
                {
                    "session_id": raw_session_id if isinstance(raw_session_id, str) else "",
                    "language": raw_language if isinstance(raw_language, str) else "en",
                    "text": raw_text if isinstance(raw_text, str) else None,
                }
            )
        except ValidationError as exc:
            raise HTTPException(status_code=422, detail=exc.errors()) from exc

        if isinstance(audio_file, StarletteUploadFile):
            raw_bytes = await audio_file.read()
            if len(raw_bytes) > MAX_AUDIO_BYTES:
                raise HTTPException(
                    status_code=422,
                    detail="Audio file exceeds maximum size of 10 MB.",
                )
            if raw_bytes:
                audio_bytes = raw_bytes
                audio_mime_type = audio_file.content_type or "audio/webm"
    else:
        try:
            payload = await request.json()
        except (json.JSONDecodeError, ValueError) as exc:
            raise HTTPException(status_code=422, detail="Invalid JSON payload.") from exc

        try:
            req = IntakeRequest.model_validate(payload)
        except ValidationError as exc:
            raise HTTPException(status_code=422, detail=exc.errors()) from exc

    text_input = req.text.strip() if req.text else ""
    if not text_input and not audio_bytes:
        raise HTTPException(
            status_code=422,
            detail="Provide non-empty 'text' or a non-empty 'audio' upload.",
        )

    store = get_session_store()
    gemini_service = get_gemini_service()
    registry = get_program_registry()

    existing_session = store.get_session(req.session_id)
    existing_profile = existing_session.profile if existing_session else CitizenProfile()
    current_turn_count = existing_session.turn_count if existing_session else 0

    try:
        result = await gemini_service.extract_intake(
            session_id=req.session_id,
            language=req.language,
            text=text_input or None,
            audio_bytes=audio_bytes,
            audio_mime_type=audio_mime_type,
            existing_profile=existing_profile,
            turn_count=current_turn_count,
        )
    finally:
        audio_bytes = None

    merged_profile = merge_citizen_profile(
        existing_profile,
        result.extraction.profile_updates.model_dump(exclude_none=True),
    )
    next_turn_count = current_turn_count + 1
    saved_state = store.save_session(
        SessionState(
            session_id=req.session_id,
            language=req.language,
            profile=merged_profile,
            turn_count=next_turn_count,
        )
    )

    missing_slot = determine_next_missing_slot(saved_state.profile, registry)
    if missing_slot is None or next_turn_count >= MAX_INTAKE_TURNS:
        eligibility = evaluate_eligibility(saved_state.profile, registry)
        return IntakeResponse(
            session_id=req.session_id,
            transcript=result.extraction.transcript,
            extracted_profile=saved_state.profile,
            status="COMPLETE",
            next_question_localized=None,
            next_question_english=None,
            quick_replies=[],
            audio_url=None,
            matches=eligibility.matches,
            abstained=eligibility.abstained,
            abstention_reason=eligibility.abstention_reason,
            recommended_program_ids=eligibility.recommended_program_ids,
            official_fallback_urls=eligibility.official_fallback_urls,
            demo_fallback_used=result.demo_fallback_used,
        )

    next_q_loc, next_q_en, quick_replies = select_single_followup_question(
        missing_slot=missing_slot,
        language=req.language,
        gemini_localized=result.extraction.next_question_localized,
        gemini_english=result.extraction.next_question_english,
        gemini_quick_replies=result.extraction.quick_replies,
    )
    return IntakeResponse(
        session_id=req.session_id,
        transcript=result.extraction.transcript,
        extracted_profile=saved_state.profile,
        status="NEEDS_MORE_INFO",
        next_question_localized=next_q_loc,
        next_question_english=next_q_en,
        quick_replies=quick_replies,
        audio_url=result.audio_url,
        matches=[],
        demo_fallback_used=result.demo_fallback_used,
    )
