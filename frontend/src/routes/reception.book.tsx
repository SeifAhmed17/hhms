import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CalendarDays, CheckCircle2, Pencil, UserRound, X } from "@/components/ui/icons";
import { toast } from "@/components/ui/toast";
import type { AppointmentSummary, ContactPatient, Paged } from "@/api/types";
import { api } from "@/lib/api";
import { AppointmentBadge, PaidBadge } from "@/components/app/badges";
import { BookingFlow } from "@/components/app/booking-flow";
import {
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Panel,
  SkeletonRows,
} from "@/components/app/common";
import { PatientLookup } from "@/components/app/patient-lookup";
import { Button, buttonVariants } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/format";
import { handleApiError } from "@/lib/api-errors";
import { cn } from "@/lib/utils";

type BookingLocationState = { patient?: Pick<ContactPatient, "id" | "fullName"> };
type SelectedPatient = Pick<ContactPatient, "id" | "fullName">;
type BookingView = "new" | "manage";
type PendingAction = {
  kind: "cancel" | "replace";
  appointment: AppointmentSummary;
};

export default function ReceptionBookPage() {
  const location = useLocation();
  const initialPatient = (location.state as BookingLocationState | null)?.patient ?? null;
  const [patient, setPatient] = useState<SelectedPatient | null>(initialPatient);
  const [view, setView] = useState<BookingView>("new");
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [rebooking, setRebooking] = useState<AppointmentSummary | null>(null);
  const [bookedAppointment, setBookedAppointment] = useState<AppointmentSummary | null>(null);
  const [bookingsReload, setBookingsReload] = useState(0);

  useEffect(() => {
    const nextPatient = (location.state as BookingLocationState | null)?.patient;
    if (nextPatient) {
      setPatient(nextPatient);
      setView("new");
      setBookedAppointment(null);
      setRebooking(null);
    }
  }, [location.key, location.state]);

  async function confirmAction() {
    if (!pendingAction) return;
    const action = pendingAction;
    try {
      await api.post(`/appointments/${action.appointment.id}/cancel`, {
        rowVersion: action.appointment.rowVersion,
      });
      if (action.kind === "replace") {
        setRebooking(action.appointment);
        setView("new");
        toast.success("Original booking cancelled. Choose a replacement appointment.");
      } else {
        toast.success("Booking deleted from the active schedule.");
      }
    } catch (error) {
      handleApiError(error);
    } finally {
      setPendingAction(null);
      setBookingsReload((value) => value + 1);
    }
  }

  if (!patient) {
    return (
      <>
        <PageHeader
          title="Patient booking"
          description="Find a patient to book an appointment or manage their existing bookings."
        />
        <PatientLookup
          actionLabel="Select patient"
          onSelect={(selectedPatient) => {
            setPatient({ id: selectedPatient.id, fullName: selectedPatient.fullName });
            setView("new");
            setRebooking(null);
            setBookedAppointment(null);
          }}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Patient booking"
        description="Create a new appointment or manage this patient's existing bookings."
        actions={
          <Button
            variant="outline"
            onClick={() => {
              setPatient(null);
              setRebooking(null);
              setBookedAppointment(null);
              setView("new");
            }}
          >
            <UserRound /> Change patient
          </Button>
        }
      />

      <Panel className="mb-6 flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary-tint text-primary">
            <UserRound className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Selected patient
            </p>
            <p className="mt-1 font-semibold">{patient.fullName}</p>
          </div>
        </div>
        <div
          className="inline-flex gap-1 rounded-xl border border-border bg-slate-50 p-1"
          role="tablist"
          aria-label="Patient bookings"
        >
          <ViewTab selected={view === "new"} onClick={() => setView("new")}>
            <CalendarDays /> New booking
          </ViewTab>
          <ViewTab selected={view === "manage"} onClick={() => setView("manage")}>
            <Pencil /> Manage bookings
          </ViewTab>
        </div>
      </Panel>

      {view === "new" ? (
        bookedAppointment ? (
          <BookingConfirmation
            appointment={bookedAppointment}
            replaces={rebooking}
            onManage={() => {
              setBookedAppointment(null);
              setRebooking(null);
              setView("manage");
            }}
          />
        ) : (
          <>
            {rebooking && (
              <Panel className="mb-5 border-warning-border bg-warning-tint p-4">
                <p className="font-semibold">Choose a replacement time</p>
                <p className="mt-1 text-sm leading-6 text-fg-secondary">
                  The previous booking with {rebooking.doctor.fullName} on{" "}
                  {fmtDateTime(rebooking.appointmentDateTime)} has been cancelled. Complete a new
                  booking below.
                </p>
              </Panel>
            )}
            <BookingFlow
              patient={patient}
              patientStep={() => null}
              onDone={(appointment) => {
                setBookedAppointment(appointment);
                setBookingsReload((value) => value + 1);
                return null;
              }}
            />
          </>
        )
      ) : (
        <PatientBookings
          patientId={patient.id}
          reload={bookingsReload}
          onCancel={(appointment) => setPendingAction({ kind: "cancel", appointment })}
          onReplace={(appointment) => setPendingAction({ kind: "replace", appointment })}
        />
      )}

      <ConfirmDialog
        open={!!pendingAction}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={pendingAction?.kind === "replace" ? "Update this booking?" : "Delete this booking?"}
        description={pendingAction ? actionDescription(pendingAction, patient.fullName) : undefined}
        confirmLabel={
          pendingAction?.kind === "replace" ? "Continue to replacement" : "Delete booking"
        }
        onConfirm={confirmAction}
        destructive={pendingAction?.kind !== "replace"}
      />
    </>
  );
}

function actionDescription(action: PendingAction, patientName: string) {
  const { appointment } = action;
  const paymentNote = appointment.isPaid
    ? " This appointment is paid; its receipt stays on record and any refund is handled separately."
    : "";
  if (action.kind === "replace") {
    return `The existing appointment with ${appointment.doctor.fullName} on ${fmtDateTime(appointment.appointmentDateTime)} will be cancelled. You can then book a replacement time for ${patientName}. The original cannot be restored if you leave or cannot complete the new booking.${paymentNote}`;
  }
  return `The appointment with ${appointment.doctor.fullName} on ${fmtDateTime(appointment.appointmentDateTime)} will be cancelled and retained in the patient's history.${paymentNote}`;
}

function ViewTab({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition [&_svg]:size-4",
        selected ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-900",
      )}
    >
      {children}
    </button>
  );
}

