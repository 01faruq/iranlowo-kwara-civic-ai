# 03_PRD.md — Product Requirements Document: Iranlowo

- **Project Title:** Iranlowo: Multilingual Voice Civic Assistant & Scam Shield for Kwara
- **Track:** Govern (Kwara AI Summit 2.0 — 18–19 Dec 2026)
- **Owner:** Solo Builder (AI Engineer + Antigravity Pro)
- **Version:** 1.0 (Scope Frozen for 48-Hour Hackathon Build)

## 1. Problem & Target Users
Kwara State runs genuine support programs (KWASSIP, NG-CARES 2.0, Kwara Bursary, KWASRRA), yet everyday citizens lose access or fall prey to fraud because portals are English-only, rules are scattered with hidden disqualifiers, and viral WhatsApp grant scams harvest BVN/NIN and illegal fees.

### Primary Demo Persona (Synthetic — Zero Real PII)
- **Mama Bilikis (Iya Oloja, Oja Oba Market, Ilorin):** 52-year-old pepper & foodstuff trader; speaks Yorùbá; owns an Android phone with WhatsApp; has operated a physical stall for 5 years; has NIN and personal bank account; does **not** yet have a KWASRRA ID; recently received a viral WhatsApp scam claiming "₦50,000 Kwara NG-CARES Cash — Pay ₦2,500 form fee at kwara-grant-pay.site."

### Secondary Demo Persona (Synthetic — Zero Real PII)
- **Ibrahim (Kwara Indigene Tertiary Student):** 300-level student asking in December 2026 how to apply for the Kwara State Bursary (closed Nov 16, 2026) and uploading synthetic admission/ID photos to check document readiness for the next cycle.

## 2. Core Value Proposition
A voice-first civic AI assistant in **Yorùbá, Nigerian Pidgin, and English** that:
1. Interviews citizens **one spoken question at a time** and matches them to verified Kwara programs using **deterministic Python rules** (zero LLM eligibility guesswork).
2. Protects citizens from viral **fake grant links and WhatsApp flyers** in real time.
3. Pre-checks uploaded documents for blurriness, missing items, and name mismatches **in memory** (zero photo storage).
4. Converts spoken local-language business details into a **clean English Application Readiness Pack** with exact official `.gov.ng` URLs and LGA office routing.

## 3. MVP Functional Requirements (Must Ship by Sat Dec 19)

### Feature 1: Voice & Text Guided Eligibility Matcher (`F1`)
- [ ] User selects language (`yo` Yorùbá, `pcm` Nigerian Pidgin, `en` English) via large visual buttons.
- [ ] User speaks via microphone (or types) their need in natural language.
- [ ] Agent extracts structured profile attributes (`citizen_type`, `has_physical_shop`, `years_operating`, `has_nin`, `has_kwasrra_id`, `has_cac`, `has_bank_account`, `is_kwara_indigene`) and asks **at most one missing question per turn** (max 4 turns).
- [ ] Pure Python rule engine evaluates the profile against `data/kwara_programs.json` (5 verified Kwara programs) and classifies each as: `ELIGIBLE`, `CONDITIONAL` (lists exact missing prerequisites), `CLOSED_WAITLIST` (explicitly warns program is currently closed), or `INELIGIBLE`.
- [ ] Every matched program displays **Official Portal URL**, **Fee Status (`₦0 — FREE`)**, and **`Last Verified` date**.

### Feature 2: Fake Grant & WhatsApp Scam Shield (`F2`)
- [ ] User pastes a WhatsApp message/URL or uploads a flyer screenshot.
- [ ] Deterministic analyzer checks domain allowlist (`*.kwarastate.gov.ng`, `kwasrra.ng`, `kwaracaresformsme.com`), suspicious TLDs/shorteners (`.site`, `.online`, `.xyz`, `bit.ly`, `tinyurl`), fee demands, BVN+PIN/OTP phishing, "share to X groups" chain traps, and false urgency.
- [ ] Returns clear color-coded verdict: `SCAM_HIGH_RISK`, `SUSPICIOUS`, `VERIFIED_OFFICIAL`, or `UNVERIFIED_PROCEED_WITH_CAUTION`, plus bulleted reasons and a spoken warning in the user's chosen language.

### Feature 3: Pre-Submission Document Readiness Check (`F3`)
- [ ] User selects a target program (e.g., NG-CARES Nano Grant or Kwara Bursary) and uploads 1–3 synthetic sample document images (e.g., admission letter + school ID, or shop photo + utility receipt).
- [ ] OpenCV quality gate checks blur (Laplacian variance) and darkness/glare before calling vision AI.
- [ ] Vision pipeline extracts document type, visible full name, and key date/ID fields; deterministic Python checks for **name mismatch across documents**, **blurry/unreadable text**, and **missing required documents**.
- [ ] **Privacy Hard Rule:** Uploaded images exist only in RAM during the request and are never written to disk or database.

### Feature 4: Oral-to-Formal Application Readiness Pack (`F4`)
- [ ] Converts the user's spoken Yorùbá/Pidgin business story into a concise, formal 1-paragraph English business summary (for Kwapreneur / NG-CARES forms).
- [ ] Outputs a copyable/printable **Readiness Checklist** showing: What you have (`READY`), what you must get first (e.g., `KWASRRA ID at Harmony Hub / LGA Center`), exact official link, and a 1-tap **"Copy for WhatsApp"** button so a trader can share it with a trusted child or cybercafé.

### Feature 5: Strict Grounding, Abstention & Offline Demo Safety (`F5`)
- [ ] If asked about an unlisted grant or unverified deadline, agent explicitly refuses to guess and routes to official KWASSIP/KWASRRA channels.
- [ ] `DEMO_SAFE_MODE=true` toggle guarantees smooth deterministic audio/response replay if lab Wi-Fi drops during Main Hall judging.

## 4. Explicit Out-of-Scope (Non-Goals — Do NOT Build)
- **No direct auto-submission** into government `.gov.ng` portals (privacy/NIN security + no write APIs).
- **No live web scraping** of unverified blogs (too fragile and risks ingesting scam posts).
- **No user authentication / login accounts** (frictionless citizen access; ephemeral session IDs only).
- **No WhatsApp Business API webhook deployment** during the 48-hour hackathon (simulate WhatsApp copy/paste & share cleanly in the PWA to avoid Meta approval delays).
- **No storage of citizen PII or document images.**

## 5. Success Metrics (Demo Day Acceptance Criteria)
- **100% deterministic accuracy** on eligibility rules & closed-deadline enforcement (e.g., Bursary Nov 16, 2026 closure).
- **100% recall** on high-risk scam patterns in the 25-case eval suite (0 fake links marked safe).
- **0% hallucinated fees, URLs, or unlisted grant approvals** across adversarial eval tests.
- **Under 3 seconds** median response time for eligibility & scam checks.
- **Zero-crash 2-minute live walkthrough** covering Mama Bilikis (Yorùbá voice + scam shield + readiness pack) and Ibrahim (closed bursary + document mismatch).