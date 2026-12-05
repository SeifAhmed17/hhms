import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ClipboardPlus, FileText, Save, UserRound } from "@/components/ui/icons";
import { api } from "@/lib/api";
import type { Background, BloodType, MedicalHistory, Visit } from "@/api/types";
import { AppointmentBadge, DangerPill } from "@/components/app/badges";
import { EmptyState, PageHeader, Panel, SkeletonRows, SubmitButton } from "@/components/app/common";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ageFrom, bloodTypeLabel, fmtDateTime, fmtPlainDate } from "@/lib/format";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const BLOOD_TYPES: BloodType[] = [
  "APositive",
  "ANegative",
  "BPositive",
  "BNegative",
  "ABPositive",
  "ABNegative",
  "OPositive",
  "ONegative",
];

export default function DoctorPatientHistoryPage() {
  const { patientId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const appointmentId = searchParams.get("appointmentId");
  const [history, setHistory] = useState<MedicalHistory>();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isSavingBackground, setIsSavingBackground] = useState(false);
  const [backgroundSaveError, setBackgroundSaveError] = useState<Record<string, string[]>>({});
  const selectedVisit = history?.visits.find((visit) => visit.appointmentId === appointmentId);
  const [background, setBackground] = useState({
    allergies: "",
    chronicDiseases: "",
    bloodType: "" as BloodType | "",
    pastSurgeries: "",
    familyHistory: "",
  });

  useEffect(() => {
    if (!patientId) {
      setIsLoading(false);
      setLoadError(true);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setLoadError(false);
    api
      .get<MedicalHistory>(`/patients/${patientId}/medical-history`, {
        signal: controller.signal,
      })
      .then(({ data }) => setHistory(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setHistory(undefined);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [patientId, reloadKey]);

  useEffect(() => {
    if (!history?.background) return;
    setBackground({
      allergies: history.background.allergies ?? "",
      chronicDiseases: history.background.chronicDiseases ?? "",
      bloodType: history.background.bloodType ?? "",
      pastSurgeries: history.background.pastSurgeries ?? "",
      familyHistory: history.background.familyHistory ?? "",
    });
  }, [history]);

  async function saveBackground() {
    if (!history) return;
    setIsSavingBackground(true);
    setBackgroundSaveError({});
    try {
      const { data: updated } = await api.put<Background>(
        `/patients/${patientId}/background`,
        {
          allergies: background.allergies.trim() || undefined,
          chronicDiseases: background.chronicDiseases.trim() || undefined,
          bloodType: background.bloodType || undefined,
          pastSurgeries: background.pastSurgeries.trim() || undefined,
          familyHistory: background.familyHistory.trim() || undefined,
          rowVersion: history.background.rowVersion,
        },
      );
      setHistory((current) => (current ? { ...current, background: updated } : current));
      toast.success("Medical background saved.");
    } catch (error) {
      if (isStatus(error, 409)) {
        setReloadKey((key) => key + 1);
        toast.error(
          "This medical history changed elsewhere. The latest version has been reloaded.",
        );
      } else setBackgroundSaveError(handleApiError(error));
    } finally {
      setIsSavingBackground(false);
    }
  }

  if (isLoading) {
    return (
      <>
        <PageHeader title="Patient medical history" />
        <Panel>
          <SkeletonRows rows={6} />
        </Panel>
      </>
    );
  }
  if (loadError || !history) {
    return (
      <>
        <PageHeader title="Patient medical history" />
        <Panel className="p-6 text-sm text-destructive">
          Could not load this patient’s medical history. Check that this patient has an appointment
          with you.
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Retry
          </Button>
        </Panel>
      </>
    );
  }

  const patient = history.patient;
  const age = ageFrom(patient.dateOfBirth);
  const backgroundFields = [
    { key: "allergies", label: "Allergies", value: background.allergies },
    { key: "chronicDiseases", label: "Chronic diseases", value: background.chronicDiseases },
    { key: "pastSurgeries", label: "Past surgeries", value: background.pastSurgeries },
    { key: "familyHistory", label: "Family history", value: background.familyHistory },
  ] as const;

  return (
    <>
      <PageHeader
        title="Patient medical history"
        description="Review the patient’s background and visit records. Changes are saved with version checks."
        actions={
          <Link to="/doctor/schedule" className={cn(buttonVariants({ variant: "outline" }))}>
            <ArrowLeft aria-hidden /> Back to schedule
          </Link>
        }
      />

      <Panel className="mb-6 overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 border-b border-border bg-gradient-to-r from-primary-tint/60 to-white p-5 sm:p-6">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-white text-primary shadow-sm">
            <UserRound className="size-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold">{patient.fullName}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {age} years · {patient.gender} · Born {fmtPlainDate(patient.dateOfBirth)}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-white px-3 py-2 text-center">
            <p className="text-xl font-semibold">{history.visits.length}</p>
            <p className="text-xs text-muted-foreground">
              {history.visits.length === 1 ? "visit" : "visits"}
            </p>
          </div>
        </div>

        <form
          className="p-5 sm:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            void saveBackground();
          }}
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold">Medical background</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Keep details current for safer care.
              </p>
            </div>
            <div className="w-full sm:w-48">
              <Label htmlFor="bloodType">Blood type</Label>
              <select
                id="bloodType"
                value={background.bloodType}
                onChange={(event) =>
                  setBackground((current) => ({
                    ...current,
                    bloodType: event.target.value as BloodType | "",
                  }))
                }
                className="mt-1 h-11 w-full rounded-xl border border-border-strong bg-white px-3 text-sm shadow-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
              >
                <option value="">Not recorded</option>
                {BLOOD_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {bloodTypeLabel[type]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {backgroundFields.map((field) => (
              <div key={field.key}>
                <Label htmlFor={field.key}>{field.label}</Label>
                <Textarea
                  id={field.key}
                  rows={2}
                  value={field.value}
                  onChange={(event) =>
                    setBackground((current) => ({ ...current, [field.key]: event.target.value }))
                  }
                  placeholder={`Add ${field.label.toLowerCase()} or leave blank`}
                  className="mt-1 min-h-20"
                />
                {field.key === "allergies" && background.allergies && (
                  <div className="mt-2">
                    <DangerPill>{background.allergies}</DangerPill>
                  </div>
                )}
              </div>
            ))}
          </div>
          {Object.values(backgroundSaveError).flat().map((message) => (
            <p key={message} className="mt-2 text-sm text-destructive">
              {message}
            </p>
          ))}
          <div className="mt-5 flex justify-end">
            <SubmitButton loading={isSavingBackground}>
              <Save aria-hidden /> Save background
            </SubmitButton>
          </div>
        </form>
      </Panel>

      {selectedVisit && (
        <VisitEditor
          key={`${selectedVisit.appointmentId}-${selectedVisit.rowVersion}`}
          visit={selectedVisit}
          onSaved={() => setReloadKey((key) => key + 1)}
        />
      )}

      <div className="mb-3 mt-8 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Visit history</h2>
          <p className="mt-1 text-sm text-muted-foreground">Most recent visits first.</p>
        </div>
      </div>
      {!history.visits.length ? (
        <Panel>
          <EmptyState
            title="No visits recorded"
            description="Completed and scheduled visits will appear here."
          />
        </Panel>
      ) : (
        <ol className="relative space-y-3 border-l border-border-strong pl-6">
          {history.visits.map((visit) => (
            <li key={visit.appointmentId} className="relative">
              <span
                className="absolute -left-[29px] top-5 size-2.5 rounded-full border-2 border-card bg-primary"
                aria-hidden
              />
              <Panel className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="tnum text-sm font-semibold">
                      {fmtDateTime(visit.appointmentDateTime)}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">{visit.doctorName}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <AppointmentBadge status={visit.status} />
                    {visit.appointmentId !== appointmentId && (
                      <Link
                        to={`/doctor/patients/${patientId}/history?appointmentId=${visit.appointmentId}`}
                      >
                        <Button variant="outline" size="sm">
                          <FileText aria-hidden /> Open visit
                        </Button>
                      </Link>
                    )}
                    {visit.prescriptionId && (
                      <Link to={`/doctor/appointments/${visit.appointmentId}/prescription`}>
                        <Button variant="ghost" size="sm">
                          <ClipboardPlus aria-hidden /> Prescription
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
                <dl className="mt-4 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-muted-foreground">Complaint</dt>
                    <dd className="mt-1 whitespace-pre-wrap">{visit.complaint || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Diagnosis</dt>
                    <dd className="mt-1 whitespace-pre-wrap">{visit.diagnosis || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Notes</dt>
                    <dd className="mt-1 whitespace-pre-wrap">{visit.notes || "—"}</dd>
                  </div>
                </dl>
              </Panel>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function VisitEditor({ visit, onSaved }: { visit: Visit; onSaved: () => void }) {
  const [complaint, setComplaint] = useState(visit.complaint ?? "");
  const [diagnosis, setDiagnosis] = useState(visit.diagnosis ?? "");
  const [notes, setNotes] = useState(visit.notes ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const canEdit = visit.status === "CheckedIn" || visit.status === "Completed";
  async function saveVisit() {
    setIsSaving(true);
    try {
      await api.put(`/appointments/${visit.appointmentId}/visit`, {
        complaint: complaint.trim() || undefined,
        diagnosis: diagnosis.trim() || undefined,
        notes: notes.trim() || undefined,
        rowVersion: visit.rowVersion,
      });
      toast.success("Visit saved.");
      onSaved();
    } catch (error) {
      if (isStatus(error, 409)) {
        onSaved();
        toast.error("This visit changed elsewhere. The latest version has been reloaded.");
      } else handleApiError(error);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Panel className="mb-6 border-primary/20 shadow-md shadow-primary/5">
      <form
        className="p-5 sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          void saveVisit();
        }}
      >
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">
              Selected appointment
            </p>
            <h2 className="mt-1 text-lg font-semibold">Visit editor</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {fmtDateTime(visit.appointmentDateTime)}
            </p>
          </div>
          <AppointmentBadge status={visit.status} />
        </div>
        {visit.status === "Cancelled" ? (
          <p className="rounded-xl border border-warning-border bg-warning-tint p-3 text-sm text-warning">
            Cancelled visits are read-only.
          </p>
        ) : (
          <>
            {visit.status === "Booked" && (
              <p className="mb-4 rounded-xl border border-info-border bg-primary-tint p-3 text-sm text-primary">
                Visit details can be saved after the patient is checked in.
              </p>
            )}
            <div className="grid gap-4">
              <div>
                <Label htmlFor="visitComplaint">Complaint</Label>
                <Textarea
                  id="visitComplaint"
                  disabled={!canEdit}
                  value={complaint}
                  onChange={(event) => setComplaint(event.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="visitDiagnosis">Diagnosis</Label>
                <Textarea
                  id="visitDiagnosis"
                  disabled={!canEdit}
                  value={diagnosis}
                  onChange={(event) => setDiagnosis(event.target.value)}
                  className="mt-1"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Saving a diagnosis completes a checked-in appointment.
                </p>
              </div>
              <div>
                <Label htmlFor="visitNotes">Notes</Label>
                <Textarea
                  id="visitNotes"
                  disabled={!canEdit}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              {visit.status !== "Booked" && (
                <Link to={`/doctor/appointments/${visit.appointmentId}/prescription`}>
                  <Button type="button" variant="outline">
                    <ClipboardPlus aria-hidden /> Write prescription
                  </Button>
                </Link>
              )}
              <SubmitButton loading={isSaving} disabled={!canEdit}>
                <Save aria-hidden /> Save visit
              </SubmitButton>
            </div>
          </>
        )}
      </form>
    </Panel>
  );
}
