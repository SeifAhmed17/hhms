import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "@/components/ui/icons";
import { api } from "@/lib/api";
import type { Department } from "@/api/types";
import {
  ConfirmDialog,
  EmptyState,
  FieldError,
  PageHeader,
  Panel,
  SkeletonRows,
  SubmitButton,
} from "@/components/app/common";
import { Modal } from "@/components/app/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getApiProblem, handleApiError, isStatus } from "@/lib/api-errors";
import { fmtEGP } from "@/lib/format";
import { toast } from "@/components/ui/toast";

type DepartmentForm = { name: string; consultationFee: string };
const emptyForm = (): DepartmentForm => ({ name: "", consultationFee: "" });

export default function AdminDepartmentsPage() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Department | null>(null);
  const [form, setForm] = useState<DepartmentForm>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [departmentList, setDepartmentList] = useState<Department[]>();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setLoadError(false);
    api
      .get<Department[]>("/departments", { signal: controller.signal })
      .then(({ data }) => setDepartmentList(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setDepartmentList(undefined);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      editing
        ? { name: editing.name, consultationFee: String(editing.consultationFee) }
        : emptyForm(),
    );
  }, [open, editing]);

  async function saveDepartment() {
    const fee = Number(form.consultationFee);
    const found: Record<string, string[]> = {};
    if (!form.name.trim()) found["name"] = ["Enter a department name."];
    if (!form.consultationFee.trim() || !Number.isFinite(fee) || fee < 0)
      found["consultationFee"] = ["Enter a consultation fee of zero or more."];
    if (Object.keys(found).length) {
      setErrors(found);
      return;
    }

    setIsSaving(true);
    try {
      const body = { name: form.name.trim(), consultationFee: fee };
      if (editing) await api.put(`/departments/${editing.id}`, body);
      else await api.post("/departments", body);
      toast.success(editing ? "Department updated." : "Department added.");
      setOpen(false);
      setEditing(null);
      setReloadKey((key) => key + 1);
    } catch (error) {
      if (isStatus(error, 409)) {
        toast.error(getApiProblem(error)?.detail || "A department with this name already exists.");
      } else setErrors(handleApiError(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteDepartment() {
    if (!pendingDelete) return;
    try {
      await api.delete(`/departments/${pendingDelete.id}`);
      toast.success("Department deleted.");
      setPendingDelete(null);
      setReloadKey((key) => key + 1);
    } catch (error) {
      if (isStatus(error, 409)) {
        toast.error(
          getApiProblem(error)?.detail || "This department still has doctors assigned to it.",
        );
      } else handleApiError(error);
      setPendingDelete(null);
    }
  }

  function openCreate() {
    setEditing(null);
    setOpen(true);
  }

  function openEdit(department: Department) {
    setEditing(department);
    setOpen(true);
  }

  return (
    <>
      <PageHeader
        title="Departments"
        description="Set the consultation fee for each hospital department. A department with doctors assigned cannot be deleted."
        actions={
          <Button onClick={openCreate}>
            <Plus aria-hidden /> Add department
          </Button>
        }
      />

      {isLoading ? (
        <Panel>
          <SkeletonRows rows={4} />
        </Panel>
      ) : loadError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load departments.
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Retry
          </Button>
        </Panel>
      ) : !departmentList?.length ? (
        <Panel>
          <EmptyState
            title="No departments yet"
            description="Add a department before creating doctor accounts."
            action={
              <Button onClick={openCreate}>
                <Plus aria-hidden /> Add department
              </Button>
            }
          />
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-5 py-3 text-right">Consultation fee</th>
                  <th className="px-5 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {departmentList.map((department) => (
                  <tr key={department.id}>
                    <td className="px-5 py-4 font-semibold">{department.name}</td>
                    <td className="tnum px-5 py-4 text-right">
                      {fmtEGP(department.consultationFee)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(department)}>
                          <Pencil aria-hidden /> Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setPendingDelete(department)}
                          aria-label={`Delete ${department.name}`}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Modal
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setEditing(null);
        }}
        title={editing ? `Edit ${editing.name}` : "Add department"}
      >
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            setErrors({});
            void saveDepartment();
          }}
          noValidate
        >
          <div>
            <Label htmlFor="departmentName">
              Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="departmentName"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              className="mt-1"
            />
            <FieldError messages={errors["name"]} />
          </div>
          <div>
            <Label htmlFor="consultationFee">
              Consultation fee (EGP) <span className="text-destructive">*</span>
            </Label>
            <Input
              id="consultationFee"
              type="number"
              min={0}
              step="0.01"
              value={form.consultationFee}
              onChange={(event) =>
                setForm((current) => ({ ...current, consultationFee: event.target.value }))
              }
              className="mt-1"
            />
            <FieldError messages={errors["consultationFee"]} />
          </div>
          <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <SubmitButton type="submit" loading={isSaving}>
              {editing ? "Save changes" : "Add department"}
            </SubmitButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(next) => {
          if (!next) setPendingDelete(null);
        }}
        title={`Delete ${pendingDelete?.name ?? "department"}?`}
        description="Departments with doctors assigned cannot be deleted."
        confirmLabel="Delete department"
        onConfirm={deleteDepartment}
      />
    </>
  );
}
