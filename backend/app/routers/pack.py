from functools import lru_cache

from fastapi import APIRouter, HTTPException

from app.config import get_settings
from app.engines.pack_builder import (
    build_official_urls,
    build_readiness_checklist,
    build_whatsapp_share_text,
)
from app.routers import intake as intake_router
from app.routers.programs import get_program_registry
from app.schemas.eligibility import CitizenProfile
from app.schemas.pack import PackGenerateRequest, PackGenerateResponse
from app.services.gemini_service import GeminiIntakeService, _extract_slot_updates_rule_based
from app.services.session_store import merge_citizen_profile

router = APIRouter(prefix="/api/pack", tags=["pack"])


@lru_cache(maxsize=1)
def get_gemini_service() -> GeminiIntakeService:
    """Return cached Gemini 2.5 Flash service for oral-to-formal summary drafting."""
    settings = get_settings()
    return GeminiIntakeService(
        api_key=settings.gemini_api_key,
        model=settings.gemini_model,
        timeout_seconds=settings.gemini_timeout_seconds,
        demo_safe_mode=settings.demo_safe_mode,
        demo_fixtures_path=settings.demo_fixtures_path,
    )


@router.post("/generate", response_model=PackGenerateResponse)
async def generate_readiness_pack(req: PackGenerateRequest) -> PackGenerateResponse:
    """Generate a grounded formal English summary, checklist, official URLs, and WhatsApp text."""
    registry = get_program_registry()
    program = next((p for p in registry.programs if p.id == req.program_id), None)
    if program is None:
        raise HTTPException(status_code=404, detail=f"Program '{req.program_id}' not found")

    session_store = intake_router.get_session_store()
    existing_session = session_store.get_session(req.session_id)
    base_profile = existing_session.profile if existing_session else CitizenProfile()
    story_updates = _extract_slot_updates_rule_based(req.oral_story, base_profile)
    update_dict = story_updates.model_dump(exclude_none=True)

    # Sync non-PII boolean flags from in-memory Doc Check metadata
    doc_flag_map = {
        "shop_photo": "has_shop_photo",
        "rent_receipt": "has_rent_or_utility_receipt",
        "utility_bill": "has_rent_or_utility_receipt",
        "nin_slip": "has_nin",
        "kwasrra_id": "has_kwasrra_id",
        "business_plan": "has_business_plan",
        "admission_letter": "has_admission_letter",
    }
    for doc_type in req.verified_doc_types:
        flag_name = doc_flag_map.get(doc_type.strip().lower())
        if flag_name is not None:
            update_dict[flag_name] = True

    effective_goal = (
        req.funding_goal.strip()
        if req.funding_goal and req.funding_goal.strip()
        else base_profile.funding_goal
    )
    if effective_goal:
        update_dict["funding_goal"] = effective_goal

    merged_profile = merge_citizen_profile(base_profile, update_dict)

    gemini_service = get_gemini_service()
    summary_result = await gemini_service.generate_formal_summary(
        oral_story=req.oral_story,
        program=program,
        language=req.language,
        funding_goal=effective_goal,
    )

    official_urls = build_official_urls(program, merged_profile, registry)
    checklist = build_readiness_checklist(program, merged_profile)
    whatsapp_share_text = build_whatsapp_share_text(
        program=program,
        formal_english_summary=summary_result.formal_english_summary,
        checklist=checklist,
        official_urls=official_urls,
    )

    return PackGenerateResponse(
        session_id=req.session_id,
        program_id=program.id,
        program_name=program.name,
        formal_english_summary=summary_result.formal_english_summary,
        checklist=checklist,
        official_urls=official_urls,
        whatsapp_share_text=whatsapp_share_text,
        demo_fallback_used=summary_result.demo_fallback_used,
    )
