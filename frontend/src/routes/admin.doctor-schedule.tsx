import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarClock, Clock3 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { doctors, staff, type AppointmentSummary, type DayOfWeek, type ScheduleDay } from "@/api";
import { EmptyState, PageHeader, Panel, SkeletonRows, SubmitButton } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { fmtPlainDate, fmtTime } from "@/lib/format";
import { toast } from "sonner";

const DAYS: DayOfWeek[] = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
];

type DayRow = { dayOfWeek: DayOfWeek; enabled: boolean; startTime: string; endTime: string };
const emptyWeek = (): DayRow[] =>
  DAYS.map((dayOfWeek) => ({ dayOfWeek, enabled: false, startTime: "09:00", endTime: "17:00" }));

function toRows(schedule: ScheduleDay[]): DayRow[] {
  return emptyWeek().map((row) => {
    const current = schedule.find((day) => day.dayOfWeek === row.dayOfWeek);
    return current
      ? { ...row, enabled: true, startTime: current.startTime, endTime: current.endTime }
      : row;
  });
}

function conflictAppointments(error: unknown): AppointmentSummary[] {
  if (!isStatus(error, 409)) return [];
  const appointments = error.problem["appointments"];
  return Array.isArray(appointments) ? (appointments as AppointmentSummary[]) : [];
}

