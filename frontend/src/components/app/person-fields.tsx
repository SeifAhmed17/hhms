import { Plus, Trash2 } from "@/components/ui/icons";
import {
  COUNTRIES,
  GOVERNORATES,
  type Gender,
  type Governorate,
  type PersonFields,
} from "@/api/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "./common";
import { getPhonePlaceholder, validatePhoneNumbers } from "@/lib/validation";
import { useState } from "react";

export type PersonForm = Omit<PersonFields, "governorate"> & {
  governorate: Governorate | "";
  idType: "national" | "passport";
};

// أنشئ بيانات البداية الفارغة لنموذج الشخص.
export const emptyPerson = (): PersonForm => ({
  firstName: "",
  lastName: "",
  nationalId: "",
  passportNumber: "",
  gender: "Male",
  dateOfBirth: "",
  country: "Egypt",
  governorate: "",
  phoneNumbers: [""],
  idType: "national",
});

// جهّز بيانات النموذج للإرسال بعد إزالة المسافات والحقول غير المستخدمة.
export function toPersonFields(f: PersonForm): PersonFields {
  return {
    firstName: f.firstName.trim(),
    lastName: f.lastName.trim(),
    ...(f.idType === "national" && f.nationalId?.trim() ? { nationalId: f.nationalId.trim() } : {}),
    ...(f.idType === "passport" && f.passportNumber?.trim()
      ? { passportNumber: f.passportNumber.trim() }
      : {}),
    gender: f.gender,
    dateOfBirth: f.dateOfBirth,
    country: f.country,
    ...(f.country === "Egypt" && f.governorate ? { governorate: f.governorate } : {}),
    phoneNumbers: f.phoneNumbers.map((p) => p.trim()).filter(Boolean),
  };
}

// حوّل بيانات الشخص المحفوظة إلى شكل النموذج، مع قيم فارغة للحقول الناقصة.
export function fromPerson(p: PersonFields): PersonForm {
  return {
    ...p,
    nationalId: p.nationalId ?? "",
    passportNumber: p.passportNumber ?? "",
    governorate: p.governorate ?? "",
    phoneNumbers: p.phoneNumbers.length ? p.phoneNumbers : [""],
    idType: p.passportNumber && !p.nationalId ? "passport" : "national",
  };
}

