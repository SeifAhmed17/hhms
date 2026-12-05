export const TZ = "Africa/Cairo";

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const ymdFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dateParts(ymd: string) {
  const [year, month, day] = ymd.split("-").map(Number);
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    ![year, month, day].every(Number.isFinite)
  ) {
    throw new RangeError(`Invalid date: ${ymd}`);
  }
  return { year, month, day };
}

function timeParts(hhmm: string) {
  const [hour, minute] = hhmm.split(":").map(Number);
  if (
    hour === undefined ||
    minute === undefined ||
    ![hour, minute].every(Number.isFinite)
  ) {
    throw new RangeError(`Invalid time: ${hhmm}`);
  }
  return { hour, minute };
}

export function fmtDate(iso?: string) {
  if (!iso) return "—";
  return dateFmt.format(new Date(iso));
}
export function fmtTime(iso?: string) {
  if (!iso) return "—";
  return timeFmt.format(new Date(iso));
}
export function fmtDateTime(iso?: string) {
  if (!iso) return "—";
  return `${fmtDate(iso)}, ${fmtTime(iso)}`;
}
export function fmtPlainDate(ymd?: string) {
  if (!ymd) return "—";
  const { year, month, day } = dateParts(ymd);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}
export function fmtEGP(n: number) {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n)}\u2009EGP`;
}
export function cairoYmd(d: Date = new Date()) {
  return ymdFmt.format(d);
}
export function addDaysYmd(ymd: string, days: number) {
  const { year, month, day } = dateParts(ymd);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}
function cairoOffset(at: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(at);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"));
  return Math.round((asUtc - at.getTime()) / 60000);
}
export function cairoToIso(ymd: string, hhmm: string) {
  const { year, month, day } = dateParts(ymd);
  const { hour, minute } = timeParts(hhmm);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const off = cairoOffset(new Date(guess));
  return new Date(guess - off * 60000).toISOString();
}
export function ageFrom(ymd: string) {
  const { year, month, day } = dateParts(ymd);
  const now = new Date();
  let a = now.getFullYear() - year;
  if (
    now.getMonth() + 1 < month ||
    (now.getMonth() + 1 === month && now.getDate() < day)
  )
    a--;
  return a;
}
export const bloodTypeLabel: Record<string, string> = {
  APositive: "A+",
  ANegative: "A−",
  BPositive: "B+",
  BNegative: "B−",
  ABPositive: "AB+",
  ABNegative: "AB−",
  OPositive: "O+",
  ONegative: "O−",
};
