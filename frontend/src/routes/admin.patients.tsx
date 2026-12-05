import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Search, UserRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { patients } from "@/api";
import { AppointmentBadge, DangerPill } from "@/components/app/badges";
import { EmptyState, PageHeader, Pager, Panel, SkeletonRows } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebounced } from "@/hooks/use-debounced";
import { bloodTypeLabel, fmtDateTime, fmtPlainDate } from "@/lib/format";
import { useState } from "react";

export function AdminPatientsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search, 250);
  const q = useQuery({
    queryKey: ["admin", "patients", debouncedSearch, page],
    queryFn: () =>
      patients.search({
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        page,
        pageSize: 10,
      }),
  });

  return (
    <>
      <PageHeader
        title="Patient records"
        description="Search patient contact records and open their medical history."
      />
      <Panel className="my-4 p-4">
        <div className="relative w-full sm:max-w-sm">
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
            placeholder="Search name, phone or ID"
            aria-label="Search patients by name, phone, national ID or passport"
            className="pl-10"
          />
        </div>
      </Panel>

      {q.isLoading ? (
        <Panel>
          <SkeletonRows rows={5} />
        </Panel>
      ) : q.isError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load patient records.
          <Button variant="outline" size="sm" className="ml-3" onClick={() => q.refetch()}>
            Retry
          </Button>
        </Panel>
      ) : !q.data?.items.length ? (
        <Panel>
          <EmptyState
            title={debouncedSearch ? "No matching patient records" : "No patient records yet"}
            description={
              debouncedSearch ? "Try a different name, phone number or identity number." : undefined
            }
          />
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-5 py-3">National ID / passport</th>
                  <th className="px-5 py-3">Phone numbers</th>
                  <th className="px-5 py-3">Date of birth</th>
                  <th className="px-5 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {q.data.items.map((patient) => (
                  <tr key={patient.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold">{patient.fullName}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{patient.gender}</p>
                    </td>
                    <td className="mono-id px-5 py-4 text-muted-foreground">
                      {patient.nationalId || patient.passportNumber || "Not listed"}
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {patient.phoneNumbers.join(", ") || "No phone listed"}
                    </td>
                    <td className="tnum px-5 py-4 text-muted-foreground">
                      {fmtPlainDate(patient.dateOfBirth)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link to={`/admin/patients/${patient.id}`}>
                        <Button variant="outline" size="sm">
                          <UserRound aria-hidden /> Open record
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            page={q.data.page}
            pageSize={q.data.pageSize}
            totalCount={q.data.totalCount}
            onPage={setPage}
          />
        </Panel>
      )}
    </>
  );
}

export function AdminPatientRecordPage() {
  const { patientId = "" } = useParams();
  const patientQuery = useQuery({
    queryKey: ["admin", "patients", "detail", patientId],
    queryFn: () => patients.get(patientId),
    enabled: Boolean(patientId),
  });
  const historyQuery = useQuery({
    queryKey: ["admin", "patients", "history", patientId],
    queryFn: () => patients.history(patientId),
    enabled: Boolean(patientId),
  });

  const patient = patientQuery.data;
  const history = historyQuery.data;
  const background = history?.background;

  return (
    <>
      <PageHeader
        title={patient?.fullName ?? "Patient record"}
        description="Read-only patient contact details and medical history."
        actions={
          <Link to="/admin/patients">
            <Button variant="outline">
              <ArrowLeft aria-hidden /> Patient records
            </Button>
          </Link>
        }
      />
      {patientQuery.isLoading || historyQuery.isLoading ? (
        <Panel>
          <SkeletonRows rows={7} />
        </Panel>
      ) : patientQuery.isError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load this patient record.
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => void patientQuery.refetch()}
          >
            Retry
          </Button>
        </Panel>
      ) : patient ? (
        <>
          <Panel className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">Contact details</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {patient.gender} · Born {fmtPlainDate(patient.dateOfBirth)}
                </p>
              </div>
              <div className="mono-id rounded-xl border border-border bg-slate-50 px-3 py-2 text-sm">
                {patient.nationalId
                  ? `National ID: ${patient.nationalId}`
                  : `Passport: ${patient.passportNumber ?? "Not listed"}`}
              </div>
            </div>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Phone numbers</dt>
                <dd className="mt-1 font-medium">
                  {patient.phoneNumbers.join(", ") || "Not listed"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Country</dt>
                <dd className="mt-1 font-medium">{patient.country}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Governorate</dt>
                <dd className="mt-1 font-medium">{patient.governorate || "Not listed"}</dd>
              </div>
            </dl>
          </Panel>

          {historyQuery.isError ? (
            <Panel className="mt-5 p-5 text-sm text-destructive">
              Could not load the medical history.
              <Button
                variant="outline"
                size="sm"
                className="ml-3"
                onClick={() => void historyQuery.refetch()}
              >
                Retry
              </Button>
            </Panel>
          ) : history && background ? (
            <>
              <Panel className="mt-5 p-5 sm:p-6">
                <h2 className="text-lg font-semibold">Medical background</h2>
                <div className="mt-4">
                  <p className="text-sm text-muted-foreground">Allergies</p>
                  <div className="mt-1">
                    {background.allergies ? (
                      <DangerPill>{background.allergies}</DangerPill>
                    ) : (
                      <span className="text-sm">No known allergies</span>
                    )}
                  </div>
                </div>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  {[
                    ["Chronic diseases", background.chronicDiseases],
                    [
                      "Blood type",
                      background.bloodType ? bloodTypeLabel[background.bloodType] : undefined,
                    ],
                    ["Past surgeries", background.pastSurgeries],
                    ["Family history", background.familyHistory],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-sm text-muted-foreground">{label}</dt>
                      <dd className="mt-1 text-sm">{value || "None recorded"}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>

              <h2 className="mb-3 mt-8 text-lg font-semibold">Visit history</h2>
              {!history.visits.length ? (
                <Panel>
                  <EmptyState
                    title="No visits yet"
                    description="There are no visits on this patient record."
                  />
                </Panel>
              ) : (
                <ol className="space-y-3">
                  {history.visits.map((visit) => (
                    <li key={visit.appointmentId}>
                      <Panel className="p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="tnum text-sm text-muted-foreground">
                              {fmtDateTime(visit.appointmentDateTime)}
                            </p>
                            <p className="mt-1 font-semibold">{visit.doctorName}</p>
                          </div>
                          <AppointmentBadge status={visit.status} />
                        </div>
                        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                          <div>
                            <dt className="text-muted-foreground">Complaint</dt>
                            <dd className="mt-1">{visit.complaint || "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Diagnosis</dt>
                            <dd className="mt-1">{visit.diagnosis || "—"}</dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="text-muted-foreground">Notes</dt>
                            <dd className="mt-1 whitespace-pre-wrap">{visit.notes || "—"}</dd>
                          </div>
                        </dl>
                      </Panel>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}
