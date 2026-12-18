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
