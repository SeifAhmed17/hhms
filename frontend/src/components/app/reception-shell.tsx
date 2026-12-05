import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  ContactRound,
  HeartPulse,
  LogOut,
  Menu,
  UserPlus,
  UsersRound,
  X,
} from "@/components/ui/icons";
import type { IconComponent } from "@/components/ui/icons";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { NotAllowed } from "./not-allowed";

type NavItem = { to: string; label: string; icon: IconComponent };

const RECEPTION_NAV: NavItem[] = [
  { to: "/reception/checkin", label: "Check-in", icon: CalendarDays },
  { to: "/reception/book", label: "Patient booking", icon: CalendarPlus },
  { to: "/reception/patients", label: "Patients", icon: UsersRound },
  { to: "/reception/patients/new", label: "Walk-in registration", icon: UserPlus },
  { to: "/reception/contact-info", label: "Contact info", icon: ContactRound },
];

function ReceptionUserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    menuRef.current?.removeAttribute("open");
  }, [pathname]);

  if (!user) return null;

  return (
    <details ref={menuRef} className="relative">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-2xl border border-border bg-white py-1.5 pl-2 pr-3 shadow-sm transition hover:border-primary/30 hover:bg-primary-tint/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10 [&::-webkit-details-marker]:hidden">
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary-tint text-sm font-bold text-primary">
          {user.displayName.slice(0, 1)}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block max-w-40 truncate text-sm font-semibold leading-4">
            {user.displayName}
          </span>
          <span className="mt-1 block text-xs leading-4 text-muted-foreground">Reception desk</span>
        </span>
        <ChevronDown className="size-4 text-slate-400" aria-hidden />
      </summary>
      <div className="absolute right-0 top-[calc(100%+0.75rem)] z-50 w-64 overflow-hidden rounded-2xl border border-border bg-white p-2 shadow-xl shadow-slate-900/10">
        <div className="border-b border-border px-3 py-3">
          <p className="truncate text-sm font-semibold">{user.displayName}</p>
          <p className="mt-1 truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        <button
          type="button"
          className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-destructive transition hover:bg-destructive-tint"
          onClick={() => {
            menuRef.current?.removeAttribute("open");
            logout();
            navigate("/login");
          }}
        >
          <LogOut className="size-4" aria-hidden />
          Log out
        </button>
      </div>
    </details>
  );
}

function ReceptionBrand({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <Link
      to="/reception/checkin"
      aria-label={collapsed ? "HHMS reception home" : undefined}
      className={cn("flex items-center gap-3", collapsed && "justify-center")}
    >
      <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-white shadow-md shadow-primary/20">
        <HeartPulse className="size-5" aria-hidden />
      </span>
      <span className={cn(collapsed && "sr-only")}>
        <span className="block text-base font-bold tracking-tight text-slate-900">HHMS</span>
        <span className="block text-[11px] leading-4 text-muted-foreground">Hurghada Hospital</span>
      </span>
    </Link>
  );
}

function ReceptionLink({
  item,
  all,
  collapsed = false,
}: {
  item: NavItem;
  all: NavItem[];
  collapsed?: boolean;
}) {
  const { pathname } = useLocation();
  const active =
    all
      .filter((entry) => pathname === entry.to || pathname.startsWith(`${entry.to}/`))
      .sort((a, b) => b.to.length - a.to.length)[0]?.to === item.to;
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        "group flex items-center rounded-2xl py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900",
        collapsed ? "justify-center px-2" : "gap-3 px-3",
        active && "bg-primary-tint text-primary hover:bg-primary-tint hover:text-primary",
      )}
    >
      <span
        className={cn(
          "flex size-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition",
          active && "bg-white text-primary shadow-sm",
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <span className={cn(collapsed && "sr-only")}>{item.label}</span>
    </Link>
  );
}

function ReceptionMobileNav() {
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
          aria-label="Reception"
        >
          {RECEPTION_NAV.map((item) => (
            <ReceptionLink key={item.to} item={item} all={RECEPTION_NAV} />
          ))}
        </nav>
      )}
    </div>
  );
}

export default function ReceptionShell() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <ReceptionGuard>
      <div className="min-h-screen bg-background lg:flex">
        <aside
          id="reception-sidebar"
          className={cn(
            "no-print hidden shrink-0 flex-col border-r border-border bg-white py-7 transition-[width] duration-200 lg:flex",
            sidebarCollapsed ? "w-[88px] px-3" : "w-[272px] px-5",
          )}
        >
          <ReceptionBrand collapsed={sidebarCollapsed} />
          <p
            className={cn(
              "mb-3 mt-10 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400",
              sidebarCollapsed && "sr-only",
            )}
          >
            Reception
          </p>
          <nav className="space-y-1" aria-label="Reception">
            {RECEPTION_NAV.map((item) => (
              <ReceptionLink
                key={item.to}
                item={item}
                all={RECEPTION_NAV}
                collapsed={sidebarCollapsed}
              />
            ))}
          </nav>
          <div
            className={cn(
              "mt-auto rounded-2xl border border-primary/10 bg-gradient-to-br from-primary-tint to-white p-4",
              sidebarCollapsed && "flex justify-center p-2",
            )}
            title={sidebarCollapsed ? "Reception desk" : undefined}
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-white text-primary shadow-sm">
              <ClipboardList className="size-4" aria-hidden />
            </span>
            {!sidebarCollapsed && (
              <>
                <p className="mt-3 text-sm font-semibold">Reception desk</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Find patients, manage appointments, and keep arrivals moving.
                </p>
              </>
            )}
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-30 border-b border-border bg-white/90 backdrop-blur-xl">
            <div className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
              <div className="flex items-center gap-3">
                <ReceptionMobileNav />
                <div className="lg:hidden">
                  <ReceptionBrand />
                </div>
                <div className="hidden items-center gap-3 lg:flex">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                    aria-controls="reception-sidebar"
                    aria-expanded={!sidebarCollapsed}
                    onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
                  >
                    {sidebarCollapsed ? <ChevronRight /> : <ChevronLeft />}
                  </Button>
                  <div>
                    <p className="text-sm font-semibold">Reception desk</p>
                    <p className="text-xs text-muted-foreground">Patient services</p>
                  </div>
                </div>
              </div>
              <ReceptionUserMenu />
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
    </ReceptionGuard>
  );
}

function ReceptionGuard({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!ready) return;
    if (!user) navigate("/login", { replace: true });
    else if (user.mustChangePassword) navigate("/change-password", { replace: true });
  }, [ready, user, navigate]);

  if (!ready || !user || user.mustChangePassword) {
    return (
      <div className="flex min-h-screen flex-col gap-4 p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (user.role !== "Receptionist") return <NotAllowed />;
  return <>{children}</>;
}
