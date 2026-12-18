# 10_PITCH_AND_DEMO_SCRIPT.md — 5-Slide PDF Blueprint & 2-Minute Demo Script

## Submission Constraints Checklist
- **Title (≤80 chars):** `Iranlowo: Multilingual Voice Civic Assistant & Scam Shield for Kwara` *(68 chars)*
- **Description (≤600 chars):** Exact 535-char copy from `02_HACKATHON_APPLICATION.md`.
- **Slides:** **5 slides maximum** (exported as clean PDF, high-contrast large fonts).
- **Demo Video:** **2 minutes maximum** (target **1:50–1:55** so you never get cut off).
- **Privacy Rule:** Zero real phone numbers, real NIN/BVN, or real personal documents shown anywhere.

---

## Part 1: Exact 5-Slide PDF Deck Outline

### Slide 1 — The Problem in Kwara Right Now *(Impact — 25%)*
- **Headline:** *Kwara Has Real Programs. Citizens Still Get Locked Out — or Scammed.*
- **3 Sharp Local Facts:**
  1. **Dec 8, 2026:** Kwara State just cleared the **$500M NG-CARES 2.0** rollout alongside **KWASSIP** (*Owo Isowo*, *Kwapreneur*) & **Kwara Bursary**.
  2. **The Exclusion Gap:** Market women (*Iya Oloja*), artisans, and first-time applicants face English-only portals, hidden rules (e.g., physical-shop requirement, KWASRRA ID prerequisite), and paid middlemen.
  3. **The Dec 2026 Scam Surge:** Viral WhatsApp links harvest BVN/NIN and illegal "form fees" from the exact people these grants aim to lift.
- **Visual:** Clean split graphic showing *Mama Bilikis (Oja Oba)* vs. *3 Walls: Language, Hidden Rules, Fake Links*.

### Slide 2 — Introducing Iranlowo *(Innovation — 20%)*
- **Headline:** *Voice-First Civic Assistant in Yorùbá, Pidgin & English — Built on "LLM for Language, Python for Truth."*
- **4 Core Capabilities (Clean 4-Box Grid):**
  1. **1-Question-at-a-Time Voice Intake:** Speaks Yorùbá/Pidgin/English; matches 5 verified Kwara schemes via **pure Python rules**.
  2. **Instant Scam Shield:** Detects fake `.site`/`.com.ng` links, illegal fees, and "share to 15 groups" traps with spoken warnings.
  3. **Zero-Storage Document Pre-Check:** Catches blurry uploads and mismatched names *in RAM* before portal rejection.
  4. **Oral-to-Formal Readiness Pack:** Turns spoken local trade info into a clean English summary + WhatsApp checklist.
- **Explicit Boundaries Badge:** *Does NOT auto-submit private NINs • Does NOT scrape unverified blogs • 100% Free Official Links Only.*

### Slide 3 — Reliability, Safety & Evaluation Proof *(Feasibility — 15% + Engineering Edge)*
- **Headline:** *Civic AI Cannot Hallucinate — So We Tested Every Failure Mode.*
- **Architecture Mini-Diagram (2 Layers):**
  - *Language Layer:* Gemini 2.5 Flash + YarnGPT Voice (with offline `DEMO_SAFE_MODE` fallback).
  - *Truth & Safety Layer:* Deterministic Python Eligibility Engine + URL Allowlist + OpenCV Quality Gate.
- **Live Automated `pytest` Eval Scorecard (Screenshot / Clean Table):**
  - `8/8` Eligibility & Closed-Deadline Enforcement *(catches Nov 16, 2026 Bursary closure)*
  - `8/8` Scam Recall & Prompt-Injection Defense *(0% fake links passed)*
  - `5/5` Blur Rejection, Name-Mismatch Catch & Zero-Disk Image Storage
  - `4/4` Multilingual & Offline Failover Resilience

### Slide 4 — How I Built & Verified It With an AI Agent *(Building with AI Agents — 25%)*
- **Headline:** *Spec-Driven Solo Build with Antigravity Pro — Directed, Tested & Corrected by Hand.*
- **4-Column Workflow Visual:**
  1. **Specs Before Code:** `AGENTS.md` (under 100 lines) + 3 custom Skills (`vertical-ticket-tdd`, `accessible-ui-screen`, `worklog-and-audit`) + Context7 MCP.
  2. **9 Vertical TDD Tickets:** Fresh session per ticket; failing tests written before code.
  3. **3 Real Agent Mistakes I Caught & Fixed** *(pull 3 crisp bullets straight from your live `AGENT_WORKLOG.md` on Dec 19!)*
  4. **Transparent Audit Trail:** Full `AGENT_WORKLOG.md` + `pytest` suite open in the GitHub repo.

