from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.scam import LanguageCode


class TTSSpeakRequest(BaseModel):
    """Request contract for POST /api/tts/speak."""

    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=2000)
    language: LanguageCode = "en"

    @field_validator("text")
    @classmethod
    def validate_non_blank_text(cls, value: str) -> str:
        """Reject whitespace-only speech synthesis text."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("text must not be blank.")
        return cleaned
