import { handleDemoRequest, isDemoActive } from "./mock-backend";

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

const TOKEN_KEY = "hackjudge_token";

export const tokenStore = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY)),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  status: number;
  detail: unknown;
  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

function on401() {
  tokenStore.clear();
  if (typeof window !== "undefined" && !location.pathname.startsWith("/login")) {
    location.assign("/login");
  }
}

export async function api<T = unknown>(
  path: string,
  opts: { method?: string; body?: unknown; auth?: boolean; signal?: AbortSignal } = {},
): Promise<T> {
  const { method = "GET", body, auth = true, signal } = opts;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const t = tokenStore.get();
    if (t) headers["Authorization"] = `Bearer ${t}`;
  }

  let res: Response;
  try {
    const token = auth ? tokenStore.get() : null;
    const demo = isDemoActive(token) || isDemoActive(tokenStore.get());
    // Always try the mock backend first — this app has no real API server.
    const mocked = await handleDemoRequest(path, method, body);
    if (mocked) {
      res = mocked;
    } else if (demo) {
      throw new ApiError(404, `Demo mode: ${method} ${path} is not mocked.`);
    } else {
      res = await fetch(`${BASE}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal,
      });
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.", err);
  }

  const isJson = res.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await res.json().catch(() => null) : await res.text().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && auth) on401();
    const message =
      (data && typeof data === "object" && ("detail" in data || "message" in data)
        ? ((data as { detail?: string; message?: string }).detail ??
          (data as { message?: string }).message)
        : null) ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, String(message), data);
  }
  return data as T;
}