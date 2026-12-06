# HHMS n8n Automation Workflows

n8n workflows for the Hospital & Healthcare Management System (HHMS). They send appointment confirmations on WhatsApp, collect patient feedback after the visit, analyse it with AI, log it in Google Sheets, and email the admin when feedback is negative. A third workflow checks the pharmacy stock every morning and emails an alert for low-stock or soon-to-expire medicines.

## Workflows

| # | Workflow | File | Trigger | Services |
| :- | :--- | :--- | :--- | :--- |
| 1 | HHMS Booking and Feedback Request | `HHMS Booking and Feedback Request.json` | Webhook `POST /hhms-booking` | WhatsApp Business Cloud, Google Sheets |
| 2 | HHMS Feedback Reply Handler | `HHMS Feedback Reply Handler.json` | WhatsApp incoming message | Google Gemini, Google Sheets, Gmail, WhatsApp |
| 3 | HHMS Pharmacy Stock and Expiry Check | `HHMS Pharmacy Stock and Expiry Check.json` | Daily schedule at 08:00 | HHMS API, Gmail |

---

## 1. HHMS Booking and Feedback Request

![Booking and Feedback Request workflow](./booking-workflow.jpg)

The backend sends a `POST` to the webhook when an appointment is booked or cancelled.

1. **Booking Webhook** receives the request. The webhook answers through a response node.
2. **Prepare Booking Data** reads `fullName`, `phone` (digits only), `appointmentDateTime`, `appointmentId` and `event` from the request body.
3. **Is Booked Event** checks `event == "appointmentBooked"`.
   * **True (booked):**
     1. **Save Booking to Sheet** adds a row (`booking_id`, `Name`, `Phone`).
     2. **Send Booking Confirmation** sends a WhatsApp message with the appointment time and booking ID.
     3. **Respond OK** answers `200 {"ok": true}`.
     4. **Wait Until 1 Hour After Visit** pauses until the appointment time from the payload (the offset set in the node is 0 minutes).
     5. **Send Feedback Request** sends a WhatsApp message asking the patient to rate the visit from 1 to 5 and to mention any problem.
   * **False (any other event, such as a cancellation):**
     1. **Send Why is canceld** sends a WhatsApp message with the appointment ID and doctor name, asking why the patient cancelled.
     2. **Respond OK (Not Booked)** answers `200 {"ok": true}`.

### Sample payload

```json
{
  "event": "appointmentBooked",
  "appointmentId": "APT-1001",
  "appointmentDateTime": "2026-12-05T14:30:00Z",
  "doctorName": "Dr. Ahmed Mansour",
  "departmentName": "Cardiology",
  "patient": {
    "fullName": "Test Patient",
    "email": "patient@example.com",
    "phone": "+201000000000"
  }
}
```

* Use `appointmentBooked` for a new booking. Any other `event` value (for example `appointmentCancelled`) takes the cancellation branch.
* `appointmentDateTime` must be an ISO 8601 date-time with a timezone (for example `2026-12-05T14:30:00Z`).
* `phone` must be in international format.

---

## 2. HHMS Feedback Reply Handler

![Feedback Reply Handler workflow](./3-feedback-reply-handler.png)

1. **WhatsApp Reply Trigger** receives a patient message (sender number and text).
2. **AI Agent** (with the **Google Gemini Chat Model**) rates the message from 1 (very negative) to 5 (very positive) and returns JSON with `sentiment`, `rating` and `reason`. Ratings 3 to 5 are Positive, 1 to 2 are Negative.
3. **Get row(s) in sheet** reads the sheet row that matches the sender's `Phone`, so the patient's name and booking ID are available to the rest of the flow.
4. **Rating >= 3?** checks if the AI output contains `Positive`.
   * **True:** goes to **Save Problem Feedback1**.
   * **False:** goes to **Email Admin About Problem** and also to **Save Problem Feedback1**.
5. **Save Problem Feedback1** updates the matching row with `FeedBack` and `Result`.
6. **Send message** sends a thank-you message on WhatsApp to the number that sent the reply.
7. **Email Admin About Problem** sends the admin an email with the patient name, booking ID, phone and the patient message.

### Google Sheet columns

The sheet is named `HHMS-FeedBacks`, tab `Sheet1`, with this header row:

| booking_id | Name | Phone | FeedBack | Result |
| :-- | :-- | :-- | :-- | :-- |

`Phone` is digits only (no `+`), as WhatsApp sends it. It is the key used to match the reply to the booking.

---

## 3. HHMS Pharmacy Stock and Expiry Check

![Pharmacy Stock and Expiry Check workflow](./1-pharmacy-workflow.jpg)

Runs by itself every day. It reads the medicines from the HHMS API and emails the pharmacy one summary if any medicine needs attention.

1. **Every Day 08:00** starts the workflow on a daily schedule.
2. **HTTP Request1** sends `POST /api/v1/auth/login` to the HHMS API with a pharmacy account and gets a token.
3. **HTTP Request** sends `GET /api/v1/medicines?pageSize=100` with that token as a Bearer header.
4. **Filter Low Stock or Expiring** keeps only the medicines that need attention:
   * Low stock: `isLowStock` is true, or `quantity` is at or below `lowStockThreshold` (10 if the medicine has no threshold).
   * Expiring: the medicine is already expired, or its `expiryDate` is within the next 7 days.
5. **Items Found?** checks that at least one medicine was kept.
   * **True:** goes to **Build Summary**.
   * **False:** the workflow ends and no email is sent.
6. **Build Summary** builds one HTML email with a row per medicine, status badges (low stock, expiring or expired) and the counts.
7. **Send Pharmacy Alert** sends the email with Gmail. The subject is `Pharmacy alert: N medicine(s) need attention`.

### Setup for this workflow

* Set the base URL of the running HHMS backend in both HTTP Request nodes (a local backend needs a public tunnel for n8n cloud).
* The login body in **HTTP Request1** needs a pharmacy user from the backend database. Use a test account, and keep real passwords out of the repository (use an n8n credential instead).
* Select your **Gmail OAuth2** credential and set the recipient email in **Send Pharmacy Alert**.
* The thresholds (10 units, 7 days) are set in the two code nodes, **Filter Low Stock or Expiring** and **Build Summary**. Change both together.
* Use fake medicines in the database when you test.

---

## Backend configuration

The backend needs the n8n webhook URL in its configuration:

```json
"N8n": {
  "AppointmentWebhookUrl": "https://YOUR-INSTANCE.app.n8n.cloud/webhook/hhms-booking"
}
```

Use the **Test URL** (`/webhook-test/hhms-booking`) while testing in the editor, and the **Production URL** (`/webhook/hhms-booking`) after the workflow is activated.

## Import and setup

1. In n8n, click **Add workflow**, then the menu, then **Import from file**, and import each `.json` file in this folder.
2. Create the credentials in your n8n and select them on the nodes that need them:
   * **WhatsApp Business Cloud** (access token and Phone Number ID), including the WhatsApp trigger account for workflow 2
   * **Google Sheets OAuth2**
   * **Google Gemini (PaLM) API**
   * **Gmail OAuth2**
3. Check the values saved in the nodes and change them to your own where needed: the WhatsApp Phone Number ID in the WhatsApp send nodes, the `HHMS-FeedBacks` Google Sheet in the two Google Sheets nodes, and the admin email in **Email Admin About Problem**.
4. Activate both workflows with the **Active** toggle.
5. Send the sample payload to the Test URL to check workflow 1.

## Notes

* WhatsApp only allows free-form messages inside the 24-hour customer-care window, so production use needs approved message templates.
