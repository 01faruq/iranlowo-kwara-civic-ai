import json
from functools import lru_cache

from fastapi import APIRouter, HTTPException, Request
from pydantic import ValidationError
from starlette.datastructures import UploadFile as StarletteUploadFile

from app.config import get_settings
from app.engines.eligibility import evaluate_eligibility
from app.routers.programs import get_program_registry
from app.schemas.eligibility import CitizenProfile, EligibilityMatchResponse
from app.schemas.intake import IntakeRequest, IntakeResponse, InteractionNotice
from app.schemas.scam import LanguageCode
from app.services.gemini_service import (
    FOLLOWUP_TEMPLATES,
    GeminiIntakeService,
    classify_intake_intent,
    compose_edge_case_prompt,
    compute_intake_progress,
    determine_next_missing_slot,
    list_missing_slots,
    select_single_followup_question,
)
from app.services.session_store import SessionState, SessionStore, merge_citizen_profile

MAX_AUDIO_BYTES = 10 * 1024 * 1024
MAX_INTAKE_TURNS = 6


def build_spoken_coaching_summary(
    profile: CitizenProfile,
    eligibility: EligibilityMatchResponse,
    language: LanguageCode,
) -> tuple[str, str, str | None]:
    """Deterministically compose a warm 2-3 sentence spoken coaching summary (₦0 FREE + gaps)."""
    if eligibility.abstained:
        en = (
            "I could not find a verified Kwara State program matching that claim. "
            "All official Kwara grants are ₦0 FREE — please check only kwarastate.gov.ng "
            "or kwassip.kwarastate.gov.ng."
        )
        localized = {
            "yo": (
                "Mi ò rí ètò ìjọba Kwara tó bá ìbéèrè yìí mu nínú àtòjọ gidi mà. "
                "Ọ̀fẹ́ ni gbogbo ìrànlọ́wọ́ ìjọba Kwara (₦0) — ẹ ṣàyẹ̀wò lórí "
                "kwarastate.gov.ng nìkan."
            ),
            "pcm": (
                "I no see any verified Kwara State program wey match dat claim. "
                "Real Kwara grant na ₦0 FREE — only check kwarastate.gov.ng."
            ),
            "en": en,
        }[language]
        clip_id = "abstain_01_unverified_en" if language == "en" else None
        return localized, en, clip_id

    matches_by_id = {m.program_id: m for m in eligibility.matches}
    kwassip = matches_by_id.get("kwassip_owo_isowo")
    ng_cares = matches_by_id.get("kwara_ng_cares_2")
    bursary = matches_by_id.get("kwara_bursary_2026")

    if (
        kwassip is not None
        and kwassip.match_status == "ELIGIBLE"
        and ng_cares is not None
        and ng_cares.match_status in ("ELIGIBLE", "CONDITIONAL")
    ):
        if profile.years_operating is not None:
            yrs = profile.years_operating
            years_txt = f"{int(yrs) if yrs.is_integer() else yrs}"
        else:
            years_txt = "3+"
        missing_kwasrra = profile.has_kwasrra_id is not True
        kwasrra_en = (
            " I also noticed you don't have KWASRRA yet — I'll add where to get it free "
            "into your pack."
            if missing_kwasrra
            else ""
        )
        en = (
            f"Thank you! I've checked Kwara's official rules. Two opportunities fit your business: "
            f"First, you qualify for KWASSIP Petty Trader Money. Second, Kwara was cleared for "
            f"NG-CARES 2.0 — registration hasn't opened yet, but you can prepare now since your "
            f"physical stall is {years_txt} years old. Both are ₦0 FREE!{kwasrra_en}"
        )
        if language == "yo":
            yo_years = "ọdún mẹ́rin" if profile.years_operating == 4 else f"ọdún {years_txt}"
            kwasrra_yo = (
                " Mo tún rí i pé ẹ ò tíì ní KWASRRA — màá fi ibi tí ẹ ti lè ṣe é lọ́fẹ̀ẹ́ "
                "kún àpò yín. Kí ni ẹ fẹ́ ká ṣe tẹ̀lé e?"
                if missing_kwasrra
                else " Kí ni ẹ fẹ́ ká ṣe tẹ̀lé e?"
            )
            yo = (
                "Ẹ ṣé púpọ̀ mà! Mo ti ṣàyẹ̀wò òfin ìjọba Kwara báyìí. Àwọn àǹfààní méjì ló bá "
                "iṣẹ́ yín mu: Àkọ́kọ́, ẹ yẹ fún KWASSIP Petty Trader Money. Èkejì, ìpínlẹ̀ Kwara "
                "ṣẹ̀ṣẹ̀ gba àṣẹ fún NG-CARES 2.0 — kò tíì ṣí fún ìforúkọsílẹ̀ síbẹ̀, ṣùgbọ́n ẹ ti lè "
                f"múra sílẹ̀ nítorí ṣọ́ọ̀bù yín ti pé {yo_years}. Ọ̀fẹ́ ni gbogbo rẹ̀, ₦0!{kwasrra_yo}"
            )
            clip_id = "04_match_coaching_yo" if missing_kwasrra else None
            return yo, en, clip_id
        if language == "pcm":
            kwasrra_pcm = (
                " I also see say you never get KWASRRA — I go add where you fit do am free "
                "inside your pack."
                if missing_kwasrra
                else ""
            )
            pcm = (
                "Thank you well well! I don check Kwara official rules. Two chance fit your "
                "hustle: First, you qualify for KWASSIP Petty Trader Money. Second, Kwara don get "
                "clearance for NG-CARES 2.0 — portal never open yet, but you fit prepare now "
                f"because your shop don reach {years_txt} years. Both na ₦0 FREE!{kwasrra_pcm}"
            )
            return pcm, en, "sola_02_match_coaching_pcm"
        return en, en, None

    if (
        profile.is_online_only is True
        and ng_cares is not None
        and ng_cares.match_status == "INELIGIBLE"
    ):
        en = (
            "Thank you for sharing honestly! Under Kwara's official NG-CARES 2.0 rules, "
            "online-only businesses without a physical shop are strictly excluded, even with "
            "CAC registration. However, you still qualify to apply for KWASSIP Kwapreneur "
            "Artisan Grant using a written business summary, and registration is ₦0 FREE!"
        )
        localized = {
            "yo": (
                "Ẹ ṣé fún òótọ́ yín mà! Lábẹ́ òfin NG-CARES 2.0, òwò lórí ayélujára nìkan láìní "
                "ṣọ́ọ̀bù gidi kò wọlé. Ṣùgbọ́n ẹ lè lo KWASSIP Kwapreneur Artisan Grant — ₦0 ọ̀fẹ́ ni!"
            ),
            "pcm": (
                "Thank you say you talk true! Under NG-CARES 2.0 rules, online-only business "
                "wey no get physical shop no fit enter. But you still fit apply for KWASSIP "
                "Kwapreneur Artisan Grant — na ₦0 FREE!"
            ),
            "en": en,
        }[language]
        clip_id = "amina_01_online_rule_trap_en" if language == "en" else None
        return localized, en, clip_id

    if bursary is not None and bursary.match_status == "CLOSED_WAITLIST":
        en = (
            "I checked the official Kwara Bursary rules: the 2025/2026 cycle CLOSED on "
            "November 16, 2026. Do not pay anyone claiming it is open. Registration is ₦0 FREE — "
            "get your KWASRRA SSID ready now ahead of the next official cycle."
        )
        localized = {
            "yo": (
                "Mo ti ṣàyẹ̀wò òfin Kwara Bursary: ìforúkọsílẹ̀ ọdún 2026 ti TÌ ní "
                "November 16, 2026 mà. Ẹ má sanwó fún ẹnikẹ́ni; ₦0 ọ̀fẹ́ ni gbogbo rẹ̀. "
                "Ẹ mú KWASRRA SSID yín sílẹ̀ fún ìgbà míràn."
            ),
            "pcm": (
                "I check Kwara Bursary rules: 2025/2026 portal don CLOSE since November 16, 2026. "
                "No pay anybody — na ₦0 FREE. Ready your KWASRRA SSID for next cycle."
            ),
            "en": en,
        }[language]
        clip_id = "ibrahim_01_bursary_closed_en" if language == "en" else None
        return localized, en, clip_id

    positive = [m for m in eligibility.matches if m.match_status in ("ELIGIBLE", "CONDITIONAL")]
    if positive:
        names = ", ".join(m.program_name for m in positive[:2])
        missing_kwasrra = profile.has_kwasrra_id is not True
        gap_en = (
            " Note: register for your free KWASRRA Resident ID as a key prerequisite."
            if missing_kwasrra
            else ""
        )
        en = (
            f"I've checked Kwara's official rules. You have {len(positive)} relevant option(s): "
            f"{names}. Official applications are ₦0 FREE.{gap_en}"
        )
        localized = {
            "yo": (
                f"Ẹ ṣé mà! Mo ti ṣàyẹ̀wò òfin ìjọba Kwara. Àǹfààní {len(positive)} ló bá yín mu: "
                f"{names}. Ọ̀fẹ́ ni gbogbo rẹ̀ (₦0)!"
                + (" Ẹ rántí láti ṣe KWASRRA ID lọ́fẹ̀ẹ́." if missing_kwasrra else "")
            ),
            "pcm": (
                f"I don check Kwara rules! {len(positive)} option fit you: {names}. "
                "Everything na ₦0 FREE!"
                + (" Ready your free KWASRRA ID too." if missing_kwasrra else "")
            ),
            "en": en,
        }[language]
        return localized, en, None

    en = (
        "Based on Kwara's official rules, you do not currently meet the eligibility requirements "
        "for these schemes. Remember: never pay agents — verify updates only on kwarastate.gov.ng."
    )
    localized = {
        "yo": (
            "Gẹ́gẹ́ bí òfin ìjọba Kwara, ẹ ò tíì bá àwọn ìlànà ètò yìí mu lọ́wọ́lọ́wọ́ mà. "
            "Ẹ má sanwó fún ẹnikẹ́ni — ẹ ṣàyẹ̀wò ìkéde lórí kwarastate.gov.ng nìkan."
        ),
        "pcm": (
            "Based on Kwara official rules, your profile never qualify for these schemes now. "
            "No pay any agent — only check kwarastate.gov.ng for official updates."
        ),
        "en": en,
    }[language]
    return localized, en, None


