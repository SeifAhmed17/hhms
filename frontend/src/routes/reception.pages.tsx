import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Printer, Search, UserRound } from "lucide-react";
import {
  appointments,
  doctors,
  patients,
  type AppointmentSummary,
  type PaymentMethod,
  type PersonFields,
  type Receipt,
} from "@/api";
import { AppointmentBadge, PaidBadge } from "@/components/app/badges";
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
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/app/modal";
import { useDebounced } from "@/hooks/use-debounced";
import { fmtDateTime, fmtEGP, fmtPlainDate, cairoYmd } from "@/lib/format";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { isValidPhone, PHONE_MESSAGE } from "@/lib/phone";
import { toast } from "sonner";

export function ReceptionPatientsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const term = useDebounced(search, 250);
  const q = useQuery({
    queryKey: ["reception", "patients", term, page],
    queryFn: () => patients.search({ ...(term ? { search: term } : {}), page, pageSize: 10 }),
  });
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
      {q.isLoading ? (
        <Panel>
          <SkeletonRows />
        </Panel>
      ) : q.isError ? (
        <Panel className="p-5 text-sm text-destructive">
          Could not load patients.{" "}
          <Button variant="outline" onClick={() => void q.refetch()}>
            Retry
          </Button>
        </Panel>
      ) : !q.data?.items.length ? (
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
                {q.data.items.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-4 font-medium">{p.fullName}</td>
                    <td className="mono-id px-5 py-4 text-muted-foreground">
                      {p.nationalId || p.passportNumber || "Not listed"}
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
            page={q.data.page}
            pageSize={q.data.pageSize}
            totalCount={q.data.totalCount}
            onPage={setPage}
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
  const qc = useQueryClient();
  const [form, setForm] = useState<PersonForm>(emptyPerson());
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const q = useQuery({
    queryKey: ["reception", "patient", patientId],
    queryFn: () => patients.get(patientId),
    enabled: isEdit,
  });
  useEffect(() => {
    if (q.data) setForm(fromPerson(q.data));
  }, [q.data]);
  const save = useMutation({
    mutationFn: (p: PersonFieldsWithVersion) =>
      isEdit
        ? patients.update(patientId, { ...p, rowVersion: p.rowVersion ?? "" })
        : patients.create(p),
    onSuccess: async (p) => {
      await qc.invalidateQueries({ queryKey: ["reception", "patients"] });
      toast.success(isEdit ? "Patient details updated." : "Walk-in patient registered.");
      navigate(
        isEdit
          ? `/reception/patients/${p.id}`
          : `/reception/book?patientId=${encodeURIComponent(p.id)}`,
        { replace: true },
      );
    },
    onError: (error) => {
      if (isStatus(error, 409) && !isEdit && typeof error.problem["patientId"] === "string") {
        toast.error("This identity is already registered. Open the existing patient record.");
        navigate(`/reception/patients/${error.problem["patientId"]}`);
        return;
      }
      setErrors(handleApiError(error));
      if (isStatus(error, 409)) void q.refetch();
    },
  });
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = toPersonFields(form);
    const next: Record<string, string[]> = {};
    if (fields.nationalId && !/^\d{14}$/.test(fields.nationalId))
      next["nationalId"] = ["A national ID has exactly 14 digits."];
    if (!fields.firstName) next["firstName"] = ["First name is required."];
    if (!fields.lastName) next["lastName"] = ["Last name is required."];
    if (!fields.dateOfBirth) next["dateOfBirth"] = ["Date of birth is required."];
    if (!fields.phoneNumbers.length)
      next["phoneNumbers"] = ["At least one phone number is required."];
    else if (!fields.phoneNumbers.every(isValidPhone)) next["phoneNumbers"] = [PHONE_MESSAGE];
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }
    setErrors({});
    save.mutate({ ...fields, ...(isEdit ? { rowVersion: q.data?.rowVersion ?? "" } : {}) });
  }
  if (isEdit && q.isLoading)
    return (
      <Panel>
        <SkeletonRows />
      </Panel>
    );
  if (isEdit && q.isError)
    return (
      <Panel className="p-5 text-sm text-destructive">
        Could not load this patient record.{" "}
        <Button onClick={() => void q.refetch()} variant="outline">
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
      <Panel className="p-5 sm:p-7">
        <form onSubmit={submit} className="space-y-6">
          <PersonFieldsEditor
            value={form}
            onChange={setForm}
            errors={errors}
            identityOptional
            fixedLocations
          />
          {errors["rowVersion"] && <FieldError messages={errors["rowVersion"]} />}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => navigate("/reception/patients")}>
              Cancel
            </Button>
            <SubmitButton loading={save.isPending}>
              {isEdit ? "Save contact details" : "Register patient"}
            </SubmitButton>
          </div>
        </form>
      </Panel>
    </>
  );
}
type PersonFieldsWithVersion = PersonFields & { rowVersion?: string };

