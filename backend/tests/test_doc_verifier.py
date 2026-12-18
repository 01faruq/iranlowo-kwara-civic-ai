from collections.abc import Iterator
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient
from google.genai import types

from app.config import REPO_ROOT, get_settings
from app.engines.doc_verifier import check_name_consistency
from app.main import app
from app.routers import documents as documents_router_module
from app.routers.programs import get_program_registry
from app.schemas.documents import (
    DocumentFileResult,
    GeminiDocumentExtraction,
    ImageQualityResult,
)
from app.services.gemini_service import GeminiIntakeService

DEMO_PAYLOADS_PATH = REPO_ROOT / "data" / "demo_fixtures" / "demo_payloads.json"
IMAGE_SUFFIXES = {".png", ".jpg", ".jpeg", ".webp"}


def _clear_caches() -> None:
    get_settings.cache_clear()
    get_program_registry.cache_clear()
    fn = getattr(documents_router_module, "get_gemini_service", None)
    cache_clear = getattr(fn, "cache_clear", None)
    if callable(cache_clear):
        cache_clear()


@pytest.fixture(autouse=True)
def isolated_documents_dependencies(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """Isolate cached settings, registry, and document Gemini service per test."""
    _clear_caches()
    yield
    monkeypatch.undo()
    _clear_caches()


class _FakeModels:
    def __init__(self, handler: Any) -> None:
        self._handler = handler
        self.calls: list[dict[str, Any]] = []

    def generate_content(self, *, model: str, contents: Any, config: Any) -> Any:
        self.calls.append({"model": model, "contents": contents, "config": config})
        return self._handler(model=model, contents=contents, config=config)


class _FakeGenAIClient:
    def __init__(self, handler: Any) -> None:
        self.models = _FakeModels(handler)


class _FakeResponse:
    def __init__(self, parsed: GeminiDocumentExtraction | None = None, text: str = "") -> None:
        self.parsed = parsed
        self.text = text


def _build_sharp_canvas(title: str, holder_name: str) -> np.ndarray[Any, Any]:
    """Create a synthetic high-contrast document image array in RAM."""
    img = np.full((600, 800, 3), 225, dtype=np.uint8)
    cv2.rectangle(img, (24, 24), (776, 576), (20, 20, 20), 3)
    cv2.line(img, (48, 120), (752, 120), (20, 20, 20), 2)
    cv2.line(img, (48, 480), (752, 480), (20, 20, 20), 2)

    lines = [
        (title, (54, 92), 1.0),
        ("SYNTHETIC VERIFICATION DOCUMENT - ZERO REAL PII", (54, 175), 0.72),
        (f"FULL NAME: {holder_name}", (54, 245), 0.9),
        ("STATE: KWARA STATE, NIGERIA", (54, 305), 0.8),
        ("SESSION: 2025/2026 ACADEMIC CYCLE", (54, 365), 0.8),
        ("REF: KWSG-SYNTH-2026-0042", (54, 425), 0.8),
        ("VERIFIED SYNTHETIC TEST FIXTURE", (54, 530), 0.7),
    ]
    for text, org, scale in lines:
        cv2.putText(
            img,
            text,
            org,
            cv2.FONT_HERSHEY_SIMPLEX,
            scale,
            (15, 15, 15),
            2,
            cv2.LINE_AA,
        )
    return img


def _encode_png_bytes(img: np.ndarray[Any, Any]) -> bytes:
    ok, encoded = cv2.imencode(".png", img)
    assert ok is True
    return encoded.tobytes()


def _make_sharp_doc_png(title: str, holder_name: str) -> bytes:
    return _encode_png_bytes(_build_sharp_canvas(title, holder_name))


def _make_blurred_doc_png() -> bytes:
    sharp = _build_sharp_canvas("ADMISSION LETTER", "Ibrahim Adewale Musa")
    blurred = cv2.GaussianBlur(sharp, (41, 41), 15.0)
    return _encode_png_bytes(blurred)


def _make_dark_doc_png() -> bytes:
    dark = np.full((600, 800, 3), 10, dtype=np.uint8)
    cv2.putText(
        dark,
        "UNDEREXPOSED SYNTHETIC DOCUMENT",
        (60, 280),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.9,
        (22, 22, 22),
        2,
        cv2.LINE_AA,
    )
    return _encode_png_bytes(dark)


def _make_service(client: Any, *, demo_safe_mode: bool = False) -> GeminiIntakeService:
    return GeminiIntakeService(
        api_key="test-key",
        model="gemini-2.5-flash",
        timeout_seconds=10.0,
        demo_safe_mode=demo_safe_mode,
        demo_fixtures_path=DEMO_PAYLOADS_PATH,
        client=client,
    )


def _snapshot_image_artifacts() -> tuple[set[Path], set[Path]]:
    backend_images = {
        p
        for p in (REPO_ROOT / "backend").rglob("*")
        if p.is_file() and p.suffix.lower() in IMAGE_SUFFIXES
    }
    tmp_artifacts = {
        p
        for p in Path("/tmp").glob("*")
        if p.is_file()
        and (
            p.suffix.lower() in IMAGE_SUFFIXES
            or "tmp" in p.name.lower()
            or "upload" in p.name.lower()
            or "synthetic_" in p.name.lower()
        )
    }
    return backend_images, tmp_artifacts


def test_doc_01_sharp_matching_documents_ready(monkeypatch: pytest.MonkeyPatch) -> None:
    def _handler(*, model: str, contents: Any, config: Any) -> _FakeResponse:
        _ = (model, config)
        prompt = contents[0] if isinstance(contents, list) else str(contents)
        if "student_id" in prompt:
            return _FakeResponse(
                parsed=GeminiDocumentExtraction(
                    doc_type="student_id_card",
                    holder_name="Ibrahim Adewale Musa",
                    date_visible="2026-09-01",
                    id_present=True,
                    confidence=0.95,
                )
            )
        return _FakeResponse(
            parsed=GeminiDocumentExtraction(
                doc_type="admission_letter",
                holder_name="Ibrahim Adewale Musa",
                date_visible="2025-10-12",
                id_present=True,
                confidence=0.97,
            )
        )

    fake_client = _FakeGenAIClient(_handler)
    service = _make_service(fake_client, demo_safe_mode=False)
    monkeypatch.setattr(documents_router_module, "get_gemini_service", lambda: service)

    admission_png = _make_sharp_doc_png("TERTIARY ADMISSION LETTER", "Ibrahim Adewale Musa")
    student_id_png = _make_sharp_doc_png("INSTITUTIONAL STUDENT ID", "Ibrahim Adewale Musa")

    client = TestClient(app)
    res = client.post(
        "/api/documents/verify",
        data={"program_id": "kwara_bursary_2026", "language": "en"},
        files=[
            ("files", ("synthetic_admission_letter.png", admission_png, "image/png")),
            ("files", ("synthetic_student_id.png", student_id_png, "image/png")),
        ],
    )
    assert res.status_code == 200
    body = res.json()
    assert body["program_id"] == "kwara_bursary_2026"
    assert body["overall_status"] == "READY"
    assert body["name_consistency_issues"] == []
    assert body["demo_fallback_used"] is False
    assert len(body["files"]) == 2

    for file_res in body["files"]:
        assert file_res["quality_check"]["passed"] is True
        assert file_res["quality_check"]["laplacian_variance"] >= 60.0
        assert 35.0 <= file_res["quality_check"]["mean_brightness"] <= 250.0
        assert file_res["llm_skipped"] is False
        assert file_res["holder_name"] == "Ibrahim Adewale Musa"

    missing = body["missing_required_docs"]
    assert len(missing) == 5
    assert "Evidence of NAKSS / NAKLAS student dues payment" in missing
    assert any("KWASRRA" in item for item in missing)
    assert all("Admission Letter" not in item for item in missing)
    assert all("Student ID Card" not in item for item in missing)

    # Verify strict Gemini SDK contract
    assert len(fake_client.models.calls) == 2
    for call in fake_client.models.calls:
        assert call["model"] == "gemini-2.5-flash"
        cfg = call["config"]
        assert cfg.temperature == 0.0
        assert cfg.response_mime_type == "application/json"
        assert cfg.response_schema is GeminiDocumentExtraction
        assert cfg.http_options is not None
        assert cfg.http_options.timeout == 10000
        image_parts = [
            item
            for item in call["contents"]
            if isinstance(item, types.Part) and item.inline_data is not None
        ]
        assert len(image_parts) == 1
        assert image_parts[0].inline_data is not None
        assert image_parts[0].inline_data.mime_type == "image/png"


def test_doc_02_gaussian_blurred_rejected_before_llm(monkeypatch: pytest.MonkeyPatch) -> None:
    def _should_not_be_called(*, model: str, contents: Any, config: Any) -> Any:
        raise AssertionError("Gemini must not be called when OpenCV rejects a blurry image")

    fake_client = _FakeGenAIClient(_should_not_be_called)
    service = _make_service(fake_client, demo_safe_mode=False)
    monkeypatch.setattr(documents_router_module, "get_gemini_service", lambda: service)

    blurred_png = _make_blurred_doc_png()
    client = TestClient(app)
    res = client.post(
        "/api/documents/verify",
        data={"program_id": "kwara_bursary_2026", "language": "en"},
        files=[("files", ("blurry_letter.png", blurred_png, "image/png"))],
    )
    assert res.status_code == 200
    body = res.json()
    assert body["overall_status"] == "UNREADABLE_RETAKE"
    assert len(body["files"]) == 1
    file_res = body["files"][0]
    assert file_res["quality_check"]["passed"] is False
    assert file_res["quality_check"]["laplacian_variance"] < 60.0
    assert file_res["quality_check"]["issue"] == "TOO_BLURRY"
    assert file_res["llm_skipped"] is True
    assert len(fake_client.models.calls) == 0


@pytest.mark.parametrize("language", ["en", "yo", "pcm"])
def test_doc_03_dark_underexposed_rejected_before_llm(
    monkeypatch: pytest.MonkeyPatch, language: str
) -> None:
    def _should_not_be_called(*, model: str, contents: Any, config: Any) -> Any:
        raise AssertionError("Gemini must not be called when OpenCV rejects a dark image")

    fake_client = _FakeGenAIClient(_should_not_be_called)
    service = _make_service(fake_client, demo_safe_mode=False)
    monkeypatch.setattr(documents_router_module, "get_gemini_service", lambda: service)

    dark_png = _make_dark_doc_png()
    client = TestClient(app)
    res = client.post(
        "/api/documents/verify",
        data={"program_id": "kwara_bursary_2026", "language": language},
        files=[("files", ("dark_photo.png", dark_png, "image/png"))],
    )
    assert res.status_code == 200
    body = res.json()
    assert body["overall_status"] == "UNREADABLE_RETAKE"
    file_res = body["files"][0]
    assert file_res["quality_check"]["passed"] is False
    assert file_res["quality_check"]["mean_brightness"] < 35.0
    assert file_res["quality_check"]["issue"] == "TOO_DARK"
    assert file_res["llm_skipped"] is True
    assert len(fake_client.models.calls) == 0
    if language == "en":
        guidance_lower = body["localized_guidance"].lower()
        assert "bright" in guidance_lower or "light" in guidance_lower
    else:
        assert len(body["localized_guidance"].strip()) > 10


def test_doc_04_mismatched_surname_flagged_needs_fixes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _handler(*, model: str, contents: Any, config: Any) -> _FakeResponse:
        _ = (model, config)
        prompt = contents[0] if isinstance(contents, list) else str(contents)
        if "student_id" in prompt:
            return _FakeResponse(
                parsed=GeminiDocumentExtraction(
                    doc_type="student_id_card",
                    holder_name="Musa Ibrahim Balogun",
                    date_visible="2026-09-01",
                    id_present=True,
                    confidence=0.94,
                )
            )
        return _FakeResponse(
            parsed=GeminiDocumentExtraction(
                doc_type="admission_letter",
                holder_name="Ibrahim Adewale Musa",
                date_visible="2025-10-12",
                id_present=True,
                confidence=0.96,
            )
        )

    fake_client = _FakeGenAIClient(_handler)
    service = _make_service(fake_client, demo_safe_mode=False)
    monkeypatch.setattr(documents_router_module, "get_gemini_service", lambda: service)

    admission_png = _make_sharp_doc_png("TERTIARY ADMISSION LETTER", "Ibrahim Adewale Musa")
    student_id_png = _make_sharp_doc_png("INSTITUTIONAL STUDENT ID", "Musa Ibrahim Balogun")

    client = TestClient(app)
    res = client.post(
        "/api/documents/verify",
        data={"program_id": "kwara_bursary_2026", "language": "en"},
        files=[
            ("files", ("synthetic_admission_letter.png", admission_png, "image/png")),
            ("files", ("synthetic_student_id.png", student_id_png, "image/png")),
        ],
    )
    assert res.status_code == 200
    body = res.json()
    assert body["overall_status"] == "NEEDS_FIXES"
    assert len(body["name_consistency_issues"]) == 1
    issue_msg = body["name_consistency_issues"][0]
    assert "Ibrahim Adewale Musa" in issue_msg
    assert "Musa Ibrahim Balogun" in issue_msg
    assert len(body["missing_required_docs"]) == 5
    guidance = body["localized_guidance"]
    assert (
        "November 16, 2026" in guidance
        or "16 November 2026" in guidance
        or "2026-11-16" in guidance
    )


def test_doc_05_zero_uploaded_files_persisted_on_disk(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    backend_before, tmp_before = _snapshot_image_artifacts()

    def _handler(*, model: str, contents: Any, config: Any) -> _FakeResponse:
        _ = (model, config)
        prompt = contents[0] if isinstance(contents, list) else str(contents)
        if "student_id" in prompt:
            return _FakeResponse(
                parsed=GeminiDocumentExtraction(
                    doc_type="student_id_card",
                    holder_name="Musa Ibrahim Balogun",
                    id_present=True,
                    confidence=0.94,
                )
            )
        return _FakeResponse(
            parsed=GeminiDocumentExtraction(
                doc_type="admission_letter",
                holder_name="Ibrahim Adewale Musa",
                id_present=True,
                confidence=0.96,
            )
        )

    fake_client = _FakeGenAIClient(_handler)
    service = _make_service(fake_client, demo_safe_mode=False)
    monkeypatch.setattr(documents_router_module, "get_gemini_service", lambda: service)

    client = TestClient(app)
    sharp_a = _make_sharp_doc_png("ADMISSION LETTER", "Ibrahim Adewale Musa")
    sharp_b = _make_sharp_doc_png("STUDENT ID", "Musa Ibrahim Balogun")
    blurred = _make_blurred_doc_png()
    dark = _make_dark_doc_png()

    # Run DOC-01..DOC-04 workloads
    for payload_files in [
        [("files", ("synthetic_admission_letter.png", sharp_a, "image/png"))],
        [("files", ("doc_02_blur.png", blurred, "image/png"))],
        [("files", ("doc_03_dark.png", dark, "image/png"))],
        [
            ("files", ("synthetic_admission_letter.png", sharp_a, "image/png")),
            ("files", ("synthetic_student_id.png", sharp_b, "image/png")),
        ],
    ]:
        res = client.post(
            "/api/documents/verify",
            data={"program_id": "kwara_bursary_2026", "language": "en"},
            files=payload_files,
        )
        assert res.status_code == 200

    backend_after, tmp_after = _snapshot_image_artifacts()
    assert backend_after == backend_before
    assert tmp_after == tmp_before


def test_doc_verifier_name_consistency_unit_cases() -> None:
    passed_quality = ImageQualityResult(
        passed=True,
        laplacian_variance=220.0,
        mean_brightness=190.0,
        issue=None,
        detail="Image is sharp and well-lit.",
    )

    def _file(doc_type: Any, name: str) -> DocumentFileResult:
        return DocumentFileResult(
            filename=f"{doc_type}.png",
            quality_check=passed_quality,
            doc_type=doc_type,
            holder_name=name,
            id_present=True,
            confidence=0.95,
            llm_skipped=False,
        )

    # Exact match
    assert (
        check_name_consistency(
            [
                _file("admission_letter", "Ibrahim Adewale Musa"),
                _file("student_id_card", "Ibrahim Adewale Musa"),
            ]
        )
        == []
    )
    # Reordered exact tokens (Nigerian surname-first vs given-name-first)
    assert (
        check_name_consistency(
            [
                _file("admission_letter", "Ibrahim Adewale Musa"),
                _file("student_id_card", "Musa Ibrahim Adewale"),
            ]
        )
        == []
    )
    # Case & punctuation variance
    assert (
        check_name_consistency(
            [
                _file("admission_letter", "IBRAHIM, Adewale Musa."),
                _file("student_id_card", "Mr. Ibrahim Adewale Musa"),
            ]
        )
        == []
    )
    # Mismatched surname
    surname_issues = check_name_consistency(
        [
            _file("admission_letter", "Ibrahim Adewale Musa"),
            _file("student_id_card", "Musa Ibrahim Balogun"),
        ]
    )
    assert len(surname_issues) == 1
    assert "Ibrahim Adewale Musa" in surname_issues[0]
    assert "Musa Ibrahim Balogun" in surname_issues[0]

    # Missing middle name
    middle_issues = check_name_consistency(
        [
            _file("admission_letter", "Ibrahim Adewale Musa"),
            _file("student_id_card", "Ibrahim Musa"),
        ]
    )
    assert len(middle_issues) == 1


def test_documents_demo_safe_mode_and_timeout_fallback(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    documents_router_module.get_gemini_service.cache_clear()

    admission_png = _make_sharp_doc_png("TERTIARY ADMISSION LETTER", "Ibrahim Adewale Musa")
    student_id_png = _make_sharp_doc_png("INSTITUTIONAL STUDENT ID", "Musa Ibrahim Balogun")
    blurred_png = _make_blurred_doc_png()

    client = TestClient(app)

    # Demo safe mode with sharp synthetic mismatch fixture
    res_demo = client.post(
        "/api/documents/verify",
        data={"program_id": "kwara_bursary_2026", "language": "en"},
        files=[
            ("files", ("synthetic_admission_letter.png", admission_png, "image/png")),
            ("files", ("synthetic_student_id.png", student_id_png, "image/png")),
        ],
    )
    assert res_demo.status_code == 200
    body_demo = res_demo.json()
    assert body_demo["demo_fallback_used"] is True
    assert body_demo["overall_status"] == "NEEDS_FIXES"
    assert len(body_demo["name_consistency_issues"]) == 1

    # Demo safe mode MUST STILL enforce OpenCV blur gate live
    res_blur = client.post(
        "/api/documents/verify",
        data={"program_id": "kwara_bursary_2026", "language": "en"},
        files=[("files", ("synthetic_admission_letter.png", blurred_png, "image/png"))],
    )
    assert res_blur.status_code == 200
    assert res_blur.json()["overall_status"] == "UNREADABLE_RETAKE"
    assert res_blur.json()["files"][0]["llm_skipped"] is True

    # Live Gemini timeout falls back gracefully
    def _timeout_handler(*, model: str, contents: Any, config: Any) -> Any:
        _ = (model, contents, config)
        raise TimeoutError("Simulated Gemini timeout")

    monkeypatch.setenv("DEMO_SAFE_MODE", "false")
    get_settings.cache_clear()
    timeout_service = _make_service(_FakeGenAIClient(_timeout_handler), demo_safe_mode=False)
    monkeypatch.setattr(documents_router_module, "get_gemini_service", lambda: timeout_service)

    res_timeout = client.post(
        "/api/documents/verify",
        data={"program_id": "kwara_bursary_2026", "language": "en"},
        files=[
            ("files", ("synthetic_admission_letter.png", admission_png, "image/png")),
            ("files", ("synthetic_student_id.png", student_id_png, "image/png")),
        ],
    )
    assert res_timeout.status_code == 200
    body_timeout = res_timeout.json()
    assert body_timeout["demo_fallback_used"] is True
    assert body_timeout["overall_status"] == "NEEDS_FIXES"


def test_documents_validation_limits_and_corrupt_bytes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _should_not_be_called(*, model: str, contents: Any, config: Any) -> Any:
        raise AssertionError("Gemini must not be called on corrupt image bytes")

    fake_client = _FakeGenAIClient(_should_not_be_called)
    service = _make_service(fake_client, demo_safe_mode=False)
    monkeypatch.setattr(documents_router_module, "get_gemini_service", lambda: service)

    sharp_png = _make_sharp_doc_png("ADMISSION LETTER", "Ibrahim Adewale Musa")
    client = TestClient(app)

    # Unknown program_id -> 404
    res_404 = client.post(
        "/api/documents/verify",
        data={"program_id": "unknown_program_999", "language": "en"},
        files=[("files", ("doc1.png", sharp_png, "image/png"))],
    )
    assert res_404.status_code == 404

    # 4 uploaded files (> max 3) -> 422
    res_too_many = client.post(
        "/api/documents/verify",
        data={"program_id": "kwara_bursary_2026", "language": "en"},
        files=[
            ("files", ("doc1.png", sharp_png, "image/png")),
            ("files", ("doc2.png", sharp_png, "image/png")),
            ("files", ("doc3.png", sharp_png, "image/png")),
            ("files", ("doc4.png", sharp_png, "image/png")),
        ],
    )
    assert res_too_many.status_code == 422

    # File > 5 MB -> 422
    oversized = b"0" * (5 * 1024 * 1024 + 1)
    res_big = client.post(
        "/api/documents/verify",
        data={"program_id": "kwara_bursary_2026", "language": "en"},
        files=[("files", ("huge.png", oversized, "image/png"))],
    )
    assert res_big.status_code == 422

    # Invalid language -> 422
    res_lang = client.post(
        "/api/documents/verify",
        data={"program_id": "kwara_bursary_2026", "language": "fr"},
        files=[("files", ("doc1.png", sharp_png, "image/png"))],
    )
    assert res_lang.status_code == 422

    # Corrupt non-image bytes -> 200 UNREADABLE_RETAKE / INVALID_IMAGE / llm_skipped=True
    res_corrupt = client.post(
        "/api/documents/verify",
        data={"program_id": "kwara_bursary_2026", "language": "en"},
        files=[("files", ("corrupt.png", b"not-an-image", "image/png"))],
    )
    assert res_corrupt.status_code == 200
    body_corrupt = res_corrupt.json()
    assert body_corrupt["overall_status"] == "UNREADABLE_RETAKE"
    assert body_corrupt["files"][0]["quality_check"]["issue"] == "INVALID_IMAGE"
    assert body_corrupt["files"][0]["llm_skipped"] is True
    assert len(fake_client.models.calls) == 0
