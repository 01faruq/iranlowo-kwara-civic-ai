# 04_UX_DESIGN_SPEC.md — UX & Interface Specification: Iranlowo

## 1. Design Philosophy: "Market-Ready + Main-Hall-Projector Clear"
Iranlowo must serve two audiences simultaneously:
1. **A low-literacy trader on a budget Android phone** (needs giant buttons, voice-first flow, unmistakable colors, zero bureaucratic jargon).
2. **Judges sitting 15 meters away in the Ilorin Innovation Hub Main Hall** (needs high-contrast status badges, instant visual proof of deterministic verification, and zero tiny gray text).

## 2. Visual Design Tokens
- **Theme:** Clean High-Contrast Daylight (white canvas `#FFFFFF`, warm surface `#F8FAFC`, deep slate text `#0F172A` — avoids dark-mode washout on bright conference projectors).
- **Brand Accent:** Kwara Civic Green `#047857` (trust, official grounding) + Warm Amber `#D97706` (conditional/missing prerequisite).
- **Safety / Status Colors (WCAG AAA Contrast):**
  - `VERIFIED / ELIGIBLE`: Emerald `#065F46` on `#D1FAE5`
  - `SCAM / BLOCKED / CLOSED`: Crimson `#991B1B` on `#FEE2E2` (bold 2px border)
  - `CONDITIONAL / WARNING`: Amber `#92400E` on `#FEF3C7`
  - `UNVERIFIED / ABSTAINED`: Slate `#334155` on `#E2E8F0`
- **Typography:** `Plus Jakarta Sans` or system sans-serif; minimum body `16px`, primary action labels `18px–20px` bold, status verdict banners `22px+` bold.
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