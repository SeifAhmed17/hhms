import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound, Pencil, Plus, Search, UserRoundCheck, UserRoundX } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { departments, staff, type Role, type StaffDetail, type StaffRow } from "@/api";
import {
  ConfirmDialog,
  EmptyState,
  FieldError,
  PageHeader,
  Pager,
  Panel,
  SkeletonRows,
  SubmitButton,
} from "@/components/app/common";
import {
  emptyPerson,
  Field,
  fromPerson,
  PersonFieldsEditor,
  toPersonFields,
  type PersonForm,
} from "@/components/app/person-fields";
import { Modal } from "@/components/app/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { useDebounced } from "@/hooks/use-debounced";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { fmtEGP, fmtPlainDate } from "@/lib/format";
import { isValidPhone, PHONE_MESSAGE } from "@/lib/phone";
import { toast } from "sonner";

const STAFF_ROLES = ["Doctor", "Receptionist", "Pharmacist"] as const;
type StaffRole = (typeof STAFF_ROLES)[number];

type StaffForm = {
  role: StaffRole;
  email: string;
  password: string;
  salary: string;
  departmentId: string;
  appointmentDurationMinutes: string;
  person: PersonForm;
};

const emptyForm = (): StaffForm => ({
  role: "Doctor",
  email: "",
  password: "",
  salary: "",
  departmentId: "",
  appointmentDurationMinutes: "30",
  person: emptyPerson(),
});

function staffFormFromDetail(detail: StaffDetail): StaffForm {
  return {
    ...emptyForm(),
    role: detail.role as StaffRole,
    email: detail.email,
    salary: String(detail.salary),
    departmentId: detail.departmentId ?? "",
    appointmentDurationMinutes: String(detail.appointmentDurationMinutes ?? 30),
    person: fromPerson(detail),
  };
}

const roleLabel: Record<StaffRole, string> = {
  Doctor: "Doctor",
  Receptionist: "Receptionist",
  Pharmacist: "Pharmacist",
};

function validateForm(form: StaffForm, editing: boolean): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  const email = form.email.trim();
  if (!email) errors["email"] = ["Email is required."];
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    errors["email"] = ["Enter a valid email address."];
  if (!editing) {
    const password = form.password;
    const passwordErrors = [];
    if (password.length < 8) passwordErrors.push("Use at least 8 characters.");
    if (!/[A-Z]/.test(password)) passwordErrors.push("Add an uppercase letter.");
    if (!/[a-z]/.test(password)) passwordErrors.push("Add a lowercase letter.");
    if (!/\d/.test(password)) passwordErrors.push("Add a number.");
    if (passwordErrors.length) errors["password"] = passwordErrors;
  }
  if (!form.salary.trim() || !Number.isFinite(Number(form.salary)) || Number(form.salary) < 0)
    errors["salary"] = ["Enter a valid salary of zero or more."];
  if (form.role === "Doctor" || editing) {
    if (form.role === "Doctor" && !form.departmentId)
      errors["departmentId"] = ["Choose a department."];
    const duration = Number(form.appointmentDurationMinutes);
    if (form.role === "Doctor" && (!Number.isInteger(duration) || duration < 5 || duration > 240)) {
      errors["appointmentDurationMinutes"] = ["Enter a whole number from 5 to 240 minutes."];
    }
  }
  const person = form.person;
  if (!person.firstName.trim()) errors["firstName"] = ["First name is required."];
  if (!person.lastName.trim()) errors["lastName"] = ["Last name is required."];
  if (person.idType === "national" && !person.nationalId?.trim())
    errors["nationalId"] = ["National ID is required."];
  else if (person.idType === "national" && !/^\d{14}$/.test(person.nationalId?.trim() ?? ""))
    errors["nationalId"] = ["A national ID has exactly 14 digits."];
  if (person.idType === "passport" && !person.passportNumber?.trim())
    errors["passportNumber"] = ["Passport number is required."];
  if (!person.dateOfBirth) errors["dateOfBirth"] = ["Date of birth is required."];
  else if (person.dateOfBirth > new Date().toISOString().slice(0, 10))
    errors["dateOfBirth"] = ["Date of birth cannot be in the future."];
  if (!person.country) errors["country"] = ["Choose a country."];
  const phones = toPersonFields(person).phoneNumbers;
  if (!phones.length) errors["phoneNumbers"] = ["Enter at least one phone number."];
  else if (!phones.every(isValidPhone)) errors["phoneNumbers"] = [PHONE_MESSAGE];
  return errors;
}

