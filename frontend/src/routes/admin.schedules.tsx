import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { staff } from "@/api";
import { EmptyState, PageHeader, Pager, Panel, SkeletonRows } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebounced } from "@/hooks/use-debounced";

export default function AdminSchedulesPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search, 250);
  const q = useQuery({
    queryKey: ["admin", "doctors", debouncedSearch, page],
    queryFn: () =>
      staff.list({
        role: "Doctor",
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        page,
        pageSize: 10,
      }),
  });
  const doctors = q.data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Doctor working hours"
        description="Choose a doctor to view or update their weekly schedule. Changes that affect upcoming appointments are blocked."
      />
      <Panel className="mb-4 p-4">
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
            placeholder="Search doctors"
            aria-label="Search doctors by name or email"
            className="pl-10"
          />
        </div>
      </Panel>

      {q.isLoading ? (
        <Panel>
          <SkeletonRows rows={4} />
        </Panel>
      ) : q.isError ? (
        <Panel className="p-6 text-sm text-destructive">
          Could not load doctors.
          <Button variant="outline" size="sm" className="ml-3" onClick={() => q.refetch()}>
            Retry
          </Button>
        </Panel>
      ) : doctors.length === 0 ? (
        <Panel>
          <EmptyState
            title={debouncedSearch ? "No matching doctors" : "No doctor accounts yet"}
            description="Create a doctor account first, then set their weekly working hours."
          />
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left text-sm">
              <thead className="bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Doctor</th>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-5 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {doctors.map((doctor) => (
                  <tr key={doctor.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold">{doctor.fullName}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{doctor.email}</p>
                    </td>
                    <td className="px-5 py-4">{doctor.departmentName ?? "No department"}</td>
                    <td className="px-5 py-4">
                      <span
                        className={
                          doctor.isActive
                            ? "rounded-full border border-success-border bg-success-tint px-2.5 py-1 text-xs font-semibold text-success"
                            : "rounded-full border border-border bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
                        }
                      >
                        {doctor.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link to={`/admin/doctors/${doctor.id}/schedule`}>
                        <Button variant="outline" size="sm">
                          <CalendarClock aria-hidden /> Edit hours
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {q.data && (
            <Pager
              page={q.data.page}
              pageSize={q.data.pageSize}
              totalCount={q.data.totalCount}
              onPage={setPage}
            />
          )}
        </Panel>
      )}
    </>
  );
}
