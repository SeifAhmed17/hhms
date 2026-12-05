import Cookies from "js-cookie";
import type { AuthUser } from "@/api/types";

const TOKEN_KEY = "hhms.token";
const USER_KEY = "hhms.user";

export const session = {
  getToken(): string | null {
    if (typeof window === "undefined") return null;
    const token = Cookies.get(TOKEN_KEY);
    if (token) {
      localStorage.removeItem(TOKEN_KEY);
      return token;
    }

    const legacyToken = localStorage.getItem(TOKEN_KEY);
    if (!legacyToken) return null;
    Cookies.set(TOKEN_KEY, legacyToken, {
      path: "/",
      sameSite: "lax",
      secure: window.location.protocol === "https:",
    });
    localStorage.removeItem(TOKEN_KEY);
    return legacyToken;
  },
  getUser(): AuthUser | null {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  },
  set(token: string, user: AuthUser, expiresAt?: string) {
    Cookies.set(TOKEN_KEY, token, {
      expires: expiresAt ? new Date(expiresAt) : undefined,
      path: "/",
      sameSite: "lax",
      secure: window.location.protocol === "https:",
    });
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  setUser(user: AuthUser) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    Cookies.remove(TOKEN_KEY, { path: "/" });
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};
