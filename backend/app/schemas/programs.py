from datetime import date
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ProgramStatus = Literal["OPEN", "PERIODIC_CYCLES", "PREPARING_OPENING", "CLOSED"]
ProgramCategory = Literal[
    "trader_support",
    "youth_artisan_grant",
    "msme_grant",
    "education_bursary",
    "civic_id_prerequisite",
]


class LocalizedSummary(BaseModel):
    """Verified program summary in English, Yorùbá, and Nigerian Pidgin."""

    model_config = ConfigDict(extra="forbid")

    en: str = Field(min_length=1)
    yo: str = Field(min_length=1)
    pcm: str = Field(min_length=1)


class ProgramRules(BaseModel):
    """Deterministic eligibility rule metadata for a Kwara State program."""

    model_config = ConfigDict(extra="forbid")

    allowed_citizen_types: list[str] = Field(min_length=1)
    requires_kwara_residency: bool
    requires_kwara_indigene: bool
    requires_physical_location: bool
    min_years_informal: int = Field(ge=0)
    min_years_formal_cac: int = Field(ge=0)
    requires_cac: bool
    requires_nin: bool
    requires_bank_account: bool
    requires_kwasrra_id: bool
    recommended_kwasrra_id: bool
    requires_business_plan: bool
    requires_tertiary_enrollment: bool
    excludes_online_only: bool = False
    excludes_prior_ng_cares_beneficiary: bool = False
    requires_government_owned_institution: bool = False


class Program(BaseModel):
    """Verified Kwara State civic program entry from data/kwara_programs.json."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    short_name: str = Field(min_length=1)
    agency: str = Field(min_length=1)
    category: ProgramCategory
    status: ProgramStatus
    status_note: str = Field(min_length=1)
    application_deadline: date | None = None
    fee_ngn: Literal[0]
    official_urls: list[str] = Field(min_length=1)
    official_office: str = Field(min_length=1)
    official_email: str | None = None
    last_verified: date
    rules: ProgramRules
    required_documents: list[str] = Field(min_length=1)
    localized_summary: LocalizedSummary

    @field_validator("official_urls")
    @classmethod
    def validate_https_urls(cls, urls: list[str]) -> list[str]:
        """Ensure every official portal URL uses HTTPS with a valid host."""
        for url in urls:
            parsed = urlparse(url)
            if parsed.scheme != "https" or not parsed.netloc:
                raise ValueError(f"Official URL must use https:// with a valid host: {url!r}")
        return urls


class ProgramRegistry(BaseModel):
    """Top-level verified Kwara State programs registry."""

    model_config = ConfigDict(extra="forbid")

    schema_version: str = Field(min_length=1)
    last_registry_audit: date
    state: str = Field(min_length=1)
    disclaimer: str = Field(min_length=1)
    programs: list[Program] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_unique_program_ids(self) -> "ProgramRegistry":
        """Ensure program IDs are unique across the registry."""
        seen: set[str] = set()
        for program in self.programs:
            if program.id in seen:
                raise ValueError(f"Duplicate program id found: {program.id!r}")
            seen.add(program.id)
        return self


class HealthResponse(BaseModel):
    """Contract for GET /api/health."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["ok"] = "ok"
    programs_loaded: int = Field(ge=0)
    demo_safe_mode: bool
    eval_last_pass_rate: str | None = None


def load_program_registry(path: Path) -> ProgramRegistry:
    """Load and strictly validate data/kwara_programs.json from disk."""
    raw_json = path.read_text(encoding="utf-8")
    return ProgramRegistry.model_validate_json(raw_json)
