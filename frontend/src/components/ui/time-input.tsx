import { useId, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { Clock } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

/**
 * A time field with an hour / minute / AM-PM picker in the site's style. Typing the time still
 * works; the picker sets the value through the input itself, so the caller's onChange runs as usual.
 * className sizes the field; inputClassName styles the input.
 */
export function TimeInput({
  className,
  inputClassName,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { inputClassName?: string }) {
  const key = useId().replace(/[^\w-]/g, "");
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState("");

  const [h24 = 9, minute = 0] = value ? value.split(":").map(Number) : [];
  const hour = h24 % 12 || 12;
  const period = h24 < 12 ? "AM" : "PM";

  const open = () => {
    setValue(inputRef.current?.value ?? "");
    // Once the picker shows, scroll each column to its chosen item.
    requestAnimationFrame(() =>
      popoverRef.current?.querySelectorAll<HTMLElement>("[data-column]").forEach((column) => {
        const chosen = column.querySelector<HTMLElement>('[aria-pressed="true"]');
        if (chosen)
          column.scrollTop = chosen.offsetTop - (column.clientHeight - chosen.offsetHeight) / 2;
      }),
    );
  };
  const set = (next: { hour?: number; minute?: number; period?: string }) => {
    const input = inputRef.current;
    if (!input) return;
    const h = ((next.hour ?? hour) % 12) + ((next.period ?? period) === "PM" ? 12 : 0);
    const time = `${pad(h)}:${pad(next.minute ?? minute)}`;
    // Set the value the way typing does, so React's onChange fires.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, time);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    setValue(time);
  };

  const column = (label: string, items: { text: string; chosen: boolean; pick: () => void }[]) => (
    <div
      data-column
      role="group"
      aria-label={label}
      className="relative flex h-56 w-14 flex-col gap-0.5 overflow-y-auto"
    >
      {items.map((item) => (
        <button
          key={item.text}
          type="button"
          onClick={item.pick}
          aria-pressed={item.chosen}
          className={cn(
            "tnum h-9 shrink-0 rounded-lg text-sm transition hover:bg-primary-tint hover:text-primary",
            item.chosen &&
              "bg-primary font-semibold text-primary-foreground hover:bg-primary-hover hover:text-primary-foreground",
          )}
        >
          {item.text}
        </button>
      ))}
    </div>
  );

  return (
    <div
      className={cn("relative", className)}
      style={{ anchorName: `--time-${key}` } as CSSProperties}
    >
      <Input
        ref={inputRef}
        type="time"
        className={cn(
          "tnum [&::-webkit-calendar-picker-indicator]:hidden",
          inputClassName,
          "pr-11",
        )}
        {...props}
      />
      <button
        type="button"
        popoverTarget={`time-${key}`}
        onClick={open}
        disabled={props.disabled}
        aria-label="Open time picker"
        className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-primary-tint hover:text-primary disabled:pointer-events-none disabled:opacity-50"
      >
        <Clock className="size-4" aria-hidden />
      </button>
      <div
        ref={popoverRef}
        id={`time-${key}`}
        popover="auto"
        style={{ positionAnchor: `--time-${key}` } as CSSProperties}
        className="date-popover rounded-2xl border border-border bg-white p-2 text-foreground shadow-lg"
      >
        <div className="flex gap-1">
          {column(
            "Hour",
            HOURS.map((h) => ({
              text: pad(h),
              chosen: !!value && h === hour,
              pick: () => set({ hour: h }),
            })),
          )}
          {column(
            "Minute",
            MINUTES.map((m) => ({
              text: pad(m),
              chosen: !!value && m === minute,
              pick: () => set({ minute: m }),
            })),
          )}
          {column(
            "AM or PM",
            ["AM", "PM"].map((p) => ({
              text: p,
              chosen: !!value && p === period,
              pick: () => set({ period: p }),
            })),
          )}
        </div>
        <div className="mt-2 flex justify-end border-t border-border pt-2">
          <button
            type="button"
            onClick={() => {
              popoverRef.current?.hidePopover();
              inputRef.current?.focus();
            }}
            className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-primary hover:bg-primary-tint"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
