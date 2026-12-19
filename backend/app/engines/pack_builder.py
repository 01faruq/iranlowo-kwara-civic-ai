import re

from app.schemas.eligibility import CitizenProfile
from app.schemas.pack import ChecklistItem
from app.schemas.programs import Program, ProgramRegistry
from app.schemas.scam import LanguageCode

ENGLISH_NUMBER_WORDS: dict[str, str] = {
    "zero": "0",
    "one": "1",
    "two": "2",
    "three": "3",
    "four": "4",
    "five": "5",
    "six": "6",
    "seven": "7",
    "eight": "8",
    "nine": "9",
    "ten": "10",
    "eleven": "11",
    "twelve": "12",
    "thirteen": "13",
    "fourteen": "14",
    "fifteen": "15",
    "sixteen": "16",
    "seventeen": "17",
    "eighteen": "18",
    "nineteen": "19",
    "twenty": "20",
    "thirty": "30",
    "forty": "40",
    "fifty": "50",
}

YORUBA_NUMBER_PATTERNS: tuple[tuple[str, str], ...] = (
    (r"ọ̀kan|okan", "1"),
    (r"méjì|meji", "2"),
    (r"mẹ́ta|meta", "3"),
    (r"mẹ́rin|merin", "4"),
    (r"márùn-ún|márùn|marun-un|marun", "5"),
    (r"mẹ́fà|mefa", "6"),
    (r"méje|meje", "7"),
    (r"mẹ́jọ|mejo", "8"),
    (r"mẹ́sàn-án|mẹ́sàn|mesan", "9"),
    (r"mẹ́wàá|mewaa|mewa", "10"),
)

FINANCIAL_TERM_PATTERNS: tuple[tuple[str, str], ...] = (
    (r"₦", "currency symbol (₦)"),
    (r"\bngn\b", "NGN currency reference"),
    (r"\bnaira\b", "naira amount"),
    (r"\brevenue\b", "revenue figure"),
    (r"\bturnover\b", "turnover figure"),
    (r"\bprofit\b", "profit figure"),
    (r"\bmonthly\s+sales\b", "monthly sales figure"),
    (r"\bincome\b", "income figure"),
)

STAFF_TERM_PATTERNS: tuple[str, ...] = (
    r"\bstaff\b",
    r"\bemployees?\b",
    r"\bworkers?\b",
    r"\bapprentices?\b",
)

STORY_STAFF_INDICATORS: tuple[str, ...] = (
    r"\bstaff\b",
    r"\bemployees?\b",
    r"\bworkers?\b",
    r"\bapprentices?\b",
    r"\bassistants?\b",
    r"ọmọ\s+iṣẹ́",
    r"omo\s+ise",
    r"òṣìṣẹ́",
    r"\bosise\b",
    r"\bhelpers?\b",
)

LOCATION_PATTERNS: tuple[tuple[str, str], ...] = (
    (r"ọjà\s+ọba|oja\s+oba", "Oja Oba Market"),
    (r"mandate\s+market", "Mandate Market"),
    (r"\btanke\b", "Tanke"),
    (r"\bfate\b", "Fate"),
    (r"\bganmo\b", "Ganmo"),
    (r"\btaiwo\b", "Taiwo"),
    (r"\badewole\b", "Adewole"),
)

LGA_PATTERNS: tuple[tuple[str, str], ...] = (
    (r"ilorin\s+west", "Ilorin West LGA"),
    (r"ilorin\s+south", "Ilorin South LGA"),
    (r"ilorin\s+east", "Ilorin East LGA"),
    (r"\boffa\b", "Offa"),
    (r"\basa\b", "Asa LGA"),
    (r"\bbaruten\b", "Baruten LGA"),
    (r"\bedu\b", "Edu LGA"),
    (r"\bekiti\b", "Ekiti LGA"),
    (r"\bifelodun\b", "Ifelodun LGA"),
    (r"\birepodun\b", "Irepodun LGA"),
    (r"\bisin\b", "Isin LGA"),
    (r"\bkaiama\b", "Kaiama LGA"),
    (r"\bmoro\b", "Moro LGA"),
    (r"oke[\s-]ero", "Oke Ero LGA"),
    (r"\boyun\b", "Oyun LGA"),
    (r"\bpat[ie]gi\b", "Patigi LGA"),
)


def _normalize_numeric_token(raw: str) -> str:
    cleaned = raw.replace(",", "").strip()
    if "." in cleaned:
        try:
            val = float(cleaned)
            if val.is_integer():
                return str(int(val))
            return f"{val:g}"
        except ValueError:
            return cleaned
    return cleaned.lstrip("0") or "0"


