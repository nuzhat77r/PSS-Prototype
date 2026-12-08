// Fetch wrapper for the FFP API (pss_ffp/backend). Calls go to /api/v1 on the screen's own port; the Vite proxy
// forwards them to the API (port 8082). Calls carry the signed-in admin's token (kept for this browser tab).
const BASE = (import.meta.env.VITE_FFP_API_URL || "/api/v1").replace(/\/$/, "");
const TOKEN_KEY = "ffp_token";
let onSignedOut = () => {};

export const session = {
  token: () => sessionStorage.getItem(TOKEN_KEY),
  set: t => (t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY)),
  /** Called when the API answers 401 (session expired or account disabled). */
  onSignedOut: fn => { onSignedOut = fn; },
};

export class ApiError extends Error {
  constructor(status, message) { super(message); this.name = "ApiError"; this.status = status; }
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      // X-FFP-Session, not Authorization: in Wi-Fi mode the browser's shared Basic sign-in uses Authorization.
      headers: { Accept: "application/json", ...(session.token() ? { "X-FFP-Session": session.token() } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new ApiError(0, `Cannot reach the FFP API (${e.message}). Is it running?`);
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* plain-text error page */ }
  if (res.status === 401 && path !== "/auth/login") { session.set(null); onSignedOut(data?.message); }
  if (!res.ok) {
    const detail = data?.message ?? data?.detail;
    const msg = typeof detail === "string" ? detail
      : Array.isArray(detail) ? detail.map(d => `${(d.loc || []).slice(1).join(".")}: ${d.msg}`).join("; ")
      : res.status === 502 || res.status === 504 || res.status === 500 && !data ? "The FFP API isn't running (start it with start-all.bat)"
      : `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return data;
}

export const api = {
  request,
  get: path => request("GET", path),
  post: (path, body) => request("POST", path, body),
  put: (path, body) => request("PUT", path, body),
  patch: (path, body) => request("PATCH", path, body),
  del: path => request("DELETE", path),
};
