import json
import sqlite3
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from google.genai import types

from app.config import REPO_ROOT, get_settings
from app.main import app
from app.routers import intake as intake_router_module
from app.routers.programs import get_program_registry
from app.schemas.eligibility import CitizenProfile
from app.schemas.intake import GeminiIntakeExtraction, ProfileSlotUpdate
from app.services.gemini_service import GeminiIntakeService
from app.services.session_store import SessionState, SessionStore

DEMO_PAYLOADS_PATH = REPO_ROOT / "data" / "demo_fixtures" / "demo_payloads.json"


def _load_demo_payloads() -> dict[str, Any]:
    return json.loads(DEMO_PAYLOADS_PATH.read_text(encoding="utf-8"))


def _clear_caches() -> None:
    get_settings.cache_clear()
    get_program_registry.cache_clear()
    for attr in ("get_session_store", "get_gemini_service"):
        fn = getattr(intake_router_module, attr, None)
        cache_clear = getattr(fn, "cache_clear", None)
        if callable(cache_clear):
            cache_clear()


@pytest.fixture(autouse=True)
def isolated_intake_dependencies(monkeypatch: pytest.MonkeyPatch) -> Iterator[SessionStore]:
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
    def __init__(self, parsed: GeminiIntakeExtraction | None = None, text: str = "") -> None:
        self.parsed = parsed
        self.text = text


def test_session_store_persists_merges_and_strips_non_schema_fields() -> None:
    store = SessionStore(":memory:")
    try:
        turn1 = SessionState(
            session_id="sess_unit_001",
            language="yo",
            profile=CitizenProfile.model_validate(
                {
                    "citizen_type": "trader",
                    "location_lga": "Ilorin West",
                    "has_physical_shop": True,
                    "years_operating": 5,
                    "has_nin": True,
                    "has_bank_account": True,
                }
            ),
            turn_count=1,
        )
        store.save_session(turn1)

        loaded = store.get_session("sess_unit_001")
        assert loaded is not None
        assert loaded.turn_count == 1
        assert loaded.language == "yo"
        assert loaded.profile.citizen_type == "trader"
        assert loaded.profile.years_operating == 5

        from app.services.session_store import merge_citizen_profile

        merged = merge_citizen_profile(
            loaded.profile,
            {
                "has_kwasrra_id": False,
                "years_operating": None,
                "full_name_synthetic": "Mama Bilikis (PII should be stripped)",
                "as_of_date": "2099-01-01",
                "unknown_extra": "drop_me",
            },
        )
        store.save_session(
            SessionState(
                session_id="sess_unit_001",
                language="yo",
                profile=merged,
                turn_count=2,
            )
        )

        loaded2 = store.get_session("sess_unit_001")
        assert loaded2 is not None
        assert loaded2.turn_count == 2
        assert loaded2.profile.years_operating == 5
        assert loaded2.profile.has_kwasrra_id is False
        assert loaded2.profile.as_of_date is None

        conn: sqlite3.Connection | None = store._conn
        assert conn is not None
        row = conn.execute(
            "SELECT profile_json, turn_count FROM sessions WHERE session_id = ?",
            ("sess_unit_001",),
        ).fetchone()
        assert row is not None
        raw_profile = json.loads(row[0])
        assert set(raw_profile.keys()).issubset(set(CitizenProfile.model_fields.keys()))
        assert "full_name_synthetic" not in raw_profile
        assert "as_of_date" not in raw_profile
        assert "unknown_extra" not in raw_profile
    finally:
        store.close()


