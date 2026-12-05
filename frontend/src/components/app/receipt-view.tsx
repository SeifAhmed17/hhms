import { Check, HeartPulse } from "@/components/ui/icons";
import type { Receipt } from "@/api/types";
import { fmtDateTime, fmtEGP } from "@/lib/format";

export function ReceiptView({ r }: { r: Receipt }) {
  return (
    <article className="print-area mx-auto max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm">
      <header className="flex items-start justify-between gap-4 border-b border-dashed border-slate-300 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white print-receipt-mark">
            <HeartPulse className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="font-bold tracking-tight">Hurghada Hospital</h2>
            <p className="mt-0.5 text-xs text-slate-500">Consultation payment receipt</p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-800">
          <Check className="size-3" aria-hidden /> Paid
        </span>
      </header>

      <div className="space-y-5 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Received from
            </p>
            <p className="mt-1 text-lg font-semibold">{r.patientName}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Receipt no.
            </p>
            <p className="mono-id mt-1 max-w-36 truncate text-xs font-medium" title={r.id}>
              {r.id}
            </p>
          </div>
        </div>

        <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-semibold">Consultation</p>
              <p className="mt-1 text-sm text-slate-600">{r.departmentName}</p>
              <p className="text-sm text-slate-600">{r.doctorName}</p>
            </div>
            <p className="tnum whitespace-nowrap text-sm font-semibold">{fmtEGP(r.amount)}</p>
          </div>
          <div className="mt-4 flex items-end justify-between gap-4 border-t border-slate-200 pt-4">
            <span className="text-sm font-semibold">Total paid</span>
            <span className="tnum text-2xl font-bold tracking-tight">{fmtEGP(r.amount)}</span>
          </div>
        </section>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
          <ReceiptField label="Appointment" value={fmtDateTime(r.appointmentDateTime)} />
          <ReceiptField label="Paid at" value={fmtDateTime(r.paidAt)} />
          <ReceiptField label="Payment method" value={r.paymentMethod} />
          <ReceiptField label="Received by" value={r.receptionistName} />
        </dl>

        <footer className="border-t border-dashed border-slate-300 pt-4 text-center">
          <p className="text-sm font-semibold">Thank you</p>
          <p className="mt-1 text-xs text-slate-500">Please keep this receipt for your records.</p>
        </footer>
      </div>
    </article>
  );
}

function ReceiptField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 break-words font-medium">{value || "—"}</dd>
    </div>
  );
}
