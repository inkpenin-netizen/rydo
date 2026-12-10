"use client";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Calculator, Plus, Edit3 } from "lucide-react";
import { api, type Admin } from "../../lib/api";
import { useWorkspace, money, type Row } from "../../lib/demo";
import { ErrorMessage } from "../../components/shell";
import { Loading, Status, RecordLink } from "./ui";
import { Editor } from "./editor";
export function PricingPage() {
  const q = useWorkspace(),
    me = useQuery<Admin>({ queryKey: ["me"] }),
    [ruleId, setRule] = useState(""),
    [distance, setDistance] = useState(5),
    [waiting, setWaiting] = useState(0),
    [night, setNight] = useState(false),
    [editing, setEditing] = useState<Row | null | undefined>(undefined);
  const calc = useMutation({
    mutationFn: () =>
      api<Record<string, number>>("/demo/pricing/calculate", {
        method: "POST",
        body: JSON.stringify({
          ruleId: ruleId || q.data?.modules.pricing[0]?.id,
          distanceKm: distance,
          waitingMinutes: waiting,
          night,
        }),
      }),
  });
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorMessage error={q.error} />;
  const module = q.data.catalog.find((m) => m.key === "pricing")!;
  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <span className="eyebrow">Finance</span>
          <h1>Delivery pricing</h1>
          <p className="muted">
            Configure sandbox pricing and calculate a transparent delivery
            quote.
          </p>
        </div>
        {me.data?.permissions.includes("demo.manage") && (
          <button className="btn" onClick={() => setEditing(null)}>
            <Plus size={16} />
            Add pricing rule
          </button>
        )}
      </header>
      <div className="two-col">
        <section className="stack">
          {q.data.modules.pricing.map((r) => (
            <article className="card stack" key={r.id}>
              <div className="row between">
                <div>
                  <RecordLink module="pricing" id={r.id}>
                    {r.name}
                  </RecordLink>
                  <p className="muted">
                    {r.city} · Version {Number(r.fields.version ?? 1)}
                  </p>
                </div>
                <Status value={r.status} />
              </div>
              <dl className="detail-grid">
                <div>
                  <dt>Base fee</dt>
                  <dd>
                    {money(r.fields.baseFee)} / first{" "}
                    {Number(r.fields.baseDistanceKm)} km
                  </dd>
                </div>
                <div>
                  <dt>Additional distance</dt>
                  <dd>{money(r.fields.perKm)} / km</dd>
                </div>
                <div>
                  <dt>Minimum charge</dt>
                  <dd>{money(r.fields.minimumFee)}</dd>
                </div>
                <div>
                  <dt>Platform commission</dt>
                  <dd>{Number(r.fields.commissionPercent)}%</dd>
                </div>
              </dl>
              {me.data?.permissions.includes("demo.manage") && (
                <button className="btn secondary" onClick={() => setEditing(r)}>
                  <Edit3 size={16} />
                  Edit pricing
                </button>
              )}
            </article>
          ))}
        </section>
        <aside className="card stack price-calculator">
          <h2>
            <Calculator size={20} />
            Live pricing calculator
          </h2>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              calc.mutate();
            }}
          >
            <label>
              Pricing rule
              <select
                value={ruleId || q.data.modules.pricing[0]?.id}
                onChange={(e) => {
                  setRule(e.target.value);
                  calc.reset();
                }}
              >
                {q.data.modules.pricing.map((r) => (
                  <option value={r.id} key={r.id}>
                    {r.name} ({r.status})
                  </option>
                ))}
              </select>
            </label>
            <div className="editor-grid">
              <label>
                Distance (km)
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={1000}
                  value={distance}
                  onChange={(e) => {
                    setDistance(Number(e.target.value));
                    calc.reset();
                  }}
                  required
                />
              </label>
              <label>
                Waiting (minutes)
                <input
                  type="number"
                  min={0}
                  max={1440}
                  value={waiting}
                  onChange={(e) => {
                    setWaiting(Number(e.target.value));
                    calc.reset();
                  }}
                  required
                />
              </label>
            </div>
            <label className="permission">
              <input
                type="checkbox"
                checked={night}
                style={{ width: 18 }}
                onChange={(e) => {
                  setNight(e.target.checked);
                  calc.reset();
                }}
              />
              Night delivery surcharge
            </label>
            <button className="btn" disabled={calc.isPending}>
              Calculate quote
            </button>
          </form>
          <ErrorMessage error={calc.error} />
          {calc.data && (
            <div className="quote-breakdown">
              {[
                ["baseFee", "Base charge"],
                ["distanceCharge", "Additional distance"],
                ["waitingCharge", "Waiting charge"],
                ["nightCharge", "Night surcharge"],
              ].map(([key, label]) => (
                <div className="row between" key={key}>
                  <span>{label}</span>
                  <strong>{money(calc.data![key])}</strong>
                </div>
              ))}
              <div className="quote-total">
                <span>Estimated delivery fee</span>
                <strong>{money(calc.data.total)}</strong>
              </div>
              <div className="row between">
                <span>Captain share</span>
                <strong>{money(calc.data.captainEarning)}</strong>
              </div>
              <div className="row between muted">
                <span>Platform commission</span>
                <span>{money(calc.data.commission)}</span>
              </div>
            </div>
          )}
          <p className="notice">
            Currency calculations use integer paise. Existing demo orders retain
            their fee snapshot when pricing is edited.
          </p>
        </aside>
      </div>
      {editing !== undefined && (
        <Editor
          module={module}
          row={editing ?? undefined}
          onClose={() => setEditing(undefined)}
        />
      )}
    </div>
  );
}
