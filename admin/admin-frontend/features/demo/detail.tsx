"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  ArrowLeft,
  Edit3,
  Clock,
  FileCheck,
  Download,
  ShieldCheck,
  MessageSquare,
  CheckCircle2,
} from "lucide-react";
import { type Admin } from "../../lib/api";
import {
  useWorkspace,
  cell,
  money,
  time,
  pretty,
  exportRows,
  type Row,
} from "../../lib/demo";
import { ErrorMessage } from "../../components/shell";
import { Status, RecordLink, Modal, Loading } from "./ui";
import { Editor, ActionDialog } from "./editor";
import { availableActions } from "./actions";
export function DetailPage({
  moduleKey,
  id,
}: {
  moduleKey: string;
  id: string;
}) {
  const query = useWorkspace(),
    me = useQuery<Admin>({ queryKey: ["me"] }),
    [tab, setTab] = useState("Overview"),
    [editing, setEditing] = useState(false),
    [action, setAction] = useState(""),
    [document, setDocument] = useState<Row["documents"][number] | null>(null);
  const data = query.data,
    module = data?.catalog.find((m) => m.key === moduleKey),
    row = data?.modules[moduleKey]?.find((r) => r.id === id);
  if (query.isPending) return <Loading />;
  if (!row || !module || !data)
    return (
      <div className="card">
        <h1>Record not found</h1>
        <ErrorMessage error={query.error} />
        <Link href={`/demo/${moduleKey}`} className="btn secondary">
          Back to list
        </Link>
      </div>
    );
  const canManage = me.data?.permissions.includes("demo.manage");
  const tabs =
    moduleKey === "captains"
      ? [
          "Overview",
          "KYC documents",
          "Vehicle",
          "Delivery history",
          "Earnings",
          "Bank & payouts",
          "Performance",
          "Activity",
        ]
      : moduleKey === "shops"
        ? ["Overview", "Orders", "Performance", "Activity"]
        : moduleKey === "orders"
          ? [
              "Overview",
              "Timeline",
              "Package & verification",
              "Payments",
              "Activity",
            ]
          : moduleKey === "support"
            ? ["Overview", "Conversation", "Activity"]
            : ["app-config", "legal"].includes(moduleKey)
              ? ["Overview", "Versions", "Activity"]
              : [
                  "Overview",
                  ...(row.documents.length ? ["Documents"] : []),
                  "Activity",
                ];
  const orders =
    moduleKey === "captains"
      ? data.modules.orders.filter((o) => o.fields.captainId === id)
      : moduleKey === "shops"
        ? data.modules.orders.filter((o) => o.fields.shopId === id)
        : data.modules.orders.filter((o) => o.id === row.fields.orderId);
  const earnings = data.modules.earnings.filter(
      (e) => e.fields.captainId === id,
    ),
    payouts = data.modules.settlements.filter((e) => e.fields.captainId === id);
  const related = (key: string, records: Row[]) => {
    const def = data.catalog.find((m) => m.key === key)!;
    return records.length ? (
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Reference</th>
              <th>Name</th>
              <th>Status</th>
              <th>Amount</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {records.slice(0, 60).map((r) => (
              <tr key={r.id}>
                <td>
                  <RecordLink module={key} id={r.id}>
                    {r.id}
                  </RecordLink>
                </td>
                <td>{r.name}</td>
                <td>
                  <Status value={r.status} />
                </td>
                <td>
                  {r.fields.amount !== undefined ? money(r.fields.amount) : "—"}
                </td>
                <td>{time(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button
          className="btn secondary"
          style={{ marginTop: 16 }}
          onClick={() => exportRows(def, records)}
        >
          <Download size={15} />
          Export all {records.length} records
        </button>
      </div>
    ) : (
      <p className="empty-state">No related demo records.</p>
    );
  };
  const timeline = (
    <ol className="timeline">
      {[...row.events].reverse().map((e, i) => (
        <li key={`${e.at}-${i}`}>
          <span className="timeline-dot">
            <CheckCircle2 size={15} />
          </span>
          <div>
            <div className="row between">
              <strong>{e.action}</strong>
              <time className="muted">{time(e.at)}</time>
            </div>
            <p>{e.note}</p>
            <small className="muted">{e.actor}</small>
          </div>
        </li>
      ))}
    </ol>
  );
  const documents = (
    <div className="document-grid">
      {row.documents.length ? (
        row.documents.map((d) => (
          <article className="document-card" key={d.reference}>
            <div className="document-art">
              <FileCheck size={34} />
              <span>FICTIONAL DOCUMENT</span>
            </div>
            <div className="stack" style={{ padding: 16, gap: 10 }}>
              <strong>{d.name}</strong>
              <Status value={d.status} />
              <small className="muted">
                Reference: {d.reference}
                <br />
                Expires: {d.expiry}
              </small>
              <button className="btn secondary" onClick={() => setDocument(d)}>
                Preview document
              </button>
            </div>
          </article>
        ))
      ) : (
        <p className="muted">
          No documents submitted. Uploading production identity documents is
          disabled in this demo.
        </p>
      )}
    </div>
  );
  const info = (keys: string[]) => (
    <dl className="detail-grid">
      {keys.map((key) => (
        <div key={key}>
          <dt>
            {module.fields.find((f) => f.key === key)?.label ?? pretty(key)}
          </dt>
          <dd>{cell(row, key)}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <div className="stack">
      <Link className="back-link" href={`/demo/${moduleKey}`}>
        <ArrowLeft size={16} />
        Back to {module.title.toLowerCase()}
      </Link>
      <header className="record-header card">
        <div className="row">
          <span className="profile-avatar">
            {row.name
              .split(" ")
              .slice(0, 2)
              .map((n) => n[0])
              .join("")}
          </span>
          <div>
            <span className="eyebrow">
              {row.id} · {row.city}
            </span>
            <h1>{row.name}</h1>
            <div className="row">
              <Status value={row.status} />
              <span className="muted">Created {time(row.createdAt)}</span>
            </div>
          </div>
        </div>
        <div className="row">
          {module.edit && canManage && (
            <button className="btn secondary" onClick={() => setEditing(true)}>
              <Edit3 size={16} />
              Edit details
            </button>
          )}
          <button
            className="btn secondary"
            onClick={() => exportRows(module, [row])}
          >
            <Download size={16} />
            Export
          </button>
        </div>
      </header>
      <div className="detail-layout">
        <section className="card">
          <div className="tabs" role="tablist">
            {tabs.map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                className={tab === t ? "active" : ""}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="tab-panel" role="tabpanel">
            {tab === "Overview" && (
              <div className="stack">
                <h2>{module.singular} information</h2>
                {info([
                  "id",
                  "city",
                  ...Object.keys(row.fields).filter(
                    (k) => k !== "content" && k !== "description",
                  ),
                ])}
                {row.fields.content && (
                  <article className="legal-content">
                    {String(row.fields.content)}
                  </article>
                )}
                {row.fields.description && (
                  <p className="description-text">
                    {String(row.fields.description)}
                  </p>
                )}
                {row.fields.orderId && (
                  <RecordLink module="orders" id={String(row.fields.orderId)}>
                    View related order
                  </RecordLink>
                )}
                {row.fields.captainId && (
                  <RecordLink
                    module="captains"
                    id={String(row.fields.captainId)}
                  >
                    View captain profile
                  </RecordLink>
                )}
                {orders.length > 0 &&
                  !["orders", "captains", "shops"].includes(moduleKey) &&
                  related("orders", orders)}
              </div>
            )}
            {["Activity", "Timeline", "Conversation"].includes(tab) && (
              <div className="stack">
                <h2>
                  {tab === "Conversation"
                    ? "Ticket conversation"
                    : tab === "Timeline"
                      ? "Order timeline"
                      : "Activity history"}
                </h2>
                {timeline}
                {tab === "Conversation" && canManage && (
                  <button className="btn" onClick={() => setAction("Reply")}>
                    <MessageSquare size={16} />
                    Reply to ticket
                  </button>
                )}
              </div>
            )}
            {["KYC documents", "Documents"].includes(tab) && (
              <div className="stack">
                <h2>Fictional document review</h2>
                <p className="notice">
                  These samples contain no real identity information. Document
                  review actions apply to the demo only.
                </p>
                {documents}
                {moduleKey === "captains" && (
                  <Link
                    className="btn secondary"
                    href={`/demo/kyc${data.modules.kyc.find((k) => k.fields.captainId === id) ? `/${data.modules.kyc.find((k) => k.fields.captainId === id)!.id}` : ""}`}
                  >
                    Open verification queue
                  </Link>
                )}
              </div>
            )}
            {tab === "Vehicle" && (
              <div className="stack">
                <h2>Vehicle information</h2>
                {info(["vehicle", "vehicleNumber", "zone"])}
                {documents}
              </div>
            )}
            {["Delivery history", "Orders"].includes(tab) && (
              <div className="stack">
                <h2>{orders.length} related orders</h2>
                {related("orders", orders)}
              </div>
            )}
            {tab === "Earnings" && (
              <div className="stack">
                <div className="mini-stats">
                  <div className="mini-stat">
                    <span>Lifetime earnings</span>
                    <strong>{money(row.fields.earnings)}</strong>
                  </div>
                  <div className="mini-stat">
                    <span>Delivery credits</span>
                    <strong>{earnings.length}</strong>
                  </div>
                </div>
                {related("earnings", earnings)}
              </div>
            )}
            {tab === "Bank & payouts" && (
              <div className="stack">
                <h2>Bank & settlements</h2>
                {info(["bankAccount", "bankVerified"])}
                {related("settlements", payouts)}
              </div>
            )}
            {tab === "Performance" && (
              <div className="stack">
                <h2>Performance summary</h2>
                {info(
                  moduleKey === "captains"
                    ? [
                        "deliveries",
                        "rating",
                        "acceptanceRate",
                        "completionRate",
                        "cancellationRate",
                      ]
                    : ["orders", "preparationMinutes", "acceptanceRate"],
                )}
                <div className="performance-meter">
                  <div
                    style={{
                      width: `${Number(row.fields.completionRate ?? row.fields.acceptanceRate ?? 90)}%`,
                    }}
                  />
                </div>
              </div>
            )}
            {tab === "Package & verification" && (
              <div className="stack">
                <h2>Package & chain of custody</h2>
                {info([
                  "package",
                  "itemCount",
                  "shop",
                  "captain",
                  "paymentMethod",
                  "amount",
                  "feeSnapshot",
                  "pricingVersion",
                  "distanceKm",
                ])}
                <div className="notice">
                  Demo pickup and delivery verification code:{" "}
                  <strong>123456</strong>. Pickup requires confirmation of an
                  intact fictional package seal. Use the order actions to
                  progress.
                </div>
                {timeline}
              </div>
            )}
            {tab === "Payments" &&
              related(
                "payments",
                data.modules.payments.filter((p) => p.fields.orderId === id),
              )}
            {tab === "Versions" && (
              <div className="stack">
                <h2>Saved versions</h2>
                <p className="notice">
                  Edits create a new draft. Publishing changes this sandbox
                  only.
                </p>
                {row.versions?.length ? (
                  row.versions.map((v, i) => (
                    <details className="version-card" key={i}>
                      <summary>
                        Version {v.version} · {time(v.at)} · {v.status}
                      </summary>
                      <dl className="detail-grid">
                        {Object.entries(v.fields).map(([k, v]) => (
                          <div key={k}>
                            <dt>{pretty(k)}</dt>
                            <dd style={{ whiteSpace: "pre-wrap" }}>
                              {String(v)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  ))
                ) : (
                  <p className="muted">
                    Edit and save this record to create a version history.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
        <aside className="stack record-actions">
          <section className="card stack">
            <h2>
              <ShieldCheck size={18} />
              Available actions
            </h2>
            {canManage ? (
              availableActions(
                moduleKey,
                row,
                module.actions,
                data.modules.orders,
              ).map((a) => (
                <button
                  className={`btn ${/Reject|Block|Cancel|failed/.test(a) ? "danger" : "secondary"}`}
                  key={a}
                  onClick={() => setAction(a)}
                >
                  {a}
                </button>
              ))
            ) : (
              <p className="muted">Your role has read-only demo access.</p>
            )}
            <small className="muted">
              Each action is validated and recorded in the demo activity
              history.
            </small>
          </section>
          <section className="card stack">
            <h2>
              <Clock size={18} />
              Last updated
            </h2>
            <p>{time(row.updatedAt)}</p>
            <span className="demo-tag">Fictional record</span>
          </section>
        </aside>
      </div>
      {editing && (
        <Editor module={module} row={row} onClose={() => setEditing(false)} />
      )}
      {action && (
        <ActionDialog
          module={module}
          row={row}
          action={action}
          onClose={() => setAction("")}
        />
      )}
      {document && (
        <Modal title={document.name} onClose={() => setDocument(null)}>
          <div className="fictional-document">
            <div className="document-watermark">SAMPLE · DEMO ONLY</div>
            <FileCheck size={50} />
            <h2>{document.name}</h2>
            <p>Fictional sample for {row.name}</p>
            <dl>
              <dt>Reference</dt>
              <dd>{document.reference}</dd>
              <dt>Expiry</dt>
              <dd>{document.expiry}</dd>
            </dl>
            <p>No real identity document is stored here.</p>
            <Status value={document.status} />
          </div>
        </Modal>
      )}
    </div>
  );
}
