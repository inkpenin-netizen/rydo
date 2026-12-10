"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api } from "../../../lib/api";
import { ErrorMessage } from "../../../components/shell";
type Session = {
  id: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
};
export default function Page() {
  const router = useRouter(),
    client = useQueryClient(),
    sessions = useQuery({
      queryKey: ["sessions"],
      queryFn: () => api<Session[]>("/auth/sessions"),
    });
  const done = () => {
    client.clear();
    router.replace("/login");
  };
  const logout = useMutation({
    mutationFn: () => api("/auth/logout-all", { method: "POST", body: "{}" }),
    onSuccess: done,
  });
  const change = useMutation({
    mutationFn: (body: { currentPassword: string; password: string }) =>
      api("/auth/change-password", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: done,
  });
  return (
    <div className="stack">
      <div>
        <h1>My account</h1>
        <p className="muted">Manage your password and active sessions.</p>
      </div>
      <div className="two-col">
        <section className="card stack">
          <h2>Change password</h2>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              change.mutate({
                currentPassword: String(form.get("currentPassword")),
                password: String(form.get("password")),
              });
            }}
          >
            <label>
              Current password
              <input
                type="password"
                name="currentPassword"
                autoComplete="current-password"
                required
              />
            </label>
            <label>
              New password
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={72}
                required
              />
            </label>
            <p className="muted">
              Changing your password signs you out on all devices.
            </p>
            <ErrorMessage error={change.error} />
            <button className="btn" disabled={change.isPending}>
              Change password
            </button>
          </form>
        </section>
        <section className="card stack">
          <h2>Active sessions</h2>
          <ErrorMessage error={sessions.error} />
          {sessions.isPending ? (
            <div className="skeleton" />
          ) : (
            sessions.data?.map((s) => (
              <div
                key={s.id}
                style={{
                  borderBottom: "1px solid #edf2f5",
                  paddingBottom: 14,
                  overflowWrap: "anywhere",
                }}
              >
                <strong>{s.userAgent || "Unknown browser"}</strong>
                <div className="muted">
                  Started{" "}
                  {new Date(s.createdAt).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  IST
                </div>
              </div>
            ))
          )}
          <ErrorMessage error={logout.error} />
          <button
            className="btn secondary"
            disabled={logout.isPending}
            onClick={() => {
              if (window.confirm("Sign out of every active session?"))
                logout.mutate();
            }}
          >
            Sign out of all devices
          </button>
        </section>
      </div>
    </div>
  );
}
