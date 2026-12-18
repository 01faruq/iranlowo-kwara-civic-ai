# 01_RESEARCH_VALIDATION.md — Iranlowo (Kwara Civic Voice Assistant)

## 1. Executive Problem Statement
Kwara State runs genuine social protection, MSME, and education support programs (KWASSIP, NG-CARES 2.0, Kwara State Bursary, KWASRRA). Yet everyday citizens—especially market women (*Iya Oloja*), artisans, elderly residents, and first-time student applicants—routinely miss out or get defrauded due to four verified barriers:
1. **Language & Literacy Friction:** Official portals and eligibility rules are published strictly in formal English across multiple separate websites.
2. **Hidden Document & Eligibility Traps:** Applicants get silently disqualified over missing prerequisites (e.g., KWASRRA ID, physical shop requirement, or mismatched names across uploaded papers).
3. **Paid Middlemen ("Agents"):** Confusion pushes low-literacy citizens toward informal touts who charge illegal fees for free government applications.
4. **Viral Grant Scams (Q4 2026 Surge):** Fake WhatsApp broadcasts promising ₦35k–₦100k FG/state grants harvest BVN, NIN, and bank PINs via lookalike domains (`.site`, `.online`, `.com.ng`) and "share to 15 groups" traps.

## 2. Verified Kwara Program Registry (MVP Grounding Set — Verified Dec 2026)

| Program | Agency & Official Portal | Target Citizens | Key Deterministic Rules & Traps | Current Status (Dec 2026) |
| :--- | :--- | :--- | :--- | :--- |
| **KWASSIP Petty Trader Money (*Owo Isowo*) & *Owo Arugbo*** | KWASSIP (`kwassip.kwarastate.gov.ng`) | Market women, petty traders, widows, elderly women in Kwara | Must reside/trade in Kwara; zero application fee; watch official KWASSIP announcements for active cycles. | Periodic state cycles |
| **KWASSIP Kwapreneur & Artisan / Bakers Grants** | KWASSIP (`kwassip.kwarastate.gov.ng`) | Young entrepreneurs, artisans, and bakers in Kwara | Open for 30-day windows; requires a structured written business plan/summary (major barrier for non-English/oral artisans). | Periodic state cycles |
| **Kwara NG-CARES MSME Operational Grant & NG-CARES 2.0** | Kwara State / World Bank (`kwaracaresformsme.com` / State CARES Unit) | Nano (1–2 staff), Micro (3–9), Small (10–50) firms & vulnerable households | **Hard traps:** Strictly excludes online-only businesses (must have physical shop/office). Informal firms need 3+ yrs operation (+ SMEDAN/state reg); formal firms need 2+ yrs + CAC. Nano docs: BVN, shop photo, rent receipt, utility bill. **No national online portal; zero fees.** | **Kwara cleared for NG-CARES 2.0 (Dec 8, 2026); awaiting state registration dates** |
| **Kwara State Tertiary Bursary Award** | Kwara State Scholarship Board (`scholarship.kwarastate.gov.ng`) | Kwara indigene students in state/federal tertiary institutions | **6 mandatory uploads:** Passport photo, KWASRRA ID, NIN, LG Citizenship Certificate, Admission Letter/School ID, NAKSS due receipt. Names must match strictly across documents. | **2026 cycle CLOSED Nov 16, 2026** (critical hallucination test!) |
| **KWASRRA Resident Registration (Prerequisite ID)** | KWASRRA (`kwasrra.ng` — Harmony Hub, Fate Rd, Ilorin + all 16 LGAs) | All Kwara residents (required prerequisite for state services/bursary) | 2-step flow: Pre-register online (or retrieve SSID) → visit nearest LGA center for biometrics → receive Resident Card. | **Open year-round** |

## 3. Verified Scam Signatures (Oct–Dec 2026 Nigerian Fraud Patterns)
Deterministic rules for the Scam Shield module (sourced from official FMYD/NG-CARES disclaimers & Nigerian fact-checkers):
- **Domain Mismatch:** Non-`.gov.ng` / non-verified state domains (`.site`, `.online`, `.xyz`, `.com.ng` clones, or link shorteners like `bit.ly`).
- **Fee Demand:** Any mention of "registration fee", "processing fee", "activation fee", or transfer to a personal/agent bank account.
- **Credential Phishing:** Asking for ATM PIN, banking password, or OTP alongside BVN/NIN.
- **Viral Chain Trap:** Requiring users to "share to 10/15 WhatsApp groups" to unlock approval.
- **Fake Urgency / Unsolicited Selection:** "Closing in 2 hours" countdowns or "Congratulations, you have been selected" for a scheme never applied to.

## 4. Synthetic Demo Personas (Zero Real PII — Hackathon Rule Compliant)
1. **Primary Persona — "Mama Bilikis" (Iya Oloja, Oja Oba, Ilorin):** 52-year-old Yorùbá-speaking pepper & foodstuff trader, physical stall for 5 years, owns an Android phone with WhatsApp, has NIN and bank account, lacks KWASRRA ID, recently received a suspicious WhatsApp link promising "₦50,000 Kwara NG-CARES Cash Today — Pay ₦2,500 Form Fee."
2. **Secondary Persona — "Ibrahim" (Synthetic Tertiary Student, Ilorin):** Wants to check Kwara Bursary eligibility in December 2026 (tests that the agent accurately reports the Nov 16, 2026 closure instead of hallucinating it is open, and prepares his 6 documents + KWASRRA prerequisite for the next cycle).

## 5. Honest System Boundaries (What We Will NOT Claim)
- Does **not** auto-submit applications into government portals (protects citizen NIN/BVN privacy; respects lack of public write APIs).
- Does **not** scrape unverified third-party grant blogs (uses a curated, human-verified official registry with explicit `last_verified` timestamps).
- Does **not** guarantee grant approval; guarantees eligibility accuracy, document readiness, and scam protection.