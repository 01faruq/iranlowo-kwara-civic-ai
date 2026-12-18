import asyncio
import json
import logging
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

from google import genai
from google.genai import types

from app.engines.eligibility import (
    KWARA_KNOWN_LOCALITIES,
    KWARA_LGAS,
    NON_KWARA_MARKERS,
    _is_out_of_scope_query,
    _resolve_kwara_residency,
)
from app.engines.pack_builder import (
    build_grounded_fallback_summary,
    verify_summary_grounding,
)
from app.schemas.documents import DocumentType, GeminiDocumentExtraction
from app.schemas.eligibility import CitizenProfile
from app.schemas.intake import GeminiIntakeExtraction, ProfileSlotUpdate
from app.schemas.pack import GeminiFormalSummary
from app.schemas.programs import Program, ProgramRegistry
from app.schemas.scam import LanguageCode
from app.services.session_store import sanitize_profile_dict

logger = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = (
    "You are Iranlowo, a civic intake assistant for Kwara State, Nigeria. "
    "Transcribe Yorùbá, Nigerian Pidgin, or English input accurately and extract ONLY facts "
    "explicitly stated by the citizen into profile_updates. Never invent NIN, BVN, dates, URLs, "
    "eligibility verdicts, or revenue figures. If more information is needed, output at most ONE "
    "concise follow-up question in the user's language (next_question_localized) and English "
    "(next_question_english)."
)

DOCUMENT_EXTRACTION_INSTRUCTION = (
    "You are Iranlowo's document OCR extractor for Kwara State civic applications. "
    "Extract ONLY fields visibly printed on the uploaded document image: doc_type, holder_name, "
    "date_visible, id_present, and confidence (0.0 to 1.0). Never invent names, dates, or ID "
    "numbers, and never decide eligibility or verification status."
)

PACK_SUMMARY_INSTRUCTION = (
    "You are Iranlowo's oral-to-formal English writer for Kwara State civic applications. "
    "Rewrite or translate the citizen's Yorùbá, Nigerian Pidgin, or English oral_story into a "
    "clear, concise 2-4 sentence formal English application summary. Use ONLY facts explicitly "
    "stated in oral_story. NEVER invent revenue figures, sales, profit, staff counts, employee "
    "numbers, ages, dates, URLs, or credentials not stated by the citizen."
)

