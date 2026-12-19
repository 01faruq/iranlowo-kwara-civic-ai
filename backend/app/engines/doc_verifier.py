import difflib
import re

from app.schemas.documents import (
    DocumentFileResult,
    DocumentType,
    DocumentVerifyResponse,
    OverallDocumentStatus,
    QualityIssue,
)
from app.schemas.programs import Program
from app.schemas.scam import LanguageCode

HONORIFIC_TOKENS: frozenset[str] = frozenset(
    {"mr", "mrs", "miss", "ms", "dr", "alh", "alhaji", "alhaja", "chief", "mallam"}
)


def _normalize_name_tokens(name: str) -> list[str]:
    """Normalize a citizen name into ordered lowercase alphabetic tokens."""
    cleaned = re.sub(r"\(\s*synthetic\s*\)", " ", name, flags=re.IGNORECASE)
    cleaned = re.sub(r"[^a-zA-Z\s]", " ", cleaned).lower()
    return [tok for tok in cleaned.split() if tok and tok not in HONORIFIC_TOKENS]


def _names_match(name_a: str, name_b: str) -> bool:
    """Compare two extracted names deterministically allowing token reorder and minor OCR typos."""
    tokens_a = _normalize_name_tokens(name_a)
    tokens_b = _normalize_name_tokens(name_b)
    if not tokens_a or not tokens_b:
        return True

    set_a = set(tokens_a)
    set_b = set(tokens_b)
    if set_a == set_b:
        return True

    if len(set_a) != len(set_b):
        return False

    diff_a = sorted(set_a - set_b)
    diff_b = sorted(set_b - set_a)
    if len(diff_a) != len(diff_b):
        return False

    used_b: set[int] = set()
    for tok_a in diff_a:
        matched_idx: int | None = None
        for idx, tok_b in enumerate(diff_b):
            if idx in used_b:
                continue
            if abs(len(tok_a) - len(tok_b)) > 1:
                continue
            ratio = difflib.SequenceMatcher(None, tok_a, tok_b).ratio()
            if ratio >= 0.90:
                matched_idx = idx
                break
        if matched_idx is None:
            return False
        used_b.add(matched_idx)
    return True


def check_name_consistency(file_results: list[DocumentFileResult]) -> list[str]:
    """Flag deterministic cross-document name mismatches across sharp uploaded documents."""
    named_docs: list[tuple[str, str]] = []
    for item in file_results:
        if not item.quality_check.passed:
            continue
        if not item.holder_name or not item.holder_name.strip():
            continue
        label = item.doc_type if item.doc_type and item.doc_type != "unknown" else item.filename
        named_docs.append((label, item.holder_name.strip()))

    issues: list[str] = []
    for idx in range(len(named_docs)):
        label_a, name_a = named_docs[idx]
        for jdx in range(idx + 1, len(named_docs)):
            label_b, name_b = named_docs[jdx]
            if not _names_match(name_a, name_b):
                issues.append(
                    f"Name mismatch detected between {label_a} ('{name_a}') and "
                    f"{label_b} ('{name_b}'). Ensure exact surname and middle-name "
                    "alignment before portal submission."
                )
    return issues


def _infer_required_doc_type(requirement_text: str) -> DocumentType | None:
    """Map a required_documents line from kwara_programs.json to a canonical DocumentType."""
    lowered = requirement_text.lower()
    keyword_map: tuple[tuple[tuple[str, ...], DocumentType], ...] = (
        (("kwasrra",), "kwasrra_id"),
        (("admission letter",), "admission_letter"),
        (("student id",), "student_id_card"),
        (("nakss", "naklas"), "nakss_dues_receipt"),
        (("citizenship certificate",), "lga_citizenship_certificate"),
        (("passport photograph",), "passport_photo"),
        (("physical shop", "business premises"), "shop_photo"),
        (("rent receipt",), "rent_receipt"),
        (("utility", "electricity bill"), "utility_bill"),
        (("business registration", "smedan", "cac"), "business_registration"),
        (("business plan", "trade summary"), "business_plan"),
        (("bank account",), "bank_account_proof"),
        (("nin", "national identification"), "nin_slip"),
    )
    for keywords, doc_type in keyword_map:
        if any(kw in lowered for kw in keywords):
            return doc_type
    return None


