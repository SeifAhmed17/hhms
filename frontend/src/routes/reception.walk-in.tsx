import { useState } from "react";
import { Link } from "react-router-dom";
import { getIn, useFormik } from "formik";
import * as yup from "yup";
import { ArrowLeft, CheckCircle2, Copy, UserPlus } from "@/components/ui/icons";
import { toast } from "@/components/ui/toast";
import type { ContactPatient } from "@/api/types";
import { api } from "@/lib/api";
import {
  emptyPerson,
  Field,
  PersonFieldsEditor,
  toPersonFields,
} from "@/components/app/person-fields";
import { FieldError, PageHeader, Panel, SubmitButton } from "@/components/app/common";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { emailValidation, personValidationSchema } from "@/lib/validation";
import { getApiProblem, handleApiError, isStatus } from "@/lib/api-errors";
import { cn } from "@/lib/utils";

const walkInSchema = yup.object({
  email: emailValidation,
  person: personValidationSchema,
});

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

type CreatedPatient = ContactPatient & { temporaryPassword: string };

export default function ReceptionWalkInPage() {
  const [apiErrors, setApiErrors] = useState<Record<string, string[]>>({});
  const [duplicateId, setDuplicateId] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedPatient | null>(null);

  const formik = useFormik({
    initialValues: { email: "", person: emptyPerson() },
    validationSchema: walkInSchema,
    onSubmit: async (values) => {
      setApiErrors({});
      setDuplicateId(null);
      try {
        const { data: patient } = await api.post<ContactPatient & { temporaryPassword: string }>(
          "/patients",
          {
            email: values.email.trim(),
            ...toPersonFields(values.person),
          },
        );
        setCreated(patient);
        toast.success("Walk-in patient registered.");
      } catch (error) {
        const problem = getApiProblem(error);
        if (isStatus(error, 409) && typeof problem?.["patientId"] === "string") {
          setDuplicateId(problem["patientId"]);
        } else {
          setApiErrors(handleApiError(error));
        }
      }
    },
  });

  const personErrors = Object.fromEntries(
    personFieldNames.flatMap((name) => {
      const serverErrors = apiErrors[name];
      const validationError = getIn(formik.errors, `person.${name}`);
      const wasTouched = getIn(formik.touched, `person.${name}`);
      const messages =
        serverErrors ??
        (wasTouched && typeof validationError === "string" ? [validationError] : undefined);
      return messages ? [[name, messages]] : [];
    }),
  );

  if (created) {
    return (
      <>
        <PageHeader
          title="Walk-in registration"
          description="Patient account created successfully."
        />
        <Panel className="max-w-2xl p-6 sm:p-8">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-success-tint text-success">
            <CheckCircle2 className="size-6" aria-hidden />
          </span>
          <h2 className="mt-4 text-2xl font-semibold">{created.fullName} is registered</h2>
          <p className="mt-2 text-sm leading-6 text-fg-secondary">
            Share the temporary password with the patient. It is shown only on this screen and must
            be changed at first sign-in.
          </p>
          <div className="mt-5 rounded-2xl border border-warning-border bg-warning-tint p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-warning">
              Temporary password
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <code className="mono-id select-all rounded-lg bg-white px-3 py-2 text-slate-900">
                {created.temporaryPassword}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(created.temporaryPassword).then(
                    () => toast.success("Temporary password copied."),
                    () => toast.error("Could not copy the password. Select it to copy manually."),
                  );
                }}
              >
                <Copy /> Copy password
              </Button>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              to="/reception/book"
              state={{ patient: { id: created.id, fullName: created.fullName } }}
              className={buttonVariants()}
            >
              Book appointment
            </Link>
            <Link
              to={`/reception/patients/${created.id}`}
              className={buttonVariants({ variant: "outline" })}
            >
              View patient
            </Link>
            <Button
              variant="ghost"
              onClick={() => {
                setCreated(null);
                formik.resetForm({ values: { email: "", person: emptyPerson() } });
              }}
            >
              Register another
            </Button>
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
        <ArrowLeft /> Patient directory
      </Link>
      <PageHeader
        title="Walk-in registration"
        description="Create a patient record and a first-time login for someone arriving without an account."
      />
      {duplicateId && (
        <Panel className="mb-5 border-warning-border bg-warning-tint p-5">
          <p className="font-semibold">This patient is already registered.</p>
          <p className="mt-1 text-sm text-fg-secondary">
            Open the existing patient record instead of creating a duplicate.
          </p>
          <Link
            to={`/reception/patients/${duplicateId}`}
            className={cn(buttonVariants({ variant: "outline" }), "mt-4")}
          >
            View existing patient
          </Link>
        </Panel>
      )}
      <Panel className="max-w-3xl p-5 sm:p-7">
        <form
          onSubmit={formik.handleSubmit}
          className="space-y-7"
          noValidate
          aria-label="Walk-in patient registration"
        >
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary-tint text-primary">
                <UserPlus className="size-4" aria-hidden />
              </span>
              <div>
                <h2 className="font-semibold">Account details</h2>
                <p className="text-xs text-muted-foreground">
                  The patient will use this email to sign in.
                </p>
              </div>
            </div>
            <Field
              id="walkin-email"
              label="Email address"
              required
              errors={
                apiErrors["email"] ??
                (formik.touched.email && formik.errors.email ? [formik.errors.email] : undefined)
              }
            >
              <Input
                id="walkin-email"
                name="email"
                type="email"
                autoComplete="email"
                value={formik.values.email}
                onChange={(event) => {
                  setDuplicateId(null);
                  void formik.setFieldValue("email", event.target.value);
                }}
                onBlur={formik.handleBlur}
              />
            </Field>
          </section>

          <section className="space-y-4 border-t pt-6">
            <div>
              <h2 className="font-semibold">Patient details</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Collect the patient's identity and current contact information.
              </p>
            </div>
            <PersonFieldsEditor
              value={formik.values.person}
              onChange={(person) => {
                setDuplicateId(null);
                void formik.setFieldValue("person", person);
              }}
              errors={personErrors}
              onFieldBlur={(field) =>
                void formik.setFieldTouched(`person.${field}`, true, true)
              }
            />
            {apiErrors["patientId"] && <FieldError messages={apiErrors["patientId"]} />}
          </section>

          <div className="flex flex-wrap justify-end gap-2 border-t pt-5">
            <Link to="/reception/patients" className={buttonVariants({ variant: "outline" })}>
              Cancel
            </Link>
            <SubmitButton type="submit" loading={formik.isSubmitting}>
              Register patient
            </SubmitButton>
          </div>
        </form>
      </Panel>
    </>
  );
}