function PatientBookings({
  patientId,
  reload,
  onCancel,
  onReplace,
}: {
  patientId: string;
  reload: number;
  onCancel: (appointment: AppointmentSummary) => void;
  onReplace: (appointment: AppointmentSummary) => void;
}) {
  const [bookings, setBookings] = useState<Paged<AppointmentSummary>>();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setHasError(false);
    api
      .get<Paged<AppointmentSummary>>("/appointments", {
        params: {
          patientId,
          page: 1,
          pageSize: 100,
        },
      })
      .then(({ data: response }) => {
        if (active) setBookings(response);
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
  }, [patientId, reload, retry]);

  return (
    <Panel className="overflow-hidden">
      {isLoading ? (
        <SkeletonRows rows={4} />
      ) : hasError ? (
        <div className="p-6">
          <p className="text-sm text-destructive">Patient bookings could not be loaded.</p>
          <Button className="mt-3" variant="outline" onClick={() => setRetry((value) => value + 1)}>
            Try again
          </Button>
        </div>
      ) : bookings?.items.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b bg-slate-50/80 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">
                  Date &amp; time
                </th>
                <th scope="col" className="px-5 py-3 font-semibold">
                  Doctor
                </th>
                <th scope="col" className="px-5 py-3 font-semibold">
                  Status
                </th>
                <th scope="col" className="px-5 py-3 font-semibold">
                  Payment
                </th>
                <th scope="col" className="px-5 py-3 font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {bookings.items.map((appointment) => {
                const canReplace =
                  appointment.status === "Booked" &&
                  new Date(appointment.appointmentDateTime).getTime() > Date.now();
                const canCancel = appointment.status === "Booked";

                return (
                  <tr key={appointment.id} className="transition hover:bg-slate-50/70">
                    <td className="tnum px-5 py-4 font-medium text-slate-900">
                      {fmtDateTime(appointment.appointmentDateTime)}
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
                      {canCancel ? (
                        <div className="flex items-center gap-2">
                          {canReplace && (
                            <Button size="sm" onClick={() => onReplace(appointment)}>
                              <Pencil /> Update
                            </Button>
                          )}
                          <Button variant="outline" size="sm" onClick={() => onCancel(appointment)}>
                            <X /> Delete
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">No actions available</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No appointments for this patient"
          description="New bookings will appear here after they are created."
        />
      )}
    </Panel>
  );
}

function BookingConfirmation({
  appointment,
  replaces,
  onManage,
}: {
  appointment: AppointmentSummary;
  replaces: AppointmentSummary | null;
  onManage: () => void;
}) {
  return (
    <Panel className="max-w-xl p-6 sm:p-8">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-success-tint text-success">
        <CheckCircle2 className="size-6" aria-hidden />
      </span>
      <h2 className="mt-4 text-2xl font-semibold">
        {replaces ? "Replacement appointment booked" : "Appointment booked"}
      </h2>
      {replaces && (
        <p className="mt-2 text-sm text-fg-secondary">
          The previous appointment was cancelled and kept in the patient's history.
        </p>
      )}
      <p className="mt-2 text-sm leading-6 text-fg-secondary">
        {appointment.patient.fullName}
        <br />
        {appointment.doctor.fullName} · {appointment.doctor.departmentName}
        <br />
        <span className="tnum">{fmtDateTime(appointment.appointmentDateTime)}</span>
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button onClick={onManage}>Manage bookings</Button>
        <Link to="/reception/checkin" className={cn(buttonVariants({ variant: "outline" }))}>
          Return to check-in
        </Link>
        <Link
          to={`/reception/patients/${appointment.patient.id}`}
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          View patient
        </Link>
      </div>
    </Panel>
  );
}
