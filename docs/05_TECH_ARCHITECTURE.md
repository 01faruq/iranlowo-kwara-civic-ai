# 05_TECH_ARCHITECTURE.md — Technical Architecture & API Contracts: Iranlowo

## 1. Architectural Principle: "LLM for Language, Python for Truth"
Every failure mode in civic AI comes from letting an LLM guess rules, dates, URLs, or legal status. Iranlowo separates concerns strictly:
- **Deterministic Python Layer (100% Unit-Tested):** Program eligibility logic, active/closed date enforcement, official domain allowlist, scam-pattern detector, cross-document name consistency check, OpenCV image quality gate.
- **AI / Multimodal Layer (Strict Pydantic Schemas):** Voice transcription & Yorùbá/Pidgin/English translation (`Gemini 2.5 Flash`), structured slot extraction from messy speech, document OCR extraction, oral-to-formal English summary drafting, and natural Nigerian voice synthesis (`YarnGPT` with resilient browser/static fallbacks).

## 2. Pinned Tech Stack (Solo 48-Hour Optimal)
- **Backend:** Python 3.12 (`uv` package manager), FastAPI (`>=0.115`), Pydantic v2 (`>=2.9`), `google-genai` (`>=1.0`, model: `gemini-2.5-flash`), `httpx`, `opencv-python-headless` + `numpy` (blur/glare checks), `SQLite` (built-in `sqlite3` for ephemeral session state).
- **TTS Audio Pipeline (3-Tier Resilience):**
  1. **Primary:** YarnGPT REST API (authentic Yorùbá, Nigerian Pidgin, and Nigerian English voices).
  2. **Secondary:** Pre-cached static MP3 clips (`frontend/public/audio/`) for core greetings, Mama Bilikis demo replies, and scam alert warnings (0ms latency, works offline!).
  3. **Tertiary:** Browser `window.speechSynthesis` fallback for arbitrary English text if APIs time out.
- **Frontend:** Vite + React 19 + TypeScript + Tailwind CSS v4 (lightweight, instant HMR, zero SSR friction).
- **Quality & Safety Tooling:** `pytest`, `ruff`, `pyright`, Playwright (via Antigravity browser check).

## 3. Repository Structure
```text
iranlowo/
├── AGENTS.md                       # Lean agent house rules (<150 lines)
├── AGENT_WORKLOG.md                # Live log for 25% "Building with AI agents" score
├── .agents/
│   └── skills/                     # Custom Antigravity Pro skills (SKILL.md)
├── docs/                           # 01 through 10 planning & pitch documents
├── data/
│   ├── kwara_programs.json         # Human-verified 5-program Kwara registry
│   ├── scam_rules.json             # Official allowlist + deterministic fraud signatures
│   └── demo_fixtures/              # 100% synthetic sample docs & offline demo payloads
├── backend/
│   ├── pyproject.toml
│   ├── app/
│   │   ├── main.py                 # FastAPI entrypoint + CORS + static audio mount
│   │   ├── config.py               # Pydantic Settings (.env + DEMO_SAFE_MODE)
│   │   ├── schemas/                # Strict Pydantic v2 request/response models
│   │   ├── engines/
│   │   │   ├── eligibility.py      # PURE PYTHON deterministic eligibility matcher
│   │   │   ├── scam_shield.py      # PURE PYTHON URL/domain/pattern scam detector
│   │   │   ├── image_quality.py    # PURE PYTHON OpenCV blur & brightness gate
│   │   │   └── doc_verifier.py     # Cross-document name & checklist validator
│   │   ├── services/
│   │   │   ├── gemini_service.py   # Gemini 2.5 Flash audio/vision/JSON extraction
│   │   │   ├── tts_service.py      # YarnGPT + static cache fallback
│   │   │   └── session_store.py    # Ephemeral SQLite session state (zero PII/images)
│   │   └── routers/
│   │       ├── programs.py
│   │       ├── intake.py
│   │       ├── scam.py
│   │       ├── documents.py
│   │       └── pack.py
│   └── tests/
│       ├── test_eligibility.py     # Deterministic rule unit tests
│       ├── test_scam_shield.py     # Scam detector unit tests
│       ├── test_doc_verifier.py    # Quality gate & name-mismatch tests
│       └── test_eval_suite.py      # 25-case automated Golden Eval Harness
└── frontend/
    ├── package.json
    ├── public/audio/               # Pre-cached demo MP3 warnings/greetings
    └── src/
        ├── api/client.ts
        ├── components/             # VoiceMic, ScamBanner, ProgramCard, DocDropzone
        └── pages/                  # FindHelp, ScamShield, DocCheck, ReadinessPack
```

## 4. Data Schema (`data/kwara_programs.json` Contract)
Each program entry strictly follows this Pydantic schema:
```json
{
  "id": "kwara_ng_cares_2",
  "name": "Kwara NG-CARES MSME Operational Grant (NG-CARES 2.0)",
  "agency": "Kwara State CARES Coordinating Unit / World Bank",
  "category": "msme_grant",
  "status": "PREPARING_OPENING",
  "status_note": "Kwara was cleared for NG-CARES 2.0 on Dec 8, 2026. Wait for official Kwara State portal opening; no national portal exists.",
  "application_deadline": null,
  "fee_ngn": 0,
  "official_urls": ["[https://kwaracaresformsme.com](https://kwaracaresformsme.com)", "[https://kwarastate.gov.ng](https://kwarastate.gov.ng)"],
  "official_office": "Kwara State CARES Coordinating Unit, Ilorin",
  "last_verified": "2026-12-13",
  "rules": {
    "allowed_citizen_types": ["trader", "artisan", "msme_owner", "farmer"],
    "requires_physical_location": true,
    "min_years_informal": 3,
    "min_years_formal_cac": 2,
    "requires_nin": true,
    "requires_bank_account": true,
    "requires_kwasrra_id": false,
    "recommended_kwasrra_id": true,
    "requires_kwara_residency": true
  },
  "required_documents": [
    "Valid NIN / BVN",
    "Clear photo of physical shop or business premises",
    "Shop rent receipt or recent utility bill",
    "Business registration (SMEDAN/State reg for informal, CAC for formal)"
  ]
}
```

