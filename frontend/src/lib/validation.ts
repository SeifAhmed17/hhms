import * as yup from "yup";
import { COUNTRIES, GOVERNORATES } from "@/api/types";

export const emailValidation = yup
  .string()
  .trim()
  .email("Enter a valid email address.")
  .required("Email is required.");

export const passwordValidation = yup
  .string()
  .min(8, "Use at least 8 characters.")
  .required("Password is required.");

export function isValidEgyptPhone(value: string): boolean {
  const normalized = value.trim().replace(/[\s().-]/g, "");
  return (
    /^01[0125]\d{8}$/.test(normalized) ||
    /^\+20(?:10|11|12|15)\d{8}$/.test(normalized) ||
    /^20(?:10|11|12|15)\d{8}$/.test(normalized) ||
    /^0020(?:10|11|12|15)\d{8}$/.test(normalized) ||
    /^0?[2345689]\d{7,8}$/.test(normalized)
  );
}

export function validatePhoneNumbers(
  country: string,
  phones: Array<string | null | undefined>,
): string | null {
  const values = phones
    .map((phone) => (typeof phone === "string" ? phone.trim() : ""))
    .filter(Boolean);
  if (!values.length) return "Enter at least one phone number.";

  if (country === "Egypt") {
    if (!values.every(isValidEgyptPhone)) {
      return "Enter a valid Egyptian phone number, for example +20 10 0000 0000.";
    }
  } else if (
    !values.every((phone) => {
      const digits = phone.replace(/\D/g, "");
      return /^\+?[0-9\s().-]+$/.test(phone) && digits.length >= 7 && digits.length <= 15;
    })
  ) {
    return "Enter phone numbers using 7 to 15 digits.";
  }

  return null;
}

const PHONE_PLACEHOLDERS: Record<string, string> = {
  Egypt: "+20 10 0000 0000",
  Iraq: "+964 7XX XXX XXXX",
  Jordan: "+962 7X XXX XXXX",
  Kuwait: "+965 XXXX XXXX",
  Lebanon: "+961 XX XXX XXX",
  Libya: "+218 XX XXX XXXX",
  Mauritania: "+222 XX XX XXXX",
  Morocco: "+212 XX XXX XXXX",
  Oman: "+968 XXXX XXXX",
  Palestine: "+970 5X XXX XXXX",
  Qatar: "+974 XXXX XXXX",
  SaudiArabia: "+966 5X XXX XXXX",
  France: "+33 X XX XX XX XX",
  Germany: "+49 XXX XXX XXXX",
  UnitedKingdom: "+44 XXXX XXX XXX",
  Italy: "+39 XXX XXX XXXX",
  UnitedStates: "+1 XXX XXX XXXX",
  Canada: "+1 XXX XXX XXXX",
  Brazil: "+55 XX XXXXX XXXX",
  Mexico: "+52 XXX XXX XXXX",
  Japan: "+81 XX XXXX XXXX",
  China: "+86 XXX XXXX XXXX",
  India: "+91 XXXXX XXXXX",
  Pakistan: "+92 XXX XXX XXXX",
};

export function getPhonePlaceholder(country: string): string {
  return PHONE_PLACEHOLDERS[country] ?? "+ Country code and number";
}

export const personValidationSchema = yup.object({
  firstName: yup.string().trim().required("First name is required."),
  lastName: yup.string().trim().required("Last name is required."),
  idType: yup.string().oneOf(["national", "passport"]).required(),
  nationalId: yup.string().when("idType", {
    is: "national",
    then: (schema) => schema.trim().required("National ID is required."),
    otherwise: (schema) => schema.notRequired(),
  }),
  passportNumber: yup.string().when("idType", {
    is: "passport",
    then: (schema) => schema.trim().required("Passport number is required."),
    otherwise: (schema) => schema.notRequired(),
  }),
  gender: yup
    .string()
    .oneOf(["Male", "Female"], "Choose a gender.")
    .required("Gender is required."),
  dateOfBirth: yup
    .string()
    .required("Date of birth is required.")
    .test(
      "not-in-future",
      "Date of birth cannot be in the future.",
      (value) => !value || value <= new Date().toISOString().slice(0, 10),
    ),
  country: yup
    .string()
    .oneOf([...COUNTRIES])
    .required("Country is required."),
  governorate: yup.string().oneOf([...GOVERNORATES, ""]),
  phoneNumbers: yup
    .array()
    .of(yup.string().trim())
    .test("has-phone", "Enter at least one phone number.", (phones) =>
      Boolean(phones?.some((phone) => phone?.trim())),
    )
    .test("valid-phones", "Enter a valid phone number.", function (phones) {
      const country = this.parent.country as string;
      const error = validatePhoneNumbers(country, phones ?? []);
      return error ? this.createError({ message: error }) : true;
    })
    .required(),
});