FOLLOWUP_TEMPLATES: dict[str, dict[str, Any]] = {
    "citizen_type": {
        "yo": "Iṣẹ́ wo ni ẹ ń ṣe ní Ìpínlẹ̀ Kwara (oníṣòwò, oníṣẹ́-ọwọ́, àgbẹ̀, tàbí akẹ́kọ̀ọ́)?",
        "pcm": (
            "Which work you dey do for Kwara State (trader, artisan/handwork, farmer, or student)?"
        ),
        "en": "What is your main occupation in Kwara State (trader, artisan, farmer, or student)?",
        "quick_replies": {
            "yo": ["Oníṣòwò (Trader)", "Oníṣẹ́-ọwọ́ (Artisan)", "Akẹ́kọ̀ọ́ (Student)"],
            "pcm": ["Trader", "Artisan / Handwork", "Student"],
            "en": ["Trader", "Artisan", "Student"],
        },
    },
    "location_lga": {
        "yo": "Ní ìjọba ìbílẹ̀ (LGA) wo ní Ìpínlẹ̀ Kwara ni ẹ wà?",
        "pcm": (
            "Which Local Government Area (LGA) or market for Kwara State "
            "you dey stay or do business?"
        ),
        "en": "Which Local Government Area (LGA) in Kwara State do you reside or operate in?",
        "quick_replies": {
            "yo": ["Ilorin West", "Ilorin South", "Offa"],
            "pcm": ["Ilorin West", "Ilorin South", "Offa"],
            "en": ["Ilorin West", "Ilorin South", "Offa"],
        },
    },
    "is_kwara_indigene": {
        "yo": "Ṣé ọmọ bíbí Ìpínlẹ̀ Kwara (Kwara State indigene) ni yín?",
        "pcm": "You be Kwara State indigene?",
        "en": "Are you a Kwara State indigene?",
        "quick_replies": {
            "yo": ["Bẹ́ẹ̀ ni (Yes)", "Rárá (No)"],
            "pcm": ["Yes, I be indigene", "No"],
            "en": ["Yes", "No"],
        },
    },
    "is_tertiary_student": {
        "yo": "Ṣé akẹ́kọ̀ọ́ ilé-ẹ̀kọ́ gíga ni yín lọ́wọ́lọ́wọ́ pẹ̀lú ìwé àṣẹ ìwọlé?",
        "pcm": (
            "You dey university, polytechnic, or college of education now with admission letter?"
        ),
        "en": "Are you currently enrolled in a tertiary institution with an admission letter?",
        "quick_replies": {
            "yo": ["Bẹ́ẹ̀ ni (Yes)", "Rárá (No)"],
            "pcm": ["Yes", "No"],
            "en": ["Yes", "No"],
        },
    },
    "is_government_owned_institution": {
        "yo": "Ṣé ilé-ẹ̀kọ́ gíga ìjọba àpapọ̀ tàbí ìpínlẹ̀ ni ilé-ìwé yín?",
        "pcm": "Na federal or state government-owned school you dey attend?",
        "en": "Is your institution a federal or state government-owned school?",
        "quick_replies": {
            "yo": ["Bẹ́ẹ̀ ni (Government)", "Rárá (Private)"],
            "pcm": ["Yes (Government school)", "No (Private school)"],
            "en": ["Yes (Government)", "No (Private)"],
        },
    },
    "has_physical_shop": {
        "yo": "Ṣé ẹ ní ṣọ́ọ̀bù tàbí ibi iṣẹ́ gidi tí ènìyàn lè rí ní ojúkòró?",
        "pcm": "You get real physical shop or workshop where customers dey meet you?",
        "en": "Do you operate from a physical shop or business premises?",
        "quick_replies": {
            "yo": ["Bẹ́ẹ̀ ni, mo ní ṣọ́ọ̀bù (Yes)", "Lórí ayélujára nìkan (Online only)"],
            "pcm": ["Yes, I get shop", "No, online only"],
            "en": ["Yes, physical shop", "No, online only"],
        },
    },
    "years_operating": {
        "yo": "Ọdún mélòó ni ẹ ti ń ṣe iṣẹ́ tàbí òwò yìí?",
        "pcm": "How many years you don dey run dis business or handwork?",
        "en": "How many years have you been operating this business?",
        "quick_replies": {
            "yo": ["Ọdún 1–2", "Ọdún 3+", "Ọdún 5+"],
            "pcm": ["1–2 years", "3+ years", "5+ years"],
        },
    },
    "has_nin": {
        "yo": "Ṣé ẹ ní káàdì ìdánimọ̀ orílẹ̀-èdè (NIN)?",
        "pcm": "You get your National Identification Number (NIN)?",
        "en": "Do you have a valid National Identification Number (NIN)?",
        "quick_replies": {
            "yo": ["Bẹ́ẹ̀ ni (Yes)", "Rárá (No)"],
            "pcm": ["Yes, I get NIN", "No"],
            "en": ["Yes", "No"],
        },
    },
    "has_bank_account": {
        "yo": "Ṣé ẹ ní àkáǹtì báǹkì ti ara yín tó ń ṣiṣẹ́?",
        "pcm": "You get active personal bank account for your own name?",
        "en": "Do you have an active personal bank account in your own name?",
        "quick_replies": {
            "yo": ["Bẹ́ẹ̀ ni (Yes)", "Rárá (No)"],
            "pcm": ["Yes", "No"],
            "en": ["Yes", "No"],
        },
    },
    "has_kwasrra_id": {
        "yo": "Ṣé ẹ ti ní káàdì ìforúkọsílẹ̀ olùgbé Ìpínlẹ̀ Kwara (KWASRRA ID)?",
        "pcm": "You don get your Kwara State Resident Registration (KWASRRA) ID?",
        "en": "Do you already have your Kwara State Resident Registration (KWASRRA) ID?",
        "quick_replies": {
            "yo": ["Bẹ́ẹ̀ ni (Yes)", "Rárá (No)", "Mi ò mọ̀ (Not sure)"],
            "pcm": ["Yes, I get am", "No, I never get am", "I no sure"],
            "en": ["Yes", "No", "Not sure"],
        },
    },
}

