import { describe, expect, it } from "vitest";
import { isValidPhone, joinPhone, localDigits, splitPhone } from "@/lib/phone";

describe("phone numbers", () => {
  it("drops the leading 0 and keeps one format", () => {
    expect(localDigits("01030070920")).toBe("1030070920");
    expect(joinPhone("20", localDigits("01030070920"))).toBe("+201030070920");
  });

  it("reads saved, old local and spaced numbers", () => {
    expect(splitPhone("+201030070920")).toEqual({ code: "20", number: "1030070920" });
    expect(splitPhone("01030070920")).toEqual({ code: "20", number: "1030070920" });
    expect(splitPhone("+20 100 555 1201")).toEqual({ code: "20", number: "1005551201" });
    expect(splitPhone("00447911123456")).toEqual({ code: "44", number: "7911123456" });
    expect(splitPhone("+966")).toEqual({ code: "966", number: "" });
    expect(splitPhone("", "44")).toEqual({ code: "44", number: "" });
  });

  it("checks the length", () => {
    expect(isValidPhone("+201030070920")).toBe(true);
    expect(isValidPhone("+20653456789")).toBe(true);
    expect(isValidPhone("+20103007092")).toBe(true);
    expect(isValidPhone("+2010300709")).toBe(false);
    expect(isValidPhone("+447911123456")).toBe(true);
    expect(isValidPhone("+20")).toBe(false);
  });
});
