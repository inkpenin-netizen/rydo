"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, downloadCaptainDocument, type Admin } from "../../../lib/api";
import { Guard } from "../../../components/shell";

type Captain = { id: string; name: string; phone: string; email: string; city: string; active: boolean; online: boolean; kyc: Record<string, string>; vehicle: Record<string, string> };
export default function Page() { return <Guard permission="captains.view"><Captains /></Guard>; }
function Captains() {
  const client = useQueryClient();
  const [page, setPage] = useState(1), [error, setError] = useState("");
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<Admin>("/auth/me") });
  const data = useQuery({ queryKey: ["app-riders", page], queryFn: () => api<{ rows: Captain[]; total: number }>(`/admin/captains?page=${page}`) });
  const update = useMutation({ mutationFn: ({ id, ...body }: { id: string; active?: boolean; kycStatus?: string }) => api(`/admin/captains/${id}`, { method: "PATCH", body: JSON.stringify(body) }), onSuccess: () => client.invalidateQueries({ queryKey: ["app-riders"] }) });
  const canManage = !!me.data?.permissions.includes("captains.manage");
  return <section className="stack"><h1>App riders</h1><p>Accounts registered in the Rider app. Review all documents before approving KYC.</p>
    {(data.error || update.error || error) && <p role="alert" className="error">{data.error?.message || update.error?.message || error}</p>}
    {data.isPending && <p>Loading riders…</p>}
    <div className="card" style={{ overflowX: "auto" }}><table><thead><tr><th>Rider</th><th>City / vehicle</th><th>Status</th><th>Documents</th><th>Actions</th></tr></thead><tbody>
      {data.data?.rows.map(c => <tr key={c.id}><td>{c.name || "Registration in progress"}<br /><a href={'tel:' + c.phone}>{c.phone}</a><br /><a href={'mailto:' + c.email}>{c.email}</a></td><td>{c.city}<br />{c.vehicle.plate || "No vehicle"}</td><td>{c.active ? c.online ? "Online" : "Offline" : "Inactive"}<br />KYC: {c.kyc.status || "Not submitted"}</td><td>{canManage && ["identityId", "licenceId", "vehicleRcId", "selfieId"].map(key => c.kyc[key] && <button className="btn" key={key} onClick={async () => { try { await downloadCaptainDocument(c.id, c.kyc[key]); } catch (e) { setError((e as Error).message); } }}>{({ identityId: "Identity", licenceId: "Licence", vehicleRcId: "RC", selfieId: "Selfie" } as Record<string,string>)[key]}</button>)}</td><td>{canManage && <><button className="btn" disabled={update.isPending || c.kyc.status !== "submitted"} onClick={() => update.mutate({ id: c.id, kycStatus: "approved" })}>Approve KYC</button><button className="btn" disabled={update.isPending} onClick={() => update.mutate({ id: c.id, kycStatus: "rejected" })}>Reject KYC</button><button className="btn" disabled={update.isPending} onClick={() => update.mutate({ id: c.id, active: !c.active })}>{c.active ? "Deactivate" : "Activate"}</button></>}</td></tr>)}
    </tbody></table>{data.data?.rows.length === 0 && <p>No app riders yet.</p>}</div>
    <div><button className="btn" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button> Page {page} <button className="btn" disabled={!data.data || page * 50 >= data.data.total} onClick={() => setPage(page + 1)}>Next</button></div>
  </section>;
}
