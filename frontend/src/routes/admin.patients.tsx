import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, UserRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { adminPatients, type AccountStatus } from "@/api";
import { AccountStatusBadge } from "@/components/app/account-status-badge";
import { EmptyState, PageHeader, Pager, Panel, SkeletonRows } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebounced } from "@/hooks/use-debounced";
import { fmtPlainDate } from "@/lib/format";

const ACCOUNT_STATUS: { value: AccountStatus; label: string }[] = [
  { value: "Active", label: "Active account" },
  { value: "Deactivated", label: "Deactivated account" },
  { value: "NoAccount", label: "No account" },
];

export function AdminPatientsPage() {
  const [search, setSearch] = useState("");
  const [accountStatus, setAccountStatus] = useState<AccountStatus | "">("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search, 250);
  const q = useQuery({
    queryKey: ["admin", "patients", debouncedSearch, accountStatus, page],
    queryFn: () =>
      adminPatients.search({
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(accountStatus ? { accountStatus } : {}),
        page,
        pageSize: 10,
      }),
  });

  return (
    <>
      <PageHeader
        title="Patient records"
        description="Search patient records, manage login access and update patient information."
      />
      <Panel className="my-4 grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="relative">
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
            placeholder="Search name, email, phone or ID"
            aria-label="Search patients by name, email, phone, national ID or passport"
            className="pl-10"
          />
        </div>
        <label className="text-sm font-medium">
          Account status
          <select
            aria-label="Filter patients by account status"
            className="mt-1 h-10 w-full rounded-xl border border-input bg-white px-3 text-sm font-normal shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10"
            value={accountStatus}
            onChange={(event) => {
              setAccountStatus(event.target.value as AccountStatus | "");
              setPage(1);
            }}
          >
            <option value="">All patients</option>
            {ACCOUNT_STATUS.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </label>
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
            title={
              debouncedSearch || accountStatus
                ? "No matching patient records"
                : "No patient records yet"
            }
            description={
              debouncedSearch || accountStatus
                ? "Try a different search or account status."
                : undefined
            }
          />
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-5 py-3">Login email</th>
                  <th className="px-5 py-3">Account</th>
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
                    <td className="px-5 py-4 text-muted-foreground">{patient.email ?? "—"}</td>
                    <td className="px-5 py-4">
                      <AccountStatusBadge status={patient.accountStatus} />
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
                          <UserRound aria-hidden /> Manage record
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

export { default as AdminPatientRecordPage } from "@/routes/admin.patient-record";
