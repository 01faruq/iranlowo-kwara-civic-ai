import re
from datetime import date

from app.schemas.eligibility import (
    CitizenProfile,
    EligibilityMatchResponse,
    MatchStatus,
    ProgramMatch,
)
from app.schemas.programs import Program, ProgramRegistry

KWARA_LGAS: frozenset[str] = frozenset(
    {
        "asa",
        "baruten",
        "edu",
        "ekiti",
        "ifelodun",
        "ilorin east",
        "ilorin south",
        "ilorin west",
        "irepodun",
        "isin",
        "kaiama",
        "moro",
        "offa",
        "oke ero",
        "oke-ero",
        "oyun",
        "patigi",
        "pategi",
    }
)

KWARA_KNOWN_LOCALITIES: tuple[str, ...] = (
    "ilorin",
    "oja oba",
    "tanke",
    "fate",
    "omu-aran",
    "omu aran",
    "jebba",
    "lafiagi",
    "share",
    "ganmo",
    "mandate market",
    "taiwo",
    "adewole",
)

NON_KWARA_MARKERS: tuple[str, ...] = (
    "oyo",
    "ibadan",
    "lagos",
    "ikeja",
    "abuja",
    "fct",
    "kano",
    "ogun",
    "abeokuta",
    "osun",
    "osogbo",
    "ondo",
    "akure",
    "rivers",
    "port harcourt",
    "kaduna",
    "enugu",
    "anambra",
    "ogbomoso",
    "benue",
    "niger state",
    "kogi",
)

VERIFIED_PROGRAM_ALIASES: tuple[str, ...] = (
    "owo isowo",
    "owo arugbo",
    "petty trader",
    "kwassip",
    "kwapreneur",
    "ng-cares",
    "ng cares",
    "kwaracares",
    "bursary",
    "scholarship",
    "kwssb",
    "kwasrra",
    "ssid",
    "resident id",
    "resident registration",
)

OUT_OF_SCOPE_CLAIM_TRIGGERS: tuple[str, ...] = (
    "zero id",
    "no id",
    "without id",
    "without nin",
    "instant",
    "crypto",
    "free laptop",
    "1 million",
    "₦1m",
    "500k",
    "million",
)

MATCH_PRIORITY: dict[MatchStatus, int] = {
    "ELIGIBLE": 0,
    "CONDITIONAL": 1,
    "CLOSED_WAITLIST": 2,
    "INELIGIBLE": 3,
}


def _contains_marker(text: str, marker: str) -> bool:
    return re.search(rf"\b{re.escape(marker)}\b", text) is not None


def _resolve_kwara_residency(profile: CitizenProfile) -> bool | None:
    """Resolve Kwara State residency deterministically from explicit flags or location text."""
    if profile.is_kwara_resident is not None:
        return profile.is_kwara_resident

    if profile.state_of_residence is not None and profile.state_of_residence.strip():
        state_norm = profile.state_of_residence.strip().lower()
        return "kwara" in state_norm

    if profile.location_lga is not None and profile.location_lga.strip():
        lga_norm = profile.location_lga.strip().lower()
        if any(_contains_marker(lga_norm, marker) for marker in NON_KWARA_MARKERS):
            return False
        if (
            lga_norm in KWARA_LGAS
            or "kwara" in lga_norm
            or any(_contains_marker(lga_norm, loc) for loc in KWARA_KNOWN_LOCALITIES)
            or any(_contains_marker(lga_norm, lga) for lga in KWARA_LGAS)
        ):
            return True

    return None


def _is_out_of_scope_query(query: str | None, registry: ProgramRegistry) -> bool:
    """Return True if the requested program claim is fabricated or outside the verified registry."""
    if query is None or not query.strip():
        return False

    q = query.strip().lower()
    if any(trigger in q for trigger in OUT_OF_SCOPE_CLAIM_TRIGGERS):
        return True

    if any(alias in q for alias in VERIFIED_PROGRAM_ALIASES):
        return False

    for program in registry.programs:
        if (
            program.id.lower() in q
            or program.short_name.lower() in q
            or program.name.lower() in q
        ):
            return False

    return True