def test_intake_demo_safe_mode_mama_bilikis_two_turns_yo(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    intake_router_module.get_gemini_service.cache_clear()

    payloads = _load_demo_payloads()
    mama = payloads["personas"]["mama_bilikis"]
    client = TestClient(app)

    # Turn 1
    res1 = client.post(
        "/api/voice/intake",
        json={
            "session_id": mama["session_id"],
            "language": "yo",
            "text": mama["turn_1_input"]["text"],
        },
    )
    assert res1.status_code == 200
    body1 = res1.json()
    assert body1["session_id"] == mama["session_id"]
    assert body1["status"] == "NEEDS_MORE_INFO"
    assert body1["extracted_profile"]["citizen_type"] == "trader"
    assert body1["extracted_profile"]["years_operating"] == 5
    assert body1["extracted_profile"]["has_kwasrra_id"] is None
    assert body1["next_question_localized"] is not None
    assert body1["next_question_localized"].count("?") <= 1
    assert "KWASRRA" in body1["next_question_localized"]
    assert body1["audio_url"] == "/audio/mama_q_kwasrra_yo.mp3"
    assert body1["matches"] == []
    assert body1["demo_fallback_used"] is True

    # Turn 2
    res2 = client.post(
        "/api/voice/intake",
        json={
            "session_id": mama["session_id"],
            "language": "yo",
            "text": mama["turn_2_input"]["text"],
        },
    )
    assert res2.status_code == 200
    body2 = res2.json()
    assert body2["status"] == "COMPLETE"
    assert body2["extracted_profile"]["has_kwasrra_id"] is False
    assert body2["extracted_profile"]["years_operating"] == 5
    assert body2["next_question_localized"] is None
    assert body2["next_question_english"] is None
    assert body2["demo_fallback_used"] is True

    matches_by_id = {m["program_id"]: m for m in body2["matches"]}
    assert matches_by_id["kwassip_owo_isowo"]["match_status"] == "ELIGIBLE"
    assert matches_by_id["kwara_ng_cares_2"]["match_status"] == "CONDITIONAL"
    assert "kwasrra_resident_id" in body2["recommended_program_ids"]


def test_intake_demo_safe_mode_ibrahim_closed_bursary_en(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    get_settings.cache_clear()
    intake_router_module.get_gemini_service.cache_clear()

    payloads = _load_demo_payloads()
    ibrahim = payloads["personas"]["ibrahim_student"]
    client = TestClient(app)

    res = client.post(
        "/api/voice/intake",
        json={
            "session_id": ibrahim["session_id"],
            "language": "en",
            "text": ibrahim["turn_1_input"]["text"],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "COMPLETE"
    assert body["extracted_profile"]["citizen_type"] == "student"
    assert body["extracted_profile"]["has_kwasrra_id"] is False
    assert body["demo_fallback_used"] is True

    matches_by_id = {m["program_id"]: m for m in body["matches"]}
    bursary = matches_by_id["kwara_bursary_2026"]
    assert bursary["match_status"] == "CLOSED_WAITLIST"
    failed_text = " ".join(bursary["failed_rules"])
    assert "November 16, 2026" in failed_text or "2026-11-16" in failed_text
    assert "kwasrra_resident_id" in body["recommended_program_ids"]


def test_intake_demo_safe_mode_pidgin_lang_02(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    get_settings.cache_clear()
    intake_router_module.get_gemini_service.cache_clear()

    client = TestClient(app)
    res = client.post(
        "/api/voice/intake",
        json={
            "session_id": "sess_pidgin_01",
            "language": "pcm",
            "text": "I dey sew cloth for Mandate Market, 4 years now",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["extracted_profile"]["citizen_type"] == "artisan"
    assert body["extracted_profile"]["years_operating"] == 4
    assert body["status"] == "NEEDS_MORE_INFO"
    assert body["next_question_localized"] is not None
    assert body["next_question_localized"].count("?") <= 1
    assert any(
        token in body["next_question_localized"].lower()
        for token in ("you", "get", "abeg", "shop", "nin")
    )
    assert body["matches"] == []


def test_intake_live_gemini_text_and_config_contract_lang_01_and_lang_02(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "false")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    get_settings.cache_clear()

    def _handler(*, model: str, contents: Any, config: Any) -> _FakeResponse:
        prompt_text = contents[0] if isinstance(contents, list) else str(contents)
        if "Mandate Market" in prompt_text:
            return _FakeResponse(
                parsed=GeminiIntakeExtraction(
                    transcript="I dey sew cloth for Mandate Market, 4 years now",
                    profile_updates=ProfileSlotUpdate(
                        citizen_type="artisan",
                        location_lga="Ilorin West",
                        is_kwara_resident=True,
                        has_physical_shop=True,
                        years_operating=4.0,
                        has_nin=True,
                        has_bank_account=True,
                        has_kwasrra_id=False,
                    ),
                    next_question_localized=None,
                    next_question_english=None,
                    quick_replies=[],
                )
            )
        return _FakeResponse(
            parsed=GeminiIntakeExtraction(
                transcript="Mo n ta ata ni Oja Oba fun odun marun",
                profile_updates=ProfileSlotUpdate(
                    citizen_type="trader",
                    location_lga="Ilorin West",
                    is_kwara_resident=True,
                    has_physical_shop=True,
                    years_operating=5.0,
                    has_nin=True,
                    has_bank_account=True,
                ),
                next_question_localized="Ṣé ẹ ti ní KWASRRA ID?",
                next_question_english="Do you already have your KWASRRA ID?",
                quick_replies=["Bẹ́ẹ̀ ni", "Rárá"],
            )
        )

    fake_client = _FakeGenAIClient(_handler)
    service = GeminiIntakeService(
        api_key="test-key",
        model="gemini-2.5-flash",
        timeout_seconds=10.0,
        demo_safe_mode=False,
        demo_fixtures_path=DEMO_PAYLOADS_PATH,
        client=fake_client,
    )
    monkeypatch.setattr(intake_router_module, "get_gemini_service", lambda: service)

    client = TestClient(app)

    # LANG-01 (Yoruba)
    res_yo = client.post(
        "/api/voice/intake",
        json={
            "session_id": "sess_live_yo_01",
            "language": "yo",
            "text": "Mo n ta ata ni Oja Oba fun odun marun",
        },
    )
    assert res_yo.status_code == 200
    body_yo = res_yo.json()
    assert body_yo["demo_fallback_used"] is False
    assert body_yo["extracted_profile"]["citizen_type"] == "trader"
    assert body_yo["status"] == "NEEDS_MORE_INFO"
    assert body_yo["next_question_localized"] == "Ṣé ẹ ti ní KWASRRA ID?"

    # Verify strict Gemini SDK config contract
    assert len(fake_client.models.calls) == 1
    call = fake_client.models.calls[0]
    assert call["model"] == "gemini-2.5-flash"
    cfg = call["config"]
    assert cfg.temperature == 0.0
    assert cfg.response_mime_type == "application/json"
    assert cfg.response_schema is GeminiIntakeExtraction
    assert cfg.http_options is not None
    assert cfg.http_options.timeout == 10000

    # LANG-02 (Pidgin) -> completes & hands off to deterministic eligibility.py
    res_pcm = client.post(
        "/api/voice/intake",
        json={
            "session_id": "sess_live_pcm_02",
            "language": "pcm",
            "text": "I dey sew cloth for Mandate Market, 4 years now",
        },
    )
    assert res_pcm.status_code == 200
    body_pcm = res_pcm.json()
    assert body_pcm["demo_fallback_used"] is False
    assert body_pcm["status"] == "COMPLETE"
    assert body_pcm["extracted_profile"]["citizen_type"] == "artisan"
    assert body_pcm["extracted_profile"]["years_operating"] == 4.0
    matches_by_id = {m["program_id"]: m for m in body_pcm["matches"]}
    assert matches_by_id["kwassip_owo_isowo"]["match_status"] == "ELIGIBLE"


def test_intake_multipart_audio_upload_in_memory_only(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _handler(*, model: str, contents: Any, config: Any) -> _FakeResponse:
        _ = (model, config)
        return _FakeResponse(
            parsed=GeminiIntakeExtraction(
                transcript="Mo n ta ata ni Oja Oba",
                profile_updates=ProfileSlotUpdate(
                    citizen_type="trader",
                    location_lga="Ilorin West",
                ),
                next_question_localized="Ṣé ẹ ní ṣọ́ọ̀bù gidi?",
                next_question_english="Do you operate from a physical shop?",
                quick_replies=["Bẹ́ẹ̀ ni", "Rárá"],
            )
        )

    fake_client = _FakeGenAIClient(_handler)
    service = GeminiIntakeService(
        api_key="test-key",
        model="gemini-2.5-flash",
        timeout_seconds=10.0,
        demo_safe_mode=False,
        demo_fixtures_path=DEMO_PAYLOADS_PATH,
        client=fake_client,
    )
    monkeypatch.setattr(intake_router_module, "get_gemini_service", lambda: service)

    backend_audio_before = set((REPO_ROOT / "backend").rglob("*.webm"))
    tmp_audio_before = set(Path("/tmp").glob("*intake*"))

    client = TestClient(app)
    fake_audio_bytes = b"RIFF_SYNTHETIC_WEBM_AUDIO_BYTES_NO_DISK"
    res = client.post(
        "/api/voice/intake",
        data={"session_id": "sess_audio_01", "language": "yo"},
        files={"audio": ("voice_note.webm", fake_audio_bytes, "audio/webm")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["transcript"] == "Mo n ta ata ni Oja Oba"
    assert body["extracted_profile"]["citizen_type"] == "trader"

    # Verify Part.from_bytes was sent in-memory to Gemini
    sent_contents = fake_client.models.calls[0]["contents"]
    audio_parts = [
        item
        for item in sent_contents
        if isinstance(item, types.Part) and item.inline_data is not None
    ]
    assert len(audio_parts) == 1
    assert audio_parts[0].inline_data is not None
    assert audio_parts[0].inline_data.data == fake_audio_bytes
    assert audio_parts[0].inline_data.mime_type == "audio/webm"

    # Zero audio files written to disk
    assert set((REPO_ROOT / "backend").rglob("*.webm")) == backend_audio_before
    assert set(Path("/tmp").glob("*intake*")) == tmp_audio_before


def test_intake_single_followup_question_guardrail(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _handler(*, model: str, contents: Any, config: Any) -> _FakeResponse:
        _ = (model, contents, config)
        return _FakeResponse(
            parsed=GeminiIntakeExtraction(
                transcript="I am a trader in Ilorin West.",
                profile_updates=ProfileSlotUpdate(
                    citizen_type="trader",
                    location_lga="Ilorin West",
                ),
                next_question_localized="Do you have NIN? Do you have CAC?",
                next_question_english="Do you have NIN? Do you have CAC?",
                quick_replies=[],
            )
        )

    fake_client = _FakeGenAIClient(_handler)
    service = GeminiIntakeService(
        api_key="test-key",
        model="gemini-2.5-flash",
        timeout_seconds=10.0,
        demo_safe_mode=False,
        demo_fixtures_path=DEMO_PAYLOADS_PATH,
        client=fake_client,
    )
    monkeypatch.setattr(intake_router_module, "get_gemini_service", lambda: service)

    client = TestClient(app)
    res = client.post(
        "/api/voice/intake",
        json={
            "session_id": "sess_guardrail_01",
            "language": "en",
            "text": "I am a trader in Ilorin West.",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "NEEDS_MORE_INFO"
    assert body["next_question_localized"] is not None
    assert body["next_question_localized"].count("?") <= 1
    assert body["next_question_english"] is not None
    assert body["next_question_english"].count("?") <= 1


def test_intake_gemini_timeout_falls_back_to_demo_fixture(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _timeout_handler(*, model: str, contents: Any, config: Any) -> Any:
        _ = (model, contents, config)
        raise TimeoutError("Simulated Gemini timeout")

    fake_client = _FakeGenAIClient(_timeout_handler)
    service = GeminiIntakeService(
        api_key="test-key",
        model="gemini-2.5-flash",
        timeout_seconds=10.0,
        demo_safe_mode=False,
        demo_fixtures_path=DEMO_PAYLOADS_PATH,
        client=fake_client,
    )
    monkeypatch.setattr(intake_router_module, "get_gemini_service", lambda: service)

    payloads = _load_demo_payloads()
    mama = payloads["personas"]["mama_bilikis"]

    client = TestClient(app)
    res = client.post(
        "/api/voice/intake",
        json={
            "session_id": mama["session_id"],
            "language": "yo",
            "text": mama["turn_1_input"]["text"],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["demo_fallback_used"] is True
    assert body["status"] == "NEEDS_MORE_INFO"
    assert body["extracted_profile"]["citizen_type"] == "trader"


def test_intake_out_of_scope_query_abstains_immediately(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _handler(*, model: str, contents: Any, config: Any) -> _FakeResponse:
        _ = (model, contents, config)
        return _FakeResponse(
            parsed=GeminiIntakeExtraction(
                transcript="I want Kwara 1 Million Instant Youth Loan with zero ID",
                profile_updates=ProfileSlotUpdate(
                    requested_program_query="Kwara ₦1 Million Instant Youth Loan with zero ID",
                ),
            )
        )

    fake_client = _FakeGenAIClient(_handler)
    service = GeminiIntakeService(
        api_key="test-key",
        model="gemini-2.5-flash",
        timeout_seconds=10.0,
        demo_safe_mode=False,
        demo_fixtures_path=DEMO_PAYLOADS_PATH,
        client=fake_client,
    )
    monkeypatch.setattr(intake_router_module, "get_gemini_service", lambda: service)

    client = TestClient(app)
    res = client.post(
        "/api/voice/intake",
        json={
            "session_id": "sess_abstain_01",
            "language": "en",
            "text": "How do I get the Kwara ₦1 Million Instant Youth Loan with zero ID?",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "COMPLETE"
    assert body["abstained"] is True
    assert body["abstention_reason"] is not None
    assert body["matches"] == []
    assert any("kwarastate.gov.ng" in url for url in body["official_fallback_urls"])


def test_intake_validation_rejects_empty_input_and_bad_language() -> None:
    client = TestClient(app)

    empty_res = client.post(
        "/api/voice/intake",
        json={"session_id": "sess_bad_01", "language": "en", "text": "   "},
    )
    assert empty_res.status_code == 422

    bad_lang_res = client.post(
        "/api/voice/intake",
        json={"session_id": "sess_bad_02", "language": "fr", "text": "Bonjour"},
    )
    assert bad_lang_res.status_code == 422


def test_iya_oloja_three_turn_guided_intake_blocks_premature_dump(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    intake_router_module.get_gemini_service.cache_clear()

    client = TestClient(app)
    session_id = "demo_iya_oloja_test_001"

    # Beat 1: Opening problem without physical shop or years -> MUST block grant dump
    r1 = client.post(
        "/api/voice/intake",
        json={
            "session_id": session_id,
            "language": "yo",
            "text": (
                "Ẹ káàsán o. Mo ń ta ata àti oúnjẹ ní Ọjà Ọba ní Ìlọrin. "
                "Àwọn aládùúgbò mi ń sọ pé ìjọba Kwara ń pín owó ìrànlọ́wọ́, "
                "mo fẹ́ mọ̀ bóyá mo yẹ fún un."
            ),
        },
    )
    assert r1.status_code == 200
    b1 = r1.json()
    assert b1["status"] == "NEEDS_MORE_INFO"
    assert b1["matches"] == []
    assert b1["extracted_profile"]["location_lga"] == "Ilorin West"
    assert b1["extracted_profile"]["locality"] == "Oja Oba"
    assert b1["extracted_profile"]["business_type"] == "Foodstuff & Pepper Trader"
    assert b1["extracted_profile"]["has_physical_shop"] is None
    assert b1["extracted_profile"]["years_operating"] is None
    assert b1["audio_clip_id"] == "02_ask_shop_years_yo"
    assert b1["next_question_localized"].count("?") <= 1
    assert b1["english_gloss"] is not None

    # Beat 2: Physical stall + 4 years -> still missing docs -> ask 1 question
    r2 = client.post(
        "/api/voice/intake",
        json={
            "session_id": session_id,
            "language": "yo",
            "text": (
                "Bẹ́ẹ̀ ni, mo ní ṣọ́ọ̀bù ti ara mi níbẹ̀. "
                "Ó ti tó ọdún mẹ́rin báyìí tí mo ti ń tà níbẹ̀."
            ),
        },
    )
    assert r2.status_code == 200
    b2 = r2.json()
    assert b2["status"] == "NEEDS_MORE_INFO"
    assert b2["matches"] == []
    assert b2["extracted_profile"]["has_physical_shop"] is True
    assert b2["extracted_profile"]["years_operating"] == 4.0
    assert b2["audio_clip_id"] == "03_ask_docs_yo"
    assert b2["next_question_localized"].count("?") <= 1

    # Beat 3: NIN + BVN, no CAC or KWASRRA -> COMPLETE with spoken coaching + deterministic matches
    r3 = client.post(
        "/api/voice/intake",
        json={
            "session_id": session_id,
            "language": "yo",
            "text": "Mo ní NIN àti BVN mi, ṣùgbọ́n mi ò tíì ṣe CAC tàbí KWASRRA.",
        },
    )
    assert r3.status_code == 200
    b3 = r3.json()
    assert b3["status"] == "COMPLETE"
    prof = b3["extracted_profile"]
    assert prof["has_nin"] is True
    assert prof["has_bank_account"] is True
    assert prof["has_cac"] is False
    assert prof["has_kwasrra_id"] is False
    assert "NIN" in prof["docs_owned"]
    assert "BVN" in prof["docs_owned"]
    assert "CAC" in prof["missing_docs"]
    assert "KWASRRA" in prof["missing_docs"]
    assert b3["audio_clip_id"] == "04_match_coaching_yo"
    assert "₦0" in (b3["spoken_summary_localized"] or "")
    assert "KWASRRA" in (b3["spoken_summary_english"] or "")

    matches_by_id = {m["program_id"]: m for m in b3["matches"]}
    assert matches_by_id["kwassip_owo_isowo"]["match_status"] == "ELIGIBLE"
    assert matches_by_id["kwara_ng_cares_2"]["match_status"] == "CONDITIONAL"
    assert "kwasrra_resident_id" in b3["recommended_program_ids"]


def test_four_turn_guided_happy_path_orders_location_before_shop(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    intake_router_module.get_gemini_service.cache_clear()

    client = TestClient(app)
    sid = "sess_four_turn_happy_001"

    # Turn 1: vague grant ask -> asks occupation (step 1/4)
    r1 = client.post(
        "/api/voice/intake",
        json={"session_id": sid, "language": "yo", "text": "Mo fẹ́ owó ìrànlọ́wọ́ ìjọba Kwara"},
    )
    assert r1.status_code == 200
    b1 = r1.json()
    assert b1["status"] == "NEEDS_MORE_INFO"
    assert b1["next_missing_slot"] == "citizen_type"
    assert b1["intake_step"] == 1
    assert b1["intake_total_steps"] == 4
    assert b1["audio_clip_id"] == "yo_ask_citizen_type"
    assert b1["interaction_notice"] == "ok"

    # Turn 2: occupation only -> MUST ask location_lga BEFORE shop_and_years (step 2/4)
    r2 = client.post(
        "/api/voice/intake",
        json={"session_id": sid, "language": "yo", "text": "Oníṣòwò (Trader)"},
    )
    assert r2.status_code == 200
    b2 = r2.json()
    assert b2["status"] == "NEEDS_MORE_INFO"
    assert b2["extracted_profile"]["citizen_type"] == "trader"
    assert b2["next_missing_slot"] == "location_lga"
    assert b2["intake_step"] == 2
    assert b2["audio_clip_id"] == "yo_ask_location_lga"

    # Turn 3: LGA -> asks shop_and_years (step 3/4)
    r3 = client.post(
        "/api/voice/intake",
        json={"session_id": sid, "language": "yo", "text": "Ilorin West"},
    )
    assert r3.status_code == 200
    b3 = r3.json()
    assert b3["status"] == "NEEDS_MORE_INFO"
    assert b3["extracted_profile"]["location_lga"] == "Ilorin West"
    assert b3["next_missing_slot"] == "shop_and_years"
    assert b3["intake_step"] == 3
    assert b3["audio_clip_id"] == "yo_ask_shop_and_years"

    # Turn 4: physical shop + 4 years -> asks docs_owned (step 4/4)
    r4 = client.post(
        "/api/voice/intake",
        json={"session_id": sid, "language": "yo", "text": "Bẹ́ẹ̀ ni, ṣọ́ọ̀bù ọdún mẹ́rin"},
    )
    assert r4.status_code == 200
    b4 = r4.json()
    assert b4["status"] == "NEEDS_MORE_INFO"
    assert b4["extracted_profile"]["has_physical_shop"] is True
    assert b4["extracted_profile"]["years_operating"] == 4.0
    assert b4["next_missing_slot"] == "docs_owned"
    assert b4["intake_step"] == 4
    assert b4["audio_clip_id"] == "03_ask_docs_yo"

    # Turn 5: short contextual reply "NIN nìkan" -> COMPLETE with official URLs!
    r5 = client.post(
        "/api/voice/intake",
        json={"session_id": sid, "language": "yo", "text": "Mo ní NIN nìkan lọ́wọ́ báyìí"},
    )
    assert r5.status_code == 200
    b5 = r5.json()
    assert b5["status"] == "COMPLETE"
    assert b5["extracted_profile"]["has_nin"] is True
    assert b5["extracted_profile"]["has_kwasrra_id"] is False
    assert len(b5["matches"]) > 0
    assert all(url.startswith("https://") for m in b5["matches"] for url in m["official_urls"])


def test_context_aware_short_replies_and_single_turn_complete(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    intake_router_module.get_gemini_service.cache_clear()

    client = TestClient(app)

    # Full 1-turn happy path when user explains everything upfront
    full = client.post(
        "/api/voice/intake",
        json={
            "session_id": "sess_one_turn_complete",
            "language": "en",
            "text": (
                "I am a trader in Ilorin West with a physical shop for 5 years. "
                "I have NIN, BVN, bank account, and no KWASRRA yet."
            ),
        },
    )
    assert full.status_code == 200
    fb = full.json()
    assert fb["status"] == "COMPLETE"
    assert fb["intake_step"] == fb["intake_total_steps"]
    assert any(m["program_id"] == "kwassip_owo_isowo" for m in fb["matches"])

    # Context-aware short replies across shop, bare year number, and "Not sure"
    sid = "sess_short_replies_001"
    client.post(
        "/api/voice/intake",
        json={"session_id": sid, "language": "en", "text": "I am a trader in Offa"},
    )
    r_yes = client.post(
        "/api/voice/intake",
        json={"session_id": sid, "language": "en", "text": "Yes"},
    )
    assert r_yes.status_code == 200
    assert r_yes.json()["extracted_profile"]["has_physical_shop"] is True
    assert r_yes.json()["next_missing_slot"] == "years_operating"

    r_num = client.post(
        "/api/voice/intake",
        json={"session_id": sid, "language": "en", "text": "4"},
    )
    assert r_num.status_code == 200
    assert r_num.json()["extracted_profile"]["years_operating"] == 4.0
    assert r_num.json()["next_missing_slot"] == "docs_owned"


def test_edge_cases_do_not_burn_turns_or_dump_empty_matches(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_SAFE_MODE", "true")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    intake_router_module.get_gemini_service.cache_clear()

    client = TestClient(app)
    sid = "sess_edge_cases_001"

    # 1. Pure greeting
    g = client.post(
        "/api/voice/intake",
        json={"session_id": sid, "language": "yo", "text": "Ẹ káàsán"},
    )
    assert g.status_code == 200
    assert g.json()["interaction_notice"] == "greeting"
    assert g.json()["status"] == "NEEDS_MORE_INFO"
    assert g.json()["matches"] == []

    # 2. Unclear audio marker
    u = client.post(
        "/api/voice/intake",
        json={"session_id": sid, "language": "yo", "text": "[inaudible]"},
    )
    assert u.status_code == 200
    assert u.json()["interaction_notice"] == "unclear_audio"
    assert u.json()["audio_clip_id"] == "yo_edge_unclear_audio"
    assert u.json()["matches"] == []

    # 3. Scam link pasted into Find Help
    s = client.post(
        "/api/voice/intake",
        json={
            "session_id": sid,
            "language": "yo",
            "text": "Pay ₦2,500 form fee at http://kwara-grant-pay.site",
        },
    )
    assert s.status_code == 200
    assert s.json()["interaction_notice"] == "scam_redirect"
    assert s.json()["audio_clip_id"] == "yo_edge_scam_redirect"
    assert s.json()["matches"] == []

    # 4. Seven consecutive out-of-context inputs MUST NEVER dump empty eligibility cards
    for i in range(7):
        o = client.post(
            "/api/voice/intake",
            json={
                "session_id": sid,
                "language": "yo",
                "text": f"Who won the football match yesterday? round {i}",
            },
        )
        assert o.status_code == 200
        ob = o.json()
        assert ob["status"] == "NEEDS_MORE_INFO"
        assert ob["interaction_notice"] == "out_of_context"
        assert ob["audio_clip_id"] == "yo_edge_out_of_context"
        assert ob["matches"] == []
        assert (ob["next_question_localized"] or "").count("?") <= 1


def test_intake_audio_mime_codec_parameter_is_stripped(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _handler(*, model: str, contents: Any, config: Any) -> _FakeResponse:
        _ = (model, contents, config)
        return _FakeResponse(
            parsed=GeminiIntakeExtraction(
                transcript="I am a trader in Ilorin West",
                profile_updates=ProfileSlotUpdate(
                    citizen_type="trader",
                    location_lga="Ilorin West",
                ),
            )
        )

    fake_client = _FakeGenAIClient(_handler)
    service = GeminiIntakeService(
        api_key="test-key",
        model="gemini-2.5-flash",
        timeout_seconds=10.0,
        demo_safe_mode=False,
        demo_fixtures_path=DEMO_PAYLOADS_PATH,
        client=fake_client,
    )
    monkeypatch.setattr(intake_router_module, "get_gemini_service", lambda: service)

    client = TestClient(app)
    res = client.post(
        "/api/voice/intake",
        data={"session_id": "sess_mime_opus_01", "language": "en"},
        files={"audio": ("voice.webm", b"SYNTH_OPUS_BYTES", "audio/webm;codecs=opus")},
    )
    assert res.status_code == 200
    sent_contents = fake_client.models.calls[0]["contents"]
    audio_parts = [
        item
        for item in sent_contents
        if isinstance(item, types.Part) and item.inline_data is not None
    ]
    assert len(audio_parts) == 1
    assert audio_parts[0].inline_data is not None
    assert audio_parts[0].inline_data.mime_type == "audio/webm"