def _clip_id_for_followup(
    slot: str,
    language: LanguageCode,
    profile: CitizenProfile | None = None,
) -> str | None:
    if language == "yo":
        if slot == "shop_and_years":
            if profile is not None and profile.locality == "Oja Oba":
                return "02_ask_shop_years_yo"
            return "yo_ask_shop_and_years"
        if slot == "docs_owned":
            if profile is not None and profile.years_operating == 4.0:
                return "03_ask_docs_yo"
            return "yo_ask_docs_owned"
        yo_slot_map = {
            "citizen_type": "yo_ask_citizen_type",
            "location_lga": "yo_ask_location_lga",
            "has_physical_shop": "yo_ask_physical_shop",
            "years_operating": "yo_ask_years_operating",
            "has_nin": "yo_ask_nin",
            "has_bank_account": "yo_ask_bank_account",
            "has_kwasrra_id": "yo_ask_kwasrra_id",
            "is_kwara_indigene": "yo_ask_indigene",
            "is_tertiary_student": "yo_ask_tertiary",
            "is_government_owned_institution": "yo_ask_gov_school",
        }
        return yo_slot_map.get(slot)
    if language == "pcm" and slot == "docs_owned":
        return "sola_01_ask_docs_pcm"
    return None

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
                raw_mime = audio_file.content_type or "audio/webm"
                audio_mime_type = raw_mime.split(";", 1)[0].strip().lower() or "audio/webm"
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
    last_asked_slot = existing_session.last_asked_slot if existing_session else None

    try:
        result = await gemini_service.extract_intake(
            session_id=req.session_id,
            language=req.language,
            text=text_input or None,
            audio_bytes=audio_bytes,
            audio_mime_type=audio_mime_type,
            existing_profile=existing_profile,
            turn_count=current_turn_count,
            last_asked_slot=last_asked_slot,
        )
    finally:
        audio_bytes = None

    intent = classify_intake_intent(
        text=result.extraction.transcript,
        updates=result.extraction.profile_updates,
        existing_profile=existing_profile,
        registry=registry,
        gemini_intent=result.extraction.intent_classification,
    )

    # Edge-case turns: do NOT burn turn_count or overwrite extracted profile slots
    if intent in ("unclear_audio", "scam_suspicion", "out_of_context", "greeting_only"):
        active_missing_slots = list_missing_slots(existing_profile, registry)
        active_missing_slot = (
            determine_next_missing_slot(existing_profile, registry) or "citizen_type"
        )
        intake_step, intake_total_steps = compute_intake_progress(existing_profile, registry)
        edge_q_loc, edge_q_en, edge_replies, _ = compose_edge_case_prompt(
            intent=intent,
            missing_slot=active_missing_slot,
            language=req.language,
        )
        store.save_session(
            SessionState(
                session_id=req.session_id,
                language=req.language,
                profile=existing_profile,
                turn_count=current_turn_count,
                last_asked_slot=active_missing_slot,
            )
        )
        notice_map: dict[str, InteractionNotice] = {
            "unclear_audio": "unclear_audio",
            "scam_suspicion": "scam_redirect",
            "out_of_context": "out_of_context",
            "greeting_only": "greeting",
        }
        edge_clip_id: str | None = None
        if req.language == "yo":
            if intent == "unclear_audio":
                edge_clip_id = "yo_edge_unclear_audio"
            elif intent == "scam_suspicion":
                edge_clip_id = "yo_edge_scam_redirect"
            elif intent == "out_of_context":
                edge_clip_id = (
                    "yo_edge_out_of_context"
                    if existing_profile.citizen_type is None
                    else _clip_id_for_followup(active_missing_slot, req.language, existing_profile)
                )
            elif intent == "greeting_only":
                edge_clip_id = _clip_id_for_followup(
                    active_missing_slot, req.language, existing_profile
                )
        return IntakeResponse(
            session_id=req.session_id,
            transcript=result.extraction.transcript,
            extracted_profile=existing_profile,
            status="NEEDS_MORE_INFO",
            next_question_localized=edge_q_loc,
            next_question_english=edge_q_en,
            quick_replies=edge_replies,
            audio_url=None,
            matches=[],
            demo_fallback_used=result.demo_fallback_used,
            english_gloss=edge_q_en,
            audio_clip_id=edge_clip_id,
            missing_slots=active_missing_slots,
            interaction_notice=notice_map[intent],
            next_missing_slot=active_missing_slot,
            intake_step=intake_step,
            intake_total_steps=intake_total_steps,
        )

    merged_profile = merge_citizen_profile(
        existing_profile,
        result.extraction.profile_updates.model_dump(exclude_none=True),
    )
    next_turn_count = current_turn_count + 1
    missing_slots = list_missing_slots(merged_profile, registry)
    missing_slot = determine_next_missing_slot(merged_profile, registry)
    intake_step, intake_total_steps = compute_intake_progress(merged_profile, registry)

    should_complete = missing_slot is None or (
        next_turn_count >= MAX_INTAKE_TURNS and merged_profile.citizen_type is not None
    )
    saved_state = store.save_session(
        SessionState(
            session_id=req.session_id,
            language=req.language,
            profile=merged_profile,
            turn_count=next_turn_count,
            last_asked_slot=None if should_complete else missing_slot,
        )
    )

    if should_complete:
        eligibility = evaluate_eligibility(saved_state.profile, registry)
        coaching_loc, coaching_en, coaching_clip_id = build_spoken_coaching_summary(
            saved_state.profile,
            eligibility,
            req.language,
        )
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
            english_gloss=coaching_en,
            spoken_summary_localized=coaching_loc,
            spoken_summary_english=coaching_en,
            audio_clip_id=coaching_clip_id,
            missing_slots=[],
            interaction_notice="ok",
            next_missing_slot=None,
            intake_step=intake_total_steps,
            intake_total_steps=intake_total_steps,
        )

    assert missing_slot is not None
    next_q_loc, next_q_en, quick_replies = select_single_followup_question(
        missing_slot=missing_slot,
        language=req.language,
        gemini_localized=result.extraction.next_question_localized,
        gemini_english=result.extraction.next_question_english,
        gemini_quick_replies=result.extraction.quick_replies,
    )
    # Only attach a pre-cached clip ID when displayed text matches the template wording
    # (or legacy audio_url fixture); otherwise let live YarnGPT speak the exact text.
    template = FOLLOWUP_TEMPLATES.get(missing_slot, FOLLOWUP_TEMPLATES["has_kwasrra_id"])
    template_loc = str(template.get(req.language) or template["en"]).strip()
    uses_template = next_q_loc.strip() == template_loc
    clip_id = (
        _clip_id_for_followup(missing_slot, req.language, saved_state.profile)
        if uses_template
        else None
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
        english_gloss=next_q_en,
        audio_clip_id=clip_id,
        missing_slots=missing_slots,
        interaction_notice="ok",
        next_missing_slot=missing_slot,
        intake_step=intake_step,
        intake_total_steps=intake_total_steps,
    )