export function ReceptionBookPage() {
  const [searchParams] = useSearchParams();
  const patientId = searchParams.get("patientId") ?? "";
  const [selected, setSelected] = useState<{ id: string; fullName: string } | null>(null);
  const patientQuery = useQuery({
    queryKey: ["reception", "booking-patient", patientId],
    queryFn: () => patients.get(patientId),
    enabled: Boolean(patientId),
  });
  useEffect(() => {
    if (patientQuery.data) {
      setSelected({ id: patientQuery.data.id, fullName: patientQuery.data.fullName });
    }
  }, [patientQuery.data]);

  if (patientQuery.isLoading) {
    return (
      <Panel>
        <SkeletonRows rows={3} />
      </Panel>
    );
  }
  if (patientQuery.isError) {
    return (
      <Panel className="p-5 text-sm text-destructive">
        Could not load the new patient for booking.{" "}
        <Button variant="outline" onClick={() => void patientQuery.refetch()}>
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
  const q = useQuery({
    queryKey: ["reception", "patient-picker", term],
    queryFn: () => patients.search({ search: term, page: 1, pageSize: 8 }),
    enabled: term.length > 0,
  });
  return (
    <Panel className="p-5">
      <h2 className="mb-3 text-lg font-semibold">Find a patient</h2>
      <Input
        autoFocus
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Name, phone, national ID or passport"
        aria-label="Search patients"
      />
      {q.isLoading ? (
        <div className="mt-3">
          <SkeletonRows rows={3} />
        </div>
      ) : q.isError ? (
        <p className="mt-3 text-sm text-destructive">Could not search patients.</p>
      ) : term && !q.data?.items.length ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No patients found. Register the walk-in first.
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          {q.data?.items.map((p) => (
            <button
              key={p.id}
              onClick={() => select({ id: p.id, fullName: p.fullName })}
              className="flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left hover:border-primary"
            >
              <span>
                <b className="block">{p.fullName}</b>
                <small className="text-muted-foreground">
                  {[p.phoneNumbers.join(", "), p.nationalId || p.passportNumber]
                    .filter(Boolean)
                    .join(" · ")}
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
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const docQuery = useQuery({ queryKey: ["reception", "doctors"], queryFn: () => doctors.list() });
  const appointmentsQuery = useQuery({
    queryKey: ["reception", "checkin", date, doctorId, term],
    queryFn: async () => {
      if (!term)
        return appointments.list({
          date,
          ...(doctorId ? { doctorId } : {}),
          page: 1,
          pageSize: 100,
        });
      const matches = await patients.search({ search: term, page: 1, pageSize: 10 });
      const pages = await Promise.all(
        matches.items.map((p) =>
          appointments.list({
            date,
            ...(doctorId ? { doctorId } : {}),
            patientId: p.id,
            page: 1,
            pageSize: 100,
          }),
        ),
      );
      return {
        items: pages
          .flatMap((p) => p.items)
          .sort((a, b) => a.appointmentDateTime.localeCompare(b.appointmentDateTime)),
        page: 1,
        pageSize: 100,
        totalCount: pages.reduce((n, p) => n + p.totalCount, 0),
      };
    },
  });
  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["reception", "checkin"] });
  };
  async function checkIn(a: AppointmentSummary) {
    setBusyId(a.id);
    try {
      await appointments.checkIn(a.id, { rowVersion: a.rowVersion });
      toast.success("Patient checked in.");
      await refresh();
    } catch (e) {
      handleApiError(e);
      await refresh();
    } finally {
      setBusyId("");
    }
  }
  async function cancel(a: AppointmentSummary) {
    setBusyId(a.id);
    try {
      await appointments.cancel(a.id, { rowVersion: a.rowVersion });
      toast.success("Appointment cancelled.");
      setCancelling(null);
      await refresh();
    } catch (e) {
      handleApiError(e);
      await refresh();
    } finally {
      setBusyId("");
    }
  }
  const pay = useMutation({
    mutationFn: (a: AppointmentSummary) => appointments.pay(a.id, { paymentMethod: method }),
    onSuccess: async (r) => {
      setReceipt(r);
      await refresh();
    },
    onError: (error) => handleApiError(error),
  });
  const rows = appointmentsQuery.data?.items ?? [];
  // The day loads whole (search results are merged here), so it is paged here.
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / 10)));
  const shown = rows.slice((current - 1) * 10, current * 10);
  return (
    <>
      <PageHeader
        title="Check-in"
        description="View today's appointments, check patients in, record payments and cancel bookings."
        actions={
          <Link to="/reception/patients/new">
            <Button>Register walk-in</Button>
          </Link>
        }
      />
      <Panel className="mb-5 grid gap-3 p-4 sm:grid-cols-3">
        <label className="text-sm">
          Date
          <DateInput
            className="mt-1"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="text-sm">
          Doctor
          <select
            className="mt-1 h-11 w-full rounded-xl border bg-white px-3"
            value={doctorId}
            onChange={(e) => {
              setDoctorId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All doctors</option>
            {docQuery.data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.fullName}
              </option>
            ))}
          </select>
          {docQuery.isError && (
            <span className="mt-1 block text-destructive">Could not load doctors.</span>
          )}
        </label>
        <label className="text-sm">
          Patient search
          <Input
            className="mt-1"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Name, phone or identity number"
          />
        </label>
      </Panel>
      {appointmentsQuery.isLoading ? (
        <Panel>
          <SkeletonRows />
        </Panel>
      ) : appointmentsQuery.isError ? (
        <Panel className="p-5 text-sm text-destructive">
          Could not load appointments.{" "}
          <Button variant="outline" onClick={() => void appointmentsQuery.refetch()}>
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
                {shown.map((a) => (
                  <tr key={a.id}>
                    <td className="tnum px-4 py-4">{fmtDateTime(a.appointmentDateTime)}</td>
                    <td className="px-4 py-4 font-medium">{a.patient.fullName}</td>
                    <td className="px-4 py-4">{a.doctor.fullName}</td>
                    <td className="px-4 py-4">
                      <AppointmentBadge status={a.status} />
                    </td>
                    <td className="px-4 py-4">
                      <PaidBadge paid={a.isPaid} />
                    </td>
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
          <Pager page={current} pageSize={10} totalCount={rows.length} onPage={setPage} />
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
              {fmtEGP(docQuery.data?.find((d) => d.id === paying.doctor.id)?.consultationFee ?? 0)}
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
              <SubmitButton loading={pay.isPending} onClick={() => pay.mutate(paying)}>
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
