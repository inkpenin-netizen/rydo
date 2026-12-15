"use client";
import { useQuery } from "@tanstack/react-query";
import { Users, ShieldCheck, MonitorCheck, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { api } from "../../lib/api";
import { Guard, ErrorMessage } from "../../components/shell";
type Dashboard = {
  activeAdmins: number;
  roles: number;
  sessions: number;
};
function Dashboard() {
  const query = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api<Dashboard>("/dashboard"),
  });
  return (
    <div className="stack">
      <div className="row between">
        <div>
          <h1>Workspace overview</h1>
          <p className="muted">Your administration and access overview.</p>
        </div>
      </div>
      <ErrorMessage error={query.error} />
      {query.isPending ? (
        <div className="stats">
          {[1, 2, 3].map((n) => (
            <div className="skeleton" key={n} />
          ))}
        </div>
      ) : (
        query.data && (
          <>
            <div className="stats">
              {[
                {
                  label: "Active administrators",
                  value: query.data.activeAdmins,
                  icon: Users,
                },
                {
                  label: "Custom roles",
                  value: query.data.roles,
                  icon: ShieldCheck,
                },
                {
                  label: "Active sessions",
                  value: query.data.sessions,
                  icon: MonitorCheck,
                },
              ].map((s) => (
                <div className="card stat" key={s.label}>
                  <div className="row between">
                    <span className="muted">{s.label}</span>
                    <span className="icon">
                      <s.icon size={19} />
                    </span>
                  </div>
                  <strong>{s.value}</strong>
                </div>
              ))}
            </div>
            <div className="two-col">
              <section className="card stack">
                <h2>Build a secure workspace</h2>
                <p className="muted">
                  Create roles with the minimum access your team needs, then
                  assign those roles when adding administrators.
                </p>
                <Link className="btn secondary" href="/account">
                  Review your sessions <ArrowUpRight size={16} />
                </Link>
              </section>
            </div>
          </>
        )
      )}
    </div>
  );
}
export default function Page() {
  return (
    <Guard permission="dashboard.view">
      <Dashboard />
    </Guard>
  );
}
