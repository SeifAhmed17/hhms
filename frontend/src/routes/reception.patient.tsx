import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ContactRound, Pencil, UserRound } from "@/components/ui/icons";
import type { ContactPatient } from "@/api/types";
import { api } from "@/lib/api";
import { PageHeader, Panel } from "@/components/app/common";
import { Button, buttonVariants } from "@/components/ui/button";
import { fmtPlainDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function ReceptionPatientPage() {
  const { patientId = "" } = useParams();
  const [patient, setPatient] = useState<ContactPatient | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    if (!patientId) {
      setIsLoading(false);
      setPatient(null);
      return;
    }

    setIsLoading(true);
    setHasError(false);
    api
      .get<ContactPatient>(`/patients/${patientId}`)
      .then(({ data: response }) => {
        if (active) setPatient(response);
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
  }, [patientId, retry]);

  if (isLoading) {
    return (
      <>
        <Link
          to="/reception/patients"
          className={cn(buttonVariants({ variant: "ghost" }), "mb-5 -ml-3")}
        >
          <ArrowLeft /> Patient search
        </Link>
        <Panel aria-label="Loading patient">
          <div className="h-72 animate-pulse bg-slate-100" />
        </Panel>
      </>
    );
  }

  if (hasError || !patient) {
    return (
      <>
        <PageHeader title="Patient record" />
        <Panel className="p-6">
          <p className="font-semibold">This patient record could not be loaded.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Return to the patient directory and try opening the record again.
          </p>
          <div className="mt-4 flex gap-2">
            <Button
              variant="outline"
              onClick={() => setRetry((value) => value + 1)}
            >
              Try again
            </Button>
            <Link to="/reception/patients" className={buttonVariants({ variant: "ghost" })}>
              Patient search
            </Link>
          </div>
        </Panel>
      </>
    );
  }

  return (
    <>
      <Link
        to="/reception/patients"
        className={cn(buttonVariants({ variant: "ghost" }), "mb-5 -ml-3")}
      >
        <ArrowLeft /> Patient search
      </Link>
      <PageHeader
        title={patient.fullName}
        description="Patient contact record. Medical history and clinical notes are not shown at reception."
        actions={
          <>
            <Link
              to="/reception/contact-info"
              state={{ patient }}
              className={buttonVariants({ variant: "outline" })}
            >
              <Pencil /> Edit contact info
            </Link>
            <Link
              to="/reception/book"
              state={{ patient: { id: patient.id, fullName: patient.fullName } }}
              className={buttonVariants()}
            >
              Book appointment
            </Link>
          </>
        }
      />
      <Panel className="overflow-hidden">
        <div className="flex items-center gap-4 border-b px-5 py-5 sm:px-7">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-tint text-primary">
            <UserRound className="size-6" aria-hidden />
          </span>
          <div>
            <p className="font-semibold">{patient.fullName}</p>
            <p className="mt-1 text-sm text-muted-foreground">Patient contact details</p>
          </div>
        </div>
        <div className="grid gap-x-8 divide-y sm:grid-cols-2 sm:divide-y-0 sm:px-7 sm:py-3">
          <Detail
            label="Phone number(s)"
            value={patient.phoneNumbers.join(" · ") || "Not provided"}
          />
          <Detail
            label={patient.nationalId ? "National ID" : "Passport number"}
            value={patient.nationalId ?? patient.passportNumber ?? "Not provided"}
            mono
          />
          <Detail label="Date of birth" value={fmtPlainDate(patient.dateOfBirth)} />
          <Detail label="Gender" value={patient.gender} />
          <Detail label="Country" value={patient.country} />
          <Detail label="Governorate" value={patient.governorate || "Not provided"} />
        </div>
        <div className="border-t bg-slate-50/70 px-5 py-4 sm:px-7">
          <Link
            to="/reception/contact-info"
            state={{ patient }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
          >
            <ContactRound className="size-4" aria-hidden />
            Update contact information
          </Link>
        </div>
      </Panel>
    </>
  );
}

function Detail({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="border-b px-5 py-4 last:border-b-0 sm:px-0">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("mt-1.5 text-sm font-medium text-slate-900", mono && "mono-id")}>{value}</p>
    </div>
  );
}
