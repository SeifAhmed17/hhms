import { useEffect, useState } from "react";
import type { MedicalHistory, Prescription } from "@/api/types";
import { api } from "@/lib/api";
import { bloodTypeLabel, fmtDateTime } from "@/lib/format";
import { AppointmentBadge, DangerPill } from "@/components/app/badges";
import { Printer } from "@/components/ui/icons";
import { EmptyState, PageHeader, Panel, SkeletonRows } from "@/components/app/common";
import { PrescriptionView } from "@/components/app/prescription-view";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/app/modal";

export default function HistoryPage() {
  const [history, setHistory] = useState<MedicalHistory>();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [rxId, setRxId] = useState<string | null>(null);
  const [prescription, setPrescription] = useState<Prescription>();
  const [prescriptionLoading, setPrescriptionLoading] = useState(false);
  const [prescriptionError, setPrescriptionError] = useState(false);
  const [prescriptionRetry, setPrescriptionRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setHasError(false);
    api
      .get<MedicalHistory>("/patients/me/medical-history")
      .then(({ data: response }) => {
        if (active) setHistory(response);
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
  }, [retry]);

  useEffect(() => {
    if (!rxId) {
      setPrescription(undefined);
      setPrescriptionLoading(false);
      return;
    }

    let active = true;
    setPrescription(undefined);
    setPrescriptionLoading(true);
    setPrescriptionError(false);
    api
      .get<Prescription>(`/prescriptions/${rxId}`)
      .then(({ data: response }) => {
        if (active) setPrescription(response);
      })
      .catch(() => {
        if (active) setPrescriptionError(true);
      })
      .finally(() => {
        if (active) setPrescriptionLoading(false);
      });

    return () => {
      active = false;
    };
  }, [rxId, prescriptionRetry]);

  if (isLoading)
    return (
      <>
        <PageHeader title="Medical history" />
        <Panel>
          <SkeletonRows rows={6} />
        </Panel>
      </>
    );
  if (hasError || !history) {
    return (
      <>
        <PageHeader title="Medical history" />
        <Panel className="p-5">
          <p className="text-sm text-destructive">Medical history could not be loaded.</p>
          <Button className="mt-3" variant="outline" onClick={() => setRetry((value) => value + 1)}>
            Try again
          </Button>
        </Panel>
      </>
    );
  }
  const { background: b, visits } = history;

  const bg: [string, string | undefined][] = [
    ["Chronic diseases", b.chronicDiseases],
    ["Blood type", b.bloodType ? bloodTypeLabel[b.bloodType] : undefined],
    ["Past surgeries", b.pastSurgeries],
    ["Family history", b.familyHistory],
  ];

  return (
    <>
      <PageHeader
        title="Medical history"
        description="Read-only. Your doctor keeps this up to date."
      />
      <Panel className="p-5">
        <h2 className="text-lg">Background</h2>
        <div className="mt-3">
          <p className="text-sm text-muted-foreground">Allergies</p>
          <div className="mt-1">
            {b.allergies ? (
              <DangerPill>{b.allergies}</DangerPill>
            ) : (
              <span className="text-sm">No known allergies</span>
            )}
          </div>
        </div>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          {bg.map(([k, v]) => (
            <div key={k}>
              <dt className="text-sm text-muted-foreground">{k}</dt>
              <dd className="mt-0.5 text-sm">{v || "None recorded"}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <h2 className="mt-8 mb-3 text-lg">Visits</h2>
      {!visits.length ? (
        <Panel>
          <EmptyState
            title="No visits yet"
            description="Your visits will appear here after you see a doctor."
          />
        </Panel>
      ) : (
        <ol className="relative space-y-4 border-l border-border-strong pl-6">
          {visits.map((v) => (
            <li key={v.appointmentId} className="relative">
              <span
                className="absolute top-5 -left-[29px] size-2.5 rounded-full border-2 border-card bg-primary"
                aria-hidden
              />
              <Panel className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="mono-id text-muted-foreground">
                      {fmtDateTime(v.appointmentDateTime)}
                    </p>
                    <p className="font-medium">{v.doctorName}</p>
                  </div>
                  <AppointmentBadge status={v.status} />
                </div>
                <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-muted-foreground">Complaint</dt>
                    <dd className="mt-0.5">{v.complaint || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Diagnosis</dt>
                    <dd className="mt-0.5">{v.diagnosis || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Notes</dt>
                    <dd className="mt-0.5 whitespace-pre-wrap">{v.notes || "—"}</dd>
                  </div>
                </dl>
                {v.prescriptionId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2 -ml-2"
                    onClick={() => setRxId(v.prescriptionId!)}
                  >
                    View prescription
                  </Button>
                )}
              </Panel>
            </li>
          ))}
        </ol>
      )}

      <Modal
        open={!!rxId}
        onOpenChange={(isOpen) => !isOpen && setRxId(null)}
        title="Prescription"
        side="right"
        headerClassName="no-print"
      >
        {prescriptionLoading ? (
          <SkeletonRows rows={4} className="p-0" />
        ) : prescriptionError ? (
          <div>
            <p className="text-sm text-destructive">Prescription could not be loaded.</p>
            <Button
              className="mt-3"
              variant="outline"
              onClick={() => setPrescriptionRetry((value) => value + 1)}
            >
              Try again
            </Button>
          </div>
        ) : prescription ? (
          <>
            <PrescriptionView rx={prescription} />
            <div className="no-print mt-4 flex justify-end">
              <Button onClick={() => window.print()}>
                <Printer /> Print
              </Button>
            </div>
          </>
        ) : (
          <SkeletonRows rows={4} className="p-0" />
        )}
      </Modal>
    </>
  );
}