def extract_grounded_numbers(text: str) -> set[str]:
    """Extract normalized numeric tokens explicitly stated in English, Pidgin, or Yorùbá."""
    lowered = text.lower()
    numbers: set[str] = set()

    for match in re.findall(r"\b\d+(?:,\d{3})*(?:\.\d+)?\b", lowered):
        numbers.add(_normalize_numeric_token(match))

    # Handle level tokens like 300L / 300-level
    for match in re.findall(r"\b(\d{2,3})l\b", lowered):
        numbers.add(_normalize_numeric_token(match))

    for word, digit in ENGLISH_NUMBER_WORDS.items():
        if re.search(rf"\b{word}\b", lowered):
            numbers.add(digit)

    for pattern, digit in YORUBA_NUMBER_PATTERNS:
        if re.search(pattern, lowered):
            numbers.add(digit)

    return numbers


def verify_summary_grounding(
    oral_story: str,
    candidate_summary: str,
    program: Program,
) -> list[str]:
    """Deterministically verify that candidate_summary contains zero invented numbers or claims."""
    violations: list[str] = []
    story_lower = oral_story.lower()
    summary_lower = candidate_summary.lower()

    for pattern, label in FINANCIAL_TERM_PATTERNS:
        if re.search(pattern, summary_lower) and not re.search(pattern, story_lower):
            violations.append(f"Ungrounded {label} not present in citizen oral story.")

    story_mentions_staff = any(re.search(pat, story_lower) for pat in STORY_STAFF_INDICATORS)
    if not story_mentions_staff:
        for pattern in STAFF_TERM_PATTERNS:
            if re.search(pattern, summary_lower):
                violations.append("Ungrounded staff/employee count not stated in oral story.")
                break

    grounded_numbers = extract_grounded_numbers(oral_story)
    allowed_program_numbers = extract_grounded_numbers(
        f"{program.name} {program.short_name}"
    )
    allowed_numbers = grounded_numbers | allowed_program_numbers

    summary_numbers = extract_grounded_numbers(candidate_summary)
    ungrounded_numbers = sorted(summary_numbers - allowed_numbers)
    if ungrounded_numbers:
        violations.append(
            f"Ungrounded numeric values in summary: {', '.join(ungrounded_numbers)}."
        )

    return violations


def _extract_years_from_story(story_lower: str) -> str | None:
    match = re.search(r"(\d+(?:\.\d+)?)\s*(?:years?|yrs?)", story_lower)
    if match:
        return _normalize_numeric_token(match.group(1))
    for pattern, digit in YORUBA_NUMBER_PATTERNS:
        if re.search(rf"(?:ọdún|odun)\s+(?:{pattern})", story_lower):
            return digit
    for word, digit in ENGLISH_NUMBER_WORDS.items():
        if re.search(rf"\b{word}\s+(?:years?|yrs?)\b", story_lower):
            return digit
    return None


def _extract_explicit_staff_from_story(story_lower: str) -> str | None:
    match = re.search(
        r"\b(\d+)\s+(?:staff|employees?|workers?|apprentices?)\b",
        story_lower,
    )
    if match:
        return _normalize_numeric_token(match.group(1))
    return None


def _build_funding_goal_sentence(goal_text: str) -> str:
    """Produce a grounded English sentence describing the citizen's stated funding goal."""
    cleaned = goal_text.strip()
    lowered = cleaned.lower()
    items: list[str] = []
    if any(tok in lowered for tok in ("ata", "pepper")):
        items.append("pepper")
    if any(tok in lowered for tok in ("epo pupa", "palm oil")):
        items.append("palm oil")
    if any(tok in lowered for tok in ("ẹ̀gúsí", "egusi")):
        items.append("egusi")
    mentions_assistant = any(
        tok in lowered for tok in ("ọmọ iṣẹ́", "omo ise", "assistant", "apprentice", "helper")
    )

    if items:
        joined_items = ", ".join(items)
        if mentions_assistant:
            return (
                f"I am applying for operational support to expand bulk inventory "
                f"({joined_items}) and employ one local market assistant."
            )
        return (
            f"I am applying for operational support to expand bulk inventory ({joined_items})."
        )
    if mentions_assistant:
        return "I am applying for operational support to employ one local market assistant."
    # Keep arbitrary English goals verbatim without inventing numbers or currency.
    sanitized = cleaned.rstrip(".")
    return f"I plan to use the support for: {sanitized}."