BUSINESS_CITIZEN_TYPES: frozenset[str] = frozenset(
    {"trader", "petty_trader", "artisan", "baker", "msme_owner", "farmer", "youth_entrepreneur"}
)

LGA_NORMALIZATION_MAP: dict[str, str] = {
    "oja oba": "Ilorin West",
    "mandate market": "Ilorin West",
    "taiwo": "Ilorin West",
    "adewole": "Ilorin West",
    "tanke": "Ilorin South",
    "fate": "Ilorin South",
    "ganmo": "Ifelodun",
    "ilorin west": "Ilorin West",
    "ilorin south": "Ilorin South",
    "ilorin east": "Ilorin East",
    "offa": "Offa",
    "asa": "Asa",
    "baruten": "Baruten",
    "edu": "Edu",
    "ekiti": "Ekiti",
    "ifelodun": "Ifelodun",
    "irepodun": "Irepodun",
    "isin": "Isin",
    "kaiama": "Kaiama",
    "moro": "Moro",
    "oke ero": "Oke Ero",
    "oke-ero": "Oke Ero",
    "oyun": "Oyun",
    "patigi": "Patigi",
    "pategi": "Patigi",
}


@dataclass(frozen=True)
class IntakeExtractionResult:
    """Internal result returned by GeminiIntakeService before router assembly."""

    extraction: GeminiIntakeExtraction
    audio_url: str | None = None
    demo_fallback_used: bool = False


@dataclass(frozen=True)
class DocumentExtractionResult:
    """Internal result returned by Gemini document field extraction."""

    extraction: GeminiDocumentExtraction
    demo_fallback_used: bool = False


@dataclass(frozen=True)
class PackSummaryResult:
    """Internal result returned by Gemini oral-to-formal English summary drafting."""

    formal_english_summary: str
    demo_fallback_used: bool = False
    guardrail_triggered: bool = False


@lru_cache(maxsize=4)
def load_demo_fixtures(path: Path) -> dict[str, Any]:
    """Load synthetic offline demo fixtures from data/demo_fixtures/demo_payloads.json."""
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def determine_next_missing_slot(profile: CitizenProfile, registry: ProgramRegistry) -> str | None:
    """Deterministically decide the next missing profile slot, or None when ready."""
    if _is_out_of_scope_query(profile.requested_program_query, registry):
        return None

    if profile.citizen_type is None:
        return "citizen_type"

    citizen_type = profile.citizen_type.strip().lower()
    if citizen_type == "student":
        if profile.is_kwara_indigene is None:
            return "is_kwara_indigene"
        if profile.is_tertiary_student is None and profile.has_admission_letter is not True:
            return "is_tertiary_student"
        if profile.is_government_owned_institution is None:
            return "is_government_owned_institution"
        if profile.has_nin is None:
            return "has_nin"
        if profile.has_kwasrra_id is None:
            return "has_kwasrra_id"
        return None

    residency = _resolve_kwara_residency(profile)
    if residency is None:
        return "location_lga"
    if residency is False:
        return None

    if citizen_type in BUSINESS_CITIZEN_TYPES:
        if profile.has_physical_shop is None and profile.is_online_only is None:
            return "has_physical_shop"
        if profile.years_operating is None and profile.is_online_only is not True:
            return "years_operating"
        if profile.has_nin is None:
            return "has_nin"
        if profile.has_bank_account is None:
            return "has_bank_account"
        if profile.has_kwasrra_id is None:
            return "has_kwasrra_id"
        return None

    if profile.has_nin is None:
        return "has_nin"
    if profile.has_kwasrra_id is None:
        return "has_kwasrra_id"
    return None


