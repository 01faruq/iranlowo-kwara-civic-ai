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
