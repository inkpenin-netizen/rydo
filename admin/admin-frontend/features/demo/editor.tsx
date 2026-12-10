"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import {
  type Module,
  type Row,
  type Scalar,
  useWorkspace,
  money,
} from "../../lib/demo";
import { ErrorMessage } from "../../components/shell";
import { Modal } from "./ui";
export function Editor({
  module,
  row,
  onClose,
}: {
  module: Module;
  row?: Row;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const values: Record<string, Scalar> = {};
  for (const f of module.fields) {
    const value =
      f.key === "name"
        ? row?.name
        : f.key === "city"
          ? row?.city
          : row?.fields[f.key];
    values[f.key] =
      f.type === "money"
        ? Number(value ?? 0) / 100
        : (value ??
          (f.type === "checkbox"
            ? false
            : f.type === "select"
              ? (f.options?.[0] ?? "")
              : f.type === "number"
                ? (f.min ?? 0)
                : ""));
  }
  const [form, setForm] = useState(values);
  const save = useMutation({
    mutationFn: () => {
      const result = { ...form };
      for (const f of module.fields) {
        if (f.type === "money")
          result[f.key] = Math.round(Number(form[f.key]) * 100);
        if (f.type === "number") result[f.key] = Number(form[f.key]);
      }
      return api(`/demo/${module.key}/records${row ? `/${row.id}` : ""}`, {
        method: row ? "PATCH" : "POST",
        body: JSON.stringify({ values: result }),
      });
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["demo-workspace"] });
      client.invalidateQueries({ queryKey: ["demo-analytics"] });
      onClose();
    },
  });
  return (
    <Modal
      title={`${row ? "Edit" : "Add"} ${module.singular.toLowerCase()}`}
      onClose={onClose}
      wide
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="editor-grid">
          {module.fields.map((f) => (
            <label
              key={f.key}
              className={f.type === "textarea" ? "span-two" : ""}
            >
              {f.label}
              {f.type === "select" ? (
                <select
                  value={String(form[f.key])}
                  onChange={(e) =>
                    setForm({ ...form, [f.key]: e.target.value })
                  }
                >
                  {f.options?.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : f.type === "textarea" ? (
                <textarea
                  rows={f.key === "content" ? 12 : 4}
                  value={String(form[f.key])}
                  maxLength={10000}
                  required={f.required}
                  onChange={(e) =>
                    setForm({ ...form, [f.key]: e.target.value })
                  }
                />
              ) : f.type === "checkbox" ? (
                <input
                  type="checkbox"
                  style={{ width: 20 }}
                  checked={Boolean(form[f.key])}
                  onChange={(e) =>
                    setForm({ ...form, [f.key]: e.target.checked })
                  }
                />
              ) : (
                <input
                  type={
                    f.type === "money" || f.type === "number"
                      ? "number"
                      : f.type
                  }
                  value={String(form[f.key])}
                  step={
                    f.type === "money" || f.type === "number"
                      ? "0.01"
                      : undefined
                  }
                  min={
                    f.min !== undefined
                      ? f.type === "money"
                        ? f.min / 100
                        : f.min
                      : undefined
                  }
                  max={
                    f.max !== undefined
                      ? f.type === "money"
                        ? f.max / 100
                        : f.max
                      : undefined
                  }
                  required={f.required}
                  maxLength={1000}
                  onChange={(e) =>
                    setForm({ ...form, [f.key]: e.target.value })
                  }
                />
              )}
            </label>
          ))}
        </div>
        <ErrorMessage error={save.error} />
        <div className="modal-footer">
          <span className="muted">Changes apply to demo records only.</span>
          <button className="btn" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function ActionDialog({
  module,
  row,
  action,
  onClose,
}: {
  module: Module;
  row: Row;
  action: string;
  onClose: () => void;
}) {
  const client = useQueryClient(),
    data = useWorkspace(),
    [note, setNote] = useState(""),
    [targetId, setTarget] = useState(""),
    [proofCode, setProof] = useState(""),
    [confirmed, setConfirmed] = useState(false);
  const targetModule =
    action === "Assign shop"
      ? "shops"
      : action === "Assign captain"
        ? "captains"
        : null;
  const targets = targetModule
    ? (data.data?.modules[targetModule].filter(
        (r) =>
          r.city === row.city &&
          (targetModule === "shops"
            ? r.status === "ACTIVE"
            : r.status === "ONLINE" && r.fields.kycStatus === "APPROVED"),
      ) ?? [])
    : [];
  const verification =
    (action === "Advance order" &&
      ["ARRIVED_AT_PICKUP", "ARRIVED_AT_DROP"].includes(row.status)) ||
    action === "Complete return";
  const mutation = useMutation({
    mutationFn: () =>
      api(`/demo/${module.key}/records/${row.id}/action`, {
        method: "POST",
        body: JSON.stringify({
          action,
          note,
          ...(targetId ? { targetId } : {}),
          proofCode,
          confirmed,
        }),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["demo-workspace"] });
      client.invalidateQueries({ queryKey: ["demo-analytics"] });
      onClose();
    },
  });
  return (
    <Modal title={action} onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <p>
          <strong>{row.name}</strong>
          <br />
          <span className="muted">
            {row.id} · {row.city} · {row.status.replaceAll("_", " ")}
          </span>
        </p>
        {targetModule && (
          <label>
            {targetModule === "shops" ? "Medical shop" : "Eligible captain"}
            <select
              required
              value={targetId}
              onChange={(e) => setTarget(e.target.value)}
            >
              <option value="">
                Choose{" "}
                {targetModule === "shops"
                  ? "an active shop"
                  : "an available captain"}
              </option>
              {targets.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} · {r.id}
                </option>
              ))}
            </select>
            {!targets.length && (
              <small className="muted">
                No eligible {targetModule} in this city. Review availability and
                KYC first.
              </small>
            )}
          </label>
        )}
        {verification && (
          <>
            <p className="notice">
              Fictional verification code: <strong>123456</strong>. No SMS is
              sent.
            </p>
            <label>
              Demo verification code
              <input
                value={proofCode}
                onChange={(e) => setProof(e.target.value)}
                required
                inputMode="numeric"
              />
            </label>
            {row.status === "ARRIVED_AT_PICKUP" && (
              <label className="permission">
                <input
                  style={{ width: 18 }}
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                Fictional package seal is intact
              </label>
            )}
          </>
        )}
        <label>
          {action === "Reply"
            ? "Reply message"
            : action === "Assign agent"
              ? "Agent name"
              : action === "Assign responder"
                ? "Responder name"
                : "Reason / reference / notes"}
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            rows={3}
          />
        </label>
        <div className="notice">
          This updates demo data. No real notification, payment, verification or
          emergency request will be sent.
        </div>
        <ErrorMessage error={mutation.error} />
        <button className="btn" disabled={mutation.isPending}>
          {mutation.isPending ? "Applying…" : `Confirm ${action.toLowerCase()}`}
        </button>
      </form>
    </Modal>
  );
}