def _is_single_question(text: str | None) -> bool:
    if text is None or not text.strip():
        return False
    return text.count("?") <= 1


def select_single_followup_question(
    missing_slot: str,
    language: LanguageCode,
    gemini_localized: str | None,
    gemini_english: str | None,
    gemini_quick_replies: list[str],
) -> tuple[str, str, list[str]]:
    """Enforce at most ONE follow-up question in both localized and English strings."""
    template = FOLLOWUP_TEMPLATES.get(missing_slot, FOLLOWUP_TEMPLATES["has_kwasrra_id"])
    fallback_localized = str(template.get(language) or template["en"])
    fallback_english = str(template["en"])
    fallback_replies = list(template.get("quick_replies", {}).get(language, []))

    localized_valid = _is_single_question(gemini_localized)
    english_valid = _is_single_question(gemini_english)

    if localized_valid:
        assert gemini_localized is not None
        chosen_localized = gemini_localized.strip()
        chosen_english = (
            gemini_english.strip()
            if english_valid and gemini_english is not None
            else fallback_english
        )
        chosen_replies = gemini_quick_replies if gemini_quick_replies else fallback_replies
        return chosen_localized, chosen_english, chosen_replies

    return fallback_localized, fallback_english, fallback_replies


def _parse_yes_no_signal(text: str) -> bool | None:
    lowered = text.strip().lower()
    if not lowered:
        return None
    negative_tokens = (
        "rárá",
        "rara",
        "mi ò",
        "mi o ",
        "mi o",
        "kò ní",
        "ko ni",
        "never get",
        "i no get",
        "no get",
        "don't have",
        "do not have",
        "not yet",
        "no,",
        "no.",
    )
    if lowered == "no" or any(tok in lowered for tok in negative_tokens):
        return False
    positive_tokens = (
        "bẹ́ẹ̀ ni",
        "beeni",
        "mo ní",
        "mo ni",
        "i get",
        "yes",
        "i have",
    )
    if lowered == "yes" or any(tok in lowered for tok in positive_tokens):
        return True
    return None


