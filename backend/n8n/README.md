# HHMS n8n Automation Workflows

This directory contains the automated workflows built with **n8n** for the **Hospital & Healthcare Management System (HHMS)**. These workflows automate patient appointment confirmations, post-visit feedback collection and AI sentiment analysis, and daily pharmacy inventory alerts.

---

## 📋 Overview of Workflows

| Workflow Name | Trigger | Integrated Services | Primary Purpose |
| :--- | :--- | :--- | :--- |
| **1. HHMS Booking & Feedback Request** | Webhook (`POST /hhms-booking`) | WhatsApp Cloud API, Google Sheets | Confirms bookings, handles cancellations, and schedules post-visit feedback requests. |
| **2. HHMS Feedback Reply Handler** | WhatsApp Trigger (Incoming Message) | Google Gemini AI, Google Sheets, Gmail, WhatsApp | Evaluates patient feedback sentiment, logs results, and alerts admins on negative reviews. |
| **3. Pharmacy Stock & Expiry Monitor** | Cron Schedule (Daily at 08:00 AM) | SQL Database, Gmail | Checks for low-stock medicines (< 10 units) or items expiring within 7 days and emails alerts. |

---

## 🔄 Workflow Details

### 1. HHMS Booking and Feedback Request (`HHMS Booking and Feedback Request.json`)

![Booking and Feedback Request Workflow](./booking-workflow.png)

This event-driven workflow listens for appointment lifecycle events sent from the HHMS backend via a `POST` webhook (`/hhms-booking`) and branches based on the event type:

1. **Data Extraction & Normalization (`Prepare Booking Data`):** Extracts `fullName`, `appointmentDateTime`, `appointmentId`, `event`, and strips non-numeric characters from the patient's phone number.
2. **Event Routing (`Is Booked Event`):**
   * **If `event == "appointmentBooked"`:**
     * **Log to Google Sheets (`Save Booking to Sheet`):** Appends `booking_id`, `Name`, and `Phone` to the `HHMS-FeedBacks` spreadsheet.
     * **Send Confirmation (`Send Booking Confirmation`):** Sends a WhatsApp message confirming the appointment date, time, and Booking ID.
     * **Webhook Response (`Respond OK`):** Returns HTTP `200 OK` (`{"ok": true}`) to the backend.
     * **Scheduled Follow-Up (`Wait Until 1 Hour After Visit` & `Send Feedback Request`):** Pauses execution until after the visit time and automatically sends a WhatsApp message asking the patient to rate their visit from 1 to 5.
   * **If Cancelled / Other Event (`Send Why is canceld`):**
     * Sends a personalized WhatsApp message mentioning the appointment ID and doctor's name, politely asking the patient for the reason behind the cancellation, then returns HTTP `200 OK`.

---

### 2. HHMS Feedback Reply Handler (`HHMS Feedback Reply Handler.json`)

![Feedback Reply Handler Workflow](./feedback-workflow.png)

This workflow automatically processes incoming WhatsApp replies from patients after they receive a feedback or cancellation follow-up message:

1. **Incoming Message Trigger (`WhatsApp Reply Trigger`):** Captures the sender's phone number and message text body.
2. **AI Sentiment Evaluation (`AI Agent` powered by `Google Gemini`):**
   * Analyzes the patient's message and assigns a rating from **1 (very negative)** to **5 (very positive)**.
   * Outputs a structured JSON object containing `sentiment` (`Positive` for ratings 3–5, `Negative` for ratings 1–2), `rating`, and `reason`.
3. **Conditional Escalation (`Rating >= 3?`):**
   * **All Feedback (`Save Problem Feedback1`):** Matches the patient's phone number in the `HHMS-FeedBacks` Google Sheet and updates the `FeedBack` and `Result` columns, then sends a thank-you reply via WhatsApp (`Send message`).
   * **Negative Feedback Only (`Rating < 3`):** In addition to logging the feedback, triggers `Email Admin About Problem` via Gmail to notify the clinic administrator immediately with the patient's details and complaint.

---

### 3. Pharmacy Stock & Expiration Monitor

![Pharmacy Stock and Expiration Workflow](./pharmacy-workflow.png)

This scheduled maintenance workflow runs automatically every morning to prevent medication shortages and expired inventory:

1. **Daily Schedule (`Every Day 08:00`):** Triggers automatically at 8:00 AM daily.
2. **Database Query (`Get Medicines`):** Executes a SQL query against the HHMS database to retrieve current pharmacy inventory records.
3. **Inventory Filtering (`Filter Low Stock or Expiring`):** Filters medicines that meet either of the following critical conditions:
   * **Low Stock:** Available quantity is **less than 10 units** (`stock < 10`).
   * **Near Expiration:** Expiration date is **within 7 days (1 week) or less** from the current date.
4. **Alert Generation (`Items Found?` & `Build Summary`):** If any matching items are detected, formats a structured summary report listing the affected medications, current counts, and expiration dates.
5. **Email Notification (`Send Pharmacy Alert`):** Sends the alert summary via Gmail to the pharmacy manager/administrator for immediate restocking or removal.

---

## 🛠️ Setup & Import Instructions

1. Open your **n8n** dashboard and click **Add Workflow** > **Import from File**.
2. Upload the `.json` workflow files located in this directory.
3. Configure the required credentials in n8n:
   * **WhatsApp Business Cloud API** (System User Permanent Access Token & Phone Number ID)
   * **Google Sheets OAuth2** (connected to the `HHMS-FeedBacks` tracking sheet)
   * **Google Gemini (PaLM) API** (for the AI sentiment evaluation agent)
   * **Gmail OAuth2** (for admin escalation and pharmacy stock alerts)
   * **Database Credentials** (for querying the HHMS pharmacy inventory table)
4. Activate all workflows using the **Active** toggle at the top right of each editor.
