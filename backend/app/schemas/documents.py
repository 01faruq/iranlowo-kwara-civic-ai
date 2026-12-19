from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

QualityIssue = Literal["TOO_BLURRY", "TOO_DARK", "OVEREXPOSED_GLARE", "INVALID_IMAGE"]
OverallDocumentStatus = Literal["READY", "NEEDS_FIXES", "UNREADABLE_RETAKE"]
DocumentType = Literal[
    "nin_slip",
    "kwasrra_id",
    "passport_photo",
    "lga_citizenship_certificate",
    "admission_letter",
    "student_id_card",
    "nakss_dues_receipt",
    "bank_account_proof",
    "business_plan",
    "shop_photo",
    "rent_receipt",
    "utility_bill",
    "business_registration",
    "unknown",
]


class ImageQualityResult(BaseModel):
    """Deterministic OpenCV image quality gate output for an uploaded document."""

    model_config = ConfigDict(extra="forbid")

    passed: bool
    laplacian_variance: float = Field(ge=0.0)
    mean_brightness: float = Field(ge=0.0, le=255.0)
    issue: QualityIssue | None = None
    detail: str | None = None


class GeminiDocumentExtraction(BaseModel):
    """Structured Gemini 2.5 Flash response_schema for document OCR field extraction."""

    model_config = ConfigDict(extra="forbid")

    doc_type: DocumentType = "unknown"
    holder_name: str | None = None
    date_visible: str | None = None
    id_present: bool = False
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)


class DocumentFileResult(BaseModel):
    """Per-file quality check and extracted document metadata."""

    model_config = ConfigDict(extra="forbid")

    filename: str
    quality_check: ImageQualityResult
    doc_type: DocumentType | None = None
    holder_name: str | None = None
    date_visible: str | None = None
    id_present: bool | None = None
    confidence: float | None = None
    llm_skipped: bool = False


class DocumentVerifyResponse(BaseModel):
    """Response contract for POST /api/documents/verify."""

    model_config = ConfigDict(extra="forbid")

    program_id: str
    program_name: str
    overall_status: OverallDocumentStatus
    files: list[DocumentFileResult]
    name_consistency_issues: list[str] = Field(default_factory=list)
    missing_required_docs: list[str] = Field(default_factory=list)
    localized_guidance: str
    demo_fallback_used: bool = False
    english_gloss: str | None = None
