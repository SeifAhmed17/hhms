import { useEffect, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  CalendarCheck,
  CalendarPlus,
  HeartPulse,
  Menu,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { NotAllowed } from "@/components/app/not-allowed";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { UserMenu } from "@/components/app/user-menu";

type NavItem = { to: string; label: string; icon: LucideIcon };
const NAV: NavItem[] = [
  { to: "/reception/checkin", label: "Check-in", icon: CalendarCheck },
  { to: "/reception/book", label: "Book for a patient", icon: CalendarPlus },
  { to: "/reception/patients", label: "Patients", icon: UserRound },
];

function ActiveLink({ item }: { item: NavItem }) {
  const { pathname } = useLocation();
  const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50",
        active && "bg-primary-tint text-primary",
      )}
    >
      <Icon className="size-4" aria-hidden />
      {item.label}
    </Link>
  );
}

export default function ReceptionShell() {
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (ready && !user) navigate("/login", { replace: true });
  }, [ready, user, navigate]);
  if (!ready || !user)
    return (
      <div className="min-h-screen p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="mt-5 h-64 w-full" />
      </div>
    );
  if (user.role !== "Receptionist") return <NotAllowed />;
  return (
    <div className="min-h-screen bg-background lg:flex">
      <aside className="fixed inset-y-0 left-0 z-40 hidden h-screen w-64 overflow-y-auto border-r bg-white p-5 lg:block">
        <Link to="/reception/checkin" className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-white">
            <HeartPulse className="size-5" />
          </span>
          <span>
            <b className="block">HHMS</b>
            <small className="text-muted-foreground">Hurghada Hospital</small>
          </span>
        </Link>
        <p className="mb-3 mt-10 px-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Reception
        </p>
        <nav className="space-y-1">
          {NAV.map((item) => (
            <ActiveLink key={item.to} item={item} />
          ))}
        </nav>
      </aside>
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:ml-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              className="lg:hidden"
              aria-label="Toggle menu"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </Button>
            <Link to="/reception/checkin" className="font-bold lg:hidden">
              HHMS
            </Link>
            <div className="hidden lg:block">
              <p className="text-sm font-semibold">Reception workspace</p>
              <p className="text-xs text-muted-foreground">Patients, appointments and payments</p>
            </div>
          </div>
          <UserMenu />
        </header>
        {open && (
          <nav className="space-y-1 border-b bg-white p-3 lg:hidden">
            {NAV.map((item) => (
              <ActiveLink key={item.to} item={item} />
            ))}
          </nav>
        )}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </main>
        <footer className="no-print border-t border-border bg-white px-4 py-4 text-center text-xs text-muted-foreground sm:px-6 lg:px-10">
          Hurghada Hospital Management System
        </footer>
      </div>
    </div>
  );
}
