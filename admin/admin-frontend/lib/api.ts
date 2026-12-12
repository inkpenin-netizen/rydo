export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export const API_BASE =
  typeof window === "undefined"
    ? (process.env.NEXT_PUBLIC_API_URL ?? "https://rydo-k9sq.onrender.com")
    : "";
let refresh: Promise<void> | undefined;
export async function api<T>(
  path: string,
  init: RequestInit = {},
  retry = true,
): Promise<T> {
  const response = await fetch(`${API_BASE}/api${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...init.headers,
    },
    signal: init.signal ?? AbortSignal.timeout(15000),
  });
  if (
    response.status === 401 &&
    retry &&
    !["/auth/login", "/auth/refresh", "/auth/logout"].includes(path)
  ) {
    refresh ??= api("/auth/refresh", { method: "POST", body: "{}" }, false)
      .then(() => {})
      .finally(() => {
        refresh = undefined;
      });
    try {
      await refresh;
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 401 &&
        typeof window !== "undefined"
      )
        window.dispatchEvent(new Event("pickus-session-expired"));
      throw error;
    }
    return api<T>(path, init, false);
  }
  const body = await response
    .json()
    .catch(() => ({ error: "Unexpected server response" }));
  if (!response.ok)
    throw new ApiError(body.error ?? "Request failed", response.status);
  return body as T;
}
export type Role = { id: string; name: string; permissions: string[] };
export type Admin = {
  id: string;
  name: string;
  email: string;
  active: boolean;
  superAdmin: boolean;
  roles: Role[];
  permissions: string[];
};
