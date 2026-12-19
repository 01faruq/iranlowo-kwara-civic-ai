# 04_UX_DESIGN_SPEC.md — UX & Interface Specification: Iranlowo

## 1. Design Philosophy: "Market-Ready + Main-Hall-Projector Clear"
Iranlowo must serve two audiences simultaneously:
1. **A low-literacy trader on a budget Android phone** (needs giant buttons, voice-first flow, unmistakable colors, zero bureaucratic jargon).
2. **Judges sitting 15 meters away in the Ilorin Innovation Hub Main Hall** (needs high-contrast status badges, instant visual proof of deterministic verification, and zero tiny gray text).

## 2. Visual Design Tokens
- **Theme (v2 "Harmony Glow", see §5):** Daylight default (warm cream canvas `#FBF7F0`, surface `#FFFFFF`, ink `#0F1A3D`) — still projector-safe. Full-bleed Deep Adire Indigo `#0B1328` **Voice Stage** appears only while listening/thinking/speaking. Optional **Night Mode** toggle in the header (students). Status colours below are NEVER themed.
- **Brand Accent:** Kwara Civic Green `#047857` (trust, official grounding) + Warm Amber `#D97706` (conditional/missing prerequisite).
- **Safety / Status Colors (WCAG AAA Contrast):**
  - `VERIFIED / ELIGIBLE`: Emerald `#065F46` on `#D1FAE5`
  - `SCAM / BLOCKED / CLOSED`: Crimson `#991B1B` on `#FEE2E2` (bold 2px border)
  - `CONDITIONAL / WARNING`: Amber `#92400E` on `#FEF3C7`
  - `UNVERIFIED / ABSTAINED`: Slate `#334155` on `#E2E8F0`
- **Typography:** `Plus Jakarta Sans Variable` across both headings (`700`, `-0.03em` tracking) and UI. Verified to render Yorùbá `ẹ ọ ṣ` with stacked tone marks and `₦` with zero fallback glyphs (fontTools cmap audit + headless render of `Ẹ káàbọ̀ sí Ìrànlọ́wọ́ • Ọ̀ṣán • ₦0`). Rejected: Fraunces and Bricolage Grotesque (tone marks detach/misplace on `ọ̀`/`ọ́`; Bricolage lacks `ṣ`/`Ṣ`). Minimum body `16px`, primary action labels `18px–20px` bold, verdict banners `22px+` bold.
- **Touch Targets:** Minimum `56px` height on all interactive buttons; primary Voice Microphone button = `96px × 96px` circular FAB.

## 3. Screen Inventory (4 Focused Views + Persistent Header)

### Global Header & Bottom Navigation
- **Top Bar:** `Iranlowo` logo + **Language Switcher Pills** (`Yorùbá` | `Pidgin` | `English`) + subtle `Demo Mode` indicator badge (visible only when `DEMO_SAFE_MODE` is active) + `Eval Proofs` drawer button (lets judges view live `pytest` pass-rate summary in 1 click).
- **Bottom Tab Bar (4 Big Icon + Label Tabs):**
  1. **Find Help** (Voice Navigator & Matcher)
  2. **Scam Shield** (Check WhatsApp Link / Flyer)
  3. **Doc Check** (Pre-Submit Document Verifier)
  4. **My Pack** (English Summary & Readiness Checklist)

---

### Screen 1: Voice Civic Navigator (`Find Help`)
- **Top Hero:** Warm greeting in active language (e.g., Yorùbá: *"Ẹ káàbọ̀! Sọ ohun tí ẹ fẹ́ nípa ìrànlọ́wọ́ ìjọba Kwara"* / English: *"Tell me your trade or need — I will check verified Kwara programs for you."*).
- **Centerpiece:**
  - Giant `96px` pulsing green **Tap to Speak** mic button (supports browser MediaRecorder + quick-fill **Synthetic Demo Chips**: *"Demo: Mama Bilikis (Oja Oba Trader)"* & *"Demo: Ibrahim (Bursary Student)"* so stage demos never stall on ambient hall noise!).
  - Compact text input bar below mic for typing fallback.
- **Guided Conversation Area (Max 1 Question Card at a Time):**
  - Displays the assistant's single clear question + an automatic **Play Voice (`🔊`)** button + quick **Yes / No / Pick Option** tap chips (reduces typing for *Iya Oloja*!).
