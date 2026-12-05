import { useEffect, useState, type ReactNode } from "react";
import { Check, ChevronLeft } from "@/components/ui/icons";
import {
  type AppointmentSummary,
  type Availability,
  type Department,
  type Doctor,
} from "@/api/types";
import { api } from "@/lib/api";
import { addDaysYmd, cairoYmd, fmtDateTime, fmtEGP, fmtPlainDate, fmtTime } from "@/lib/format";
import { getApiProblem, handleApiError, isStatus } from "@/lib/api-errors";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { EmptyState, InlineAlert, Panel, SubmitButton } from "./common";

type Step = "patient" | "department" | "doctor" | "time" | "complaint" | "confirm";
type PatientSelection = { id: string; fullName: string };

const stepLabels: Record<Step, string> = {
  patient: "Patient",
  department: "Department",
  doctor: "Doctor",
  time: "Date & time",
  complaint: "Complaint",
  confirm: "Confirm",
};

// Guides patients through choosing a doctor and booking an appointment.
export function BookingFlow({
  patientStep,
  patient,
  onDone,
}: {
  /** Rendered as the first step when booking on behalf of a patient */
  patientStep?: (select: (patient: PatientSelection) => void) => ReactNode;
  patient?: PatientSelection | null;
  onDone: (appointment: AppointmentSummary) => ReactNode;
}) {
  const steps: Step[] = patientStep
    ? ["patient", "department", "doctor", "time", "complaint", "confirm"]
    : ["department", "doctor", "time", "complaint", "confirm"];

  const [chosenPatient, setChosenPatient] = useState(patient ?? null);
  const [step, setStep] = useState<Step>(patientStep && !patient ? "patient" : "department");
  const [department, setDepartment] = useState<Department | null>(null);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [date, setDate] = useState(cairoYmd());
  const [slot, setSlot] = useState<string | null>(null);
  const [complaint, setComplaint] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<AppointmentSummary | null>(null);
  const [departmentList, setDepartmentList] = useState<Department[]>([]);
  const [departmentLoading, setDepartmentLoading] = useState(true);
  const [departmentError, setDepartmentError] = useState<unknown>(null);
  const [departmentRetry, setDepartmentRetry] = useState(0);
  const [doctorList, setDoctorList] = useState<Doctor[]>([]);
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [doctorError, setDoctorError] = useState<unknown>(null);
  const [doctorRetry, setDoctorRetry] = useState(0);
  const [availability, setAvailability] = useState<Availability>();
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<unknown>(null);
  const [availabilityRetry, setAvailabilityRetry] = useState(0);
  const departmentId = department?.id;
  const doctorId = doctor?.id;

  useEffect(() => {
    const controller = new AbortController();
    setDepartmentLoading(true);
    setDepartmentError(null);

    api.get<Department[]>("/departments", { signal: controller.signal })
      .then(({ data }) => setDepartmentList(data))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setDepartmentError(error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setDepartmentLoading(false);
      });

    return () => controller.abort();
  }, [departmentRetry]);

  useEffect(() => {
    if (!departmentId) {
      setDoctorList([]);
      setDoctorLoading(false);
      setDoctorError(null);
      return;
    }

    const controller = new AbortController();
    setDoctorLoading(true);
    setDoctorError(null);
    setDoctorList([]);

    api.get<Doctor[]>("/doctors", {
      params: { departmentId },
      signal: controller.signal,
    })
      .then(({ data }) => setDoctorList(data))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setDoctorError(error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setDoctorLoading(false);
      });

    return () => controller.abort();
  }, [departmentId, departmentRetry]);

  useEffect(() => {
    if (!doctorId) {
      setAvailability(undefined);
      setAvailabilityLoading(false);
      setAvailabilityError(null);
      return;
    }

    const controller = new AbortController();
    setAvailabilityLoading(true);
    setAvailabilityError(null);
    setAvailability(undefined);

    api.get<Availability>(`/doctors/${doctorId}/availability`, {
      params: { date },
      signal: controller.signal,
    })
      .then(({ data }) => setAvailability(data))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setAvailabilityError(error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setAvailabilityLoading(false);
      });

    return () => controller.abort();
  }, [doctorId, date, availabilityRetry]);

  const currentStepIndex = steps.indexOf(step);

  function goBack() {
    const previousStep = steps[Math.max(0, currentStepIndex - 1)];
    if (previousStep) setStep(previousStep);
  }

  function selectPatient(selectedPatient: PatientSelection) {
    setChosenPatient(selectedPatient);
    setStep("department");
  }

  function selectDepartment(selectedDepartment: Department) {
    setDepartment(selectedDepartment);
    setDoctor(null);
    setSlot(null);
    setStep("doctor");
  }

  function selectDoctor(selectedDoctor: Doctor) {
    setDoctor(selectedDoctor);
    setSlot(null);
    setStep("time");
  }

  function changeDate(nextDate: string) {
    setDate(nextDate);
    setSlot(null);
  }

  async function bookAppointment() {
    if (!doctor || !slot) return;

    setBusy(true);
    try {
      const { data: appointment } = await api.post<AppointmentSummary>("/appointments", {
        doctorId: doctor.id,
        appointmentDateTime: slot,
        complaint: complaint.trim() || undefined,
        patientId: patientStep ? chosenPatient?.id : undefined,
      });
      setDone(appointment);
    } catch (error) {
      if (isStatus(error, 409)) {
        toast.error("That time was just taken. Please pick another slot.", {
          duration: Infinity,
        });
        setSlot(null);
        setStep("time");
        setAvailabilityRetry((retry) => retry + 1);
      } else if (isStatus(error, 422)) {
        toast.error(getApiProblem(error)?.detail ?? "That slot is no longer valid.", {
          duration: Infinity,
        });
        setSlot(null);
        setStep("time");
      } else {
        handleApiError(error);
      }
    } finally {
      setBusy(false);
    }
  }

  if (done) return <>{onDone(done)}</>;

  const deps = { data: departmentList, isLoading: departmentLoading };
  const docs = { data: doctorList, isLoading: doctorLoading };
  const avail = { data: availability, isLoading: availabilityLoading };
  const dep = department;
  const doc = doctor;

  return (
    <div className="max-w-3xl">
      <BookingProgress steps={steps} currentStepIndex={currentStepIndex} />

      {currentStepIndex > 0 && (
        <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={goBack}>
          <ChevronLeft /> Back
        </Button>
      )}

      {step === "patient" && patientStep?.(selectPatient)}

      {step === "department" && (
        <section>
          <h2 className="mb-3 text-lg">Choose a department</h2>
          {deps.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : departmentError ? (
            <Panel>
              <EmptyState
                title="Departments could not be loaded"
                description="Check your connection and try again."
                action={
                  <Button variant="outline" onClick={() => setDepartmentRetry((retry) => retry + 1)}>
                    Retry
                  </Button>
                }
              />
            </Panel>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {deps.data?.map((d) => (
                <button
                  key={d.id}
                  onClick={() => selectDepartment(d)}
                  className={cn(
                    "rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary hover:bg-primary-tint",
                    dep?.id === d.id && "border-primary bg-primary-tint",
                  )}
                >
                  <span className="block font-medium">{d.name}</span>
                  <span className="tnum mt-1 block text-sm text-muted-foreground">
                    Consultation {fmtEGP(d.consultationFee)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {step === "doctor" && (
        <section>
          <h2 className="mb-3 text-lg">Choose a doctor in {dep?.name}</h2>
          {docs.isLoading ? (
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : doctorError ? (
            <Panel>
              <EmptyState
                title="Doctors could not be loaded"
                description="Check your connection and try again."
                action={
                  <Button variant="outline" onClick={() => setDoctorRetry((retry) => retry + 1)}>
                    Retry
                  </Button>
                }
              />
            </Panel>
          ) : docs.data?.length ? (
            <div className="space-y-2">
              {docs.data.map((d) => (
                <button
                  key={d.id}
                  onClick={() => selectDoctor(d)}
                  className={cn(
                    "flex w-full items-center justify-between gap-4 rounded-lg border bg-card p-4 text-left hover:border-primary hover:bg-primary-tint",
                    doc?.id === d.id && "border-primary bg-primary-tint",
                  )}
                >
                  <span>
                    <span className="block font-medium">{d.fullName}</span>
                    <span className="block text-sm text-muted-foreground">
                      {d.appointmentDurationMinutes}-minute appointments
                    </span>
                  </span>
                  <span className="tnum text-sm font-medium">{fmtEGP(d.consultationFee)}</span>
                </button>
              ))}
            </div>
          ) : (
            <Panel>
              <EmptyState
                title="No doctors in this department yet"
                description="Please choose another department."
              />
            </Panel>
          )}
        </section>
      )}

      {step === "time" && doc && (
        <section>
          <h2 className="mb-3 text-lg">Pick a date and time with {doc.fullName}</h2>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              disabled={date <= cairoYmd()}
              onClick={() => changeDate(addDaysYmd(date, -1))}
              aria-label="Previous day"
            >
              <ChevronLeft />
            </Button>
            <Input
              type="date"
              aria-label="Date"
              className="tnum w-44"
              min={cairoYmd()}
              value={date}
              onChange={(e) => {
                if (e.target.value) changeDate(e.target.value < cairoYmd() ? cairoYmd() : e.target.value);
              }}
            />
            <Button
              variant="outline"
              size="icon"
              onClick={() => changeDate(addDaysYmd(date, 1))}
              aria-label="Next day"
            >
              <ChevronLeft className="rotate-180" />
            </Button>
            <span className="text-sm text-muted-foreground">{fmtPlainDate(date)} · Cairo time</span>
          </div>
          {avail.isLoading ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : availabilityError ? (
            <Panel>
              <EmptyState
                title="Availability could not be loaded"
                description="Check your connection and try again."
                action={
                  <Button
                    variant="outline"
                    onClick={() => setAvailabilityRetry((retry) => retry + 1)}
                  >
                    Retry
                  </Button>
                }
              />
            </Panel>
          ) : !avail.data?.slots.length ? (
            <Panel>
              <EmptyState title="Doctor does not work this day" description="Try another date." />
            </Panel>
          ) : (
            <>
              <div
                className="grid grid-cols-3 gap-2 sm:grid-cols-6"
                role="radiogroup"
                aria-label="Time slots"
              >
                {avail.data.slots.map((s) => (
                  <button
                    key={s.start}
                    role="radio"
                    aria-checked={slot === s.start}
                    disabled={!s.isAvailable}
                    onClick={() => setSlot(s.start)}
                    className={cn(
                      "tnum h-10 rounded-md border text-sm font-medium transition-colors",
                      s.isAvailable
                        ? "bg-card hover:border-primary"
                        : "cursor-not-allowed bg-muted text-disabled line-through",
                      slot === s.start &&
                        "border-primary bg-primary text-primary-foreground hover:border-primary",
                    )}
                  >
                    {fmtTime(s.start)}
                  </button>
                ))}
              </div>
              <div className="mt-6 flex justify-end">
                <Button disabled={!slot} onClick={() => setStep("complaint")}>
                  Continue
                </Button>
              </div>
            </>
          )}
        </section>
      )}

      {step === "complaint" && (
        <section>
          <h2 className="mb-1 text-lg">What brings {patientStep ? "the patient" : "you"} in?</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Optional. A short note helps the doctor prepare.
          </p>
          <Textarea
            aria-label="Complaint"
            rows={4}
            value={complaint}
            onChange={(e) => setComplaint(e.target.value)}
            placeholder="e.g. Knee pain for two weeks"
          />
          <div className="mt-6 flex justify-end">
            <Button onClick={() => setStep("confirm")}>Continue</Button>
          </div>
        </section>
      )}

      {step === "confirm" && dep && doc && slot && (
        <section>
          <h2 className="mb-3 text-lg">Confirm the appointment</h2>
          <Panel className="divide-y">
            {chosenPatient && patientStep && <Row label="Patient" value={chosenPatient.fullName} />}
            <Row label="Department" value={dep.name} />
            <Row label="Doctor" value={doc.fullName} />
            <Row label="Date & time" value={fmtDateTime(slot)} />
            {complaint.trim() && <Row label="Complaint" value={complaint.trim()} />}
            <Row
              label="Consultation fee"
              value={<span className="tnum font-medium">{fmtEGP(doc.consultationFee)}</span>}
            />
          </Panel>
          <div className="mt-4">
            <InlineAlert>Payment is taken at reception.</InlineAlert>
          </div>
          <div className="mt-6 flex justify-end">
            <SubmitButton loading={busy} onClick={bookAppointment}>
              Book appointment
            </SubmitButton>
          </div>
        </section>
      )}
    </div>
  );
}

// Shows which booking step is active and which steps are complete.
function BookingProgress({ steps, currentStepIndex }: { steps: Step[]; currentStepIndex: number }) {
  return (
    <ol className="mb-6 flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Booking progress">
      {steps.map((step, index) => {
        const isCurrent = index === currentStepIndex;
        const isComplete = index < currentStepIndex;

        return (
          <li
            key={step}
            className={cn(
              "flex items-center gap-2",
              isCurrent ? "font-medium text-foreground" : "text-muted-foreground",
            )}
            aria-current={isCurrent ? "step" : undefined}
          >
            <span
              className={cn(
                "tnum flex size-6 items-center justify-center rounded-full border text-xs",
                isComplete && "border-primary bg-primary text-primary-foreground",
                isCurrent && "border-primary text-primary",
              )}
            >
              {isComplete ? <Check className="size-3.5" aria-hidden /> : index + 1}
            </span>
            {stepLabels[step]}
          </li>
        );
      })}
    </ol>
  );
}

// Lets the user choose a department.
function DepartmentStep({
  departments: departmentList,
  error,
  isLoading,
  selectedDepartmentId,
  onRetry,
  onSelect,
}: {
  departments: Department[];
  error: unknown;
  isLoading: boolean;
  selectedDepartmentId: string | undefined;
  onRetry: () => void;
  onSelect: (department: Department) => void;
}) {
  const heading = <h2 className="mb-3 text-lg">Choose a department</h2>;

  if (error) {
    return (
      <section>
        {heading}
        <LoadError error={error} message="Departments could not be loaded." onRetry={onRetry} />
      </section>
    );
  }

  if (isLoading) {
    return (
      <section>
        {heading}
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-20" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section>
      {heading}
      <div className="grid gap-3 sm:grid-cols-2">
        {departmentList.map((department) => (
          <button
            key={department.id}
            onClick={() => onSelect(department)}
            className={cn(
              "rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary hover:bg-primary-tint",
              selectedDepartmentId === department.id && "border-primary bg-primary-tint",
            )}
          >
            <span className="block font-medium">{department.name}</span>
            <span className="tnum mt-1 block text-sm text-muted-foreground">
              Consultation {fmtEGP(department.consultationFee)}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

// Shows doctors available in the selected department.
function DoctorStep({
  departmentName,
  doctors: doctorList,
  error,
  isLoading,
  selectedDoctorId,
  onRetry,
  onSelect,
}: {
  departmentName: string | undefined;
  doctors: Doctor[];
  error: unknown;
  isLoading: boolean;
  selectedDoctorId: string | undefined;
  onRetry: () => void;
  onSelect: (doctor: Doctor) => void;
}) {
  const heading = <h2 className="mb-3 text-lg">Choose a doctor in {departmentName}</h2>;

  if (error) {
    return (
      <section>
        {heading}
        <LoadError error={error} message="Doctors could not be loaded." onRetry={onRetry} />
      </section>
    );
  }

  if (isLoading) {
    return (
      <section>
        {heading}
        <div className="space-y-2">
          {[0, 1].map((item) => (
            <Skeleton key={item} className="h-16" />
          ))}
        </div>
      </section>
    );
  }

  if (!doctorList.length) {
    return (
      <section>
        {heading}
        <Panel>
          <EmptyState
            title="No doctors in this department yet"
            description="Please choose another department."
          />
        </Panel>
      </section>
    );
  }

  return (
    <section>
      {heading}
      <div className="space-y-2">
        {doctorList.map((doctor) => (
          <button
            key={doctor.id}
            onClick={() => onSelect(doctor)}
            className={cn(
              "flex w-full items-center justify-between gap-4 rounded-lg border bg-card p-4 text-left hover:border-primary hover:bg-primary-tint",
              selectedDoctorId === doctor.id && "border-primary bg-primary-tint",
            )}
          >
            <span>
              <span className="block font-medium">{doctor.fullName}</span>
              <span className="block text-sm text-muted-foreground">
                {doctor.appointmentDurationMinutes}-minute appointments
              </span>
            </span>
            <span className="tnum text-sm font-medium">{fmtEGP(doctor.consultationFee)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

// Lets the user choose an available date and appointment time.
function TimeStep({
  availability,
  date,
  doctorName,
  error,
  isLoading,
  selectedSlot,
  onDateChange,
  onRetry,
  onSelectSlot,
  onContinue,
}: {
  availability: Availability | undefined;
  date: string;
  doctorName: string;
  error: unknown;
  isLoading: boolean;
  selectedSlot: string | null;
  onDateChange: (date: string) => void;
  onRetry: () => void;
  onSelectSlot: (slot: string) => void;
  onContinue: () => void;
}) {
  const today = cairoYmd();

  function moveDate(days: number) {
    onDateChange(addDaysYmd(date, days));
  }

  function chooseDate(value: string) {
    if (!value) return;
    onDateChange(value < today ? today : value);
  }

  let slotContent: ReactNode;

  if (error) {
    slotContent = (
      <LoadError error={error} message="Available times could not be loaded." onRetry={onRetry} />
    );
  } else if (isLoading) {
    slotContent = (
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {Array.from({ length: 12 }, (_, index) => (
          <Skeleton key={index} className="h-10" />
        ))}
      </div>
    );
  } else if (!availability?.slots.length) {
    slotContent = (
      <Panel>
        <EmptyState title="Doctor does not work this day" description="Try another date." />
      </Panel>
    );
  } else {
    slotContent = (
      <>
        <div
          className="grid grid-cols-3 gap-2 sm:grid-cols-6"
          role="radiogroup"
          aria-label="Time slots"
        >
          {availability.slots.map((slot) => (
            <button
              key={slot.start}
              role="radio"
              aria-checked={selectedSlot === slot.start}
              disabled={!slot.isAvailable}
              onClick={() => onSelectSlot(slot.start)}
              className={cn(
                "tnum h-10 rounded-md border text-sm font-medium transition-colors",
                slot.isAvailable
                  ? "bg-card hover:border-primary"
                  : "cursor-not-allowed bg-muted text-disabled line-through",
                selectedSlot === slot.start &&
                  "border-primary bg-primary text-primary-foreground hover:border-primary",
              )}
            >
              {fmtTime(slot.start)}
            </button>
          ))}
        </div>
        <div className="mt-6 flex justify-end">
          <Button disabled={!selectedSlot} onClick={onContinue}>
            Continue
          </Button>
        </div>
      </>
    );
  }

  return (
    <section>
      <h2 className="mb-3 text-lg">Pick a date and time with {doctorName}</h2>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          disabled={date <= today}
          onClick={() => moveDate(-1)}
          aria-label="Previous day"
        >
          <ChevronLeft />
        </Button>
        <Input
          type="date"
          aria-label="Date"
          className="tnum w-44"
          min={today}
          value={date}
          onChange={(event) => chooseDate(event.target.value)}
        />
        <Button variant="outline" size="icon" onClick={() => moveDate(1)} aria-label="Next day">
          <ChevronLeft className="rotate-180" />
        </Button>
        <span className="text-sm text-muted-foreground">{fmtPlainDate(date)} · Cairo time</span>
      </div>

      {slotContent}
    </section>
  );
}

// Collects an optional note for the doctor.
function ComplaintStep({
  isBookingForPatient,
  complaint,
  onComplaintChange,
  onContinue,
}: {
  isBookingForPatient: boolean;
  complaint: string;
  onComplaintChange: (complaint: string) => void;
  onContinue: () => void;
}) {
  return (
    <section>
      <h2 className="mb-1 text-lg">
        What brings {isBookingForPatient ? "the patient" : "you"} in?
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Optional. A short note helps the doctor prepare.
      </p>
      <Textarea
        aria-label="Complaint"
        rows={4}
        value={complaint}
        onChange={(event) => onComplaintChange(event.target.value)}
        placeholder="e.g. Knee pain for two weeks"
      />
      <div className="mt-6 flex justify-end">
        <Button onClick={onContinue}>Continue</Button>
      </div>
    </section>
  );
}

// Summarizes the appointment before the user submits it.
function ConfirmStep({
  patient,
  department,
  doctor,
  slot,
  complaint,
  isSubmitting,
  onBook,
}: {
  patient: PatientSelection | null;
  department: Department;
  doctor: Doctor;
  slot: string;
  complaint: string;
  isSubmitting: boolean;
  onBook: () => void;
}) {
  const trimmedComplaint = complaint.trim();

  return (
    <section>
      <h2 className="mb-3 text-lg">Confirm the appointment</h2>
      <Panel className="divide-y">
        {patient && <Row label="Patient" value={patient.fullName} />}
        <Row label="Department" value={department.name} />
        <Row label="Doctor" value={doctor.fullName} />
        <Row label="Date & time" value={fmtDateTime(slot)} />
        {trimmedComplaint && <Row label="Complaint" value={trimmedComplaint} />}
        <Row
          label="Consultation fee"
          value={<span className="tnum font-medium">{fmtEGP(doctor.consultationFee)}</span>}
        />
      </Panel>
      <div className="mt-4">
        <InlineAlert>Payment is taken at reception.</InlineAlert>
      </div>
      <div className="mt-6 flex justify-end">
        <SubmitButton loading={isSubmitting} onClick={onBook}>
          Book appointment
        </SubmitButton>
      </div>
    </section>
  );
}

// Displays one label and value in the confirmation summary.
function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:gap-4">
      <span className="w-40 shrink-0 text-sm text-muted-foreground">{label}</span>
      <span className="text-sm">{value}</span>
    </div>
  );
}

// Shows an API error and lets the user retry loading data.
function LoadError({
  error,
  message,
  onRetry,
}: {
  error: unknown;
  message: string;
  onRetry: () => void;
}) {
  const problem = getApiProblem(error);
  const detail = problem?.detail ?? problem?.title;

  return (
    <Panel className="p-4">
      <p role="alert" className="text-sm text-destructive">
        {detail ?? message}
      </p>
      <Button className="mt-3" variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </Panel>
  );
}
