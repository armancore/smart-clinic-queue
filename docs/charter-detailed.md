# Project Charter - Smart Clinic Queue

**Project:** 1 - Smart Clinic Appointment and Live Queue Platform
**Module:** Software Engineering, IA3 Group Project (30%), BIT 5th Semester, Section F

**Team:** Team Titanium
| Name | LUC ID | Role |
|---|---|---|
| Arman Khan | LC00017003338 | Team leader, Scrum master, back end and DevOps |
| Dipesh Manandhar | LC00017003401 | Front end (patient screens) |
| Sujit Sah | LC00017003709 | Front end (clinic staff screens) |

**Client:** Client persona, pending lecturer approval: the reception manager of a 10-doctor polyclinic in Kathmandu. Team contact: Arman Khan. We will replace the persona with a real clinic if one agrees to meet us.

**Problem (persona statement, not from a real interview):** "We take all bookings by phone. The line is always busy, patients come without appointments, and the waiting room is full for hours because nobody knows whose turn is next. Patients keep asking the front desk how long they will wait, and we cannot tell them. At the end of the day we have no record of how long people waited or how many did not turn up."

**User roles:**
1. Patient: books, pays and watches their queue position
2. Receptionist: checks patients in, adds walk-ins, calls the next patient, reviews wait estimates and can undo no-shows
3. Doctor: sees the day's list and marks consultations started and finished
4. Admin: manages doctors, fees and staff, and reads analytics and the audit log

**Goals (measurable):**
1. A first-time patient books and pays for an appointment in under 2 minutes (median), measured in a usability test with at least 5 people who have not used the app before.
2. A patient's queue position updates on their screen within 3 seconds of the receptionist calling the next patient, measured over 20 test calls on the deployed app.
3. Predicted wait times are within 10 minutes of the actual wait for at least 80% of patients. Tested on simulated visit lengths with realistic variation (different doctors, times of day and walk-ins), using a held-out set the predictor was not built on.

**In scope:**
- Patient sign-up and login, doctor and slot search, online booking, cancelling and rescheduling
- Booking fee through the Khalti sandbox; PDF appointment slip with a token number
- Refunds: cancelling at least 2 hours before the slot refunds the fee in the sandbox; later cancellations and no-shows get no refund. Rescheduling keeps the payment. We save Khalti's transaction ID after each payment, since the refund API needs it.
- Live queue screen for patients; receptionist desk with check-in, walk-ins, call next, skip and no-show
- No-shows: a background job marks a patient as a no-show 15 minutes after their slot if they have not checked in; the receptionist can undo it
- Wait-time review: live position updates are automatic; at the start of each session the receptionist approves or edits the predicted consultation length per doctor, and can override any single patient's estimate
- Doctor day list, working hours and leave
- Admin management of doctors, departments, fees and staff
- Analytics dashboard (average wait, no-show rate, busiest hours, bookings per doctor) and an audit log
- SMS reminder when a patient's turn is near (test mode)

**Out of scope:**
- Medical records, prescriptions, diagnoses and lab results
- Real payments, real SMS charges and real patient data
- Native mobile apps (the web app works on phones), insurance claims, and multiple clinic branches

**Tech stack:** React, Node.js + Express REST API (OpenAPI), PostgreSQL, Socket.IO, pg-boss, Docker, GitHub (Issues, Projects, pull requests, Actions), Jest, Supertest and Playwright, ESLint, SonarQube Cloud, CodeQL and Dependabot; web app and API on Render (free tier); database on Neon's free PostgreSQL, which does not expire.

**Integration:** Khalti payment sandbox; SMS in test mode (Twilio trial; test messages go only to the team's verified phone numbers).

**Advanced feature:**
- Real-time: live queue updates with Socket.IO
- Background jobs (pg-boss): reminders, auto-marking no-shows, an end-of-day report at closing time (8pm)
- Algorithm with human review: wait-time prediction from past visit lengths, reviewed by the receptionist as described in scope

**Timeline and milestones** (weeks from the module handbook):
| Weeks | Phase | Milestone |
|---|---|---|
| 1-2 | Inception | Charter approved; GitHub organisation, board and Slack set up |
| 3-4 | Sprint 0 | Docker setup, Definition of Done, risk register; small working Socket.IO and Khalti sandbox examples |
| 5-6 | Requirements | Interviews with clinic staff if available, otherwise requirements from the persona; patient survey; user stories, SRS; Figma prototype signed off |
| 7-8 | Design | ER diagram, C4 diagrams, OpenAPI contract; **Checkpoint 1** |
| 9-14 | Sprints 1-3 | Features through reviewed pull requests, tests and CI; **Checkpoint 2 in week 12** |
| 15-16 | Release | Deployment, client acceptance test, documentation, presentation and demo |

**Deliverables:** deployed web app on Render; GitHub repository with issues, board, pull requests and CI; OpenAPI specification; SRS and design documents (Figma prototype, ER, C4 and sequence diagrams); test report; user and deployment guides; AI-usage log; final presentation and live demo.

**Budget and resources:** No budget. Free tiers only: Render hosting, Neon PostgreSQL, Khalti sandbox, Twilio trial, GitHub, SonarQube Cloud, Figma education plan. Three team members, each with their own laptop.

**Assumptions and constraints:**
- One semester (16 weeks), three team members, and the fixed technology stack in the handbook
- All data is fake; payments and SMS run in test mode only
- Patients have a smartphone or computer with internet; the clinic has a computer at reception, and each doctor has a computer or phone in the consultation room
- Render's free tier puts the server to sleep after 15 minutes without traffic, and background jobs stop while it sleeps (see risk 4)
- The deployed system runs during clinic hours (8am-8pm Nepal time); jobs and reports are scheduled inside that window

**Privacy:** Even with fake data, the system handles patient information. Access is role-based (patients see only their own bookings), passwords are hashed, and every change to bookings, the queue and user roles is recorded in the audit log.

**Top risks:**
1. **No real clinic as client.** Mitigation: a lecturer-approved persona, while we keep asking dental, eye and family clinics.
2. **Arman is a single point of failure:** team leader, Scrum master and the only back-end and DevOps developer. Mitigation: the whole stack starts with one Docker command and the README documents setup and deployment; Dipesh and Sujit review back-end pull requests so they know the code; the OpenAPI contract is agreed first so front-end work never waits on the back end.
3. **The live queue and payment sandbox are new to the team.** Mitigation: build small working examples of both in Sprint 0, before the main sprints start.
4. **Free hosting limits:** a sleeping Render server stops the pg-boss jobs (no-shows, reminders, end-of-day report) and takes about a minute to wake, which could spoil a Goal 2 test or the demo; Render's free PostgreSQL expires after 30 days; keeping the server awake all the time would use up Neon's free compute quota (100 CU-hours a month) in about two weeks. Mitigation: the database is on Neon's free tier, which does not expire, with maximum compute set to 0.25 CU; a GitHub Actions scheduled job pings the server every 5 minutes during clinic hours only (8am-8pm Nepal time, 02:15-14:15 UTC), so Render and Neon both sleep at night (about 90 CU-hours a month); development and tests use local PostgreSQL in Docker; on checkpoint and demo days the server is kept awake from the morning; Neon's usage page is checked weekly, and the window is shortened (for example 9am-6pm) on ordinary days if usage runs high; a seed and restore script can rebuild the data at any time.

**Success criteria:** every in-scope feature works end to end on the deployed app in the final demo, the three goals are met and measured, and the client, or the lecturer acting for the persona, signs off the acceptance test.

**Approved:** ______________________ Mr. Saroj Dhital, Module Lecturer and Project Sponsor   Date: ____________
