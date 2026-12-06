import { useId, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const pad = (n: number) => String(n).padStart(2, "0");
// Local dates as yyyy-mm-dd, the format a date input uses (toISOString would shift the day).
const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromYmd = (s?: string) => {
  const [y, m, d] = (s ?? "").split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};

/**
 * A date field with a calendar in the site's style. Typing the date still works; the calendar
 * button sets the value through the input itself, so the caller's onChange runs as usual.
 * className sizes the field; inputClassName styles the input.
 */
export function DateInput({
  className,
  inputClassName,
  min,
  max,
  ...props
}: Omit<ComponentProps<"input">, "type" | "min" | "max"> & {
  inputClassName?: string;
  min?: string;
  max?: string;
}) {
  const key = useId().replace(/[^\w-]/g, "");
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(() => new Date());
  const [selected, setSelected] = useState("");

  const today = toYmd(new Date());
  const year = view.getFullYear();
  const month = view.getMonth();
  const outOfRange = (ymd: string) => (!!min && ymd < min) || (!!max && ymd > max);
  const firstYear = fromYmd(min)?.getFullYear() ?? new Date().getFullYear() - 110;
  const lastYear = fromYmd(max)?.getFullYear() ?? new Date().getFullYear() + 5;
  const start = new Date(year, month, 1 - new Date(year, month, 1).getDay());
  const days = Array.from(
    { length: 42 },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  );

  const open = () => {
    const value = inputRef.current?.value ?? "";
    setSelected(value);
    setView(fromYmd(value) ?? fromYmd(outOfRange(today) ? (min ?? max) : today) ?? new Date());
  };
  const pick = (value: string) => {
    const input = inputRef.current;
    if (!input) return;
    // Set the value the way typing does, so React's onChange fires.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    popoverRef.current?.hidePopover();
    input.focus();
  };

  return (
    <div
      className={cn("relative", className)}
      style={{ anchorName: `--date-${key}` } as CSSProperties}
    >
      <Input
        ref={inputRef}
        type="date"
        min={min}
        max={max}
        className={cn(
          "tnum [&::-webkit-calendar-picker-indicator]:hidden",
          inputClassName,
          "pr-11",
        )}
        {...props}
      />
      <button
        type="button"
        popoverTarget={`date-${key}`}
        onClick={open}
        disabled={props.disabled}
        aria-label="Open calendar"
        className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-primary-tint hover:text-primary disabled:pointer-events-none disabled:opacity-50"
      >
        <CalendarDays className="size-4" aria-hidden />
      </button>
      <div
        ref={popoverRef}
        id={`date-${key}`}
        popover="auto"
        style={{ positionAnchor: `--date-${key}` } as CSSProperties}
        className="date-popover w-[19rem] rounded-2xl border border-border bg-white p-3 text-foreground shadow-lg"
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setView(new Date(year, month - 1, 1))}
            disabled={!!min && toYmd(new Date(year, month, 0)) < min}
            aria-label="Previous month"
            className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-primary-tint hover:text-primary disabled:opacity-30"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <select
            aria-label="Month"
            value={month}
            onChange={(e) => setView(new Date(year, Number(e.target.value), 1))}
            className="h-9 w-[7.75rem] rounded-lg border border-input bg-white px-2.5 text-sm font-medium"
          >
            {MONTHS.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Year"
            value={year}
            onChange={(e) => setView(new Date(Number(e.target.value), month, 1))}
            className="tnum h-9 w-[5.75rem] rounded-lg border border-input bg-white px-2.5 text-sm font-medium"
          >
            {Array.from({ length: lastYear - firstYear + 1 }, (_, i) => lastYear - i).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setView(new Date(year, month + 1, 1))}
            disabled={!!max && toYmd(new Date(year, month + 1, 1)) > max}
            aria-label="Next month"
            className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-primary-tint hover:text-primary disabled:opacity-30"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((d) => (
            <span key={d} className="pb-1 text-xs font-medium text-muted-foreground">
              {d}
            </span>
          ))}
          {days.map((d) => {
            const ymd = toYmd(d);
            const isSelected = ymd === selected;
            return (
              <button
                key={ymd}
                type="button"
                onClick={() => pick(ymd)}
                disabled={outOfRange(ymd)}
                aria-label={d.toDateString()}
                aria-pressed={isSelected}
                className={cn(
                  "tnum h-9 rounded-lg text-sm transition hover:bg-primary-tint hover:text-primary disabled:pointer-events-none disabled:opacity-30",
                  d.getMonth() !== month && "text-muted-foreground/60",
                  ymd === today && "font-semibold text-primary ring-1 ring-inset ring-primary/40",
                  isSelected &&
                    "bg-primary font-semibold text-primary-foreground ring-0 hover:bg-primary-hover hover:text-primary-foreground",
                )}
              >
                {d.getDate()}
              </button>
            );
          })}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-sm font-medium">
          <button
            type="button"
            onClick={() => pick("")}
            className="rounded-lg px-2.5 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => pick(today)}
            disabled={outOfRange(today)}
            className="rounded-lg px-2.5 py-1.5 text-primary hover:bg-primary-tint disabled:opacity-30"
          >
            Today
          </button>
        </div>
      </div>
    </div>
  );
}
