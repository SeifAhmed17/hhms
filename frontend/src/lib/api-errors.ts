import axios, { type AxiosError } from "axios";
import { toast } from "@/components/ui/toast";
import type { ProblemDetails } from "@/api/types";

export function getApiProblem(error: unknown): ProblemDetails | undefined {
  if (!axios.isAxiosError<ProblemDetails>(error) || !error.response) return undefined;
  return error.response.data ?? { status: error.response.status };
}

export function handleApiError(
  error: unknown,
  overrides: Partial<Record<number, string>> = {},
): Record<string, string[]> {
  const problem = getApiProblem(error);
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;

  if (status === undefined) {
    toast.error("Could not reach the server. Check your connection and try again.", {
      duration: Infinity,
    });
    return {};
  }

  if (status === 400 && problem?.errors && Object.keys(problem.errors).length) {
    return problem.errors;
  }

  const message =
    overrides[status] ??
    (status === 403
      ? "You are not allowed to do this."
      : status === 404
        ? "Not found."
        : status === 409
          ? problem?.detail || "Someone else changed this record. It has been reloaded, please try again."
          : problem?.detail || problem?.title || "Something went wrong.");
  if (status !== 401) toast.error(message, { duration: Infinity });
  return {};
}

export function isStatus(
  error: unknown,
  status: number,
): error is AxiosError<ProblemDetails> {
  return axios.isAxiosError<ProblemDetails>(error) && error.response?.status === status;
}
