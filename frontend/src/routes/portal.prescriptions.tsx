import { useEffect, useState } from "react";
import { ChevronRight, Printer } from "@/components/ui/icons";
import type { Paged, Prescription } from "@/api/types";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { PrescriptionBadge } from "@/components/app/badges";
import { EmptyState, PageHeader, Pager, Panel, SkeletonRows } from "@/components/app/common";
import { PrescriptionView } from "@/components/app/prescription-view";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/app/modal";

export default function PrescriptionsPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [open, setOpen] = useState<Prescription | null>(null);
  const [results, setResults] = useState<Paged<Prescription>>();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setHasError(false);

    api
      .get<Paged<Prescription>>("/prescriptions/mine", { params: { page, pageSize } })
      .then(({ data: response }) => {
        if (active) setResults(response);
      })
      .catch(() => {
        if (active) setHasError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, pageSize, retry]);

  return (
    <>
      <PageHeader title="My prescriptions" />
      <Panel>
        {isLoading ? (
          <SkeletonRows rows={4} />
        ) : hasError ? (
          <div className="p-5">
            <p className="text-sm text-destructive">Prescriptions could not be loaded.</p>
            <Button className="mt-3" variant="outline" onClick={() => setRetry((value) => value + 1)}>
              Try again
            </Button>
          </div>
        ) : !results?.items.length ? (
          <EmptyState
            title="No prescriptions yet"
            description="Prescriptions from your doctors will appear here."
          />
        ) : (
          <>
            <ul className="divide-y">
              {results.items.map((rx) => (
                <li key={rx.id}>
                  <button
                    onClick={() => setOpen(rx)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted"
                  >
                    <span>
                      <span className="tnum block font-medium">{fmtDate(rx.createdAt)}</span>
                      <span className="block text-sm text-muted-foreground">
                        {rx.doctor.fullName} · {rx.items.length}{" "}
                        {rx.items.length === 1 ? "item" : "items"}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <PrescriptionBadge status={rx.status} />
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <Pager
              page={results.page}
              pageSize={results.pageSize}
              totalCount={results.totalCount}
              onPage={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              entityLabel="Prescriptions"
            />
          </>
        )}
      </Panel>
      <Modal
        open={!!open}
        onOpenChange={(isOpen) => !isOpen && setOpen(null)}
        title="Prescription"
        side="right"
        headerClassName="no-print"
      >
        {open && (
          <>
            <PrescriptionView rx={open} />
            <div className="no-print mt-4 flex justify-end">
              <Button onClick={() => window.print()}>
                <Printer /> Print
              </Button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