function appointmentConflicts(error: unknown) {
  if (!isStatus(error, 409)) return [];
  const appointments = error.problem["appointments"];
  return Array.isArray(appointments) ? appointments : [];
}

export default function AdminStaffPage() {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StaffRow | null>(null);
  const [form, setForm] = useState<StaffForm>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [passwordStaff, setPasswordStaff] = useState<StaffRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string[]>>({});
  const [pendingStatus, setPendingStatus] = useState<StaffRow | null>(null);
  const [conflicts, setConflicts] = useState<unknown[]>([]);
  const [conflictMessage, setConflictMessage] = useState("");
  const debouncedSearch = useDebounced(search, 250);
  const qc = useQueryClient();

  const departmentsQuery = useQuery({
    queryKey: ["departments"],
    queryFn: departments.list,
  });
  const listQuery = useQuery({
    queryKey: ["admin", "staff", debouncedSearch, role, departmentId, page],
    queryFn: () =>
      staff.list({
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(role ? { role: role as Role } : {}),
        ...(departmentId ? { departmentId } : {}),
        page,
        pageSize: 10,
      }),
  });
  const detailQuery = useQuery({
    queryKey: ["admin", "staff", "detail", editing?.id],
    queryFn: () => staff.get(editing!.id),
    enabled: open && Boolean(editing),
  });

  useEffect(() => {
    if (open && editing && detailQuery.data?.id === editing.id) {
      setForm(staffFormFromDetail(detailQuery.data));
      setErrors({});
    }
  }, [open, editing, detailQuery.data]);

  const save = useMutation({
    mutationFn: () => {
      const validationErrors = validateForm(form, Boolean(editing));
      if (Object.keys(validationErrors).length) {
        setErrors(validationErrors);
        throw new Error("validation");
      }
      const body = {
        ...toPersonFields(form.person),
        email: form.email.trim(),
        salary: Number(form.salary),
        ...(form.role === "Doctor"
          ? {
              departmentId: form.departmentId,
              appointmentDurationMinutes: Number(form.appointmentDurationMinutes),
            }
          : {}),
      };
      return editing
        ? staff.update(editing.id, body)
        : staff.create({ ...body, role: form.role, password: form.password });
    },
    onSuccess: async () => {
      toast.success(editing ? "Staff record updated." : "Staff account created.");
      setOpen(false);
      setEditing(null);
      await qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    },
    onError: (error) => {
      if (error instanceof Error && !("status" in error)) {
        if (error.message !== "validation") toast.error(error.message);
        return;
      }
      if (isStatus(error, 409)) {
        const affected = appointmentConflicts(error);
        if (affected.length) {
          setConflicts(affected);
          setConflictMessage(
            "This doctor has upcoming appointments affected by the change. Review them before changing their hours or appointment length.",
          );
        } else {
          toast.error(error.problem.detail || "An account with these details already exists.");
        }
        void qc.invalidateQueries({ queryKey: ["admin", "staff"] });
      } else setErrors(handleApiError(error));
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (member: StaffRow) => {
      if (member.isActive) await staff.deactivate(member.id);
      else await staff.activate(member.id);
    },
    onSuccess: async () => {
      toast.success(
        pendingStatus?.isActive ? "Staff account deactivated." : "Staff account activated.",
      );
      setPendingStatus(null);
      await qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    },
    onError: (error) => {
      const affected = appointmentConflicts(error);
      if (affected.length) {
        setConflicts(affected);
        setConflictMessage(
          "This doctor has upcoming appointments. Their account cannot be deactivated until those appointments are handled.",
        );
      } else handleApiError(error);
      setPendingStatus(null);
    },
  });

  const resetPassword = useMutation({
    mutationFn: async () => {
      const password = newPassword;
      const found: Record<string, string[]> = {};
      if (password.length < 8) found["newPassword"] = ["Use at least 8 characters."];
      else if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password))
        found["newPassword"] = ["Include an uppercase letter, a lowercase letter and a number."];
      if (Object.keys(found).length) {
        setPasswordErrors(found);
        throw new Error("validation");
      }
      if (!passwordStaff) throw new Error("Choose a staff account first.");
      return staff.resetPassword(passwordStaff.id, { newPassword: password });
    },
    onSuccess: () => {
      toast.success("Staff password reset.");
      setPasswordStaff(null);
      setNewPassword("");
    },
    onError: (error) => {
      if (error instanceof Error && !("status" in error)) {
        if (error.message !== "validation") toast.error(error.message);
      } else setPasswordErrors(handleApiError(error));
    },
  });

  function openCreate() {
    setEditing(null);
    setErrors({});
    setForm(emptyForm());
    setOpen(true);
  }

  function openEdit(member: StaffRow) {
    setEditing(member);
    setErrors({});
    setOpen(true);
  }

  function openResetPassword(member: StaffRow) {
    setPasswordStaff(member);
    setNewPassword("");
    setPasswordErrors({});
  }

  const queryError = listQuery.isError;
  const detailLoading = Boolean(editing && detailQuery.isLoading);
  const detailError = Boolean(editing && detailQuery.isError);
  const personErrors = Object.fromEntries(
    [
      "firstName",
      "lastName",
      "nationalId",
      "passportNumber",
      "gender",
      "dateOfBirth",
      "country",
      "governorate",
      "phoneNumbers",
    ].flatMap((key) => (errors[key] ? [[key, errors[key]]] : [])),
  );

  return (
    <>
      <PageHeader
        title="Staff and accounts"
        description="Create staff accounts and manage access for doctors, receptionists and pharmacists."
        actions={
          <Button onClick={openCreate}>
            <Plus aria-hidden /> Add staff
          </Button>
        }
      />

      <Panel className="mb-4 p-4">
        <div
          className={
            role === "Doctor"
              ? "grid gap-3 md:grid-cols-[minmax(14rem,1fr)_12rem_14rem]"
              : "grid gap-3 md:grid-cols-[minmax(14rem,1fr)_12rem]"
          }
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search name or email"
              aria-label="Search staff by name or email"
              className="pl-10"
            />
          </div>
          <select
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              // Only doctors have a department.
              if (event.target.value !== "Doctor") setDepartmentId("");
              setPage(1);
            }}
            aria-label="Filter by role"
            className="h-11 w-40 rounded-xl border border-input bg-white px-3 text-sm shadow-sm"
          >
            <option value="">All roles</option>
            {STAFF_ROLES.map((item) => (
              <option key={item} value={item}>
                {roleLabel[item]}
              </option>
            ))}
          </select>
          {role === "Doctor" && (
            <select
              value={departmentId}
              onChange={(event) => {
                setDepartmentId(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by department"
              className="h-11 w-48 rounded-xl border border-input bg-white px-3 text-sm shadow-sm"
            >
              <option value="">All departments</option>
              {(departmentsQuery.data ?? []).map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          )}
        </div>
        {role === "Doctor" && departmentsQuery.isError && (
          <p className="mt-2 text-sm text-destructive">
            Could not load departments for the filter.
          </p>
        )}
      </Panel>

      {conflicts.length > 0 && (
        <div role="alert">
          <Panel className="mb-4 border-warning-border bg-warning-tint/30 p-5">
            <h2 className="font-semibold">Upcoming appointments need attention</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{conflictMessage}</p>
            <ul className="mt-3 space-y-2 text-sm">
              {conflicts.map((item, index) => {
                const appointment = item as {
                  appointmentDateTime?: string;
                  patient?: { fullName?: string };
                  doctor?: { fullName?: string };
                  status?: string;
                };
                return (
                  <li key={`${appointment.appointmentDateTime ?? "appointment"}-${index}`}>
                    <span className="font-medium">
                      {appointment.patient?.fullName ?? "Patient appointment"}
                    </span>
                    {appointment.appointmentDateTime && (
                      <span className="text-muted-foreground">
                        {` · ${fmtPlainDate(appointment.appointmentDateTime)} · `}
                        {new Date(appointment.appointmentDateTime).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                    {appointment.status && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        {appointment.status}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            <Button
              variant="ghost"
              size="sm"
              className="mt-3"
              onClick={() => {
                setConflicts([]);
                setConflictMessage("");
              }}
            >
              Dismiss
            </Button>
          </Panel>
        </div>
      )}

      {listQuery.isLoading ? (
        <Panel>
          <SkeletonRows rows={5} />
        </Panel>
      ) : queryError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load staff accounts.
          <Button variant="outline" size="sm" className="ml-3" onClick={() => listQuery.refetch()}>
            Retry
          </Button>
        </Panel>
      ) : !listQuery.data?.items.length ? (
        <Panel>
          <EmptyState
            title={
              debouncedSearch || role || departmentId
                ? "No matching staff"
                : "No staff accounts yet"
            }
            description="Add an account for a doctor, receptionist or pharmacist."
            action={
              <Button onClick={openCreate}>
                <Plus aria-hidden /> Add staff
              </Button>
            }
          />
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] text-left text-sm">
              <thead className="bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Staff member</th>
                  <th className="px-5 py-3">Role and department</th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3 text-right">Salary</th>
                  <th className="px-5 py-3">Access</th>
                  <th className="px-5 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {listQuery.data.items.map((member) => (
                  <tr key={member.id} className={!member.isActive ? "bg-slate-50/70" : undefined}>
                    <td className="px-5 py-4">
                      <p className="font-semibold">{member.fullName}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{member.email}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p>{member.role}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {member.departmentName ?? "Hospital staff"}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm text-muted-foreground">
                      {member.phoneNumbers.join(", ") || "No phone listed"}
                    </td>
                    <td className="tnum px-5 py-4 text-right">{fmtEGP(member.salary)}</td>
                    <td className="px-5 py-4">
                      <span
                        className={
                          member.isActive
                            ? "rounded-full border border-success-border bg-success-tint px-2.5 py-1 text-xs font-semibold text-success"
                            : "rounded-full border border-border bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
                        }
                      >
                        {member.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1.5">
                        {member.role === "Doctor" && (
                          <Link to={`/admin/doctors/${member.id}/schedule`}>
                            <Button variant="outline" size="sm">
                              Hours
                            </Button>
                          </Link>
                        )}
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => openEdit(member)}
                          aria-label={`Edit ${member.fullName}`}
                        >
                          <Pencil aria-hidden />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => openResetPassword(member)}
                          aria-label={`Reset password for ${member.fullName}`}
                        >
                          <KeyRound aria-hidden />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setPendingStatus(member)}
                          aria-label={`${member.isActive ? "Deactivate" : "Activate"} ${member.fullName}`}
                        >
                          {member.isActive ? (
                            <UserRoundX aria-hidden />
                          ) : (
                            <UserRoundCheck aria-hidden />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            page={listQuery.data.page}
            pageSize={listQuery.data.pageSize}
            totalCount={listQuery.data.totalCount}
            onPage={setPage}
          />
        </Panel>
      )}

      <Modal
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setEditing(null);
        }}
        title={editing ? `Edit ${editing.fullName}` : "Create staff account"}
        side="right"
      >
        {detailLoading ? (
          <SkeletonRows rows={8} />
        ) : detailError ? (
          <Panel className="p-5 text-sm text-destructive">
            Could not load this staff member.
            <Button
              variant="outline"
              size="sm"
              className="ml-3"
              onClick={() => detailQuery.refetch()}
            >
              Retry
            </Button>
          </Panel>
        ) : (
          <form
            className="space-y-6"
            onSubmit={(event) => {
              event.preventDefault();
              setErrors({});
              save.mutate();
            }}
            noValidate
          >
            {!editing && (
              <section className="space-y-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Account
                </h3>
                <Field id="staffRole" label="Role" required errors={errors["role"]}>
                  <select
                    id="staffRole"
                    value={form.role}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, role: event.target.value as StaffRole }))
                    }
                    className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm shadow-sm"
                  >
                    {STAFF_ROLES.map((item) => (
                      <option key={item} value={item}>
                        {roleLabel[item]}
                      </option>
                    ))}
                  </select>
                </Field>
              </section>
            )}
            <section className="space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Login details
              </h3>
              <Field id="staffEmail" label="Email" required errors={errors["email"]}>
                <Input
                  id="staffEmail"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, email: event.target.value }))
                  }
                />
              </Field>
              {!editing && (
                <Field
                  id="staffPassword"
                  label="Initial password"
                  required
                  errors={errors["password"]}
                  hint="At least 8 characters, including uppercase, lowercase and a number."
                >
                  <PasswordInput
                    id="staffPassword"
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, password: event.target.value }))
                    }
                  />
                </Field>
              )}
              <Field id="staffSalary" label="Salary (EGP)" required errors={errors["salary"]}>
                <Input
                  id="staffSalary"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.salary}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, salary: event.target.value }))
                  }
                />
              </Field>
              {form.role === "Doctor" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    id="staffDepartment"
                    label="Department"
                    required
                    errors={errors["departmentId"]}
                  >
                    <select
                      id="staffDepartment"
                      value={form.departmentId}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, departmentId: event.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm shadow-sm"
                    >
                      <option value="">Choose a department</option>
                      {(departmentsQuery.data ?? []).map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    id="appointmentDuration"
                    label="Appointment length (minutes)"
                    required
                    errors={errors["appointmentDurationMinutes"]}
                  >
                    <Input
                      id="appointmentDuration"
                      type="number"
                      min={5}
                      max={240}
                      step={1}
                      value={form.appointmentDurationMinutes}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          appointmentDurationMinutes: event.target.value,
                        }))
                      }
                    />
                  </Field>
                </div>
              )}
            </section>
            <section className="space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Personal details
              </h3>
              <PersonFieldsEditor
                value={form.person}
                onChange={(person) => setForm((current) => ({ ...current, person }))}
                errors={personErrors}
                fixedLocations
              />
            </section>
            {/* -bottom-6/-mb-6 cancel the dialog's p-6, so no text shows under the buttons. */}
            <div className="sticky -bottom-6 -mb-6 flex flex-col-reverse gap-3 border-t border-border bg-white py-4 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={save.isPending}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <SubmitButton type="submit" loading={save.isPending} disabled={detailLoading}>
                {editing ? "Save changes" : "Create account"}
              </SubmitButton>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(passwordStaff)}
        onOpenChange={(next) => {
          if (!next) setPasswordStaff(null);
        }}
        title={`Reset password${passwordStaff ? ` for ${passwordStaff.fullName}` : ""}`}
      >
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            setPasswordErrors({});
            resetPassword.mutate();
          }}
          noValidate
        >
          <Field
            id="resetStaffPassword"
            label="New password"
            required
            errors={passwordErrors["newPassword"]}
            hint="At least 8 characters, including uppercase, lowercase and a number."
          >
            <PasswordInput
              id="resetStaffPassword"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </Field>
          <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setPasswordStaff(null)}>
              Cancel
            </Button>
            <SubmitButton type="submit" loading={resetPassword.isPending}>
              Reset password
            </SubmitButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingStatus)}
        onOpenChange={(next) => {
          if (!next) setPendingStatus(null);
        }}
        title={pendingStatus?.isActive ? "Deactivate staff account?" : "Reactivate staff account?"}
        description={
          pendingStatus?.isActive
            ? `${pendingStatus.fullName} will no longer be able to log in. Their records will remain in the system.`
            : `${pendingStatus?.fullName} will be able to log in again.`
        }
        confirmLabel={pendingStatus?.isActive ? "Deactivate account" : "Reactivate account"}
        onConfirm={async () => {
          if (!pendingStatus) return;
          try {
            await statusMutation.mutateAsync(pendingStatus);
          } catch {
            // The mutation handler displays the API error and any affected appointments.
          }
        }}
      />
    </>
  );
}