### Slide 5 — Scaling Impact Across Kwara & Nigeria *(Impact + Feasibility)*
- **Headline:** *Ready to Pilot for NG-CARES 2.0 & KWASSIP — With Zero Portal Overhaul.*
- **3-Phase Path:**
  - **Month 1 (Ilorin Pilot):** Partner with IIH, KWASSIP & market associations (Oja Oba, Mandate Market) to validate Yorùbá/Pidgin flows with 50 traders ahead of NG-CARES 2.0 enrollment.
  - **Quarter 1–2 (Channels & Scale):** Official WhatsApp Bot & IVR dial-in for feature phones; add **Nupe, Baruba, Hausa, and Igbo**; simple admin JSON portal for state officials to update open/closed dates in 60 seconds.
  - **Sustainability:** B2G/civic infrastructure licensing with state ministries, donor-funded inclusion grants (World Bank/NG-CARES literacy budgets), and zero cost to citizens.

---

## Part 2: Beat-by-Beat 2-Minute Demo Video Script (Target: 112 Seconds)

| Timestamp | On Screen | What You Say (Clear, Confident Pace) |
| :--- | :--- | :--- |
| **0:00 – 0:15** | Slide 1 / App Home | *"Four days ago, Kwara was cleared for NG-CARES 2.0. Yet an Iya Oloja at Oja Oba still faces English-only portals, hidden document rules, and viral WhatsApp grant scams. I built **Iranlowo** — a multilingual voice civic assistant and scam shield for Kwara."* |
| **0:15 – 0:45** | **Screen 1 (`Find Help`)** — Switch to `Yorùbá`, trigger Mama Bilikis voice/demo input, answer 1 question (`No KWASRRA ID`), show Eligibility Cards. | *"Watch Mama Bilikis speak in Yorùbá about her 5-year pepper stall. Instead of dumping bureaucratic text, Iranlowo asks one simple question at a time. Underneath, a **deterministic Python engine** — not LLM guesswork — matches her to KWASSIP and NG-CARES 2.0, notes her missing KWASRRA ID, and cites official free portals."* |
| **0:45 – 1:05** | **Screen 2 (`Scam Shield`)** — Paste fake `kwara-grant-pay.site` ₦2,500 WhatsApp message → Crimson Banner flashes + **play 4 seconds of Yorùbá voice warning**. | *"Next, she pastes a viral WhatsApp grant link asking for ₦2,500 and 15 group shares. Instantly, our Scam Shield catches the fake domain and fee trap — and speaks a clear warning in Yorùbá so she never loses her BVN or money."* |
| **1:05 – 1:25** | **Screen 3 (`Doc Check`)** & **Screen 4 (`My Pack`)** — Upload synthetic mismatched-name docs (catches error!), then flip to Mama Bilikis's English summary + WhatsApp copy button. | *"Before applying, citizens can pre-check photos in memory — nothing is ever stored. Here it catches a name mismatch on synthetic student documents and warns that the 2026 Bursary already closed on November 16. Finally, Iranlowo turns Mama Bilikis's spoken Yorùbá into a clean English summary and WhatsApp checklist."* |
| **1:25 – 1:45** | Terminal / `Eval Proofs` modal showing **`25/25 PASSED`** + brief flash of `AGENTS.md` & `AGENT_WORKLOG.md`. | *"I built Iranlowo solo over two days using **Antigravity Pro** with strict specs, custom TDD skills, and a 25-case automated safety eval suite — scoring 100% on eligibility accuracy, closed deadlines, and prompt-injection defense, with every agent mistake I caught logged transparently."* |
| **1:45 – 1:55** | Slide 5 / Final Title Card | *"Iranlowo brings verified, scam-free government access to every Kwara citizen in the language they speak. Thank you."* |

---

## Part 3: Judge Q&A Defense Cheat Sheet (Main Hall Finalist Round)
- **Q: "What if a government program deadline or rule changes tomorrow?"**
  *A:* *"All program rules live in a human-verified registry (`kwara_programs.json`) with explicit `last_verified` dates — never hard-coded in an LLM prompt. A state officer can update a deadline or status in 30 seconds, and the deterministic engine enforces it immediately."*
- **Q: "Why didn't you let the app submit the form directly to the portal?"**
  *A:* *"Two deliberate safety reasons: government `.gov.ng` portals don't expose public write APIs, and collecting citizens' real NIN/BVN inside a third-party app creates huge privacy liability. Preparing a verified, error-free readiness pack gives 90% of the benefit with zero citizen data risk."*
- **Q: "What did the AI coding agent struggle with most during the build?"**
  *A:* *(Cite 1–2 real moments from your `AGENT_WORKLOG.md` — e.g., SDK hallucination, overly permissive URL regex, or LLM trying to bypass deterministic checks — and explain exactly how your `pytest` suite caught it and how you fixed it.)*