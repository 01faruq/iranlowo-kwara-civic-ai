# AGENT_WORKLOG.md — How I Directed, Verified & Corrected My AI Agent

> **Hackathon Evidence File (Kwara AI Summit 2.0 — "Building with AI agents" 25% Rubric)**
> This log records every build ticket executed during 18–19 December 2026: which AI agent/tools were used, exact tasks delegated, automated verification performed, and concrete mistakes caught and fixed by the human engineer.

## Tools & Agents Disclosed
- **Primary Coding Agent:** Antigravity Pro (with repo `AGENTS.md`, 3 custom `.agents/skills/*/SKILL.md` workflows, Context7 MCP, and native browser verification).
- **Runtime AI Services:** Google Gemini 2.5 Flash (`google-genai` SDK — structured extraction & multimodal vision), YarnGPT API (Yorùbá, Nigerian Pidgin & English TTS).
- **Deterministic Guardrails:** Python 3.12 (`pytest`, `ruff`, `pyright`, OpenCV).

## Final Automated Eval Summary (Updated Before Submission)
- **Total Golden Test Cases:** `25 / 25 PASSED`
- **Deterministic Eligibility & Closed-Deadline Checks:** `8 / 8`
- **Scam Shield & Prompt-Injection Defense:** `8 / 8`
- **Document Quality & Zero-Persistence Checks:** `5 / 5`
- **Multilingual & Offline Fallback Checks:** `4 / 4`

---

## Ticket-by-Ticket Engineering Log

### Ticket T1 — Repo Scaffold & Verified Kwara Registry (`Fri Dec 18, 13:20`)
- **Agent / Skill Used:** Antigravity Pro (`vertical-ticket-tdd`) + Context7 MCP
- **What I Asked the Agent to Do:** Scaffold FastAPI + `uv` backend, Pydantic schemas, and load `data/kwara_programs.json`.
- **How I Checked & Tested It:** Ran `uv run pytest`, `uv run ruff check .`, `uv run pyright`, and manually verified every `.gov.ng` URL and deadline in `kwara_programs.json` against official Kwara announcements.
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - Enforced strict Pydantic v2 schemas (`ConfigDict(extra="forbid")`, `fee_ngn: Literal[0]`, HTTPS URL validation, and unique program ID validation) across all 5 Kwara programs so invalid fees or malformed portal URLs fail fast at startup.

### Ticket T2 — Deterministic Eligibility Rule Engine (`Fri Dec 18, 13:30`)
- **Agent / Skill Used:** Antigravity Pro (`vertical-ticket-tdd`)
- **What I Asked the Agent to Do:** Write failing tests for `ELIG-01`..`ELIG-08` first in `backend/tests/test_eligibility.py`, implement strict Pydantic schemas (`backend/app/schemas/eligibility.py`) and pure Python rule engine (`backend/app/engines/eligibility.py`), and wire `POST /api/eligibility/match` (`backend/app/routers/eligibility.py` + `backend/app/main.py`).
- **How I Checked & Tested It:** Verified TDD red phase (`ModuleNotFoundError` before implementation), then ran `uv run pytest -v` (21 passed: 12 eligibility + 9 T1 tests), `uv run ruff check .` (`All checks passed!`), and `uv run pyright` (`0 errors, 0 warnings, 0 informations`).
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - Enforced word-boundary regex (`\b...\b`) for non-Kwara location markers so `"oyo"` never false-matches Kwara's `"Oyun"` LGA, and ensured all rules evaluate independently rather than short-circuiting so `ELIG-02` always surfaces the online-only exclusion explicitly alongside any other rule note.
  - Added date-based closure enforcement (`today > application_deadline`) independent of `program.status` and preserved `PREPARING_OPENING` alongside `CONDITIONAL`/`ELIGIBLE` on `kwara_ng_cares_2` so citizens are never misled into thinking the state portal is already accepting submissions.

