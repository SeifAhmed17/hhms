import { useEffect, useState } from "react";
import { getIn, useFormik } from "formik";
import { toast } from "@/components/ui/toast";
import type { ContactPatient } from "@/api/types";
import { api } from "@/lib/api";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { personValidationSchema } from "@/lib/validation";
import { PageHeader, Panel, SkeletonRows, SubmitButton } from "@/components/app/common";
import {
  emptyPerson,
  Field,
  fromPerson,
  PersonFieldsEditor,
  toPersonFields,
  type PersonForm,
} from "@/components/app/person-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ProfilePage() {
  const [profile, setProfile] = useState<ContactPatient & { email: string }>();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reload, setReload] = useState(0);
  const [apiErrors, setApiErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setHasError(false);
    api
      .get<ContactPatient & { email: string }>("/patients/me")
      .then(({ data: response }) => {
        if (active) setProfile(response);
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
  }, [reload]);

  async function save(form: PersonForm) {
    if (!profile) return;
    setApiErrors({});
    try {
      const { nationalId: _n, passportNumber: _p, ...editable } = toPersonFields(form);
      const { data: updatedProfile } = await api.put<ContactPatient & { email: string }>(
        "/patients/me",
        {
          ...editable,
          rowVersion: profile.rowVersion,
        },
      );
      setProfile(updatedProfile);
      toast.success("Profile saved.");
    } catch (err) {
      if (isStatus(err, 409)) {
        toast.error("Someone else changed this record. It has been reloaded, please try again.", {
          duration: Infinity,
        });
        setReload((value) => value + 1);
      } else setApiErrors(handleApiError(err));
    }
  }

  const formik = useFormik<PersonForm>({
    initialValues: profile ? fromPerson(profile) : emptyPerson(),
    enableReinitialize: true,
    validationSchema: personValidationSchema,
    onSubmit: save,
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
  const fieldErrors = Object.fromEntries(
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
        title="My profile"
        description="Your contact details. Medical information is kept by your doctor."
      />
      <Panel className="w-full max-w-4xl p-6 sm:p-8">
        {isLoading ? (
          <SkeletonRows rows={6} className="p-0" />
        ) : hasError || !profile ? (
          <div>
            <p className="text-sm text-destructive">Profile could not be loaded.</p>
            <Button
              className="mt-3"
              variant="outline"
              onClick={() => setReload((value) => value + 1)}
            >
              Try again
            </Button>
          </div>
        ) : (
          <form onSubmit={formik.handleSubmit} className="space-y-6" noValidate>
            <Field id="email" label="Email" hint="To change your email, please visit reception.">
              <Input id="email" value={profile.email} readOnly disabled />
            </Field>
            <PersonFieldsEditor
              value={formik.values}
              onChange={(person) => void formik.setValues(person)}
              errors={fieldErrors}
              onFieldBlur={(field) =>
                void formik.setFieldTouched(field, true, true)
              }
              lockIdentity
            />
            <div className="flex justify-end border-t pt-5">
              <SubmitButton type="submit" loading={formik.isSubmitting}>
                Save changes
              </SubmitButton>
            </div>
          </form>
        )}
      </Panel>
    </>
  );
}
