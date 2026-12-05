import axios, { type AxiosError } from "axios";
import { toast } from "@/components/ui/toast";
import type { ProblemDetails } from "@/api/types";

export function getApiProblem(error: unknown): ProblemDetails | undefined {
  if (!axios.isAxiosError<ProblemDetails>(error) || !error.response) return undefined;
  return error.response.data ?? { status: error.response.status };
}

/** Show a non-field API error as a toast. Returns field errors (400) for the form to display. */
export function handleApiError(e: unknown, overrides: Partial<Record<number, string>> = {}): Record<string, string[]> {
  const problem = getApiProblem(e);
  if (problem && axios.isAxiosError(e)) {
    const status = e.response?.status ?? problem.status ?? 0;
    if (status === 400 && Object.keys(problem.errors ?? {}).length) return problem.errors ?? {};
    const msg =
      overrides[status] ??
      (status === 403
        ? "You are not allowed to do this."
        : status === 404
          ? "Not found."
          : status === 409
            ? problem.detail || "Someone else changed this record. It has been reloaded, please try again."
            : problem.detail || problem.title || "Something went wrong.");
    if (status !== 401) toast.error(msg, { duration: Infinity });
    return {};
  }
  toast.error("Could not reach the server. Check your connection and try again.", { duration: Infinity });
  return {};
}

export function isStatus(e: unknown, status: number): e is AxiosError<ProblemDetails> {
  return axios.isAxiosError<ProblemDetails>(e) && e.response?.status === status;
}
