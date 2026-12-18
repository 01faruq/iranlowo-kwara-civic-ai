# Iranlowo: Multilingual Voice Civic Assistant & Scam Shield for Kwara

**Kwara AI Summit 2.0 AI Hackathon — Govern Track (18–19 December 2026, Ilorin Innovation Hub)**

Kwara traders, artisans, and students miss genuine state programs (KWASSIP, NG-CARES 2.0, Kwara Bursary) due to English-only portals, hidden document rules, and viral WhatsApp grant scams. **Iranlowo** is a voice-first civic AI assistant in **Yoruba, Nigerian Pidgin, and English**. It interviews citizens one step at a time, matches verified Kwara schemes via deterministic Python rules, pre-checks uploaded documents in memory for errors, flags fake grant links, and turns spoken business details into a ready English application pack — strictly grounded on official portals.

## Architecture: "LLM for Language, Python for Truth"
- **Deterministic Python Engines (`backend/app/engines/`):** Program eligibility matching, closed-deadline enforcement (e.g., 2026 Kwara Bursary Nov 16 closure), official `.gov.ng` URL allowlist, regex scam-pattern shield, OpenCV blur/glare gate, and cross-document name consistency check.
- **Multilingual AI Layer (`backend/app/services/`):** Google Gemini 2.5 Flash (`google-genai`) for Yoruba/Pidgin/English intake & structured OCR extraction; YarnGPT API (with offline static MP3 & Web Speech fallbacks) for local-language voice output.
- **Zero-PII & Zero-Storage Guarantee:** Uploaded document images are verified strictly in RAM and never written to disk. All demo personas (`Mama Bilikis`, `Ibrahim`) and fixtures are 100% synthetic.

## AI Agents, Tools & Public APIs Disclosed
- **Coding Agent & Workflow:** Antigravity Pro directed via root `AGENTS.md`, 3 custom `.agents/skills/*/SKILL.md` TDD/UI workflows, and Context7 MCP.
- **Build & Verification Evidence:** See [`AGENT_WORKLOG.md`](./AGENT_WORKLOG.md) for every task delegated, test run, and agent mistake caught and corrected by hand.
- **Runtime APIs & Libraries:** FastAPI, Pydantic v2, OpenCV (`opencv-python-headless`), React + Vite + Tailwind CSS, Google Gemini 2.5 Flash, YarnGPT TTS.

## Quickstart (Local Run & Automated Evaluation)

### 1. Backend & 25-Case Golden Evaluation Suite
```bash
cp .env.example .env   # Add GEMINI_API_KEY and YARNGPT_API_KEY (or set DEMO_SAFE_MODE=true)
cd backend
uv sync
uv run pytest -v
uv run uvicorn app.main:app --reload --port 8000