## 5. Exact REST API Contracts

### `GET /api/health`
Returns `{ "status": "ok", "programs_loaded": 5, "demo_safe_mode": false, "eval_last_pass_rate": "25/25" }`.

### `POST /api/voice/intake`
- **Request (`multipart/form-data` or JSON):** `session_id: str`, `language: "yo" | "pcm" | "en"`, `text: Optional[str]`, `audio: Optional[UploadFile]`.
- **Response (`200 OK`):**
```json
{
  "session_id": "sess_abc123",
  "transcript": "Mo n ta ata ni Oja Oba fun odun marun...",
  "extracted_profile": {
    "citizen_type": "trader",
    "location_lga": "Ilorin West",
    "has_physical_shop": true,
    "years_operating": 5,
    "has_nin": true,
    "has_bank_account": true,
    "has_kwasrra_id": null,
    "has_cac": false
  },
  "status": "NEEDS_MORE_INFO",
  "next_question_localized": "Ṣé ẹ ti ní káàdì ìforúkọsílẹ̀ olùgbé ìpínlẹ̀ Kwara (KWASRRA ID)?",
  "next_question_english": "Do you already have your Kwara State Resident Registration (KWASRRA) ID?",
  "quick_replies": ["Bẹ́ẹ̀ ni (Yes)", "Rárá (No)", "Mi ò mọ̀ (Not sure)"],
  "audio_url": "/static/audio/q_kwasrra_yo.mp3",
  "matches": []
}
```
*(When all required slots are filled, `status` becomes `"COMPLETE"` and `matches` contains the deterministic output from `engines/eligibility.py`.)*

### `POST /api/eligibility/match`
- **Request:** `CitizenProfile` JSON.
- **Response:** List of `ProgramMatch` objects, each containing `program_id`, `match_status` (`ELIGIBLE | CONDITIONAL | CLOSED_WAITLIST | INELIGIBLE`), `passed_rules: list[str]`, `failed_rules: list[str]`, `missing_prerequisites: list[str]`, `official_urls: list[str]`, `fee_ngn: 0`, `last_verified: str`.

### `POST /api/scam/check`
- **Request (`multipart/form-data` or JSON):** `message_text: Optional[str]`, `language: "yo" | "pcm" | "en"`, `flyer_image: Optional[UploadFile]`.
- **Response:**
```json
{
  "verdict": "SCAM_HIGH_RISK",
  "risk_score": 95,
  "extracted_urls": ["[http://kwara-grant-pay.site](http://kwara-grant-pay.site)"],
  "triggered_rules": [
    { "code": "UNOFFICIAL_DOMAIN", "severity": "HIGH", "detail": "kwara-grant-pay.site is not an official .gov.ng or verified Kwara State portal." },
    { "code": "ILLEGAL_FEE_DEMAND", "severity": "HIGH", "detail": "Mentions '₦2,500 form fee'. Genuine KWASSIP and NG-CARES applications are 100% free." },
    { "code": "VIRAL_SHARE_TRAP", "severity": "HIGH", "detail": "Demands sharing to 15 WhatsApp groups — classic phishing signature." }
  ],
  "localized_warning": "Ẹ ṣọ́ra! Èyí jẹ́ jìbìtì. Ìjọba Kwara kì í gba owó fọ́ọ̀mù...",
  "safe_alternative_urls": ["[https://kwassip.kwarastate.gov.ng](https://kwassip.kwarastate.gov.ng)", "[https://kwaracaresformsme.com](https://kwaracaresformsme.com)"],
  "audio_url": "/api/tts/stream/..."
}
```

### `POST /api/documents/verify`
- **Request (`multipart/form-data`):** `program_id: str`, `language: "yo" | "pcm" | "en"`, `files: list[UploadFile]` (max 3 files, max 5MB each).
- **Processing:** Reads raw `await file.read()` into RAM → OpenCV blur/glare check → Gemini structured field extraction (`doc_type`, `holder_name`, `date_visible`, `id_present`, `confidence`) → Python `difflib` / token-set name-consistency check + missing-doc check → immediately drops image bytes.
- **Response:** `overall_status` (`READY | NEEDS_FIXES | UNREADABLE_RETAKE`), per-file quality scores, `name_consistency_issues: list[str]`, `missing_required_docs: list[str]`, `localized_guidance: str`.

### `POST /api/pack/generate`
- **Request:** `session_id: str`, `program_id: str`, `oral_story: str`, `language: str`.
- **Response:** `formal_english_summary: str`, `checklist: list[{item, status, action_step}]`, `official_urls: list[str]`, `whatsapp_share_text: str`.

## 6. Reliability & Venue Wi-Fi Contingency (`DEMO_SAFE_MODE`)
- **Zero-Crash Offline Mode:** When `DEMO_SAFE_MODE=true` is toggled via environment variable (or if an upstream API times out past 6 seconds), deterministic Python engines STILL execute live (eligibility, scam rules, OpenCV blur check), while Gemini/YarnGPT calls gracefully fall back to pre-recorded fixtures + local static MP3 files with an explicit UI indicator.
- **No Unbounded LLM Calls:** All Gemini calls enforce `timeout=10.0`, `temperature=0.0`, and strict Pydantic `response_schema`.