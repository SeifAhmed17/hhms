# HHMS Frontend

The role-based web application for the **Hurghada Hospital Management System (HHMS)**. It provides a public home page and responsive workspaces for patients, receptionists, doctors, pharmacists, and administrators.

The frontend is built with React and Vite. It connects to a HHMS REST API using environment variables.

## Features

- Patient registration, login, and logout
- Appointment booking with department, doctor, date, and time selection
- Upcoming and previous appointment views
- Appointment cancellation
- Medical history and patient profile views
- Prescription browsing
- Receipt browsing
- Reception patient registration, search, contact edits, appointment booking, check-in, and payment
- Doctor schedule and visit-history workflows
- Pharmacy dispensing and medicine-stock management
- Admin staff, department, and doctor-hours management
- Responsive layouts for each role
- Patient portal pages connected to the REST API, with prescription printing
- Toast notifications, loading states, form validation, and API error handling

## Tech Stack

- React 19
- TypeScript 5
- Vite 8
- React Router 7
- TanStack React Query 5 and Axios
- Tailwind CSS 4
- Formik and Yup
- Vitest and Testing Library
- Sonner
- Lucide React and React Icons

## Getting Started

### Prerequisites

- Node.js 20.19 or newer
- npm, pnpm, or Bun

### Installation

```bash
npm install
```

### Run in Development Mode

```bash
npm run dev
```

Vite will print the local development URL in the terminal, usually `http://localhost:5173`.

The application requires a running HHMS API. It uses the live test API by default; set `VITE_API_BASE_URL` to use another one (for a local backend: `http://localhost:5240/api/v1`).

## Configuration

Create a `.env.local` file in the project root when configuration differs from the defaults:

```env
VITE_API_BASE_URL=http://localhost:5240/api/v1
```

| Variable            | Default                               | Description                                          |
| ------------------- | ------------------------------------- | ---------------------------------------------------- |
| `VITE_API_BASE_URL` | `https://hhms.runasp.net/api/v1`      | Base URL for the HHMS REST API                       |
| `VITE_USE_MOCKS`    | `false`                               | Tests only: `true` sends `src/api` calls to `src/api/mock.ts` |

For example, to connect to a backend running locally:

```env
VITE_API_BASE_URL=http://localhost:5240/api/v1
```

Restart the Vite development server after changing environment variables.

## Available Scripts

| Command              | Description                          |
| -------------------- | ------------------------------------ |
| `npm run dev`        | Start the Vite development server    |
| `npm run build`      | Create a production build in `dist/` |
| `npm run build:dev`  | Create a development-mode build      |
| `npm run preview`    | Preview the production build locally |
| `npm run lint`       | Run ESLint                           |
| `npm run format`     | Format the workspace with Prettier   |
| `npm test`           | Run the Vitest suite once            |
| `npm run test:watch` | Run Vitest in watch mode             |

The repository also includes a `bun.lock` file, so Bun can be used instead of npm if preferred.

## Application Routes

| Route                                              | Purpose                                                               |
| -------------------------------------------------- | --------------------------------------------------------------------- |
| `/`                                                | Public HHMS home page; authenticated users go to their role workspace |
| `/login`                                           | Patient sign-in                                                       |
| `/signup`                                          | Patient registration                                                  |
| `/change-password`                                 | Patient password change                                               |
| `/reception/checkin`                               | Today's appointments, check-in, cancellation, and payment             |
| `/reception/book`                                  | Book an appointment for a patient                                     |
| `/reception/patients`                              | Search patient contact records                                        |
| `/reception/patients/new`                          | Register a walk-in patient without creating an account                |
| `/reception/patients/:patientId`                   | View and edit patient contact details                                 |
| `/portal`                                          | Patient portal dashboard                                              |
| `/portal/appointments`                             | Appointment list                                                      |
| `/portal/book`                                     | Appointment booking flow                                              |
| `/portal/history`                                  | Medical history                                                       |
| `/portal/prescriptions`                            | Patient prescriptions                                                 |
| `/portal/profile`                                  | Patient profile                                                       |
| `/portal/receipts`                                 | Payment receipts                                                      |
| `/doctor/schedule`                                 | Doctor's appointments for a selected day                              |
| `/doctor/patients/:patientId/history`              | Patient history and visit editor                                      |
| `/doctor/appointments/:appointmentId/prescription` | Write or update a prescription                                        |
| `/pharmacy/queue`                                  | Pending prescription queue                                            |
| `/pharmacy/prescriptions/:prescriptionId`          | Dispense a prescription                                               |
| `/pharmacy/stock`                                  | Manage medicine stock                                                 |
| `/admin/staff`                                     | Manage staff accounts                                                 |
| `/admin/departments`                               | Manage departments and consultation fees                              |
| `/admin/schedules`                                 | Select a doctor's working hours                                       |
| `/admin/doctors/:doctorId/schedule`                | Set a doctor's weekly working hours                                   |

Unknown routes render a not-found page.

## Project Structure

```text
src/
  api/             API client, endpoint definitions, types, and mock responses
  components/
    app/           HHMS application components and flows
    ui/            Reusable interface primitives
  hooks/           Reusable React hooks
  lib/             Axios instance, session, authentication, validation, and utilities
  routes/          Page and route components
  test/            Vitest and Testing Library tests
  App.tsx          Application routes and providers
  main.tsx         React entry point
  styles.css       Tailwind CSS and design tokens
```

## Authentication

The token is stored in the `hhms.token` cookie (it expires with the token) and the signed-in user in `localStorage` under `hhms.user`. The application sends the stored token in the `Authorization: Bearer` header when using the REST API.

An authenticated session is refreshed from `/auth/me` when the application loads. Invalid or expired sessions are cleared and redirect to `/login`.

## Production Build

```bash
npm run build
npm run preview
```

The production bundle is generated in `dist/`. Deploy this folder behind a static host or web server that supports client-side routing. The live site is built by `deploy/deploy-api.ps1`, which places it in the API's `wwwroot` so both run at `https://hhms.runasp.net`.

For React Router routes such as `/portal/appointments`, the server should rewrite unknown paths to `index.html`.
