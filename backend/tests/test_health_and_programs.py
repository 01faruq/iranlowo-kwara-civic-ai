from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from pydantic_settings import SettingsConfigDict

from app.config import Settings, get_settings
from app.main import app
from app.routers.programs import get_program_registry
from app.schemas.programs import Program


@pytest.fixture(autouse=True)
def clear_cached_dependencies() -> Iterator[None]:
    """Ensure cached settings and registry do not leak across tests."""
    get_settings.cache_clear()
    get_program_registry.cache_clear()
    yield
    get_settings.cache_clear()
    get_program_registry.cache_clear()


def test_health_endpoint_returns_expected_contract(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "false")
    client = TestClient(app)

    response = client.get("/api/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["programs_loaded"] == 5
    assert payload["demo_safe_mode"] is False


def test_health_reflects_demo_safe_mode_true(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    get_settings.cache_clear()
    client = TestClient(app)

    response = client.get("/api/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["programs_loaded"] == 5
    assert payload["demo_safe_mode"] is True


def test_list_programs_loads_all_five_verified_programs() -> None:
    client = TestClient(app)

    response = client.get("/api/programs")

    assert response.status_code == 200
    data = response.json()
    assert data["schema_version"] == "1.0.0"
    assert data["state"] == "Kwara State, Nigeria"
    assert len(data["programs"]) == 5
    assert {program["id"] for program in data["programs"]} == {
        "kwassip_owo_isowo",
        "kwassip_kwapreneur",
        "kwara_ng_cares_2",
        "kwara_bursary_2026",
        "kwasrra_resident_id",
    }


def test_all_programs_have_zero_fee_https_urls_and_localized_summaries() -> None:
    client = TestClient(app)

    response = client.get("/api/programs")

    assert response.status_code == 200
    for program in response.json()["programs"]:
        assert program["fee_ngn"] == 0
        assert len(program["official_urls"]) >= 1
        for url in program["official_urls"]:
            assert url.startswith("https://")
        summary = program["localized_summary"]
        assert isinstance(summary["en"], str) and summary["en"].strip()
        assert isinstance(summary["yo"], str) and summary["yo"].strip()
        assert isinstance(summary["pcm"], str) and summary["pcm"].strip()


def test_get_bursary_program_is_closed_with_nov_16_2026_deadline() -> None:
    client = TestClient(app)

    response = client.get("/api/programs/kwara_bursary_2026")

    assert response.status_code == 200
    program = response.json()
    assert program["id"] == "kwara_bursary_2026"
    assert program["status"] == "CLOSED"
    assert program["application_deadline"] == "2026-11-16"
    assert program["fee_ngn"] == 0
    assert program["rules"]["requires_kwasrra_id"] is True
    assert program["rules"]["requires_government_owned_institution"] is True


def test_get_unknown_program_returns_404() -> None:
    client = TestClient(app)

    response = client.get("/api/programs/unknown_program_id")

    assert response.status_code == 404


def test_program_schema_rejects_nonzero_fee_extra_fields_and_insecure_url() -> None:
    base_payload: dict[str, object] = {
        "id": "test_program",
        "name": "Test Program",
        "short_name": "Test",
        "agency": "Kwara State",
        "category": "trader_support",
        "status": "OPEN",
        "status_note": "Open now.",
        "application_deadline": None,
        "fee_ngn": 0,
        "official_urls": ["https://kwarastate.gov.ng"],
        "official_office": "Ilorin, Kwara State",
        "official_email": None,
        "last_verified": "2026-12-13",
        "rules": {
            "allowed_citizen_types": ["trader"],
            "requires_kwara_residency": True,
            "requires_kwara_indigene": False,
            "requires_physical_location": False,
            "min_years_informal": 0,
            "min_years_formal_cac": 0,
            "requires_cac": False,
            "requires_nin": True,
            "requires_bank_account": True,
            "requires_kwasrra_id": False,
            "recommended_kwasrra_id": True,
            "requires_business_plan": False,
            "requires_tertiary_enrollment": False,
        },
        "required_documents": ["Valid NIN"],
        "localized_summary": {
            "en": "English summary",
            "yo": "Yoruba summary",
            "pcm": "Pidgin summary",
        },
    }

    # Valid baseline
    Program.model_validate(base_payload)

    with pytest.raises(ValidationError):
        Program.model_validate({**base_payload, "fee_ngn": 2500})

    with pytest.raises(ValidationError):
        Program.model_validate({**base_payload, "invented_field": "nope"})

    with pytest.raises(ValidationError):
        Program.model_validate({**base_payload, "official_urls": ["http://kwarastate.gov.ng"]})


def test_settings_defaults_and_repo_root_data_path(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DEMO_SAFE_MODE", raising=False)

    class NoEnvFileSettings(Settings):
        model_config = SettingsConfigDict(env_file=None, extra="ignore")

    default_settings = NoEnvFileSettings()
    assert default_settings.demo_safe_mode is False
    assert default_settings.programs_data_path.exists() is True

    loaded_settings = Settings()
    assert loaded_settings.programs_data_path.name == "kwara_programs.json"


def test_cors_allows_localhost_vite_origins() -> None:
    client = TestClient(app)

    response = client.options(
        "/api/programs",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
