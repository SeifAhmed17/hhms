# HHMS API & Page Specification

Version 1.4 · Dec 6, 2026 · For the backend and frontend teams

This document lists every page of the HHMS web app, what each page does, what information it needs, and which API endpoint serves it. It follows the sprint order on the Trello board. Version 1.4 matches the backend as built. The test server is live at `https://hhms.runasp.net`, which serves the web app and the API under `/api/v1`, with Swagger UI at `https://hhms.runasp.net/swagger` (log in with a demo account, press Authorize and paste the token). A local backend serves the same pages at `/swagger`, and the OpenAPI description at `/openapi/v1.json`, which Postman can import.

## Changes in 1.4

- Short stock no longer blocks a prescription. `POST /prescriptions/{id}/dispense` takes an optional `items` list: for each prescription item, the medicine given (the prescribed one or a substitute) and how much, `0` for nothing. The prescription is then `Dispensed`, and the patient buys the rest elsewhere.
- The test server moved to `https://hhms.runasp.net`. The web app and the API share this one address, so the app needs no CORS setup.
- Prescription items add `dispensedMedicineId`, `dispensedMedicineName` and `dispensedQuantity`: what the pharmacy gave.
- The dispense page lets the pharmacist give less, pick a substitute, or mark an item as not available. The doctor's and the patient's prescription views show what was given.
- Phone numbers are saved in one format, `+<country code><number>`, for example `+201001234567`. The forms have a country code list next to each number, and a leading `0` typed before an Egyptian number is dropped. Numbers already saved were converted.
- `nationalId` must be exactly 14 digits.
- A patient registered or edited at reception (or by the admin) may have no national ID or passport, for example a child or a one-time visit. Sign-up and staff accounts still need one.
- A patient can't hold two appointments at the same time, even with different doctors. `POST /appointments` returns `409` ("Overlapping appointment") when the new visit overlaps a `Booked` or `CheckedIn` one; the message names that doctor and time.
- `GET /appointments/mine` takes an `isPaid` filter and always lists the latest date first; the upcoming tab used to list the soonest first. My appointments has status and paid/unpaid filters.

## Changes in 1.3

- Medicines have no expiry date. `expiryDate` and `isExpired` are gone from the medicine shape, from `POST` and `PUT /medicines`, and from prescription items. HHMS treats every unit in stock as usable: the pharmacist removes expired boxes by hand and corrects the quantity on the stock page.
- Dispensing is refused only when a medicine is short (`422`).

## Changes in 1.2

- New admin patient panel (section 3): `GET /admin/patients` (with the login email and account status), `GET` and `PUT /admin/patients/{id}`, and `POST /admin/patients/{id}/deactivate` and `/activate`. A patient record and its login account are separate: deactivating blocks the login only, and a walk-in has no account.
- New enum `AccountStatus`.
- A deactivated patient gets the same `401` "Account deactivated" as a deactivated staff member.
- Swagger UI on the live test server and on a local backend.
- Not in this release: the admin resetting a patient's password, recovering a forgotten password, and deleting a patient.

## Changes in 1.1

- Appointment status `Scheduled` is now `Booked`.
- `country` and `governorate` take fixed names (section 1). Free text such as "Red Sea" gets `400`.
- Walk-ins get a patient record without an account. `POST /patients` takes no email and returns no `temporaryPassword`. A later online sign-up with the same national ID or passport joins that record.
- `mustChangePassword` is gone. Only patients change their own password; the admin resets staff passwords.
- The Payments page is gone. Pay is a button on the check-in page.
- Not in this release: `GET /doctors/me/patients` and the My patients page, `POST /medicines/{id}/restock`, `DELETE /medicines/{id}`, n8n appointment reminders.
- Status codes, sort orders, the full staff and patient records and the dispense `422` shape now match the built API.

## 1. Conventions

