import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound, Pencil, Plus, Search, UserRoundCheck, UserRoundX } from "@/components/ui/icons";
import { api } from "@/lib/api";
import type { Department, Paged, StaffDetail, StaffRow } from "@/api/types";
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
import { validatePhoneNumbers } from "@/lib/validation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDebounced } from "@/hooks/use-debounced";
import { getApiProblem, handleApiError, isStatus } from "@/lib/api-errors";
import { fmtEGP, fmtPlainDate } from "@/lib/format";
import { toast } from "@/components/ui/toast";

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
  if (person.idType === "passport" && !person.passportNumber?.trim())
    errors["passportNumber"] = ["Passport number is required."];
  if (!person.dateOfBirth) errors["dateOfBirth"] = ["Date of birth is required."];
  else if (person.dateOfBirth > new Date().toISOString().slice(0, 10))
    errors["dateOfBirth"] = ["Date of birth cannot be in the future."];
  if (!person.country) errors["country"] = ["Choose a country."];
  const phoneError = validatePhoneNumbers(person.country, person.phoneNumbers);
  if (phoneError) errors["phoneNumbers"] = [phoneError];
  return errors;
}

function appointmentConflicts(error: unknown) {
  if (!isStatus(error, 409)) return [];
  const appointments = getApiProblem(error)?.["appointments"];
  return Array.isArray(appointments) ? appointments : [];
}

export default function AdminStaffPage() {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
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
  const [departmentList, setDepartmentList] = useState<Department[]>([]);
  const [departmentLoadError, setDepartmentLoadError] = useState(false);
  const [staffList, setStaffList] = useState<Paged<StaffRow>>();
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(false);
  const [listReload, setListReload] = useState(0);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(false);
  const [detailReload, setDetailReload] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setDepartmentLoadError(false);
    api
      .get<Department[]>("/departments", { signal: controller.signal })
      .then(({ data }) => setDepartmentList(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setDepartmentList([]);
          setDepartmentLoadError(true);
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setListLoading(true);
    setListError(false);
    api
      .get<Paged<StaffRow>>("/admin/staff", {
        params: {
          search: debouncedSearch || undefined,
          role: role || undefined,
          departmentId: departmentId || undefined,
          page,
          pageSize,
        },
        signal: controller.signal,
      })
      .then(({ data }) => setStaffList(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setStaffList(undefined);
          setListError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setListLoading(false);
      });
    return () => controller.abort();
  }, [debouncedSearch, role, departmentId, page, pageSize, listReload]);

  useEffect(() => {
    if (!open || !editing) {
      setDetailLoading(false);
      setDetailError(false);
      return;
    }

    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError(false);
    api
      .get<StaffDetail>(`/admin/staff/${editing.id}`, { signal: controller.signal })
      .then(({ data }) => {
        setForm(staffFormFromDetail(data));
        setErrors({});
      })
      .catch(() => {
        if (!controller.signal.aborted) setDetailError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [open, editing, detailReload]);

  async function saveStaff() {
    const validationErrors = validateForm(form, Boolean(editing));
    if (Object.keys(validationErrors).length) {
      setErrors(validationErrors);
      return;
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

    setIsSaving(true);
    try {
      if (editing) await api.put(`/admin/staff/${editing.id}`, body);
      else await api.post("/admin/staff", { ...body, role: form.role, password: form.password });
      toast.success(editing ? "Staff record updated." : "Staff account created.");
      setOpen(false);
      setEditing(null);
      setListReload((key) => key + 1);
    } catch (error) {
      if (isStatus(error, 409)) {
        const affected = appointmentConflicts(error);
        if (affected.length) {
          setConflicts(affected);
          setConflictMessage(
            "This doctor has upcoming appointments affected by the change. Review them before changing their hours or appointment length.",
          );
        } else {
          toast.error(
            getApiProblem(error)?.detail || "An account with these details already exists.",
          );
        }
      } else setErrors(handleApiError(error));
      if (isStatus(error, 409)) setListReload((key) => key + 1);
    } finally {
      setIsSaving(false);
    }
  }

  async function updateStatus() {
    if (!pendingStatus) return;
    const member = pendingStatus;
    try {
      await api.post(`/admin/staff/${member.id}/${member.isActive ? "deactivate" : "activate"}`);
      toast.success(
        member.isActive ? "Staff account deactivated." : "Staff account activated.",
      );
      setPendingStatus(null);
      setListReload((key) => key + 1);
    } catch (error) {
      const affected = appointmentConflicts(error);
      if (affected.length) {
        setConflicts(affected);
        setConflictMessage(
          "This doctor has upcoming appointments. Their account cannot be deactivated until those appointments are handled.",
        );
      } else handleApiError(error);
      setPendingStatus(null);
    }
  }

  async function resetStaffPassword() {
    const found: Record<string, string[]> = {};
    if (newPassword.length < 8) found["newPassword"] = ["Use at least 8 characters."];
    else if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/\d/.test(newPassword))
      found["newPassword"] = ["Include an uppercase letter, a lowercase letter and a number."];
    if (Object.keys(found).length) {
      setPasswordErrors(found);
      return;
    }
    if (!passwordStaff) return;

    setIsResettingPassword(true);
    try {
      await api.post(`/admin/staff/${passwordStaff.id}/reset-password`, {
        newPassword,
      });
      toast.success("Staff password reset.");
      setPasswordStaff(null);
      setNewPassword("");
    } catch (error) {
      setPasswordErrors(handleApiError(error));
    } finally {
      setIsResettingPassword(false);
    }
  }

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
        <div className="grid gap-3 md:grid-cols-[minmax(14rem,1fr)_12rem_14rem]">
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
              setPage(1);
            }}
            aria-label="Filter by role"
            className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm"
          >
            <option value="">All roles</option>
            {STAFF_ROLES.map((item) => (
              <option key={item} value={item}>
                {roleLabel[item]}
              </option>
            ))}
          </select>
          <select
            value={departmentId}
            onChange={(event) => {
              setDepartmentId(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by department"
            className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm"
          >
            <option value="">All departments</option>
            {departmentList.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
        </div>
      </Panel>

      {departmentLoadError && (
        <p className="mb-4 text-sm text-destructive">Could not load departments for the filter.</p>
      )}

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

      {listLoading ? (
        <Panel>
          <SkeletonRows rows={5} />
        </Panel>
      ) : listError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load staff accounts.
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => setListReload((key) => key + 1)}
          >
            Retry
          </Button>
        </Panel>
      ) : !staffList?.items.length ? (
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
                {staffList.items.map((member) => (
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
            page={staffList.page}
            pageSize={staffList.pageSize}
            totalCount={staffList.totalCount}
            onPage={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            entityLabel="Staff members"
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
              onClick={() => setDetailReload((key) => key + 1)}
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
              void saveStaff();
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
                  <Input
                    id="staffPassword"
                    type="password"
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
                      {departmentList.map((department) => (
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
            <div className="flex flex-col-reverse gap-3 border-t border-border bg-white py-4 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <SubmitButton type="submit" loading={isSaving} disabled={detailLoading}>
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
            void resetStaffPassword();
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
            <Input
              id="resetStaffPassword"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </Field>
          <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setPasswordStaff(null)}>
              Cancel
            </Button>
            <SubmitButton type="submit" loading={isResettingPassword}>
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
        onConfirm={updateStatus}
      />
    </>
  );
}
