from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.scam import LanguageCode

ChecklistStatus = Literal["READY", "ACTION_NEEDED", "WAITLIST"]


class ChecklistItem(BaseModel):
    """Single deterministic readiness checklist entry."""

    model_config = ConfigDict(extra="forbid")

    item: str = Field(min_length=1)
    status: ChecklistStatus
    action_step: str = Field(min_length=1)


class GeminiFormalSummary(BaseModel):
    """Strict Gemini 2.5 Flash response_schema for oral-to-formal English summary."""

    model_config = ConfigDict(extra="forbid")

    formal_english_summary: str = Field(min_length=1)


class PackGenerateRequest(BaseModel):
    """Request contract for POST /api/pack/generate."""

    model_config = ConfigDict(extra="forbid")

    session_id: str = Field(min_length=1, max_length=128)
    program_id: str = Field(min_length=1, max_length=128)
    oral_story: str = Field(min_length=1, max_length=4000)
    language: LanguageCode = "en"
    funding_goal: str | None = Field(default=None, max_length=1000)
    verified_doc_types: list[str] = Field(default_factory=list)

    @field_validator("oral_story")
    @classmethod
    def validate_non_blank_story(cls, value: str) -> str:
        """Reject whitespace-only oral stories."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("oral_story must not be blank.")
        return cleaned


class PackGenerateResponse(BaseModel):
    """Response contract for POST /api/pack/generate."""

    model_config = ConfigDict(extra="forbid")

    session_id: str
    program_id: str
    program_name: str
    formal_english_summary: str
    checklist: list[ChecklistItem]
    official_urls: list[str]
    whatsapp_share_text: str
    demo_fallback_used: bool = False
