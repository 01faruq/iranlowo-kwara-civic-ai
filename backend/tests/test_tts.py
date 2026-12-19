from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routers import tts as tts_router
from app.services.tts_service import YARNGPT_STREAMING_URL, TTSService

FAKE_MP3_BYTES = b"ID3\x03\x00\x00\x00\x00\x00\x00\xff\xfb\x90\x00SYNTH_MP3_AUDIO"
STATIC_SCAM_MP3 = b"ID3\x03\x00\x00\x00\x00\x00\x00\xff\xfb\x90\x00STATIC_SCAM_YO"
STATIC_MAMA_MP3 = b"ID3\x03\x00\x00\x00\x00\x00\x00\xff\xfb\x90\x00STATIC_MAMA_YO"


class RecordingTransport(httpx.AsyncBaseTransport):
    """In-memory httpx transport that records YarnGPT requests and returns a scripted reply."""

    def __init__(
        self,
        *,
        status_code: int = 200,
        content: bytes = FAKE_MP3_BYTES,
        headers: dict[str, str] | None = None,
        raise_exc: Exception | None = None,
    ) -> None:
        self.status_code = status_code
        self.content = content
        self.headers = headers or {"content-type": "audio/mpeg"}
        self.raise_exc = raise_exc
        self.requests: list[httpx.Request] = []

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if self.raise_exc is not None:
            raise self.raise_exc
        return httpx.Response(
            status_code=self.status_code,
            content=self.content,
            headers=self.headers,
            request=request,
        )


def _setup_static_audio_dir(tmp_path: Path) -> Path:
    audio_dir = tmp_path / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)
    (audio_dir / "mama_q_kwasrra_yo.mp3").write_bytes(STATIC_MAMA_MP3)
    (audio_dir / "scam_alert_yo.mp3").write_bytes(STATIC_SCAM_MP3)
    return audio_dir