- **Eligibility Result Cards (Rendered once intake completes):**
  - Each card shows:
    - Large Status Pill: `ELIGIBLE` / `CONDITIONAL` / `CLOSED (NOV 16, 2026)`
    - Program Name + Agency (`KWASSIP`, `NG-CARES 2.0`, `KWASRRA`)
    - **"Why this matched (Rule Trace)"** expandable bullet list (proves deterministic Python rules!)
    - Mandatory footer: `Fee: ₦0 (FREE)` • `Official Portal` link • `Verified: Dec 2026`
    - CTA button: **`Prepare My Readiness Pack →`**

---

### Screen 2: Fake Grant & WhatsApp Scam Shield (`Scam Shield`)
- **Input Box:** Large textarea labeled *"Paste any WhatsApp grant message or link"* + quick button **"Upload Flyer Screenshot"** + 2 quick test buttons (*"Load Fake NG-CARES Link"* & *"Load Official KWASSIP Link"*).
- **Primary CTA:** Full-width bold button: **`Verify Safety Now`**.
- **Verdict Banner (Projector Showstopper):**
  - When scam detected: Full-width bold crimson card with shield-X icon:
    - Headline: **`SCAM ALERT — DO NOT CLICK OR PAY`** (localized in Yorùbá/Pidgin/English)
    - **`🔊 Play Voice Warning`** button (auto-plays localized Yorùbá warning!)
    - **Triggered Deterministic Rules List** (checkmarks/X badges):
      - `[X] Unofficial Domain: kwara-grant-pay.site (Not .gov.ng)`
      - `[X] Illegal Fee Requested: "₦2,500 form fee" (Official Kwara grants are FREE)`
      - `[X] Viral Chain Trap: "Share to 15 groups"`
    - **Safe Official Alternative Card:** Shows real `kwassip.kwarastate.gov.ng` / official state announcement advice.

---

### Screen 3: Pre-Submission Document Checker (`Doc Check`)
- **Step 1:** Dropdown to pick target scheme (`Kwara NG-CARES Nano Grant` or `Kwara State Bursary`).
- **Step 2:** Drag-and-drop / Camera upload zone for 1–3 images + **"Load Synthetic Sample Set (Mismatched Name Demo)"** button.
- **Privacy Reassurance Strip:** Lock icon + *"Privacy First: Your photos are checked in memory and deleted immediately — never stored."*
- **Verification Output:**
  - **Image Quality Score:** `PASS (Sharp & Clear)` or `FAIL (Too Blurry — Retake in Bright Light)`
  - **Cross-Document Consistency Alert:** Highlighted crimson/amber box if names disagree (e.g., *"Mismatch found: Admission Letter shows 'Ibrahim Adewale Musa', School ID shows 'Ibrahim Musa' — fix before uploading."*).
  - **Missing Checklist Items:** Clear red/green badges for every mandatory upload required by that program.

---

### Screen 4: Application Readiness Pack (`My Pack`)
- **Section A — Oral-to-Formal Business Summary:** Shows the user's spoken Yorùbá/Pidgin story side-by-side with the generated clean formal English summary (editable text box + `Copy Text` button).
- **Section B — Step-by-Step Readiness Checklist:**
  - `[✓] NIN Available`
  - `[✓] Physical Shop (5 years — meets 3+ yr NG-CARES informal rule)`
  - `[!] ACTION NEEDED: Get KWASRRA ID first (Free at Harmony Hub, Fate Rd or Ilorin West LGA Center)`
  - `[!] ACTION NEEDED: Snap clear shop photo + rent/utility receipt`
- **Action Footer:** **`Copy Pack for WhatsApp`** (formats clean plain-text message for family/cybercafé) + **`Print / Save PDF`** (`window.print()` clean print stylesheet).

## 4. Accessibility & UX Guardrails
- Every interactive control has explicit `aria-label` and keyboard navigation.
- Verdict banners use `role="alert"` and `aria-live="assertive"`.
- Loading states always show *which stage* is running (`Checking URL rules...` → `Generating Yorùbá audio...`) so the user never thinks the app froze.
## 5. Design System v2 — "Harmony Glow" (supersedes §2 look-and-feel; screen inventory in §3 unchanged)
**Concept:** Kwara is the *State of Harmony*. Sound = concentric rings; cloth = refined Adire / Aso-oke geometric linework. No palace, mosque, or face illustrations.

