import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, Clock3, PackageSearch, Plus, Search, Trash2 } from "@/components/ui/icons";
import { api } from "@/lib/api";
import type { AppointmentDetail, Medicine, Paged, Prescription } from "@/api/types";
import { AppointmentBadge, PrescriptionBadge } from "@/components/app/badges";
import { EmptyState, PageHeader, Panel, SkeletonRows, SubmitButton } from "@/components/app/common";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fmtDateTime, fmtEGP } from "@/lib/format";
import { handleApiError, isStatus } from "@/lib/api-errors";
import { useDebounced } from "@/hooks/use-debounced";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type PrescriptionDraftItem = { medicineId: string; dosage: string; quantity: number };

export default function DoctorPrescriptionPage() {
  const { appointmentId = "" } = useParams();
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<PrescriptionDraftItem[]>([]);
  const [appointment, setAppointment] = useState<AppointmentDetail>();
  const [appointmentLoading, setAppointmentLoading] = useState(true);
  const [appointmentError, setAppointmentError] = useState(false);
  const [appointmentReload, setAppointmentReload] = useState(0);
  const [existing, setExisting] = useState<Prescription>();
  const [prescriptionLoading, setPrescriptionLoading] = useState(false);
  const [prescriptionError, setPrescriptionError] = useState(false);
  const [prescriptionReload, setPrescriptionReload] = useState(0);
  const [medicineResults, setMedicineResults] = useState<Paged<Medicine>>();
  const [medicineLoading, setMedicineLoading] = useState(false);
  const [medicineError, setMedicineError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const debouncedSearch = useDebounced(search, 250);
  const prescriptionId = appointment?.prescriptionId;

  useEffect(() => {
    if (!appointmentId) {
      setAppointmentLoading(false);
      setAppointmentError(true);
      return;
    }
    const controller = new AbortController();
    setAppointmentLoading(true);
    setAppointmentError(false);
    api
      .get<AppointmentDetail>(`/appointments/${appointmentId}`, { signal: controller.signal })
      .then(({ data }) => setAppointment(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setAppointment(undefined);
          setAppointmentError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setAppointmentLoading(false);
      });
    return () => controller.abort();
  }, [appointmentId, appointmentReload]);

  useEffect(() => {
    if (!prescriptionId) {
      setExisting(undefined);
      setPrescriptionLoading(false);
      setPrescriptionError(false);
      return;
    }
    const controller = new AbortController();
    setPrescriptionLoading(true);
    setPrescriptionError(false);
    api
      .get<Prescription>(`/prescriptions/${prescriptionId}`, { signal: controller.signal })
      .then(({ data }) => setExisting(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setExisting(undefined);
          setPrescriptionError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPrescriptionLoading(false);
      });
    return () => controller.abort();
  }, [prescriptionId, prescriptionReload]);

  useEffect(() => {
    if (!debouncedSearch.trim()) {
      setMedicineResults(undefined);
      setMedicineLoading(false);
      setMedicineError(false);
      return;
    }
    const controller = new AbortController();
    setMedicineLoading(true);
    setMedicineError(false);
    api
      .get<Paged<Medicine>>("/medicines", {
        params: { search: debouncedSearch, page: 1, pageSize: 10 },
        signal: controller.signal,
      })
      .then(({ data }) => setMedicineResults(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setMedicineResults(undefined);
          setMedicineError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setMedicineLoading(false);
      });
    return () => controller.abort();
  }, [debouncedSearch]);

  const medicineById = useMemo(
    () =>
      new Map<string, Medicine>(
        (medicineResults?.items ?? []).map((medicine) => [medicine.id, medicine] as const),
      ),
    [medicineResults?.items],
  );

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

  async function savePrescription() {
    if (!items.length) {
      toast.error("Add at least one medicine.");
      return;
    }
    if (
      items.some(
        (item) => !item.dosage.trim() || !Number.isInteger(item.quantity) || item.quantity <= 0,
      )
    ) {
      toast.error("Enter a dosage and a quantity above zero for each medicine.");
      return;
    }
    const body = { additionalNotes: notes.trim() || undefined, items };
    setIsSaving(true);
    try {
      const { data: result } = existing
        ? await api.put<Prescription>(`/prescriptions/${existing.id}`, {
            ...body,
            rowVersion: existing.rowVersion,
          })
        : await api.post<Prescription>(`/appointments/${appointmentId}/prescription`, body);
      setExisting(result);
      setAppointment((current) =>
        current ? { ...current, prescriptionId: result.id } : current,
      );
      toast.success(existing ? "Prescription updated." : "Prescription saved.");
    } catch (error) {
      if (isStatus(error, 409)) {
        setAppointmentReload((key) => key + 1);
        if (prescriptionId) setPrescriptionReload((key) => key + 1);
        toast.error(
          "This prescription changed elsewhere or already exists. The latest record has been reloaded.",
        );
      } else handleApiError(error);
    } finally {
      setIsSaving(false);
    }
  }

  const addMedicine = (medicine: Medicine) => {
    if (items.some((item) => item.medicineId === medicine.id)) {
      toast.error("A medicine can only appear once in a prescription.");
      return;
    }
    setItems((current) => [...current, { medicineId: medicine.id, dosage: "", quantity: 1 }]);
    setSearch("");
  };

  if (appointmentLoading || prescriptionLoading) {
    return (
      <>
        <PageHeader title="Write prescription" />
        <Panel>
          <SkeletonRows rows={5} />
        </Panel>
      </>
    );
  }
  if (appointmentError) {
    return (
      <>
        <PageHeader title="Write prescription" />
        <Panel className="p-6 text-sm text-destructive">
          Could not load this appointment.
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => setAppointmentReload((key) => key + 1)}
          >
            Retry
          </Button>
        </Panel>
      </>
    );
  }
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
  if (prescriptionError) {
    return (
      <>
        <PageHeader title="Prescription" />
        <Panel className="p-6 text-sm text-destructive">
          Could not load the existing prescription.
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => setPrescriptionReload((key) => key + 1)}
          >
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
    const medicine = medicineById.get(item.medicineId);
    return { item, medicine, name: medicine?.name ?? saved?.medicineName ?? "Medicine" };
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
                  {medicineLoading ? (
                    <div className="p-4 text-sm text-muted-foreground">Searching medicines…</div>
                  ) : medicineError ? (
                    <div className="p-4 text-sm text-destructive">Could not search medicines.</div>
                  ) : medicineResults?.items.length ? (
                    medicineResults.items.map((medicine) => {
                      const added = items.some((item) => item.medicineId === medicine.id);
                      const unavailable = medicine.quantity <= 0 || medicine.isExpired;
                      return (
                        <div
                          key={medicine.id}
                          className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3 last:border-0"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{medicine.name}</p>
                            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              <span>
                                {medicine.isExpired
                                  ? "Expired"
                                  : medicine.quantity > 0
                                    ? `${medicine.quantity} in stock`
                                    : "Out of stock"}
                              </span>
                              {medicine.isLowStock && !medicine.isExpired && (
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
              {selectedItems.map(({ item, medicine, name }, index) => (
                <div key={item.medicineId} className="rounded-2xl border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{name}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <PackageSearch className="size-3.5" aria-hidden />
                        {medicine
                          ? medicine.isExpired
                            ? "Expired"
                            : medicine.quantity > 0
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
                loading={isSaving}
                className="w-full"
                disabled={items.length === 0}
                onClick={() => void savePrescription()}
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