def build_grounded_fallback_summary(
    oral_story: str,
    program: Program,
    language: LanguageCode = "en",
    funding_goal: str | None = None,
) -> str:
    """Build a strictly grounded formal English summary using ONLY facts stated by the citizen."""
    _ = language
    story_lower = oral_story.strip().lower()

    # 1. Role / occupation
    if any(tok in story_lower for tok in ("ta ata", "ata", "pepper")) and any(
        tok in story_lower for tok in ("oúnjẹ", "ounje", "foodstuff", "food")
    ):
        role = "foodstuff and pepper trader"
    elif any(tok in story_lower for tok in ("ta ata", "pepper")):
        role = "pepper trader"
    elif any(tok in story_lower for tok in ("sew cloth", "tailor")):
        role = "tailor and garment artisan"
    elif any(tok in story_lower for tok in ("baker", "bake", "bread", "cake")):
        role = "artisan baker"
    elif any(tok in story_lower for tok in ("student", "300-level", "300l", "bursary")):
        level_match = re.search(r"\b(\d{3})[\s-]?l(?:evel)?\b", story_lower)
        level_prefix = f"{level_match.group(1)}-level " if level_match else ""
        indigene_prefix = "Kwara State indigene " if "indigene" in story_lower else ""
        inst_suffix = ""
        if "federal university" in story_lower:
            inst_suffix = " at a federal university"
        elif "state university" in story_lower:
            inst_suffix = " at a state university"
        role = f"{level_prefix}{indigene_prefix}tertiary student{inst_suffix}".strip()
    elif any(tok in story_lower for tok in ("farmer", "farm")):
        role = "farmer"
    elif any(tok in story_lower for tok in ("trader", "oníṣòwò", "sell", "foodstuff")):
        role = "trader"
    elif "artisan" in story_lower:
        role = "artisan"
    else:
        role = "Kwara State applicant"

    # 2. Location (only what is stated in oral_story)
    location_parts: list[str] = []
    for pattern, label in LOCATION_PATTERNS:
        if re.search(pattern, story_lower):
            location_parts.append(label)
            break
    for pattern, label in LGA_PATTERNS:
        if re.search(pattern, story_lower):
            location_parts.append(label)
            break
    if not location_parts and "ilorin" in story_lower:
        location_parts.append("Ilorin")
    if "kwara" in story_lower or location_parts:
        location_parts.append("Kwara State")

    location_phrase = ", ".join(location_parts)

    # 3. Physical shop, years operating, explicit staff count (ONLY if stated)
    has_shop = any(
        tok in story_lower for tok in ("ṣọ́ọ̀bù", "soobu", "physical shop", "stall", "workshop")
    )
    years = _extract_years_from_story(story_lower)
    explicit_staff = _extract_explicit_staff_from_story(story_lower)

    is_student = "student" in role
    if is_student:
        sentence_1 = f"I am a {role}"
        if location_phrase:
            sentence_1 += f" in {location_phrase}"
        sentence_1 += "."
    else:
        sentence_1 = f"I am a {role}"
        if has_shop:
            sentence_1 += " operating from a physical shop"
        elif location_phrase or years:
            sentence_1 += " operating"
        if location_phrase:
            sentence_1 += f" at {location_phrase}" if has_shop else f" in {location_phrase}"
        if years:
            unit = "year" if years == "1" else "years"
            sentence_1 += f" for {years} {unit}"
        if explicit_staff:
            unit = "staff member" if explicit_staff == "1" else "staff members"
            sentence_1 += f" with {explicit_staff} {unit}"
        sentence_1 += "."

    # 4. Credentials / readiness facts explicitly stated
    pos_creds: list[str] = []
    neg_creds: list[str] = []

    if "nin" in story_lower:
        if any(neg in story_lower for neg in ("no nin", "without nin", "don't have nin")):
            neg_creds.append("a NIN")
        else:
            pos_creds.append("a valid NIN")

    if "bank" in story_lower or "àkáǹtì" in story_lower:
        if any(neg in story_lower for neg in ("no bank", "don't have bank")):
            neg_creds.append("a personal bank account")
        else:
            pos_creds.append("a personal bank account")

    if "admission letter" in story_lower:
        pos_creds.append("an admission letter")

    if "no cac" in story_lower or "mi ò ní cac" in story_lower or "mi o ni cac" in story_lower:
        neg_creds.append("CAC business registration")
    elif re.search(r"\bcac\b", story_lower):
        pos_creds.append("CAC business registration")

    if "kwasrra" in story_lower:
        if any(
            neg in story_lower
            for neg in ("don't have kwasrra", "no kwasrra", "mi ò tíì ní kwasrra", "not yet")
        ):
            neg_creds.append("a KWASRRA ID")
        else:
            pos_creds.append("a KWASRRA ID")

    sentences = [sentence_1]
    if pos_creds or neg_creds:
        parts: list[str] = []
        if pos_creds:
            joined_pos = (
                pos_creds[0]
                if len(pos_creds) == 1
                else f"{', '.join(pos_creds[:-1])} and {pos_creds[-1]}"
            )
            parts.append(f"I have {joined_pos}")
        if neg_creds:
            joined_neg = (
                neg_creds[0]
                if len(neg_creds) == 1
                else f"{', '.join(neg_creds[:-1])} and {neg_creds[-1]}"
            )
            connector = "and I do not currently have" if parts else "I do not currently have"
            parts.append(f"{connector} {joined_neg}")
        sentences.append(f"{', '.join(parts)}.")

    if funding_goal and funding_goal.strip():
        sentences.append(_build_funding_goal_sentence(funding_goal))
    elif program.status == "CLOSED":
        sentences.append(
            f"I am preparing my required documents ahead of the next official cycle of the "
            f"{program.short_name}."
        )
    else:
        sentences.append(
            f"I am preparing my application for the {program.short_name} to support my "
            f"ongoing activities in Kwara State."
        )

    return " ".join(sentences)


