"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api, type Admin } from "../lib/api";
import { ErrorMessage } from "../components/shell";

type Rider = { id: string; online: boolean; active: boolean; kyc: { status?: string } };
type Order = { id: string; externalOrderId: string; status: string; environment: string; captainId: string | null };
export function OperationsDashboard() {
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<Admin>("/auth/me") });
  const can = (permission: string) => !!me.data && (me.data.superAdmin || me.data.permissions.includes(permission));
  const riders = useQuery({
    queryKey: ["operations-riders"], enabled: can("captains.view"),
    queryFn: async () => {
      const first = await api<{ rows: Rider[]; total: number }>("/admin/captains?page=1");
      const rows = [...first.rows];
      for (let page = 2; rows.length < first.total; page++) {
        const next = await api<{ rows: Rider[]; total: number }>(`/admin/captains?page=${page}`);
        if (!next.rows.length) break;
        rows.push(...next.rows);
      }
      return { rows, total: first.total };
    }, refetchInterval: 30000,
  });
  const deliveries = useQuery({
    queryKey: ["operations-deliveries"], enabled: can("delivery.view"),
    queryFn: () => api<{ orders: Order[] }>("/admin/delivery"), refetchInterval: 10000,
  });
  const orders = deliveries.data?.orders.filter(order => order.environment === "live" && !order.externalOrderId.startsWith("demo:"));
  const stats = [
    { label: "Registered riders", value: riders.data?.total, href: "/captains" },
    { label: "Online riders", value: riders.data?.rows.filter(rider => rider.active && rider.online).length, href: "/captains" },
    { label: "Pending KYC reviews", value: riders.data?.rows.filter(rider => rider.kyc.status === "submitted").length, href: "/captains" },
    { label: "Recent live deliveries", value: orders?.length, href: "/delivery" },
    { label: "Active in recent deliveries", value: orders?.filter(order => ["requested", "accepted", "at_pickup", "picked_up", "at_delivery", "return_requested"].includes(order.status)).length, href: "/delivery" },
    { label: "Completed in recent deliveries", value: orders?.filter(order => order.status === "delivered").length, href: "/delivery" },
  ];
  return <section className="stack">
    <div><h1>Operations dashboard</h1><p>Registered riders and live deliveries from your backend.</p></div>
    <ErrorMessage error={riders.error} /><ErrorMessage error={deliveries.error} />
    <div className="stats">{stats.map(stat => <Link className="card stat" href={stat.href} key={stat.label}>
      <span className="muted">{stat.label}</span><strong>{stat.value ?? "—"}</strong>
    </Link>)}</div>
    <section className="card stack"><h2>Recent live deliveries</h2>
      <p className="muted">Live orders from the latest 50 backend deliveries. Test orders are excluded. A dash means data is loading, unavailable, or outside your permissions.</p>
      {deliveries.isFetching && !deliveries.data && <p>Loading deliveries…</p>}
      {orders?.length === 0 && <p>No live deliveries yet.</p>}
      {!!orders?.length && <div style={{ overflowX: "auto" }}><table><thead><tr><th>Order</th><th>Status</th><th>Rider</th></tr></thead>
        <tbody>{orders.map(order => <tr key={order.id}><td>{order.externalOrderId}</td><td>{order.status.replaceAll("_", " ")}</td><td>{order.captainId ?? "Unassigned"}</td></tr>)}</tbody></table></div>}
      <div className="row"><Link className="btn" href="/delivery">View deliveries</Link><Link className="btn secondary" href="/captains">View riders</Link></div>
    </section>
  </section>;
}
