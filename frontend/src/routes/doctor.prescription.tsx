import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, Clock3, PackageSearch, Plus, Search, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { appointments, medicines, prescriptions, type Medicine } from "@/api";
import { AppointmentBadge, PrescriptionBadge } from "@/components/app/badges";
import { EmptyState, PageHeader, Panel, SkeletonRows, SubmitButton } from "@/components/app/common";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fmtDateTime, fmtEGP, givenLabel } from "@/lib/format";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { useDebounced } from "@/hooks/use-debounced";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type PrescriptionDraftItem = { medicineId: string; dosage: string; quantity: number };

export default function DoctorPrescriptionPage() {
  const { appointmentId = "" } = useParams();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<PrescriptionDraftItem[]>([]);
  const debouncedSearch = useDebounced(search, 250);
  const appointmentQuery = useQuery({
    queryKey: ["appointment", appointmentId],
    queryFn: () => appointments.get(appointmentId),
    enabled: !!appointmentId,
  });
  const prescriptionId = appointmentQuery.data?.prescriptionId;
  const rxQuery = useQuery({
    queryKey: ["prescription", prescriptionId],
    queryFn: () => prescriptions.get(prescriptionId!),
    enabled: !!prescriptionId,
  });
  const medicineQuery = useQuery({
    queryKey: ["medicines", "doctor-search", debouncedSearch],
    queryFn: () => medicines.list({ search: debouncedSearch || undefined, page: 1, pageSize: 10 }),
    enabled: debouncedSearch.trim().length > 0,
  });
  const existing = rxQuery.data;
  // Medicines added in this session; the search clears on add, so keep their name and stock here.
  const [picked, setPicked] = useState<Record<string, Medicine>>({});

  useEffect(() => {
    if (!existing) return;
    setNotes(existing.additionalNotes ?? "");
    setItems(
      existing.items.map((item) => ({
        medicineId: item.medicineId,
        dosage: item.dosage,
        quantity: item.quantity,
      })),
    );
  }, [existing]);

  const save = useMutation({
    mutationFn: async () => {
      if (!items.length) throw new Error("Add at least one medicine.");
      if (
        items.some(
          (item) => !item.dosage.trim() || !Number.isInteger(item.quantity) || item.quantity <= 0,
        )
      ) {
        throw new Error("Enter a dosage and a quantity above zero for each medicine.");
      }
      const body = { additionalNotes: notes.trim() || undefined, items };
      if (existing)
        return prescriptions.update(existing.id, { ...body, rowVersion: existing.rowVersion });
      return appointments.createPrescription(appointmentId, body);
    },
    onSuccess: async (result) => {
      toast.success(existing ? "Prescription updated." : "Prescription saved.");
      qc.setQueryData(["prescription", result.id], result);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["appointment", appointmentId] }),
        qc.invalidateQueries({ queryKey: ["medical-history"] }),
      ]);
    },
    onError: (error) => {
      if (error instanceof Error && !("status" in error)) {
        toast.error(error.message);
      } else if (isStatus(error, 409)) {
        void qc.invalidateQueries({ queryKey: ["appointment", appointmentId] });
        void qc.invalidateQueries({ queryKey: ["prescription", prescriptionId] });
        toast.error(
          "This prescription changed elsewhere or already exists. The latest record has been reloaded.",
        );
      } else handleApiError(error);
    },
  });

  const addMedicine = (medicine: Medicine) => {
    if (items.some((item) => item.medicineId === medicine.id)) {
      toast.error("A medicine can only appear once in a prescription.");
      return;
    }
    setPicked((current) => ({ ...current, [medicine.id]: medicine }));
    setItems((current) => [...current, { medicineId: medicine.id, dosage: "", quantity: 1 }]);
    setSearch("");
  };

  if (appointmentQuery.isLoading || (prescriptionId && rxQuery.isLoading)) {
    return (
      <>
        <PageHeader title="Write prescription" />
        <Panel>
          <SkeletonRows rows={5} />
        </Panel>
      </>
    );
  }
  const appointment = appointmentQuery.data;
  if (!appointment) {
    return (
      <>
        <PageHeader title="Write prescription" />
        <Panel className="p-6 text-sm text-destructive">
          Could not load this appointment. Please return to your schedule and open the visit again.
        </Panel>
      </>
    );
  }
  if (prescriptionId && rxQuery.isError) {
    return (
      <>
        <PageHeader title="Prescription" />
        <Panel className="p-6 text-sm text-destructive">
          Could not load the existing prescription.
          <Button variant="outline" size="sm" className="ml-3" onClick={() => rxQuery.refetch()}>
            Retry
          </Button>
        </Panel>
      </>
    );
  }

  const canEdit =
    (!existing || existing.status === "Pending") && appointment.status !== "Cancelled";
  const selectedItems = items.map((item) => {
    const saved = existing?.items.find((entry) => entry.medicineId === item.medicineId);
    const medicine = picked[item.medicineId];
    return { item, medicine, saved, name: medicine?.name ?? saved?.medicineName ?? "Medicine" };
  });

  return (
    <>
      <PageHeader
        title={existing ? "Prescription" : "Write prescription"}
        description="Choose medicines from the hospital list and add dosage instructions and quantities."
        actions={
          <Link
            to={`/doctor/patients/${appointment.patient.id}/history?appointmentId=${appointment.id}`}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            <ArrowLeft aria-hidden /> Back to visit
          </Link>
        }
      />

      <Panel className="mb-5 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold">{appointment.patient.fullName}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {fmtDateTime(appointment.appointmentDateTime)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <AppointmentBadge status={appointment.status} />
            {existing && <PrescriptionBadge status={existing.status} />}
          </div>
        </div>
      </Panel>

      {existing?.status === "Dispensed" && (
        <Panel className="mb-5 border-success-border bg-success-tint p-4 text-sm text-success">
          This prescription has been dispensed and can no longer be edited.
        </Panel>
      )}
      {!existing && appointment.status === "Cancelled" && (
        <Panel className="mb-5 border-warning-border bg-warning-tint p-4 text-sm text-warning">
          A prescription cannot be written for a cancelled appointment.
        </Panel>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.75fr)]">
        <Panel className="p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="text-lg font-semibold">Medicines</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Search by medicine name. Each medicine can be added once.
            </p>
          </div>

          {canEdit && appointment.status !== "Cancelled" && (
            <div className="relative mb-5">
              <Label htmlFor="medicineSearch">Search medicines</Label>
              <div className="relative mt-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  id="medicineSearch"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Type a medicine name"
                  className="pl-10"
                />
              </div>
              {debouncedSearch.trim() && (
                <div className="mt-2 overflow-hidden rounded-xl border border-border bg-white shadow-sm">
                  {medicineQuery.isLoading ? (
                    <div className="p-4 text-sm text-muted-foreground">Searching medicines…</div>
                  ) : medicineQuery.isError ? (
                    <div className="p-4 text-sm text-destructive">Could not search medicines.</div>
                  ) : medicineQuery.data?.items.length ? (
                    medicineQuery.data.items.map((medicine) => {
                      const added = items.some((item) => item.medicineId === medicine.id);
                      const unavailable = medicine.quantity <= 0;
                      return (
                        <div
                          key={medicine.id}
                          className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3 last:border-0"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{medicine.name}</p>
                            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              <span>
                                {medicine.quantity > 0
                                  ? `${medicine.quantity} in stock`
                                  : "Out of stock"}
                              </span>
                              {medicine.isLowStock && (
                                <span className="text-warning">Low stock</span>
                              )}
                              <span>{fmtEGP(medicine.price)}</span>
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant={unavailable ? "outline" : "secondary"}
                            disabled={added}
                            onClick={() => addMedicine(medicine)}
                          >
                            {added ? (
                              <>
                                <Check aria-hidden /> Added
                              </>
                            ) : (
                              <>
                                <Plus aria-hidden /> Add
                              </>
                            )}
                          </Button>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-4 text-sm text-muted-foreground">
                      No matching medicines found.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {!items.length ? (
            <div className="rounded-2xl border border-dashed border-border-strong">
              <EmptyState
                title="No medicines added"
                description="Search the medicine list to add the first item."
              />
            </div>
          ) : (
            <div className="space-y-3">
              {selectedItems.map(({ item, medicine, saved, name }, index) => (
                <div key={item.medicineId} className="rounded-2xl border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{name}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <PackageSearch className="size-3.5" aria-hidden />
                        {existing?.status === "Dispensed" && saved
                          ? `From our pharmacy: ${givenLabel(saved)}`
                          : medicine
                            ? medicine.quantity > 0
                              ? `${medicine.quantity} in stock`
                              : "Out of stock"
                            : "Stock shown in search results"}
                      </p>
                    </div>
                    {canEdit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove ${name}`}
                        onClick={() => setItems((current) => current.filter((_, i) => i !== index))}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    )}
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
                    <div>
                      <Label htmlFor={`dosage-${index}`}>Dosage</Label>
                      <Input
                        id={`dosage-${index}`}
                        disabled={!canEdit || appointment.status === "Cancelled"}
                        value={item.dosage}
                        onChange={(event) =>
                          setItems((current) =>
                            current.map((row, i) =>
                              i === index ? { ...row, dosage: event.target.value } : row,
                            ),
                          )
                        }
                        placeholder="e.g. 1 tablet twice daily"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor={`quantity-${index}`}>Quantity</Label>
                      <Input
                        id={`quantity-${index}`}
                        type="number"
                        min={1}
                        step={1}
                        disabled={!canEdit || appointment.status === "Cancelled"}
                        value={item.quantity}
                        onChange={(event) =>
                          setItems((current) =>
                            current.map((row, i) =>
                              i === index ? { ...row, quantity: Number(event.target.value) } : row,
                            ),
                          )
                        }
                        className="mt-1"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Additional notes</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Optional instructions for the patient and pharmacist.
          </p>
          <Textarea
            className="mt-4"
            rows={7}
            disabled={!canEdit || appointment.status === "Cancelled"}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Add any additional instructions"
          />
          {existing && (
            <div className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Status</span>
                <PrescriptionBadge status={existing.status} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Written</span>
                <span>{fmtDateTime(existing.createdAt)}</span>
              </div>
            </div>
          )}
          {canEdit && appointment.status !== "Cancelled" && (
            <div className="mt-5 border-t border-border pt-4">
              <SubmitButton
                type="button"
                loading={save.isPending}
                className="w-full"
                disabled={items.length === 0}
                onClick={() => save.mutate()}
              >
                <Check aria-hidden /> {existing ? "Save changes" : "Save prescription"}
              </SubmitButton>
              <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
                <Clock3 className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                Saved prescriptions begin as pending and appear in the pharmacy queue.
              </p>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
