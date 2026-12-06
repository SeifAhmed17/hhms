// Phone numbers are saved as "+<country code><number>", e.g. +201001234567.

export const DIAL_CODES = [
  { code: "20", label: "Egypt", country: "Egypt" },
  { code: "964", label: "Iraq", country: "Iraq" },
  { code: "962", label: "Jordan", country: "Jordan" },
  { code: "965", label: "Kuwait", country: "Kuwait" },
  { code: "961", label: "Lebanon", country: "Lebanon" },
  { code: "218", label: "Libya", country: "Libya" },
  { code: "222", label: "Mauritania", country: "Mauritania" },
  { code: "212", label: "Morocco", country: "Morocco" },
  { code: "968", label: "Oman", country: "Oman" },
  { code: "970", label: "Palestine", country: "Palestine" },
  { code: "974", label: "Qatar", country: "Qatar" },
  { code: "966", label: "Saudi Arabia", country: "SaudiArabia" },
  { code: "33", label: "France", country: "France" },
  { code: "49", label: "Germany", country: "Germany" },
  { code: "44", label: "United Kingdom", country: "UnitedKingdom" },
  { code: "39", label: "Italy", country: "Italy" },
  { code: "1", label: "US / Canada", country: "UnitedStates" },
  { code: "55", label: "Brazil", country: "Brazil" },
  { code: "52", label: "Mexico", country: "Mexico" },
  { code: "81", label: "Japan", country: "Japan" },
  { code: "86", label: "China", country: "China" },
  { code: "91", label: "India", country: "India" },
  { code: "92", label: "Pakistan", country: "Pakistan" },
];

/** The dialling code for a person's country; Egypt's when the country has none listed. */
export function codeForCountry(country: string) {
  if (country === "Canada") return "1";
  return DIAL_CODES.find((d) => d.country === country)?.code ?? "20";
}

/** Digits only, without the leading 0 people type before a local number. */
export const localDigits = (raw: string) => raw.replace(/\D/g, "").replace(/^0+/, "");

/** Splits a saved number into its code and the rest. Old local numbers (0100…) are Egyptian. */
export function splitPhone(phone: string, fallbackCode = "20") {
  const raw = phone.trim();
  let digits = raw.replace(/\D/g, "");
  if (!digits) return { code: fallbackCode, number: "" };
  if (!raw.startsWith("+") && !digits.startsWith("00"))
    return { code: "20", number: localDigits(digits) };
  digits = digits.replace(/^00/, "");
  // Country codes never start with another code, so the first match is the right one.
  const match = DIAL_CODES.find((d) => digits.startsWith(d.code));
  const code = match?.code ?? fallbackCode;
  return { code, number: localDigits(match ? digits.slice(code.length) : digits) };
}

/** The saved form. With no number yet it keeps just "+code", so the chosen code isn't lost. */
export const joinPhone = (code: string, number: string) => `+${code}${number}`;

export const PHONE_MESSAGE =
  "Check the phone number: an Egyptian mobile has 10 digits after +20, e.g. 1001234567.";

/** Egypt: 9 digits after +20 for a landline, 10 for a mobile. Elsewhere 7 to 15 digits in all. */
export function isValidPhone(phone: string) {
  const { code, number } = splitPhone(phone);
  if (!number) return false;
  if (code === "20") return number.length === 9 || number.length === 10;
  const total = code.length + number.length;
  return total >= 7 && total <= 15;
}
