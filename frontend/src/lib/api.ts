import axios from "axios";
import { API_BASE_URL, ApiError } from "@/api/client";
import type { ProblemDetails } from "@/api/types";
import { session } from "./session";

function isPublicAuthRequest(url: string | undefined) {
  return url === "/auth/login" || url === "/auth/register";
}

export const api = axios.create({ baseURL: API_BASE_URL });

api.interceptors.request.use((config) => {
  const token = session.getToken();
  if (token && !isPublicAuthRequest(config.url)) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(undefined, (error: unknown) => {
  if (
    axios.isAxiosError(error) &&
    error.response?.status === 401 &&
    !isPublicAuthRequest(error.config?.url)
  ) {
    session.clear();
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.assign("/login");
    }
  }

  // Same error type as @/api, so handleApiError and isStatus work for both clients.
  if (axios.isAxiosError<ProblemDetails>(error) && error.response) {
    const { status, data } = error.response;
    return Promise.reject(new ApiError(status, data || { status }));
  }
  return Promise.reject(error);
});
