import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, KeyRound, LogOut } from "lucide-react";
import { useAuth } from "@/lib/auth";

export function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => menuRef.current?.removeAttribute("open"), [pathname]);
  // Close on a click outside the menu or on Escape.
  useEffect(() => {
    const close = (event: PointerEvent | KeyboardEvent) => {
      const menu = menuRef.current;
      if (!menu?.open) return;
      const outside =
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !menu.contains(event.target as Node);
      if (outside) menu.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  if (!user) return null;

  const initials = user.displayName
    .replace(/^Dr\.\s*/i, "")
    .trim()
    .slice(0, 1)
    .toUpperCase();

  return (
    <details ref={menuRef} className="relative">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-2xl border border-border bg-white py-1.5 pl-2 pr-3 shadow-sm transition hover:border-primary/30 hover:bg-primary-tint/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10 [&::-webkit-details-marker]:hidden">
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary-tint text-sm font-bold text-primary">
          {initials}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block max-w-40 truncate text-sm font-semibold leading-4">
            {user.displayName}
          </span>
          <span className="mt-1 block text-xs leading-4 text-muted-foreground">{user.role}</span>
        </span>
        <ChevronDown className="size-4 text-slate-400" aria-hidden />
      </summary>
      <div className="absolute right-0 top-[calc(100%+0.75rem)] z-50 w-64 overflow-hidden rounded-2xl border border-border bg-white p-2 shadow-xl shadow-slate-900/10">
        <div className="border-b border-border px-3 py-3">
          <p className="truncate text-sm font-semibold">{user.displayName}</p>
          <p className="mt-1 truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        {user.role === "Patient" && (
          <Link
            to="/change-password"
            className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <KeyRound className="size-4 text-slate-500" aria-hidden />
            Change password
          </Link>
        )}
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-destructive transition hover:bg-destructive-tint"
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
