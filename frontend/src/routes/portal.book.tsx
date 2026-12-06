import { Link } from "react-router-dom";
import { CheckCircle2 } from "@/components/ui/icons";
import { BookingFlow } from "@/components/app/booking-flow";
import { PageHeader, Panel } from "@/components/app/common";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fmtDateTime } from "@/lib/format";

export default function BookPage() {
  return (
    <>
      <PageHeader title="Book an appointment" />
      <BookingFlow
        onDone={(a) => (
          <Panel className="p-6">
            {/* data-empty: stretches down to the footer, like the empty lists. */}
            <div data-empty className="flex flex-col items-center px-6 py-14 text-center">
              <CheckCircle2 className="size-16 text-success" aria-hidden />
              <h2 className="mt-5 text-3xl">Appointment booked</h2>
              <p className="mt-3 text-lg leading-8 text-fg-secondary">
                {a.doctor.fullName} · {a.doctor.departmentName}
                <br />
                <span className="tnum">{fmtDateTime(a.appointmentDateTime)}</span>
              </p>
              <Link
                to="/portal/appointments"
                className={cn(buttonVariants({ size: "lg" }), "mt-8")}
              >
                View my appointments
              </Link>
            </div>
          </Panel>
        )}
      />
    </>
  );
}
