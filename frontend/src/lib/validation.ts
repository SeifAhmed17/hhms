import * as yup from "yup";
import { COUNTRIES, GOVERNORATES } from "@/api/types";
import { isValidPhone, PHONE_MESSAGE, splitPhone } from "@/lib/phone";

export const emailValidation = yup
  .string()
  .trim()
  .email("Enter a valid email address.")
  .required("Email is required.");

export const passwordValidation = yup
  .string()
  .min(8, "Use at least 8 characters.")
  .required("Password is required.");

export const personValidationSchema = yup.object({
  firstName: yup.string().trim().required("First name is required."),
  lastName: yup.string().trim().required("Last name is required."),
  idType: yup.string().oneOf(["national", "passport"]).required(),
  nationalId: yup.string().when("idType", {
    is: "national",
    then: (schema) =>
      schema
        .trim()
        .required("National ID is required.")
        .matches(/^\d{14}$/, "A national ID has exactly 14 digits."),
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
      Boolean(phones?.some((phone) => splitPhone(phone ?? "").number)),
    )
    .test("valid-phones", PHONE_MESSAGE, (phones) =>
      Boolean(
        phones?.every((phone) => !splitPhone(phone ?? "").number || isValidPhone(phone ?? "")),
      ),
    )
    .required(),
});
