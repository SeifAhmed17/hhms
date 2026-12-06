import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { getIn, useFormik } from "formik";
import { ContactRound, RotateCcw, UserRound } from "@/components/ui/icons";
import { toast } from "@/components/ui/toast";
import type { ContactPatient } from "@/api/types";
import { api } from "@/lib/api";
import { PatientLookup } from "@/components/app/patient-lookup";
import {
  emptyPerson,
  Field,
  fromPerson,
  PersonFieldsEditor,
  toPersonFields,
} from "@/components/app/person-fields";
import { PageHeader, Panel, SubmitButton } from "@/components/app/common";
import { Button, buttonVariants } from "@/components/ui/button";
import { handleApiError } from "@/lib/api-errors";
import { personValidationSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";

const personFieldNames = [
  "firstName",
  "lastName",
  "nationalId",
  "passportNumber",
  "gender",
  "dateOfBirth",
  "country",
  "governorate",
  "phoneNumbers",
];

type ContactLocationState = { patient?: ContactPatient };

export default function ReceptionContactInfoPage() {
  const location = useLocation();
  const initialPatient = (location.state as ContactLocationState | null)?.patient ?? null;
  const [selectedPatient, setSelectedPatient] = useState<ContactPatient | null>(initialPatient);
  const [patientData, setPatientData] = useState<ContactPatient | null>(initialPatient);
  const [patientLoading, setPatientLoading] = useState(false);
  const [patientLoadError, setPatientLoadError] = useState(false);
  const [patientRetry, setPatientRetry] = useState(0);
  const [apiErrors, setApiErrors] = useState<Record<string, string[]>>({});
  const patient = patientData ?? selectedPatient;

  useEffect(() => {
    const nextPatient = (location.state as ContactLocationState | null)?.patient;
    if (nextPatient) {
      setSelectedPatient(nextPatient);
      setPatientData(nextPatient);
    }
  }, [location.key, location.state]);

  useEffect(() => {
    if (!selectedPatient) {
      setPatientData(null);
      setPatientLoading(false);
      return;
    }

    let active = true;
    setPatientLoading(true);
    setPatientLoadError(false);
    api
      .get<ContactPatient>(`/patients/${selectedPatient.id}`)
      .then(({ data: response }) => {
        if (active) setPatientData(response);
      })
      .catch(() => {
        if (active) setPatientLoadError(true);
      })
      .finally(() => {
        if (active) setPatientLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedPatient?.id, patientRetry]);

  const formik = useFormik({
    initialValues: patient ? fromPerson(patient) : emptyPerson(),
    enableReinitialize: true,
    validationSchema: personValidationSchema,
    onSubmit: async (values) => {
      if (!patient) return;
      setApiErrors({});
      try {
        const { data: updated } = await api.put<ContactPatient>(`/patients/${patient.id}`, {
          ...toPersonFields(values),
          rowVersion: patient.rowVersion,
        });
        setPatientData(updated);
        setSelectedPatient(updated);
        toast.success("Patient contact information updated.");
      } catch (error) {
        setApiErrors(handleApiError(error));
        setPatientRetry((value) => value + 1);
      }
    },
  });

  const personErrors = Object.fromEntries(
    personFieldNames.flatMap((name) => {
      const serverErrors = apiErrors[name];
      const validationError = getIn(formik.errors, name);
      const wasTouched = getIn(formik.touched, name);
      const messages =
        serverErrors ??
        (wasTouched && typeof validationError === "string" ? [validationError] : undefined);
      return messages ? [[name, messages]] : [];
    }),
  );

  return (
    <>
      <PageHeader
        title="Contact information"
        description="Find a patient and keep their personal and contact details up to date."
      />
      <Panel className="mb-6 p-5 sm:p-6">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-primary">
            <ContactRound className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="font-semibold">Choose a patient</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Search by name, phone number, or identity document.
            </p>
          </div>
        </div>
        <PatientLookup
          actionLabel="Edit contact info"
          onSelect={(nextPatient) => {
            setApiErrors({});
            setPatientData(nextPatient);
            setSelectedPatient(nextPatient);
          }}
        />
      </Panel>

      {selectedPatient && (
        <Panel className="max-w-3xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-5 sm:px-7">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary-tint text-primary">
                <UserRound className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="font-semibold">{patient?.fullName ?? selectedPatient.fullName}</h2>
                <p className="mt-1 text-xs text-muted-foreground">Edit patient contact details</p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedPatient(null)}
            >
              <RotateCcw /> Choose another
            </Button>
          </div>
          {patientLoading ? (
            <div className="p-6 text-sm text-muted-foreground">Loading patient details…</div>
          ) : patientLoadError ? (
            <div className="p-6">
              <p className="text-sm text-destructive">
                Patient contact details could not be loaded.
              </p>
              <Button
                className="mt-3"
                variant="outline"
                onClick={() => setPatientRetry((value) => value + 1)}
              >
                Try again
              </Button>
            </div>
          ) : patient ? (
            <form
              onSubmit={formik.handleSubmit}
              className="space-y-6 p-5 sm:p-7"
              noValidate
              aria-label={`Contact information for ${patient.fullName}`}
            >
              <PersonFieldsEditor
                value={formik.values}
                onChange={(value) => void formik.setValues(value)}
                errors={personErrors}
                onFieldBlur={(field) =>
                  void formik.setFieldTouched(field, true, true)
                }
              />
              <div className="flex flex-wrap justify-between gap-2 border-t pt-5">
                <Link
                  to={`/reception/patients/${patient.id}`}
                  className={buttonVariants({ variant: "outline" })}
                >
                  View patient record
                </Link>
                <SubmitButton type="submit" loading={formik.isSubmitting}>
                  Save contact information
                </SubmitButton>
              </div>
            </form>
          ) : null}
        </Panel>
      )}
    </>
  );
}