def build_official_urls(
    program: Program,
    profile: CitizenProfile,
    registry: ProgramRegistry,
) -> list[str]:
    """Assemble verified HTTPS official URLs deterministically from data/kwara_programs.json."""
    urls: list[str] = list(program.official_urls)
    if (
        program.rules.requires_kwasrra_id or program.rules.recommended_kwasrra_id
    ) and profile.has_kwasrra_id is not True:
        kwasrra = next((p for p in registry.programs if p.id == "kwasrra_resident_id"), None)
        if kwasrra is not None and kwasrra.official_urls:
            primary = kwasrra.official_urls[0]
            if primary not in urls:
                urls.append(primary)
    return urls


def build_readiness_checklist(
    program: Program,
    profile: CitizenProfile,
) -> list[ChecklistItem]:
    """Deterministically build a structured readiness checklist from verified rules and profile."""
    items: list[ChecklistItem] = []

    if program.status == "CLOSED":
        deadline_note = (
            f"{program.application_deadline.strftime('%B %-d, %Y')} "
            f"({program.application_deadline.isoformat()})"
            if program.application_deadline is not None
            else "the official closing date"
        )
        items.append(
            ChecklistItem(
                item=f"{program.short_name} Portal Status (Closed)",
                status="WAITLIST",
                action_step=(
                    f"Application portal CLOSED on {deadline_note}. Do NOT pay anyone claiming "
                    "it is open. Complete the steps below ahead of the next official cycle."
                ),
            )
        )
    elif program.status == "PREPARING_OPENING":
        items.append(
            ChecklistItem(
                item=f"{program.short_name} Portal Opening",
                status="ACTION_NEEDED",
                action_step=(
                    "Kwara State is cleared for NG-CARES 2.0. Prepare your documents now and "
                    "wait for the official Kwara State portal announcement — fee is ₦0."
                ),
            )
        )

    covered_keywords: set[str] = set()

    if program.rules.requires_nin:
        covered_keywords.add("nin")
        items.append(
            ChecklistItem(
                item="Valid National Identification Number (NIN)",
                status="READY" if profile.has_nin is True else "ACTION_NEEDED",
                action_step=(
                    "Keep your NIN slip ready for verification (never share ATM PIN or OTP)."
                    if profile.has_nin is True
                    else "Obtain or retrieve your NIN slip from an official NIMC center."
                ),
            )
        )

    if program.rules.requires_bank_account:
        covered_keywords.add("bank")
        items.append(
            ChecklistItem(
                item="Active Personal Bank Account",
                status="READY" if profile.has_bank_account is True else "ACTION_NEEDED",
                action_step=(
                    "Keep your personal bank account details ready (never share ATM PIN or OTP)."
                    if profile.has_bank_account is True
                    else "Open an active personal bank account in your own matching legal name."
                ),
            )
        )

    if program.rules.requires_physical_location:
        if profile.has_physical_shop is True:
            years_label = (
                f" ({profile.years_operating:g} years)"
                if profile.years_operating is not None
                else ""
            )
            items.append(
                ChecklistItem(
                    item=f"Physical Shop / Business Premises{years_label}",
                    status="READY",
                    action_step="Meets physical-premises requirement; keep shop photo ready.",
                )
            )
        else:
            items.append(
                ChecklistItem(
                    item="Verifiable Physical Shop / Business Premises",
                    status="ACTION_NEEDED",
                    action_step=(
                        "This program requires a physical business location; online-only "
                        "businesses are excluded."
                    ),
                )
            )

    if program.rules.requires_kwasrra_id or program.rules.recommended_kwasrra_id:
        covered_keywords.add("kwasrra")
        label = (
            "KWASRRA Resident ID (Mandatory SSID)"
            if program.rules.requires_kwasrra_id
            else "KWASRRA Resident ID (Recommended Prerequisite)"
        )
        items.append(
            ChecklistItem(
                item=label,
                status="READY" if profile.has_kwasrra_id is True else "ACTION_NEEDED",
                action_step=(
                    "Keep your 11-digit KWASRRA SSID certificate ready for portal verification."
                    if profile.has_kwasrra_id is True
                    else (
                        "Pre-register free at https://www.kwasrra.ng, then visit Harmony Hub "
                        "(Fate Road, Ilorin) or your nearest Kwara LGA center for biometrics."
                    )
                ),
            )
        )

    if program.rules.requires_business_plan:
        covered_keywords.add("business plan")
        items.append(
            ChecklistItem(
                item="Short Written Business Plan / Trade Summary",
                status="READY" if profile.has_business_plan is True else "ACTION_NEEDED",
                action_step=(
                    "Keep your concise business summary ready for upload."
                    if profile.has_business_plan is True
                    else (
                        "Use the grounded Formal English Summary generated in this Readiness Pack "
                        "as the base for your written trade summary."
                    )
                ),
            )
        )

    for doc in program.required_documents:
        doc_lower = doc.lower()
        if any(kw in doc_lower for kw in covered_keywords):
            continue
        if "admission letter" in doc_lower and profile.has_admission_letter is True:
            items.append(
                ChecklistItem(
                    item=doc,
                    status="READY",
                    action_step="Ensure the full name on your admission letter matches all IDs.",
                )
            )
            continue
        if "photo of physical shop" in doc_lower:
            is_verified = profile.has_shop_photo is True
            items.append(
                ChecklistItem(
                    item="Clear Shop Photo (Physical Premises)",
                    status="READY" if is_verified else "ACTION_NEEDED",
                    action_step=(
                        "Shop/stall photo verified in memory (0 bytes stored)."
                        if is_verified
                        else "Take a bright, clear photo of your physical shop or workshop front."
                    ),
                )
            )
            continue
        items.append(
            ChecklistItem(
                item=doc,
                status="ACTION_NEEDED",
                action_step=f"Prepare a clear, legible copy of: {doc}.",
            )
        )

    return items