| Topic | Rule |
| --- | --- |
| Base URL | `/api/v1`, JSON only, camelCase property names |
| Auth | `Authorization: Bearer <jwt>` on every request except register and login. The token carries `sub` (the account id), `email`, `role`, `name` and `profileId` (the patient, doctor, receptionist or pharmacist record; the admin has none). "Mine" endpoints and ownership checks use the token, never an id sent by the client. |
| Ids and dates | Ids are GUIDs. Date-times are ISO 8601 UTC (`2026-11-02T09:30:00Z`). Dates are `yyyy-MM-dd`: dates of birth and day filters such as `?date=`. A day filter means that day in hospital time (Africa/Cairo). Schedule times are `HH:mm` in hospital time. The frontend converts date-times to local time for display. |
| Enums | Sent and received as the names listed below, never as numbers. |
| Lists | Paged with `?page=1&pageSize=20` (`pageSize` up to 100), returned as `{ items, page, pageSize, totalCount }`. |
| Errors | ASP.NET `ProblemDetails` JSON with `title` and `detail`. `400` validation (with an `errors` map per field), `401` not logged in, wrong login or deactivated account, `403` wrong role or not your record, `404` not found, `409` conflict (slot taken, stale `rowVersion`, duplicate), `422` business rule broken. Some errors carry an extra field, named in the endpoint's row. |
| Concurrent edits | Records with `RowVersion` return `rowVersion` (base64 string). The client sends it back unchanged on every update. A stale value gets `409`; the UI reloads the record and tells the user someone else changed it. A patient has one `rowVersion` for contact details and medical background together, so a change to either makes the other's copy stale. |
| Person fields | Shared block used in many bodies: `firstName, lastName, nationalId, passportNumber, gender, dateOfBirth, country, governorate?, phoneNumbers[]`. Either `nationalId` or `passportNumber` is required (tourists use passport), except on the patient bodies of `POST /patients`, `PUT /patients/{id}` and `PUT /admin/patients/{id}`, where both may be left out. `nationalId` is exactly 14 digits. At least one phone. Phones are saved as `+<country code><number>`: an Egyptian number has 10 digits after `+20` (9 for a landline), and other numbers have 7 to 15 digits in all. A local Egyptian number such as `01001234567` is accepted and saved as `+201001234567`. `dateOfBirth` can't be in the future. |
| Passwords | At least 8 characters, with an uppercase letter, a lowercase letter and a digit. Breaking the rule gets `400` on the password field. |
| Medical data | Never included in any response to a Receptionist. |

**Enums:** Gender: `Male`, `Female`. BloodType: `APositive`, `ANegative`, `BPositive`, `BNegative`, `ABPositive`, `ABNegative`, `OPositive`, `ONegative`. AppointmentStatus: `Booked`, `CheckedIn`, `Completed`, `Cancelled`. PrescriptionStatus: `Pending`, `Dispensed`. PaymentMethod: `Cash`, `Card`. AccountStatus: `Active`, `Deactivated`, `NoAccount`. Role: `Patient`, `Doctor`, `Receptionist`, `Pharmacist`, `Admin`. DayOfWeek: .NET names (`Saturday` ... `Friday`).

**Country:** `Egypt`, `Iraq`, `Jordan`, `Kuwait`, `Lebanon`, `Libya`, `Mauritania`, `Morocco`, `Oman`, `Palestine`, `Qatar`, `SaudiArabia`, `France`, `Germany`, `UnitedKingdom`, `Italy`, `UnitedStates`, `Canada`, `Brazil`, `Mexico`, `Japan`, `China`, `India`, `Pakistan`.

**Governorate** (optional): `Cairo`, `Giza`, `Alexandria`, `Qalyubia`, `Monufia`, `Gharbia`, `KafrElSheikh`, `Dakahlia`, `Damietta`, `Sharqia`, `Beheira`, `Ismailia`, `PortSaid`, `Suez`, `Fayoum`, `BeniSuef`, `Minya`, `Assiut`, `Sohag`, `Qena`, `Luxor`, `Aswan`, `RedSea`, `NewValley`, `Matrouh`, `NorthSinai`, `SouthSinai`.

Forms use dropdowns for country and governorate that send these exact names.

## 2. Auth (Sprint 2)

### Pages

