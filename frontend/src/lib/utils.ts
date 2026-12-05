type ClassValue = string | false | null | undefined;

export function cn(...inputs: ClassValue[]) {
  return inputs.filter((value): value is string => typeof value === "string" && value.length > 0).join(" ");
}
