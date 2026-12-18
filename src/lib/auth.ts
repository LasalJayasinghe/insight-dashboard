import apiClient from "@/services/apiClient";

/** Fired on sign-in and sign-out so cached data from one session never shows in the next. */
export const SESSION_CHANGED_EVENT = "alertme:session-changed";

export function notifySessionChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
}

export function isAuthenticated(): boolean {
  if (typeof window === "undefined") return false;
  const token = localStorage.getItem("token");
  if (token === null) return false;
  return !!token;
}

/**
 * Signs out on the server first (revokes the refresh token, so a copy of it stops working), then
 * clears this browser. The server call is best-effort and short: signing out must never hang or fail.
 */
export async function logout() {
  if (typeof window === "undefined") return;

  if (localStorage.getItem("token")) {
    try {
      await apiClient.post("/auth/logout", null, { timeout: 3000 });
    } catch {
      // Offline or token already expired: the refresh token still expires on its own (7 days).
    }
  }

  localStorage.removeItem("token");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("firstName");
  localStorage.removeItem("lastName");
  notifySessionChanged();
}

export const getToken = () => {
  return localStorage.getItem("token");
};