| Page | Who | What it does | Info it needs |
| --- | --- | --- | --- |
| Login `/login` | Everyone | Signs in, then redirects by role: patient → `/portal`, doctor → `/doctor/schedule`, receptionist → `/reception/checkin`, pharmacist → `/pharmacy/queue`, admin → `/admin/staff` | email, password |
| Sign-up `/signup` | Public (patients) | Patient creates their own account and patient record | email, password + confirmation, Person fields (at least one phone) |
| Change password `/change-password` | Patient | Changes the patient's own password | current password, new password + confirmation |

### Endpoints

| Endpoint | Roles | Request | Response and rules |
| --- | --- | --- | --- |
| `POST /auth/register` | Public | `email, password` + Person fields | `201` with no body; the patient then logs in. Creates the account (Patient role), Person and Patient together. If the national ID or passport belongs to a walk-in patient with no account yet, the account joins that record instead of creating a duplicate. `409` if the email already has an account, the ID already has an account, or the ID belongs to a staff member. |
| `POST /auth/login` | Public | `email, password` | `{ token, expiresAt, user: { id, email, role, displayName, profileId } }`. `displayName` is the full name (doctors get "Dr." in front; the admin is "Administrator"). `profileId` is null for the admin. `401` on bad credentials, same message for wrong email or password. `401` "Account deactivated" for a deactivated account (staff, or a patient the admin deactivated). |
| `GET /auth/me` | Any | none | The same `user` object; used on page reload to restore the session. |
| `POST /auth/change-password` | Patient | `currentPassword, newPassword` | `204`. `400` on `currentPassword` if it is wrong, on `newPassword` if it breaks the password rule. Staff get `403`; the admin resets their passwords (section 3). |

Logout is client-side (delete the token). The token is a single JWT that lasts 8 hours, with no refresh token. Deactivating an account blocks new logins; a token already issued keeps working until it expires.

## 3. Admin (Sprint 3)

### Pages

| Page | Who | What it does | Info it needs |
| --- | --- | --- | --- |
| Staff `/admin/staff` | Admin | Lists staff with filters; create, edit, deactivate, reactivate, reset password | Table shows name, role, department, email, phones, salary, active status. Create form: role (Doctor/Receptionist/Pharmacist), email, first password, Person fields, salary; doctors also need department and appointment duration in minutes. Edit uses the same form without role and password. If deactivating a doctor or changing their appointment duration is refused, shows the list of upcoming appointments. |
| Departments `/admin/departments` | Admin | List, add, edit, delete departments | name, consultation fee |
| Patients `/admin/patients` | Admin | Search all patients and filter by account status | Table shows name, email, account status, ID/passport, phones, date of birth. Search box (name, email, phone, national ID or passport) and a status filter (Active, Deactivated, No account). No medical data. |
| Patient detail `/admin/patients/[id]` | Admin | Edit contact details and the login email, deactivate or reactivate the login, read the medical history | Person fields; email and the Deactivate/Activate button only when the patient has an account. Medical history read-only, from `GET /patients/{id}/medical-history` (section 6). No password reset. |
| Working hours `/admin/doctors/[id]/schedule` | Admin | Weekly grid for one doctor: per day on/off plus start and end time, saved in one click | doctor id; up to 7 rows of day, start, end. If the save is rejected, shows the list of conflicting appointments. |

### Endpoints