### Ticket T3 — Scam & Fake-Link Shield (`Fri Dec 18, 13:45`)
- **Agent / Skill Used:** Antigravity Pro (`vertical-ticket-tdd`)
- **What I Asked the Agent to Do:** Write failing tests for `SCAM-01`..`SCAM-08`, hostname/userinfo spoofing, closed-program claim contradictions, localized warnings (`en`/`yo`/`pcm`), and `POST /api/scam/check` JSON + multipart + flyer OCR stub in `backend/tests/test_scam_shield.py`; then implement strict Pydantic schemas (`backend/app/schemas/scam.py`), pure deterministic Python engine (`backend/app/engines/scam_shield.py`), and router (`backend/app/routers/scam.py` + `backend/app/main.py` + `backend/app/config.py`).
- **How I Checked & Tested It:** Verified TDD red phase (`ModuleNotFoundError: No module named 'app.engines.scam_shield'`), added `python-multipart==0.0.34` offline for FastAPI multipart form parsing, and ran `uv run pytest -v` (33 passed: 12 scam shield + 12 eligibility + 9 T1 tests), `uv run ruff check .` (`All checks passed!`), and `uv run pyright` (`0 errors, 0 warnings, 0 informations`).
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - Enforced `urllib.parse.urlparse` hostname and `username` inspection (`_is_official_host` / `_is_lookalike_or_spoof`) rather than full-URL substring matching so spoofs like `kwarastate.gov.ng.evil.com`, `kwarastate.gov.ng@evil.com`, `evil.com/?next=https://kwarastate.gov.ng`, and `fake-gov.ng` are deterministically flagged `SCAM_HIGH_RISK` while legitimate `.gov.ng` subdomains and `kwasrra.ng` pass cleanly.
  - Separated non-impersonating third-party URLs (e.g., `https://example-ngo.org` in `SCAM-07`) from government-impersonation / high-risk-TLD URLs so benign community notices return `UNVERIFIED_PROCEED_WITH_CAUTION` with 0 false-positive scam flags.
  - Used `starlette.datastructures.UploadFile` for `request.form()` type checks and processed optional `flyer_image` uploads strictly in RAM bytes via the `extract_text_from_flyer_image` hook with zero disk persistence.

### Ticket T4 — Voice & Text Guided Intake (Gemini 2.5 Flash) (`Fri Dec 18, 13:50`)
- **Agent / Skill Used:** Antigravity Pro (`vertical-ticket-tdd`)
- **What I Asked the Agent to Do:** Add `google-genai` (`3.6.1`, never deprecated `google-generativeai`), write failing TDD tests in `backend/tests/test_intake.py` first, and implement `backend/app/schemas/intake.py`, `backend/app/services/session_store.py`, `backend/app/services/gemini_service.py`, `backend/app/routers/intake.py`, and `POST /api/voice/intake` handoff to `engines/eligibility.py` with `DEMO_SAFE_MODE=true` and timeout fallbacks.
- **How I Checked & Tested It:** Verified TDD red phase (`ImportError: cannot import name 'intake' from 'app.routers'`), ran `uv sync --offline`, then ran `uv run pytest -v` (43 passed: 10 intake + 12 scam shield + 12 eligibility + 9 T1 tests), `uv run ruff check .` (`All checks passed!`), and `uv run pyright` (`0 errors, 0 warnings, 0 informations`).
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - Inspected `google-genai` `3.6.1` `HttpOptions` directly before coding and passed `timeout=int(self.timeout_seconds * 1000)` (`10000` ms) rather than `10.0` seconds, since the SDK expects integer milliseconds.
  - Filtered `full_name_synthetic` and `as_of_date` out via `sanitize_profile_dict` before SQLite persistence and `CitizenProfile` validation (`extra="forbid"`), preventing `demo_payloads.json` synthetic metadata from crashing schema validation or leaking PII into `sessions.profile_json`.
  - Fixed a pytest teardown bug in `test_intake.py` where `monkeypatch.setattr` replaced `get_session_store` with a plain lambda before `cache_clear()` ran, guarding cache clearing with `monkeypatch.undo()` and `callable(cache_clear)`.

