import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { ArrowLeft, Printer, Search, UserRound } from "@/components/ui/icons";
import type {
  AppointmentSummary,
  ContactPatient,
  Doctor,
  Paged,
  PaymentMethod,
  PersonFields,
  Receipt,
} from "@/api/types";
import { BookingFlow } from "@/components/app/booking-flow";
import {
  EmptyState,
  FieldError,
  PageHeader,
  Pager,
  Panel,
  SkeletonRows,
  SubmitButton,
} from "@/components/app/common";
import {
  PersonFieldsEditor,
  emptyPerson,
  fromPerson,
  toPersonFields,
  type PersonForm,
} from "@/components/app/person-fields";
import { ReceiptView } from "@/components/app/receipt-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/app/modal";
import { useDebounced } from "@/hooks/use-debounced";
import { validatePhoneNumbers } from "@/lib/validation";
import { fmtDateTime, fmtEGP, fmtPlainDate, cairoYmd } from "@/lib/format";
import { getApiProblem, handleApiError, isStatus } from "@/lib/api-errors";
import { toast } from "@/components/ui/toast";

export function ReceptionPatientsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const term = useDebounced(search, 250);
  const [results, setResults] = useState<Paged<ContactPatient>>();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setLoadError(false);
    api
      .get<Paged<ContactPatient>>("/patients", {
        params: { search: term || undefined, page, pageSize },
        signal: controller.signal,
      })
      .then(({ data }) => setResults(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setResults(undefined);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [term, page, pageSize, reloadKey]);
  return (
    <>
      <PageHeader
        title="Patients"
        description="Search patient contact records and manage walk-in registration."
        actions={
          <Link to="/reception/patients/new">
            <Button>Register walk-in</Button>
          </Link>
        }
      />
      <Panel className="mb-5 p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search by name, phone, national ID or passport"
            placeholder="Search name, phone, ID or passport"
            className="pl-10"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </Panel>
      {isLoading ? (
        <Panel>
          <SkeletonRows />
        </Panel>
      ) : loadError ? (
        <Panel className="p-5 text-sm text-destructive">
          Could not load patients.{" "}
          <Button variant="outline" onClick={() => setReloadKey((key) => key + 1)}>
            Retry
          </Button>
        </Panel>
      ) : !results?.items.length ? (
        <Panel>
          <EmptyState
            title={term ? "No matching patients" : "No patient records yet"}
            description={term ? "Try another name or identity number." : undefined}
          />
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-muted text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-5 py-3">ID / Passport</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Date of birth</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y">
                {results.items.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-4 font-medium">{p.fullName}</td>
                    <td className="mono-id px-5 py-4 text-muted-foreground">
                      {p.nationalId || p.passportNumber}
                    </td>
                    <td className="px-5 py-4">{p.phoneNumbers.join(", ")}</td>
                    <td className="px-5 py-4">{fmtPlainDate(p.dateOfBirth)}</td>
                    <td className="px-5 py-4 text-right">
                      <Link to={`/reception/patients/${p.id}`}>
                        <Button size="sm" variant="outline">
                          Open
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            page={results.page}
            pageSize={results.pageSize}
            totalCount={results.totalCount}
            onPage={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            entityLabel="Patients"
          />
        </Panel>
      )}
    </>
  );
}

export function ReceptionPatientFormPage() {
  const { patientId = "" } = useParams();
  const isEdit = Boolean(patientId);
  const navigate = useNavigate();
  const [form, setForm] = useState<PersonForm>(emptyPerson());
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [patient, setPatient] = useState<ContactPatient>();
  const [patientLoading, setPatientLoading] = useState(isEdit);
  const [patientLoadError, setPatientLoadError] = useState(false);
  const [patientReload, setPatientReload] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isEdit) {
      setPatientLoading(false);
      return;
    }

    const controller = new AbortController();
    setPatientLoading(true);
    setPatientLoadError(false);
    api
      .get<ContactPatient>(`/patients/${patientId}`, { signal: controller.signal })
      .then(({ data }) => {
        setPatient(data);
        setForm(fromPerson(data));
      })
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
  }, [isEdit, patientId, patientReload]);

  async function savePatient(fields: PersonFields) {
    setIsSaving(true);
    try {
      const { data: saved } = isEdit
        ? await api.put<ContactPatient>(`/patients/${patientId}`, {
            ...fields,
            rowVersion: patient?.rowVersion ?? "",
          })
        : await api.post<ContactPatient>("/patients", fields);
      toast.success(isEdit ? "Patient details updated." : "Walk-in patient registered.");
      navigate(
        isEdit
          ? `/reception/patients/${saved.id}`
          : `/reception/book?patientId=${encodeURIComponent(saved.id)}`,
        { replace: true },
      );
    } catch (error) {
      const problem = getApiProblem(error);
      if (isStatus(error, 409) && !isEdit && typeof problem?.["patientId"] === "string") {
        toast.error("This identity is already registered. Open the existing patient record.");
        navigate(`/reception/patients/${problem["patientId"]}`);
        return;
      }
      setErrors(handleApiError(error));
      if (isStatus(error, 409)) setPatientReload((key) => key + 1);
    } finally {
      setIsSaving(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = toPersonFields(form);
    const next: Record<string, string[]> = {};
    if (!fields.firstName) next["firstName"] = ["First name is required."];
    if (!fields.lastName) next["lastName"] = ["Last name is required."];
    if (!fields.nationalId && !fields.passportNumber)
      next["nationalId"] = ["National ID or passport is required."];
    if (!fields.dateOfBirth) next["dateOfBirth"] = ["Date of birth is required."];
    const phoneError = validatePhoneNumbers(fields.country, fields.phoneNumbers);
    if (phoneError) next["phoneNumbers"] = [phoneError];
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }
    setErrors({});
    if (isEdit && !patient) return;
    void savePatient(fields);
  }
  if (isEdit && patientLoading)
    return (
      <Panel>
        <SkeletonRows />
      </Panel>
    );
  if (isEdit && patientLoadError)
    return (
      <Panel className="p-5 text-sm text-destructive">
        Could not load this patient record.{" "}
        <Button onClick={() => setPatientReload((key) => key + 1)} variant="outline">
          Retry
        </Button>
      </Panel>
    );
  return (
    <>
      <PageHeader
        title={isEdit ? "Patient contact details" : "Register walk-in patient"}
        description="Reception records contact details only. No online account is created."
      />
      <Link
        to="/reception/patients"
        className="mb-4 inline-flex items-center gap-2 text-sm text-primary"
      >
        <ArrowLeft className="size-4" />
        Back to patients
      </Link>
      <Panel className="max-w-3xl p-5 sm:p-7">
        <form onSubmit={submit} className="space-y-6">
          <PersonFieldsEditor value={form} onChange={setForm} errors={errors} fixedLocations />
          {errors["rowVersion"] && <FieldError messages={errors["rowVersion"]} />}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => navigate("/reception/patients")}>
              Cancel
            </Button>
            <SubmitButton loading={isSaving}>
              {isEdit ? "Save contact details" : "Register patient"}
            </SubmitButton>
          </div>
        </form>
      </Panel>
    </>
  );
}
export function ReceptionBookPage() {
  const [searchParams] = useSearchParams();
  const patientId = searchParams.get("patientId") ?? "";
  const [selected, setSelected] = useState<{ id: string; fullName: string } | null>(null);
  const [patientLoading, setPatientLoading] = useState(Boolean(patientId));
  const [patientLoadError, setPatientLoadError] = useState(false);
  const [patientReload, setPatientReload] = useState(0);

  useEffect(() => {
    if (!patientId) {
      setPatientLoading(false);
      setPatientLoadError(false);
      return;
    }

    const controller = new AbortController();
    setPatientLoading(true);
    setPatientLoadError(false);
    api
      .get<ContactPatient>(`/patients/${patientId}`, { signal: controller.signal })
      .then(({ data }) => setSelected({ id: data.id, fullName: data.fullName }))
      .catch(() => {
        if (!controller.signal.aborted) {
          setSelected(null);
          setPatientLoadError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPatientLoading(false);
      });

    return () => controller.abort();
  }, [patientId, patientReload]);

  if (patientLoading) {
    return (
      <Panel>
        <SkeletonRows rows={3} />
      </Panel>
    );
  }
  if (patientLoadError) {
    return (
      <Panel className="p-5 text-sm text-destructive">
        Could not load the new patient for booking.{" "}
        <Button variant="outline" onClick={() => setPatientReload((key) => key + 1)}>
          Retry
        </Button>
      </Panel>
    );
  }

  return (
    <>
      <PageHeader
        title="Book for a patient"
        description="Find or register the patient, then choose a department, doctor and available slot."
      />
      {selected && (
        <Panel className="mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-xs text-muted-foreground">Booking for</p>
            <p className="font-semibold">{selected.fullName}</p>
          </div>
          <Button variant="outline" onClick={() => setSelected(null)}>
            Change patient
          </Button>
        </Panel>
      )}
      <BookingFlow
        patient={selected}
        key={selected?.id ?? "choose-patient"}
        {...(!selected && {
          patientStep: (select: (p: { id: string; fullName: string }) => void) => (
            <PatientPicker
              select={(p) => {
                setSelected(p);
                select(p);
              }}
            />
          ),
        })}
        onDone={(appointment) => <ReceptionBookingRedirect appointment={appointment} />}
      />
    </>
  );
}

function ReceptionBookingRedirect({ appointment }: { appointment: AppointmentSummary }) {
  const navigate = useNavigate();
  useEffect(() => {
    const appointmentDate = new Date(appointment.appointmentDateTime);
    const date = Number.isNaN(appointmentDate.getTime()) ? cairoYmd() : cairoYmd(appointmentDate);
    navigate(`/reception/checkin?date=${date}`, { replace: true });
  }, [appointment.appointmentDateTime, navigate]);
  return null;
}

function PatientPicker({
  select,
}: {
  select: (patient: { id: string; fullName: string }) => void;
}) {
  const [search, setSearch] = useState("");
  const term = useDebounced(search, 250);
  const [results, setResults] = useState<Paged<ContactPatient>>();
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!term) {
      setResults(undefined);
      setIsLoading(false);
      setLoadError(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setLoadError(false);
    api
      .get<Paged<ContactPatient>>("/patients", {
        params: { search: term, page: 1, pageSize: 8 },
        signal: controller.signal,
      })
      .then(({ data }) => setResults(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setResults(undefined);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [term]);
  return (
    <Panel className="max-w-2xl p-5">
      <h2 className="mb-3 text-lg font-semibold">Find a patient</h2>
      <Input
        autoFocus
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Name, phone, national ID or passport"
        aria-label="Search patients"
      />
      {isLoading ? (
        <div className="mt-3">
          <SkeletonRows rows={3} />
        </div>
      ) : loadError ? (
        <p className="mt-3 text-sm text-destructive">Could not search patients.</p>
      ) : term && !results?.items.length ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No patients found. Register the walk-in first.
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          {results?.items.map((p) => (
            <button
              key={p.id}
              onClick={() => select({ id: p.id, fullName: p.fullName })}
              className="flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left hover:border-primary"
            >
              <span>
                <b className="block">{p.fullName}</b>
                <small className="text-muted-foreground">
                  {p.phoneNumbers.join(", ")} · {p.nationalId || p.passportNumber}
                </small>
              </span>
              <UserRound className="size-4 text-primary" />
            </button>
          ))}
        </div>
      )}
      <Link
        to="/reception/patients/new"
        className="mt-4 inline-block text-sm font-medium text-primary hover:underline"
      >
        Register a new walk-in patient
      </Link>
    </Panel>
  );
}

export function ReceptionCheckinPage() {
  const [searchParams] = useSearchParams();
  const [date, setDate] = useState(() => searchParams.get("date") ?? cairoYmd());
  const [doctorId, setDoctorId] = useState("");
  const [search, setSearch] = useState("");
  const term = useDebounced(search, 250);
  const [paying, setPaying] = useState<AppointmentSummary | null>(null);
  const [cancelling, setCancelling] = useState<AppointmentSummary | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("Cash");
  const [busyId, setBusyId] = useState("");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorLoadError, setDoctorLoadError] = useState(false);
  const [appointmentsResult, setAppointmentsResult] = useState<Paged<AppointmentSummary>>();
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);
  const [appointmentsLoadError, setAppointmentsLoadError] = useState(false);
  const [appointmentsReload, setAppointmentsReload] = useState(0);
  const [isPaying, setIsPaying] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setDoctorLoadError(false);
    api
      .get<Doctor[]>("/doctors", { signal: controller.signal })
      .then(({ data }) => setDoctors(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setDoctors([]);
          setDoctorLoadError(true);
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setAppointmentsLoading(true);
    setAppointmentsLoadError(false);

    async function loadAppointments() {
      const filters = {
        date,
        ...(doctorId ? { doctorId } : {}),
        page: 1,
        pageSize: 100,
      };
      if (!term) {
        const { data } = await api.get<Paged<AppointmentSummary>>("/appointments", {
          params: filters,
          signal: controller.signal,
        });
        return data;
      }

      const { data: matches } = await api.get<Paged<ContactPatient>>("/patients", {
        params: { search: term, page: 1, pageSize: 10 },
        signal: controller.signal,
      });
      const pages = await Promise.all(
        matches.items.map(async (patient) => {
          const { data } = await api.get<Paged<AppointmentSummary>>("/appointments", {
            params: { ...filters, patientId: patient.id },
            signal: controller.signal,
          });
          return data;
        }),
      );
      return {
        items: pages
          .flatMap((result) => result.items)
          .sort((a, b) => a.appointmentDateTime.localeCompare(b.appointmentDateTime)),
        page: 1,
        pageSize: 100,
        totalCount: pages.reduce((total, result) => total + result.totalCount, 0),
      };
    }

    loadAppointments()
      .then((data) => setAppointmentsResult(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setAppointmentsResult(undefined);
          setAppointmentsLoadError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setAppointmentsLoading(false);
      });

    return () => controller.abort();
  }, [date, doctorId, term, appointmentsReload]);

  const refresh = () => setAppointmentsReload((key) => key + 1);

  async function checkIn(a: AppointmentSummary) {
    setBusyId(a.id);
    try {
      await api.post(`/appointments/${a.id}/check-in`, { rowVersion: a.rowVersion });
      toast.success("Patient checked in.");
      refresh();
    } catch (e) {
      handleApiError(e);
      refresh();
    } finally {
      setBusyId("");
    }
  }
  async function cancel(a: AppointmentSummary) {
    setBusyId(a.id);
    try {
      await api.post(`/appointments/${a.id}/cancel`, { rowVersion: a.rowVersion });
      toast.success("Appointment cancelled.");
      setCancelling(null);
      refresh();
    } catch (e) {
      handleApiError(e);
      refresh();
    } finally {
      setBusyId("");
    }
  }
  async function payAppointment(appointment: AppointmentSummary) {
    setIsPaying(true);
    try {
      const { data: result } = await api.post<Receipt>(
        `/appointments/${appointment.id}/receipt`,
        { paymentMethod: method },
      );
      setReceipt(result);
      refresh();
    } catch (error) {
      handleApiError(error);
    } finally {
      setIsPaying(false);
    }
  }

  const rows = appointmentsResult?.items ?? [];
  return (
    <>
      <PageHeader
        title="Check-in"
        description="View today's appointments, check patients in, record payments and cancel bookings."
      />
      <Panel className="mb-5 grid gap-3 p-4 sm:grid-cols-3">
        <label className="text-sm">
          Date
          <Input
            className="mt-1"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label className="text-sm">
          Doctor
          <select
            className="mt-1 h-11 w-full rounded-xl border bg-white px-3"
            value={doctorId}
            onChange={(e) => setDoctorId(e.target.value)}
          >
            <option value="">All doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.fullName}
              </option>
            ))}
          </select>
          {doctorLoadError && (
            <span className="mt-1 block text-xs text-destructive">Could not load doctors.</span>
          )}
        </label>
        <label className="text-sm">
          Patient search
          <Input
            className="mt-1"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, phone or identity number"
          />
        </label>
      </Panel>
      {appointmentsLoading ? (
        <Panel>
          <SkeletonRows />
        </Panel>
      ) : appointmentsLoadError ? (
        <Panel className="p-5 text-sm text-destructive">
          Could not load appointments.{" "}
          <Button variant="outline" onClick={refresh}>
            Retry
          </Button>
        </Panel>
      ) : !rows.length ? (
        <Panel>
          <EmptyState
            title="No appointments found"
            description={
              term ? "Try a different patient search." : "There are no appointments for this date."
            }
          />
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-muted text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Doctor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className="tnum px-4 py-4">{fmtDateTime(a.appointmentDateTime)}</td>
                    <td className="px-4 py-4 font-medium">{a.patient.fullName}</td>
                    <td className="px-4 py-4">{a.doctor.fullName}</td>
                    <td className="px-4 py-4">{a.status}</td>
                    <td className="px-4 py-4">{a.isPaid ? "Paid" : "Unpaid"}</td>
                    <td className="px-4 py-4">
                      <div className="flex gap-2">
                        {a.status === "Booked" && (
                          <Button
                            size="sm"
                            disabled={busyId === a.id}
                            onClick={() => void checkIn(a)}
                          >
                            Check in
                          </Button>
                        )}
                        {!a.isPaid && a.status !== "Cancelled" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === a.id}
                            onClick={() => {
                              setPaying(a);
                              setReceipt(null);
                            }}
                          >
                            Pay
                          </Button>
                        )}
                        {a.status === "Booked" && (
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={busyId === a.id}
                            onClick={() => setCancelling(a)}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
      <Modal
        open={!!paying || !!receipt}
        onOpenChange={(v) => {
          if (!v) {
            setPaying(null);
            setReceipt(null);
          }
        }}
        title={receipt ? "Payment receipt" : "Record payment"}
      >
        {receipt ? (
          <>
            <ReceiptView r={receipt} />
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="size-4" />
                Print receipt
              </Button>
              <Button
                onClick={() => {
                  setPaying(null);
                  setReceipt(null);
                }}
              >
                Done
              </Button>
            </div>
          </>
        ) : paying ? (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              {paying.patient.fullName} ·{" "}
              {fmtEGP(doctors.find((d) => d.id === paying.doctor.id)?.consultationFee ?? 0)}
            </p>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Payment method</legend>
              {(["Cash", "Card"] as const).map((m) => (
                <label key={m} className="flex items-center gap-2 rounded-lg border p-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={method === m}
                    onChange={() => setMethod(m)}
                  />
                  {m}
                </label>
              ))}
            </fieldset>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPaying(null)}>
                Cancel
              </Button>
              <SubmitButton loading={isPaying} onClick={() => void payAppointment(paying)}>
                Record payment
              </SubmitButton>
            </div>
          </>
        ) : null}
      </Modal>
      <Modal
        open={!!cancelling}
        onOpenChange={(open) => {
          if (!open) setCancelling(null);
        }}
        title="Cancel appointment?"
      >
        {cancelling && (
          <>
            <p className="text-sm text-muted-foreground">
              Cancel {cancelling.patient.fullName}'s appointment with {cancelling.doctor.fullName}?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCancelling(null)}>
                Keep appointment
              </Button>
              <SubmitButton
                variant="destructive"
                loading={busyId === cancelling.id}
                onClick={() => void cancel(cancelling)}
              >
                Cancel appointment
              </SubmitButton>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
