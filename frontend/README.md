# Iranlowo Frontend (Mobile-First Civic PWA)

Accessible, daylight-first React 19 + TypeScript + Tailwind CSS v4 frontend for **Iranlowo: Multilingual Voice Civic Assistant & Scam Shield for Kwara**.

For full project context, live demo walkthrough, backend architecture, verified Kwara programs, and eval scorecard, see the root [`README.md`](../README.md).

## Tech Stack
- **Framework:** React 19 + TypeScript + Vite
- **Styling & Design System:** Tailwind CSS v4 (`@tailwindcss/vite`), "Harmony Glow" Daylight (`#FBF7F0`) & Night (`#0B1328`) tokens, `Plus Jakarta Sans Variable`
- **Voice UI & Motion:** Custom raw-WebGL `<VoiceOrb />` driven by Web Audio `AnalyserNode` FFT (no Three.js), `motion` (`<LazyMotion>`)
- **Linting:** `oxlint`

## Local Commands

```bash
npm install
npm run dev      # Starts Vite dev server on http://localhost:5173 (proxies /api to :8000)
npm run lint     # Runs oxlint
npm run build    # Runs TypeScript check (tsc -b) and production Vite build
```

## Key Directories
- `src/pages/` — 4 core screens (`FindHelp`, `ScamShield`, `DocCheck`, `ReadinessPack`)
- `src/components/orb/` — Raw-WebGL `<VoiceOrb />` shaders, driver, and 2D fallback
- `src/context/` — Non-PII cross-tab `CitizenSessionContext`
- `src/design/` — Theme tokens, Adire linework, Stage Demo journeys, audio manifest
- `public/audio/` — 22 pre-cached YarnGPT MP3 clips (Yorùbá, English, Nigerian Pidgin)
