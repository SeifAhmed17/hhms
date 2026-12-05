import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, CheckCircle2, PackageCheck, RefreshCw } from "@/components/ui/icons";
import { api } from "@/lib/api";
import type { Medicine, Prescription } from "@/api/types";
import { PrescriptionBadge } from "@/components/app/badges";
import { EmptyState, PageHeader, Panel, SkeletonRows, SubmitButton } from "@/components/app/common";
import { Button, buttonVariants } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/format";
import { getApiProblem, handleApiError, isStatus } from "@/lib/api-errors";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export default function PharmacyDispensePage() {
  const { id = "" } = useParams();
  const [prescription, setPrescription] = useState<Prescription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isDispensing, setIsDispensing] = useState(false);
  const [dispenseErrors, setDispenseErrors] = useState<Record<string, string[]>>({});
  const [lowStockMedicines, setLowStockMedicines] = useState<Medicine[]>([]);

  useEffect(() => {
    if (!id) {
      setPrescription(null);
      setIsLoading(false);
      setLoadError(new Error("Prescription ID is missing."));
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setLoadError(null);
    api
      .get<Prescription>(`/prescriptions/${id}`, { signal: controller.signal })
      .then(({ data }) => setPrescription(data))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setPrescription(null);
          setLoadError(error);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [id, reloadKey]);

  async function dispensePrescription() {
    if (!prescription) return;
    setIsDispensing(true);
    try {
      const { data: result } = await api.post<Prescription & { lowStockMedicines: Medicine[] }>(
        `/prescriptions/${id}/dispense`,
        { rowVersion: prescription.rowVersion },
      );
      setPrescription(result);
      setDispenseErrors({});
      setLowStockMedicines(result.lowStockMedicines ?? []);
      toast.success("Prescription dispensed. Medicine quantities were updated.");
    } catch (error) {
      const problem = getApiProblem(error);
      if (isStatus(error, 422)) {
        setDispenseErrors(problem?.errors ?? {});
        toast.error(problem?.detail || "Dispensing was blocked. Review the item warnings below.");
        setReloadKey((key) => key + 1);
      } else if (isStatus(error, 409)) {
        setReloadKey((key) => key + 1);
        toast.error(
          "This prescription changed or was already dispensed. The latest version has been reloaded.",
        );
      } else handleApiError(error);
    } finally {
      setIsDispensing(false);
    }
  }

  function refreshAvailability() {
    setDispenseErrors({});
    setReloadKey((key) => key + 1);
  }

  if (isLoading)
    return (
      <>
        <PageHeader title="Dispense prescription" />
        <Panel>
          <SkeletonRows rows={5} />
        </Panel>
      </>
    );
  if (!prescription) {
    const problem = getApiProblem(loadError);
    return (
      <>
        <PageHeader title="Dispense prescription" />
        <Panel className="p-6 text-sm text-destructive">
          {problem?.detail ??
            (loadError instanceof Error ? loadError.message : "Could not load this prescription.")}
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Retry
          </Button>
        </Panel>
      </>
    );
  }

  const rx = prescription;
  const blockedItems = rx.items.filter(
    (item) =>
      item.isExpired === true ||
      item.stockQuantity === undefined ||
      item.stockQuantity < item.quantity,
  );
  const canDispense = rx.status === "Pending" && blockedItems.length === 0;

  return (
    <>
      <PageHeader
        title="Dispense prescription"
        description="Verify available quantities and expiry dates before dispensing."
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
          {rx.status === "Dispensed" && (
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

      {rx.status === "Pending" && blockedItems.length > 0 && (
        <Panel className="mb-5 border-warning-border bg-warning-tint/60 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
            <div>
              <p className="font-semibold text-warning">Dispensing is blocked</p>
              <p className="mt-1 text-sm text-slate-700">
                Resolve expired or insufficient-stock items before dispensing. No stock will change
                unless the whole prescription can be filled.
              </p>
            </div>
          </div>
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
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDispenseErrors({});
              refreshAvailability();
            }}
          >
            <RefreshCw aria-hidden /> Refresh availability
          </Button>
        </div>
        {!rx.items.length ? (
          <EmptyState title="No medicines listed" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Medicine</th>
                  <th className="px-5 py-3">Dosage</th>
                  <th className="px-5 py-3 text-right">Requested</th>
                  <th className="px-5 py-3 text-right">Available</th>
                  <th className="px-5 py-3">Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rx.items.map((item) => {
                  const itemErrors = dispenseErrors[item.medicineName] ?? [];
                  const insufficient =
                    item.stockQuantity === undefined || item.stockQuantity < item.quantity;
                  const unavailable = item.isExpired === true || insufficient;
                  return (
                    <tr key={item.id} className={unavailable ? "bg-destructive-tint/40" : ""}>
                      <td className="px-5 py-4 font-semibold">{item.medicineName}</td>
                      <td className="px-5 py-4">{item.dosage}</td>
                      <td className="tnum px-5 py-4 text-right">{item.quantity}</td>
                      <td className="tnum px-5 py-4 text-right">
                        {item.stockQuantity ?? "Unavailable"}
                      </td>
                      <td className="px-5 py-4">
                        {item.isExpired ? (
                          <span className="font-semibold text-destructive">Expired</span>
                        ) : insufficient ? (
                          <span className="font-semibold text-destructive">Insufficient stock</span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-success">
                            <CheckCircle2 className="size-4" aria-hidden /> Available
                          </span>
                        )}
                        {itemErrors.map((message) => (
                          <p key={message} className="mt-1 max-w-xs text-xs text-destructive">
                            {message}
                          </p>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {rx.status === "Pending" && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-slate-50/70 px-5 py-4">
            <p className="text-sm text-muted-foreground">
              Dispensing updates the prescription and stock together.
            </p>
            <SubmitButton
              type="button"
              loading={isDispensing}
              disabled={!canDispense || !rx.items.length}
              onClick={() => void dispensePrescription()}
            >
              <PackageCheck aria-hidden /> Dispense prescription
            </SubmitButton>
          </div>
        )}
        {rx.status === "Dispensed" && (
          <div className="flex items-center gap-2 border-t border-success-border bg-success-tint/50 px-5 py-4 text-sm font-medium text-success">
            <CheckCircle2 className="size-4" aria-hidden /> This prescription has been dispensed.
          </div>
        )}
      </Panel>
    </>
  );
}
