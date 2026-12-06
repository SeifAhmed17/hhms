import { useEffect, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Building2,
  Boxes,
  CalendarClock,
  HeartPulse,
  Menu,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { NotAllowed } from "@/components/app/not-allowed";
import { UserMenu } from "@/components/app/user-menu";

type NavItem = { to: string; label: string; icon: LucideIcon };

const ADMIN_NAV: NavItem[] = [
  { to: "/admin/staff", label: "Staff and accounts", icon: Users },
  { to: "/admin/patients", label: "Patient records", icon: UserRound },
  { to: "/admin/departments", label: "Departments", icon: Building2 },
  { to: "/admin/schedules", label: "Doctor working hours", icon: CalendarClock },
  { to: "/admin/medicines", label: "Medicine stock", icon: Boxes },
];

function useActive(to: string, all: NavItem[]) {
  const { pathname } = useLocation();
  const best = all
    .filter((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0];
  return best?.to === to;
}

function SideLink({ item, all }: { item: NavItem; all: NavItem[] }) {
  const active = useActive(item.to, all);
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      className={cn(
        "group relative flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900",
        active && "bg-primary-tint text-primary hover:bg-primary-tint hover:text-primary",
      )}
      aria-current={active ? "page" : undefined}
    >
      <span
        className={cn(
          "flex size-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition",
          active && "bg-white text-primary shadow-sm",
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      {item.label}
    </Link>
  );
}

function MobileNav({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="relative lg:hidden">
      <Button
        variant="outline"
        size="icon"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
      >
        {open ? <X /> : <Menu />}
      </Button>
      {open && (
        <nav
          className="absolute left-0 top-14 z-40 w-[min(22rem,calc(100vw-2rem))] space-y-1 rounded-2xl border border-border bg-white p-3 shadow-xl shadow-slate-900/10"
          aria-label="Main"
        >
          {items.map((item) => (
            <SideLink key={item.to} item={item} all={items} />
          ))}
        </nav>
      )}
    </div>
  );
}

export default function AdminShell() {
  const items = ADMIN_NAV;
  return (
    <Guard role="Admin">
      <div className="min-h-screen bg-background lg:flex">
        <aside className="no-print fixed inset-y-0 left-0 z-40 hidden h-screen w-[272px] shrink-0 flex-col overflow-y-auto border-r border-border bg-white px-5 py-7 lg:flex">
          <Link to="/admin/staff" className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-white shadow-md shadow-primary/20">
              <HeartPulse className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block text-base font-bold tracking-tight text-slate-900">HHMS</span>
              <span className="block text-[11px] leading-4 text-muted-foreground">
                Hurghada Hospital
              </span>
            </span>
          </Link>
          <p className="mb-3 mt-10 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
            Administration
          </p>
          <nav className="space-y-1" aria-label="Main">
            {items.map((item) => (
              <SideLink key={item.to} item={item} all={items} />
            ))}
          </nav>
          <div className="mt-auto rounded-2xl border border-primary/10 bg-gradient-to-br from-primary-tint to-white p-4">
            <span className="flex size-9 items-center justify-center rounded-xl bg-white text-primary shadow-sm">
              <Users className="size-4" aria-hidden />
            </span>
            <p className="mt-3 text-sm font-semibold">Hospital setup</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Manage staff access, departments, doctor hours and medicine stock.
            </p>
          </div>
        </aside>
        <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:ml-[272px]">
          <header className="no-print sticky top-0 z-30 border-b border-border bg-white/90 backdrop-blur-xl">
            <div className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
              <div className="flex items-center gap-3">
                <MobileNav items={items} />
                <div className="lg:hidden">
                  <Link to="/admin/staff" className="flex items-center gap-2.5">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-white">
                      <HeartPulse className="size-4" aria-hidden />
                    </span>
                    <span className="text-sm font-bold">HHMS</span>
                  </Link>
                </div>
                <div className="hidden lg:block">
                  <p className="text-sm font-semibold">Admin workspace</p>
                  <p className="text-xs text-muted-foreground">
                    Hospital staff and setup management
                  </p>
                </div>
              </div>
              <UserMenu />
            </div>
          </header>
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
            <Outlet />
          </main>
          <footer className="no-print border-t border-border bg-white px-4 py-4 text-center text-xs text-muted-foreground sm:px-6 lg:px-10">
            Hurghada Hospital Management System
          </footer>
        </div>
      </div>
    </Guard>
  );
}

function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!ready) return;
    if (!user) navigate("/login", { replace: true });
  }, [ready, user, navigate]);

  if (!ready || !user) {
    return (
      <div className="flex min-h-screen flex-col gap-4 p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (user.role !== role) return <NotAllowed />;
  return <>{children}</>;
}
