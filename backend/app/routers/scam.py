import json
from datetime import date
from functools import lru_cache

from fastapi import APIRouter, HTTPException, Request
from pydantic import ValidationError
from starlette.datastructures import UploadFile as StarletteUploadFile

from app.config import get_settings
from app.engines.scam_shield import analyze_scam_message
from app.schemas.scam import (
    ScamCheckRequest,
    ScamCheckResponse,
    ScamRulesConfig,
    load_scam_rules,
)

MAX_FLYER_BYTES = 5 * 1024 * 1024

router = APIRouter(prefix="/api/scam", tags=["scam"])


@lru_cache(maxsize=1)
def get_scam_rules() -> ScamRulesConfig:
    """Load and cache deterministic scam rules from data/scam_rules.json."""
    settings = get_settings()
    return load_scam_rules(settings.scam_rules_data_path)


def extract_text_from_flyer_image(
    image_bytes: bytes, content_type: str | None = None
) -> str:
    """In-memory OCR hook for flyer images (implemented in T4/T5; zero disk persistence)."""
    _ = (image_bytes, content_type)
    return ""


@router.post("/check", response_model=ScamCheckResponse)
async def check_scam(request: Request) -> ScamCheckResponse:
    """Check a message or uploaded flyer for fraud, phishing, and fake Kwara links."""
    content_type = request.headers.get("content-type", "").lower()
    flyer_extracted_text = ""
    has_non_empty_flyer = False

    if "multipart/form-data" in content_type or "application/x-www-form-urlencoded" in content_type:
        form = await request.form()
        raw_message = form.get("message_text")
        raw_language = form.get("language", "en")
        raw_as_of_date = form.get("as_of_date")
        flyer_file = form.get("flyer_image")

        message_str = raw_message if isinstance(raw_message, str) else None
        lang_str = raw_language if isinstance(raw_language, str) else "en"
        as_of_str = raw_as_of_date if isinstance(raw_as_of_date, str) else None

        try:
            parsed_date = date.fromisoformat(as_of_str) if as_of_str else None
            req = ScamCheckRequest.model_validate(
                {
                    "message_text": message_str,
                    "language": lang_str,
                    "as_of_date": parsed_date,
                }
            )
        except (ValueError, ValidationError) as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

        if isinstance(flyer_file, StarletteUploadFile):
            image_bytes = await flyer_file.read()
            if len(image_bytes) > MAX_FLYER_BYTES:
                raise HTTPException(
                    status_code=422,
                    detail="Flyer image exceeds maximum size of 5 MB.",
                )
            if image_bytes:
                has_non_empty_flyer = True
                flyer_extracted_text = extract_text_from_flyer_image(
                    image_bytes, flyer_file.content_type
                )
            del image_bytes
    else:
        try:
            payload = await request.json()
        except (json.JSONDecodeError, ValueError) as exc:
            raise HTTPException(status_code=422, detail="Invalid JSON payload.") from exc

        try:
            req = ScamCheckRequest.model_validate(payload)
        except ValidationError as exc:
            raise HTTPException(status_code=422, detail=exc.errors()) from exc

    text_parts = [
        part.strip()
        for part in (req.message_text or "", flyer_extracted_text)
        if part and part.strip()
    ]
    combined_text = "\n".join(text_parts)

    if not combined_text and not has_non_empty_flyer:
        raise HTTPException(
            status_code=422,
            detail="Provide non-empty 'message_text' or a non-empty 'flyer_image'.",
        )

    return analyze_scam_message(
        combined_text,
        get_scam_rules(),
        language=req.language,
        as_of_date=req.as_of_date,
    )
