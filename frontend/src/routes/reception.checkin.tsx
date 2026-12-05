import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Check,
  Clock3,
  Search,
  X,
} from "@/components/ui/icons";
import type { IconComponent } from "@/components/ui/icons";
import { toast } from "@/components/ui/toast";
import type { AppointmentSummary, AppointmentStatus, Doctor, Paged } from "@/api/types";
import { api } from "@/lib/api";
import { AppointmentBadge, PaidBadge } from "@/components/app/badges";
import {
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Panel,
  SkeletonRows,
} from "@/components/app/common";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cairoYmd, fmtTime } from "@/lib/format";
import { handleApiError } from "@/lib/api-errors";
import { cn } from "@/lib/utils";

type StatusFilter = "All" | AppointmentStatus;

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "All", label: "All" },
  { value: "Booked", label: "Booked" },
  { value: "CheckedIn", label: "Checked in" },
  { value: "Completed", label: "Completed" },
  { value: "Cancelled", label: "Cancelled" },
];

export default function ReceptionCheckInPage() {
  const [date, setDate] = useState(cairoYmd());
  const [doctorId, setDoctorId] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("All");
  const [cancelling, setCancelling] = useState<AppointmentSummary | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [doctorList, setDoctorList] = useState<Doctor[]>([]);
  const [doctorsError, setDoctorsError] = useState(false);
  const [doctorsRetry, setDoctorsRetry] = useState(0);
  const [appointmentsForDate, setAppointmentsForDate] = useState<AppointmentSummary[]>([]);
  const [totalAppointments, setTotalAppointments] = useState(0);
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);
  const [appointmentsError, setAppointmentsError] = useState(false);
  const [appointmentsRetry, setAppointmentsRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setDoctorsError(false);
    api
      .get<Doctor[]>("/doctors")
      .then(({ data: response }) => {
        if (active) setDoctorList(response);
      })
      .catch(() => {
        if (active) setDoctorsError(true);
      });

    return () => {
      active = false;
    };
  }, [doctorsRetry]);

  useEffect(() => {
    let active = true;
    setAppointmentsLoading(true);
    setAppointmentsError(false);
    api
      .get<Paged<AppointmentSummary>>("/appointments", {
        params: {
          date,
          ...(doctorId ? { doctorId } : {}),
          page: 1,
          pageSize: 100,
        },
      })
      .then(({ data: response }) => {
        if (active) {
          setAppointmentsForDate(response.items);
          setTotalAppointments(response.totalCount);
        }
      })
      .catch(() => {
        if (active) setAppointmentsError(true);
      })
      .finally(() => {
        if (active) setAppointmentsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [date, doctorId, appointmentsRetry]);

  const needle = search.trim().toLowerCase();
  const visibleAppointments = appointmentsForDate.filter(
    (appointment) =>
      (!needle || appointment.patient.fullName.toLowerCase().includes(needle)) &&
      (status === "All" || appointment.status === status),
  );
  const waitingCount = appointmentsForDate.filter((appointment) => appointment.status === "Booked").length;
  const checkedInCount = appointmentsForDate.filter(
    (appointment) => appointment.status === "CheckedIn",
  ).length;

  async function checkIn(appointment: AppointmentSummary) {
    setCheckingIn(true);
    try {
      await api.post(`/appointments/${appointment.id}/check-in`, {
        rowVersion: appointment.rowVersion,
      });
      toast.success(`${appointment.patient.fullName} checked in.`);
    } catch (error) {
      handleApiError(error);
    } finally {
      setCheckingIn(false);
      setAppointmentsRetry((value) => value + 1);
    }
  }

  async function cancelAppointment() {
    if (!cancelling) return;
    try {
      await api.post(`/appointments/${cancelling.id}/cancel`, {
        rowVersion: cancelling.rowVersion,
      });
      toast.success("Appointment cancelled.");
    } catch (error) {
      handleApiError(error);
    } finally {
      setCancelling(null);
      setAppointmentsRetry((value) => value + 1);
    }
  }

  return (
    <>
      <PageHeader
        title="Patient check-in"
        description="Welcome patients and keep today's appointments moving."
        actions={
          <Link to="/reception/book" className={buttonVariants()}>
            <CalendarDays /> Book appointment
          </Link>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <SummaryCard
          label="Appointments"
          value={appointmentsLoading ? "—" : totalAppointments}
          icon={CalendarDays}
        />
        <SummaryCard
          label="Waiting to check in"
          value={waitingCount}
          icon={Clock3}
          tone="warning"
        />
        <SummaryCard label="Checked in" value={checkedInCount} icon={Check} tone="success" />
      </div>

      <Panel className="mb-5 p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_1.2fr_auto] md:items-end">
          <div>
            <label htmlFor="checkin-date" className="mb-1.5 block text-sm font-medium">
              Appointment date
            </label>
            <Input
              id="checkin-date"
              type="date"
              className="tnum"
              value={date}
              onChange={(event) => setDate(event.target.value || cairoYmd())}
            />
          </div>
          <div>
            <label htmlFor="checkin-doctor" className="mb-1.5 block text-sm font-medium">
              Doctor
            </label>
            <select
              id="checkin-doctor"
              value={doctorId}
              onChange={(event) => setDoctorId(event.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
            >
              <option value="">All doctors</option>
              {doctorList.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              aria-label="Search patients by name"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Patient name"
              className="pl-10"
            />
          </div>
        </div>
      </Panel>
      {doctorsError && (
        <div className="-mt-2 mb-5 flex flex-wrap items-center gap-3 text-sm text-destructive" role="alert">
          <span>Doctor list could not be loaded.</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDoctorsRetry((value) => value + 1)}
          >
            Try again
          </Button>
        </div>
      )}

      <div
        className="mb-4 flex flex-wrap gap-1 rounded-2xl border border-border bg-white p-1.5 shadow-sm sm:inline-flex"
        role="tablist"
        aria-label="Appointment status"
      >
        {STATUS_FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={status === value}
            onClick={() => setStatus(value)}
            className={cn(
              "rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
              status === value
                ? "bg-primary text-white shadow-sm"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <AppointmentResults
        appointments={visibleAppointments}
        isLoading={appointmentsLoading}
        isError={appointmentsError}
        isToday={date === cairoYmd()}
        hasFilters={Boolean(needle) || status !== "All"}
        checkingIn={checkingIn}
        onRetry={() => setAppointmentsRetry((value) => value + 1)}
        onCheckIn={(appointment) => void checkIn(appointment)}
        onCancel={setCancelling}
      />

      <ConfirmDialog
        open={!!cancelling}
        onOpenChange={(open) => !open && setCancelling(null)}
        title={cancelling ? `Cancel ${cancelling.patient.fullName}'s appointment?` : ""}
        description={
          cancelling
            ? `${cancelling.doctor.fullName} at ${fmtTime(cancelling.appointmentDateTime)}. This cannot be undone.`
            : undefined
        }
        confirmLabel="Cancel appointment"
        onConfirm={cancelAppointment}
      />
    </>
  );
}

function AppointmentResults({
  appointments,
  isLoading,
  isError,
  isToday,
  hasFilters,
  checkingIn,
  onRetry,
  onCheckIn,
  onCancel,
}: {
  appointments: AppointmentSummary[];
  isLoading: boolean;
  isError: boolean;
  isToday: boolean;
  hasFilters: boolean;
  checkingIn: boolean;
  onRetry: () => void;
  onCheckIn: (appointment: AppointmentSummary) => void;
  onCancel: (appointment: AppointmentSummary) => void;
}) {
  return (
    <Panel className="overflow-hidden">
      {isLoading ? (
        <SkeletonRows rows={5} />
      ) : isError ? (
        <div className="p-6">
          <p className="text-sm text-destructive">Appointments could not be loaded.</p>
          <Button className="mt-3" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : appointments.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b bg-slate-50/80 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">Time</th>
                <th scope="col" className="px-5 py-3 font-semibold">Patient</th>
                <th scope="col" className="px-5 py-3 font-semibold">Doctor</th>
                <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                <th scope="col" className="px-5 py-3 font-semibold">Payment</th>
                <th scope="col" className="px-5 py-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {appointments.map((appointment) => (
                <tr key={appointment.id} className="transition hover:bg-slate-50/70">
                  <td className="tnum px-5 py-4 font-semibold text-slate-900">
                    {fmtTime(appointment.appointmentDateTime)}
                  </td>
                  <td className="px-5 py-4">
                    <Link
                      to={`/reception/patients/${appointment.patient.id}`}
                      className="font-semibold text-slate-900 hover:text-primary hover:underline"
                    >
                      {appointment.patient.fullName}
                    </Link>
                  </td>
                  <td className="px-5 py-4">
                    <span className="block font-medium">{appointment.doctor.fullName}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {appointment.doctor.departmentName}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <AppointmentBadge status={appointment.status} />
                  </td>
                  <td className="px-5 py-4">
                    <PaidBadge paid={appointment.isPaid} />
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      {appointment.status === "Booked" ? (
                        <>
                          <Button
                            size="sm"
                            disabled={!isToday || checkingIn}
                            onClick={() => onCheckIn(appointment)}
                            title={
                              !isToday
                                ? "Check-in is only available on the appointment date"
                                : undefined
                            }
                          >
                            <Check /> {checkingIn ? "Checking in…" : "Check in"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Cancel ${appointment.patient.fullName}'s appointment`}
                            onClick={() => onCancel(appointment)}
                          >
                            <X />
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">No action needed</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title={hasFilters ? "No matching appointments" : "No appointments for this date"}
          description={
            hasFilters
              ? "Try changing the search or status filter."
              : "Appointments booked for this day will appear here."
          }
          action={
            <Link to="/reception/book" className={buttonVariants({ variant: "outline" })}>
              Book an appointment
            </Link>
          }
        />
      )}
    </Panel>
  );
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  tone = "info",
}: {
  label: string;
  value: string | number;
  icon: IconComponent;
  tone?: "info" | "warning" | "success";
}) {
  const colors = {
    info: "bg-primary-tint text-primary",
    warning: "bg-warning-tint text-warning",
    success: "bg-success-tint text-success",
  };
  return (
    <Panel className="flex items-center gap-4 p-4">
      <span className={cn("flex size-11 items-center justify-center rounded-2xl", colors[tone])}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span>
        <span className="block text-xs font-medium text-muted-foreground">{label}</span>
        <span className="tnum mt-1 block text-2xl font-semibold tracking-tight">{value}</span>
      </span>
    </Panel>
  );
}
