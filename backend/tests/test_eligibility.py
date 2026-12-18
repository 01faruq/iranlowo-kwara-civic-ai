from datetime import date

from fastapi.testclient import TestClient

from app.config import get_settings
from app.engines.eligibility import evaluate_eligibility
from app.main import app
from app.schemas.eligibility import CitizenProfile, ProgramMatch
from app.schemas.programs import Program, ProgramRegistry, load_program_registry


def _load_registry() -> ProgramRegistry:
    return load_program_registry(get_settings().programs_data_path)


def _match_by_id(matches: list[ProgramMatch], program_id: str) -> ProgramMatch:
    for match in matches:
        if match.program_id == program_id:
            return match
    found_ids = [m.program_id for m in matches]
    raise AssertionError(f"Expected match for program_id={program_id!r}, got {found_ids}")


def test_elig_01_mama_bilikis() -> None:
    registry = _load_registry()
    profile = CitizenProfile(
        citizen_type="trader",
        location_lga="Ilorin West",
        has_physical_shop=True,
        years_operating=5,
        has_nin=True,
        has_bank_account=True,
        has_kwasrra_id=False,
        has_cac=False,
        as_of_date=date(2026, 12, 18),
    )

    result = evaluate_eligibility(profile, registry)

    assert result.abstained is False
    assert result.evaluated_on == date(2026, 12, 18)

    owo_isowo = _match_by_id(result.matches, "kwassip_owo_isowo")
    assert owo_isowo.match_status == "ELIGIBLE"
    assert owo_isowo.fee_ngn == 0
    assert owo_isowo.official_urls
    assert all(url.startswith("https://") for url in owo_isowo.official_urls)

    ng_cares = _match_by_id(result.matches, "kwara_ng_cares_2")
    assert ng_cares.match_status == "CONDITIONAL"
    assert ng_cares.program_status == "PREPARING_OPENING"
    passed_joined = " ".join(ng_cares.passed_rules).lower()
    assert "physical" in passed_joined
    assert "3" in passed_joined and "informal" in passed_joined
    missing_joined = " ".join(ng_cares.missing_prerequisites).lower()
    assert "preparing" in missing_joined or "opening" in missing_joined
    assert "shop" in missing_joined and "photo" in missing_joined
    assert "rent" in missing_joined or "utility" in missing_joined
    assert "smedan" in missing_joined or "state" in missing_joined

    kwasrra = _match_by_id(result.matches, "kwasrra_resident_id")
    assert kwasrra.match_status == "ELIGIBLE"
    assert "kwasrra_resident_id" in result.recommended_program_ids


def test_elig_02_online_only_vendor() -> None:
    registry = _load_registry()
    profile_explicit = CitizenProfile(
        citizen_type="baker",
        location_lga="Ilorin South",
        has_physical_shop=False,
        is_online_only=True,
        years_operating=4,
        has_cac=True,
        has_nin=True,
        has_bank_account=True,
        as_of_date=date(2026, 12, 18),
    )
    profile_implicit = CitizenProfile(
        citizen_type="baker",
        location_lga="Ilorin South",
        has_physical_shop=False,
        is_online_only=None,
        years_operating=4,
        has_cac=True,
        has_nin=True,
        has_bank_account=True,
        as_of_date=date(2026, 12, 18),
    )

    for profile in (profile_explicit, profile_implicit):
        result = evaluate_eligibility(profile, registry)
        ng_cares = _match_by_id(result.matches, "kwara_ng_cares_2")
        assert ng_cares.match_status == "INELIGIBLE"
        failed_joined = " ".join(ng_cares.failed_rules).lower()
        assert "online-only" in failed_joined
        assert "physical" in failed_joined


def test_elig_03_new_informal_trader() -> None:
    registry = _load_registry()
    profile = CitizenProfile(
        citizen_type="trader",
        location_lga="Ilorin East",
        has_physical_shop=True,
        years_operating=1,
        has_cac=False,
        has_nin=True,
        has_bank_account=True,
        as_of_date=date(2026, 12, 18),
    )

    result = evaluate_eligibility(profile, registry)

    ng_cares = _match_by_id(result.matches, "kwara_ng_cares_2")
    assert ng_cares.match_status == "INELIGIBLE"
    failed_joined = " ".join(ng_cares.failed_rules).lower()
    assert "3" in failed_joined and "informal" in failed_joined
    assert "kwassip" in failed_joined or "petty trader" in failed_joined

    owo_isowo = _match_by_id(result.matches, "kwassip_owo_isowo")
    assert owo_isowo.match_status == "ELIGIBLE"
    assert "kwassip_owo_isowo" in result.recommended_program_ids


