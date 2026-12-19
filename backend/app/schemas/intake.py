from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.eligibility import CitizenProfile, ProgramMatch
from app.schemas.scam import LanguageCode

IntakeStatus = Literal["NEEDS_MORE_INFO", "COMPLETE"]

IntentClassification = Literal[
    "civic_intake",
    "greeting_only",
    "out_of_context",
    "scam_suspicion",
    "unclear_audio",
]

InteractionNotice = Literal[
    "ok",
    "greeting",
    "out_of_context",
    "unclear_audio",
    "scam_redirect",
]

CitizenTypeLiteral = Literal[
    "trader",
    "petty_trader",
    "artisan",
    "baker",
    "msme_owner",
    "farmer",
    "student",
    "widow",
    "elderly",
    "youth_entrepreneur",
    "resident",
]


class IntakeRequest(BaseModel):
    """Request payload for POST /api/voice/intake."""

    model_config = ConfigDict(extra="forbid")

    session_id: str = Field(min_length=1, max_length=128)
    language: LanguageCode = "en"
    text: str | None = None


class ProfileSlotUpdate(BaseModel):
    """Strict non-PII slot subset extracted from citizen speech or text."""

    model_config = ConfigDict(extra="forbid")

    citizen_type: CitizenTypeLiteral | None = None
    state_of_residence: str | None = None
    location_lga: str | None = None
    is_kwara_resident: bool | None = None
    is_kwara_indigene: bool | None = None
    has_physical_shop: bool | None = None
    is_online_only: bool | None = None
    years_operating: float | None = Field(default=None, ge=0)
    has_cac: bool | None = None
    has_smedan_or_state_reg: bool | None = None
    staff_count: int | None = Field(default=None, ge=0)
    has_nin: bool | None = None
    has_bank_account: bool | None = None
    has_kwasrra_id: bool | None = None
    has_business_plan: bool | None = None
    is_tertiary_student: bool | None = None
    is_government_owned_institution: bool | None = None
    has_admission_letter: bool | None = None
    prior_ng_cares_beneficiary: bool | None = None
    has_shop_photo: bool | None = None
    has_rent_or_utility_receipt: bool | None = None
    requested_program_query: str | None = None
    business_type: str | None = None
    locality: str | None = None
    docs_owned: list[str] | None = None
    missing_docs: list[str] | None = None
    funding_goal: str | None = None


class GeminiIntakeExtraction(BaseModel):
    """Structured Gemini 2.5 Flash response_schema for voice/text intake."""

    model_config = ConfigDict(extra="forbid")

    transcript: str
    intent_classification: IntentClassification = "civic_intake"
    profile_updates: ProfileSlotUpdate = Field(default_factory=ProfileSlotUpdate)
    next_question_localized: str | None = None
    next_question_english: str | None = None
    quick_replies: list[str] = Field(default_factory=list)


class IntakeResponse(BaseModel):
    """Response contract for POST /api/voice/intake."""

    model_config = ConfigDict(extra="forbid")

    session_id: str
    transcript: str
    extracted_profile: CitizenProfile
    status: IntakeStatus
    next_question_localized: str | None = None
    next_question_english: str | None = None
    quick_replies: list[str] = Field(default_factory=list)
    audio_url: str | None = None
    matches: list[ProgramMatch] = Field(default_factory=list)
    abstained: bool = False
    abstention_reason: str | None = None
    recommended_program_ids: list[str] = Field(default_factory=list)
    official_fallback_urls: list[str] = Field(default_factory=list)
    demo_fallback_used: bool = False
    english_gloss: str | None = None
    spoken_summary_localized: str | None = None
    spoken_summary_english: str | None = None
    audio_clip_id: str | None = None
    missing_slots: list[str] = Field(default_factory=list)
    interaction_notice: InteractionNotice = "ok"
    next_missing_slot: str | None = None
    intake_step: int = 1
    intake_total_steps: int = 4