### Ticket T5 — In-Memory Document Pre-Checker (`Fri Dec 18, 13:55`)
- **Agent / Skill Used:** Antigravity Pro (`vertical-ticket-tdd`)
- **What I Asked the Agent to Do:** Add `opencv-python-headless` (`5.1.0.95`) and `numpy` (`2.5.5`) to `backend/pyproject.toml`, write failing TDD tests first in `backend/tests/test_doc_verifier.py` (`DOC-01`..`DOC-05` using synthetic in-memory PNG bytes), and implement `backend/app/schemas/documents.py`, `backend/app/engines/image_quality.py`, `backend/app/engines/doc_verifier.py`, Gemini multimodal extraction in `backend/app/services/gemini_service.py` (with `DEMO_SAFE_MODE` fallback), and `POST /api/documents/verify` (`backend/app/routers/documents.py` + `backend/app/main.py`).
- **How I Checked & Tested It:** Verified TDD red phase (`ModuleNotFoundError: No module named 'app.engines.doc_verifier'`), then ran `uv run pytest -v`, `uv run ruff check .`, and `uv run pyright` after final edits (including fixing 6 E501 line-length lint errors).
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - Caught a mid-implementation duplicate insertion in `backend/app/services/gemini_service.py` where `edit_file` matched both `return self._build_demo_fallback(...)` sites inside `extract_intake` and accidentally injected document helpers inside `extract_intake`; removed the duplicate block immediately and verified via full test run.
  - Ordered brightness checks (`TOO_DARK < 35.0` and `OVEREXPOSED_GLARE > 250.0`) ahead of Laplacian variance blur (`< 60.0`) in `image_quality.py` so dark underexposed frames are never misclassified as blurry, and kept `MAX_MEAN_BRIGHTNESS = 250.0` so clean white-paper scans do not false-trigger glare.
  - Enforced `try ... finally` upload cleanup (`raw_bytes = None` and `await upload.close()`) in `backend/app/routers/documents.py` so zero uploaded bytes or temp files persist on disk (`DOC-05`), and preserved `READY` status when a subset of sharp, name-consistent documents passes while listing remaining unchecked `required_documents` (`DOC-01`).

### Ticket T6 — Readiness Pack + Full 25-Case Golden Eval Suite (`Fri Dec 18, 14:20`)
- **Agent / Skill Used:** Antigravity Pro (`vertical-ticket-tdd`)
- **What I Asked the Agent to Do:** Write failing TDD tests first in `backend/tests/test_pack.py` and `backend/tests/test_eval_suite.py` (all 25 Golden Eval cases: `ELIG-01..08`, `SCAM-01..08`, `DOC-01..05`, `LANG-01..04`) plus `backend/tests/conftest.py`; implement `POST /api/pack/generate` (`backend/app/schemas/pack.py`, `backend/app/engines/pack_builder.py`, `backend/app/routers/pack.py`, and `generate_formal_summary` in `backend/app/services/gemini_service.py`) with `DEMO_SAFE_MODE` fallback and deterministic grounding checks; wire `backend/app/services/eval_reporter.py` + `GET /api/health` (`eval_last_pass_rate`).
- **How I Checked & Tested It:** Confirmed TDD red phase (`ModuleNotFoundError: No module named 'app.engines.pack_builder'`), then ran `uv run pytest tests/test_eval_suite.py -v` (**25 passed in 3.92s**, writing `data/eval_summary.json`), `uv run pytest -v` (**86 passed**), `uv run ruff check .` (`All checks passed!`), `uv run pyright` (`0 errors, 0 warnings, 0 informations`), verified `GET /api/health` returns `eval_last_pass_rate: "25/25"`, and scanned `backend/` and `data/` for stray uploaded images or secrets (0 found).
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - Caught a subtle grounding trap before coding: `data/demo_fixtures/demo_payloads.json`'s `readiness_pack_fallback` for Mama Bilikis included `"with 2 staff members"`, which is never stated in her Yorùbá `turn_1_input.text` and would violate `LANG-03` ("0 invented revenue figures or staff counts"). Built `build_grounded_fallback_summary` and `verify_summary_grounding` in pure Python (`backend/app/engines/pack_builder.py`) so both live Gemini output and `DEMO_SAFE_MODE` fallbacks are deterministically checked against numbers, revenue terms, and staff mentions stated in `oral_story` (including Yorùbá number words like `márùn-ún` → `5`).
  - Guarded `backend/tests/conftest.py`'s `pytest_sessionfinish` hook so `data/eval_summary.json` is only updated when all 25 `@pytest.mark.golden_eval` cases execute, preventing partial `-k` runs from overwriting the audited `25/25` scorecard.
  - Fixed 3 initial `ruff` lint warnings (two 101-char lines in `gemini_service.py` and an unused `google.genai.types` import in `test_pack.py`) before final green verification.

