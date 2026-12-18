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
