"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Admin } from "../../../lib/api";
import { Guard, ErrorMessage } from "../../../components/shell";

type Captain = {
  id: string;
  name: string;
  phone: string;
  city: string;
  createdAt: string;
  vehicle: { plate?: string; model?: string };
  approval: {
    status: string;
    version: number;
    reason?: string;
    reviewedAt?: string;
  };
};

function Captains() {
  const client = useQueryClient();
  const [status, setStatus] = useState("pending");
  const [selected, setSelected] = useState<Captain | null>(null);
  const [reason, setReason] = useState("");
  const me = useQuery<Admin>({ queryKey: ["me"] });
  const captains = useQuery({
    queryKey: ["captains", status],
    queryFn: () => api<Captain[]>(`/captains?status=${status}`),
    refetchInterval: 15000,
  });
  const review = useMutation({
    mutationFn: (decision: "approved" | "rejected") =>
      api(`/captains/${selected!.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          status: decision,
          reason,
          version: selected!.approval.version,
        }),
      }),
    onSuccess: () => {
      setSelected(null);
      setReason("");
      client.invalidateQueries({ queryKey: ["captains"] });
    },
  });
  return (
    <div className="stack">
      <h1>Captain approvals</h1>
      <div className="row">
        <label htmlFor="captain-status">Status</label>
        <select
          id="captain-status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="all">All</option>
        </select>
        <button className="btn" onClick={() => captains.refetch()}>
          Refresh
        </button>
      </div>
      <ErrorMessage error={captains.error} />
      {captains.isPending && <p role="status">Loading captains…</p>}
      {captains.data?.length === 0 && <p>No captains in this status.</p>}
      {captains.data?.map((captain) => (
        <article className="card stack" key={captain.id}>
          <h2>{captain.name || "New captain"}</h2>
          <p>
            {captain.phone} · {captain.city || "City pending"}
          </p>
          <p>
            Vehicle {captain.vehicle?.plate || "pending"}{" "}
            {captain.vehicle?.model}
          </p>
          <p>Approval {captain.approval.status}</p>
          {captain.approval.reason && <p>{captain.approval.reason}</p>}
          {captain.approval.status === "pending" &&
            me.data?.permissions.includes("captains.approve") && (
              <button
                className="btn"
                onClick={() => {
                  setSelected(captain);
                  setReason("");
                  review.reset();
                }}
              >
                Review captain
              </button>
            )}
        </article>
      ))}
      {selected && (
        <section className="card stack" aria-label="Review captain">
          <h2>Review {selected.name || selected.phone}</h2>
          <label>
            Review reason
            <textarea
              value={reason}
              maxLength={1000}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <ErrorMessage error={review.error} />
          <div className="row">
            <button
              className="btn"
              disabled={review.isPending || reason.trim().length < 3}
              onClick={() => review.mutate("approved")}
            >
              Approve
            </button>
            <button
              className="btn"
              disabled={review.isPending || reason.trim().length < 3}
              onClick={() => review.mutate("rejected")}
            >
              Reject
            </button>
            <button
              className="btn"
              disabled={review.isPending}
              onClick={() => setSelected(null)}
            >
              Cancel
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
export default function Page() {
  return (
    <Guard permission="captains.view">
      <Captains />
    </Guard>
  );
}