// يعرض الحقل مع عنوانه والتلميح ورسائل الخطأ المرتبطة به.
export function Field({
  id,
  label,
  required,
  errors,
  children,
  hint,
}: {
  id: string;
  label: string;
  required?: boolean;
  errors?: string[] | undefined;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div>
      <Label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
        {required && (
          <span className="text-destructive" aria-label="required">
            {" "}
            *
          </span>
        )}
      </Label>
      {children}
      {hint && !errors?.length && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      <FieldError messages={errors} />
    </div>
  );
}

// يتيح اختيار قيمة واحدة، مثل نوع الهوية أو النوع.
function ChoiceGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 ${
            value === option.value
              ? "bg-white text-primary shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

// يعرض نموذج الشخص؛ Formik في المكوّن الأب يملك القيم، وonChange يبلّغه بكل تعديل.
export function PersonFieldsEditor({
  value,
  onChange,
  errors,
  onFieldBlur,
  lockIdentity,
  fixedLocations = false,
}: {
  value: PersonForm;
  onChange: (v: PersonForm) => void;
  errors: Record<string, string[]>;
  onFieldBlur?: (field: keyof PersonForm) => void;
  lockIdentity?: boolean;
  fixedLocations?: boolean;
}) {
  const [blurErrors, setBlurErrors] = useState<Record<string, string[]>>({});
  const set = <K extends keyof PersonForm>(k: K, v: PersonForm[K]) =>
    onChange({ ...value, [k]: v });
  const blur = (field: keyof PersonForm) => {
    let message: string | undefined;
    if (field === "firstName" && !value.firstName.trim())
      message = "First name is required.";
    if (field === "lastName" && !value.lastName.trim())
      message = "Last name is required.";
    if (field === "nationalId" && value.idType === "national" && !value.nationalId.trim())
      message = "National ID is required.";
    if (field === "passportNumber" && value.idType === "passport" && !value.passportNumber.trim())
      message = "Passport number is required.";
    if (field === "dateOfBirth" && !value.dateOfBirth)
      message = "Date of birth is required.";
    if (field === "dateOfBirth" && value.dateOfBirth > new Date().toISOString().slice(0, 10))
      message = "Date of birth cannot be in the future.";
    if (field === "country" && !value.country)
      message = "Country is required.";
    if (field === "phoneNumbers") {
      const phoneError = validatePhoneNumbers(value.country, value.phoneNumbers);
      if (phoneError) message = phoneError;
    }

    setBlurErrors((current) => ({
      ...current,
      [field]: message ? [message] : [],
    }));
    onFieldBlur?.(field);
  };
  const mergedErrors = (field: string) =>
    [...(errors[field] ?? []), ...(blurErrors[field] ?? [])].filter(
      (message, index, messages) => message && messages.indexOf(message) === index,
    );
  return (
    <div className="space-y-5 w-full">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="firstName" label="First name" required errors={mergedErrors("firstName")}>
          <Input
            id="firstName"
            value={value.firstName}
            onChange={(e) => set("firstName", e.target.value)}
            onBlur={() => blur("firstName")}
            autoComplete="given-name"
          />
        </Field>
        <Field id="lastName" label="Last name" required errors={mergedErrors("lastName")}>
          <Input
            id="lastName"
            value={value.lastName}
            onChange={(e) => set("lastName", e.target.value)}
            onBlur={() => blur("lastName")}
            autoComplete="family-name"
          />
        </Field>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium">
          Identity document
          <span className="text-destructive" aria-label="required">
            {" "}
            *
          </span>
        </p>
        {lockIdentity ? (
          <p className="mono-id rounded-md border bg-muted px-3 py-2">
            {value.idType === "national"
              ? `National ID · ${value.nationalId}`
              : `Passport · ${value.passportNumber}`}
            <span className="ml-2 font-sans text-xs text-muted-foreground">
              (changes go through reception)
            </span>
          </p>
        ) : (
            <div
              className="space-y-2"
              onBlur={() =>
                blur(value.idType === "national" ? "nationalId" : "passportNumber")
              }
            >
            <ChoiceGroup
              label="Identity document type"
              value={value.idType}
              onChange={(v) => set("idType", v as PersonForm["idType"])}
              options={[
                { value: "national", label: "National ID" },
                { value: "passport", label: "Passport" },
              ]}
            />
            {value.idType === "national" ? (
              <Input
                aria-label="National ID"
                className="mono-id"
                value={value.nationalId}
                onChange={(e) => set("nationalId", e.target.value)}
                  onBlur={() => blur("nationalId")}
                placeholder="14-digit national ID"
              />
            ) : (
              <Input
                aria-label="Passport number"
                className="mono-id"
                value={value.passportNumber}
                onChange={(e) => set("passportNumber", e.target.value)}
                onBlur={() => blur("passportNumber")}
                placeholder="Passport number"
              />
            )}
            <FieldError
              messages={
                value.idType === "national"
                  ? mergedErrors("nationalId")
                  : mergedErrors("passportNumber")
              }
            />
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div onBlur={() => blur("gender")}>
          <Label className="mb-1.5 block">
            Gender{" "}
            <span className="text-destructive" aria-label="required">
              {" "}
              *
            </span>
          </Label>
          <ChoiceGroup
            label="Gender"
            value={value.gender}
            onChange={(v) => set("gender", v as Gender)}
            options={[
              { value: "Male", label: "Male" },
              { value: "Female", label: "Female" },
            ]}
          />
          <FieldError messages={mergedErrors("gender")} />
        </div>
        <Field
          id="dateOfBirth"
          label="Date of birth"
          required
          errors={mergedErrors("dateOfBirth")}
        >
          <Input
            id="dateOfBirth"
            type="date"
            className="tnum"
            max={new Date().toISOString().slice(0, 10)}
            value={value.dateOfBirth}
            onChange={(e) => set("dateOfBirth", e.target.value)}
            onBlur={() => blur("dateOfBirth")}
          />
        </Field>
        <Field id="country" label="Country" required errors={mergedErrors("country")}>
          <select
            id="country"
            autoComplete="country-name"
            value={value.country}
            onBlur={() => blur("country")}
            onChange={(event) => {
              const country = COUNTRIES.find((item) => item === event.target.value);
              if (country) {
                onChange({
                  ...value,
                  country,
                  governorate: country === "Egypt" ? value.governorate : "",
                });
              }
            }}
            className={
              fixedLocations
                ? "h-10 w-full rounded-xl border border-input bg-white px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10"
                : "h-11 w-full rounded-xl border border-border-strong bg-white px-4 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
            }
          >
            {COUNTRIES.map((country) => (
              <option key={country} value={country}>
                {country.replace(/([a-z])([A-Z])/g, "$1 $2")}
              </option>
            ))}
          </select>
        </Field>
        {value.country === "Egypt" && (
          <Field
            id="governorate"
            label="Governorate"
            errors={mergedErrors("governorate")}
          >
            <select
              id="governorate"
              value={value.governorate}
              onBlur={() => blur("governorate")}
              onChange={(event) => {
                const governorate = GOVERNORATES.find((item) => item === event.target.value);
                set("governorate", governorate ?? "");
              }}
              className={
                fixedLocations
                  ? "h-10 w-full rounded-xl border border-input bg-white px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10"
                  : "h-11 w-full rounded-xl border border-border-strong bg-white px-4 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
              }
            >
              <option value="">Select a governorate</option>
              {GOVERNORATES.map((governorate) => (
                <option key={governorate} value={governorate}>
                  {governorate.replace(/([a-z])([A-Z])/g, "$1 $2")}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium">
          Phone number
          <span className="text-destructive" aria-label="required">
            {" "}
            *
          </span>
        </p>
        <div className="space-y-2">
          {value.phoneNumbers.map((ph, i) => (
            <div key={i} className="flex gap-2">
              <Input
                aria-label={`Phone number ${i + 1}`}
                type="tel"
                inputMode="tel"
                required={i === 0}
                className="tnum"
                value={ph}
                onBlur={() => blur("phoneNumbers")}
                onChange={(e) =>
                  set(
                    "phoneNumbers",
                    value.phoneNumbers.map((x, j) => (j === i ? e.target.value : x)),
                  )
                }
                placeholder={getPhonePlaceholder(value.country)}
              />
              {value.phoneNumbers.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Remove phone number ${i + 1}`}
                  onClick={() =>
                    set(
                      "phoneNumbers",
                      value.phoneNumbers.filter((_, j) => j !== i),
                    )
                  }
                >
                  <Trash2 />
                </Button>
              )}
            </div>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => set("phoneNumbers", [...value.phoneNumbers, ""])}
          >
            <Plus /> Add phone number
          </Button>
        </div>
        <FieldError messages={mergedErrors("phoneNumbers")} />
      </div>
    </div>
  );
}
