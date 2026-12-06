import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarPlus } from "@/components/ui/icons";
import { toast } from "@/components/ui/toast";
import type { AppointmentStatus, AppointmentSummary, Paged } from "@/api/types";
import { api } from "@/lib/api";
import { fmtDate, fmtTime } from "@/lib/format";
import { handleApiError } from "@/lib/api-errors";
import { AppointmentBadge, PaidBadge } from "@/components/app/badges";
import {
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Pager,
  Panel,
  SkeletonRows,
} from "@/components/app/common";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STATUSES: { value: AppointmentStatus; label: string }[] = [
  { value: "Booked", label: "Booked" },
  { value: "CheckedIn", label: "Checked-in" },
  { value: "Completed", label: "Completed" },
  { value: "Cancelled", label: "Cancelled" },
];

const FILTER_CLASS =
  "h-11 w-44 rounded-xl border border-input bg-white px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10";

export default function MyAppointments() {
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [status, setStatus] = useState<AppointmentStatus | "">("");
  const [paid, setPaid] = useState<"" | "true" | "false">("");
  const filtered = status !== "" || paid !== "";
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState<AppointmentSummary | null>(null);
  const [results, setResults] = useState<Paged<AppointmentSummary>>();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reload, setReload] = useState(0);
  const now = useMemo(() => new Date().toISOString(), [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setHasError(false);
    const res = api
      .get<Paged<AppointmentSummary>>("/appointments/mine", {
        params: {
          ...(tab === "upcoming" ? { from: now } : { to: now }),
          ...(status ? { status } : {}),
          ...(paid ? { isPaid: paid } : {}),
          page,
          pageSize: 10,
        },
      })
      .then(({ data: response }) => {
        if (active) setResults(response);
      })
      .catch(() => {
        if (active) setHasError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tab, status, paid, page, now, reload]);

  return (
    <>
      <PageHeader
        title="My appointments"
        actions={
          <Link to="/portal/book" className={buttonVariants()}>
            <CalendarPlus /> Book
          </Link>
        }
      />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Appointment list"
          className="inline-flex gap-1 rounded-2xl border border-border bg-white p-1.5 shadow-sm"
        >
          {(["upcoming", "past"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => {
                setTab(value);
                setPage(1);
              }}
              className={cn(
                "rounded-xl px-5 py-2.5 text-sm font-semibold capitalize transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
                tab === value
                  ? "bg-primary text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
              )}
            >
              {value}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <select
            aria-label="Filter appointments by status"
            className={FILTER_CLASS}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as AppointmentStatus | "");
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter appointments by payment"
            className={FILTER_CLASS}
            value={paid}
            onChange={(event) => {
              setPaid(event.target.value as "" | "true" | "false");
              setPage(1);
            }}
          >
            <option value="">Paid and unpaid</option>
            <option value="true">Paid</option>
            <option value="false">Unpaid</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <Panel>
          <SkeletonRows rows={3} />
        </Panel>
      ) : hasError ? (
        <Panel className="p-5">
          <p className="text-sm text-destructive">Appointments could not be loaded.</p>
          <Button
            className="mt-3"
            variant="outline"
            onClick={() => setReload((value) => value + 1)}
          >
            Try again
          </Button>
        </Panel>
      ) : !results?.items.length ? (
        <Panel>
          <EmptyState
            title={
              filtered
                ? "No appointments match these filters"
                : tab === "upcoming"
                  ? "No upcoming appointments"
                  : "No past appointments"
            }
            description={
              !filtered && tab === "upcoming"
                ? "When you book an appointment it will appear here."
                : undefined
            }
            action={
              filtered ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setStatus("");
                    setPaid("");
                    setPage(1);
                  }}
                >
                  Clear filters
                </Button>
              ) : tab === "upcoming" ? (
                <Link to="/portal/book" className={buttonVariants()}>
                  Book an appointment
                </Link>
              ) : undefined
            }
          />
        </Panel>
      ) : (
        <>
          <ul className="space-y-3">
            {results.items.map((a) => (
              <li key={a.id} className="rounded-lg border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="tnum font-medium">
                      {fmtDate(a.appointmentDateTime)} . {fmtTime(a.appointmentDateTime)}
                    </p>
                    <p className="mt-0.5 text-sm text-fg-secondary">
                      {a.doctor.fullName} · {a.doctor.departmentName}
                    </p>
                    {a.complaint && (
                      <p className="mt-1 text-sm text-muted-foreground">{a.complaint}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <AppointmentBadge status={a.status} />
                    {a.status !== "Cancelled" && <PaidBadge paid={a.isPaid} />}
                  </div>
                </div>
                {a.status === "Booked" && (
                  <div className="mt-3 border-t pt-3">
                    <Button variant="outline" size="sm" onClick={() => setCancelling(a)}>
                      Cancel appointment
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Panel className="mt-3 border-0 bg-transparent">
            <Pager
              page={results.page}
              pageSize={results.pageSize}
              totalCount={results.totalCount}
              onPage={setPage}
            />
          </Panel>
        </>
      )}

      <ConfirmDialog
        open={!!cancelling}
        onOpenChange={(o) => !o && setCancelling(null)}
        title={cancelling ? `Cancel your appointment with ${cancelling.doctor.fullName}?` : ""}
        description={
          cancelling
            ? `${fmtDate(cancelling.appointmentDateTime)} at ${fmtTime(cancelling.appointmentDateTime)}. This can't be undone.`
            : undefined
        }
        confirmLabel="Cancel appointment"
        onConfirm={async () => {
          if (!cancelling) return;
          try {
            await api.post(`/appointments/${cancelling.id}/cancel`, {
              rowVersion: cancelling.rowVersion,
            });
            toast.success("Appointment cancelled.");
          } catch (e) {
            handleApiError(e);
          } finally {
            setReload((value) => value + 1);
          }
        }}
      />
    </>
  );
}
