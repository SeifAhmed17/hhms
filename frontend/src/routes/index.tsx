import { Link, Navigate } from "react-router-dom";
import { CalendarCheck, FileHeart, HeartPulse, Pill, Receipt } from "lucide-react";
import { LANDING, useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const FEATURES = [
  {
    icon: CalendarCheck,
    title: "Appointments",
    description: "Find a department and book an available time with a doctor.",
  },
  {
    icon: FileHeart,
    title: "Medical history",
    description: "Review your health background and visit records in one place.",
  },
  {
    icon: Pill,
    title: "Prescriptions",
    description: "See the medicines prescribed during your visits.",
  },
  {
    icon: Receipt,
    title: "Receipts",
    description: "View and print receipts for your consultations.",
  },
];

const SHOTS = [
  {
    src: "/screenshots/doctor-schedule.png",
    title: "Doctor schedule",
    description: "A doctor sees the day's appointments and opens each visit.",
  },
  {
    src: "/screenshots/pharmacy-queue.png",
    title: "Pharmacy queue",
    description: "Prescriptions waiting to be filled, with the low-stock warning above them.",
  },
  {
    src: "/screenshots/admin-staff.png",
    title: "Staff and accounts",
    description: "The admin side: staff accounts, departments and doctors' working hours.",
  },
];

const AUTOMATIONS = [
  {
    title: "Booking confirmation",
    description: "A new or cancelled appointment sends the patient a WhatsApp message.",
  },
  {
    title: "Visit feedback",
    description:
      "After the visit the patient is asked on WhatsApp to rate it; a low rating is emailed to the admin.",
  },
  {
    title: "Pharmacy stock",
    description:
      "Every morning an email lists the medicines at or below their low-stock level.",
  },
];

export default function Index() {
  const { user, ready } = useAuth();
  if (!ready)
    return (
      <div className="p-6">
        <Skeleton className="h-10 w-48" />
      </div>
    );
  if (user) return <Navigate to={LANDING[user.role]} replace />;
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-10">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-white">
              <HeartPulse className="size-5" aria-hidden />
            </span>
            <span>
              <b className="block leading-5">HHMS</b>
              <small className="text-muted-foreground">Hurghada Hospital</small>
            </span>
          </Link>
          <nav className="flex items-center gap-2">
            <Link to="/login">
              <Button variant="ghost">Log in</Button>
            </Link>
            <Link to="/signup">
              <Button>Create account</Button>
            </Link>
          </nav>
        </div>
      </header>
      <main>
        <section className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:px-10">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.15em] text-primary">
              Hurghada Hospital
            </p>
            <h1 className="mt-4 max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Your care, organized in one place.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
              Book appointments, keep track of visits and prescriptions, and access your hospital
              information through a secure patient portal.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup">
                <Button size="lg">Create a patient account</Button>
              </Link>
              <Link to="/login">
                <Button size="lg" variant="outline">
                  Log in
                </Button>
              </Link>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <article
                key={title}
                className="rounded-2xl border border-border bg-white p-5 shadow-sm"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary-tint text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <h2 className="mt-4 font-semibold">{title}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="border-t border-border bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-10">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              Inside the system
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              The same records, seen from three of the five workspaces.
            </p>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {SHOTS.map((shot) => (
                <figure
                  key={shot.src}
                  className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm"
                >
                  <img
                    src={shot.src}
                    alt={shot.title}
                    loading="lazy"
                    className="w-full border-b border-border bg-muted object-cover"
                  />
                  <figcaption className="p-4">
                    <p className="font-semibold">{shot.title}</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      {shot.description}
                    </p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-10">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              Three automations behind the system
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Built in n8n by Marwan Saber, our backend (automation) member. They run outside the
              app and reach it through its API.
            </p>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {AUTOMATIONS.map((item) => (
                <li
                  key={item.title}
                  className="rounded-2xl border border-border bg-white p-5 shadow-sm"
                >
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <footer className="border-t border-border bg-white px-4 py-5 text-center text-xs text-muted-foreground">
        Hurghada Hospital Management System
      </footer>
    </div>
  );
}
