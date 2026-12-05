import { Ban, CheckCircle2, CircleHelp } from "@/components/ui/icons";
import type { AccountStatus } from "@/api/types";
import { StatusPill } from "@/components/app/badges";

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  if (status === "Active")
    return (
      <StatusPill tone="success" icon={CheckCircle2}>
        Active
      </StatusPill>
    );
  if (status === "Deactivated")
    return (
      <StatusPill tone="danger" icon={Ban}>
        Deactivated
      </StatusPill>
    );
  return (
    <StatusPill tone="neutral" icon={CircleHelp}>
      No account
    </StatusPill>
  );
}