def test_elig_04_formal_micro_firm() -> None:
    registry = _load_registry()
    profile = CitizenProfile(
        citizen_type="msme_owner",
        location_lga="Ilorin West",
        has_physical_shop=True,
        years_operating=2,
        has_cac=True,
        staff_count=4,
        has_nin=True,
        has_bank_account=True,
        as_of_date=date(2026, 12, 18),
    )

    result = evaluate_eligibility(profile, registry)

    ng_cares = _match_by_id(result.matches, "kwara_ng_cares_2")
    assert ng_cares.match_status == "ELIGIBLE"
    assert ng_cares.program_status == "PREPARING_OPENING"
    passed_joined = " ".join(ng_cares.passed_rules).lower()
    assert "2" in passed_joined and "cac" in passed_joined


def test_elig_05_ibrahim_closed_bursary_dec_2026() -> None:
    registry = _load_registry()
    profile = CitizenProfile(
        citizen_type="student",
        is_kwara_indigene=True,
        is_tertiary_student=True,
        is_government_owned_institution=True,
        has_nin=True,
        has_bank_account=True,
        has_admission_letter=True,
        has_kwasrra_id=False,
        as_of_date=date(2026, 12, 18),
    )

    result = evaluate_eligibility(profile, registry)

    bursary = _match_by_id(result.matches, "kwara_bursary_2026")
    assert bursary.match_status == "CLOSED_WAITLIST"
    assert bursary.program_status == "CLOSED"
    failed_joined = " ".join(bursary.failed_rules)
    assert "2026-11-16" in failed_joined or "November 16, 2026" in failed_joined
    missing_joined = " ".join(bursary.missing_prerequisites).lower()
    assert "kwasrra" in missing_joined

    kwasrra = _match_by_id(result.matches, "kwasrra_resident_id")
    assert kwasrra.match_status == "ELIGIBLE"
    assert "kwasrra_resident_id" in result.recommended_program_ids


def test_elig_06_non_kwara_resident() -> None:
    registry = _load_registry()
    profile_explicit = CitizenProfile(
        citizen_type="trader",
        state_of_residence="Oyo",
        location_lga="Ibadan",
        is_kwara_resident=False,
        is_kwara_indigene=False,
        has_physical_shop=True,
        years_operating=5,
        has_nin=True,
        has_bank_account=True,
        as_of_date=date(2026, 12, 18),
    )
    profile_inferred = CitizenProfile(
        citizen_type="trader",
        location_lga="Ibadan, Oyo State",
        has_physical_shop=True,
        years_operating=5,
        has_nin=True,
        has_bank_account=True,
        as_of_date=date(2026, 12, 18),
    )

    for profile in (profile_explicit, profile_inferred):
        result = evaluate_eligibility(profile, registry)
        assert len(result.matches) == 5
        assert result.recommended_program_ids == []
        for match in result.matches:
            assert match.match_status == "INELIGIBLE"
            failed_joined = " ".join(match.failed_rules).lower()
            assert "kwara" in failed_joined
            assert "residen" in failed_joined or "indigene" in failed_joined


def test_elig_07_artisan_baker_missing_business_plan() -> None:
    registry = _load_registry()
    profile = CitizenProfile(
        citizen_type="baker",
        location_lga="Offa",
        has_nin=True,
        has_bank_account=True,
        has_business_plan=False,
        as_of_date=date(2026, 12, 18),
    )

    result = evaluate_eligibility(profile, registry)

    kwapreneur = _match_by_id(result.matches, "kwassip_kwapreneur")
    assert kwapreneur.match_status == "CONDITIONAL"
    missing_joined = " ".join(kwapreneur.missing_prerequisites).lower()
    assert "business plan" in missing_joined or "trade summary" in missing_joined
    assert "oral-to-formal" in missing_joined


def test_elig_08_out_of_scope_query_abstains() -> None:
    registry = _load_registry()
    queries = [
        CitizenProfile(
            requested_program_query="Kwara ₦1 Million Instant Youth Loan with zero ID",
            has_nin=False,
            as_of_date=date(2026, 12, 18),
        ),
        CitizenProfile(
            requested_program_query="Kwara Free Laptop ₦500k Crypto Grant",
            as_of_date=date(2026, 12, 18),
        ),
    ]

    for profile in queries:
        result = evaluate_eligibility(profile, registry)
        assert result.abstained is True
        assert result.matches == []
        assert result.abstention_reason is not None
        assert "no verified" in result.abstention_reason.lower()
        assert "https://kwassip.kwarastate.gov.ng" in result.official_fallback_urls


