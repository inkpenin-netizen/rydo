"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../../lib/api";
import { Guard } from "../../../components/shell";
type Order = { id: string; externalOrderId: string; environment: string; status: string; captainId: string | null; failureReason: string | null };
export default function Page() { return <Guard permission="delivery.view"><Deliveries /></Guard>; }
function Deliveries() {
  const data = useQuery({ queryKey: ["app-deliveries"], queryFn: () => api<{ orders: Order[] }>("/admin/delivery"), refetchInterval: 10000 });
  return <section className="stack"><h1>App deliveries</h1><p>Recent partner bookings from the same database used by the Captain app.</p>{data.error && <p className="error" role="alert">{data.error.message}</p>}{data.isPending && <p>Loading deliveries…</p>}<div className="card" style={{ overflowX: "auto" }}><table><thead><tr><th>Booking</th><th>Environment</th><th>Captain</th><th>Status</th></tr></thead><tbody>{data.data?.orders.map(o => <tr key={o.id}><td>{o.externalOrderId}<br />{o.id}</td><td>{o.environment}</td><td>{o.captainId || "Unassigned"}</td><td>{o.status}<br />{o.failureReason}</td></tr>)}</tbody></table>{data.data?.orders.length === 0 && <p>No bookings yet.</p>}</div></section>;
}
