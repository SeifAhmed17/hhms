import { Plus, Trash2 } from "lucide-react";
import type { Gender, PersonFields } from "@/api";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { codeForCountry, DIAL_CODES, joinPhone, localDigits, splitPhone } from "@/lib/phone";
import { FieldError } from "./common";

export type PersonForm = PersonFields & { idType: "national" | "passport" };

const COUNTRIES = [
  "Egypt",
  "Iraq",
  "Jordan",
  "Kuwait",
  "Lebanon",
  "Libya",
  "Mauritania",
  "Morocco",
  "Oman",
  "Palestine",
  "Qatar",
  "SaudiArabia",
  "France",
  "Germany",
  "UnitedKingdom",
  "Italy",
  "UnitedStates",
  "Canada",
  "Brazil",
  "Mexico",
  "Japan",
  "China",
  "India",
  "Pakistan",
];

const GOVERNORATES = [
  "Cairo",
  "Giza",
  "Alexandria",
  "Qalyubia",
  "Monufia",
  "Gharbia",
  "KafrElSheikh",
  "Dakahlia",
  "Damietta",
  "Sharqia",
  "Beheira",
  "Ismailia",
  "PortSaid",
  "Suez",
  "Fayoum",
  "BeniSuef",
  "Minya",
  "Assiut",
  "Sohag",
  "Qena",
  "Luxor",
  "Aswan",
  "RedSea",
  "NewValley",
  "Matrouh",
  "NorthSinai",
  "SouthSinai",
];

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
    country: f.country.trim(),
    // Governorates are Egyptian, so other countries never send one.
    ...(f.country.trim() === "Egypt" && f.governorate?.trim()
      ? { governorate: f.governorate.trim() }
      : {}),
    // Rows with only a code are skipped; the rest are saved as "+<code><number>".
    phoneNumbers: f.phoneNumbers
      .map((p) => splitPhone(p, codeForCountry(f.country)))
      .filter((p) => p.number)
      .map((p) => joinPhone(p.code, p.number)),
  };
}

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

export function PersonFieldsEditor({
  value,
  onChange,
  errors,
  lockIdentity,
  identityOptional,
  fixedLocations = true,
}: {
  value: PersonForm;
  onChange: (v: PersonForm) => void;
  errors: Record<string, string[]>;
  lockIdentity?: boolean;
  /** Patients registered at reception may have no ID. */
  identityOptional?: boolean;
  fixedLocations?: boolean;
}) {
  const set = <K extends keyof PersonForm>(k: K, v: PersonForm[K]) =>
    onChange({ ...value, [k]: v });
  const setCountry = (country: string) =>
    onChange({ ...value, country, governorate: country === "Egypt" ? value.governorate : "" });
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="firstName" label="First name" required errors={errors["firstName"]}>
          <Input
            id="firstName"
            value={value.firstName}
            onChange={(e) => set("firstName", e.target.value)}
            autoComplete="given-name"
          />
        </Field>
        <Field id="lastName" label="Last name" required errors={errors["lastName"]}>
          <Input
            id="lastName"
            value={value.lastName}
            onChange={(e) => set("lastName", e.target.value)}
            autoComplete="family-name"
          />
        </Field>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium">
          Identity document
          {identityOptional ? (
            <span className="font-normal text-muted-foreground">
              {" "}
              (optional, e.g. for a child or a one-time visit)
            </span>
          ) : (
            <span className="text-destructive" aria-label="required">
              {" "}
              *
            </span>
          )}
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
          <div className="space-y-2">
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
                inputMode="numeric"
                maxLength={14}
                value={value.nationalId}
                onChange={(e) => set("nationalId", e.target.value.replace(/\D/g, ""))}
                placeholder="14-digit national ID"
              />
            ) : (
              <Input
                aria-label="Passport number"
                className="mono-id"
                value={value.passportNumber}
                onChange={(e) => set("passportNumber", e.target.value)}
                placeholder="Passport number"
              />
            )}
            <FieldError messages={errors["nationalId"] ?? errors["passportNumber"]} />
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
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
          <FieldError messages={errors["gender"]} />
        </div>
        <Field id="dateOfBirth" label="Date of birth" required errors={errors["dateOfBirth"]}>
          <DateInput
            id="dateOfBirth"
            max={new Date().toISOString().slice(0, 10)}
            value={value.dateOfBirth}
            onChange={(e) => set("dateOfBirth", e.target.value)}
          />
        </Field>
        <Field id="country" label="Country" required errors={errors["country"]}>
          {fixedLocations ? (
            <select
              id="country"
              value={value.country}
              onChange={(e) => setCountry(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10"
            >
              {COUNTRIES.map((country) => (
                <option key={country} value={country}>
                  {country.replace(/([a-z])([A-Z])/g, "$1 $2")}
                </option>
              ))}
            </select>
          ) : (
            <Input
              id="country"
              value={value.country}
              onChange={(e) => setCountry(e.target.value)}
              autoComplete="country-name"
            />
          )}
        </Field>
        {value.country === "Egypt" && (
          <Field id="governorate" label="Governorate" errors={errors["governorate"]}>
            {fixedLocations ? (
              <select
                id="governorate"
                value={value.governorate}
                onChange={(e) => set("governorate", e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10"
              >
                <option value="">Choose a governorate</option>
                {GOVERNORATES.map((governorate) => (
                  <option key={governorate} value={governorate}>
                    {governorate.replace(/([a-z])([A-Z])/g, "$1 $2")}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                id="governorate"
                value={value.governorate}
                onChange={(e) => set("governorate", e.target.value)}
              />
            )}
          </Field>
        )}
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium">
          Phone numbers
          <span className="text-destructive" aria-label="required">
            {" "}
            *
          </span>
        </p>
        <div className="space-y-2">
          {value.phoneNumbers.map((ph, i) => {
            const { code, number } = splitPhone(ph, codeForCountry(value.country));
            const setPhone = (next: string) =>
              set(
                "phoneNumbers",
                value.phoneNumbers.map((x, j) => (j === i ? next : x)),
              );
            return (
              <div key={i} className="flex gap-2">
                <select
                  aria-label={`Dialling code for phone number ${i + 1}`}
                  value={code}
                  onChange={(e) => setPhone(joinPhone(e.target.value, number))}
                  className="h-11 w-36 shrink-0 rounded-xl border border-input bg-white px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10"
                >
                  {DIAL_CODES.map((d) => (
                    <option key={d.code} value={d.code}>
                      +{d.code} {d.label}
                    </option>
                  ))}
                </select>
                <Input
                  aria-label={`Phone number ${i + 1}`}
                  type="tel"
                  inputMode="numeric"
                  className="tnum"
                  value={number}
                  onChange={(e) => {
                    // A pasted "+44…" sets the code too; a leading 0 is dropped.
                    const raw = e.target.value;
                    if (raw.trim().startsWith("+")) {
                      const pasted = splitPhone(raw, code);
                      setPhone(joinPhone(pasted.code, pasted.number));
                    } else setPhone(joinPhone(code, localDigits(raw)));
                  }}
                  placeholder={code === "20" ? "1001234567" : "Phone number"}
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
            );
          })}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => set("phoneNumbers", [...value.phoneNumbers, ""])}
          >
            <Plus /> Add phone number
          </Button>
        </div>
        <FieldError messages={errors["phoneNumbers"]} />
      </div>
    </div>
  );
}