export default function AdminDoctorSchedulePage() {
  const { doctorId = "" } = useParams();
  const [rows, setRows] = useState<DayRow[]>(emptyWeek);
  const [conflicts, setConflicts] = useState<AppointmentSummary[]>([]);
  const qc = useQueryClient();
  const doctorQuery = useQuery({
    queryKey: ["admin", "staff", "detail", doctorId],
    queryFn: () => staff.get(doctorId),
    enabled: Boolean(doctorId),
  });
  const scheduleQuery = useQuery({
    queryKey: ["doctors", doctorId, "schedule"],
    queryFn: () => doctors.schedule(doctorId),
    enabled: Boolean(doctorId),
  });

  useEffect(() => {
    if (scheduleQuery.data) setRows(toRows(scheduleQuery.data));
  }, [scheduleQuery.data]);

  const save = useMutation({
    mutationFn: () => {
      const invalid = rows.find(
        (row) => row.enabled && (!row.startTime || !row.endTime || row.endTime <= row.startTime),
      );
      if (invalid) throw new Error(`${invalid.dayOfWeek}: end time must be after start time.`);
      const schedule: ScheduleDay[] = rows
        .filter((row) => row.enabled)
        .map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime }));
      return doctors.saveSchedule(doctorId, schedule);
    },
    onSuccess: async (schedule) => {
      setRows(toRows(schedule));
      setConflicts([]);
      toast.success("Doctor working hours saved.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["doctors", doctorId, "schedule"] }),
        qc.invalidateQueries({ queryKey: ["doctors"] }),
      ]);
    },
    onError: (error) => {
      if (error instanceof Error && !("status" in error)) {
        toast.error(error.message);
        return;
      }
      const affected = conflictAppointments(error);
      if (affected.length) {
        setConflicts(affected);
        toast.error(
          "Working hours were not changed because appointments fall outside the new hours.",
        );
      } else handleApiError(error);
    },
  });

  const isLoading = doctorQuery.isLoading || scheduleQuery.isLoading;
  const invalidDoctor = doctorQuery.data && doctorQuery.data.role !== "Doctor";

  return (
    <>
      <PageHeader
        title={
          doctorQuery.data?.role === "Doctor"
            ? `${doctorQuery.data.firstName} ${doctorQuery.data.lastName}`
            : "Doctor working hours"
        }
        description="Choose the working days and set the hospital-time start and end for each day."
        actions={
          <Link to="/admin/schedules">
            <Button variant="outline">
              <ArrowLeft aria-hidden /> All doctors
            </Button>
          </Link>
        }
      />

      {isLoading ? (
        <Panel>
          <SkeletonRows rows={6} />
        </Panel>
      ) : doctorQuery.isError || scheduleQuery.isError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load this doctor’s schedule.
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => {
              void doctorQuery.refetch();
              void scheduleQuery.refetch();
            }}
          >
            Retry
          </Button>
        </Panel>
      ) : invalidDoctor ? (
        <Panel>
          <EmptyState
            title="This account is not a doctor"
            description="Open a doctor account to manage weekly working hours."
          />
        </Panel>
      ) : (
        <>
          <Panel className="mb-4 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-slate-50/70 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary-tint text-primary">
                  <CalendarClock className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="font-semibold">Weekly schedule</p>
                  <p className="text-sm text-muted-foreground">
                    {doctorQuery.data?.departmentId ? "Doctor schedule" : "No department assigned"}
                    {doctorQuery.data?.appointmentDurationMinutes
                      ? ` · ${doctorQuery.data.appointmentDurationMinutes}-minute appointments`
                      : ""}
                  </p>
                </div>
              </div>
              <span
                className={
                  doctorQuery.data?.isActive
                    ? "rounded-full border border-success-border bg-success-tint px-2.5 py-1 text-xs font-semibold text-success"
                    : "rounded-full border border-border bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
                }
              >
                {doctorQuery.data?.isActive ? "Active account" : "Inactive account"}
              </span>
            </div>
            <div className="divide-y divide-border">
              {rows.map((row) => (
                <div
                  key={row.dayOfWeek}
                  className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(8rem,1fr)_minmax(8rem,1fr)_minmax(8rem,1fr)] sm:items-center"
                >
                  <label className="flex items-center gap-3 font-medium">
                    <input
                      type="checkbox"
                      checked={row.enabled}
                      onChange={(event) =>
                        setRows((current) =>
                          current.map((item) =>
                            item.dayOfWeek === row.dayOfWeek
                              ? { ...item, enabled: event.target.checked }
                              : item,
                          ),
                        )
                      }
                      className="size-4 rounded border-border-strong accent-primary"
                    />
                    {row.dayOfWeek}
                  </label>
                  {row.enabled ? (
                    <>
                      <label className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock3 className="size-4 shrink-0" aria-hidden />
                        <span className="sr-only">{row.dayOfWeek} starts at</span>
                        <input
                          type="time"
                          value={row.startTime}
                          onChange={(event) =>
                            setRows((current) =>
                              current.map((item) =>
                                item.dayOfWeek === row.dayOfWeek
                                  ? { ...item, startTime: event.target.value }
                                  : item,
                              ),
                            )
                          }
                          className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-slate-900 shadow-sm"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span className="sr-only">{row.dayOfWeek} ends at</span>
                        <input
                          type="time"
                          value={row.endTime}
                          onChange={(event) =>
                            setRows((current) =>
                              current.map((item) =>
                                item.dayOfWeek === row.dayOfWeek
                                  ? { ...item, endTime: event.target.value }
                                  : item,
                              ),
                            )
                          }
                          className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-slate-900 shadow-sm"
                        />
                      </label>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground sm:col-span-2">Not working</p>
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-col-reverse gap-3 border-t border-border bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-5 text-muted-foreground">
                Days turned off are removed from this doctor’s schedule. Existing appointments can
                prevent saving.
              </p>
              <SubmitButton loading={save.isPending} onClick={() => save.mutate()}>
                Save weekly hours
              </SubmitButton>
            </div>
          </Panel>

          {conflicts.length > 0 && (
            <div role="alert">
              <Panel className="border-warning-border bg-warning-tint/30 p-5">
                <h2 className="font-semibold">Appointments conflict with these hours</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  The schedule was not changed. Keep these appointments within the doctor’s working
                  hours, then try again.
                </p>
                <ul className="mt-3 space-y-2 text-sm">
                  {conflicts.map((appointment) => (
                    <li
                      key={appointment.id}
                      className="flex flex-wrap items-center gap-x-2 gap-y-1"
                    >
                      <span className="font-medium">{appointment.patient.fullName}</span>
                      <span className="text-muted-foreground">
                        {fmtPlainDate(appointment.appointmentDateTime)} at{" "}
                        {fmtTime(appointment.appointmentDateTime)}
                      </span>
                      <span className="rounded-full border border-border bg-white px-2 py-0.5 text-xs text-muted-foreground">
                        {appointment.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          )}
        </>
      )}
    </>
  );
}
