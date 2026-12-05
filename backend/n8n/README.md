# HHMS n8n Automation Workflows

n8n workflows for the Hospital & Healthcare Management System (HHMS). They send appointment confirmations on WhatsApp, collect patient feedback after the visit, analyse it with AI, log it in Google Sheets, and email the admin when feedback is negative.

## Workflows

| # | Workflow | File | Trigger | Services |
| :- | :--- | :--- | :--- | :--- |
| 1 | HHMS Booking and Feedback Request | `HHMS Booking and Feedback Request.json` | Webhook `POST /hhms-booking` | WhatsApp Business Cloud, Google Sheets |
| 2 | HHMS Feedback Reply Handler | `HHMS Feedback Reply Handler.json` | WhatsApp incoming message | Google Gemini, Google Sheets, Gmail, WhatsApp |
| 3 | Pharmacy stock and expiry monitor | *planned, not built yet* | Daily schedule | Database, Gmail |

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

## 3. Pharmacy stock and expiry monitor (planned)

Not built yet. Planned: a daily schedule that queries the pharmacy inventory, finds low-stock or soon-to-expire medicines, and emails one summary to the pharmacy manager. There is no JSON file for it in this folder yet.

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
