import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Clock3, UserRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { doctors } from "@/api";
import { AppointmentBadge } from "@/components/app/badges";
import { EmptyState, PageHeader, Panel, SkeletonRows } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cairoYmd, fmtPlainDate, fmtTime } from "@/lib/format";

export default function DoctorSchedulePage() {
  const [date, setDate] = useState(cairoYmd());
  const q = useQuery({
    queryKey: ["doctor", "appointments", date],
    queryFn: () => doctors.myAppointments(date),
  });

  return (
    <>
      <PageHeader
        title="My schedule"
        description="Review your appointments for any day and open a patient’s visit."
        actions={
          <div className="flex items-center gap-2 rounded-xl border border-border bg-white p-1.5 shadow-sm">
            <CalendarDays className="ml-2 size-4 text-muted-foreground" aria-hidden />
            <Input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              aria-label="Schedule date"
              className="h-9 w-40 border-0 px-2 shadow-none focus:ring-0"
            />
            <Button variant="outline" size="sm" onClick={() => setDate(cairoYmd())}>
              Today
            </Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-lg font-semibold">{fmtPlainDate(date)}</h2>
        {q.data && (
          <p className="text-sm text-muted-foreground">
            {q.data.length} {q.data.length === 1 ? "appointment" : "appointments"}
          </p>
        )}
      </div>

      {q.isLoading ? (
        <Panel>
          <SkeletonRows rows={4} />
        </Panel>
      ) : q.isError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load your schedule. Please try again.
          <Button variant="outline" size="sm" className="ml-3" onClick={() => q.refetch()}>
            Retry
          </Button>
        </Panel>
      ) : !q.data?.length ? (
        <Panel>
          <EmptyState
            title="No appointments for this day"
            description="Choose another date to view your schedule."
          />
        </Panel>
      ) : (
        <ol className="space-y-3">
          {q.data.map((appointment) => (
            <li key={appointment.id}>
              <Panel className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-4">
                    <div className="flex min-w-[4.5rem] flex-col items-center rounded-2xl bg-primary-tint px-3 py-2 text-primary">
                      <Clock3 className="size-4" aria-hidden />
                      <span className="tnum mt-1 text-sm font-bold">
                        {fmtTime(appointment.appointmentDateTime)}
                      </span>
                    </div>
                    <div className="min-w-0 pt-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <UserRound className="size-4 text-muted-foreground" aria-hidden />
                        <h3 className="truncate font-semibold">{appointment.patient.fullName}</h3>
                      </div>
                      {appointment.complaint ? (
                        <p className="mt-2 max-w-2xl text-sm leading-5 text-muted-foreground">
                          <span className="font-medium text-slate-700">Complaint:</span>{" "}
                          {appointment.complaint}
                        </p>
                      ) : (
                        <p className="mt-2 text-sm text-muted-foreground">No complaint recorded</p>
                      )}
                    </div>
                  </div>
                  <div className="flex w-full flex-wrap items-center justify-between gap-3 border-t border-border pt-3 sm:w-auto sm:justify-end sm:border-0 sm:pt-0">
                    <AppointmentBadge status={appointment.status} />
                    <Link
                      to={`/doctor/patients/${appointment.patient.id}/history?appointmentId=${appointment.id}`}
                    >
                      <Button size="sm">
                        Open visit
                        <ArrowUpRight aria-hidden />
                      </Button>
                    </Link>
                  </div>
                </div>
              </Panel>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