| Endpoint | Roles | Request | Response and rules |
| --- | --- | --- | --- |
| `GET /admin/staff?role=&departmentId=&search=&page=&pageSize=` | Admin | query only | Paged `{ id, role, fullName, email, departmentName, phoneNumbers, salary, isActive }`, sorted by name. `search` matches name or email. `departmentName` is null for non-doctors. |
| `GET /admin/staff/{id}` | Admin | none | `{ id, role, email, firstName, lastName, nationalId, passportNumber, gender, dateOfBirth, country, governorate, phoneNumbers, salary, departmentId, appointmentDurationMinutes, isActive }`. `departmentId` and `appointmentDurationMinutes` are null for non-doctors. For doctors, this id is the same doctor id used in `/doctors/{id}`. |
| `POST /admin/staff` | Admin | `role, email, password, salary` + Person fields; doctors also `departmentId, appointmentDurationMinutes` (5 to 240) | `201` with the full record. Creates the account, person and role row together. `role` must be Doctor, Receptionist or Pharmacist. `409` on duplicate email or national ID/passport. Working hours are set afterwards on the schedule page. |
| `PUT /admin/staff/{id}` | Admin | same as create without `role` and `password` | `200` with the full record. `409` on duplicate email or national ID/passport. Changing a doctor's `appointmentDurationMinutes` is refused with `409` while the doctor has upcoming booked or checked-in appointments; the error lists them in `appointments`. |
| `POST /admin/staff/{id}/deactivate`, `/activate` | Admin | none | `204`. Blocks or restores login (Identity lockout). Records stay because appointments reference them; no hard delete. Deactivating a doctor is refused with `409` while they have upcoming booked or checked-in appointments, listed in `appointments`. A deactivated doctor drops out of `GET /doctors` and has no free slots. |
| `POST /admin/staff/{id}/reset-password` | Admin | `newPassword` | `204`. `400` if it breaks the password rule. |
| `GET /admin/patients?search=&accountStatus=&page=&pageSize=` | Admin | query only | Paged `{ id, fullName, email, accountStatus, nationalId, passportNumber, gender, dateOfBirth, country, governorate, phoneNumbers }`, sorted by name. `search` matches name, email, national ID, passport or phone. `accountStatus` filters by `Active`, `Deactivated` or `NoAccount` (`400` for anything else). A walk-in without a login has `email: null` and `NoAccount`. No medical data. |
| `GET /admin/patients/{id}` | Admin | none | Person fields + `id, rowVersion, account`. `account` is `{ email, status }` with status `Active` or `Deactivated`, or null when the patient has no login. `404` if not found. |
| `PUT /admin/patients/{id}` | Admin | Person fields + `email?, rowVersion` | `200` with the same shape as `GET`. Leave `email` out (or null) to keep the login email. A new email is also the new login name, so the patient logs in with it from then on. The record and the email are saved together or not at all. `422` if an email is sent for a patient with no login; no account is created here. `409` if stale, if the email already has an account, or if the national ID or passport belongs to someone else (with `patientId`). |
| `POST /admin/patients/{id}/deactivate`, `/activate` | Admin | none | `204`. Blocks or restores the patient's login (Identity lockout), as for staff. The patient record, appointments, receipts and medical history don't change; booked appointments stay booked. Repeating the call for the current state also returns `204`. `422` if the patient has no login, `404` if not found. A token already issued keeps working until it expires. |
| `GET /departments` | Any logged in | none | `[{ id, name, consultationFee }]`, sorted by name; also used by the booking screens |
| `POST /departments` | Admin | `name, consultationFee` | `201` with the department. `409` if the name already exists. |
| `PUT /departments/{id}` | Admin | `name, consultationFee` | `200` with the department. `409` if the name already exists. |
| `DELETE /departments/{id}` | Admin | none | `204`. `409` if the department still has doctors. |
| `GET /doctors?departmentId=` | Any logged in | query only | `[{ id, fullName, departmentId, departmentName, consultationFee, appointmentDurationMinutes }]`, active doctors only, sorted by department then name. Never includes salary. |
| `GET /doctors/{id}/schedule` | Any logged in | none | `[{ dayOfWeek, startTime, endTime }]`, one row per working day |
| `PUT /doctors/{id}/schedule` | Admin | `[{ dayOfWeek, startTime, endTime }]` | `200` with the saved week. Replaces the whole week. One entry per day, end after start (`400` otherwise). Days not listed mean not working. Rejected with `409` if any future non-cancelled appointment falls on a day or time range that is being removed or shortened; the error lists those appointments in `appointments`. Only times with no bookings can be changed. |

## 4. Patients (Sprint 4)

### Pages

