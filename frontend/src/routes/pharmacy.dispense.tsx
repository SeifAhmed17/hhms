import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Info, PackageCheck, RefreshCw } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, medicines, prescriptions, type Medicine, type PrescriptionItem } from "@/api";
import { PrescriptionBadge } from "@/components/app/badges";
import { EmptyState, PageHeader, Panel, SkeletonRows, SubmitButton } from "@/components/app/common";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDateTime, givenLabel } from "@/lib/format";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Line = { medicineId: string; quantity: number };

export default function PharmacyDispensePage() {
  const { id = "" } = useParams();
  const qc = useQueryClient();
  const [dispenseErrors, setDispenseErrors] = useState<Record<string, string[]>>({});
  const [lowStockMedicines, setLowStockMedicines] = useState<Medicine[]>([]);
  // What the pharmacist chose per item; items not touched use the default from lineFor.
  const [chosen, setChosen] = useState<Record<string, Line>>({});
  const queryKey = ["prescription", id];
  const q = useQuery({ queryKey, queryFn: () => prescriptions.get(id), enabled: !!id });
  const stock = useQuery({
    queryKey: ["medicines", "all"],
    queryFn: () => medicines.list({ page: 1, pageSize: 100 }),
  });
  const allMedicines = stock.data?.items ?? [];

  // Default: the prescribed medicine, as much as the stock allows.
  const lineFor = (item: PrescriptionItem): Line =>
    chosen[item.id] ?? {
      medicineId: item.medicineId,
      quantity: Math.min(item.quantity, item.stockQuantity ?? 0),
    };
  const stockOf = (item: PrescriptionItem, medicineId: string) =>
    medicineId === item.medicineId
      ? (item.stockQuantity ?? 0)
      : (allMedicines.find((m) => m.id === medicineId)?.quantity ?? 0);
  const maxFor = (item: PrescriptionItem, line: Line) =>
    line.medicineId === item.medicineId
      ? Math.min(item.quantity, stockOf(item, line.medicineId))
      : stockOf(item, line.medicineId);

  const dispense = useMutation({
    mutationFn: () => {
      if (!q.data) throw new Error("Prescription is not loaded.");
      return prescriptions.dispense(id, {
        rowVersion: q.data.rowVersion,
        items: q.data.items.map((item) => ({ itemId: item.id, ...lineFor(item) })),
      });
    },
    onSuccess: async (result) => {
      setDispenseErrors({});
      setChosen({});
      setLowStockMedicines(result.lowStockMedicines ?? []);
      qc.setQueryData(queryKey, result);
      toast.success("Prescription dispensed. Medicine quantities were updated.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["prescriptions", "queue"] }),
        qc.invalidateQueries({ queryKey: ["medicines"] }),
      ]);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 422) {
        setDispenseErrors(error.problem.errors ?? {});
        toast.error(error.problem.detail || "Dispensing was blocked. Review the warnings below.");
        void q.refetch();
        void stock.refetch();
      } else if (isStatus(error, 409)) {
        void q.refetch();
        toast.error(
          "This prescription changed or was already dispensed. The latest version has been reloaded.",
        );
      } else setDispenseErrors(handleApiError(error));
    },
  });

  if (q.isLoading)
    return (
      <>
        <PageHeader title="Dispense prescription" />
        <Panel>
          <SkeletonRows rows={5} />
        </Panel>
      </>
    );
  if (!q.data) {
    return (
      <>
        <PageHeader title="Dispense prescription" />
        <Panel className="p-6 text-sm text-destructive">
          Could not load this prescription.
          <Button variant="outline" size="sm" className="ml-3" onClick={() => q.refetch()}>
            Retry
          </Button>
        </Panel>
      </>
    );
  }

  const rx = q.data;
  const pending = rx.status === "Pending";
  const lines = rx.items.map((item) => ({ item, line: lineFor(item) }));
  const invalid = lines.some(
    ({ item, line }) =>
      !Number.isInteger(line.quantity) || line.quantity < 0 || line.quantity > maxFor(item, line),
  );
  const notInFull = lines.some(
    ({ item, line }) => line.medicineId !== item.medicineId || line.quantity < item.quantity,
  );
  const errorMessages = Object.entries(dispenseErrors).flatMap(([key, messages]) =>
    messages.map((message) => (key === "items" ? message : `${key}: ${message}`)),
  );

  const resultOf = (item: PrescriptionItem, line: Line) => {
    if (!Number.isInteger(line.quantity) || line.quantity < 0 || line.quantity > maxFor(item, line))
      return { text: "Check quantity", tone: "text-destructive" };
    if (line.quantity === 0) return { text: "Not given", tone: "text-warning" };
    if (line.medicineId !== item.medicineId) return { text: "Substitute", tone: "text-primary" };
    if (line.quantity < item.quantity)
      return { text: `Partly (${line.quantity} of ${item.quantity})`, tone: "text-warning" };
    return { text: "In full", tone: "text-success" };
  };

  return (
    <>
      <PageHeader
        title="Dispense prescription"
        description="Give what is in stock or a substitute. Anything not given here, the patient buys elsewhere."
        actions={
          <Link to="/pharmacy/queue" className={cn(buttonVariants({ variant: "outline" }))}>
            <ArrowLeft aria-hidden /> Back to queue
          </Link>
        }
      />

      <Panel className="mb-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Patient
            </p>
            <h2 className="mt-1 text-xl font-semibold">{rx.patient.fullName}</h2>
            <dl className="mt-4 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">Doctor</dt>
                <dd className="mt-0.5">{rx.doctor.fullName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Written</dt>
                <dd className="tnum mt-0.5">{fmtDateTime(rx.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Prescription status</dt>
                <dd className="mt-1">
                  <PrescriptionBadge status={rx.status} />
                </dd>
              </div>
            </dl>
          </div>
          {!pending && (
            <span className="flex size-12 items-center justify-center rounded-2xl bg-success-tint text-success">
              <PackageCheck className="size-6" aria-hidden />
            </span>
          )}
        </div>
        {rx.additionalNotes && (
          <div className="mt-5 border-t border-border pt-4 text-sm">
            <p className="text-xs text-muted-foreground">Additional notes</p>
            <p className="mt-1 whitespace-pre-wrap">{rx.additionalNotes}</p>
          </div>
        )}
      </Panel>

      {pending && notInFull && (
        <Panel className="mb-5 border-warning-border bg-warning-tint/60 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
            <div>
              <p className="font-semibold text-warning">Not everything is given in full</p>
              <p className="mt-1 text-sm text-slate-700">
                The prescription is still closed when you dispense. It records what was given here,
                partly or as a substitute. The patient gets the rest from another pharmacy, and it
                is not followed up.
              </p>
            </div>
          </div>
        </Panel>
      )}

      {errorMessages.length > 0 && (
        <Panel className="mb-5 border-destructive-border bg-destructive-tint/40 p-4 text-sm text-destructive">
          {errorMessages.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </Panel>
      )}

      {lowStockMedicines.length > 0 && (
        <Panel className="mb-5 border-warning-border bg-warning-tint/60 p-4">
          <p className="font-semibold text-warning">Low stock after dispensing</p>
          <p className="mt-1 text-sm text-slate-700">
            {lowStockMedicines
              .map((medicine) => `${medicine.name} (${medicine.quantity} left)`)
              .join(", ")}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Reload the stock list before editing any of these medicines.
          </p>
        </Panel>
      )}

      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
          <div>
            <h2 className="font-semibold">Prescribed medicines</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {rx.items.length} {rx.items.length === 1 ? "item" : "items"}
            </p>
          </div>
          {pending && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDispenseErrors({});
                setChosen({});
                void q.refetch();
                void stock.refetch();
              }}
            >
              <RefreshCw aria-hidden /> Refresh availability
            </Button>
          )}
        </div>
        {!rx.items.length ? (
          <EmptyState title="No medicines listed" />
        ) : (
          <div className="overflow-x-auto">
            <table
              className={cn(
                "w-full text-left text-sm",
                pending ? "min-w-[760px]" : "min-w-[640px]",
              )}
            >
              <thead className="bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Medicine</th>
                  <th className="px-5 py-3">Dosage</th>
                  <th className="px-5 py-3 text-right">Prescribed</th>
                  {pending ? (
                    <>
                      <th className="px-5 py-3 text-right">In stock</th>
                      <th className="px-5 py-3">Give</th>
                      <th className="px-5 py-3">Result</th>
                    </>
                  ) : (
                    <th className="px-5 py-3">From our pharmacy</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lines.map(({ item, line }) => {
                  if (!pending)
                    return (
                      <tr key={item.id}>
                        <td className="px-5 py-4 font-semibold">{item.medicineName}</td>
                        <td className="px-5 py-4">{item.dosage}</td>
                        <td className="tnum px-5 py-4 text-right">{item.quantity}</td>
                        <td className="px-5 py-4">{givenLabel(item)}</td>
                      </tr>
                    );
                  const max = maxFor(item, line);
                  const result = resultOf(item, line);
                  const setLine = (next: Partial<Line>) =>
                    setChosen((current) => ({ ...current, [item.id]: { ...line, ...next } }));
                  return (
                    <tr key={item.id}>
                      <td className="px-5 py-4 font-semibold">{item.medicineName}</td>
                      <td className="px-5 py-4">{item.dosage}</td>
                      <td className="tnum px-5 py-4 text-right">{item.quantity}</td>
                      <td className="tnum px-5 py-4 text-right">{item.stockQuantity ?? "—"}</td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Medicine to give for ${item.medicineName}`}
                            value={line.medicineId}
                            onChange={(event) => {
                              const medicineId = event.target.value;
                              const quantity =
                                medicineId === item.medicineId
                                  ? Math.min(item.quantity, item.stockQuantity ?? 0)
                                  : Math.min(
                                      item.quantity,
                                      allMedicines.find((m) => m.id === medicineId)?.quantity ?? 0,
                                    );
                              setLine({ medicineId, quantity });
                            }}
                            className="h-10 w-48 rounded-xl border border-input bg-white px-3 text-sm shadow-sm"
                          >
                            <option value={item.medicineId}>
                              {item.medicineName} (prescribed)
                            </option>
                            {allMedicines
                              .filter((m) => m.id !== item.medicineId)
                              .map((m) => (
                                <option key={m.id} value={m.id} disabled={m.quantity === 0}>
                                  {m.name} ({m.quantity} in stock)
                                </option>
                              ))}
                          </select>
                          <Input
                            type="number"
                            min={0}
                            max={max}
                            aria-label={`Quantity to give for ${item.medicineName}`}
                            className="tnum w-20"
                            value={line.quantity}
                            onChange={(event) => setLine({ quantity: Number(event.target.value) })}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setLine({ medicineId: item.medicineId, quantity: 0 })}
                          >
                            Not available
                          </Button>
                        </div>
                        {line.quantity > max && (
                          <p className="mt-1 text-xs text-destructive">
                            At most {max} can be given.
                          </p>
                        )}
                      </td>
                      <td className={cn("px-5 py-4 font-medium", result.tone)}>
                        {result.text === "In full" && (
                          <CheckCircle2 className="mr-1.5 inline size-4" aria-hidden />
                        )}
                        {result.text}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {pending && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-slate-50/70 px-5 py-4">
            <p className="text-sm text-muted-foreground">
              Dispensing closes the prescription and updates the stock together.
            </p>
            <SubmitButton
              type="button"
              loading={dispense.isPending}
              disabled={invalid || !rx.items.length}
              onClick={() => dispense.mutate()}
            >
              <PackageCheck aria-hidden /> Dispense prescription
            </SubmitButton>
          </div>
        )}
        {!pending && (
          <div className="flex items-center gap-2 border-t border-success-border bg-success-tint/50 px-5 py-4 text-sm font-medium text-success">
            <CheckCircle2 className="size-4" aria-hidden /> This prescription has been dispensed.
            Anything not given here, the patient buys elsewhere.
          </div>
        )}
      </Panel>
    </>
  );
}