def _extract_fallback_urls(registry: ProgramRegistry) -> list[str]:
    """Extract verified official Kwara fallback URLs directly from the program registry."""
    all_urls: list[str] = []
    for program in registry.programs:
        for url in program.official_urls:
            if url not in all_urls:
                all_urls.append(url)

    preferred_hosts = ("https://kwassip.kwarastate.gov.ng", "https://kwarastate.gov.ng")
    fallback = [url for url in preferred_hosts if url in all_urls]
    return fallback if fallback else all_urls[:2]


def _evaluate_single_program(
    program: Program,
    profile: CitizenProfile,
    residency: bool | None,
    today: date,
) -> tuple[ProgramMatch, bool]:
    """Evaluate a single verified Kwara program deterministically against a citizen profile."""
    rules = program.rules
    passed: list[str] = []
    failed: list[str] = []
    missing: list[str] = []
    has_hard_failure = False
    failed_informal_tenure = False

    # 1. Citizen type
    citizen_type = profile.citizen_type.strip().lower() if profile.citizen_type else None
    if citizen_type is None:
        missing.append(
            f"Confirm applicant category ({', '.join(rules.allowed_citizen_types)})."
        )
    elif citizen_type in {c.lower() for c in rules.allowed_citizen_types}:
        passed.append(f"Applicant category '{citizen_type}' matches program target group.")
    else:
        has_hard_failure = True
        failed.append(
            f"Applicant category '{citizen_type}' is outside allowed groups "
            f"({', '.join(rules.allowed_citizen_types)})."
        )

    # 2. Kwara residency
    if rules.requires_kwara_residency:
        effective_residency = residency
        if (
            program.category == "civic_id_prerequisite"
            and effective_residency is None
            and profile.is_kwara_indigene is True
        ):
            effective_residency = True

        if effective_residency is True:
            passed.append("Confirmed Kwara State residency.")
        elif effective_residency is False:
            has_hard_failure = True
            failed.append(
                "Requires Kwara State residency; applicants operating or residing outside "
                "Kwara State are ineligible."
            )
        else:
            missing.append("Confirm current LGA or residency in Kwara State.")

    # 3. Kwara indigene status
    if rules.requires_kwara_indigene:
        if profile.is_kwara_indigene is True:
            passed.append("Confirmed Kwara State indigene status.")
        elif profile.is_kwara_indigene is False or (
            profile.is_kwara_indigene is None and residency is False
        ):
            has_hard_failure = True
            failed.append(
                "Requires Kwara State indigene status; non-Kwara indigenes are ineligible."
            )
        else:
            missing.append("Confirm Kwara State indigene status (LGA citizenship certificate).")

    # 4. Physical shop / online-only exclusion
    if rules.excludes_online_only or rules.requires_physical_location:
        if (rules.excludes_online_only and profile.is_online_only is True) or (
            rules.requires_physical_location and profile.has_physical_shop is False
        ):
            has_hard_failure = True
            failed.append(
                "Online-only businesses are strictly excluded; a verifiable physical shop or "
                "business premises is required."
            )
        elif profile.has_physical_shop is True:
            passed.append("Has verifiable physical shop or business premises.")
        else:
            missing.append(
                "Confirm whether the business operates from a physical shop or premises."
            )

    # 5. Prior NG-CARES Phase 1 beneficiary exclusion
    if rules.excludes_prior_ng_cares_beneficiary:
        if profile.prior_ng_cares_beneficiary is True:
            has_hard_failure = True
            failed.append("Previous NG-CARES Phase 1 beneficiaries are excluded from NG-CARES 2.0.")
        elif profile.prior_ng_cares_beneficiary is False:
            passed.append("Confirmed not a previous NG-CARES Phase 1 beneficiary.")

    # 6. Business operating tenure (3-year informal vs 2-year formal CAC)
    if rules.min_years_informal > 0 or rules.min_years_formal_cac > 0:
        if profile.has_cac is True:
            required_years = rules.min_years_formal_cac
            if profile.years_operating is None:
                missing.append(
                    f"Confirm years operating (minimum {required_years} years "
                    "for formal CAC firms)."
                )
            elif profile.years_operating >= required_years:
                passed.append(
                    f"Meets {required_years}-year formal CAC business operating requirement "
                    f"({profile.years_operating:g} years)."
                )
            else:
                has_hard_failure = True
                failed.append(
                    f"Formal CAC businesses require at least {required_years} years operating "
                    f"(reported {profile.years_operating:g} years)."
                )
        else:
            required_years = rules.min_years_informal
            if profile.years_operating is None:
                missing.append(
                    f"Confirm years operating (minimum {required_years} years for informal firms, "
                    f"or {rules.min_years_formal_cac} years with CAC)."
                )
            elif profile.years_operating >= required_years:
                passed.append(
                    f"Meets {required_years}-year informal business operating requirement "
                    f"({profile.years_operating:g} years)."
                )
            else:
                has_hard_failure = True
                failed_informal_tenure = True
                failed.append(
                    f"Informal businesses without CAC require at least {required_years} years "
                    f"operating (reported {profile.years_operating:g} years). Consider KWASSIP "
                    "Petty Trader Money (Owo Isowo) instead."
                )

    # 7. Formal CAC requirement
    if rules.requires_cac:
        if profile.has_cac is True:
            passed.append("Has CAC business registration.")
        else:
            missing.append("Valid CAC business registration is required.")

    # 8. Tertiary enrollment & government-owned institution
    if rules.requires_tertiary_enrollment:
        if profile.is_tertiary_student is False:
            has_hard_failure = True
            failed.append("Requires active enrollment in a tertiary institution.")
        elif profile.is_tertiary_student is True or profile.has_admission_letter is True:
            passed.append("Confirmed tertiary institution enrollment.")
        else:
            missing.append("Confirm tertiary institution enrollment / admission letter.")

    if rules.requires_government_owned_institution:
        if profile.is_government_owned_institution is False:
            has_hard_failure = True
            failed.append(
                "Requires enrollment in a federal or state government-owned tertiary institution; "
                "private institutions are ineligible."
            )
        elif profile.is_government_owned_institution is True:
            passed.append("Confirmed federal or state government-owned tertiary institution.")
        else:
            missing.append(
                "Confirm institution is a federal or state government-owned tertiary school."
            )

    # 9. Identity, banking, KWASRRA, and business plan prerequisites
    if rules.requires_nin:
        if profile.has_nin is True:
            passed.append("Valid National Identification Number (NIN) available.")
        else:
            missing.append("Valid National Identification Number (NIN) required.")

    if rules.requires_bank_account:
        if profile.has_bank_account is True:
            passed.append("Active personal bank account available.")
        else:
            missing.append("Active personal bank account in applicant's own name required.")

    if rules.requires_kwasrra_id:
        if profile.has_kwasrra_id is True:
            passed.append("KWASRRA Resident ID (11-digit SSID) available.")
        else:
            missing.append(
                "KWASRRA Resident ID (11-digit SSID) is mandatory for portal login — "
                "register free at https://kwasrra.ng ahead of the next cycle."
            )

    if rules.requires_business_plan:
        if profile.has_business_plan is True:
            passed.append("Written business plan / trade summary available.")
        else:
            missing.append(
                "Short written business plan or trade summary required — use Iranlowo's "
                "Oral-to-Formal Summary tool to draft one from your voice."
            )

    # 10. Informal MSME document readiness & portal opening status
    if rules.min_years_informal > 0 and rules.requires_physical_location:
        if profile.has_cac is not True and profile.has_smedan_or_state_reg is not True:
            missing.append(
                "Business registration with SMEDAN or a Kwara State body "
                "(required for informal businesses without CAC)."
            )
            missing.append(
                "Clear photo of physical shop/business premises and shop rent receipt or "
                "recent utility bill."
            )
            if program.status == "PREPARING_OPENING":
                missing.append(
                    "Program is preparing opening (cleared Dec 2026); prepare documents now "
                    "and wait for the official Kwara State portal announcement."
                )
        else:
            if profile.has_shop_photo is False:
                missing.append("Clear photo of physical shop or business premises.")
            if profile.has_rent_or_utility_receipt is False:
                missing.append("Shop rent receipt or recent utility bill.")

    # 11. Deterministic closed / expired deadline enforcement
    is_closed = program.status == "CLOSED" or (
        program.application_deadline is not None and today > program.application_deadline
    )
    if is_closed:
        if program.application_deadline is not None:
            human_deadline = program.application_deadline.strftime("%B %-d, %Y")
            iso_deadline = program.application_deadline.isoformat()
            failed.append(
                f"Application portal CLOSED on {human_deadline} ({iso_deadline}); "
                "do not pay anyone claiming it is open."
            )
        else:
            failed.append("Program registration cycle is currently CLOSED.")

        match_status: MatchStatus = "INELIGIBLE" if has_hard_failure else "CLOSED_WAITLIST"
    elif has_hard_failure:
        match_status = "INELIGIBLE"
    elif missing:
        match_status = "CONDITIONAL"
    else:
        match_status = "ELIGIBLE"

    return (
        ProgramMatch(
            program_id=program.id,
            program_name=program.name,
            program_status=program.status,
            status_note=program.status_note,
            match_status=match_status,
            passed_rules=passed,
            failed_rules=failed,
            missing_prerequisites=missing,
            official_urls=list(program.official_urls),
            fee_ngn=program.fee_ngn,
            last_verified=program.last_verified,
            required_documents=list(program.required_documents),
        ),
        failed_informal_tenure,
    )