| Page | Who | What it does | Info it needs |
| --- | --- | --- | --- |
| My profile `/portal/profile` | Patient | View and edit own personal details | Editable: name, gender, date of birth, country, governorate, phones. National ID/passport shown read-only; changing it goes through reception. Medical background lives on the history page, not here. |
| Register walk-in `/reception/patients/new` | Receptionist | Creates a patient record for someone at the desk. No login account is made; if the patient later signs up online with the same national ID or passport, the account joins this record. The ID is optional (a child, a one-time visit); a record without one can't be joined by a later sign-up. | Person fields. If the ID already belongs to a patient, shows that patient and offers to open it. On save, offers "Book appointment". |
| Patient search `/reception/patients` | Receptionist | Search box (name, phone, national ID or passport) with a results table | Shows name, ID/passport, phones, date of birth. No medical data. Row actions: view/edit contact details, book appointment. |
| Patient contact detail `/reception/patients/[id]` | Receptionist | View and edit contact details | Person fields |

### Endpoints

| Endpoint | Roles | Request | Response and rules |
| --- | --- | --- | --- |
| `GET /patients/me` | Patient | none | Person fields + `email, id, rowVersion`. No medical data. |
| `PUT /patients/me` | Patient | `firstName, lastName, gender, dateOfBirth, country, governorate, phoneNumbers, rowVersion` | `200` with the profile. National ID and passport can't be changed here. `409` if stale. |
| `POST /patients` | Receptionist | Person fields | `201` with the contact-only record. Creates Person and Patient, with no account. `409` if the national ID or passport is already registered; the error body includes `patientId` (the existing patient, or null if the ID belongs to a staff member). |
| `GET /patients?search=&page=&pageSize=` | Receptionist, Admin | query only | Paged contact-only list, sorted by name. `search` matches name, national ID, passport or phone. A phone search works with or without the leading `0` or `+20`. |
| `GET /patients/{id}` | Receptionist, Admin | none | Contact-only record |
| `PUT /patients/{id}` | Receptionist | Person fields + `rowVersion` | `200` with the contact-only record. `409` if stale, or if the ID belongs to someone else (with `patientId`). |

Contact-only shape: `{ id, fullName, firstName, lastName, nationalId, passportNumber, gender, dateOfBirth, country, governorate, phoneNumbers[], rowVersion }`. The admin's patient pages use `/admin/patients` (section 3), which adds the login email and account status.

## 5. Appointments (Sprints 5 and 6)

### Pages

| Page | Who | What it does | Info it needs |
| --- | --- | --- | --- |
| Book `/portal/book` | Patient | Step flow: department → doctor → date → time slot → complaint → confirm | `departmentId`, `doctorId`, date, chosen slot, optional complaint. Shows doctor name, consultation fee and available slots. Ends on a confirmation screen (the WhatsApp message comes from n8n). |
| My appointments `/portal/appointments` | Patient | Upcoming and past tabs, latest date first; status and paid/unpaid filters; cancel button on booked ones | Date/time, doctor, department, status, paid or not |
| Book for patient `/reception/book` | Receptionist | Same flow, but first pick the patient by search or register a walk-in | Same as above plus `patientId` |
| Check-in `/reception/checkin` | Receptionist | Today's appointments with filter by doctor and search by patient name; Check in, Pay and Cancel buttons. Pay opens a dialog and then a printable receipt; payment can be taken before check-in. | Time, patient, doctor, status, paid or not. Pay needs the payment method (Cash/Card). |
| Doctor schedule `/doctor/schedule` | Doctor | Own appointments for a chosen day (defaults to today) in time order | Time, patient name, complaint, status. Each row links to `/doctor/patients/[patientId]/history?appointmentId=...`. |

### Endpoints