def build_whatsapp_share_text(
    program: Program,
    formal_english_summary: str,
    checklist: list[ChecklistItem],
    official_urls: list[str],
) -> str:
    """Format a clean, copy-ready WhatsApp summary with zero PII and ₦0 fee reminder."""
    lines = [
        "IRANLOWO READINESS PACK (KWARA STATE)",
        f"Program: {program.name}",
        "Fee: ₦0 (100% FREE — ignore any paid links or agent fees)",
    ]

    if program.status == "CLOSED" and program.application_deadline is not None:
        deadline_human = program.application_deadline.strftime("%B %-d, %Y")
        lines.append(
            f"Status: CLOSED on {deadline_human} ({program.application_deadline.isoformat()}) "
            "— prepare now for next official cycle"
        )

    lines.extend(["", "FORMAL SUMMARY (ENGLISH):", formal_english_summary])

    ready_items = [item for item in checklist if item.status == "READY"]
    if ready_items:
        lines.append("")
        lines.append("READY:")
        for item in ready_items:
            lines.append(f"- {item.item}")

    pending_items = [item for item in checklist if item.status != "READY"]
    if pending_items:
        lines.append("")
        lines.append("NEXT STEPS:")
        for idx, item in enumerate(pending_items, start=1):
            lines.append(f"{idx}. {item.item}: {item.action_step}")

    lines.append("")
    lines.append("OFFICIAL PORTALS ONLY:")
    for url in official_urls:
        lines.append(f"- {url}")

    lines.append("")
    lines.append(f"OFFICIAL OFFICE: {program.official_office}")
    return "\n".join(lines)