def check_missing_required_docs(
    program: Program, file_results: list[DocumentFileResult]
) -> list[str]:
    """Return verbatim program required_documents not yet covered by sharp uploaded files."""
    present_types: set[DocumentType] = {
        item.doc_type
        for item in file_results
        if item.quality_check.passed
        and item.doc_type is not None
        and item.doc_type != "unknown"
    }
    missing: list[str] = []
    for req in program.required_documents:
        inferred = _infer_required_doc_type(req)
        if inferred is None or inferred not in present_types:
            missing.append(req)
    return missing


def _closed_notice(program: Program, language: LanguageCode) -> str:
    if program.status != "CLOSED":
        return ""
    deadline_str = (
        program.application_deadline.strftime("%d %B %Y").lstrip("0")
        if program.application_deadline
        else "the official closing date"
    )
    if language == "yo":
        return (
            f"Àkíyèsí: Ètò {program.short_name} ti TÌ ní {deadline_str}. "
            "Ẹ mú ìwé yín sílẹ̀ fún ìgbà míràn."
        )
    if language == "pcm":
        return (
            f"Note: {program.short_name} don CLOSE since {deadline_str}. "
            "Arrange your papers ready for next cycle."
        )
    return (
        f"Note: {program.short_name} CLOSED on {deadline_str}. "
        "Prepare your documents ahead of the next official cycle."
    )