| Endpoint | Roles | Request | Response and rules |
| --- | --- | --- | --- |
| `GET /doctors/{id}/availability?date=yyyy-MM-dd` | Any logged in | query only | `{ date, slotMinutes, slots: [{ start, isAvailable }] }`. Slots come from the doctor's schedule for that weekday, stepped by `appointmentDurationMinutes`, minus non-cancelled appointments; past slots are unavailable. An empty list means the doctor doesn't work that day or is deactivated. `404` if the doctor doesn't exist. |
| `POST /appointments` | Patient, Receptionist | `doctorId, appointmentDateTime` (a slot start), `complaint?`, `patientId` (required for a Receptionist; for a Patient it comes from the token) | `201` AppointmentSummary with status `Booked`. `404` if the doctor or patient doesn't exist. `409` slot taken, or the patient already has a `Booked` or `CheckedIn` appointment that overlaps this one (any doctor). `422` not a valid slot, in the past, or the doctor is deactivated. Sends the `appointmentBooked` event to n8n (section 10). |
| `GET /appointments/mine?status=&isPaid=&from=&to=&page=&pageSize=` | Patient | query only | Paged AppointmentSummary. `from` and `to` are date-times; `isPaid` is `true` or `false`. Always latest date first, in both tabs. |
| `GET /appointments?date=&doctorId=&patientId=&status=&isPaid=&page=&pageSize=` | Receptionist, Admin | query only | Paged AppointmentSummary in time order, no diagnosis or notes |
| `GET /doctors/me/appointments?date=` (or `from`/`to`) | Doctor | query only | AppointmentSummary list (not paged) for the logged-in doctor, in time order. Dates are `yyyy-MM-dd`; with none given it returns today. |
| `GET /appointments/{id}` | Patient (own), Doctor (own), Receptionist, Admin | none | AppointmentSummary + `diagnosis, notes`. Those two are left out for the Receptionist. `403` for another patient's or doctor's appointment. |
| `POST /appointments/{id}/cancel` | Patient (own), Receptionist | `reason?, rowVersion` | `200` AppointmentSummary. Allowed at any time while the appointment is `Booked`; otherwise, or if stale, `409`. `reason` isn't stored; it only goes into the `appointmentCancelled` event to n8n. Receipts stay on record; refunds are handled outside the system. |
| `POST /appointments/{id}/check-in` | Receptionist | `rowVersion` | `200` AppointmentSummary. `Booked` → `CheckedIn`. `409` if not `Booked` or stale; `422` if today isn't the appointment's day. |

AppointmentSummary: `{ id, appointmentDateTime, status, complaint, isPaid, doctor: { id, fullName, departmentName }, patient: { id, fullName }, prescriptionId, rowVersion }`.

## 6. Medical history (Sprint 7)

A doctor can only open the history of patients who have (or had) an appointment with them. Patients see their own history read-only.

### Pages

| Page | Who | What it does | Info it needs |
| --- | --- | --- | --- |
| Patient history `/doctor/patients/[patientId]/history` | Doctor | Opened from the doctor's schedule. Top: background card (allergies, chronic diseases, blood type, past surgeries, family history), editable. Below: visit list, newest first. Opened from an appointment, it shows the visit editor for that appointment with complaint, diagnosis and notes, plus Save and Write prescription buttons. Saving a diagnosis marks the visit as completed. | Background fields; per visit: date, doctor, complaint, diagnosis, notes, status, prescription link |
| My history `/portal/history` | Patient | Same content as above, strictly read-only | Same data |

### Endpoints

