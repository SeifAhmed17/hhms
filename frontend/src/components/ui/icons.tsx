import type { ComponentType, ReactNode, SVGProps } from "react";

export type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;
export type LucideIcon = IconComponent;

type IconProps = SVGProps<SVGSVGElement>;

function SvgIcon({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {children}
    </svg>
  );
}

export function ArrowLeft(props: IconProps) {
  return <SvgIcon {...props}><path d="M19 12H5m7 7-7-7 7-7" /></SvgIcon>;
}

export function ArrowRight(props: IconProps) {
  return <SvgIcon {...props}><path d="M5 12h14m-7-7 7 7-7 7" /></SvgIcon>;
}

export function AlertCircle(props: IconProps) {
  return <SvgIcon {...props}><circle cx="12" cy="12" r="9" /><path d="M12 8v5m0 3h.01" /></SvgIcon>;
}

export function AlertTriangle(props: IconProps) {
  return <SvgIcon {...props}><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v5m0 3h.01" /></SvgIcon>;
}

export function Ban(props: IconProps) {
  return <SvgIcon {...props}><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></SvgIcon>;
}

export function CalendarDays(props: IconProps) {
  return <SvgIcon {...props}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18m-13 4h.01m4 0h.01m4 0h.01m-8 4h.01" /></SvgIcon>;
}

export function CalendarClock(props: IconProps) {
  return <SvgIcon {...props}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18m-5 5v3l2 1" /></SvgIcon>;
}

export function CalendarPlus(props: IconProps) {
  return <SvgIcon {...props}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18m-6 5h6m-3-3v6" /></SvgIcon>;
}

export function CalendarCheck(props: IconProps) {
  return <SvgIcon {...props}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18m4 4 2 2 4-4" /></SvgIcon>;
}

export const CalendarCheck2 = CalendarCheck;

export function Check(props: IconProps) {
  return <SvgIcon {...props}><path d="m5 12 4 4L19 6" /></SvgIcon>;
}

export function CheckCircle2(props: IconProps) {
  return <SvgIcon {...props}><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></SvgIcon>;
}

export function ChevronDown(props: IconProps) {
  return <SvgIcon {...props}><path d="m6 9 6 6 6-6" /></SvgIcon>;
}

export function ChevronLeft(props: IconProps) {
  return <SvgIcon {...props}><path d="m15 18-6-6 6-6" /></SvgIcon>;
}

export function ChevronRight(props: IconProps) {
  return <SvgIcon {...props}><path d="m9 18 6-6-6-6" /></SvgIcon>;
}

export function CircleDollarSign(props: IconProps) {
  return <SvgIcon {...props}><circle cx="12" cy="12" r="9" /><path d="M15 8.5c-.7-.5-1.6-.8-2.7-.8-1.4 0-2.3.7-2.3 1.8 0 2.8 5 1.1 5 4 0 1.2-1.1 2-2.7 2-1.1 0-2.2-.3-3-1" /><path d="M12 6v12" /></SvgIcon>;
}

export function Clock(props: IconProps) {
  return <SvgIcon {...props}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></SvgIcon>;
}

export const Clock3 = Clock;

export function ClipboardList(props: IconProps) {
  return <SvgIcon {...props}><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5h6V7H9zM9 11h6m-6 4h6" /></SvgIcon>;
}

export function ContactRound(props: IconProps) {
  return <SvgIcon {...props}><circle cx="10" cy="8" r="3" /><path d="M4 19c.5-3 2.5-5 6-5s5.5 2 6 5M17 7h3m-3 4h3m-3 4h3" /></SvgIcon>;
}

export function Copy(props: IconProps) {
  return <SvgIcon {...props}><rect x="8" y="8" width="12" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2" /></SvgIcon>;
}

export function FileHeart(props: IconProps) {
  return <SvgIcon {...props}><path d="M6 3h8l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5m-7 8-2 2-2-2a1.5 1.5 0 0 1 2-2l2 2 2-2a1.5 1.5 0 0 1 2 2l-2 2" /></SvgIcon>;
}

