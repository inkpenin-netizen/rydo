"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Admin } from "../../../lib/api";
import { Guard } from "../../../components/shell";
type Ticket = { id: string; captainId: string; subject: string; message: string; status: string };
export default function Page() { return <Guard permission="support.view"><Support /></Guard>; }
function Support() {
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<Admin>("/auth/me") });
  const data = useQuery({ queryKey: ["app-support"], queryFn: () => api<Ticket[]>("/admin/captain-support") });
  const update = useMutation({ mutationFn: ({ id, status }: { id: string; status: string }) => api(`/admin/captain-support/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }), onSuccess: () => client.invalidateQueries({ queryKey: ["app-support"] }) });
  return <section className="stack"><h1>App support</h1>{(data.error || update.error) && <p role="alert" className="error">{data.error?.message || update.error?.message}</p>}{data.isPending && <p>Loading tickets…</p>}{data.data?.length === 0 && <p>No support tickets yet.</p>}{data.data?.map(t => <article className="card stack" key={t.id}><h2>{t.subject}</h2><p>{t.message}</p><p>Captain: {t.captainId}</p><label>Status <select value={t.status} disabled={update.isPending || !me.data?.permissions.includes("support.manage")} onChange={e => update.mutate({ id: t.id, status: e.target.value })}>{["open", "in_progress", "resolved", "closed"].map(s => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}</select></label></article>)}</section>;
}
