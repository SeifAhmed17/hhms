import { useEffect, useState } from "react";
import { ArrowRight, Search, UserRound } from "@/components/ui/icons";
import type { ContactPatient, Paged } from "@/api/types";
import { api } from "@/lib/api";
import { useDebounced } from "@/hooks/use-debounced";
import { fmtPlainDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, Panel, SkeletonRows } from "./common";

export function PatientLookup({
  onSelect,
  actionLabel = "Open patient",
}: {
  onSelect: (patient: ContactPatient) => void;
  actionLabel?: string;
}) {
  const [search, setSearch] = useState("");
  const term = useDebounced(search.trim(), 250);
  const [results, setResults] = useState<Paged<ContactPatient>>();
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setHasError(false);

    api
      .get<Paged<ContactPatient>>("/patients", {
        params: { search: term, page: 1, pageSize: 10 },
      })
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
  }, [term, retry]);

  return (
    <div>
      <label htmlFor="patient-lookup" className="mb-2 block text-sm font-semibold">
        Search patients
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          id="patient-lookup"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name, phone, national ID, or passport"
          className="pl-10"
          autoComplete="off"
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Patient contact details only. Medical information is not available at reception.
      </p>
      <Panel className="mt-4 overflow-hidden">
        {isLoading ? (
          <SkeletonRows rows={3} />
        ) : hasError ? (
          <div className="p-5">
            <p className="text-sm text-destructive">Patient search could not be loaded.</p>
            <Button
              className="mt-3"
              variant="outline"
              size="sm"
              onClick={() => setRetry((value) => value + 1)}
            >
              Try again
            </Button>
          </div>
        ) : results?.items.length ? (
          <ul className="divide-y divide-border">
            {results.items.map((patient) => (
              <li key={patient.id}>
                <button
                  type="button"
                  onClick={() => onSelect(patient)}
                  className="flex w-full items-center gap-4 px-4 py-4 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-primary">
                    <UserRound className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {patient.fullName}
                    </span>
                    <span className="mt-1 block truncate text-xs text-muted-foreground">
                      {patient.phoneNumbers.join(" · ") || "No phone number"}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {patient.nationalId
                        ? `National ID · ${patient.nationalId}`
                        : `Passport · ${patient.passportNumber}`}
                      {" · "}
                      {fmtPlainDate(patient.dateOfBirth)}
                    </span>
                  </span>
                  <span className="hidden items-center gap-1 text-sm font-semibold text-primary sm:flex">
                    {actionLabel} <ArrowRight className="size-4" aria-hidden />
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-primary sm:hidden" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title={term ? "No patients found" : "No patient records yet"}
            description={
              term
                ? "Check the spelling or try a phone number or identity document."
                : "Register a walk-in patient to create a patient record."
            }
          />
        )}
      </Panel>
    </div>
  );
}