export function HeartPulse(props: IconProps) {
  return <SvgIcon {...props}><path d="M20 8.5a4.5 4.5 0 0 0-7.7-3.2L12 5.6l-.3-.3A4.5 4.5 0 0 0 4 8.5c0 4 8 10 8 10s8-6 8-10Z" /><path d="M5 12h4l2-3 2.5 6 2-3H19" /></SvgIcon>;
}

export function Home(props: IconProps) {
  return <SvgIcon {...props}><path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-6v-6h-4v6H4a1 1 0 0 1-1-1z" /></SvgIcon>;
}

export function Inbox(props: IconProps) {
  return <SvgIcon {...props}><path d="M4 5h16l2 11v3H2v-3L4 5Z" /><path d="M2 15h6l2 2h4l2-2h6" /></SvgIcon>;
}

export function KeyRound(props: IconProps) {
  return <SvgIcon {...props}><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9m-4 4 3 3m-6-1 3 3" /></SvgIcon>;
}

export function Loader2(props: IconProps) {
  return <SvgIcon {...props} className={`animate-spin ${props.className ?? ""}`}><path d="M20 12a8 8 0 1 1-5.7-7.7" /></SvgIcon>;
}

export function LogIn(props: IconProps) {
  return <SvgIcon {...props}><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m4-4 4-4-4-4m4 4H8" /></SvgIcon>;
}

export function LogOut(props: IconProps) {
  return <SvgIcon {...props}><path d="M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5m-4-4-4-4 4-4m-4 4h10" /></SvgIcon>;
}

export function Menu(props: IconProps) {
  return <SvgIcon {...props}><path d="M4 6h16M4 12h16M4 18h16" /></SvgIcon>;
}

export function PackageCheck(props: IconProps) {
  return <SvgIcon {...props}><path d="m12 3 9 5v8l-9 5-9-5V8l9-5Z" /><path d="M3 8l9 5 9-5m-9 5v8m-4-9 2 2 4-4" /></SvgIcon>;
}

export function Pencil(props: IconProps) {
  return <SvgIcon {...props}><path d="m4 16-.8 4.8L8 20l11-11-4-4L4 16Z" /><path d="m13.5 6.5 4 4" /></SvgIcon>;
}

export function Pill(props: IconProps) {
  return <SvgIcon {...props}><path d="M8 20a5 5 0 0 1-3.5-8.5l7-7A5 5 0 0 1 18.5 11l-7 7A5 5 0 0 1 8 20Z" /><path d="m8 8 8 8" /></SvgIcon>;
}

export function Plus(props: IconProps) {
  return <SvgIcon {...props}><path d="M12 5v14m-7-7h14" /></SvgIcon>;
}

export function Printer(props: IconProps) {
  return <SvgIcon {...props}><path d="M6 9V3h12v6M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v7H6z" /></SvgIcon>;
}

export function Receipt(props: IconProps) {
  return <SvgIcon {...props}><path d="M6 3 8 5l4-2 4 2 2-2v18l-2-2-4 2-4-2-2 2V3Z" /><path d="M9 9h6m-6 4h6" /></SvgIcon>;
}

export function RotateCcw(props: IconProps) {
  return <SvgIcon {...props}><path d="M4 8V4m0 4h4m-4 0a8 8 0 1 1-1 7" /><path d="M12 8v4l3 2" /></SvgIcon>;
}

export function Search(props: IconProps) {
  return <SvgIcon {...props}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></SvgIcon>;
}

export function ShieldCheck(props: IconProps) {
  return <SvgIcon {...props}><path d="M12 3 20 6v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z" /><path d="m8 12 3 3 5-6" /></SvgIcon>;
}

export function ShieldX(props: IconProps) {
  return <SvgIcon {...props}><path d="M12 3 20 6v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z" /><path d="m9 9 6 6m0-6-6 6" /></SvgIcon>;
}

