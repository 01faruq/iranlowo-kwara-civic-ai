# 07_AGENT_PLAYBOOK_AND_AGENTS_MD.md — Antigravity Pro Operating System

This file contains your ready-to-drop agent configuration for **Antigravity Pro** on Dec 18–19. It combines **Spec-Driven Development**, **Matt Pocock's vertical tracer-bullet + TDD loop**, and **strict context hygiene** (keep root rules tiny, load workflows on demand via Skills, keep MCPs minimal).

---

## Part 1: Drop-In Root `AGENTS.md` (Place at Repo Root — Under 100 Lines)

```markdown
# AGENTS.md — Iranlowo (Kwara AI Summit 2.0)

## Project Identity
Iranlowo is a voice-first civic AI assistant (Yorùbá, Pidgin, English) for Kwara State citizens.
Core invariant: **LLM for language & extraction; deterministic Python for rules, dates, URLs, and safety.**

## Source of Truth (Read Before Editing)
- Product scope & non-goals: `docs/03_PRD.md`
- UI layout & design tokens: `docs/04_UX_DESIGN_SPEC.md`
- API contracts & schema: `docs/05_TECH_ARCHITECTURE.md`
- Eval test cases & safety invariants: `docs/06_EVAL_AND_SAFETY_SPEC.md`
- Active sprint tickets: `docs/08_EXECUTION_PLAN_AND_TICKETS.md`

## Commands (Always Run Before Marking a Ticket Done)
- Backend tests: `cd backend && uv run pytest -v`
- Backend lint/types: `cd backend && uv run ruff check . && uv run pyright`
- Frontend build check: `cd frontend && npm run build`

## Non-Negotiable Engineering Rules
1. **Never invent schema fields, API routes, or Kwara grant facts.** Use ONLY `data/kwara_programs.json` and contracts in `docs/05_TECH_ARCHITECTURE.md`.
2. **Never let an LLM decide eligibility, deadlines, or scam verdicts.** Those MUST live in pure Python under `backend/app/engines/` with 100% deterministic unit tests.
3. **Zero real PII anywhere** (code, fixtures, screenshots, logs). Use synthetic personas (`Mama Bilikis`, `Ibrahim`) only.
4. **Never persist uploaded images to disk.** Process document uploads in RAM bytes only.
5. **Never edit `docs/06_EVAL_AND_SAFETY_SPEC.md` test assertions to make a failing test pass.** Fix the implementation instead.
6. **One vertical ticket per fresh session.** Do not refactor unrelated files outside the current ticket scope.
7. **Always leave an entry draft for `AGENT_WORKLOG.md`** summarizing files changed, tests run, and edge cases found.
```

---

## Part 2: 3 Focused Custom Skills for Antigravity Pro

Save these under `.agents/skills/<skill-name>/SKILL.md` on Dec 18 morning so Antigravity loads them only when relevant.

### Skill 1: `.agents/skills/vertical-ticket-tdd/SKILL.md`
```markdown
---
name: vertical-ticket-tdd
description: Implement a single vertical ticket from docs/08_EXECUTION_PLAN_AND_TICKETS.md using strict TDD and contract verification.
---
# Vertical Ticket TDD Workflow
1. Read ONLY the assigned ticket in `docs/08_EXECUTION_PLAN_AND_TICKETS.md` and the exact referenced section in `docs/05_TECH_ARCHITECTURE.md` or `docs/06_EVAL_AND_SAFETY_SPEC.md`.
2. Write or update failing `pytest` unit tests FIRST covering happy path, edge cases, and safety invariants.
3. Run `cd backend && uv run pytest` and confirm the new tests fail for the expected reason.
4. Implement the minimal clean Python code in the designated files to make all tests pass.
5. Run `uv run ruff check .`, `uv run pyright`, and `uv run pytest -v`. Fix every warning/error before finishing.
6. Summarize: (a) files touched, (b) exact test output, (c) any assumptions or edge cases the human engineer should double-check.
```

### Skill 2: `.agents/skills/accessible-ui-screen/SKILL.md`
```markdown
---
name: accessible-ui-screen
description: Build a mobile-first, WCAG AAA high-contrast React + Tailwind screen matching docs/04_UX_DESIGN_SPEC.md.
---
# Accessible UI Screen Workflow
1. Read the target screen section in `docs/04_UX_DESIGN_SPEC.md` and its exact API response contract in `docs/05_TECH_ARCHITECTURE.md`.
2. Enforce visual tokens: light daylight canvas (`#FFFFFF`), Kwara green (`#047857`), crimson alerts (`#991B1B` on `#FEE2E2`), minimum `56px` touch targets, `16px+` body font.
3. Add explicit `aria-label` on all buttons/inputs and `role="alert" aria-live="assertive"` on Scam Shield and Document Error banners.
4. Wire TypeScript interfaces strictly to backend Pydantic schemas in `frontend/src/api/client.ts`.
5. Run `cd frontend && npm run build` and verify the live screen in Antigravity's browser tool at both `390x844` (mobile) and `1280x720` (projector) viewports.
```

### Skill 3: `.agents/skills/worklog-and-audit/SKILL.md`
```markdown
---
name: worklog-and-audit
description: Run the full 25-case safety/eval suite and draft an honest AGENT_WORKLOG.md entry for hackathon judges.
---
# Worklog & Audit Workflow
1. Run `cd backend && uv run pytest tests/test_eval_suite.py -v` and `uv run ruff check .`.
2. Scan the repo for accidental secrets (`.env`, API keys) or stored uploaded image files outside `data/demo_fixtures/`.
3. Draft a concise ticket entry for `AGENT_WORKLOG.md` documenting: Goal, Prompt/Delegation Given, Verification Commands Run, Failures/Bugs Caught, and Human Engineer Decisions/Fixes.
```

---

## Part 3: Minimal MCP & Tool Setup for Antigravity Pro
Keep your MCP footprint razor-thin so tool definitions never bloat context:
1. **Context7 MCP** *(Enabled)* — Pulls live, accurate docs for `google-genai`, `FastAPI`, `Pydantic v2`, and `Tailwind v4` so Antigravity never hallucinates deprecated `google-generativeai` SDK syntax.
2. **Antigravity Native Browser Verification / Playwright** *(Enabled)* — Lets the agent click through all 4 screens, test the Mama Bilikis demo chips, and capture console/layout bugs automatically.
3. **Everything else (GitHub MCP, Slack, Notion, DB explorers):** **DISABLE** during the 48-hour sprint. Use fast local CLI (`git`, `uv`, `pytest`) instead.

## Part 4: Human-in-the-Loop Session Discipline (Dec 18–19)
- **Start every ticket in a fresh Antigravity chat/agent task** — never let one thread grow past ~15–20 turns.
- **Review Antigravity's Implementation Plan before approving edits** — reject over-engineering (no Redis, no Docker Compose, no unnecessary auth layers).
- **Deliberately audit 3 things yourself on every ticket:** (1) Are Kwara dates/URLs 100% verbatim from `data/kwara_programs.json`? (2) Did the agent sneak LLM logic into a deterministic engine? (3) Does the `pytest` suite actually test the negative/adversarial case?