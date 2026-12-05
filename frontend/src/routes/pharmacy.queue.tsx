import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, PackageSearch, Search, UserRound } from "@/components/ui/icons";
import { api } from "@/lib/api";
import type { Medicine, Paged, Prescription } from "@/api/types";
import { PrescriptionBadge } from "@/components/app/badges";
import { EmptyState, PageHeader, Pager, Panel, SkeletonRows } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebounced } from "@/hooks/use-debounced";
import { fmtDateTime } from "@/lib/format";

export default function PharmacyQueuePage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [queue, setQueue] = useState<Paged<Prescription>>();
  const [queueLoading, setQueueLoading] = useState(true);
  const [queueError, setQueueError] = useState(false);
  const [queueReload, setQueueReload] = useState(0);
  const [lowStock, setLowStock] = useState<Paged<Medicine>>();
  const [lowStockError, setLowStockError] = useState(false);
  const debouncedSearch = useDebounced(search, 250);

  useEffect(() => {
    const controller = new AbortController();
    setQueueLoading(true);
    setQueueError(false);
    api
      .get<Paged<Prescription>>("/prescriptions", {
        params: {
          status: "Pending",
          search: debouncedSearch || undefined,
          page,
          pageSize,
        },
        signal: controller.signal,
      })
      .then(({ data }) => setQueue(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setQueue(undefined);
          setQueueError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setQueueLoading(false);
      });

    return () => controller.abort();
  }, [debouncedSearch, page, pageSize, queueReload]);

  useEffect(() => {
    const controller = new AbortController();
    setLowStockError(false);
    api
      .get<Paged<Medicine>>("/medicines", {
        params: { lowStockOnly: true, page: 1, pageSize: 100 },
        signal: controller.signal,
      })
      .then(({ data }) => setLowStock(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setLowStock(undefined);
          setLowStockError(true);
        }
      });

    return () => controller.abort();
  }, []);

  return (
    <>
      <PageHeader
        title="Prescription queue"
        description="Pending prescriptions, ordered from oldest to newest. Search by patient name."
        actions={
          <div className="relative w-full sm:w-72">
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
              placeholder="Search patient name"
              aria-label="Search prescriptions by patient name"
              className="pl-10"
            />
          </div>
        }
      />

      {lowStockError && (
        <Panel className="mb-5 p-4 text-sm text-destructive">
          Could not check current medicine stock.
        </Panel>
      )}

      {lowStock?.totalCount ? (
        <Panel className="mb-5 border-warning-border bg-warning-tint/60 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-warning shadow-sm">
              <PackageSearch className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-warning">
                {lowStock.totalCount}{" "}
                {lowStock.totalCount === 1 ? "medicine is" : "medicines are"} low on stock
              </p>
              <p className="mt-1 text-sm text-slate-700">
                {lowStock.items
                  .slice(0, 4)
                  .map((medicine) => medicine.name)
                  .join(", ")}
                {lowStock.totalCount > 4 ? `, and ${lowStock.totalCount - 4} more` : ""}
              </p>
            </div>
            <Link to="/pharmacy/stock">
              <Button variant="outline" size="sm">
                Review stock
              </Button>
            </Link>
          </div>
        </Panel>
      ) : null}

      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Waiting to be filled</h2>
        {queue && (
          <p className="text-sm text-muted-foreground">{queue.totalCount} pending</p>
        )}
      </div>

      {queueLoading ? (
        <Panel>
          <SkeletonRows rows={4} />
        </Panel>
      ) : queueError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load the prescription queue.
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => setQueueReload((key) => key + 1)}
          >
            Retry
          </Button>
        </Panel>
      ) : !queue?.items.length ? (
        <Panel>
          <EmptyState
            title={debouncedSearch ? "No matching pending prescriptions" : "Queue is clear"}
            description={
              debouncedSearch
                ? "Try another patient name."
                : "New prescriptions will appear here when doctors save them."
            }
          />
        </Panel>
      ) : (
        <>
          <ul className="space-y-3">
            {queue.items.map((prescription) => (
              <li key={prescription.id}>
                <Panel className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <UserRound className="size-4 text-muted-foreground" aria-hidden />
                        <h3 className="truncate font-semibold">{prescription.patient.fullName}</h3>
                        <PrescriptionBadge status={prescription.status} />
                      </div>
                      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                        <div>
                          <dt className="text-xs text-muted-foreground">Doctor</dt>
                          <dd className="mt-0.5">{prescription.doctor.fullName}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Written</dt>
                          <dd className="tnum mt-0.5">{fmtDateTime(prescription.createdAt)}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">Items</dt>
                          <dd className="mt-0.5">
                            {prescription.items.length}{" "}
                            {prescription.items.length === 1 ? "medicine" : "medicines"}
                          </dd>
                        </div>
                      </dl>
                    </div>
                    <Link to={`/pharmacy/prescriptions/${prescription.id}`}>
                      <Button size="sm">
                        Review prescription <ArrowUpRight aria-hidden />
                      </Button>
                    </Link>
                  </div>
                </Panel>
              </li>
            ))}
          </ul>
          <Panel className="mt-3 border-0 bg-transparent">
            <Pager
              page={queue.page}
              pageSize={queue.pageSize}
              totalCount={queue.totalCount}
              onPage={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              entityLabel="Prescriptions"
            />
          </Panel>
        </>
      )}
    </>
  );
}
