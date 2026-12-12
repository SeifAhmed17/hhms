# Hurghada Hospital Management System (HHMS)

A web application covering the patient journey: registration, appointment booking, diagnosis and medical history, prescriptions, pharmacy dispensing, and billing. It acts as a secure electronic medical record (EMR) for hospital staff, and it gives patients a portal to manage their own appointments and view their records.

**Live demo:** [hhms.runasp.net](https://hhms.runasp.net) · API reference at [hhms.runasp.net/swagger](https://hhms.runasp.net/swagger) · sample accounts in the User Manual, section 4.

## Objectives

- Keep complete and secure electronic medical records for every patient.
- Coordinate appointments between patients, doctors and departments.
- Manage prescriptions and link them to pharmacy inventory.
- Protect sensitive medical data through role-based access control, and handle concurrent updates to the same patient record safely.

## Team

**Team Leader:** Seif Ahmed — 01119470160

| Member | Role | GitHub |
|---|---|---|
| Seif Ahmed | Backend | [@SeifAhmed17](https://github.com/SeifAhmed17) |
| Moamen Mahmoud | Backend | [@moamenAboelazm](https://github.com/moamenAboelazm) |
| Mohammed Ali | Backend | [@Borha123321](https://github.com/Borha123321) |
| Mohammed Mahmoud | Backend | [@Mohammed-Mahmoud787](https://github.com/Mohammed-Mahmoud787) |
| Marwan Saber | Backend (automation) | [@marwansaber3345](https://github.com/marwansaber3345) |
| Patrick Hany | Frontend / Design | [@patrick856](https://github.com/patrick856) |
| Mohammed Hany | Frontend / Design | [@Engmohamed89hany](https://github.com/Engmohamed89hany) |
| Omar Essam | Testing / QA | Not on GitHub |
| Ahmed Gamal | Testing / QA | Not on GitHub |

## Features

The system has five user roles. Each role only sees what it needs.

| Role | What they can do |
|---|---|
| **Patient** | Sign up online and manage their profile · Book and cancel their own appointments · View their own medical history (read-only) · View their own prescriptions · View their own receipts |
| **Doctor** | See their own appointment schedule · Read and write the medical history of **their own patients only** · Write prescriptions |
| **Receptionist** | Register walk-in patients · Book and cancel appointments on a patient's behalf · Check patients in · Record appointment payments and issue receipts · Search patients (contact details only, no medical data) |
| **Pharmacist** | See prescriptions waiting to be filled · Dispense medication, in full or with what is in stock or a substitute (stock updates automatically) · Manage medicine stock · Receive low-stock alerts |
| **Admin** | Full access to the system · Manage staff accounts and departments · Set doctors' working hours |

**Modules:** Patient registration & medical history · Doctor & department management · Appointment scheduling & cancellation · Prescriptions & medication records · Pharmacy inventory · Billing (appointment fees)

**Automations (n8n):** WhatsApp messages when an appointment is booked or cancelled · A daily low-stock email to the pharmacy · A WhatsApp request to rate each visit, with negative feedback emailed to the admin

## Screenshots

The doctor's schedule, the pharmacy queue, and the admin's staff and accounts page.

![Doctor schedule](frontend/public/screenshots/doctor-schedule.png)

![Pharmacy queue](frontend/public/screenshots/pharmacy-queue.png)

![Staff and accounts](frontend/public/screenshots/admin-staff.png)

## Automations (n8n)

Three flows run outside the app and reach it through its API, built by Marwan Saber, our backend
(automation) member.

| Flow | What it does |
|---|---|
| Booking confirmation | A new or cancelled appointment sends the patient a WhatsApp message. |
| Visit feedback | After the visit, WhatsApp asks the patient to rate it; a low rating is emailed to the admin with the patient's name, phone and message. |
| Pharmacy stock | Every morning, an email lists the medicines at or below their low-stock level. |

The flow files, a README and screenshots are in [`backend/n8n`](backend/n8n).

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | ASP.NET Core (C#) |
| Authentication | ASP.NET Core Identity + JWT tokens |
| Database | SQL Server, hosted online on MonsterASP.NET so the whole team shares one database |
| Frontend | React with Vite, React Router, Formik and Yup, styled with Tailwind CSS |
| Automation | n8n |

**Why this stack**

- **We already know C#**, so the backend team can start building right away.
- **Security is built in.** ASP.NET Core has built-in authentication and role-based authorization, which suits a system holding sensitive medical records. Users log in with **JWT tokens**, which our separate React frontend sends with every API request.
- **Modern and in demand.** These tools are widely used in industry.

## Project Structure

Everything lives in this one repository.

```
hhms/
├── backend/      ASP.NET Core Web API
├── frontend/     React web app (Vite + React Router)
├── docs/         main documents, diagrams and earlier deliverables
└── README.md
```

**Backend:** one ASP.NET Core Web API project, organized by type of file. The API returns JSON only. Database rules are written with EF Core's Fluent API in `Data/Configurations/`, one class per entity, so the model classes stay clean.

Every request goes through three layers: the **controller** receives the request and sends the answer, the **service** applies the business rules, and the **repositories** read and write the database through a **Unit of Work**, which saves all changes of a request together. Users log in with a **JWT** that carries their role, so each endpoint can check who may use it.

```
backend/HHMS.Api/
├── Controllers/  one API controller per module (Patients, Appointments, ...)
├── Services/     business logic for each module
├── Data/         everything about data
│   ├── AppDbContext.cs   database context
│   ├── Models/           database entities (Patient, Doctor, Appointment, ...)
│   ├── DTOs/             request and response objects
│   ├── Repositories/     database access per entity, plus the Unit of Work
│   ├── Configurations/   database rules for each entity (keys, lengths, relationships)
│   └── Migrations/       database schema history
├── Middleware/   request pipeline steps (e.g. turning errors into a standard JSON answer)
└── Program.cs
```

## Database Design

Our SQL Server database has 14 main tables, plus the standard ASP.NET Core Identity tables for logins and roles. Every table has a `Guid` `Id` primary key, and columns ending in `Id` are foreign keys. In code, entity classes use a `Cls` prefix (e.g. `ClsPatient`) and enums an `En` prefix (e.g. `EnGender`).

| Group | Table | Columns |
|---|---|---|
| Persons | **Person** | Id, FirstName, LastName, NationalId, PassportNumber, Gender, DateOfBirth, Country, Governorate |
| | **PhoneNumber** | Id, Number, PersonId |
| | **ApplicationUser** | Id, Email, PasswordHash, UserType *(ASP.NET Core Identity)* |
| Roles | **Doctor** | Id, UserId, PersonId, DepartmentId, AppointmentDurationMinutes, Salary |
| | **Patient** | Id, UserId, PersonId, Allergies, ChronicDiseases, BloodType, PastSurgeries, FamilyHistory, RowVersion |
| | **Receptionist** | Id, PersonId, UserId, Salary |
| | **Pharmacist** | Id, PersonId, UserId, Salary |
| Hospital setup | **Department** | Id, Name, ConsultationFee |
| | **DoctorSchedule** | Id, DoctorId, DayOfWeek, StartTime, EndTime |
| Visits | **Appointment** | Id, DoctorId, PatientId, AppointmentDateTime, Status, Complaint, Diagnosis, Notes, RowVersion |
| | **Prescription** | Id, AppointmentId, AdditionalNotes, Status, CreatedAt, DispensedAt, PharmacistId, RowVersion |
| | **PrescriptionItem** | Id, PrescriptionId, MedicineId, Dosage, Quantity, DispensedMedicineId, DispensedQuantity |
| Pharmacy | **Medicine** | Id, Name, Price, Quantity, LowStockThreshold, RowVersion |
| Billing | **Receipt** | Id, AppointmentId, PaymentMethod, Amount, PaidAt, ReceptionistId |

![ERD](docs/diagrams/ERD.png)

Every table and column is explained in detail in [docs/deliverables/database-models.md](docs/deliverables/database-models.md).

**Key design decisions**

- **One `Person` table** holds personal details for everyone, and each role (doctor, patient, receptionist, pharmacist) links to it. `NationalId` or `PassportNumber` identifies a person, since many of our patients in Hurghada are tourists. A patient registered at reception may have neither, for example a child or a one-time visit.
- **Walk-in patients** have no login, so `Patient.UserId` is optional.
- **Medical history** has two parts: the patient's background (allergies, chronic diseases, blood type, past surgeries, family history) on `Patient`, and each visit's complaint, diagnosis and notes on its `Appointment`.
- **Doctor schedules** are stored as one row per working day, so each doctor can have different hours on different days.
- **One visit at a time:** a patient can't book two appointments that overlap, even with different doctors.
- **Concurrent updates:** `Patient`, `Appointment`, `Prescription` and `Medicine` have a `RowVersion` column. If two users edit the same record at the same time, the second save is rejected instead of silently overwriting the first.
- **Billing:** each department has a consultation fee. The amount is copied into the `Receipt` at payment time, so old receipts stay correct if the fee changes.
- **Pharmacy stock:** dispensing a prescription lowers `Medicine.Quantity` by what is actually given. A medicine below `LowStockThreshold` is marked on the stock page, and n8n emails the pharmacy the list of low medicines every morning at 08:00. Expiry dates are not tracked: the pharmacist removes expired boxes by hand and corrects the quantity, so `Quantity` is always the usable stock.
- **Short stock:** when a medicine is short, the pharmacist gives what is in stock, a substitute, or nothing for that item. Each item records what was given (`DispensedMedicineId`, `DispensedQuantity`), the prescription is closed as dispensed, and the patient buys the rest from another pharmacy. HHMS does not follow up on the missing part.

## How We Work

- **Agile:** one-week sprints on our public [Trello board](https://trello.com/b/mb3fqB6Y), with sprint planning, stand-ups, a sprint review and a retrospective each week. See the [Agile Plan](#agile-plan).
- **Backend:** we assign backend tasks as the project progresses.
- **Frontend:** one designer builds the staff screens and the other builds the patient portal.
- **Automation:** Marwan Saber builds the n8n workflows.
- **Testing:** Omar Essam and Ahmed Gamal test each feature as it's finished, report bugs, and track our progress.
- Credit for every finished task is recorded in the [Contributions](#contributions) table below.

## Course Deliverables

| Deliverable | Due | Document |
|---|---|---|
| Project proposal | October 11, 2026 | [PDF](docs/deliverables/Proposal.pdf) · [Word](docs/deliverables/Proposal.docx) |
| Project management plan | October 11, 2026 | [PDF](docs/deliverables/Project%20Plan.pdf) · [Word](docs/deliverables/Project%20Plan.docx) |
| System requirements | November 30, 2026 | [PDF](docs/SRS.pdf) · [Word](docs/SRS.docx) |
| System design | December 6, 2026 | [PDF](docs/deliverables/System%20Design.pdf) · [Word](docs/deliverables/System%20Design.docx) |
| Implementation and user manual | December 6, 2026 | User manual: [PDF](docs/User%20Manual.pdf) · [Word](docs/User%20Manual.docx) · System testing: [PDF](docs/System%20Testing.pdf) · [Word](docs/System%20Testing.docx) |
| Demonstration and presentation | December 7, 2026 | To come |

The main diagrams are in [docs/diagrams](docs/diagrams), each as a picture and a draw.io source: the context model, four use case diagrams (one each for the patient, receptionist, doctor and pharmacist), an activity model of a patient's visit from booking to medicine, a sequence diagram for booking an appointment, and the ERD with every table and column. The page-by-page API specification is in [docs/deliverables/API Spec.md](docs/deliverables/API%20Spec.md).

## Timeline

A weekly plan from project start to final delivery on **December 6, 2026**, when everything must be working. New features stop on **December 5**; December 6 is reserved for testing and bug fixes, and the project is presented on **December 7**.

| Week | Dates | Backend | Frontend | Testing |
|---|---|---|---|---|
| 1 | Sep 28 – Oct 4 | Data models, database schema, configuration | Color palette, fonts, app identity | Set up progress tracking (Trello board ✅) |
| 2 | Oct 5 – 11 | Accounts, login, roles | Login and sign-up screens | Test login and roles |
| 3 | Oct 12 – 18 | Admin: staff, departments, doctors' hours | Admin screens | Test the previous week's features |
| 4 | Oct 19 – 25 | Patients: sign-up, profile, walk-ins, search | Patient profile and reception screens | Test the previous week's features |
| 5 | Oct 26 – Nov 1 | Appointments: booking and cancellation | Booking screens | Test the previous week's features |
| 6 | Nov 2 – 8 | Doctor schedule, check-in | Doctor schedule screen | Test the previous week's features |
| 7 | Nov 9 – 15 | Medical history | Medical history screens | Test the previous week's features |
| 8 | Nov 16 – 22 | Prescriptions | Prescription screens | Test the previous week's features |
| 9 | Nov 23 – 29 | Pharmacy: queue, dispensing, stock | Pharmacy screens | Test the previous week's features |
| 10 | Nov 30 – Dec 4 | Core features: appointments, medical history, prescriptions, pharmacy, billing | Staff screens, connecting to the backend | Test cases for the main scenario |
| 11 | Dec 5 – 7 | **Feature freeze on Dec 5:** integration, bug fixes, demo and presentation rehearsal | | Full end-to-end test |

## Agile Plan

Every planned task lives on our public Trello board.

| | |
|---|---|
| **Board** | [HHMS](https://trello.com/b/mb3fqB6Y) |
| **Workspace** | [HHMS](https://trello.com/w/hhms1) |
| **Visibility** | Public: anyone with the link can view it |
| **Sprint length** | 1 week (Monday – Sunday) |
| **Sprints** | 11, from Sep 28 to Dec 6, 2026 (feature freeze Dec 5) |
| **Cards** | 69 planned tasks |

### Board Setup

#### Lists

| List | Meaning |
|---|---|
| **Backlog** | Every planned task that isn't in the current sprint |
| **Sprint** | Tasks picked for this week |
| **In Progress** | Someone is working on it right now |
| **Testing** | Finished by the developer, waiting for the testers (Omar Essam, Ahmed Gamal) |
| **Done** | Tested and working |

A card only moves to **Done** after it passes testing. If a test fails, the card goes back to **In Progress** and a red `Bug` card is added.

#### Card Format

Every card title starts with its sprint and module, e.g. **S4 · Patients — Walk-in patient registration**.

- **Due date:** the last day of the card's sprint.
- **Members:** the person working on the card is assigned to it.

#### Labels

We use labels to show which team a card belongs to.

| Color | Label | Why this color |
|---|---|---|
| 🟩 Green | `Backend` | Like green terminal text: the "engine room" |
| 🟦 Blue | `Frontend` | The most common UI color: what users see |
| 🟨 Yellow | `Testing` | Caution: "check this" |
| 🟪 Purple | `n8n` | Automation stands apart from normal coding |
| ⬛ Black | `Team` | Neutral: belongs to everyone |
| 🟥 Red | `Bug` | Error: a problem found during testing |

### How a Card Moves

1. **Sprint planning:** the card moves from **Backlog** to **Sprint** and gets assigned.
2. **Work starts:** the assigned member moves it to **In Progress**.
3. **Work finishes:** it moves to **Testing**.
4. **Testing:** the testers try it. If it passes, it moves to **Done**. If it fails, it goes back to **In Progress** and a `Bug` card is added.
5. **Sprint review:** every card in **Done** is added to the [Contributions](#contributions) table.

### Weekly Routine

| When | Meeting | What happens |
|---|---|---|
| Start of the week | **Sprint planning** | We move this week's cards from Backlog to Sprint and assign each one |
| During the week | **Stand-ups** | Short check-ins: what I did, what I'll do next, anything blocking me |
| End of the week | **Sprint review** | We show what is done and add finished tasks to the Contributions table |
| End of the week | **Retrospective** | What went well, what didn't, and what we change next week |

### Backlog by Sprint

These are the cards on our board, grouped by sprint. They follow our [timeline](#timeline). Click a sprint to open it.

<details>
<summary><b>Sprint 1 · Sep 28 – Oct 4</b> (7 cards)</summary>

| Card | Label |
|---|---|
| S1 · Setup — Design the data models | 🟩 Backend |
| S1 · Setup — Design the database schema | 🟩 Backend |
| S1 · Setup — Set up the project and its configuration | 🟩 Backend |
| S1 · Setup — Choose the color palette | 🟦 Frontend |
| S1 · Setup — Choose the fonts | 🟦 Frontend |
| S1 · Setup — Create the app identity (name, logo, look and feel) | 🟦 Frontend |
| S1 · Setup — Set up the Trello board and progress tracking | 🟨 Testing |

</details>

<details>
<summary><b>Sprint 2 · Oct 5 – 11</b> (5 cards)</summary>

| Card | Label |
|---|---|
| S2 · Auth — Account registration and login | 🟩 Backend |
| S2 · Auth — User roles and permissions | 🟩 Backend |
| S2 · Auth — Login screen | 🟦 Frontend |
| S2 · Auth — Sign-up screen | 🟦 Frontend |
| S2 · Auth — Test login, sign-up and role permissions | 🟨 Testing |

</details>

<details>
<summary><b>Sprint 3 · Oct 12 – 18</b> (5 cards)</summary>

| Card | Label |
|---|---|
| S3 · Admin — Manage staff accounts | 🟩 Backend |
| S3 · Admin — Manage departments | 🟩 Backend |
| S3 · Admin — Set doctors' working hours | 🟩 Backend |
| S3 · Admin — Admin screens (staff, departments, working hours) | 🟦 Frontend |
| S3 · Admin — Test the admin features | 🟨 Testing |

</details>

<details>
<summary><b>Sprint 4 · Oct 19 – 25</b> (6 cards)</summary>

| Card | Label |
|---|---|
| S4 · Patients — Patient sign-up and profile | 🟩 Backend |
| S4 · Patients — Walk-in patient registration | 🟩 Backend |
| S4 · Patients — Patient search (contact details only) | 🟩 Backend |
| S4 · Patients — Patient profile screen | 🟦 Frontend |
| S4 · Patients — Reception screens (registration, search) | 🟦 Frontend |
| S4 · Patients — Test the patient features | 🟨 Testing |

</details>

<details>
<summary><b>Sprint 5 · Oct 26 – Nov 1</b> (5 cards)</summary>

| Card | Label |
|---|---|
| S5 · Appointments — Book an appointment | 🟩 Backend |
| S5 · Appointments — Cancel an appointment | 🟩 Backend |
| S5 · Appointments — Booking screen for patients | 🟦 Frontend |
| S5 · Appointments — Booking screen for receptionists | 🟦 Frontend |
| S5 · Appointments — Test booking and cancellation | 🟨 Testing |

</details>

<details>
<summary><b>Sprint 6 · Nov 2 – 8</b> (5 cards)</summary>

| Card | Label |
|---|---|
| S6 · Appointments — Doctor's appointment schedule | 🟩 Backend |
| S6 · Appointments — Patient check-in | 🟩 Backend |
| S6 · Appointments — Doctor schedule screen | 🟦 Frontend |
| S6 · Appointments — Check-in screen | 🟦 Frontend |
| S6 · Appointments — Test the schedule and check-in | 🟨 Testing |

</details>

<details>
<summary><b>Sprint 7 · Nov 9 – 15</b> (6 cards)</summary>

| Card | Label |
|---|---|
| S7 · Medical History — Doctors add diagnoses and visit notes | 🟩 Backend |
| S7 · Medical History — Doctors see only their own patients' history | 🟩 Backend |
| S7 · Medical History — Patients view their own history | 🟩 Backend |
| S7 · Medical History — Medical history screen for doctors | 🟦 Frontend |
| S7 · Medical History — Medical history screen for patients | 🟦 Frontend |
| S7 · Medical History — Test medical history and access rules | 🟨 Testing |

</details>

<details>
<summary><b>Sprint 8 · Nov 16 – 22</b> (5 cards)</summary>

| Card | Label |
|---|---|
| S8 · Prescriptions — Doctors write prescriptions | 🟩 Backend |
| S8 · Prescriptions — Patients view their own prescriptions | 🟩 Backend |
| S8 · Prescriptions — Prescription screen for doctors | 🟦 Frontend |
| S8 · Prescriptions — Prescriptions screen for patients | 🟦 Frontend |
| S8 · Prescriptions — Test prescriptions | 🟨 Testing |

</details>

<details>
<summary><b>Sprint 9 · Nov 23 – 29</b> (5 cards)</summary>

| Card | Label |
|---|---|
| S9 · Pharmacy — Prescriptions waiting to be filled | 🟩 Backend |
| S9 · Pharmacy — Dispense medication and update stock | 🟩 Backend |
| S9 · Pharmacy — Manage medicine stock | 🟩 Backend |
| S9 · Pharmacy — Pharmacy screens (queue, dispensing, stock) | 🟦 Frontend |
| S9 · Pharmacy — Test the pharmacy features | 🟨 Testing |

</details>

<details>
<summary><b>Sprint 10 · Nov 30 – Dec 6</b> (9 cards)</summary>

| Card | Label |
|---|---|
| S10 · Automation — Appointment reminders | 🟪 n8n |
| S10 · Automation — Booking and cancellation confirmations | 🟪 n8n |
| S10 · Automation — Low-stock alerts to the pharmacist | 🟪 n8n |
| S10 · Polish — Polish the screens and make them responsive | 🟦 Frontend |
| S10 · Catch-up — Finish unfinished backend cards | 🟩 Backend |
| S10 · Automation — Test the automations | 🟨 Testing |
| S10 · Billing — Record appointment payments and receipts | 🟩 Backend |
| S10 · Billing — Payment screen for receptionists and receipts screen for patients | 🟦 Frontend |
| S10 · Billing — Test billing | 🟨 Testing |

</details>

<details>
<summary><b>Sprint 11 · Dec 7 – 11</b> (3 cards)</summary>

| Card | Label |
|---|---|
| S11 · Integration — Frontend and backend working together end to end | 🟩 Backend · 🟦 Frontend |
| S11 · Catch-up — Finish unfinished cards | 🟩 Backend · 🟦 Frontend |
| S11 · Integration — Full end-to-end test of every role | 🟨 Testing |

</details>

<details>
<summary><b>Sprint 12 · Dec 12 – 18 (no new features)</b> (4 cards)</summary>

| Card | Label |
|---|---|
| S12 · Bugs — Fix the reported bugs (no new features) | 🟩 Backend · 🟦 Frontend · 🟥 Bug |
| S12 · Bugs — Retest the fixed bugs | 🟨 Testing · 🟥 Bug |
| S12 · Demo — Prepare the demo script | 🟨 Testing |
| S12 · Demo — Prepare the presentation | ⬛ Team |

</details>

<details>
<summary><b>Sprint 13 · Dec 19 – 25 (no new features)</b> (4 cards)</summary>

| Card | Label |
|---|---|
| S13 · Bugs — Final bug fixes (no new features) | 🟩 Backend · 🟦 Frontend · 🟥 Bug |
| S13 · Testing — Final full test | 🟨 Testing |
| S13 · Demo — Demo rehearsal | ⬛ Team |
| S13 · Docs — Final README and documentation update | ⬛ Team |

</details>

## Contributions

Each task is dated by the sprint it was planned for in our [timeline](#timeline).

| Task | Done by | Date |
|---|---|---|
| Project planning (scope, roles, features, timeline, tech stack) | Whole team | Sep 28, 2026 |
| Agile plan and Trello board setup | Whole team | Sep 30, 2026 |
| Project structure | Whole team | Oct 2, 2026 |
| Model skeletons, enums, Identity user and `AppDbContext` | Moamen Mahmoud | Oct 3–4, 2026 |
| Doctor and DoctorSchedule models and configurations | Moamen Mahmoud | Oct 4, 2026 |
| Person, PhoneNumber, Patient, Receptionist and Pharmacist models and configurations | Marwan Saber | Oct 3–5, 2026 |
| Medicine model; Receipt and PrescriptionItem models and configurations | Mohammed Ali | Oct 3–4, 2026 |
| Appointment, Prescription and Department models and configurations; Medicine configuration | Seif Ahmed | Oct 3–5, 2026 |
| Initial database migration (20 tables on SQL Server) | Seif Ahmed | Oct 5, 2026 |
| Code reviews and merging (pull requests #1–#6) | Seif Ahmed, Moamen Mahmoud | Oct 3–5, 2026 |
| Prescription creation date (`CreatedAt`) with its migration; updated a vulnerable security package | Seif Ahmed | Nov 27, 2026 |
| System requirements document | Whole team | Nov 30, 2026 |
| System design document | Whole team | Dec 2, 2026 |
| User manual: installation, getting started and each role's main tasks, with screenshots | Whole team | Dec 7, 2026 |
| Accounts and login with JWT (sign-up, login, password change); repository, service and error-handling layers | Seif Ahmed | Oct 11, 2026 |
| Demo data loaded on first start: departments, staff accounts, doctors' working hours, medicines and a demo patient | Seif Ahmed | Nov 29, 2026 |
| Staff management for the admin: list, open, create, edit, deactivate and reactivate staff accounts, and reset their passwords | Seif Ahmed | Oct 18, 2026 |
| Bug fixes: enum values accepted only by name (in request bodies and URL filters), a medicine's expiry date required, and the `People` set renamed to `Persons` to match its table | Seif Ahmed | Dec 7, 2026 |
| Scope change: medicine expiry dates removed from the database, the API, the pharmacy and doctor screens, the n8n stock email and the documents; the stock count is treated as usable | Seif Ahmed | Dec 7, 2026 |
| API & Page Specification: the endpoints and pages for every role | Patrick Hany | Oct 12, 2026 |
| First version of the web app: login, sign-up and the patient portal (booking, appointments, medical history, prescriptions, receipts, profile) | Patrick Hany | Dec 4, 2026 |
| Admin screens: staff, departments, doctors' working hours and patient records | Patrick Hany | Oct 18, 2026 |
| Reception screens: patient search, walk-in registration, contact edits, booking for a patient, check-in and payment | Patrick Hany | Dec 4, 2026 |
| Doctor screens: day schedule, patient medical history and visit, prescriptions | Patrick Hany | Nov 22, 2026 |
| Pharmacy screens: prescription queue, dispensing and medicine stock | Patrick Hany | Nov 29, 2026 |
| Patient portal rebuilt with React Router, Formik and Yup and connected to the backend, with prescription printing | Mohammed Hany | Dec 4, 2026 |
| Frontend branches merged: one login session and error handling for all pages, the real API by default, and country and governorate lists that match the API | Seif Ahmed | Dec 7, 2026 |
| Frontend fixes from the deployment branch: load errors with Retry (staff editing, booking, medicine search, low-stock banner, filters), field errors when a doctor saves the medical background, the governorate only for Egypt, and phone number checks | Mohammed Hany, Seif Ahmed | Dec 7, 2026 |
| Short stock: partial dispensing and substitutes, with what was given saved on each prescription item (database, API, pharmacy, doctor and patient screens, documents) | Seif Ahmed | Dec 7, 2026 |
| Hosting: the web app and the API at one address on MonsterASP (hhms.runasp.net), with a one-step deploy script | Seif Ahmed | Dec 7, 2026 |
| Interface fixes: medicine names on a new prescription, 10 rows per page in every list table, the footer at the bottom of short pages, the user menu closing on an outside click, aligned admin filters | Seif Ahmed | Dec 7, 2026 |
| Phone numbers in one format with a country code list, 14-digit national IDs, the ID optional for walk-in patients, wider booking steps and the app icon | Seif Ahmed | Dec 7, 2026 |
| Booking: a patient can't hold two overlapping appointments; the walk-in form uses the full page width; the System Design follows the required section order | Seif Ahmed | Dec 7, 2026 |
| Full-width booking confirmation and patient profile; the deploy script passes the n8n webhook address to the hosted site | Seif Ahmed | Dec 7, 2026 |
| My appointments: latest date first, with status and paid/unpaid filters; the login form centered in its card | Seif Ahmed | Dec 7, 2026 |
| Dropdowns: the arrow sits inside the field, the open list uses the site's colours, and filters keep a fixed width | Seif Ahmed | Dec 7, 2026 |
| Date fields open a calendar in the site's style; password fields have a show/hide button; receipts and prescriptions print whole at the top of the page | Seif Ahmed | Dec 7, 2026 |
| Time fields open an hour and minute picker in the site's style; scrollbars hidden in small lists; the hand cursor on every button; the low-stock threshold spans the medicine form | Seif Ahmed | Dec 7, 2026 |
| Full test run (all 54 API endpoints and system tests T1–T11) and its fixes: status badges at reception check-in, /doctor and /pharmacy open their first page, refused requests are not retried; the spec allows a substitute in any amount its stock allows | Seif Ahmed | Dec 7, 2026 |
| User manual rebuilt on the user manual template: a short guide (7 pages) with a Team Zanussi cover, new screenshots and support contacts | Seif Ahmed | Dec 7, 2026 |
| System testing document: 12 tests through the web app, each with its screenshot, including the daily low-stock email; the user manual with more detail; the user manual, system requirements and system testing in the docs folder | Seif Ahmed | Dec 7, 2026 |
| System requirements and system design match the live system: WhatsApp messages, the daily low-stock email, the feedback request (AUT-06), the public website and the reused parts; docs folder holds only the three main documents and the main diagrams, with older files in docs/deliverables | Seif Ahmed | Dec 7, 2026 |
| System requirements version 2.0 on the IEEE 830 template: use cases, requirement tracing, three dependency diagrams, the deleted requirements and the original requirements with line numbers | Seif Ahmed | Dec 7, 2026 |
| Main diagrams redrawn: context model, a use case diagram for each of the patient, receptionist, doctor and pharmacist, an activity model of a patient's visit, a sequence diagram for booking and a detailed ERD; short file names for the documents and diagrams; README updated and unused files removed | Seif Ahmed | Dec 7, 2026 |