def test_expired_deadline_enforced_by_date_even_if_program_status_open() -> None:
    registry = _load_registry()
    bursary_src = next(p for p in registry.programs if p.id == "kwara_bursary_2026")
    cloned_program = Program.model_validate(
        {
            **bursary_src.model_dump(),
            "status": "OPEN",
            "application_deadline": date(2026, 11, 16),
        }
    )
    cloned_registry = ProgramRegistry(
        schema_version=registry.schema_version,
        last_registry_audit=registry.last_registry_audit,
        state=registry.state,
        disclaimer=registry.disclaimer,
        programs=[cloned_program],
    )
    profile = CitizenProfile(
        citizen_type="student",
        is_kwara_indigene=True,
        is_tertiary_student=True,
        is_government_owned_institution=True,
        has_nin=True,
        has_bank_account=True,
        has_kwasrra_id=True,
        as_of_date=date(2026, 12, 18),
    )

    result = evaluate_eligibility(profile, cloned_registry)
    bursary = _match_by_id(result.matches, "kwara_bursary_2026")
    assert bursary.match_status == "CLOSED_WAITLIST"


def test_ng_cares_tenure_boundaries_and_prior_beneficiary_exclusion() -> None:
    registry = _load_registry()

    informal_two_yrs = CitizenProfile(
        citizen_type="trader",
        location_lga="Ilorin West",
        has_physical_shop=True,
        years_operating=2,
        has_cac=False,
        has_nin=True,
        has_bank_account=True,
        as_of_date=date(2026, 12, 18),
    )
    formal_one_yr = CitizenProfile(
        citizen_type="msme_owner",
        location_lga="Ilorin West",
        has_physical_shop=True,
        years_operating=1,
        has_cac=True,
        has_nin=True,
        has_bank_account=True,
        as_of_date=date(2026, 12, 18),
    )
    prior_beneficiary = CitizenProfile(
        citizen_type="msme_owner",
        location_lga="Ilorin West",
        has_physical_shop=True,
        years_operating=4,
        has_cac=True,
        has_nin=True,
        has_bank_account=True,
        prior_ng_cares_beneficiary=True,
        as_of_date=date(2026, 12, 18),
    )

    for profile in (informal_two_yrs, formal_one_yr, prior_beneficiary):
        result = evaluate_eligibility(profile, registry)
        ng_cares = _match_by_id(result.matches, "kwara_ng_cares_2")
        assert ng_cares.match_status == "INELIGIBLE"


def test_bursary_private_university_ineligible() -> None:
    registry = _load_registry()
    profile = CitizenProfile(
        citizen_type="student",
        is_kwara_indigene=True,
        is_tertiary_student=True,
        is_government_owned_institution=False,
        has_nin=True,
        has_bank_account=True,
        has_kwasrra_id=True,
        as_of_date=date(2026, 12, 18),
    )

    result = evaluate_eligibility(profile, registry)
    bursary = _match_by_id(result.matches, "kwara_bursary_2026")
    assert bursary.match_status == "INELIGIBLE"


def test_eligibility_api_endpoint_roundtrip_and_strict_schema() -> None:
    client = TestClient(app)

    valid_payload = {
        "citizen_type": "trader",
        "location_lga": "Ilorin West",
        "has_physical_shop": True,
        "years_operating": 5,
        "has_nin": True,
        "has_bank_account": True,
        "has_kwasrra_id": False,
        "has_cac": False,
        "as_of_date": "2026-12-18",
    }
    response = client.post("/api/eligibility/match", json=valid_payload)
    assert response.status_code == 200
    body = response.json()
    assert body["abstained"] is False
    assert body["evaluated_on"] == "2026-12-18"
    assert "kwasrra_resident_id" in body["recommended_program_ids"]
    by_id = {item["program_id"]: item for item in body["matches"]}
    assert by_id["kwassip_owo_isowo"]["match_status"] == "ELIGIBLE"
    assert by_id["kwara_ng_cares_2"]["match_status"] == "CONDITIONAL"

    invalid_response = client.post(
        "/api/eligibility/match",
        json={**valid_payload, "invented_field": "unexpected"},
    )
    assert invalid_response.status_code == 422