### Ticket T7 — Accessible Mobile-First PWA (4 Screens) (`Fri Dec 18, 16:35`)
- **Agent / Skill Used:** Antigravity Pro (`accessible-ui-screen`)
- **What I Asked the Agent to Do:** Verify `.agents/skills/accessible-ui-screen/SKILL.md`, scaffold `frontend/` with Vite + React 19 + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`, `@import "tailwindcss";`, Vite `/api` proxy to `127.0.0.1:8000`), author 1:1 TypeScript interfaces matching `backend/app/schemas/*`, and build all 4 WCAG AAA daylight screens (`FindHelp`, `ScamShield`, `DocCheck`, `ReadinessPack`) plus persistent navigation and the live `Eval Proofs` modal.
- **How I Checked & Tested It:** Ran `cd frontend && npm run build` (`tsc -b && vite build` clean in 519ms), `cd frontend && npm run lint` (`oxlint`: 0 errors, 0 warnings), `cd backend && uv run pytest -v` (86 passed), `uv run ruff check .`, `uv run pyright`, and verified live Vite `/api` proxy requests to FastAPI (`GET /api/health` returning `25/25`, `POST /api/scam/check` returning deterministic `SCAM_HIGH_RISK`). Note: Automated Chrome DevTools browser verification was blocked because the `chrome_devtools` MCP server was not connected in the browser agent session; both dev servers (`127.0.0.1:8000` and `127.0.0.1:5173`) are running for immediate manual/connected browser inspection at `390x844` and `1280x720`.
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - Located the active Node v22.23.1 binary under `/home/abu-hafs/snap/code/285/.local/share/fnm/node-versions/v22.23.1/installation/bin` after the older `~/.local/bin/node` symlink pointed to a removed Snap revision (`273`).
  - Built in-memory HTML `<canvas>` synthetic document generator (`frontend/src/utils/syntheticDocs.ts`) for the **"Load Synthetic Mismatch Demo"** button so it submits real crisp PNGs (`synthetic_admission_letter.png` and `synthetic_student_id.png`) through the live backend OpenCV quality gate and deterministic name-consistency checker without mocking or touching disk.
  - Refactored `useEffect` async fetches in `src/App.tsx` and `src/pages/ReadinessPack.tsx` to eliminate 2 `oxlint` `react(set-state-in-effect)` warnings.

### Ticket T8 — YarnGPT 3-Tier TTS Audio + Offline `DEMO_SAFE_MODE` (`Fri Dec 18, 17:30`)
- **Agent / Skill Used:** Antigravity Pro (`vertical-ticket-tdd`)
- **What I Asked the Agent to Do:** Implement 3-tier resilient TTS in `backend/app/services/tts_service.py` (Tier 1: live YarnGPT `POST https://api.yarngpt.ai/api/v1/streaming/conversation` with `Authorization: Bearer`, fresh `Idempotency-Key`, `timeout=12.0`, optional `"voice"` when `YARNGPT_VOICE_ID` is set, and in-memory `(language, sha256(text))` MP3 cache; Tier 2: static MP3 fallback from `frontend/public/audio/`; Tier 3: `{"fallback": "web_speech"}` JSON), expose `POST /api/tts/speak`, add `backend/scripts/precache_demo_audio.py`, write unit tests in `backend/tests/test_tts.py`, and wire a frontend `useVoicePlayer` hook to `FindHelp` and `ScamShield`.
- **How I Checked & Tested It:** Confirmed TDD red phase (`ImportError` before implementation), then ran `backend/.venv/bin/pytest -v` (**92 passed**, including 6 new TTS tests), `ruff check .` (`All checks passed!`), `pyright` (`0 errors, 0 warnings, 0 informations`), `cd frontend && npm run lint` (`0 errors, 0 warnings`), `cd frontend && npm run build` (`501ms`), and executed `backend/scripts/precache_demo_audio.py` live against YarnGPT to generate real Yorùbá MP3 backups in `frontend/public/audio/`.
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - Live YarnGPT API testing during precaching revealed two undocumented runtime details: (1) `/api/v1/streaming/conversation` returns `422 INVALID_INPUT` (`body.voice: Field required`) when `"voice"` is omitted, and (2) voice IDs are lowercase (`"adaora"`, `"umar"`, `"osagie"`, `"mary"`) rather than `"Idera"` (`404 VOICE_NOT_FOUND`). Kept `tts_service.py` strictly honoring `YARNGPT_VOICE_ID` when set (with graceful fallback to static MP3 / Web Speech when unset) and defaulted `precache_demo_audio.py` to `"adaora"` so the offline Yorùbá backup MP3s (`mama_q_kwasrra_yo.mp3` and `scam_alert_yo.mp3`) generated cleanly.

*(Duplicate this 4-line block for **T9** as you complete final submission deliverables on Dec 19.)*

### Ticket D0 + D1 + D3 — "Harmony Glow" Design System, Voice Orb & Find Help redesign (`Sat Dec 19`)
- **Agent / Skill Used:** Cline (presentation-only; no backend, API contract, or `api/client.ts` changes).
- **What I Asked the Agent to Do:** Research modern voice-first AI UI, then ship (D0) spec v2 in `docs/04_UX_DESIGN_SPEC.md` §5, (D1) Tailwind v4 token layer (Daylight `#FBF7F0` / Night / Voice Stage `#0B1328`), motion tokens, `<LazyMotion>` + `m.*` (`motion` 15), Adire linework, Button/Chip/Card primitives, and (D3) a raw-WebGL `<VoiceOrb />` (no Three.js) with 6 states, real `AnalyserNode` FFT (mic while listening, playback while speaking, multi-harmonic envelope fallback), Voice Stage, composer, Stage Demo sheet (monogram pills, no faces), animated rule trace, floating pill tab bar framed at `max-w-[480px]`.
- **Files changed:** `frontend/index.html`, `src/index.css`, `src/main.tsx`, `src/design/*` (motion, MotionProvider, AdirePattern, greetings, ui, useTheme, usePrefersReducedMotion), `src/audio/*`, `src/components/orb/*`, `src/components/{AppShell,ShellHeader,TabBar,HeroOrb,Composer,VoiceStage,StageDemoSheet,FollowUpCard,ResultsSection,ProgramCard,RuleTrace}.tsx`, `src/hooks/{useMicRecorder,useIntake,useVoicePlayer}.ts`, `src/pages/FindHelp.tsx`, `docs/04_UX_DESIGN_SPEC.md`. New deps: `motion`, `@fontsource-variable/plus-jakarta-sans`, `@fontsource-variable/literata`.
- **How I Checked & Tested It:** `npm run build` (tsc + vite, EXIT 0; main JS 344 kB / 108 kB gzip, `domMax` split into a lazy 126 kB chunk), `npm run lint` (0 warnings, 0 errors). Headless Chrome (SwiftShader WebGL) screenshots at 480px and 1280px, plus a temporary 6-state orb grid (since deleted). Font audit: fontTools cmap coverage + rendered `Ẹ káàbọ̀ sí Ìrànlọ́wọ́ • Ọ̀ṣán • ₦0` in 8 candidate fonts. NOT run: backend suite (untouched), real-device mic/TTS, Night mode on every screen, `prefers-reduced-motion` path.
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - Fraunces and Bricolage (the two requested candidates) failed the Yorùbá test: tone marks detach on `ọ̀`/`ọ́` and Bricolage has no `ṣ`/`Ṣ`. Chose Literata (full coverage, correct mark stacking) for display and kept Plus Jakarta Sans for UI.
  - First orb render logged `shader compile failed: null`. Root cause was my own `WEBGL_lose_context.loseContext()` in `dispose()` killing the canvas under React StrictMode's double-mount, not GLSL. Removed it; shaders compile cleanly.
  - Ring bars were too tall and the thinking sweep spiked off-ring; tightened gain/sweep constants after viewing the state grid.
  - First draft of the Yorùbá afternoon greeting was wrong (`Ẹ káròsán`); corrected to `Ẹ káàsán`. **All Yorùbá greeting strings still need native-speaker review.**
  - Scam Shield / Doc Check / My Pack are still v1 styled (rendered on a Daylight "paper" so Night mode stays legible) — scheduled as D4/D5.
  - Known limits: browser `speechSynthesis` exposes no audio data, so that path uses the synthetic speech envelope; the orb is only verified on SwiftShader (software GL), so profile on a budget Android phone before the demo.


### Ticket D2 + D4 + D5 — Unified Cohesion Pass, Judge Drawer, Scam Shield, Doc Check & My Pack (`Sat Dec 19`)
- **Agent / Skill Used:** Cline (presentation-only; zero backend, schema, or `api/client.ts` changes).
- **What I Asked the Agent to Do:**
  - **D2 (Header, Brand & Judge Drawer):** Remove the `25/25` pill from the top navbar and combine Safety/Eval Proofs (`EvalProofsPanel`) + Stage Demo personas into one subtle top-right `ShieldCheck` button (`JudgeDrawer`, fully themed in Daylight & Night). Replace the `ì` serif box with an inline SVG `BrandMark` (Adire-to-Emerald squircle, 3 concentric harmony arcs around Harmony Gold dot) + bold `Plus Jakarta Sans` wordmark + localized subtitle (`Kwara Aid Guide · Always Free` / `Kwara Help Guide · 100% Free` / `Olùrànlọ́wọ́ Kwara · Ọ̀fẹ́`). Replace the zigzag divider with a 3px `AdireHairline` inside the sticky frosted header (`z-30`).
  - **Typography & Light/Night Cohesion:** Drop `@fontsource-variable/literata` and standardize on `Plus Jakarta Sans Variable` (`700`, `-0.03em` heading tracking). Replace desktop diamond wallpaper with `.desktop-mesh` warm atmospheric gradient (`#FBF7F0` → `#EFE7DA`, dark indigo mesh in Night). Remove the hard dark disc behind the hero orb in Light Mode (`HeroOrb`) in favor of a soft tinted atmospheric halo.
  - **`<VoiceOrb />` & Find Help Polish:** Replace the center specular marble dot with a curved Fresnel crescent glass-edge highlight (`shaderSphere.ts`), remove any hard outer ring edge, and boost soft ambient glow + lower dot-matrix arc bloom (`orbShader.ts`). Replace the duplicate mic button in `Composer` with a `Camera` shortcut (navigates to Doc Check) and highlighted `Send` button. Fix Yorùbá greeting spelling (`Ẹ káàrọ̀`, `Ẹ káàsán`, `Ẹ káalẹ́`, `Ìrànlọ́wọ́` inside Yorùbá sentences) and localize `Tap to Speak` + page headings (`src/i18n/copy.ts`).
  - **D4 + D5 (All 4 Tabs Unified):** Remove the temporary Daylight paper wrapper in `AppShell`, migrate `ScamShield` (`ScamBanner` wired to `verdict_scam` / `verdict_verified` orb + haptic nudge + safety-contract colors intact), `DocCheck` (`DocUploadZone` + `DocResult` + `DocFileCard`), and `ReadinessPack` (`PackOutput` + `PackChecklist` + `usePackGenerator` + white `@media print` token override).
- **How I Checked & Tested It:**
  - `cd frontend && npm run build` (`tsc -b && vite build` clean in 931ms, EXIT 0) and `npm run lint` (`oxlint`: 0 warnings, 0 errors across 56 files).
  - Captured and visually inspected headless Chrome (SwiftShader WebGL) screenshots in `/tmp/qa/` (22 PNGs covering all 4 tabs, Daylight + Night via `?theme=night`, `360x740` mobile and `1280x800` desktop, live `SCAM_HIGH_RISK` verdict banner, and `JudgeDrawer`).
  - Ran `cd backend && uv run pytest -v`, `uv run ruff check .`, and `uv run pyright` after final edits.
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - Removed the `onPickPersona` ref assignment during render (`react(refs)` warning caught by `oxlint`) and moved persona execution cleanly into a nonce-guarded `useEffect` in `FindHelp.tsx`.
  - Noted that on very short mobile viewports (`360x740`), the `Composer` sits flush above the floating tab bar on initial load until scrolled (`pb-28` + safe-area spacer keeps all lower content reachable when scrolling).
  - All new Yorùbá / Pidgin UI copy in `src/i18n/copy.ts` and `src/design/greetings.ts` still requires native-speaker verification before final submission.

### Ticket D2 (Precision Gap-Closure Pass) — Brand Mark, Hairline, Night Glass, Orb Bloom & Nav Localization (`Sat Dec 19`)
- **Agent / Skill Used:** Antigravity (`accessible-ui-screen`; presentation-only; zero backend, hook, `api/client.ts`, safety-color, or D4/D5 page edits).
- **Files changed:** `frontend/src/design/BrandMark.tsx`, `frontend/src/components/ShellHeader.tsx`, `frontend/src/design/AdireHairline.tsx`, `frontend/src/components/JudgeDrawer.tsx`, `frontend/src/components/EvalProofsPanel.tsx`, `frontend/src/index.css`, `frontend/src/components/AppShell.tsx`, `frontend/src/components/HeroOrb.tsx`, `frontend/src/components/orb/orbShader.ts`, `frontend/src/components/orb/orbFallback2d.ts`, `frontend/src/components/Composer.tsx`, `frontend/src/i18n/copy.ts`, `frontend/src/components/TabBar.tsx`.
- **What Changed & Edge Cases Caught:**
  - Refined `BrandMark` to a `32×32` (`rx="10"`) squircle (`#0F1A3D` → `#047857`) with 3 concentric white/emerald harmony wave arcs rising toward a Harmony Gold (`#DF9F28`) dot, set header `"Iranlowo"` to `font-bold` (`700`, `-0.03em`), and tightened `AdireHairline` to `2px`.
  - Gave `JudgeDrawer` frosted deep-indigo glass (`bg-canvas/95 backdrop-blur-xl`) and `EvalProofsPanel` bucket cards `bg-surface/85` separation in Night Mode.
  - Updated desktop Light Mode `.desktop-mesh` to `#FBF7F0` → `#EFE6D8`, added themed `--shadow-stage` container elevation, and replaced the inline indigo-heavy halo behind `HeroOrb` with a warm emerald + gold `.orb-halo` in Light Mode (indigo-rich in Night Mode) plus localized `aria-label`.
  - Caught an inverted `lowArc` coordinate in `orbShader.ts`: because WebGL `gl_FragCoord.y` increases upward, `s = 1.0 - abs(phiC) / PI` is `0` at the **bottom** and `1` at the top, so `smoothstep(0.25, 1.0, s)` was blooming the *top* arc instead of the lower arc; fixed to `smoothstep(0.75, 0.0, s)` and boosted ambient glow + lower-arc additive bloom.
  - Replaced the fuzzy round white specular dot in `orbFallback2d.ts` with a curved top-left Fresnel rim arc (and bottom-right gold counter-glint) plus lower-arc dot boost.
  - Bumped the `Composer` Camera shortcut button from `48px` to `56px` (`h-14 w-14`) and localized bottom `TabBar` labels across `yo` / `pcm` / `en`.
- **How I Checked & Tested It:** Ran `npm run lint` (`oxlint`) and `npm run build` (`tsc -b && vite build`) via working Nodeenv toolchain, plus `git diff --stat` confirming zero edits outside D2 scope.

### Ticket D4 — Scam Shield Redesign (`Sat Dec 19`)
- **Agent / Skill Used:** Antigravity (`accessible-ui-screen`; presentation & frontend demo fixture only; zero backend, schema, `api/client.ts`, or `data/scam_rules.json` edits).
- **Files changed:** `frontend/src/index.css`, `frontend/src/i18n/copy.ts`, `frontend/src/i18n/strings.ts`, `frontend/src/components/ScamHero.tsx` (new), `frontend/src/components/ScamBanner.tsx`, `frontend/src/components/ScamVerdict.tsx`, `frontend/src/pages/ScamShield.tsx`.
- **What Changed:**
  - Added `.orb-halo-scam` and `.orb-halo-verified` radial halo tokens (Daylight + Night) in `index.css` matching the `#FBF7F0` / `#0B1328` D1/D2 glass theme with zero white panel wrapper in Night Mode.
  - Built `ScamHero` with localized title + concise 1-line explainer, live status pill, and a single persistent `116px` `<VoiceOrb />` (never remounted across verdicts so WebGL eases smoothly `idle` → `thinking` → `verdict_scam` / `verdict_verified`), guarded single firm shake, and animated SVG checkmark seal overlay for `VERIFIED_OFFICIAL`.
  - Redesigned `ScamShield` with a unified frosted glass input card (`bg-surface/75 backdrop-blur-xl`), translucent `rows={3}` textarea with crisp focus glow, inline `56px` **Upload Flyer Screenshot** pill, full-width `56px` **Verify Safety Now** CTA, and sleek single-row compact **Quick Test** chips (`Fake NG-CARES`, `Official KWASSIP`) directly underneath.
  - Redesigned `ScamBanner` (removed duplicate boxed orb, preserved WCAG AAA safety-contract colors and `role="alert" aria-live="assertive"`, added animated checkmark seal badge and verified Kwara domain chips) and `ScamVerdict` (glass deterministic fraud rules card with `0.1s` staggered `tickIn` rows, localized rule titles + monospace code chips + severity badges, and calm emerald **Safe Official Alternative** glass card with `₦0 FREE · Official Portal Only` badge).
  - Expanded `SHELL_COPY[lang].scam` with full Yorùbá, Pidgin, and English copy (still pending native-speaker review before final pitch). Triggered guarded `navigator.vibrate([80, 40, 80])` and hero shake directly inside the `runCheck` async handler (respecting `prefers-reduced-motion` and avoiding `setState` inside `useEffect`).
- **How I Checked & Tested It:**
  - Frontend: `npm run lint` (`oxlint`: 0 warnings, 0 errors across 57 files) and `npm run build` (`tsc -b && vite build` clean in 910ms, EXIT 0) via Nodeenv toolchain (`/home/abu-hafs/.cache/pyright-python/nodeenv/bin`).
  - Backend (unchanged, verified regression-free): `.venv/bin/pytest -v` (92 passed in 17.68s), `.venv/bin/ruff check .` (`All checks passed!`), `.venv/bin/pyright` (`0 errors, 0 warnings, 0 informations`).
  - Visual QA: Ran headless Chrome (SwiftShader WebGL) against production `frontend/dist` proxying `/api` to live FastAPI (`127.0.0.1:8000`) across Daylight & Night modes, `360×740` mobile & `1280×800` desktop, idle, `SCAM_HIGH_RISK`, `VERIFIED_OFFICIAL`, Yorùbá, and Pidgin. Confirmed `consoleErrors: []`, `hasOverflow: false` (`364/364`), `alertRole: true`, `rulesCount: 6`, `hasSafeBadge: true`, verified `VERIFIED_OFFICIAL` (`Risk 0/100`, `kwassip.kwarastate.gov.ng`, `www.kwaracaresformsme.com`), and clean single-row Quick Test chips (`sameRow: true`, `rightEdges: [163, 323]`, `bottoms: [661, 661]` above `navTop: 663`).
  - Note: Antigravity's `browser` subagent reported `chrome_devtools` MCP unavailable in this environment, so visual verification used direct headless Chrome CDP screenshots.
- **Edge Cases Caught & Fixed / Noted:**
  - **Critical demo-day catch (`ILLEGAL_FEE_DEMAND` false positive on negated sample text):** Live QA showed clicking **Official KWASSIP** returned `SCAM_HIGH_RISK` (`risk_score: 45`) because `SCAM_QUICK_SAMPLES.officialKwassip` ended with `"No form fee is charged."`, which matched the literal `(form fee|...)` regex in `data/scam_rules.json`. Updated the frontend sample copy in `frontend/src/i18n/strings.ts` to `"Applications are 100% free."` (now returns `VERIFIED_OFFICIAL`, `risk_score: 0`). Left `backend/` and `data/scam_rules.json` untouched per ticket scope — **follow-up backend ticket recommended** to add negation handling (`no|zero|without` before `form fee`) in `scam_shield.py`.
  - **360px Quick Test chip clipping:** Initial run clipped `"Official KWASSIP"` on 360px mobile; fixed by stacking the compact `QUICK TEST` eyebrow label above the chip row, tightening Yorùbá chip labels (`NG-CARES Ayédèrú`, `KWASSIP Tòótọ́`), and using `rows={3}` on the textarea so both chips sit cleanly on one row above the floating pill dock at `360×740`.
  - **Cross-sandbox proxy:** Sandboxed Vite couldn't reach host FastAPI on `127.0.0.1:8000` (returning `502`); switched QA script to serve `frontend/dist` and proxy `/api` directly to live FastAPI during screenshot verification.


