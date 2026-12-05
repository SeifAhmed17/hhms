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
      </main>
      <footer className="border-t border-border bg-white px-4 py-5 text-center text-xs text-muted-foreground">
        Hurghada Hospital Management System
      </footer>
    </div>
  );
}