### Tokens (`frontend/src/index.css`, Tailwind v4 `@theme`)
| Token | Day | Night |
|---|---|---|
| `canvas` | `#FBF7F0` | `#0B1328` |
| `surface` / `sand` | `#FFFFFF` / `#F3ECDF` | `#131E3D` / `#1A274D` |
| `ink` / `ink-soft` | `#0F1A3D` / `#3A4566` | `#F6F1E6` / `#B9C2DE` |
| `brand` (on `on-brand`) | `#065F46` (white) | `#34D399` (`#052E22`) |
| fixed | `adire #1B2A5C`, `gold #E8B04A`, `stage #0B1328`, `emerald #047857` | same |
Shapes: pill/squircle (`rounded-full`, `rounded-4xl`), soft layered shadows (`shadow-float`, `shadow-glow`). Touch targets stay >= 56px (mic 96px+).

### Motion (`frontend/src/design/motion.ts`)
Springs `snappy` / `soft` / `bouncy`; durations 0.16 / 0.28 / 0.5s; transform + opacity only. `motion/react` via `<LazyMotion features={domMax}>` (async chunk) with `m.*` components and `<MotionConfig reducedMotion="user">`. Rule-trace rows tick in sequentially; tab/language pills use shared `layoutId`. CSS `prefers-reduced-motion` kills all CSS animation.

### `<VoiceOrb state>` (raw WebGL1 fragment shader, no Three.js; Canvas 2D fallback)
Obsidian/indigo liquid-glass core, domain-warped plasma (Emerald / Luminous Indigo / Harmony Gold), Fresnel `pow(1-N.z,3)`, curved Fresnel crescent rim highlight along the top-left edge, soft ambient halo + brighter additive lower dot-matrix bloom (no hard outer disc), 32-band spectrum texture.
| State | Driver |
|---|---|
| `idle` | slow plasma, faint breathing ring |
| `listening` | live mic `AnalyserNode` FFT (log-spaced 90 Hz–7 kHz) |
| `thinking` | orbiting highlight sweep on ring, faster swirl |
| `speaking` | playback `AnalyserNode` FFT; if unavailable (Web Speech) a multi-harmonic speech envelope + outward pulse rings |
| `verdict_verified` / `verdict_scam` | ring closes, emerald / crimson tint takeover (used on Find Help & Scam Shield verdict banner) |
Fallbacks: no WebGL, context lost, or `prefers-reduced-motion` => static Canvas 2D frame per state. Audio stays in RAM only (rule 4).

### Layout & Cohesion (D2 + D4 + D5)
- **Header (`ShellHeader`):** Inline SVG `BrandMark` (Adire-to-Emerald squircle, 3 concentric harmony arcs around Harmony Gold dot) + localized subtitle (`Kwara Aid Guide · Always Free` / `Kwara Help Guide · 100% Free` / `Olùrànlọ́wọ́ Kwara · Ọ̀fẹ́`), Night toggle, single subtle Judge/Demo icon (`JudgeDrawer` combining 25/25 Safety Proofs + Stage Demo monogram personas), and 3px `AdireHairline` inside the sticky frosted header (`z-30`).
- **Framing:** Mobile-first column `max-w-[480px]` centered on desktop over a warm atmospheric mesh gradient (`#FBF7F0` → `#EFE7DA`; dark indigo mesh in Night mode); floating pill tab bar constrained to the same column with `pb-28` + safe-area spacer.
- **All 4 Tabs Unified:** `FindHelp` (Camera shortcut → Doc Check + Send composer), `ScamShield` (`ScamBanner` wired to `verdict_scam` / `verdict_verified` orb + haptic nudge), `DocCheck` (`DocUploadZone` + `DocResult`), and `ReadinessPack` (`PackOutput` + `PackChecklist`) all use the Daylight/Night token system with print-safe white override.

### Open items
- Yorùbá and Pidgin UI strings in `design/greetings.ts` and `i18n/copy.ts` should get a native-speaker review before final pitch.
