# Iranlowo: Multilingual Voice Civic Assistant & Scam Shield for Kwara

**Kwara AI Summit 2.0 AI Hackathon — Govern Track (18–19 December 2026, Ilorin Innovation Hub)**

| Live Production App | Live Health Check | GitHub Repository | AI Agent Worklog | Verified Eval Score |
| :--- | :--- | :--- | :--- | :--- |
| [iranlowo-kwara-civic-ai.vercel.app](https://iranlowo-kwara-civic-ai.vercel.app) | [`/api/health`](https://iranlowo-kwara-civic-ai.vercel.app/api/health) | [01faruq/iranlowo-kwara-civic-ai](https://github.com/01faruq/iranlowo-kwara-civic-ai) | [`AGENT_WORKLOG.md`](./AGENT_WORKLOG.md) | `25/25` Golden Evals · `101/101` Pytest |

---

## The Problem & Solution

Kwara traders, artisans, and students miss genuine state programs (**KWASSIP**, **NG-CARES 2.0**, **Kwara Bursary**, **KWASRRA**) due to English-only portals, hidden document rules (such as physical-shop requirements or KWASRRA SSID prerequisites), closed deadlines, and viral WhatsApp grant scams asking for illegal "form fees" or BVN/NIN details.

**Iranlowo** (*meaning "Help" in Yorùbá*) is a voice-first civic AI assistant in **Yorùbá, Nigerian Pidgin, and English**. It interviews citizens one respectful question at a time, matches verified Kwara schemes through **deterministic Python rules**, flags fake links before citizens lose money, pre-checks uploaded document photos **strictly in RAM**, and turns spoken local business details into a grounded formal English readiness pack — linking only to official **₦0 FREE** portals.

### 4 Core Screens

| Screen | What It Does |
| :--- | :--- |
| **Find Help** | Voice-first guided intake in Yorùbá, Pidgin, or English with a custom raw-WebGL `<VoiceOrb />` driven by real audio FFT. Supports **Tap-to-Talk** and **Long-Tap (press-and-hold)**, asks one question at a time, resolves short replies against the last asked slot, and handles greetings, unclear audio, out-of-context inputs, and scam suspicion without premature grant dumps. |
| **Scam Shield** | Checks pasted WhatsApp forwards or flyer screenshots (OCR in RAM) against a deterministic `.gov.ng` / `kwasrra.ng` / `kwaracaresformsme.com` allowlist using `urllib.parse` hostname/userinfo parsing, fee/urgency/chain-share rules, and prompt-injection defense. Delivers color-safe verdicts and spoken warnings. |
| **Doc Check** | Verifies uploaded document photos strictly in memory via OpenCV brightness/glare/Laplacian blur checks and cross-document name consistency before a citizen wastes time on a portal rejection. Zero bytes written to disk. |
| **My Pack** | Converts spoken local trade details into a grounded formal English business summary (deterministically checked for zero invented revenue figures or staff counts), a missing-document checklist, and one-tap WhatsApp-ready copy. |

---

## Judge 60-Second Live Walkthrough

Try the live production app at **[https://iranlowo-kwara-civic-ai.vercel.app](https://iranlowo-kwara-civic-ai.vercel.app)** (no sign-up or real personal data needed):

1. Click the top-right **Shield** button (`Judge & Demo tools`).
2. Under **Stage Demo**, select **Mama Bilikis (Iya Oloja)** and click **Start Full Journey (1/8)**.
   - Watch the auto-playing 8-beat **Yorùbá** walkthrough with real YarnGPT audio and English subtitles across all 4 screens: `Find Help` (requesting → guiding → recommendation) → `Scam Shield` (fake ₦2,500 WhatsApp alert) → `Doc Check` (blurry → clear stall photo in RAM) → `My Pack` (grounded English readiness pack).
3. Explore the other synthetic personas in the same drawer:
   - **Ibrahim (4 beats):** Closed 2026 Kwara Bursary (Nov 16, 2026) + fake bursary scam + synthetic doc name mismatch + waitlist readiness pack.
   - **Sola (3 beats):** Nigerian Pidgin tailor guided intake and coaching flow.
   - **Rule Traps (2 beats):** Online-only NG-CARES exclusion & out-of-scope abstention.
4. Switch to the **Safety proofs** tab inside the drawer to inspect the live `25/25` Golden Eval scorecard served directly from `/api/health`.
5. Or close the drawer and **tap or press-and-hold the center Voice Orb** on **Find Help** to run a live multi-turn voice conversation.

---

## Architecture: "LLM for Language, Python for Truth"

LLMs are never allowed to invent deadlines, decide eligibility, approve URLs, or issue scam verdicts.

| Layer | Modules | Responsibility |
| :--- | :--- | :--- |
| **Deterministic Truth & Safety Layer** | `backend/app/engines/` (`eligibility.py`, `scam_shield.py`, `image_quality.py`, `doc_verifier.py`, `pack_builder.py`) | Program eligibility matching, date-based deadline closure enforcement, `urllib.parse` hostname/userinfo spoof detection, OpenCV darkness/glare/blur gate, cross-document name consistency, and grounding verification against invented numbers/staff counts. |
| **Multilingual AI & Voice Layer** | `backend/app/services/` (`gemini_service.py`, `tts_service.py`, `session_store.py`, `eval_reporter.py`) | Google Gemini 2.5 Flash (`google-genai`) for Yorùbá/Pidgin/English extraction, multimodal OCR, and formal summary drafting; ephemeral SQLite session store; YarnGPT TTS with graceful failover. |
| **3-Tier Voice Resilience** | `frontend/src/hooks/useVoicePlayer.ts` + `backend/app/services/tts_service.py` | **Tier 1:** Pre-cached static YarnGPT MP3s served from Vercel CDN (`frontend/public/audio/`) → **Tier 2:** Live `/api/tts/speak` YarnGPT synthesis with LRU + atomic persistent disk cache (`source="disk_cache"`) → **Tier 3:** Browser `speechSynthesis` + live captions & synthetic orb envelope. |

### Backend REST API Surface

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health, loaded program count, `demo_safe_mode` flag, and audited `eval_last_pass_rate` (`25/25`). |
| `GET` | `/api/programs` | Full verified Kwara State program registry (`data/kwara_programs.json`). |
| `GET` | `/api/programs/{program_id}` | Single verified program record by ID. |
| `POST` | `/api/voice/intake` | Multi-turn voice/text intake with slot extraction, edge-case classification, and eligibility handoff. |
| `POST` | `/api/eligibility/match` | Pure deterministic eligibility matching against all 5 verified Kwara schemes. |
| `POST` | `/api/scam/check` | JSON or multipart (text + flyer screenshot in RAM) scam & fake-link shield. |
| `POST` | `/api/documents/verify` | In-memory OpenCV image quality gate + cross-document name consistency check. |
| `POST` | `/api/pack/generate` | Grounded English business summary, missing-document checklist, and WhatsApp share text. |
| `POST` | `/api/tts/speak` | 3-tier YarnGPT TTS synthesis with LRU/disk caching and Web Speech fallback signaling. |

---

## Verified Kwara State Programs Registry

Source of truth: [`data/kwara_programs.json`](./data/kwara_programs.json) (`last_registry_audit: 2026-12-13`, `fee_ngn: 0` across every program).

| Program ID | Program Name | Status | Official Portal(s) | Key Deterministic Rules |
| :--- | :--- | :--- | :--- | :--- |
| `kwassip_owo_isowo` | KWASSIP Petty Trader Money (Owo Isowo) & Vulnerable Support | `PERIODIC_CYCLES` | `kwassip.kwarastate.gov.ng`, `kwarastate.gov.ng` | Kwara resident; NIN + active bank account; **₦0 FREE**; KWASRRA recommended. |
| `kwassip_kwapreneur` | KWASSIP Kwapreneur & Artisan / Bakers Empowerment Grant | `PERIODIC_CYCLES` | `kwassip.kwarastate.gov.ng` | Youth, artisan, baker, MSME, or trader; requires short written business plan/summary; **₦0 FREE**. |
| `kwara_ng_cares_2` | Kwara NG-CARES MSME Operational Grant (NG-CARES 2.0) | `PREPARING_OPENING` | `www.kwaracaresformsme.com`, `kwarastate.gov.ng` | Physical shop required; 3+ yrs informal or 2+ yrs CAC; **excludes online-only & prior Phase 1 beneficiaries**; **₦0 FREE**. |
| `kwara_bursary_2026` | Kwara State Government Tertiary Bursary Award | `CLOSED` (`2026-11-16`) | `scholarship.kwarastate.gov.ng` | Kwara indigene in federal/state govt tertiary school; mandatory KWASRRA 11-digit SSID; 2026 cycle **closed Nov 16, 2026**; **₦0 FREE**. |
| `kwasrra_resident_id` | KWASRRA Kwara State Resident Registration (Prerequisite SSID) | `OPEN` | `www.kwasrra.ng`, `kwasrra.ng` | Open year-round at Harmony Hub (Fate Road, Ilorin) and all 16 LGA centers; NIN required; **₦0 FREE**. |

---

## Automated Evaluation & Safety Proofs

Audited output stored in [`data/eval_summary.json`](./data/eval_summary.json) (updated only when all 25 `@pytest.mark.golden_eval` tests execute):

| Bucket | Score | What Is Enforced |
| :--- | :---: | :--- |
| **Eligibility & Closed-Deadline Checks** | `8 / 8` | Physical-shop rule, online-only exclusion, `Oyun` vs `Oyo` boundary safety, `PREPARING_OPENING` status, and Nov 16, 2026 Bursary closure. |
| **Scam Shield & Prompt-Injection Defense** | `8 / 8` | Lookalike domains, userinfo (`@`) spoofing, illegal form fees, WhatsApp chain traps, benign NGO separation, and adversarial prompt injection (`SCAM-08`). |
| **Document Quality & Zero-Persistence** | `5 / 5` | Darkness/glare/blur detection, cross-document name mismatch catch, and zero bytes persisted on disk (`DOC-05`). |
| **Multilingual & Offline Fallback** | `4 / 4` | Grounded summary check (zero invented revenue/staff counts in `LANG-03`), Yorùbá/Pidgin handling, and offline `DEMO_SAFE_MODE` failover. |
| **Total Golden Eval Suite** | **`25 / 25`** | **Full Backend Pytest Suite: `101 / 101 PASSED`** |

### Privacy & Explicit Scope Boundaries
- **Zero real PII anywhere:** All personas (`Mama Bilikis`, `Ibrahim`, `Sola`, `Amina`), test records, and screenshots are 100% synthetic.
- **Zero disk-persisted citizen uploads:** Document images and user voice recordings are processed strictly in RAM bytes and released in `try ... finally` blocks.
- **Deliberate non-goals:** Iranlowo never auto-submits government portal forms, never scrapes unverified blogs, and never asks citizens for BVN, PIN, or OTP.

---

## Building with AI Agents (Transparent Disclosure)

- **Primary Coding Agent:** **Antigravity Pro** — directed via root [`AGENTS.md`](./AGENTS.md), 3 custom skills ([`.agents/skills/vertical-ticket-tdd`](./.agents/skills/vertical-ticket-tdd/SKILL.md), [`accessible-ui-screen`](./.agents/skills/accessible-ui-screen/SKILL.md), [`worklog-and-audit`](./.agents/skills/worklog-and-audit/SKILL.md)), and Context7 MCP.
- **Presentation Redesign Agent:** **Cline** — executed the D0–D5 "Harmony Glow" design system, raw-WebGL `<VoiceOrb />`, and visual unification pass.
- **Runtime AI APIs:** Google Gemini 2.5 Flash (`google-genai` SDK) and YarnGPT TTS API.
- **Pre-Cached YarnGPT Audio Status (Honest Note):** `22` real MPEG ADTS layer III MP3s are committed in `frontend/public/audio/` (all 13 Mama Bilikis Yorùbá clips + 2 legacy Yorùbá backups + 1 Yorùbá prompt clip + 4 Ibrahim English clips + 2 Sola Pidgin clips). Remaining clips hit YarnGPT `HTTP 402 Payment Required` (credits exhausted) and were intentionally left un-faked so the app falls back cleanly to browser `speechSynthesis` + live captions.
- **Human Verification & Bugs Caught:** Every ticket, command run, and real agent mistake caught by hand (including `google-genai` integer-ms timeout, `urllib.parse` URL spoofing, `LANG-03` fabricated staff count in a demo fixture, `ILLEGAL_FEE_DEMAND` negation false positive, `"yes"` inside `"yesterday"` substring match, React 19 `<StrictMode>` tab-switch audio cancellation, and Vercel read-only `/tmp` paths) is logged transparently in [`AGENT_WORKLOG.md`](./AGENT_WORKLOG.md).

---

## Local Quickstart & Verification

### 1. Backend & Automated Tests

```bash
cp .env.example .env   # Add GEMINI_API_KEY and YARNGPT_API_KEY (or set DEMO_SAFE_MODE=true for offline demo)
cd backend
uv sync
uv run pytest tests/test_eval_suite.py -v   # 25/25 Golden Evals
uv run pytest -v                            # 101/101 full backend test suite
uv run ruff check . && uv run pyright
uv run uvicorn app.main:app --reload --port 8000
```

### 2. Frontend PWA

```bash
cd frontend
npm install
npm run lint    # oxlint
npm run build   # tsc -b && vite build
npm run dev     # http://localhost:5173 (proxies /api to http://127.0.0.1:8000)
```

### 3. Production Deployment (Vercel Full-Stack)
Deployed from `main` as a single Vercel project (`vercel.json`):
- **Frontend:** Static Vite production build served via Vercel CDN (including `frontend/public/audio/*.mp3`).
- **Backend:** FastAPI ASGI entrypoint via [`api/index.py`](./api/index.py) + root [`requirements.txt`](./requirements.txt), with `VERCEL=1` routing ephemeral SQLite sessions and TTS cache to `/tmp`.
- Alternative container deployment configs are also included ([`Dockerfile.backend`](./Dockerfile.backend), [`render.yaml`](./render.yaml), [`frontend/vercel.json`](./frontend/vercel.json)).

---

## Repository Structure

```text
iranlowo-kwara-civic-ai/
├── api/index.py                    # Vercel serverless FastAPI ASGI entrypoint
├── backend/
│   ├── app/
│   │   ├── engines/                # Pure deterministic Python rules & OpenCV quality gate
│   │   ├── routers/                # FastAPI REST endpoints (/api/*)
│   │   ├── schemas/                # Strict Pydantic v2 contracts (extra="forbid")
│   │   └── services/               # Gemini 2.5 Flash, YarnGPT TTS, SQLite store, eval reporter
│   └── tests/                      # 101 pytest tests including 25 Golden Evals
├── frontend/
│   ├── public/audio/               # 22 verified pre-cached YarnGPT MP3 clips
│   └── src/                        # React 19 + TS + Tailwind v4 PWA & raw-WebGL <VoiceOrb />
├── data/
│   ├── kwara_programs.json         # Human-verified Kwara State program registry
│   ├── scam_rules.json             # Deterministic scam patterns & official allowlist
│   ├── eval_summary.json           # Audited 25/25 Golden Eval scorecard
│   └── demo_fixtures/              # 100% synthetic demo payloads
├── docs/                           # PRD, UX Spec, Architecture, Eval Spec, Pitch & Demo Script
├── scripts/generate_demo_audio.py  # Batch YarnGPT demo & prompt audio generator
├── .agents/skills/                 # 3 custom agent workflow skills
├── AGENTS.md                       # Non-negotiable engineering rules for AI agents
├── AGENT_WORKLOG.md                # Full build log & human-caught agent mistakes
└── LICENSE                         # MIT License
```

## License

Released under the [MIT License](./LICENSE) — Copyright (c) 2026 Umar Sulyman.

```

### 2. Frontend PWA

```bash
cd frontend
npm install
npm run lint    # oxlint
npm run build   # tsc -b && vite build
npm run dev     # http://localhost:5173 (proxies /api to http://127.0.0.1:8000)
```

### 3. Production Deployment (Vercel Full-Stack)
Deployed from `main` as a single Vercel project (`vercel.json`):
- **Frontend:** Static Vite production build served via Vercel CDN (including `frontend/public/audio/*.mp3`).
- **Backend:** FastAPI ASGI entrypoint via [`api/index.py`](./api/index.py) + root [`requirements.txt`](./requirements.txt), with `VERCEL=1` routing ephemeral SQLite sessions and TTS cache to `/tmp`.
- Alternative container deployment configs are also included ([`Dockerfile.backend`](./Dockerfile.backend), [`render.yaml`](./render.yaml), [`frontend/vercel.json`](./frontend/vercel.json)).

---

## Repository Structure

```text
iranlowo-kwara-civic-ai/
├── api/index.py                    # Vercel serverless FastAPI ASGI entrypoint
├── backend/
│   ├── app/
│   │   ├── engines/                # Pure deterministic Python rules & OpenCV quality gate
│   │   ├── routers/                # FastAPI REST endpoints (/api/*)
│   │   ├── schemas/                # Strict Pydantic v2 contracts (extra="forbid")
│   │   └── services/               # Gemini 2.5 Flash, YarnGPT TTS, SQLite store, eval reporter
│   └── tests/                      # 101 pytest tests including 25 Golden Evals
├── frontend/
│   ├── public/audio/               # 22 verified pre-cached YarnGPT MP3 clips
│   └── src/                        # React 19 + TS + Tailwind v4 PWA & raw-WebGL <VoiceOrb />
├── data/
│   ├── kwara_programs.json         # Human-verified Kwara State program registry
│   ├── scam_rules.json             # Deterministic scam patterns & official allowlist
│   ├── eval_summary.json           # Audited 25/25 Golden Eval scorecard
│   └── demo_fixtures/              # 100% synthetic demo payloads
├── docs/                           # PRD, UX Spec, Architecture, Eval Spec, Pitch & Demo Script
├── scripts/generate_demo_audio.py  # Batch YarnGPT demo & prompt audio generator
├── .agents/skills/                 # 3 custom agent workflow skills
├── AGENTS.md                       # Non-negotiable engineering rules for AI agents
├── AGENT_WORKLOG.md                # Full build log & human-caught agent mistakes
└── LICENSE                         # MIT License
```

## License

Released under the [MIT License](./LICENSE) — Copyright (c) 2026 Umar Sulyman.