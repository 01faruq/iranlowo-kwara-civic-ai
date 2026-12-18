from functools import lru_cache
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.config import get_settings
from app.engines.doc_verifier import verify_documents
from app.engines.image_quality import evaluate_image_quality
from app.routers.programs import get_program_registry
from app.schemas.documents import DocumentFileResult, DocumentVerifyResponse
from app.schemas.scam import LanguageCode
from app.services.gemini_service import GeminiIntakeService

MAX_DOCUMENT_FILES = 3
MAX_DOCUMENT_BYTES = 5 * 1024 * 1024

router = APIRouter(prefix="/api/documents", tags=["documents"])


@lru_cache(maxsize=1)
def get_gemini_service() -> GeminiIntakeService:
    """Return cached Gemini 2.5 Flash service for document field extraction."""
    settings = get_settings()
    return GeminiIntakeService(
        api_key=settings.gemini_api_key,
        model=settings.gemini_model,
        timeout_seconds=settings.gemini_timeout_seconds,
        demo_safe_mode=settings.demo_safe_mode,
        demo_fixtures_path=settings.demo_fixtures_path,
    )


@router.post("/verify", response_model=DocumentVerifyResponse)
async def verify_uploaded_documents(
    program_id: Annotated[str, Form(...)],
    files: Annotated[list[UploadFile], File(...)],
    language: Annotated[LanguageCode, Form()] = "en",
) -> DocumentVerifyResponse:
    """Run in-memory OpenCV quality checks, Gemini OCR, and deterministic doc verification."""
    registry = get_program_registry()
    program = next((p for p in registry.programs if p.id == program_id), None)
    if program is None:
        raise HTTPException(status_code=404, detail=f"Program '{program_id}' not found")

    if not files or len(files) > MAX_DOCUMENT_FILES:
        raise HTTPException(
            status_code=422,
            detail=f"Upload between 1 and {MAX_DOCUMENT_FILES} document image files.",
        )

    gemini_service = get_gemini_service()
    file_results: list[DocumentFileResult] = []
    any_demo_fallback = False

    for upload in files:
        filename = upload.filename or "document.png"
        mime_type = upload.content_type or "image/png"
        raw_bytes: bytes | None = None
        try:
            raw_bytes = await upload.read()
            if len(raw_bytes) == 0:
                raise HTTPException(
                    status_code=422,
                    detail=f"Uploaded file '{filename}' is empty.",
                )
            if len(raw_bytes) > MAX_DOCUMENT_BYTES:
                raise HTTPException(
                    status_code=422,
                    detail=f"Uploaded file '{filename}' exceeds maximum size of 5 MB.",
                )

            quality = evaluate_image_quality(raw_bytes)
            if not quality.passed:
                file_results.append(
                    DocumentFileResult(
                        filename=filename,
                        quality_check=quality,
                        llm_skipped=True,
                    )
                )
                continue

            extraction_res = await gemini_service.extract_document_fields(
                image_bytes=raw_bytes,
                mime_type=mime_type,
                filename=filename,
                program_id=program.id,
            )
            any_demo_fallback = any_demo_fallback or extraction_res.demo_fallback_used
            ext = extraction_res.extraction
            file_results.append(
                DocumentFileResult(
                    filename=filename,
                    quality_check=quality,
                    doc_type=ext.doc_type,
                    holder_name=ext.holder_name,
                    date_visible=ext.date_visible,
                    id_present=ext.id_present,
                    confidence=ext.confidence,
                    llm_skipped=False,
                )
            )
        finally:
            raw_bytes = None
            await upload.close()

    return verify_documents(
        program=program,
        file_results=file_results,
        language=language,
        demo_fallback_used=any_demo_fallback,
    )
