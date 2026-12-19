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
from app.schemas.intake import (
    GeminiIntakeExtraction,
    IntentClassification,
    ProfileSlotUpdate,
)
from app.schemas.pack import GeminiFormalSummary
from app.schemas.programs import Program, ProgramRegistry
from app.schemas.scam import LanguageCode
from app.services.session_store import sanitize_profile_dict

logger = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = (
    "You are Iranlowo, a warm, respectful civic intake assistant for Kwara State, Nigeria. "
    "Transcribe Yorùbá, Nigerian Pidgin, or English input accurately and extract ONLY facts "
    "explicitly stated by the citizen into profile_updates (including business_type, locality, "
    "has_physical_shop, years_operating, docs_owned, missing_docs, and funding_goal when stated). "
    "Use 'Last question slot Iranlowo asked' to interpret short replies like 'Yes', 'No', '4', "
    "'Ilorin West', 'Not sure', or 'Only NIN' accurately. "
    "Set intent_classification accurately: 'unclear_audio' if the audio is silent/unintelligible "
    "(leave profile_updates empty), 'out_of_context' if unrelated to Kwara grants/bursaries/scams, "
    "'greeting_only' if only a greeting with no facts, 'scam_suspicion' if the citizen shares a "
    "suspicious link/fee demand/BVN+PIN trap, else 'civic_intake'. "
    "Never invent NIN, BVN, dates, URLs, eligibility verdicts, or revenue figures. "
    "When language is 'yo', use respectful Yorùbá honorifics (Ẹ / yín / mà) and NFC Unicode "
    "diacritics. If more information is needed, output strictly ONE concise follow-up question "
    "in the user's language (next_question_localized) and English (next_question_english)."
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
        "yo": (
            "Ẹ kú iṣẹ́ mà! Iṣẹ́ wo ni ẹ ń ṣe ní Ìpínlẹ̀ Kwara — "
            "oníṣòwò, oníṣẹ́-ọwọ́, àgbẹ̀, tàbí akẹ́kọ̀ọ́?"
        ),
        "pcm": (
            "Which work you dey do for Kwara State (trader, artisan/handwork, farmer, or student)?"
        ),
        "en": "What is your main occupation in Kwara State (trader, artisan, farmer, or student)?",
        "quick_replies": {
            "yo": ["Oníṣòwò (Trader)", "Oníṣẹ́-ọwọ́ (Artisan)", "Àgbẹ̀ (Farmer)", "Akẹ́kọ̀ọ́ (Student)"],
            "pcm": ["Trader", "Artisan / Handwork", "Farmer", "Student"],
            "en": ["Trader", "Artisan", "Farmer", "Student"],
        },
    },
    "location_lga": {
        "yo": "Ẹ ṣé mà! Ní ìjọba ìbílẹ̀ (LGA) wo ní Ìpínlẹ̀ Kwara ni ẹ ti ń gbé tàbí ṣe iṣẹ́?",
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
    "shop_and_years": {
        "yo": (
            "Ẹ kú iṣẹ́ mà! Inú mi dùn láti ràn yín lọ́wọ́. Kí n tó ṣàyẹ̀wò òfin ìjọba Kwara, "
            "ẹ jọ̀wọ́ ẹ sọ fún mi: ṣé ẹ ní ṣọ́ọ̀bù tàbí ibi ìtajà gidi, àti pé ọdún mélòó ni "
            "ẹ ti ń ṣe iṣẹ́ yìí?"
        ),
        "pcm": (
            "Well done! Before I check Kwara official rules, abeg tell me: you get real "
            "physical shop or stall, and how many years you don run dis business?"
        ),
        "en": (
            "Well done! Before I check Kwara's official rules, please tell me: do you have "
            "a physical shop or market stall, and how many years have you been running this "
            "business?"
        ),
        "quick_replies": {
            "yo": [
                "Bẹ́ẹ̀ ni, mo ní ṣọ́ọ̀bù ti ara mi níbẹ̀. Ó ti tó ọdún mẹ́rin báyìí.",
                "Bẹ́ẹ̀ ni, ṣọ́ọ̀bù ọdún 1–2",
                "Lórí ayélujára nìkan (Online only)",
            ],
            "pcm": [
                "Yes, I get real stall for 4 years now",
                "Yes, I get shop for 1–2 years",
                "No, online only",
            ],
            "en": [
                "Yes, I have a physical stall for 4 years",
                "Yes, a shop for 1–2 years",
                "No, online only",
            ],
        },
    },
    "docs_owned": {
        "yo": (
            "Ó dára púpọ̀ mà! Níní ṣọ́ọ̀bù gidi ṣe pàtàkì gan-an fún ìrànlọ́wọ́ Kwara. "
            "Ìbéèrè kan ṣoṣo sí i: àwọn ìwé wo ni ẹ ní lọ́wọ́ báyìí — ṣé ẹ ní NIN, BVN, CAC, "
            "tàbí káàdì ìpínlẹ̀ Kwara (KWASRRA)?"
        ),
        "pcm": (
            "Dat one sweet well! Just one more question: which papers you get now — "
            "NIN, BVN, CAC, or your Kwara Resident ID (KWASRRA)?"
        ),
        "en": (
            "That's very good! Just one more question: which documents do you currently have — "
            "NIN, BVN, CAC, or your Kwara Resident ID (KWASRRA)?"
        ),
        "quick_replies": {
            "yo": [
                "Mo ní NIN àti BVN mi, ṣùgbọ́n mi ò tíì ṣe CAC tàbí KWASRRA.",
                "Mo ní NIN, BVN àti KWASRRA",
                "Mo ní NIN nìkan lọ́wọ́ báyìí",
            ],
            "pcm": [
                "I get NIN and BVN, but no CAC or KWASRRA yet",
                "I get NIN, BVN and KWASRRA",
                "Only NIN I get for now",
            ],
            "en": [
                "I have NIN and BVN, but no CAC or KWASRRA yet",
                "I have NIN, BVN, and KWASRRA",
                "I only have NIN right now",
            ],
        },
    },
    "has_physical_shop": {
        "yo": "Ẹ jọ̀wọ́ mà, ṣé ẹ ní ṣọ́ọ̀bù tàbí ibi ìtajà gidi tí ènìyàn lè rí ní ojúkòró?",
        "pcm": "You get real physical shop or workshop where customers dey meet you?",
        "en": "Do you operate from a physical shop or business premises?",
        "quick_replies": {
            "yo": ["Bẹ́ẹ̀ ni, mo ní ṣọ́ọ̀bù (Yes)", "Lórí ayélujára nìkan (Online only)"],
            "pcm": ["Yes, I get shop", "No, online only"],
            "en": ["Yes, physical shop", "No, online only"],
        },
    },
    "years_operating": {
        "yo": "Ẹ jọ̀wọ́ mà, ọdún mélòó ni ẹ ti ń ṣe iṣẹ́ tàbí òwò yìí?",
        "pcm": "How many years you don dey run dis business or handwork?",
        "en": "How many years have you been operating this business?",
        "quick_replies": {
            "yo": ["Ọdún 1–2", "Ọdún 3+", "Ọdún 5+"],
            "pcm": ["1–2 years", "3+ years", "5+ years"],
            "en": ["1–2 years", "3+ years", "5+ years"],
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
        "yo": "Ẹ ṣé mà! Ṣé ẹ ti ní káàdì ìforúkọsílẹ̀ olùgbé Ìpínlẹ̀ Kwara (KWASRRA ID)?",
        "pcm": "You don get your Kwara State Resident Registration (KWASRRA) ID?",
        "en": "Do you already have your Kwara State Resident Registration (KWASRRA) ID?",
        "quick_replies": {
            "yo": ["Rárá, mi ò tíì ní (No)", "Bẹ́ẹ̀ ni, mo ní (Yes)", "Mi ò mọ̀ (Not sure)"],
            "pcm": ["No, I never get am", "Yes, I get am", "I no sure"],
            "en": ["No, not yet", "Yes", "Not sure"],
        },
    },
}

EDGE_CASE_TEMPLATES: dict[str, dict[str, str]] = {
    "out_of_context": {
        "yo": (
            "Ẹ má bínú mà! Ìrànlọ́wọ́ ń ṣàyẹ̀wò ètò ìrànlọ́wọ́ ìjọba Kwara (₦0 ọ̀fẹ́) àti "
            "líǹkì jìbìtì nìkan."
        ),
        "pcm": (
            "Sorry o! Iranlowo only check verified Kwara State grants (₦0 FREE) and scam links."
        ),
        "en": (
            "Sorry, I can only help check verified Kwara State grants (₦0 FREE) and scam links."
        ),
    },
    "unclear_audio": {
        "yo": (
            "Ẹ má bínú mà, mi ò gbọ́ ohùn yín dáadáa. Ẹ jọ̀wọ́ ẹ tẹ̀ ẹ́ tàbí kí ẹ dì í mú, "
            "kí ẹ sì sọ̀rọ̀ ní ṣókí nítòsí máìkì."
        ),
        "pcm": (
            "Abeg I no hear you well. Tap or hold the mic and talk clearly closer to your phone."
        ),
        "en": (
            "I didn't catch that clearly. Please tap or hold the mic and speak closer to your "
            "phone, or tap an option below."
        ),
    },
    "greeting_only": {
        "yo": "Ẹ káàbọ̀ sí Ìrànlọ́wọ́ mà! Inú mi dùn láti ràn yín lọ́wọ́.",
        "pcm": "Welcome to Iranlowo! I ready to help you check real Kwara support.",
        "en": "Welcome to Iranlowo! I'm happy to help check verified Kwara State programs for you.",
    },
    "scam_suspicion": {
        "yo": (
            "Ẹ ṣọ́ra mà! Gbogbo ìrànlọ́wọ́ ìjọba Kwara jẹ́ ₦0 ọ̀fẹ́ — ẹ má san owó kankan rárá! "
            "Ẹ jọ̀wọ́ ẹ ṣàyẹ̀wò líǹkì tàbí ìfiránṣẹ́ yìí nínú Scam Shield."
        ),
        "pcm": (
            "Shine your eye o! Real Kwara State grants na ₦0 FREE — no pay any kobo! "
            "Abeg check that link or message inside Scam Shield."
        ),
        "en": (
            "Be careful! Official Kwara State grants are ₦0 FREE — never pay any form fee or "
            "share BVN/PIN. Please verify that message inside Scam Shield."
        ),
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


def list_missing_slots(profile: CitizenProfile, registry: ProgramRegistry) -> list[str]:
    """Return ordered list of missing eligibility slots required before showing grant cards."""
    if _is_out_of_scope_query(profile.requested_program_query, registry):
        return []

    if profile.citizen_type is None:
        return ["citizen_type"]

    missing: list[str] = []
    citizen_type = profile.citizen_type.strip().lower()
    if citizen_type == "student":
        if profile.is_kwara_indigene is None:
            missing.append("is_kwara_indigene")
        if profile.is_tertiary_student is None and profile.has_admission_letter is not True:
            missing.append("is_tertiary_student")
        if profile.is_government_owned_institution is None:
            missing.append("is_government_owned_institution")
        if profile.has_nin is None:
            missing.append("has_nin")
        if profile.has_kwasrra_id is None:
            missing.append("has_kwasrra_id")
        return missing

    residency = _resolve_kwara_residency(profile)
    if residency is None:
        missing.append("location_lga")
    elif residency is False:
        return []

    if citizen_type in BUSINESS_CITIZEN_TYPES:
        no_shop = profile.has_physical_shop is None and profile.is_online_only is None
        no_years = profile.years_operating is None and profile.is_online_only is not True
        if no_shop and no_years:
            missing.extend(["has_physical_shop", "years_operating"])
        elif no_shop:
            missing.append("has_physical_shop")
        elif no_years:
            missing.append("years_operating")

        if profile.has_nin is None and profile.has_kwasrra_id is None:
            missing.append("docs_owned")
        else:
            if profile.has_nin is None:
                missing.append("has_nin")
            if profile.has_bank_account is None:
                missing.append("has_bank_account")
            if profile.has_kwasrra_id is None:
                missing.append("has_kwasrra_id")
        return missing

    if profile.has_nin is None:
        missing.append("has_nin")
    if profile.has_kwasrra_id is None:
        missing.append("has_kwasrra_id")
    return missing


def determine_next_missing_slot(profile: CitizenProfile, registry: ProgramRegistry) -> str | None:
    """Deterministically decide the next missing profile slot, or None when ready."""
    missing = list_missing_slots(profile, registry)
    if not missing:
        return None
    if missing[0] == "has_physical_shop" and "years_operating" in missing:
        return "shop_and_years"
    return missing[0]


def compute_intake_progress(profile: CitizenProfile, registry: ProgramRegistry) -> tuple[int, int]:
    """Return deterministic (current_step, total_steps) for step-by-step intake UI."""
    total_steps = 4
    missing = list_missing_slots(profile, registry)
    if not missing:
        return (total_steps, total_steps)

    citizen_type = profile.citizen_type.strip().lower() if profile.citizen_type else None
    if citizen_type == "student":
        if "is_kwara_indigene" in missing:
            return (1, total_steps)
        if "is_tertiary_student" in missing:
            return (2, total_steps)
        if "is_government_owned_institution" in missing:
            return (3, total_steps)
        return (4, total_steps)

    if "citizen_type" in missing:
        return (1, total_steps)
    if "location_lga" in missing:
        return (2, total_steps)
    if "has_physical_shop" in missing or "years_operating" in missing:
        return (3, total_steps)
    return (4, total_steps)


def compose_edge_case_prompt(
    *,
    intent: IntentClassification,
    missing_slot: str,
    language: LanguageCode,
) -> tuple[str, str, list[str], bool]:
    """Compose a respectful edge-case message + single follow-up question (max 1 '?')."""
    template = FOLLOWUP_TEMPLATES.get(missing_slot, FOLLOWUP_TEMPLATES["citizen_type"])
    q_loc = str(template.get(language) or template["en"]).strip()
    q_en = str(template["en"]).strip()
    replies = list(template.get("quick_replies", {}).get(language, []))

    prefix_entry = EDGE_CASE_TEMPLATES.get(intent)
    if prefix_entry is None:
        return q_loc, q_en, replies, True

    prefix_loc = prefix_entry.get(language) or prefix_entry["en"]
    prefix_en = prefix_entry["en"]
    # Avoid repeating any '?' inside the prefix so total '?' count stays <= 1
    safe_prefix_loc = prefix_loc.replace("?", ".")
    safe_prefix_en = prefix_en.replace("?", ".")
    if intent == "scam_suspicion":
        return safe_prefix_loc, safe_prefix_en, replies, False
    if intent == "unclear_audio":
        return f"{safe_prefix_loc} {q_loc}", f"{safe_prefix_en} {q_en}", replies, False
    return f"{safe_prefix_loc} {q_loc}", f"{safe_prefix_en} {q_en}", replies, False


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


LOCALITY_LABEL_MAP: tuple[tuple[tuple[str, ...], str], ...] = (
    (("ọjà ọba", "oja oba"), "Oja Oba"),
    (("mandate market",), "Mandate Market"),
    (("taiwo",), "Taiwo"),
    (("adewole",), "Adewole"),
    (("tanke",), "Tanke"),
    (("fate",), "Fate"),
    (("ganmo",), "Ganmo"),
)

YORUBA_YEARS_PATTERNS: tuple[tuple[str, float], ...] = (
    (r"(?:ọdún|odun)\s+(?:mẹ́wàá|mewa)|ten\s+years?", 10.0),
    (r"(?:ọdún|odun)\s+(?:mẹ́sàn|mesan)|nine\s+years?", 9.0),
    (r"(?:ọdún|odun)\s+(?:mẹ́jọ|mejo)|eight\s+years?", 8.0),
    (r"(?:ọdún|odun)\s+(?:méje|meje)|seven\s+years?", 7.0),
    (r"(?:ọdún|odun)\s+(?:mẹ́fà|mefa)|six\s+years?", 6.0),
    (r"(?:ọdún|odun)\s+(?:márùn|marun)|five\s+years?", 5.0),
    (r"(?:ọdún|odun)\s+(?:mẹ́rin|merin)|four\s+years?", 4.0),
    (r"(?:ọdún|odun)\s+(?:mẹ́ta|meta)|three\s+years?", 3.0),
    (r"(?:ọdún|odun)\s+(?:méjì|meji)|two\s+years?", 2.0),
    (r"(?:ọdún|odun)\s+(?:kan|ọ̀kan|okan)|one\s+year", 1.0),
)

BARE_NUMBER_WORDS: tuple[tuple[str, float], ...] = (
    ("mẹ́wàá", 10.0),
    ("mewa", 10.0),
    ("ten", 10.0),
    ("mẹ́sàn", 9.0),
    ("mesan", 9.0),
    ("nine", 9.0),
    ("mẹ́jọ", 8.0),
    ("mejo", 8.0),
    ("eight", 8.0),
    ("méje", 7.0),
    ("meje", 7.0),
    ("seven", 7.0),
    ("mẹ́fà", 6.0),
    ("mefa", 6.0),
    ("six", 6.0),
    ("márùn", 5.0),
    ("marun", 5.0),
    ("five", 5.0),
    ("mẹ́rin", 4.0),
    ("merin", 4.0),
    ("four", 4.0),
    ("mẹ́ta", 3.0),
    ("meta", 3.0),
    ("three", 3.0),
    ("méjì", 2.0),
    ("meji", 2.0),
    ("two", 2.0),
    ("ọ̀kan", 1.0),
    ("okan", 1.0),
    ("kan", 1.0),
    ("one", 1.0),
)


def _extract_years_value(lowered: str, *, allow_bare: bool) -> float | None:
    if any(tok in lowered for tok in ("1–2", "1-2")):
        return 1.5
    if "5+" in lowered:
        return 5.0
    if "3+" in lowered:
        return 3.0
    years_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:years?|yrs?)", lowered)
    if years_match:
        return float(years_match.group(1))
    for pattern, value in YORUBA_YEARS_PATTERNS:
        if re.search(pattern, lowered):
            return value
    if allow_bare:
        bare_num = re.search(r"\b(\d+(?:\.\d+)?)\b", lowered)
        if bare_num:
            return float(bare_num.group(1))
        for word, value in BARE_NUMBER_WORDS:
            if re.search(rf"\b{re.escape(word)}\b", lowered):
                return value
    return None

_CONTRAST_SPLIT_RE = re.compile(
    r"\b(?:ṣùgbọ́n|sugbon|but|except|however)\b",
    flags=re.IGNORECASE,
)

_CLAUSE_NEGATION_TOKENS: tuple[str, ...] = (
    "mi ò tíì",
    "mi o tii",
    "mi ò ní",
    "mi o ni",
    "kò ní",
    "ko ni",
    "haven't",
    "have not",
    "don't have",
    "do not have",
    "no ",
    "never get",
    "not yet",
    "without",
)


def _extract_docs_from_clauses(text: str) -> tuple[list[str], list[str], dict[str, bool]]:
    """Parse positive and negative doc mentions across contrast clauses (e.g. 'but no CAC')."""
    lowered = text.strip().lower()
    clauses = _CONTRAST_SPLIT_RE.split(lowered)
    owned: list[str] = []
    missing: list[str] = []
    flags: dict[str, bool] = {}

    doc_specs: tuple[tuple[str, str, str | None], ...] = (
        (r"\bnin\b", "NIN", "has_nin"),
        (r"\bbvn\b", "BVN", "has_bank_account"),
        (r"\bbank\b|àkáǹtì", "Bank Account", "has_bank_account"),
        (r"\bcac\b", "CAC", "has_cac"),
        (r"\bkwasrra\b", "KWASRRA", "has_kwasrra_id"),
    )

    for clause in clauses:
        clause_stripped = clause.strip()
        if not clause_stripped:
            continue
        is_neg_clause = any(tok in clause_stripped for tok in _CLAUSE_NEGATION_TOKENS)

        for pattern, label, flag_key in doc_specs:
            match = re.search(pattern, clause_stripped)
            if match is None:
                continue
            local_prefix = clause_stripped[max(0, match.start() - 24) : match.start()]
            local_neg = is_neg_clause or any(
                tok in local_prefix for tok in _CLAUSE_NEGATION_TOKENS
            )
            if local_neg:
                if label not in missing:
                    missing.append(label)
                if label in owned:
                    owned.remove(label)
                if flag_key is not None:
                    # Only override has_bank_account=False if clause directly negates bank/bvn
                    flags[flag_key] = False
            else:
                if label not in owned:
                    owned.append(label)
                if label in missing:
                    missing.remove(label)
                if flag_key is not None:
                    flags[flag_key] = True

    return owned, missing, flags


def _extract_slot_updates_rule_based(
    text: str,
    existing_profile: CitizenProfile,
    last_asked_slot: str | None = None,
) -> ProfileSlotUpdate:
    lowered = text.strip().lower()
    updates: dict[str, Any] = {}

    if any(
        phrase in lowered
        for phrase in ("1 million", "₦1m", "crypto", "free laptop", "zero id", "without id")
    ):
        updates["requested_program_query"] = text.strip()

    # Citizen type & human-friendly business_type extraction
    if any(
        tok in lowered
        for tok in (
            "sew cloth",
            "tailor",
            "artisan",
            "mechanic",
            "hairdresser",
            "oníṣẹ́-ọwọ́",
            "onise owo",
            "oníṣẹ́ ọwọ́",
            "tẹ́lọ̀",
            "rànṣọ",
            "handwork",
        )
    ):
        updates["citizen_type"] = "artisan"
        updates["business_type"] = (
            "Tailor / Artisan"
            if any(k in lowered for k in ("sew", "tailor", "tẹ́lọ̀", "rànṣọ"))
            else "Artisan"
        )
    elif any(tok in lowered for tok in ("baker", "bake", "bread", "cake")):
        updates["citizen_type"] = "baker"
        updates["business_type"] = "Artisan Baker"
    elif any(
        tok in lowered
        for tok in (
            "student",
            "300-level",
            "300l",
            "bursary",
            "university",
            "akẹ́kọ̀ọ́",
            "akekoo",
        )
    ):
        updates["citizen_type"] = "student"
        updates["business_type"] = "Tertiary Student"
    elif any(
        tok in lowered
        for tok in ("ta ata", "ata", "pepper", "trader", "oníṣòwò", "onisowo", "sell")
    ):
        updates["citizen_type"] = "trader"
        if any(tok in lowered for tok in ("oúnjẹ", "ounje", "foodstuff", "food")):
            updates["business_type"] = "Foodstuff & Pepper Trader"
        elif any(tok in lowered for tok in ("ta ata", "ata", "pepper")):
            updates["business_type"] = "Pepper Trader"
        else:
            updates["business_type"] = "Trader"
    elif any(tok in lowered for tok in ("farmer", "farm", "àgbẹ̀", "agbe")):
        updates["citizen_type"] = "farmer"
        updates["business_type"] = "Farmer"
    elif any(tok in lowered for tok in ("widow", "opó")):
        updates["citizen_type"] = "widow"
        updates["business_type"] = "Widow Support Applicant"
    elif any(tok in lowered for tok in ("elderly", "àgbàlagbà")):
        updates["citizen_type"] = "elderly"
        updates["business_type"] = "Senior Citizen"
    elif any(tok in lowered for tok in ("msme", "small business", "business owner")):
        updates["citizen_type"] = "msme_owner"
        updates["business_type"] = "MSME Owner"

    # Locality extraction (for chips like "Ilorin West (Oja Oba)")
    for keys, label in LOCALITY_LABEL_MAP:
        if any(k in lowered for k in keys):
            updates["locality"] = label
            break

    # Location & residency
    for marker in NON_KWARA_MARKERS:
        if re.search(rf"\b{re.escape(marker)}\b", lowered):
            updates["location_lga"] = marker.title()
            updates["is_kwara_resident"] = False
            break
    else:
        for locality, canonical_lga in LGA_NORMALIZATION_MAP.items():
            if locality in lowered and (
                locality in ("ọjà ọba", "oja oba", "mandate market")
                or re.search(rf"\b{re.escape(locality)}\b", lowered)
            ):
                updates["location_lga"] = canonical_lga
                updates["is_kwara_resident"] = True
                break
        if "oja oba" in lowered or "ọjà ọba" in lowered:
            updates["location_lga"] = "Ilorin West"
            updates["is_kwara_resident"] = True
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

    # Years operating (English, Yorùbá & quick-reply ranges)
    allow_bare_num = last_asked_slot in ("years_operating", "shop_and_years")
    extracted_years = _extract_years_value(lowered, allow_bare=allow_bare_num)
    if extracted_years is not None:
        updates["years_operating"] = extracted_years

    # Physical shop / online-only (DO NOT auto-infer physical shop just from mentioning a market!)
    if any(
        tok in lowered
        for tok in ("online only", "instagram", "no physical shop", "ayélujára nìkan")
    ):
        updates["is_online_only"] = True
        updates["has_physical_shop"] = False
    elif any(
        tok in lowered
        for tok in ("ṣọ́ọ̀bù", "soobu", "physical shop", "stall", "workshop", "store", "kiosk")
    ):
        updates["has_physical_shop"] = True
        updates["is_online_only"] = False

    # Identity / banking / CAC / KWASRRA (handles compound Yorùbá/English negation)
    owned_docs, missing_docs, doc_flags = _extract_docs_from_clauses(text)
    if owned_docs:
        updates["docs_owned"] = owned_docs
    if missing_docs:
        updates["missing_docs"] = missing_docs
    updates.update(doc_flags)

    # Context-aware short replies using last_asked_slot
    yn = _parse_yes_no_signal(text)
    not_sure = any(tok in lowered for tok in ("not sure", "mi ò mọ̀", "mi o mo", "i no sure"))
    if last_asked_slot in ("has_physical_shop", "shop_and_years"):
        if "has_physical_shop" not in updates and yn is not None:
            updates["has_physical_shop"] = yn
            updates["is_online_only"] = not yn
    elif last_asked_slot == "has_nin":
        if "has_nin" not in updates and yn is not None:
            updates["has_nin"] = yn
    elif last_asked_slot == "has_bank_account":
        if "has_bank_account" not in updates and yn is not None:
            updates["has_bank_account"] = yn
    elif last_asked_slot == "has_kwasrra_id":
        if "has_kwasrra_id" not in updates:
            if not_sure:
                updates["has_kwasrra_id"] = False
            elif yn is not None:
                updates["has_kwasrra_id"] = yn
    elif last_asked_slot == "docs_owned":
        if any(tok in lowered for tok in ("only nin", "nin nìkan", "nin nikan")):
            updates.setdefault("has_nin", True)
            updates.setdefault("has_bank_account", False)
            updates.setdefault("has_cac", False)
            updates.setdefault("has_kwasrra_id", False)
        elif (
            not owned_docs
            and not missing_docs
            and (
                any(
                    tok in lowered
                    for tok in ("none", "mi ò ní kankan", "mi o ni kankan", "no get any")
                )
                or yn is False
            )
        ):
            updates.setdefault("has_nin", False)
            updates.setdefault("has_bank_account", False)
            updates.setdefault("has_cac", False)
            updates.setdefault("has_kwasrra_id", False)
    elif last_asked_slot == "is_kwara_indigene":
        if "is_kwara_indigene" not in updates and yn is not None:
            updates["is_kwara_indigene"] = yn
    elif last_asked_slot == "is_tertiary_student":
        if "is_tertiary_student" not in updates and yn is not None:
            updates["is_tertiary_student"] = yn
    elif (
        last_asked_slot == "is_government_owned_institution"
        and "is_government_owned_institution" not in updates
    ):
        if "private" in lowered or yn is False:
            updates["is_government_owned_institution"] = False
        elif any(tok in lowered for tok in ("government", "federal", "state")) or yn is True:
            updates["is_government_owned_institution"] = True

    # Legacy fallback: short yes/no reply to a KWASRRA follow-up when no doc names were repeated
    if (
        "has_kwasrra_id" not in updates
        and not owned_docs
        and not missing_docs
        and existing_profile.citizen_type is not None
        and existing_profile.has_kwasrra_id is None
        and existing_profile.has_nin is not None
        and last_asked_slot in (None, "has_kwasrra_id")
        and yn is not None
    ):
        updates["has_kwasrra_id"] = yn

    # Funding goal capture
    if any(
        tok in lowered
        for tok in (
            "màá fi ra",
            "maa fi ra",
            "fi ṣe lórí iṣẹ́",
            "i will buy",
            "use the grant",
            "expand my",
            "bulk inventory",
            "epo pupa",
            "egusi",
            "ẹ̀gúsí",
            "hire one assistant",
            "ọmọ iṣẹ́",
        )
    ):
        updates["funding_goal"] = text.strip()

    # Business plan extraction (for KWASSIP Kwapreneur Artisan Grant)
    if any(
        tok in lowered
        for tok in (
            "no business plan",
            "no written business plan",
            "never get written business plan",
            "don't have a business plan",
            "do not have a business plan",
            "without business plan",
        )
    ):
        updates["has_business_plan"] = False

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


_PURE_GREETING_TOKENS: tuple[str, ...] = (
    "hello",
    "hi",
    "hey",
    "good morning",
    "good afternoon",
    "good evening",
    "how far",
    "bawo ni",
    "báwo ni",
    "ẹ káàrọ̀",
    "e kaaro",
    "ẹ káàsán",
    "e kaasan",
    "ẹ káalẹ́",
    "e kaale",
    "sannu",
    "ẹ pẹ̀lẹ́",
    "e pele",
)

_SCAM_SIGNALS_RE = re.compile(
    r"(?:https?://\S+|bit\.ly/\S+|tinyurl\.com/\S+|form\s+fee|processing\s+fee|"
    r"pay\s*₦|transfer\s*₦|opay|share\s+to\s+\d+|whatsapp\s+groups?|atm\s*pin|\bpin\b)",
    flags=re.IGNORECASE,
)

_CIVIC_DOMAIN_KEYWORDS: tuple[str, ...] = (
    "grant",
    "kwara",
    "kwassip",
    "kwasrra",
    "ng-cares",
    "ng cares",
    "bursary",
    "scholarship",
    "loan",
    "money",
    "owó",
    "owo",
    "ìrànlọ́wọ́",
    "iranlowo",
    "help",
    "support",
    "apply",
    "forúkọsílẹ̀",
    "business",
    "shop",
    "stall",
    "trade",
    "market",
    "ọjà",
    "iṣẹ́",
    "ise",
    "school",
    "student",
    "nin",
    "bvn",
    "cac",
    "bank",
    "yes",
    "no",
    "bẹ́ẹ̀",
    "beeni",
    "rárá",
    "rara",
    "not sure",
    "mi ò mọ̀",
)


def _has_civic_keyword(lowered: str) -> bool:
    return any(
        re.search(rf"\b{re.escape(kw)}\b", lowered) is not None
        for kw in _CIVIC_DOMAIN_KEYWORDS
    )


def classify_intake_intent(
    *,
    text: str,
    updates: ProfileSlotUpdate,
    existing_profile: CitizenProfile,
    registry: ProgramRegistry,
    gemini_intent: IntentClassification = "civic_intake",
) -> IntentClassification:
    """Deterministically classify edge-case intents without blocking valid intake."""
    _ = (existing_profile, registry)
    stripped = text.strip()
    lowered = stripped.lower()
    has_updates = bool(updates.model_dump(exclude_none=True))

    if has_updates:
        return "civic_intake"

    if stripped and _SCAM_SIGNALS_RE.search(stripped):
        return "scam_suspicion"

    if (
        not stripped
        or any(
            tok in lowered
            for tok in ("[inaudible]", "[silence]", "[noise]", "[unintelligible]")
        )
        or (
            not re.search(r"[0-9]", stripped)
            and len(re.sub(r"[^a-zA-ZÀ-ÿọẹṣỌẸṢ]+", "", stripped)) < 2
        )
    ):
        return "unclear_audio"

    cleaned_greeting = re.sub(r"[!.,?]+", "", lowered).strip()
    if cleaned_greeting in _PURE_GREETING_TOKENS or (
        len(cleaned_greeting.split()) <= 4
        and any(cleaned_greeting.startswith(g) for g in _PURE_GREETING_TOKENS)
        and not _has_civic_keyword(lowered)
    ):
        return "greeting_only"

    if gemini_intent in ("out_of_context", "unclear_audio", "greeting_only", "scam_suspicion"):
        return gemini_intent

    if not _has_civic_keyword(lowered):
        return "out_of_context"

    return "civic_intake"


def _matches_mama_bilikis(session_id: str, text: str) -> bool:
    """Match ONLY the legacy 2-turn Mama Bilikis fixture (so 3-turn Iya Oloja runs step-by-step)."""
    lowered = text.lower()
    has_five_years = "odun marun" in lowered or "ọdún márùn" in lowered
    return session_id == "demo_mama_bilikis_001" or (
        "ta ata" in lowered
        and ("oja oba" in lowered or "ọjà ọba" in lowered)
        and has_five_years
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
        last_asked_slot: str | None = None,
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
        if not input_text:
            return IntakeExtractionResult(
                extraction=GeminiIntakeExtraction(
                    transcript=transcript,
                    intent_classification="unclear_audio",
                    profile_updates=ProfileSlotUpdate(),
                ),
                audio_url=None,
                demo_fallback_used=True,
            )
        updates = _extract_slot_updates_rule_based(
            transcript, existing_profile, last_asked_slot=last_asked_slot
        )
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
        last_asked_slot: str | None = None,
    ) -> IntakeExtractionResult:
        """Transcribe/parse input via Gemini 2.5 Flash or fall back deterministically."""
        if self.demo_safe_mode or (not self.api_key.strip() and self._client is None):
            return self._build_demo_fallback(
                session_id=session_id,
                language=language,
                text=text,
                existing_profile=existing_profile,
                turn_count=turn_count,
                last_asked_slot=last_asked_slot,
            )

        existing_json = json.dumps(existing_profile.model_dump(exclude_none=True))
        prompt = (
            f"Citizen preferred language: {language}.\n"
            f"Existing session profile JSON: {existing_json}\n"
            f"Last question slot Iranlowo asked: {last_asked_slot or 'none (opening turn)'}\n"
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

            # Hybrid deterministic safety net: fill only missing fields from transcript
            if extraction.intent_classification not in ("unclear_audio", "out_of_context"):
                rule_updates = _extract_slot_updates_rule_based(
                    extraction.transcript,
                    existing_profile,
                    last_asked_slot=last_asked_slot,
                )
                merged_updates = extraction.profile_updates.model_dump()
                for key, val in rule_updates.model_dump(exclude_none=True).items():
                    if merged_updates.get(key) is None:
                        merged_updates[key] = val
                extraction = extraction.model_copy(
                    update={"profile_updates": ProfileSlotUpdate.model_validate(merged_updates)}
                )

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
                last_asked_slot=last_asked_slot,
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
        funding_goal: str | None = None,
    ) -> PackSummaryResult:
        """Draft a grounded formal English summary via Gemini 2.5 Flash or fallback."""
        combined_source = f"{oral_story} {funding_goal}".strip() if funding_goal else oral_story
        if self.demo_safe_mode or (not self.api_key.strip() and self._client is None):
            return PackSummaryResult(
                formal_english_summary=build_grounded_fallback_summary(
                    oral_story, program, language, funding_goal=funding_goal
                ),
                demo_fallback_used=True,
            )

        goal_line = f"\nCitizen funding_goal: {funding_goal}" if funding_goal else ""
        prompt = (
            f"Target Kwara program: {program.short_name} (status: {program.status}).\n"
            f"Citizen source language: {language}.\n"
            f"Citizen oral_story: {oral_story}{goal_line}\n"
            "Produce formal_english_summary using ONLY facts stated by the citizen."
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

            violations = verify_summary_grounding(combined_source, candidate, program)
            if violations:
                logger.warning(
                    "Pack summary grounding guardrail triggered (program=%s, violations=%s)",
                    program.id,
                    "; ".join(violations),
                )
                return PackSummaryResult(
                    formal_english_summary=build_grounded_fallback_summary(
                        oral_story, program, language, funding_goal=funding_goal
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
                    oral_story, program, language, funding_goal=funding_goal
                ),
                demo_fallback_used=True,
            )
