import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "@/components/ui/icons";
import { api } from "@/lib/api";
import type { AdminPatientDetail, MedicalHistory, PersonFields } from "@/api/types";
import { AccountStatusBadge } from "@/components/app/account-status-badge";
import { AppointmentBadge, DangerPill } from "@/components/app/badges";
import {
  ConfirmDialog,
  EmptyState,
  FieldError,
  PageHeader,
  Panel,
  SkeletonRows,
  SubmitButton,
} from "@/components/app/common";
import {
  Field,
  PersonFieldsEditor,
  fromPerson,
  toPersonFields,
  type PersonForm,
} from "@/components/app/person-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validatePhoneNumbers } from "@/lib/validation";
import { bloodTypeLabel, fmtDateTime } from "@/lib/format";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { toast } from "@/components/ui/toast";

export default function AdminPatientRecordPage() {
  const { patientId = "" } = useParams();
  const [patient, setPatient] = useState<AdminPatientDetail>();
  const [history, setHistory] = useState<MedicalHistory>();
  const [patientLoading, setPatientLoading] = useState(true);
  const [patientLoadError, setPatientLoadError] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyLoadError, setHistoryLoadError] = useState(false);
  const [patientReload, setPatientReload] = useState(0);
  const [historyReload, setHistoryReload] = useState(0);
  const [form, setForm] = useState<PersonForm | null>(null);
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdatingAccount, setIsUpdatingAccount] = useState(false);
  const [pendingAccountAction, setPendingAccountAction] = useState<
    "activate" | "deactivate" | null
  >(null);
  const background = history?.background;

  useEffect(() => {
    if (!patientId) {
      setPatientLoading(false);
      setPatientLoadError(true);
      return;
    }
    const controller = new AbortController();
    setPatientLoading(true);
    setPatientLoadError(false);
    api
      .get<AdminPatientDetail>(`/admin/patients/${patientId}`, { signal: controller.signal })
      .then(({ data }) => setPatient(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setPatient(undefined);
          setPatientLoadError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPatientLoading(false);
      });
    return () => controller.abort();
  }, [patientId, patientReload]);

  useEffect(() => {
    if (!patientId) {
      setHistoryLoading(false);
      setHistoryLoadError(true);
      return;
    }
    const controller = new AbortController();
    setHistoryLoading(true);
    setHistoryLoadError(false);
    api
      .get<MedicalHistory>(`/patients/${patientId}/medical-history`, {
        signal: controller.signal,
      })
      .then(({ data }) => setHistory(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setHistory(undefined);
          setHistoryLoadError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setHistoryLoading(false);
      });
    return () => controller.abort();
  }, [patientId, historyReload]);

  useEffect(() => {
    if (!patient) return;
    setForm(fromPerson(patient));
    setEmail(patient.account?.email ?? "");
    setErrors({});
  }, [patient]);

  async function savePatient(body: PersonFields & { rowVersion: string; email?: string }) {
    setIsSaving(true);
    try {
      const { data: updated } = await api.put<AdminPatientDetail>(
        `/admin/patients/${patientId}`,
        body,
      );
      setPatient(updated);
      setForm(fromPerson(updated));
      setEmail(updated.account?.email ?? "");
      setErrors({});
      toast.success("Patient information saved.");
    } catch (error) {
      setErrors(handleApiError(error));
      if (isStatus(error, 409)) setPatientReload((key) => key + 1);
    } finally {
      setIsSaving(false);
    }
  }

  async function updateAccount() {
    if (!pendingAccountAction) return;
    const action = pendingAccountAction;
    setIsUpdatingAccount(true);
    try {
      await api.post(`/admin/patients/${patientId}/${action}`);
      setPendingAccountAction(null);
      toast.success(
        action === "activate" ? "Patient account activated." : "Patient account deactivated.",
      );
      setPatientReload((key) => key + 1);
    } catch (error) {
      handleApiError(error);
    } finally {
      setIsUpdatingAccount(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!patient || !form) return;

    const fields = toPersonFields(form);
    const nextErrors: Record<string, string[]> = {};
    if (!fields.firstName) nextErrors["firstName"] = ["First name is required."];
    if (!fields.lastName) nextErrors["lastName"] = ["Last name is required."];
    if (!fields.nationalId && !fields.passportNumber)
      nextErrors["nationalId"] = ["National ID or passport is required."];
    if (!fields.dateOfBirth) nextErrors["dateOfBirth"] = ["Date of birth is required."];
    const phoneError = validatePhoneNumbers(fields.country, fields.phoneNumbers);
    if (phoneError) nextErrors["phoneNumbers"] = [phoneError];

    const normalizedEmail = email.trim();
    if (patient.account && !normalizedEmail) nextErrors["email"] = ["Login email is required."];
    else if (patient.account && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail))
      nextErrors["email"] = ["Enter a valid email address."];

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    void savePatient({
      ...fields,
      rowVersion: patient.rowVersion,
      ...(patient.account && normalizedEmail !== patient.account.email
        ? { email: normalizedEmail }
        : {}),
    });
  }

  return (
    <>
      <PageHeader
        title={patient ? `${patient.firstName} ${patient.lastName}` : "Patient record"}
        description="Edit patient details and login access, and review medical history."
        actions={
          <Link to="/admin/patients">
            <Button variant="outline">
              <ArrowLeft aria-hidden /> Patient records
            </Button>
          </Link>
        }
      />
      {patientLoading ? (
        <Panel>
          <SkeletonRows rows={7} />
        </Panel>
      ) : patientLoadError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load this patient record.
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => setPatientReload((key) => key + 1)}
          >
            Retry
          </Button>
        </Panel>
      ) : patient ? (
        <>
          <Panel className="p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">Patient information</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Update contact and identity details. Changes are checked against the latest
                  record.
                </p>
              </div>
              {patient.account ? (
                <div className="flex flex-wrap items-center gap-2">
                  <AccountStatusBadge status={patient.account.status} />
                  <Button
                    variant={patient.account.status === "Active" ? "destructive" : "outline"}
                    disabled={isUpdatingAccount}
                    onClick={() =>
                      setPendingAccountAction(
                        patient.account?.status === "Active" ? "deactivate" : "activate",
                      )
                    }
                  >
                    {patient.account.status === "Active"
                      ? "Deactivate account"
                      : "Activate account"}
                  </Button>
                </div>
              ) : (
                <AccountStatusBadge status="NoAccount" />
              )}
            </div>

            {form && (
              <form onSubmit={submit} className="space-y-5">
                <PersonFieldsEditor
                  value={form}
                  onChange={setForm}
                  errors={errors}
                  fixedLocations
                />
                {patient.account ? (
                  <Field
                    id="patient-login-email"
                    label="Login email"
                    required
                    errors={errors["email"]}
                    hint="Changing this also changes the email the patient uses to sign in."
                  >
                    <Input
                      id="patient-login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </Field>
                ) : (
                  <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
                    This walk-in patient has no login account. The admin panel does not create
                    patient accounts.
                  </p>
                )}
                <FieldError messages={errors["rowVersion"]} />
                <div className="flex justify-end border-t border-border pt-4">
                  <SubmitButton loading={isSaving}>
                    Save patient information
                  </SubmitButton>
                </div>
              </form>
            )}
          </Panel>

          {historyLoading ? (
            <Panel className="mt-5">
              <SkeletonRows rows={4} />
            </Panel>
          ) : historyLoadError ? (
            <Panel className="mt-5 p-5 text-sm text-destructive">
              Could not load the medical history. Use Retry to try again.
              <Button
                variant="outline"
                size="sm"
                className="ml-3"
                onClick={() => setHistoryReload((key) => key + 1)}
              >
                Retry
              </Button>
            </Panel>
          ) : history && background ? (
            <>
              <Panel className="mt-5 p-5 sm:p-6">
                <h2 className="text-lg font-semibold">Medical background</h2>
                <div className="mt-4">
                  <p className="text-sm text-muted-foreground">Allergies</p>
                  <div className="mt-1">
                    {background.allergies ? (
                      <DangerPill>{background.allergies}</DangerPill>
                    ) : (
                      <span className="text-sm">No known allergies</span>
                    )}
                  </div>
                </div>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  {[
                    ["Chronic diseases", background.chronicDiseases],
                    [
                      "Blood type",
                      background.bloodType ? bloodTypeLabel[background.bloodType] : undefined,
                    ],
                    ["Past surgeries", background.pastSurgeries],
                    ["Family history", background.familyHistory],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-sm text-muted-foreground">{label}</dt>
                      <dd className="mt-1 text-sm">{value || "None recorded"}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>

              <h2 className="mb-3 mt-8 text-lg font-semibold">Visit history</h2>
              {!history.visits.length ? (
                <Panel>
                  <EmptyState
                    title="No visits yet"
                    description="There are no visits on this patient record."
                  />
                </Panel>
              ) : (
                <ol className="space-y-3">
                  {history.visits.map((visit) => (
                    <li key={visit.appointmentId}>
                      <Panel className="p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="tnum text-sm text-muted-foreground">
                              {fmtDateTime(visit.appointmentDateTime)}
                            </p>
                            <p className="mt-1 font-semibold">{visit.doctorName}</p>
                          </div>
                          <AppointmentBadge status={visit.status} />
                        </div>
                        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                          <div>
                            <dt className="text-muted-foreground">Complaint</dt>
                            <dd className="mt-1">{visit.complaint || "-"}</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Diagnosis</dt>
                            <dd className="mt-1">{visit.diagnosis || "-"}</dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="text-muted-foreground">Notes</dt>
                            <dd className="mt-1 whitespace-pre-wrap">{visit.notes || "-"}</dd>
                          </div>
                        </dl>
                      </Panel>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : null}

          <ConfirmDialog
            open={Boolean(pendingAccountAction)}
            onOpenChange={(open) => {
              if (!open) setPendingAccountAction(null);
            }}
            title={
              pendingAccountAction === "deactivate"
                ? "Deactivate patient account?"
                : "Activate patient account?"
            }
            description={
              pendingAccountAction === "deactivate"
                ? "The patient will no longer be able to sign in. Their record, appointments, receipts and medical history will remain unchanged."
                : "The patient will be able to sign in again."
            }
            confirmLabel={
              pendingAccountAction === "deactivate" ? "Deactivate account" : "Activate account"
            }
            onConfirm={updateAccount}
          />
        </>
      ) : null}
    </>
  );
}