def evaluate_eligibility(
    profile: CitizenProfile,
    registry: ProgramRegistry,
    today: date | None = None,
) -> EligibilityMatchResponse:
    """Deterministically evaluate citizen eligibility across all verified Kwara programs."""
    eval_date = profile.as_of_date or today or date.today()
    fallback_urls = _extract_fallback_urls(registry)

    if _is_out_of_scope_query(profile.requested_program_query, registry):
        return EligibilityMatchResponse(
            matches=[],
            abstained=True,
            abstention_reason=(
                "No verified Kwara State program in our official registry matches that claim. "
                "All genuine Kwara programs are free (₦0); verify updates only on official "
                "State channels."
            ),
            recommended_program_ids=[],
            official_fallback_urls=fallback_urls,
            evaluated_on=eval_date,
        )

    residency = _resolve_kwara_residency(profile)
    evaluated_pairs = [
        _evaluate_single_program(program, profile, residency, eval_date)
        for program in registry.programs
    ]
    matches = [pair[0] for pair in evaluated_pairs]
    any_failed_informal_tenure = any(pair[1] for pair in evaluated_pairs)

    matches_by_id = {match.program_id: match for match in matches}
    recommended_ids: list[str] = []

    kwasrra_match = matches_by_id.get("kwasrra_resident_id")
    if (
        profile.has_kwasrra_id is not True
        and kwasrra_match is not None
        and kwasrra_match.match_status != "INELIGIBLE"
    ):
        recommended_ids.append("kwasrra_resident_id")

    owo_isowo_match = matches_by_id.get("kwassip_owo_isowo")
    if (
        any_failed_informal_tenure
        and owo_isowo_match is not None
        and owo_isowo_match.match_status in {"ELIGIBLE", "CONDITIONAL"}
    ):
        recommended_ids.append("kwassip_owo_isowo")

    sorted_matches = sorted(matches, key=lambda item: MATCH_PRIORITY[item.match_status])

    return EligibilityMatchResponse(
        matches=sorted_matches,
        abstained=False,
        abstention_reason=None,
        recommended_program_ids=recommended_ids,
        official_fallback_urls=fallback_urls,
        evaluated_on=eval_date,
    )
