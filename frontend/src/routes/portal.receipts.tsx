import { useEffect, useState } from "react";
import { Printer } from "@/components/ui/icons";
import type { Paged, Receipt } from "@/api/types";
import { api } from "@/lib/api";
import { fmtDate, fmtEGP } from "@/lib/format";
import { EmptyState, PageHeader, Pager, Panel, SkeletonRows } from "@/components/app/common";
import { ReceiptView } from "@/components/app/receipt-view";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/app/modal";

export default function ReceiptsPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [open, setOpen] = useState<Receipt | null>(null);
  const [results, setResults] = useState<Paged<Receipt>>();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setHasError(false);

    api
      .get<Paged<Receipt>>("/receipts/mine", { params: { page, pageSize } })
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
      <PageHeader title="My receipts" />
      <Panel>
        {isLoading ? (
          <SkeletonRows rows={4} />
        ) : hasError ? (
          <div className="p-5">
            <p className="text-sm text-destructive">Receipts could not be loaded.</p>
            <Button className="mt-3" variant="outline" onClick={() => setRetry((value) => value + 1)}>
              Try again
            </Button>
          </div>
        ) : !results?.items.length ? (
          <EmptyState
            title="No receipts yet"
            description="Receipts appear here after you pay at reception."
          />
        ) : (
          <>
            <ul className="divide-y">
              {results.items.map((r) => (
                <li key={r.id}>
                  <button
                    onClick={() => setOpen(r)}
                    className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted"
                  >
                    <span>
                      <span className="tnum block font-medium">
                        {fmtDate(r.appointmentDateTime)}
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {r.doctorName} · {r.departmentName} · {r.paymentMethod}
                      </span>
                    </span>
                    <span className="tnum font-medium">{fmtEGP(r.amount)}</span>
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
              entityLabel="Receipts"
            />
          </>
        )}
      </Panel>
      <Modal
        open={!!open}
        onOpenChange={(isOpen) => !isOpen && setOpen(null)}
        title="Receipt"
        headerClassName="no-print"
      >
        {open && <ReceiptView r={open} />}
        <div className="no-print flex justify-end">
          <Button onClick={() => window.print()}>
            <Printer /> Print
          </Button>
        </div>
      </Modal>
    </>
  );
}