def _extract_slot_updates_rule_based(
    text: str, existing_profile: CitizenProfile
) -> ProfileSlotUpdate:
    lowered = text.strip().lower()
    updates: dict[str, Any] = {}

    if any(
        phrase in lowered
        for phrase in ("1 million", "₦1m", "crypto", "free laptop", "zero id", "without id")
    ):
        updates["requested_program_query"] = text.strip()

    # Citizen type extraction
    if any(tok in lowered for tok in ("sew cloth", "tailor", "artisan", "mechanic", "hairdresser")):
        updates["citizen_type"] = "artisan"
    elif any(tok in lowered for tok in ("baker", "bake", "bread", "cake")):
        updates["citizen_type"] = "baker"
    elif any(tok in lowered for tok in ("student", "300-level", "300l", "bursary", "university")):
        updates["citizen_type"] = "student"
    elif any(tok in lowered for tok in ("ta ata", "ata", "pepper", "trader", "oníṣòwò", "sell")):
        updates["citizen_type"] = "trader"
    elif any(tok in lowered for tok in ("farmer", "farm")):
        updates["citizen_type"] = "farmer"

    # Location & residency
    for marker in NON_KWARA_MARKERS:
        if re.search(rf"\b{re.escape(marker)}\b", lowered):
            updates["location_lga"] = marker.title()
            updates["is_kwara_resident"] = False
            break
    else:
        for locality, canonical_lga in LGA_NORMALIZATION_MAP.items():
            if re.search(rf"\b{re.escape(locality)}\b", lowered):
                updates["location_lga"] = canonical_lga
                updates["is_kwara_resident"] = True
                break
        if "is_kwara_resident" not in updates:
            for lga in KWARA_LGAS:
                if re.search(rf"\b{re.escape(lga)}\b", lowered):
                    updates["location_lga"] = lga.title()
                    updates["is_kwara_resident"] = True
                    break
        if "is_kwara_resident" not in updates:
            for loc in KWARA_KNOWN_LOCALITIES:
                if re.search(rf"\b{re.escape(loc)}\b", lowered):
                    updates["location_lga"] = "Ilorin"
                    updates["is_kwara_resident"] = True
                    break

    # Years operating
    years_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:years?|yrs?)", lowered)
    if years_match:
        updates["years_operating"] = float(years_match.group(1))
    elif "ọdún márùn" in lowered or "odun marun" in lowered:
        updates["years_operating"] = 5.0

    # Physical shop / online-only
    if any(tok in lowered for tok in ("online only", "instagram", "no physical shop")):
        updates["is_online_only"] = True
        updates["has_physical_shop"] = False
    elif any(
        tok in lowered
        for tok in ("ṣọ́ọ̀bù", "soobu", "physical shop", "stall", "mandate market", "oja oba")
    ):
        updates["has_physical_shop"] = True
        updates["is_online_only"] = False

    # Identity / banking / CAC / KWASRRA
    if "nin" in lowered:
        updates["has_nin"] = not any(
            neg in lowered for neg in ("no nin", "without nin", "don't have nin")
        )
    if "bank" in lowered or "àkáǹtì" in lowered:
        updates["has_bank_account"] = not any(
            neg in lowered for neg in ("no bank", "don't have bank")
        )
    if "no cac" in lowered or "mi ò ní cac" in lowered or "mi o ni cac" in lowered:
        updates["has_cac"] = False
    elif re.search(r"\bcac\b", lowered):
        updates["has_cac"] = True

    if "kwasrra" in lowered:
        yn = _parse_yes_no_signal(text)
        if yn is not None:
            updates["has_kwasrra_id"] = yn
        elif any(neg in lowered for neg in ("don't have kwasrra", "no kwasrra")):
            updates["has_kwasrra_id"] = False
    elif existing_profile.citizen_type is not None and existing_profile.has_kwasrra_id is None:
        yn = _parse_yes_no_signal(text)
        if yn is not None:
            updates["has_kwasrra_id"] = yn

    # Student attributes
    if "indigene" in lowered:
        updates["is_kwara_indigene"] = True
    if "admission letter" in lowered:
        updates["has_admission_letter"] = True
        updates["is_tertiary_student"] = True
    if "federal university" in lowered or "state university" in lowered:
        updates["is_government_owned_institution"] = True

    clean = sanitize_profile_dict(updates)
    return ProfileSlotUpdate.model_validate(clean)


def _matches_mama_bilikis(session_id: str, text: str) -> bool:
    lowered = text.lower()
    return (
        session_id == "demo_mama_bilikis_001"
        or ("ta ata" in lowered and ("oja oba" in lowered or "ọjà ọba" in lowered))
    )


def _matches_ibrahim(session_id: str, text: str) -> bool:
    lowered = text.lower()
    return (
        session_id == "demo_ibrahim_002"
        or ("300-level" in lowered and "bursary" in lowered)
    )


