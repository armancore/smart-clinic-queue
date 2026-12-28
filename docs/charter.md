# Project Charter - Smart Clinic Queue

**Project:** 1 - Smart Clinic Appointment and Live Queue Platform · Software Engineering IA3, BIT 5th Semester, Section F

**Team (Team Titanium):**

| Name | LUC ID | Role |
|---|---|---|
| Arman Khan | LC00017003338 | Team leader |
| Dipesh Manandhar | LC00017003401 | Member |
| Sujit Sah | LC00017003709 | Member |

**Client:** Persona, pending lecturer approval: reception manager of a 10-doctor polyclinic in Kathmandu. Persona maintained by Arman Khan. Replaced by a real clinic if one agrees to meet us.

**Problem:** The clinic takes all bookings by phone. Patients wait for hours because nobody knows whose turn is next, staff cannot tell them how long they will wait, and no record is kept of waiting times or no-shows.

**User roles:** Patient (books, pays, watches queue) · Receptionist (check-in, walk-ins, call next, reviews wait estimates) · Doctor (day list, start and finish consultations) · Admin (doctors, fees, staff, analytics, audit log)

**Goals (measurable):**
1. A first-time patient books and pays in under 2 minutes (median of at least 5 first-time users).
2. Queue position updates on the patient's screen within 3 seconds of "call next" (20 test calls on the deployed app).
3. Wait predictions are within 10 minutes of the actual wait for at least 80% of patients, on a held-out set of simulated visits (generated from assumed consultation lengths per doctor, with random variation, late arrivals and walk-ins).

**In scope:** Sign-up and login; doctor and slot search; booking, cancelling and rescheduling; booking fee with refund if cancelled 2+ hours before the slot; PDF slip with token; live queue screen; receptionist desk; patients not checked in 15 minutes after their slot auto-marked as no-shows (receptionist can undo); doctor day list and hours; admin management; analytics dashboard; audit log; SMS reminder when the turn is near.

**Out of scope:** Medical records, prescriptions and lab results; real money movement (Khalti sandbox only), paid SMS (Twilio trial only), real patient data; native mobile apps; insurance; multiple branches.

**Integration:** Khalti payment sandbox; SMS through a Twilio trial (team's verified numbers only).

**Advanced feature:** Live queue with Socket.IO; pg-boss background jobs (reminders, no-shows, 8pm end-of-day report); wait-time prediction with human review (receptionist approves per-doctor consultation length each session and can override estimates).

**Stack and plan:** React, Node.js + Express (OpenAPI), PostgreSQL, Docker, GitHub, Jest, Supertest, Playwright; Render and Neon free tiers, no budget. Weeks 1-2 inception, 3-4 Sprint 0, 5-6 requirements, 7-8 design (Checkpoint 1), 9-14 Sprints 1-3 (Checkpoint 2 in week 12), 15-16 release and demo.

**Deliverables:** GitHub repository, deployed URL, OpenAPI spec, SRS and design documents, test results, presentation and demo.

**Assumptions:** The lecturer approves the persona by week 2; the free tiers stay available for the semester; all data is fake.

**Top risks:**
1. **No real clinic.** Mitigation: lecturer-approved persona; keep asking small clinics.
2. **New technology for the team** (live queue, payment sandbox, Figma). Mitigation: small working examples of Socket.IO and the Khalti sandbox in Sprint 0; Figma learning in weeks 1-4; every pull request peer-reviewed.
3. **Scope too large for 3 sprints.** Mitigation: must-have features first; if time runs short, SMS is dropped and analytics and the audit log stay basic.

**Submitted by:** Team Titanium (Arman Khan, Dipesh Manandhar, Sujit Sah)

**Approved by:** Mr. Saroj Dhital, 20 December 2026
