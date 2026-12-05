import { afterEach, describe, expect, it } from "vitest";
import { adminPatients, auth, session } from "@/api";

describe("admin patient API", () => {
  afterEach(() => session.clear());

  it("lists, updates and manages a patient login using the admin endpoints", async () => {
    const login = await auth.login({ email: "admin@hhms.test", password: "Password1" });
    session.set(login.token, login.user);

    const results = await adminPatients.search({
      search: "patient@hhms.test",
      page: 1,
      pageSize: 10,
    });
    const row = results.items.find((patient) => patient.email === "patient@hhms.test");
    expect(row?.accountStatus).toBe("Active");
    expect(row?.fullName).toBeTruthy();

    const patient = await adminPatients.get(row!.id);
    const updated = await adminPatients.update(row!.id, {
      firstName: patient.firstName,
      lastName: patient.lastName,
      ...(patient.nationalId ? { nationalId: patient.nationalId } : {}),
      ...(patient.passportNumber ? { passportNumber: patient.passportNumber } : {}),
      gender: patient.gender,
      dateOfBirth: patient.dateOfBirth,
      country: patient.country,
      ...(patient.governorate ? { governorate: patient.governorate } : {}),
      phoneNumbers: patient.phoneNumbers,
      rowVersion: patient.rowVersion,
    });
    expect(updated.account?.email).toBe("patient@hhms.test");

    await adminPatients.deactivate(row!.id);
    expect((await adminPatients.get(row!.id)).account?.status).toBe("Deactivated");
    await adminPatients.activate(row!.id);
    expect((await adminPatients.get(row!.id)).account?.status).toBe("Active");
  });
});
