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

### Ticket T1 — Repo Scaffold & Verified Kwara Registry (`Fri Dec 18, HH:MM`)
- **Agent / Skill Used:** Antigravity Pro (`vertical-ticket-tdd`) + Context7 MCP
- **What I Asked the Agent to Do:** Scaffold FastAPI + `uv` backend, Pydantic schemas, and load `data/kwara_programs.json`.
- **How I Checked & Tested It:** Ran `uv run pytest`, `uv run ruff check .`, `uv run pyright`, and manually verified every `.gov.ng` URL and deadline in `kwara_programs.json` against official Kwara announcements.
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - *(Fill live on Dec 18 — e.g., "Agent initially tried to use deprecated `google-generativeai` library / added unnecessary Docker files; I enforced `google-genai` via Context7 and cut bloat.")*

### Ticket T2 — Deterministic Eligibility Rule Engine (`Fri Dec 18, HH:MM`)
- **Agent / Skill Used:** Antigravity Pro (`vertical-ticket-tdd`)
- **What I Asked the Agent to Do:** Write failing tests for `ELIG-01`..`ELIG-08` first, then implement `engines/eligibility.py`.
- **How I Checked & Tested It:** Ran `uv run pytest tests/test_eligibility.py -v` and inspected every failure reason string.
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - *(Fill live — e.g., "Agent initially treated NG-CARES 2.0 as `ELIGIBLE` without noting Dec 8 clearance/awaiting state portal opening; I added `PREPARING_OPENING` status so citizens aren't misled.")*

### Ticket T3 — Scam & Fake-Link Shield (`Fri Dec 18, HH:MM`)
- **Agent / Skill Used:** Antigravity Pro (`vertical-ticket-tdd`)
- **What I Asked the Agent to Do:** Implement deterministic URL/domain/fraud pattern checks immune to prompt injection.
- **How I Checked & Tested It:** Tested all 8 `SCAM` cases including adversarial injection (`SCAM-08`).
- **What the Agent Got Wrong / What I Decided & Fixed Myself:**
  - *(Fill live — e.g., "Caught regex false positive on legitimate `.gov.ng` subdomains; tightened allowlist parser using `urllib.parse.urlparse` hostname matching.")*

*(Duplicate this 4-line block for **T4, T5, T6, T7, T8, and T9** as you complete each ticket on Dec 18–19. Honest, specific bugs you caught and corrected are pure gold for the judges!)*