def _build_localized_guidance(
    *,
    program: Program,
    overall_status: OverallDocumentStatus,
    file_results: list[DocumentFileResult],
    name_issues: list[str],
    missing_docs: list[str],
    language: LanguageCode,
) -> str:
    closed_note = _closed_notice(program, language)

    if overall_status == "UNREADABLE_RETAKE":
        issues: set[QualityIssue] = {
            item.quality_check.issue
            for item in file_results
            if not item.quality_check.passed and item.quality_check.issue is not None
        }
        if "TOO_DARK" in issues:
            msg = {
                "en": "One or more photos are too dark. Move to brighter light and retake.",
                "yo": (
                    "Fọ́tò kan tàbí jù bẹ́ẹ̀ lọ ṣú jù. "
                    "Ẹ lọ sí ibi tí ìmọ́lẹ̀ wà dáadáa kí ẹ tún un yà."
                ),
                "pcm": (
                    "One or more photo dark too much. Enter bright light make you snap am again."
                ),
            }[language]
        elif "TOO_BLURRY" in issues:
            msg = {
                "en": "One or more photos are too blurry to read. Hold steady and retake.",
                "yo": (
                    "Fọ́tò kan tàbí jù bẹ́ẹ̀ lọ kò mọ́ kedere. "
                    "Ẹ mú ẹ̀rọ yín dúró ṣinṣin kí ẹ tún un yà."
                ),
                "pcm": "One or more photo blur too much. Hold phone steady make you snap am again.",
            }[language]
        elif "OVEREXPOSED_GLARE" in issues:
            msg = {
                "en": (
                    "One or more photos have harsh glare. "
                    "Avoid direct flash/sunlight and retake."
                ),
                "yo": "Ìmọ́lẹ̀ pọ̀ jù lórí fọ́tò kan. Ẹ yẹra fún fìlàṣì tàbí oòrùn kí ẹ tún un yà.",
                "pcm": (
                    "Light glare too much for one photo. "
                    "Comot for direct flash make you snap again."
                ),
            }[language]
        else:
            msg = {
                "en": "One or more files could not be read as a valid image. Upload PNG or JPEG.",
                "yo": "Fáìlì kan kò ṣe é kà bí fọ́tò. Ẹ fi fọ́tò PNG tàbí JPEG ránṣẹ́.",
                "pcm": "One file no open as valid picture. Abeg upload clear PNG or JPEG photo.",
            }[language]
        return f"{msg} {closed_note}".strip()

    missing_count = len(missing_docs)
    if overall_status == "NEEDS_FIXES":
        if name_issues:
            msg = {
                "en": (
                    f"Name mismatch found across your documents ({len(name_issues)} issue). "
                    f"Align your surname/middle name and gather {missing_count} remaining item(s)."
                ),
                "yo": (
                    f"Orúkọ lórí àwọn ìwé yín kò dọ́gba ({len(name_issues)} àṣìṣe). "
                    f"Ẹ tún orúkọ ṣe kí ẹ sì kó ìwé {missing_count} tó kù jọ."
                ),
                "pcm": (
                    f"Name mismatch dey inside your papers ({len(name_issues)} wahala). "
                    f"Fix the name alignment and ready {missing_count} remaining paper(s)."
                ),
            }[language]
        else:
            msg = {
                "en": (
                    "Document type could not be confirmed from the uploaded photo. "
                    f"Upload a clearer document and gather {missing_count} remaining item(s)."
                ),
                "yo": (
                    "A kò lè mọ irú ìwé tó wà lórí fọ́tò náà. "
                    f"Ẹ fi ìwé tó hàn gbangba ránṣẹ́; ìwé {missing_count} kù."
                ),
                "pcm": (
                    "We no fit confirm which paper be dis from the photo. "
                    f"Upload clearer document; {missing_count} paper(s) remain."
                ),
            }[language]
        return f"{closed_note} {msg}".strip() if closed_note else msg

    msg = {
        "en": (
            f"Uploaded documents passed quality and name checks for {program.short_name}. "
            f"{missing_count} required item(s) remain on your checklist."
        ),
        "yo": (
            f"Àwọn ìwé tí ẹ fi ránṣẹ́ dára, orúkọ sì dọ́gba fún {program.short_name}. "
            f"Ìwé {missing_count} ni ó kù lórí àtòjọ yín."
        ),
        "pcm": (
            f"The papers wey you upload clear and name match well for {program.short_name}. "
            f"{missing_count} required paper(s) still remain."
        ),
    }[language]
    return f"{closed_note} {msg}".strip() if closed_note else msg


def verify_documents(
    *,
    program: Program,
    file_results: list[DocumentFileResult],
    language: LanguageCode = "en",
    demo_fallback_used: bool = False,
) -> DocumentVerifyResponse:
    """Run deterministic cross-document name consistency and checklist validation."""
    name_issues = check_name_consistency(file_results)
    missing_docs = check_missing_required_docs(program, file_results)

    has_unreadable = any(not item.quality_check.passed for item in file_results)
    all_unknown = all(
        item.doc_type is None or item.doc_type == "unknown"
        for item in file_results
        if item.quality_check.passed
    )

    if has_unreadable:
        overall_status: OverallDocumentStatus = "UNREADABLE_RETAKE"
    elif name_issues or all_unknown:
        overall_status = "NEEDS_FIXES"
    else:
        overall_status = "READY"

    guidance = _build_localized_guidance(
        program=program,
        overall_status=overall_status,
        file_results=file_results,
        name_issues=name_issues,
        missing_docs=missing_docs,
        language=language,
    )
    english_gloss = (
        guidance
        if language == "en"
        else _build_localized_guidance(
            program=program,
            overall_status=overall_status,
            file_results=file_results,
            name_issues=name_issues,
            missing_docs=missing_docs,
            language="en",
        )
    )

    return DocumentVerifyResponse(
        program_id=program.id,
        program_name=program.name,
        overall_status=overall_status,
        files=file_results,
        name_consistency_issues=name_issues,
        missing_required_docs=missing_docs,
        localized_guidance=guidance,
        demo_fallback_used=demo_fallback_used,
        english_gloss=english_gloss,
    )
