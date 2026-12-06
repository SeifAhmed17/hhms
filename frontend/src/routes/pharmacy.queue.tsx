import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, PackageSearch, Search, UserRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { medicines, prescriptions } from "@/api";
import { PrescriptionBadge } from "@/components/app/badges";
import { EmptyState, PageHeader, Pager, Panel, SkeletonRows } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebounced } from "@/hooks/use-debounced";
import { fmtDateTime } from "@/lib/format";

export default function PharmacyQueuePage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search, 250);
  const queue = useQuery({
    queryKey: ["prescriptions", "queue", debouncedSearch, page],
    queryFn: () =>
      prescriptions.list({
        status: "Pending",
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        page,
        pageSize: 10,
      }),
  });
  const lowStock = useQuery({
    queryKey: ["medicines", "low-stock-banner"],
    queryFn: () => medicines.list({ lowStockOnly: true, page: 1, pageSize: 100 }),
  });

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

      {lowStock.isError && (
        <Panel className="mb-5 p-4 text-sm text-destructive">
          Could not check current medicine stock.
        </Panel>
      )}
      {lowStock.data?.totalCount ? (
        <Panel className="mb-5 border-warning-border bg-warning-tint/60 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-warning shadow-sm">
              <PackageSearch className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-warning">
                {lowStock.data.totalCount}{" "}
                {lowStock.data.totalCount === 1 ? "medicine is" : "medicines are"} low on stock
              </p>
              <p className="mt-1 text-sm text-slate-700">
                {lowStock.data.items
                  .slice(0, 4)
                  .map((medicine) => medicine.name)
                  .join(", ")}
                {lowStock.data.totalCount > 4 ? `, and ${lowStock.data.totalCount - 4} more` : ""}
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
        {queue.data && (
          <p className="text-sm text-muted-foreground">{queue.data.totalCount} pending</p>
        )}
      </div>

      {queue.isLoading ? (
        <Panel>
          <SkeletonRows rows={4} />
        </Panel>
      ) : queue.isError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load the prescription queue.
          <Button variant="outline" size="sm" className="ml-3" onClick={() => queue.refetch()}>
            Retry
          </Button>
        </Panel>
      ) : !queue.data?.items.length ? (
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
            {queue.data.items.map((prescription) => (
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
              page={queue.data.page}
              pageSize={queue.data.pageSize}
              totalCount={queue.data.totalCount}
              onPage={setPage}
            />
          </Panel>
        </>
      )}
    </>
  );
}