def test_tts_live_yarngpt_payload_headers_and_voice_id_omission(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    transport = RecordingTransport()
    service = TTSService(
        api_key="test-yarngpt-key",
        voice_id="",
        demo_safe_mode=False,
        static_audio_dir=_setup_static_audio_dir(tmp_path),
        transport=transport,
    )
    monkeypatch.setattr(tts_router, "get_tts_service", lambda: service)

    client = TestClient(app)
    resp = client.post(
        "/api/tts/speak",
        json={"text": "Welcome to Iranlowo Kwara civic helper.", "language": "en"},
    )
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("audio/mpeg")
    assert resp.headers["x-tts-source"] == "yarngpt_live"
    assert resp.content == FAKE_MP3_BYTES

    assert len(transport.requests) == 1
    req = transport.requests[0]
    assert str(req.url) == YARNGPT_STREAMING_URL
    assert req.headers["authorization"] == "Bearer test-yarngpt-key"
    assert len(req.headers["idempotency-key"]) >= 16

    import json

    body: dict[str, Any] = json.loads(req.content.decode("utf-8"))
    assert body == {
        "text": "Welcome to Iranlowo Kwara civic helper.",
        "output_format": "mp3",
    }
    assert "voice" not in body


def test_tts_live_yarngpt_includes_voice_when_configured(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    transport = RecordingTransport()
    service = TTSService(
        api_key="test-yarngpt-key",
        voice_id="Idera",
        demo_safe_mode=False,
        static_audio_dir=_setup_static_audio_dir(tmp_path),
        transport=transport,
    )
    monkeypatch.setattr(tts_router, "get_tts_service", lambda: service)

    client = TestClient(app)
    resp = client.post(
        "/api/tts/speak",
        json={"text": "Ẹ káàbọ̀ sí Iranlowo!", "language": "yo"},
    )
    assert resp.status_code == 200
    assert resp.content == FAKE_MP3_BYTES

    import json

    body: dict[str, Any] = json.loads(transport.requests[0].content.decode("utf-8"))
    assert body["voice"] == "Idera"
    assert body["output_format"] == "mp3"


def test_tts_memory_cache_hit_uses_zero_extra_yarngpt_calls(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    transport = RecordingTransport()
    service = TTSService(
        api_key="test-yarngpt-key",
        voice_id="",
        demo_safe_mode=False,
        static_audio_dir=_setup_static_audio_dir(tmp_path),
        transport=transport,
    )
    monkeypatch.setattr(tts_router, "get_tts_service", lambda: service)

    client = TestClient(app)
    payload = {"text": "Official Kwara grants are 100% free.", "language": "en"}

    first = client.post("/api/tts/speak", json=payload)
    second = client.post("/api/tts/speak", json=payload)

    assert first.status_code == 200
    assert first.headers["x-tts-source"] == "yarngpt_live"
    assert second.status_code == 200
    assert second.headers["x-tts-source"] == "memory_cache"
    assert second.content == FAKE_MP3_BYTES
    assert len(transport.requests) == 1


def test_tts_timeout_falls_back_to_static_mp3_and_web_speech(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    transport = RecordingTransport(raise_exc=httpx.ReadTimeout("YarnGPT timed out"))
    service = TTSService(
        api_key="test-yarngpt-key",
        voice_id="",
        demo_safe_mode=False,
        static_audio_dir=_setup_static_audio_dir(tmp_path),
        transport=transport,
    )
    monkeypatch.setattr(tts_router, "get_tts_service", lambda: service)

    client = TestClient(app)
    # 1) Matched Yorùbá scam warning -> serves static MP3
    scam_resp = client.post(
        "/api/tts/speak",
        json={
            "text": "Ẹ ṣọ́ra! Èyí jẹ́ jìbìtì (scam). Ẹ má tẹ link yìí.",
            "language": "yo",
        },
    )
    assert scam_resp.status_code == 200
    assert scam_resp.headers["content-type"].startswith("audio/mpeg")
    assert scam_resp.headers["x-tts-source"] == "static_backup"
    assert scam_resp.content == STATIC_SCAM_MP3

    # 2) Unmatched arbitrary English text -> returns web_speech JSON fallback
    en_resp = client.post(
        "/api/tts/speak",
        json={"text": "Arbitrary unmatched sentence.", "language": "en"},
    )
    assert en_resp.status_code == 200
    assert en_resp.json() == {"fallback": "web_speech"}
    assert en_resp.headers["x-tts-source"] == "web_speech_fallback"


def test_tts_demo_safe_mode_never_calls_yarngpt(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    transport = RecordingTransport()
    service = TTSService(
        api_key="test-yarngpt-key",
        voice_id="Idera",
        demo_safe_mode=True,
        static_audio_dir=_setup_static_audio_dir(tmp_path),
        transport=transport,
    )
    monkeypatch.setattr(tts_router, "get_tts_service", lambda: service)

    client = TestClient(app)
    mama_resp = client.post(
        "/api/tts/speak",
        json={
            "text": "Ẹ ṣé gan-an Mama! Ṣé ẹ ti ní káàdì ìforúkọsílẹ̀ KWASRRA ID?",
            "language": "yo",
        },
    )
    assert mama_resp.status_code == 200
    assert mama_resp.headers["x-tts-source"] == "static_backup"
    assert mama_resp.content == STATIC_MAMA_MP3
    assert len(transport.requests) == 0

    fallback_resp = client.post(
        "/api/tts/speak",
        json={"text": "Some other English text", "language": "en"},
    )
    assert fallback_resp.status_code == 200
    assert fallback_resp.json() == {"fallback": "web_speech"}
    assert len(transport.requests) == 0


def test_tts_rejects_blank_text() -> None:
    client = TestClient(app)
    resp = client.post("/api/tts/speak", json={"text": "   ", "language": "en"})
    assert resp.status_code == 422
