import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { departments, type Department } from "@/api";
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
import { Modal } from "@/components/app/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { fmtEGP } from "@/lib/format";
import { toast } from "sonner";

type DepartmentForm = { name: string; consultationFee: string };
const emptyForm = (): DepartmentForm => ({ name: "", consultationFee: "" });

export default function AdminDepartmentsPage() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Department | null>(null);
  const [form, setForm] = useState<DepartmentForm>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["departments"], queryFn: departments.list });
  // The list loads whole, so it is paged here; a page past the end (after a delete) shows the last one.
  const [page, setPage] = useState(1);
  const all = q.data ?? [];
  const current = Math.min(page, Math.max(1, Math.ceil(all.length / 10)));
  const shown = all.slice((current - 1) * 10, current * 10);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      editing
        ? { name: editing.name, consultationFee: String(editing.consultationFee) }
        : emptyForm(),
    );
  }, [open, editing]);

  const save = useMutation({
    mutationFn: () => {
      const fee = Number(form.consultationFee);
      const found: Record<string, string[]> = {};
      if (!form.name.trim()) found["name"] = ["Enter a department name."];
      if (!form.consultationFee.trim() || !Number.isFinite(fee) || fee < 0)
        found["consultationFee"] = ["Enter a consultation fee of zero or more."];
      if (Object.keys(found).length) {
        setErrors(found);
        throw new Error("validation");
      }
      const body = { name: form.name.trim(), consultationFee: fee };
      return editing ? departments.update(editing.id, body) : departments.create(body);
    },
    onSuccess: async () => {
      toast.success(editing ? "Department updated." : "Department added.");
      setOpen(false);
      setEditing(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["departments"] }),
        qc.invalidateQueries({ queryKey: ["admin", "staff"] }),
      ]);
    },
    onError: (error) => {
      if (error instanceof Error && !("status" in error)) {
        if (error.message !== "validation") toast.error(error.message);
      } else if (isStatus(error, 409)) {
        toast.error(error.problem.detail || "A department with this name already exists.");
      } else setErrors(handleApiError(error));
    },
  });

  const remove = useMutation({
    mutationFn: (department: Department) => departments.remove(department.id),
    onSuccess: async () => {
      toast.success("Department deleted.");
      setPendingDelete(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["departments"] }),
        qc.invalidateQueries({ queryKey: ["admin", "staff"] }),
      ]);
    },
    onError: (error) => {
      if (isStatus(error, 409)) {
        toast.error(error.problem.detail || "This department still has doctors assigned to it.");
      } else handleApiError(error);
      setPendingDelete(null);
    },
  });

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

      {q.isLoading ? (
        <Panel>
          <SkeletonRows rows={4} />
        </Panel>
      ) : q.isError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load departments.
          <Button variant="outline" size="sm" className="ml-3" onClick={() => q.refetch()}>
            Retry
          </Button>
        </Panel>
      ) : !q.data?.length ? (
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
                {shown.map((department) => (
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
          <Pager page={current} pageSize={10} totalCount={all.length} onPage={setPage} />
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
            save.mutate();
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
              disabled={save.isPending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <SubmitButton type="submit" loading={save.isPending}>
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
        onConfirm={async () => {
          if (!pendingDelete) return;
          try {
            await remove.mutateAsync(pendingDelete);
          } catch {
            // The mutation handler reports when the department cannot be deleted.
          }
        }}
      />
    </>
  );
}
