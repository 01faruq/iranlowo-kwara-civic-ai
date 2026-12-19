from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.programs import ProgramStatus

MatchStatus = Literal["ELIGIBLE", "CONDITIONAL", "CLOSED_WAITLIST", "INELIGIBLE"]


class CitizenProfile(BaseModel):
    """Structured citizen profile evaluated deterministically against Kwara programs."""

    model_config = ConfigDict(extra="forbid")

    citizen_type: str | None = None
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
    as_of_date: date | None = None
    # Additive guided-intake slots (non-PII metadata only)
    business_type: str | None = None
    locality: str | None = None
    docs_owned: list[str] = Field(default_factory=list)
    missing_docs: list[str] = Field(default_factory=list)
    funding_goal: str | None = None


class ProgramMatch(BaseModel):
    """Deterministic eligibility evaluation result for a single verified program."""

    model_config = ConfigDict(extra="forbid")

    program_id: str
    program_name: str
    program_status: ProgramStatus
    status_note: str
    match_status: MatchStatus
    passed_rules: list[str] = Field(default_factory=list)
    failed_rules: list[str] = Field(default_factory=list)
    missing_prerequisites: list[str] = Field(default_factory=list)
    official_urls: list[str]
    fee_ngn: Literal[0] = 0
    last_verified: date
    required_documents: list[str] = Field(default_factory=list)


class EligibilityMatchResponse(BaseModel):
    """Response contract for POST /api/eligibility/match."""

    model_config = ConfigDict(extra="forbid")

    matches: list[ProgramMatch] = Field(default_factory=list)
    abstained: bool = False
    abstention_reason: str | None = None
    recommended_program_ids: list[str] = Field(default_factory=list)
    official_fallback_urls: list[str] = Field(default_factory=list)
    evaluated_on: date