| Endpoint | Roles | Request | Response and rules |
| --- | --- | --- | --- |
| `GET /patients/{id}/medical-history` | Doctor (own patients only), Admin | none | `{ patient: { id, fullName, dateOfBirth, gender }, background: { allergies, chronicDiseases, bloodType, pastSurgeries, familyHistory, rowVersion }, visits: [{ appointmentId, appointmentDateTime, doctorName, status, complaint, diagnosis, notes, prescriptionId, rowVersion }] }`, visits newest first. `403` if the doctor has no appointment with this patient. |
| `GET /patients/me/medical-history` | Patient | none | Same shape for the logged-in patient |
| `PUT /patients/{id}/background` | Doctor (own patients) | `allergies, chronicDiseases, bloodType, pastSurgeries, familyHistory, rowVersion` | `200` with the background. `403` if the doctor has no appointment with this patient; `409` if stale. |
| `PUT /appointments/{id}/visit` | Doctor (that appointment's doctor) | `complaint, diagnosis, notes, rowVersion` | `200` with the appointment, including diagnosis and notes. Allowed while `CheckedIn` or `Completed`, otherwise `422`. Saving a non-empty `diagnosis` moves a `CheckedIn` appointment to `Completed` in the same call. `403` for another doctor's appointment; `409` if stale. Each visit in the medical history carries the `appointmentId` and `rowVersion` this call needs. |

## 7. Prescriptions (Sprint 8)

One prescription per appointment. It starts as `Pending` and is filled later by the pharmacist.

### Pages

| Page | Who | What it does | Info it needs |
| --- | --- | --- | --- |
| Write prescription `/doctor/appointments/[id]/prescription` | Doctor | Search medicines and add rows; edit while still pending | Per item: medicine (search by name, shows in-stock indicator), dosage text, quantity; plus additional notes |
| My prescriptions `/portal/prescriptions` | Patient | List of own prescriptions with detail view | Date, doctor, items (medicine, dosage, quantity, and once dispensed what our pharmacy gave), status, dispensed date |

### Endpoints

| Endpoint | Roles | Request | Response and rules |
| --- | --- | --- | --- |
| `POST /appointments/{id}/prescription` | Doctor (that appointment's doctor) | `additionalNotes?, items: [{ medicineId, dosage, quantity }]` | `201` Prescription with status `Pending`. At least one item, no medicine twice, quantity greater than 0 (`400` otherwise); `404` for an unknown medicine. `403` for another doctor's appointment; `422` if the appointment is cancelled; `409` if it already has a prescription. |
| `PUT /prescriptions/{id}` | Doctor (author) | same body + `rowVersion` | `200`. Replaces the items. Only while `Pending`, otherwise `409`; `409` if stale. |
| `GET /prescriptions/{id}` | Patient (own), Doctor (author), Pharmacist, Admin | none | Prescription. `403` for anyone else's. |
| `GET /prescriptions/mine?page=&pageSize=` | Patient | query only | Paged Prescription list, newest first |
| `GET /medicines?search=&inStockOnly=` | Doctor, Pharmacist, Admin | query only | Paged medicine list (shape in section 8); used by the doctor's autocomplete. `inStockOnly` keeps medicines with quantity above 0. |

Prescription: `{ id, appointmentId, createdAt, status, additionalNotes, doctor: { id, fullName }, patient: { id, fullName }, items: [{ id, medicineId, medicineName, dosage, quantity, unitPrice, stockQuantity, dispensedMedicineId, dispensedMedicineName, dispensedQuantity }], dispensedAt, dispensedBy, rowVersion }`.

`stockQuantity` on each item is filled only for pharmacists (null for everyone else), so the dispense screen can show current stock. `dispensedMedicineId` and `dispensedMedicineName` are the medicine actually given (the prescribed one or a substitute) and `dispensedQuantity` how much; while pending, or when nothing was given here, they are null and `0`. `lowStockMedicines` appears only in the dispense response.

## 8. Pharmacy (Sprint 9)

### Pages

| Page | Who | What it does | Info it needs |
| --- | --- | --- | --- |
| Queue `/pharmacy/queue` | Pharmacist | Pending prescriptions, oldest first, with search by patient name; low-stock banner on top | Patient name, doctor, date, item count |
| Dispense `/pharmacy/prescriptions/[id]` | Pharmacist | Shows the items with current stock beside each. Per item the pharmacist gives the prescribed medicine, up to the prescribed quantity, or a substitute in any amount its stock allows, or marks it not available; a note lists what is not given in full. Once dispensed, shows what was given. | Prescription detail + current quantity per medicine + the medicine list for substitutes |
| Stock `/pharmacy/stock` | Pharmacist | Medicine table with search, low-stock filter, add and edit. Stock is corrected by editing the quantity. | name, price, quantity, low-stock threshold |

### Endpoints

| Endpoint | Roles | Request | Response and rules |
| --- | --- | --- | --- |
| `GET /prescriptions?status=Pending&search=&page=&pageSize=` | Pharmacist, Admin | query only | Paged Prescription list for the queue, oldest first. `search` matches the patient's name; `status` is optional. |
| `POST /prescriptions/{id}/dispense` | Pharmacist | `rowVersion, items?: [{ itemId, medicineId, quantity }]` | `200` with the dispensed Prescription. Leave `items` out to give every item in full. Otherwise send each item of the prescription exactly once (`400` if one is missing or repeated): `medicineId` is the prescribed medicine or a substitute, and `quantity` is how much is given, `0` for nothing (the patient gets it elsewhere). The prescribed medicine can be given up to the prescribed quantity (`400` above it); a substitute in any amount, limited only by its stock; `400` for a negative quantity; `404` for an unknown substitute. One transaction: saves what was given on each item, lowers each given medicine's `Quantity`, sets `Status=Dispensed`, `DispensedAt`, and the pharmacist from the token. The prescription is closed even if some items were given in part or not at all. `409` if stale or already dispensed. `422` if a medicine is short for what was asked, and nothing changes; `errors` is keyed by medicine name, each with its reasons, for example `{ "Paracetamol": ["Insufficient stock: requested 5, available 2."] }`. The response adds `lowStockMedicines: [...]`, every given medicine now below its threshold. Their `rowVersion` is from before the dispense, so reload the stock list before editing one. |
| `GET /medicines?search=&lowStockOnly=&inStockOnly=&page=&pageSize=` | Pharmacist, Admin (Doctor read-only) | query only | Paged `{ id, name, price, quantity, lowStockThreshold, isLowStock, rowVersion }`, sorted by name. Low stock means quantity below threshold. |
| `POST /medicines` | Pharmacist, Admin | `name, price, quantity, lowStockThreshold` | `201` with the medicine. `409` if the name already exists. |
| `PUT /medicines/{id}` | Pharmacist, Admin | same fields + `rowVersion` | `200` with the medicine. `409` if stale or the name already exists. |

Restocking and deleting medicines are not in this release.

## 9. Billing (Sprint 10)

The amount is the department's consultation fee at payment time, copied into the receipt. The client never sends an amount. Payment is taken from the Pay button on the check-in page (section 5).

### Pages

| Page | Who | What it does | Info it needs |
| --- | --- | --- | --- |
| My receipts `/portal/receipts` | Patient | List of own receipts with detail and print view | Date, doctor, department, method, amount |

### Endpoints

| Endpoint | Roles | Request | Response and rules |
| --- | --- | --- | --- |
| `POST /appointments/{id}/receipt` | Receptionist | `paymentMethod` | `201` Receipt. Allowed for `Booked`, `CheckedIn` or `Completed` appointments, so payment can come before check-in. The receptionist comes from the token. `409` if already paid; `422` if the appointment is cancelled. |
| `GET /receipts/{id}` | Receptionist, Patient (own), Admin | none | Receipt. `403` for another patient's. |
| `GET /receipts/mine?page=&pageSize=` | Patient | query only | Paged Receipt list, newest first |
| `GET /receipts?date=&patientId=&page=&pageSize=` | Receptionist, Admin | query only | Paged Receipt list, newest first |

Receipt: `{ id, appointmentId, patientName, doctorName, departmentName, appointmentDateTime, paymentMethod, amount, paidAt, receptionistName }`. Currency is EGP. The receipt print view is an HTML page printed from the browser.

## 10. Automation with n8n (Sprint 10)

The backend posts appointment events to an n8n webhook, and n8n sends the messages, so the backend doesn't send emails itself.

| Automation | How it gets its data |
| --- | --- |
| Booking and cancellation confirmations | After a successful `POST /appointments` or cancel, the backend posts `{ event, appointmentId, appointmentDateTime, doctorName, departmentName, patient: { fullName, email, phone }, reason }` to the webhook in `N8n:AppointmentWebhookUrl`. `event` is `appointmentBooked` or `appointmentCancelled`; `reason` is set only on a cancellation that gave one. The event is sent in the background after the response, so a failed webhook never fails the booking. n8n sends the message on WhatsApp to `phone`, so walk-in patients (email `null`) get it too. With no URL configured, nothing is sent. |

Appointment reminders are not in this release. Low stock has its own n8n workflow: every day at 08:00 it reads `dbo.Medicines` straight from the database and emails the pharmacy one list of the low medicines; it doesn't go through the API. The pharmacist also sees low stock in the dispense response and through the stock page's low-stock filter.

The webhook URL lives in backend configuration, never in the frontend.