class GeminiIntakeService:
    """Voice and text intake service powered by Gemini 2.5 Flash + offline demo fixtures."""

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        timeout_seconds: float,
        demo_safe_mode: bool,
        demo_fixtures_path: Path,
        client: Any | None = None,
    ) -> None:
        self.api_key = api_key
        self.model = model
        self.timeout_seconds = timeout_seconds
        self.demo_safe_mode = demo_safe_mode
        self.demo_fixtures_path = demo_fixtures_path
        self._client = client

    def _get_client(self) -> Any:
        if self._client is None:
            self._client = genai.Client(api_key=self.api_key)
        return self._client

    def _build_demo_fallback(
        self,
        *,
        session_id: str,
        language: LanguageCode,
        text: str | None,
        existing_profile: CitizenProfile,
        turn_count: int,
    ) -> IntakeExtractionResult:
        fixtures = load_demo_fixtures(self.demo_fixtures_path)
        personas = fixtures.get("personas", {})
        input_text = (text or "").strip()

        if _matches_mama_bilikis(session_id, input_text):
            mama = personas.get("mama_bilikis", {})
            if turn_count == 0 and mama.get("turn_1_expected_response"):
                t1 = mama["turn_1_expected_response"]
                clean_updates = sanitize_profile_dict(t1.get("extracted_profile", {}))
                # Ensure Turn 1 keeps has_kwasrra_id unset so Turn 2 is asked
                clean_updates.pop("has_kwasrra_id", None)
                return IntakeExtractionResult(
                    extraction=GeminiIntakeExtraction(
                        transcript=input_text or t1.get("transcript", ""),
                        profile_updates=ProfileSlotUpdate.model_validate(clean_updates),
                        next_question_localized=t1.get("next_question_localized"),
                        next_question_english=t1.get("next_question_english"),
                        quick_replies=list(t1.get("quick_replies", [])),
                    ),
                    audio_url=t1.get("audio_url"),
                    demo_fallback_used=True,
                )

            final_prof = sanitize_profile_dict(mama.get("final_profile", {}))
            yn = _parse_yes_no_signal(input_text)
            if yn is not None:
                final_prof["has_kwasrra_id"] = yn
            return IntakeExtractionResult(
                extraction=GeminiIntakeExtraction(
                    transcript=input_text or mama.get("turn_2_input", {}).get("text", ""),
                    profile_updates=ProfileSlotUpdate.model_validate(final_prof),
                ),
                audio_url=None,
                demo_fallback_used=True,
            )

        if _matches_ibrahim(session_id, input_text):
            ibrahim = personas.get("ibrahim_student", {})
            final_prof = sanitize_profile_dict(ibrahim.get("final_profile", {}))
            return IntakeExtractionResult(
                extraction=GeminiIntakeExtraction(
                    transcript=input_text or ibrahim.get("turn_1_input", {}).get("text", ""),
                    profile_updates=ProfileSlotUpdate.model_validate(final_prof),
                ),
                audio_url=None,
                demo_fallback_used=True,
            )

        transcript = input_text if input_text else f"[Voice audio received in {language}]"
        updates = _extract_slot_updates_rule_based(transcript, existing_profile)
        return IntakeExtractionResult(
            extraction=GeminiIntakeExtraction(
                transcript=transcript,
                profile_updates=updates,
            ),
            audio_url=None,
            demo_fallback_used=True,
        )

    async def extract_intake(
        self,
        *,
        session_id: str,
        language: LanguageCode,
        text: str | None,
        audio_bytes: bytes | None,
        audio_mime_type: str | None,
        existing_profile: CitizenProfile,
        turn_count: int,
    ) -> IntakeExtractionResult:
        """Transcribe/parse input via Gemini 2.5 Flash or fall back deterministically."""
        if self.demo_safe_mode or (not self.api_key.strip() and self._client is None):
            return self._build_demo_fallback(
                session_id=session_id,
                language=language,
                text=text,
                existing_profile=existing_profile,
                turn_count=turn_count,
            )

        existing_json = json.dumps(existing_profile.model_dump(exclude_none=True))
        prompt = (
            f"Citizen preferred language: {language}.\n"
            f"Existing session profile JSON: {existing_json}\n"
            f"Current turn count: {turn_count}.\n"
            f"Citizen text input (may be empty if audio provided): {text or ''}"
        )
        contents: list[Any] = [prompt]
        if audio_bytes:
            mime = audio_mime_type or "audio/webm"
            contents.append(types.Part.from_bytes(data=audio_bytes, mime_type=mime))

        config = types.GenerateContentConfig(
            temperature=0.0,
            response_mime_type="application/json",
            response_schema=GeminiIntakeExtraction,
            system_instruction=SYSTEM_INSTRUCTION,
            http_options=types.HttpOptions(timeout=int(self.timeout_seconds * 1000)),
        )

        try:
            client = self._get_client()
            response = await asyncio.wait_for(
                asyncio.to_thread(
                    client.models.generate_content,
                    model=self.model,
                    contents=contents,
                    config=config,
                ),
                timeout=self.timeout_seconds,
            )
            parsed = getattr(response, "parsed", None)
            if isinstance(parsed, GeminiIntakeExtraction):
                extraction = parsed
            elif parsed is not None:
                extraction = GeminiIntakeExtraction.model_validate(parsed)
            else:
                raw_text = getattr(response, "text", "") or ""
                extraction = GeminiIntakeExtraction.model_validate_json(raw_text)

            return IntakeExtractionResult(
                extraction=extraction,
                audio_url=None,
                demo_fallback_used=False,
            )
        except Exception as exc:
            logger.warning(
                "Gemini intake fallback triggered (session=%s, error_type=%s)",
                session_id,
                type(exc).__name__,
            )
            return self._build_demo_fallback(
                session_id=session_id,
                language=language,
                text=text,
                existing_profile=existing_profile,
                turn_count=turn_count,
            )

    def _build_document_demo_fallback(
        self,
        *,
        filename: str,
        program_id: str,
    ) -> DocumentExtractionResult:
        fixtures = load_demo_fixtures(self.demo_fixtures_path)
        ibrahim = fixtures.get("personas", {}).get("ibrahim_student", {})
        mismatch_demo = ibrahim.get("synthetic_documents_mismatch_demo", {})
        simulated = mismatch_demo.get("simulated_extractions", [])
        filename_lower = filename.strip().lower()

        for entry in simulated:
            if str(entry.get("filename", "")).strip().lower() == filename_lower:
                extraction = GeminiDocumentExtraction(
                    doc_type=entry.get("doc_type", "unknown"),
                    holder_name=entry.get("holder_name"),
                    date_visible=entry.get("date_visible"),
                    id_present=bool(entry.get("id_present", True)),
                    confidence=float(entry.get("confidence", 0.9)),
                )
                return DocumentExtractionResult(extraction=extraction, demo_fallback_used=True)

        keyword_types: tuple[tuple[tuple[str, ...], DocumentType], ...] = (
            (("admission",), "admission_letter"),
            (("student_id", "school_id"), "student_id_card"),
            (("nin",), "nin_slip"),
            (("kwasrra",), "kwasrra_id"),
            (("shop",), "shop_photo"),
            (("rent",), "rent_receipt"),
            (("utility", "bill"), "utility_bill"),
            (("cac", "smedan"), "business_registration"),
            (("nakss",), "nakss_dues_receipt"),
            (("citizenship",), "lga_citizenship_certificate"),
            (("passport",), "passport_photo"),
            (("bank",), "bank_account_proof"),
            (("business_plan",), "business_plan"),
        )
        inferred_type: DocumentType = "unknown"
        for keywords, doc_type in keyword_types:
            if any(kw in filename_lower for kw in keywords):
                inferred_type = doc_type
                break

        holder_name: str | None = None
        if program_id == "kwara_bursary_2026" and inferred_type in {
            "admission_letter",
            "student_id_card",
            "nin_slip",
            "kwasrra_id",
            "nakss_dues_receipt",
            "lga_citizenship_certificate",
        }:
            holder_name = (
                "Musa Ibrahim Balogun" if "mismatch" in filename_lower else "Ibrahim Adewale Musa"
            )

        return DocumentExtractionResult(
            extraction=GeminiDocumentExtraction(
                doc_type=inferred_type,
                holder_name=holder_name,
                date_visible=None,
                id_present=inferred_type != "unknown",
                confidence=0.85 if inferred_type != "unknown" else 0.0,
            ),
            demo_fallback_used=True,
        )

    async def extract_document_fields(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        filename: str,
        program_id: str,
    ) -> DocumentExtractionResult:
        """Extract document metadata in memory via Gemini 2.5 Flash or demo fixtures."""
        if self.demo_safe_mode or (not self.api_key.strip() and self._client is None):
            return self._build_document_demo_fallback(filename=filename, program_id=program_id)

        prompt = (
            f"Target Kwara program_id: {program_id}.\n"
            f"Uploaded synthetic filename reference: {filename}.\n"
            "Extract doc_type, holder_name, date_visible, id_present, and confidence."
        )
        contents: list[Any] = [
            prompt,
            types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
        ]
        config = types.GenerateContentConfig(
            temperature=0.0,
            response_mime_type="application/json",
            response_schema=GeminiDocumentExtraction,
            system_instruction=DOCUMENT_EXTRACTION_INSTRUCTION,
            http_options=types.HttpOptions(timeout=int(self.timeout_seconds * 1000)),
        )

        try:
            client = self._get_client()
            response = await asyncio.wait_for(
                asyncio.to_thread(
                    client.models.generate_content,
                    model=self.model,
                    contents=contents,
                    config=config,
                ),
                timeout=self.timeout_seconds,
            )
            parsed = getattr(response, "parsed", None)
            if isinstance(parsed, GeminiDocumentExtraction):
                extraction = parsed
            elif parsed is not None:
                extraction = GeminiDocumentExtraction.model_validate(parsed)
            else:
                raw_text = getattr(response, "text", "") or ""
                extraction = GeminiDocumentExtraction.model_validate_json(raw_text)

            return DocumentExtractionResult(extraction=extraction, demo_fallback_used=False)
        except Exception as exc:
            logger.warning(
                "Gemini document extraction fallback triggered (program=%s, error_type=%s)",
                program_id,
                type(exc).__name__,
            )
            return self._build_document_demo_fallback(filename=filename, program_id=program_id)

    async def generate_formal_summary(
        self,
        *,
        oral_story: str,
        program: Program,
        language: LanguageCode,
    ) -> PackSummaryResult:
        """Draft a grounded formal English summary via Gemini 2.5 Flash or fallback."""
        if self.demo_safe_mode or (not self.api_key.strip() and self._client is None):
            return PackSummaryResult(
                formal_english_summary=build_grounded_fallback_summary(
                    oral_story, program, language
                ),
                demo_fallback_used=True,
            )

        prompt = (
            f"Target Kwara program: {program.short_name} (status: {program.status}).\n"
            f"Citizen source language: {language}.\n"
            f"Citizen oral_story: {oral_story}\n"
            "Produce formal_english_summary using ONLY facts stated in oral_story."
        )
        config = types.GenerateContentConfig(
            temperature=0.0,
            response_mime_type="application/json",
            response_schema=GeminiFormalSummary,
            system_instruction=PACK_SUMMARY_INSTRUCTION,
            http_options=types.HttpOptions(timeout=int(self.timeout_seconds * 1000)),
        )

        try:
            client = self._get_client()
            response = await asyncio.wait_for(
                asyncio.to_thread(
                    client.models.generate_content,
                    model=self.model,
                    contents=[prompt],
                    config=config,
                ),
                timeout=self.timeout_seconds,
            )
            parsed = getattr(response, "parsed", None)
            if isinstance(parsed, GeminiFormalSummary):
                candidate = parsed.formal_english_summary.strip()
            elif parsed is not None:
                validated = GeminiFormalSummary.model_validate(parsed)
                candidate = validated.formal_english_summary.strip()
            else:
                raw_text = getattr(response, "text", "") or ""
                candidate = GeminiFormalSummary.model_validate_json(
                    raw_text
                ).formal_english_summary.strip()

            violations = verify_summary_grounding(oral_story, candidate, program)
            if violations:
                logger.warning(
                    "Pack summary grounding guardrail triggered (program=%s, violations=%s)",
                    program.id,
                    "; ".join(violations),
                )
                return PackSummaryResult(
                    formal_english_summary=build_grounded_fallback_summary(
                        oral_story, program, language
                    ),
                    demo_fallback_used=False,
                    guardrail_triggered=True,
                )

            return PackSummaryResult(
                formal_english_summary=candidate,
                demo_fallback_used=False,
                guardrail_triggered=False,
            )
        except Exception as exc:
            logger.warning(
                "Gemini pack summary fallback triggered (program=%s, error_type=%s)",
                program.id,
                type(exc).__name__,
            )
            return PackSummaryResult(
                formal_english_summary=build_grounded_fallback_summary(
                    oral_story, program, language
                ),
                demo_fallback_used=True,
            )