export function Trash2(props: IconProps) {
  return <SvgIcon {...props}><path d="M4 7h16m-10 4v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></SvgIcon>;
}

export function User(props: IconProps) {
  return <SvgIcon {...props}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3-7 8-7s8 3 8 7" /></SvgIcon>;
}

export function UserPlus(props: IconProps) {
  return <SvgIcon {...props}><circle cx="9" cy="8" r="4" /><path d="M2 21c0-4 3-7 7-7 2 0 4 .7 5.2 2M19 14v7m-3.5-3.5h7" /></SvgIcon>;
}

export const UserRound = User;

export function UsersRound(props: IconProps) {
  return <SvgIcon {...props}><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 2.5-6 7-6s7 2.5 7 6m-1-9a3 3 0 1 0 0-6m2 9c3 0 5 2 5 5" /></SvgIcon>;
}

export function X(props: IconProps) {
  return <SvgIcon {...props}><path d="m6 6 12 12M18 6 6 18" /></SvgIcon>;
}

export function ArrowUpRight(props: IconProps) {
  return <SvgIcon {...props}><path d="M7 17 17 7M7 7h10v10" /></SvgIcon>;
}

export function Building2(props: IconProps) {
  return <SvgIcon {...props}><path d="M3 21h18M5 21V5l7-3v19m7 0V9l-7-2" /><path d="M8 7h1m-1 4h1m-1 4h1m8-3h1m-1 4h1" /></SvgIcon>;
}

export function Boxes(props: IconProps) {
  return <SvgIcon {...props}><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5M12 8v5" /></SvgIcon>;
}

export function CircleHelp(props: IconProps) {
  return <SvgIcon {...props}><circle cx="12" cy="12" r="9" /><path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1.1 1-1.8 1.3-1.8 2.7m0 3h.01" /></SvgIcon>;
}

export function ClipboardPlus(props: IconProps) {
  return <SvgIcon {...props}><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5h6V7H9zM12 11v6m-3-3h6" /></SvgIcon>;
}

export function FileText(props: IconProps) {
  return <SvgIcon {...props}><path d="M6 3h8l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5m-9 4h5m-5 4h5" /></SvgIcon>;
}

export function PackageSearch(props: IconProps) {
  return <SvgIcon {...props}><path d="m12 3 8 4.5v7M4 7.5 12 12l8-4.5M12 12v8m-8-12.5V17l8 4 3-1.5" /><circle cx="18" cy="18" r="3" /><path d="m20.2 20.2 1.3 1.3" /></SvgIcon>;
}

export function RefreshCw(props: IconProps) {
  return <SvgIcon {...props}><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.5 9a7 7 0 0 1 11.6-2L20 12M4 12l2.9 5a7 7 0 0 0 11.6-2" /></SvgIcon>;
}

export function Save(props: IconProps) {
  return <SvgIcon {...props}><path d="M5 3h12l4 4v14H3V5a2 2 0 0 1 2-2Z" /><path d="M7 3v6h10V3M7 21v-8h10v8" /></SvgIcon>;
}

export function Stethoscope(props: IconProps) {
  return <SvgIcon {...props}><path d="M6 3v5a4 4 0 0 0 8 0V3m-10 0h4m4 0h4m-6 9v2a4 4 0 0 0 8 0v-1" /><circle cx="18" cy="10" r="2" /><path d="M18 12v5a4 4 0 0 1-8 0v-1" /></SvgIcon>;
}

export function UserRoundCheck(props: IconProps) {
  return <SvgIcon {...props}><circle cx="10" cy="8" r="4" /><path d="M2 21c0-4 3-7 8-7 2 0 3.5.5 4.7 1.4m1.3 2.1 2 2 4-4" /></SvgIcon>;
}

export function UserRoundX(props: IconProps) {
  return <SvgIcon {...props}><circle cx="10" cy="8" r="4" /><path d="M2 21c0-4 3-7 8-7m6 1 6 6m0-6-6 6" /></SvgIcon>;
}

export const Users = UsersRound;
