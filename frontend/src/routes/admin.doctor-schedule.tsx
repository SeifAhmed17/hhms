import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarClock, Clock3 } from "@/components/ui/icons";
import { api } from "@/lib/api";
import type {
  AppointmentSummary,
  DayOfWeek,
  ScheduleDay,
  StaffDetail,
} from "@/api/types";
import { EmptyState, PageHeader, Panel, SkeletonRows, SubmitButton } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { getApiProblem, handleApiError, isStatus } from "@/lib/api-errors";
import { fmtPlainDate, fmtTime } from "@/lib/format";
import { toast } from "@/components/ui/toast";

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
  const appointments = getApiProblem(error)?.["appointments"];
  return Array.isArray(appointments) ? (appointments as AppointmentSummary[]) : [];
}

export default function AdminDoctorSchedulePage() {
  const { doctorId = "" } = useParams();
  const [rows, setRows] = useState<DayRow[]>(emptyWeek);
  const [conflicts, setConflicts] = useState<AppointmentSummary[]>([]);
  const [doctor, setDoctor] = useState<StaffDetail>();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!doctorId) {
      setLoadError(true);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setLoadError(false);
    Promise.all([
      api.get<StaffDetail>(`/admin/staff/${doctorId}`, { signal: controller.signal }),
      api.get<ScheduleDay[]>(`/doctors/${doctorId}/schedule`, { signal: controller.signal }),
    ])
      .then(([doctorResponse, scheduleResponse]) => {
        setDoctor(doctorResponse.data);
        setRows(toRows(scheduleResponse.data));
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDoctor(undefined);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [doctorId, reloadKey]);

  async function saveSchedule() {
    const invalid = rows.find(
      (row) => row.enabled && (!row.startTime || !row.endTime || row.endTime <= row.startTime),
    );
    if (invalid) {
      toast.error(`${invalid.dayOfWeek}: end time must be after start time.`);
      return;
    }
    const body = rows
      .filter((row) => row.enabled)
      .map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime }));

    setIsSaving(true);
    try {
      const { data: updated } = await api.put<ScheduleDay[]>(
        `/doctors/${doctorId}/schedule`,
        body,
      );
      setRows(toRows(updated));
      setConflicts([]);
      toast.success("Doctor working hours saved.");
    } catch (error) {
      const affected = conflictAppointments(error);
      if (affected.length) {
        setConflicts(affected);
        toast.error(
          "Working hours were not changed because appointments fall outside the new hours.",
        );
      } else handleApiError(error);
    } finally {
      setIsSaving(false);
    }
  }

  const invalidDoctor = doctor && doctor.role !== "Doctor";

  return (
    <>
      <PageHeader
        title={
          doctor?.role === "Doctor"
            ? `${doctor.firstName} ${doctor.lastName}`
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
      ) : loadError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load this doctor’s schedule.
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => setReloadKey((key) => key + 1)}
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
                    {doctor?.departmentId ? "Doctor schedule" : "No department assigned"}
                    {doctor?.appointmentDurationMinutes
                      ? ` · ${doctor.appointmentDurationMinutes}-minute appointments`
                      : ""}
                  </p>
                </div>
              </div>
              <span
                className={
                  doctor?.isActive
                    ? "rounded-full border border-success-border bg-success-tint px-2.5 py-1 text-xs font-semibold text-success"
                    : "rounded-full border border-border bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
                }
              >
                {doctor?.isActive ? "Active account" : "Inactive account"}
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
              <SubmitButton loading={isSaving} onClick={() => void saveSchedule()}>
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
