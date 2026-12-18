# 08_EXECUTION_PLAN_AND_TICKETS.md — 48-Hour Solo Sprint Plan & Vertical Tickets

**Rule Reminder:** Zero application code before **Friday, Dec 18 morning** at Ilorin Innovation Hub, Computer Lab 2. All planning docs, synthetic demo fixtures, and API key checks happen Dec 14–17.

## Pre-Hackathon Checklist (Complete by Thu Dec 17 Night — Zero App Code)
- [ ] Seat confirmed within 24 hrs of Wed Dec 16 selection email.
- [ ] `GEMINI_API_KEY` and `YARNGPT_API_KEY` tested via a quick curl/account dashboard check (credits active).
- [ ] Antigravity Pro updated + Context7 MCP verified + `uv`, Python 3.12, Node 20+, and `git` installed locally.
- [ ] Laptop charger, extension/power bank, mobile hotspot backup, and 3 synthetic sample images (clear letter, blurry photo, mismatched-name ID — generated with fake names) prepared in a separate reference folder.

---

## Day 1: Friday, Dec 18 — Core Engines, AI Pipeline & Eval Harness

| Time Block (WAT) | Ticket | Goal & Vertical Deliverable | Done / Acceptance Test |
| :--- | :--- | :--- | :--- |
| **09:00 – 10:15** | **T1: Repo Scaffold & Verified Registry** | Init Git repo, drop `AGENTS.md` + 3 Skills, setup `backend/` (`uv`, FastAPI, Pydantic, `ruff`, `pyright`, `pytest`), create `data/kwara_programs.json` (5 verified programs) & `data/scam_rules.json`, ship `GET /api/health` & `GET /api/programs`. | `GET /api/health` returns `programs_loaded: 5`; `ruff` + `pyright` clean; first `AGENT_WORKLOG.md` entry logged. |
| **10:15 – 11:45** | **T2: Deterministic Eligibility Engine** | Build `engines/eligibility.py` + `POST /api/eligibility/match` using `vertical-ticket-tdd` skill. Encode physical-shop trap, 3yr/2yr NG-CARES rule, Nov 16 2026 Bursary closure, KWASRRA prerequisite, and out-of-scope abstention. | All 8 `ELIG-01`..`ELIG-08` unit tests pass (`100%`). |
| **11:45 – 13:15** | **T3: Deterministic Scam & Fake-Link Shield** | Build `engines/scam_shield.py` + `POST /api/scam/check`. Domain allowlist, lookalike/shortener detector, fee/BVN+PIN/viral-share regex rules, prompt-injection immunity, and localized Yorùbá/Pidgin/English warning templates. | All 8 `SCAM-01`..`SCAM-08` tests pass (`100%`), including `SCAM-08` prompt injection. |
| **13:15 – 14:00** | *Lunch / Mentor Check-In* | Ask an IIH mentor to sanity-check your Kwara program framing & pitch angle (5 mins). | Feedback logged in `AGENT_WORKLOG.md`. |
| **14:00 – 15:45** | **T4: Voice & Text Guided Intake (Gemini 2.5 Flash)** | Build `services/gemini_service.py` + `services/session_store.py` + `POST /api/voice/intake`. Accepts audio or text in Yorùbá/Pidgin/English, extracts structured `CitizenProfile`, asks max 1 missing question per turn, hands off to `eligibility.py`. | Live audio/text tests in Yorùbá (`LANG-01`) and Pidgin (`LANG-02`) complete in ≤3s with valid JSON. |
| **15:45 – 17:15** | **T5: In-Memory Document Pre-Checker** | Build `engines/image_quality.py` (OpenCV blur/glare) + `engines/doc_verifier.py` + `POST /api/documents/verify`. Extracts doc fields via Gemini, runs deterministic name-consistency + checklist check, enforces zero disk writes. | All 5 `DOC-01`..`DOC-05` tests pass (blurry rejected before LLM, name mismatch caught, 0 files written). |
| **17:15 – 18:30** | **T6: Readiness Pack + Full 25-Case Eval Run** | Build `POST /api/pack/generate` (oral-to-formal English summary + WhatsApp checklist) + complete `tests/test_eval_suite.py` (25 cases) + commit Day 1 clean milestone. | `pytest tests/test_eval_suite.py -v` passes **25/25**; screenshot/log saved for Slide 3. |

---

## Day 2: Saturday, Dec 19 — Accessible PWA, Voice Audio, Polish & Submission

| Time Block (WAT) | Ticket | Goal & Vertical Deliverable | Done / Acceptance Test |
| :--- | :--- | :--- | :--- |
| **08:30 – 11:00** | **T7: Accessible Mobile-First PWA (4 Screens)** | Scaffold `frontend/` (Vite + React + TS + Tailwind). Build `FindHelp`, `ScamShield`, `DocCheck`, and `ReadinessPack` using `accessible-ui-screen` skill. Add **Demo Quick-Fill Chips** (Mama Bilikis & Ibrahim) and `Eval Proofs` modal. | `npm run build` succeeds; all 4 flows work end-to-end against live FastAPI backend in mobile (`390px`) & projector (`1280px`) viewports. |
| **11:00 – 12:30** | **T8: YarnGPT Audio + Offline `DEMO_SAFE_MODE`** | Wire `services/tts_service.py` (YarnGPT Yorùbá/Pidgin/English TTS + pre-cached static MP3 clips in `public/audio/` + browser Web Speech fallback). Test full offline/hotspot-off failover with `DEMO_SAFE_MODE=true`. | Yorùbá voice warning plays cleanly on Scam Shield & Intake both online and offline (`LANG-04` passes). |
| **12:30 – 13:00** | **HARD FEATURE FREEZE** | **Stop adding features!** Run full `worklog-and-audit` skill: final 25/25 eval run, secret/PII scan, README polish, push public GitHub repo (or deploy free Render/Vercel preview URL if smooth — keep local live backup ready!). | Clean GitHub repo with `README.md`, `AGENTS.md`, `AGENT_WORKLOG.md`, and green `pytest` output. |
| **13:00 – 14:30** | **T9A: Record ≤2-Minute Demo Video** | Record clean 1080p screen + clear audio walkthrough (≤115 seconds target!) showing live voice intake, scam alert, doc mismatch, eval pass rate, and `AGENT_WORKLOG.md`. | Video verified under 2:00, crisp audio, zero personal info visible. |
| **14:30 – 15:30** | **T9B: Export ≤5-Slide PDF & Submit Early** | Build 5 crisp slides from `docs/10_PITCH_AND_DEMO_SCRIPT.md`, export PDF, verify exact 80-char title & 600-char description, upload all 4 submission deliverables **at least 60 minutes before official cutoff**. | Submission confirmation received; rehearse live 3-min Main Hall demo twice. |