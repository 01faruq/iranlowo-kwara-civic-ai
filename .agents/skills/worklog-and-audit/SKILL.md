---
name: worklog-and-audit
description: Run the full 25-case safety/eval suite and draft an honest AGENT_WORKLOG.md entry for hackathon judges.
---
# Worklog & Audit Workflow
1. Run `cd backend && uv run pytest tests/test_eval_suite.py -v` and `uv run ruff check .`.
2. Scan the repo for accidental secrets (`.env`, API keys) or stored uploaded image files outside `data/demo_fixtures/`.
3. Draft a concise ticket entry for `AGENT_WORKLOG.md` documenting: Goal, Prompt/Delegation Given, Verification Commands Run, Failures/Bugs Caught, and Human Engineer Decisions/Fixes.
