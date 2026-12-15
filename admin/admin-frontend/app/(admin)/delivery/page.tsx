"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Admin } from "../../../lib/api";
import { Guard } from "../../../components/shell";
import { CreateAppOrder } from "../../../features/create-app-order";

type Order = { id: string; externalOrderId: string; environment: string; status: string; captainId: string | null; failureReason: string | null };
type Dispatch = { environment: string; radiusEnabled: boolean; radiusMeters: number };
export default function Page() { return <Guard permission="delivery.view"><Deliveries /></Guard>; }

function RadiusForm({ settings, canManage }: { settings: Dispatch; canManage: boolean }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<{ enabled: boolean; meters: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const enabled = draft?.enabled ?? settings.radiusEnabled;
  const meters = draft?.meters ?? String(settings.radiusMeters);
  const save = useMutation({
    mutationFn: () => api<Dispatch>(`/admin/delivery/dispatch/${settings.environment}`, {
      method: "PUT", body: JSON.stringify({ radiusEnabled: enabled, radiusMeters: Number(meters) }),
    }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["app-deliveries"] });
      setDraft(null); setSaved(true);
    },
  });
  return <form className="card stack" onSubmit={event => { event.preventDefault(); setSaved(false); save.mutate(); }}>
    <h3>{settings.environment === "live" ? "Live deliveries" : "Test deliveries"}</h3>
    <p>Saved: {settings.radiusEnabled ? `Within ${settings.radiusMeters / 1000} km of pickup` : "Distance filter off"}</p>
    <fieldset disabled={!canManage || save.isPending} className="stack">
      <label><input type="checkbox" checked={enabled} onChange={event => { setSaved(false); setDraft({ enabled: event.target.checked, meters }); }} /> Only offer orders to nearby riders</label>
      <label>Pickup radius (metres)
        <input aria-label={`${settings.environment} pickup radius in metres`} type="number" required min="100" max="100000" step="1" value={meters}
          onChange={event => { setSaved(false); setDraft({ enabled, meters: event.target.value }); }} />
      </label>
      <p>{enabled ? `${Number(meters) / 1000} km straight-line distance. Fresh GPS with accuracy within 200 metres is required.` : "All otherwise eligible online riders with fresh GPS can see new orders, regardless of distance. Location access is still required."}</p>
      {canManage && <button type="submit" disabled={save.isPending}>{save.isPending ? "Saving..." : "Save radius settings"}</button>}
    </fieldset>
    {save.error && <p className="error" role="alert">{save.error.message}</p>}
    {saved && <p role="status">Radius settings saved.</p>}
  </form>;
}

function Deliveries() {
  const data = useQuery({ queryKey: ["app-deliveries"], queryFn: () => api<{ orders: Order[]; dispatch: Dispatch[] }>("/admin/delivery"), refetchInterval: 10000 });
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<Admin>("/auth/me") });
  const canManage = !!me.data && (me.data.superAdmin || me.data.permissions.includes("delivery.manage"));
  return <section className="stack">
    <h1>App deliveries</h1>
    <p>Recent partner bookings from the same database used by the Rider app.</p>
    <p>To receive an order on your phone: sign in with an approved rider account, enable GPS, go online, and stay within the pickup radius. Manually created sandbox orders appear only when the backend rider environment is test; seeded demo history stays separate.</p>
    {canManage && <CreateAppOrder />}
    {data.error && <p className="error" role="alert">{data.error.message}</p>}
    {data.isPending && <p>Loading deliveries...</p>}
    <h2>Rider pickup radius</h2>
    <p>Default: 5,000 metres (5 km). Changes apply to new offers and acceptance; assigned deliveries continue. Test and live settings are separate.</p>
    {data.data?.dispatch.map(settings => <RadiusForm key={settings.environment} settings={settings} canManage={canManage} />)}
    <div className="card" style={{ overflowX: "auto" }}><table><thead><tr><th>Booking</th><th>Environment</th><th>Rider</th><th>Status</th></tr></thead><tbody>{data.data?.orders.map(o => <tr key={o.id}><td>{o.externalOrderId}<br />{o.id}</td><td>{o.environment}</td><td>{o.captainId || "Unassigned"}</td><td>{o.status}<br />{o.failureReason}</td></tr>)}</tbody></table>{data.data?.orders.length === 0 && <p>No bookings yet.</p>}</div>
  </section>;
}
