import axios from "axios";
import { session } from "./session";

const API_BASE_URL =
  import.meta.env["VITE_API_BASE_URL"] ?? "https://hhms-api.runasp.net/api/v1";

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

  return Promise.reject(error);
});
