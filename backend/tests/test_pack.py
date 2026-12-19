import json
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.config import REPO_ROOT, get_settings
from app.engines.pack_builder import (
    extract_grounded_numbers,
    verify_summary_grounding,
)
from app.main import app
from app.routers import intake as intake_router_module
from app.routers import pack as pack_router_module
from app.routers.programs import get_program_registry
from app.schemas.eligibility import CitizenProfile
from app.schemas.pack import GeminiFormalSummary
from app.services.eval_reporter import write_eval_summary
from app.services.gemini_service import GeminiIntakeService
from app.services.session_store import SessionState, SessionStore

DEMO_PAYLOADS_PATH = REPO_ROOT / "data" / "demo_fixtures" / "demo_payloads.json"


def _load_demo_payloads() -> dict[str, Any]:
    return json.loads(DEMO_PAYLOADS_PATH.read_text(encoding="utf-8"))


def _clear_caches() -> None:
    get_settings.cache_clear()
    get_program_registry.cache_clear()
    for module in (intake_router_module, pack_router_module):
        for attr in ("get_session_store", "get_gemini_service"):
            fn = getattr(module, attr, None)
            cache_clear = getattr(fn, "cache_clear", None)
            if callable(cache_clear):
                cache_clear()


@pytest.fixture(autouse=True)
def isolated_pack_dependencies(monkeypatch: pytest.MonkeyPatch) -> Iterator[SessionStore]:
    """Isolate settings, registry, and ephemeral in-memory SQLite state per test."""
    _clear_caches()
    memory_store = SessionStore(":memory:")
    monkeypatch.setattr(intake_router_module, "get_session_store", lambda: memory_store)
    yield memory_store
    memory_store.close()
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
    def __init__(self, parsed: GeminiFormalSummary | None = None, text: str = "") -> None:
        self.parsed = parsed
        self.text = text


def _make_service(client: Any, *, demo_safe_mode: bool = False) -> GeminiIntakeService:
    return GeminiIntakeService(
        api_key="test-key",
        model="gemini-2.5-flash",
        timeout_seconds=10.0,
        demo_safe_mode=demo_safe_mode,
        demo_fixtures_path=DEMO_PAYLOADS_PATH,
        client=client,
    )


