import { useEffect, useState } from "react";
import { Pencil, Plus, Search } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { medicines, type Medicine } from "@/api";
import {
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
import { useDebounced } from "@/hooks/use-debounced";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { fmtEGP, fmtPlainDate } from "@/lib/format";
import { toast } from "sonner";

type MedicineForm = {
  name: string;
  price: string;
  expiryDate: string;
  quantity: string;
  lowStockThreshold: string;
};

function emptyForm(): MedicineForm {
  return { name: "", price: "", expiryDate: "", quantity: "0", lowStockThreshold: "0" };
}

export default function PharmacyStockPage() {
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Medicine | null>(null);
  const [form, setForm] = useState<MedicineForm>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const debouncedSearch = useDebounced(search, 250);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["medicines", "stock", debouncedSearch, lowStockOnly, page],
    queryFn: () =>
      medicines.list({
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(lowStockOnly ? { lowStockOnly: true } : {}),
        page,
        pageSize: 10,
      }),
  });

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      editing
        ? {
            name: editing.name,
            price: String(editing.price),
            expiryDate: editing.expiryDate,
            quantity: String(editing.quantity),
            lowStockThreshold: String(editing.lowStockThreshold),
          }
        : emptyForm(),
    );
  }, [open, editing]);

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name.trim(),
        price: Number(form.price),
        expiryDate: form.expiryDate,
        quantity: Number(form.quantity),
        lowStockThreshold: Number(form.lowStockThreshold),
      };
      if (!body.name) throw new Error("Enter a medicine name.");
      if (!Number.isFinite(body.price) || body.price < 0) throw new Error("Enter a valid price.");
      if (!body.expiryDate) throw new Error("Choose an expiry date.");
      if (!Number.isInteger(body.quantity) || body.quantity < 0)
        throw new Error("Quantity must be a whole number of zero or more.");
      if (!Number.isInteger(body.lowStockThreshold) || body.lowStockThreshold < 0)
        throw new Error("Low-stock threshold must be a whole number of zero or more.");
      return editing
        ? medicines.update(editing.id, { ...body, rowVersion: editing.rowVersion })
        : medicines.create(body);
    },
    onSuccess: async () => {
      toast.success(editing ? "Medicine updated." : "Medicine added to stock.");
      setOpen(false);
      setEditing(null);
      await qc.invalidateQueries({ queryKey: ["medicines"] });
    },
    onError: (error) => {
      if (error instanceof Error && !("status" in error)) {
        toast.error(error.message);
      } else if (isStatus(error, 409)) {
        void qc.invalidateQueries({ queryKey: ["medicines"] });
        toast.error(
          "This medicine was changed elsewhere or its name is already in use. The stock list has been refreshed.",
        );
      } else setErrors(handleApiError(error));
    },
  });

  function openNew() {
    setEditing(null);
    setOpen(true);
  }

  function openEdit(medicine: Medicine) {
    setEditing(medicine);
    setOpen(true);
  }

  return (
    <>
      <PageHeader
        title="Medicine stock"
        description="Search medicines, review expiry and low-stock levels, and edit stock quantities."
        actions={
          <Button onClick={openNew}>
            <Plus aria-hidden /> Add medicine
          </Button>
        }
      />

      <Panel className="mb-4 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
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
              placeholder="Search medicines"
              aria-label="Search medicines"
              className="pl-10"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(event) => {
                setLowStockOnly(event.target.checked);
                setPage(1);
              }}
              className="size-4 rounded border-border-strong accent-primary"
            />
            Low stock only
          </label>
        </div>
      </Panel>

      {q.isLoading ? (
        <Panel>
          <SkeletonRows rows={5} />
        </Panel>
      ) : q.isError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load medicine stock.
          <Button variant="outline" size="sm" className="ml-3" onClick={() => q.refetch()}>
            Retry
          </Button>
        </Panel>
      ) : !q.data?.items.length ? (
        <Panel>
          <EmptyState
            title={
              debouncedSearch || lowStockOnly ? "No matching medicines" : "No medicines in stock"
            }
            description={
              lowStockOnly ? "No medicines currently match the low-stock filter." : undefined
            }
            action={
              !debouncedSearch && !lowStockOnly ? (
                <Button onClick={openNew}>
                  <Plus aria-hidden /> Add medicine
                </Button>
              ) : undefined
            }
          />
        </Panel>
      ) : (
        <>
          <Panel className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3">Medicine</th>
                    <th className="px-5 py-3 text-right">Price</th>
                    <th className="px-5 py-3">Expiry date</th>
                    <th className="px-5 py-3 text-right">Quantity</th>
                    <th className="px-5 py-3 text-right">Low-stock threshold</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {q.data.items.map((medicine) => (
                    <tr
                      key={medicine.id}
                      className={
                        medicine.isExpired
                          ? "bg-destructive-tint/25"
                          : medicine.isLowStock
                            ? "bg-warning-tint/30"
                            : ""
                      }
                    >
                      <td className="px-5 py-4 font-semibold">{medicine.name}</td>
                      <td className="tnum px-5 py-4 text-right">{fmtEGP(medicine.price)}</td>
                      <td className="tnum px-5 py-4">{fmtPlainDate(medicine.expiryDate)}</td>
                      <td className="tnum px-5 py-4 text-right font-semibold">
                        {medicine.quantity}
                      </td>
                      <td className="tnum px-5 py-4 text-right">{medicine.lowStockThreshold}</td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {medicine.isExpired && (
                            <span className="rounded-full border border-destructive-border bg-destructive-tint px-2.5 py-1 text-xs font-semibold text-destructive">
                              Expired
                            </span>
                          )}
                          {medicine.isLowStock && (
                            <span className="rounded-full border border-warning-border bg-warning-tint px-2.5 py-1 text-xs font-semibold text-warning">
                              Low stock
                            </span>
                          )}
                          {!medicine.isExpired && !medicine.isLowStock && (
                            <span className="text-xs text-muted-foreground">In stock</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button variant="outline" size="sm" onClick={() => openEdit(medicine)}>
                          <Pencil aria-hidden /> Edit
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager
              page={q.data.page}
              pageSize={q.data.pageSize}
              totalCount={q.data.totalCount}
              onPage={setPage}
            />
          </Panel>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            Use Edit to correct current quantities and low-stock thresholds.
          </p>
        </>
      )}

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={editing ? `Edit ${editing.name}` : "Add medicine"}
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setErrors({});
            save.mutate();
          }}
        >
          <div>
            <Label htmlFor="medicineName">
              Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="medicineName"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              className="mt-1"
              required
            />
            <FieldError messages={errors["name"]} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="medicinePrice">
                Price (EGP) <span className="text-destructive">*</span>
              </Label>
              <Input
                id="medicinePrice"
                type="number"
                min={0}
                step="0.01"
                value={form.price}
                onChange={(event) =>
                  setForm((current) => ({ ...current, price: event.target.value }))
                }
                className="mt-1"
                required
              />
              <FieldError messages={errors["price"]} />
            </div>
            <div>
              <Label htmlFor="medicineExpiry">
                Expiry date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="medicineExpiry"
                type="date"
                value={form.expiryDate}
                onChange={(event) =>
                  setForm((current) => ({ ...current, expiryDate: event.target.value }))
                }
                className="mt-1"
                required
              />
              <FieldError messages={errors["expiryDate"]} />
            </div>
            <div>
              <Label htmlFor="medicineQuantity">
                Quantity <span className="text-destructive">*</span>
              </Label>
              <Input
                id="medicineQuantity"
                type="number"
                min={0}
                step={1}
                value={form.quantity}
                onChange={(event) =>
                  setForm((current) => ({ ...current, quantity: event.target.value }))
                }
                className="mt-1"
                required
              />
              <FieldError messages={errors["quantity"]} />
            </div>
            <div>
              <Label htmlFor="medicineThreshold">
                Low-stock threshold <span className="text-destructive">*</span>
              </Label>
              <Input
                id="medicineThreshold"
                type="number"
                min={0}
                step={1}
                value={form.lowStockThreshold}
                onChange={(event) =>
                  setForm((current) => ({ ...current, lowStockThreshold: event.target.value }))
                }
                className="mt-1"
                required
              />
              <FieldError messages={errors["lowStockThreshold"]} />
            </div>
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
              {editing ? "Save changes" : "Add medicine"}
            </SubmitButton>
          </div>
        </form>
      </Modal>
    </>
  );
}
