import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminPatients, patients } from "@/api";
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
import { bloodTypeLabel, fmtDateTime } from "@/lib/format";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { isValidPhone, PHONE_MESSAGE } from "@/lib/phone";
import { toast } from "sonner";

export default function AdminPatientRecordPage() {
  const { patientId = "" } = useParams();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<PersonForm | null>(null);
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [pendingAccountAction, setPendingAccountAction] = useState<
    "activate" | "deactivate" | null
  >(null);
  const patientQuery = useQuery({
    queryKey: ["admin", "patients", "detail", patientId],
    queryFn: () => adminPatients.get(patientId),
    enabled: Boolean(patientId),
  });
  const historyQuery = useQuery({
    queryKey: ["admin", "patients", "history", patientId],
    queryFn: () => patients.history(patientId),
    enabled: Boolean(patientId),
  });
  const patient = patientQuery.data;
  const history = historyQuery.data;
  const background = history?.background;

  useEffect(() => {
    if (!patient) return;
    setForm(fromPerson(patient));
    setEmail(patient.account?.email ?? "");
    setErrors({});
  }, [patient]);

  const savePatient = useMutation({
    mutationFn: (body: Parameters<typeof adminPatients.update>[1]) =>
      adminPatients.update(patientId, body),
    onSuccess: async (updated) => {
      setForm(fromPerson(updated));
      setEmail(updated.account?.email ?? "");
      setErrors({});
      toast.success("Patient information saved.");
      await queryClient.invalidateQueries({ queryKey: ["admin", "patients"] });
    },
    onError: (error) => {
      setErrors(handleApiError(error));
      if (isStatus(error, 409)) void patientQuery.refetch();
    },
  });

  const accountAction = useMutation({
    mutationFn: (action: "activate" | "deactivate") =>
      action === "activate"
        ? adminPatients.activate(patientId)
        : adminPatients.deactivate(patientId),
    onSuccess: async (_result, action) => {
      setPendingAccountAction(null);
      toast.success(
        action === "activate" ? "Patient account activated." : "Patient account deactivated.",
      );
      await queryClient.invalidateQueries({ queryKey: ["admin", "patients"] });
    },
    onError: (error) => handleApiError(error),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!patient || !form) return;

    const fields = toPersonFields(form);
    const nextErrors: Record<string, string[]> = {};
    if (fields.nationalId && !/^\d{14}$/.test(fields.nationalId))
      nextErrors["nationalId"] = ["A national ID has exactly 14 digits."];
    if (!fields.firstName) nextErrors["firstName"] = ["First name is required."];
    if (!fields.lastName) nextErrors["lastName"] = ["Last name is required."];
    if (!fields.dateOfBirth) nextErrors["dateOfBirth"] = ["Date of birth is required."];
    if (!fields.phoneNumbers.length)
      nextErrors["phoneNumbers"] = ["At least one phone number is required."];
    else if (!fields.phoneNumbers.every(isValidPhone)) nextErrors["phoneNumbers"] = [PHONE_MESSAGE];

    const normalizedEmail = email.trim();
    if (patient.account && !normalizedEmail) nextErrors["email"] = ["Login email is required."];
    else if (patient.account && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail))
      nextErrors["email"] = ["Enter a valid email address."];

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    savePatient.mutate({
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
      {patientQuery.isLoading ? (
        <Panel>
          <SkeletonRows rows={7} />
        </Panel>
      ) : patientQuery.isError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load this patient record.
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => void patientQuery.refetch()}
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
                    disabled={accountAction.isPending}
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
                  identityOptional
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
                  <SubmitButton loading={savePatient.isPending}>
                    Save patient information
                  </SubmitButton>
                </div>
              </form>
            )}
          </Panel>

          {historyQuery.isLoading ? (
            <Panel className="mt-5">
              <SkeletonRows rows={4} />
            </Panel>
          ) : historyQuery.isError ? (
            <Panel className="mt-5 p-5 text-sm text-destructive">
              Could not load the medical history. Use Retry to try again.
              <Button
                variant="outline"
                size="sm"
                className="ml-3"
                onClick={() => void historyQuery.refetch()}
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
            onConfirm={async () => {
              if (!pendingAccountAction) return;
              try {
                await accountAction.mutateAsync(pendingAccountAction);
              } catch {
                // The mutation handler displays the API error.
              }
            }}
          />
        </>
      ) : null}
    </>
  );
}