def test_pack_generate_mama_bilikis_demo_safe_mode_grounded(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    pack_router_module.get_gemini_service.cache_clear()

    payloads = _load_demo_payloads()
    mama = payloads["personas"]["mama_bilikis"]
    oral_story = str(mama["turn_1_input"]["text"])
    registry = get_program_registry()
    program = next(p for p in registry.programs if p.id == "kwara_ng_cares_2")

    client = TestClient(app)
    res = client.post(
        "/api/pack/generate",
        json={
            "session_id": "demo_mama_bilikis_001",
            "program_id": "kwara_ng_cares_2",
            "oral_story": oral_story,
            "language": "yo",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["session_id"] == "demo_mama_bilikis_001"
    assert body["program_id"] == "kwara_ng_cares_2"
    assert body["demo_fallback_used"] is True

    summary = body["formal_english_summary"]
    summary_lower = summary.lower()
    assert "physical" in summary_lower or "shop" in summary_lower or "stall" in summary_lower
    assert "oja oba" in summary_lower
    assert "ilorin west" in summary_lower
    assert "5" in summary_lower or "five" in summary_lower
    assert "nin" in summary_lower
    assert "bank" in summary_lower

    for forbidden in ("₦", "naira", "revenue", "turnover", "profit", "income"):
        assert forbidden not in summary_lower
    for forbidden_staff in ("staff", "employee", "worker"):
        assert forbidden_staff not in summary_lower

    assert verify_summary_grounding(oral_story, summary, program) == []

    checklist = body["checklist"]
    assert len(checklist) >= 3
    checklist_by_text = {item["item"].lower(): item for item in checklist}
    assert any(
        "nin" in k and item["status"] == "READY" for k, item in checklist_by_text.items()
    )
    assert any(
        "bank" in k and item["status"] == "READY" for k, item in checklist_by_text.items()
    )
    kwasrra_items = [item for item in checklist if "kwasrra" in item["item"].lower()]
    assert kwasrra_items
    assert kwasrra_items[0]["status"] == "ACTION_NEEDED"
    assert "kwasrra.ng" in kwasrra_items[0]["action_step"].lower()
    assert any(
        ("shop photo" in item["item"].lower() or "rent" in item["item"].lower())
        and item["status"] == "ACTION_NEEDED"
        for item in checklist
    )

    assert body["official_urls"]
    assert all(url.startswith("https://") for url in body["official_urls"])
    for expected_url in program.official_urls:
        assert expected_url in body["official_urls"]

    whatsapp = body["whatsapp_share_text"]
    assert "₦0" in whatsapp
    assert program.short_name in whatsapp or program.name in whatsapp
    assert summary in whatsapp
    for url in body["official_urls"]:
        assert url in whatsapp


def test_pack_generate_live_gemini_contract_and_grounding_guardrail(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    payloads = _load_demo_payloads()
    oral_story = str(payloads["personas"]["mama_bilikis"]["turn_1_input"]["text"])

    # Case A: Grounded LLM output
    grounded_text = (
        "I am a pepper and foodstuff trader operating from a physical shop at Oja Oba in "
        "Ilorin West, Kwara State, for 5 years. I have a valid NIN and a bank account, "
        "without CAC registration, and I am preparing for Kwara NG-CARES 2.0."
    )

    def _grounded_handler(*, model: str, contents: Any, config: Any) -> _FakeResponse:
        _ = (model, contents, config)
        return _FakeResponse(parsed=GeminiFormalSummary(formal_english_summary=grounded_text))

    fake_client_a = _FakeGenAIClient(_grounded_handler)
    service_a = _make_service(fake_client_a, demo_safe_mode=False)
    monkeypatch.setattr(pack_router_module, "get_gemini_service", lambda: service_a)

    client = TestClient(app)
    res_a = client.post(
        "/api/pack/generate",
        json={
            "session_id": "sess_pack_live_a",
            "program_id": "kwara_ng_cares_2",
            "oral_story": oral_story,
            "language": "yo",
        },
    )
    assert res_a.status_code == 200
    body_a = res_a.json()
    assert body_a["demo_fallback_used"] is False
    assert body_a["formal_english_summary"] == grounded_text

    assert len(fake_client_a.models.calls) == 1
    call = fake_client_a.models.calls[0]
    assert call["model"] == "gemini-2.5-flash"
    cfg = call["config"]
    assert cfg.temperature == 0.0
    assert cfg.response_mime_type == "application/json"
    assert cfg.response_schema is GeminiFormalSummary
    assert cfg.http_options is not None
    assert cfg.http_options.timeout == 10000

    # Case B: Hallucinated LLM output rejected by deterministic grounding guardrail
    hallucinated_text = (
        "I am a pepper trader in Ilorin West earning ₦250,000 monthly revenue with "
        "4 staff members over 5 years."
    )

    def _hallucinated_handler(*, model: str, contents: Any, config: Any) -> _FakeResponse:
        _ = (model, contents, config)
        return _FakeResponse(
            parsed=GeminiFormalSummary(formal_english_summary=hallucinated_text)
        )

    fake_client_b = _FakeGenAIClient(_hallucinated_handler)
    service_b = _make_service(fake_client_b, demo_safe_mode=False)
    monkeypatch.setattr(pack_router_module, "get_gemini_service", lambda: service_b)

    res_b = client.post(
        "/api/pack/generate",
        json={
            "session_id": "sess_pack_live_b",
            "program_id": "kwara_ng_cares_2",
            "oral_story": oral_story,
            "language": "yo",
        },
    )
    assert res_b.status_code == 200
    body_b = res_b.json()
    summary_b = body_b["formal_english_summary"]
    assert "250,000" not in summary_b
    assert "revenue" not in summary_b.lower()
    assert "4 staff" not in summary_b.lower()
    assert "staff" not in summary_b.lower()
    registry = get_program_registry()
    program = next(p for p in registry.programs if p.id == "kwara_ng_cares_2")
    assert verify_summary_grounding(oral_story, summary_b, program) == []


def test_pack_generate_gemini_timeout_fallback(monkeypatch: pytest.MonkeyPatch) -> None:
    def _timeout_handler(*, model: str, contents: Any, config: Any) -> Any:
        _ = (model, contents, config)
        raise TimeoutError("Simulated Gemini timeout")

    fake_client = _FakeGenAIClient(_timeout_handler)
    service = _make_service(fake_client, demo_safe_mode=False)
    monkeypatch.setattr(pack_router_module, "get_gemini_service", lambda: service)

    client = TestClient(app)
    res = client.post(
        "/api/pack/generate",
        json={
            "session_id": "sess_pack_timeout",
            "program_id": "kwassip_kwapreneur",
            "oral_story": "I am a baker in Offa with a valid NIN and personal bank account.",
            "language": "en",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["demo_fallback_used"] is True
    assert "offa" in body["formal_english_summary"].lower()
    assert "baker" in body["formal_english_summary"].lower()


def test_pack_generate_closed_bursary_ibrahim(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    get_settings.cache_clear()
    pack_router_module.get_gemini_service.cache_clear()

    payloads = _load_demo_payloads()
    ibrahim_story = str(payloads["personas"]["ibrahim_student"]["turn_1_input"]["text"])

    client = TestClient(app)
    res = client.post(
        "/api/pack/generate",
        json={
            "session_id": "demo_ibrahim_002",
            "program_id": "kwara_bursary_2026",
            "oral_story": ibrahim_story,
            "language": "en",
        },
    )
    assert res.status_code == 200
    body = res.json()
    checklist = body["checklist"]
    waitlist_items = [item for item in checklist if item["status"] == "WAITLIST"]
    assert waitlist_items
    waitlist_text = " ".join(
        f"{item['item']} {item['action_step']}" for item in waitlist_items
    )
    assert "November 16, 2026" in waitlist_text or "2026-11-16" in waitlist_text

    kwasrra_items = [item for item in checklist if "kwasrra" in item["item"].lower()]
    assert kwasrra_items
    assert kwasrra_items[0]["status"] == "ACTION_NEEDED"

    whatsapp = body["whatsapp_share_text"]
    assert "₦0" in whatsapp
    assert "November 16, 2026" in whatsapp or "2026-11-16" in whatsapp


def test_pack_generate_session_profile_enrichment(
    isolated_pack_dependencies: SessionStore,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    get_settings.cache_clear()
    pack_router_module.get_gemini_service.cache_clear()

    isolated_pack_dependencies.save_session(
        SessionState(
            session_id="sess_with_kwasrra",
            language="en",
            profile=CitizenProfile(
                citizen_type="trader",
                location_lga="Ilorin West",
                is_kwara_resident=True,
                has_nin=True,
                has_bank_account=True,
                has_kwasrra_id=True,
            ),
            turn_count=2,
        )
    )

    short_story = "I sell foodstuffs in Ilorin West."
    client = TestClient(app)
    res = client.post(
        "/api/pack/generate",
        json={
            "session_id": "sess_with_kwasrra",
            "program_id": "kwassip_owo_isowo",
            "oral_story": short_story,
            "language": "en",
        },
    )
    assert res.status_code == 200
    body = res.json()
    checklist = body["checklist"]
    assert any(
        "kwasrra" in item["item"].lower() and item["status"] == "READY"
        for item in checklist
    )
    assert any(
        "nin" in item["item"].lower() and item["status"] == "READY"
        for item in checklist
    )
    registry = get_program_registry()
    program = next(p for p in registry.programs if p.id == "kwassip_owo_isowo")
    assert verify_summary_grounding(short_story, body["formal_english_summary"], program) == []


def test_pack_generate_validation_404_and_422() -> None:
    client = TestClient(app)

    res_404 = client.post(
        "/api/pack/generate",
        json={
            "session_id": "sess_1",
            "program_id": "nonexistent_program",
            "oral_story": "I sell yams in Offa.",
            "language": "en",
        },
    )
    assert res_404.status_code == 404

    res_blank = client.post(
        "/api/pack/generate",
        json={
            "session_id": "sess_1",
            "program_id": "kwassip_owo_isowo",
            "oral_story": "   ",
            "language": "en",
        },
    )
    assert res_blank.status_code == 422

    res_extra = client.post(
        "/api/pack/generate",
        json={
            "session_id": "sess_1",
            "program_id": "kwassip_owo_isowo",
            "oral_story": "I sell yams in Offa.",
            "language": "en",
            "invented_field": "nope",
        },
    )
    assert res_extra.status_code == 422

    res_lang = client.post(
        "/api/pack/generate",
        json={
            "session_id": "sess_1",
            "program_id": "kwassip_owo_isowo",
            "oral_story": "I sell yams in Offa.",
            "language": "fr",
        },
    )
    assert res_lang.status_code == 422


def test_verify_summary_grounding_unit_cases() -> None:
    registry = get_program_registry()
    ng_cares = next(p for p in registry.programs if p.id == "kwara_ng_cares_2")

    assert {"5"}.issubset(extract_grounded_numbers("Mo n ta ata fun odun márùn-ún"))
    assert {"2", "3"}.issubset(extract_grounded_numbers("méjì and mẹ́ta"))
    assert {"4"}.issubset(extract_grounded_numbers("four years"))

    story = "Mo n ta ata ni Oja Oba fun odun marun."
    valid_summary = (
        "I am a pepper trader operating at Oja Oba for 5 years, preparing for "
        "Kwara NG-CARES 2.0 MSME Grant."
    )
    assert verify_summary_grounding(story, valid_summary, ng_cares) == []

    bad_revenue = "I am a trader making ₦50,000 weekly revenue."
    assert verify_summary_grounding(story, bad_revenue, ng_cares)

    bad_staff = "I am a trader with 2 staff members."
    assert verify_summary_grounding(story, bad_staff, ng_cares)

    bad_years = "I have operated at Oja Oba for 10 years."
    assert verify_summary_grounding(story, bad_years, ng_cares)


def test_health_eval_last_pass_rate_reads_summary_and_handles_missing(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    summary_file = tmp_path / "eval_summary.json"
    write_eval_summary(
        summary_file,
        passed=25,
        total=25,
        buckets={
            "eligibility": "8/8",
            "scam_shield": "8/8",
            "documents": "5/5",
            "multilingual": "4/4",
        },
    )
    monkeypatch.setenv("EVAL_SUMMARY_PATH", str(summary_file))
    get_settings.cache_clear()
    client = TestClient(app)

    res_ok = client.get("/api/health")
    assert res_ok.status_code == 200
    assert res_ok.json()["eval_last_pass_rate"] == "25/25"

    missing_file = tmp_path / "does_not_exist.json"
    monkeypatch.setenv("EVAL_SUMMARY_PATH", str(missing_file))
    get_settings.cache_clear()
    res_missing = client.get("/api/health")
    assert res_missing.status_code == 200
    assert res_missing.json()["eval_last_pass_rate"] is None

    corrupt_file = tmp_path / "corrupt.json"
    corrupt_file.write_text("{not valid json", encoding="utf-8")
    monkeypatch.setenv("EVAL_SUMMARY_PATH", str(corrupt_file))
    get_settings.cache_clear()
    res_corrupt = client.get("/api/health")
    assert res_corrupt.status_code == 200
    assert res_corrupt.json()["eval_last_pass_rate"] is None


def test_pack_generate_syncs_funding_goal_and_verified_shop_photo(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    pack_router_module.get_gemini_service.cache_clear()

    client = TestClient(app)
    res = client.post(
        "/api/pack/generate",
        json={
            "session_id": "sess_goal_and_photo",
            "program_id": "kwara_ng_cares_2",
            "oral_story": (
                "Mo ń ta ata àti oúnjẹ ní ṣọ́ọ̀bù mi ní Ọjà Ọba ní Ilorin West "
                "fún ọdún mẹ́rin. Mo ní NIN àti BVN, ṣùgbọ́n mi ò tíì ṣe CAC tàbí KWASRRA."
            ),
            "language": "yo",
            "funding_goal": (
                "Màá fi ra àpò ata, epo pupa, àti ẹ̀gúsí sí i ní ṣọ́ọ̀bù mi, "
                "kí n sì tún lè gba ọmọ iṣẹ́ kan sí i."
            ),
            "verified_doc_types": ["shop_photo"],
        },
    )
    assert res.status_code == 200
    body = res.json()
    summary_lower = body["formal_english_summary"].lower()
    assert "pepper" in summary_lower
    assert "palm oil" in summary_lower
    assert "egusi" in summary_lower
    assert "assistant" in summary_lower

    shop_items = [
        item for item in body["checklist"] if "shop photo" in item["item"].lower()
    ]
    assert shop_items
    assert shop_items[0]["status"] == "READY"
    assert "in memory" in shop_items[0]["action_step"].lower()
