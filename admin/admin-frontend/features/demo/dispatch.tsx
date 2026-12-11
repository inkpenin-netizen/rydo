"use client";
import { FilterToolbar } from "../../components/filter-toolbar";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Truck, Package, Users, MapPin } from "lucide-react";
import { type Admin } from "../../lib/api";
import { useWorkspace, money, type Row } from "../../lib/demo";
import { ErrorMessage } from "../../components/shell";
import { Loading, Status, RecordLink } from "./ui";
import { ActionDialog } from "./editor";
export function DispatchPage() {
  const q = useWorkspace(),
    me = useQuery<Admin>({ queryKey: ["me"] }),
    [city, setCity] = useState(""),
    [selection, setSelection] = useState<{ row: Row; action: string } | null>(
      null,
    );
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorMessage error={q.error} />;
  const data = q.data,
    orders = data.modules.orders.filter(
      (o) =>
        (!city || o.city === city) &&
        [
          "NEW",
          "SHOP_ASSIGNED",
          "SHOP_ACCEPTED",
          "PREPARING",
          "READY_FOR_PICKUP",
          "CAPTAIN_ASSIGNED",
        ].includes(o.status),
    ),
    captains = data.modules.captains.filter(
      (c) =>
        (!city || c.city === city) &&
        c.status === "ONLINE" &&
        c.fields.kycStatus === "APPROVED",
    ),
    definition = data.catalog.find((m) => m.key === "orders")!;
  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <span className="eyebrow">Operations</span>
          <h1>Dispatch centre</h1>
          <p className="muted">
            Match ready orders with eligible demo captains.
          </p>
        </div>
      </header>
      <section className="card">
        <FilterToolbar
          chips={city ? [{ label: "City", value: city, remove: () => setCity("") }] : []}
          onClear={() => setCity("")}
        >
          <label>
            City
            <select
              aria-label="Dispatch city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            >
              <option value="">All cities</option>
              {["Chennai", "Coimbatore", "Madurai"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </FilterToolbar>
      </section>
      <div className="mini-stats">
        {[
          { label: "In dispatch queue", value: orders.length, icon: Package },
          {
            label: "Ready for pickup",
            value: orders.filter((o) => o.status === "READY_FOR_PICKUP").length,
            icon: Truck,
          },
          { label: "Eligible captains", value: captains.length, icon: Users },
        ].map((s) => (
          <div className="card mini-stat" key={s.label}>
            <span className="row muted">
              <s.icon size={17} />
              {s.label}
            </span>
            <strong>{s.value}</strong>
          </div>
        ))}
      </div>
      <div className="dispatch-layout">
        <section className="stack">
          <div className="row between">
            <h2>Orders awaiting action</h2>
            <span className="muted">{orders.length} packages</span>
          </div>
          {orders.map((o) => (
            <article className="card dispatch-order" key={o.id}>
              <div className="row between">
                <RecordLink module="orders" id={o.id}>
                  {o.id}
                </RecordLink>
                <Status value={o.status} />
              </div>
              <div className="dispatch-route">
                <MapPin size={18} />
                <div>
                  <strong>{String(o.fields.shop)}</strong>
                  <p className="muted">
                    {String(o.fields.area)} · {o.city}
                  </p>
                </div>
                <strong>{money(o.fields.amount)}</strong>
              </div>
              <div className="row between">
                <span className="muted">
                  {Number(o.fields.distanceKm)} km ·{" "}
                  {String(o.fields.paymentMethod)}
                </span>
                {me.data?.permissions.includes("demo.manage") && (
                  <button
                    className="btn"
                    onClick={() =>
                      setSelection({
                        row: o,
                        action:
                          o.status === "NEW" || o.status === "SHOP_ASSIGNED"
                            ? "Assign shop"
                            : o.status === "READY_FOR_PICKUP" ||
                                o.status === "CAPTAIN_ASSIGNED"
                              ? "Assign captain"
                              : "Advance order",
                      })
                    }
                  >
                    {o.status === "NEW" || o.status === "SHOP_ASSIGNED"
                      ? "Assign shop"
                      : o.status === "READY_FOR_PICKUP" ||
                          o.status === "CAPTAIN_ASSIGNED"
                        ? "Assign captain"
                        : "Advance preparation"}
                  </button>
                )}
              </div>
            </article>
          ))}
          {!orders.length && (
            <div className="card empty-state">
              <h2>Dispatch queue clear</h2>
              <p>New and preparing demo orders will appear here.</p>
            </div>
          )}
        </section>
        <aside className="card stack">
          <h2>Available captains</h2>
          <p className="muted">
            Online, approved and available for assignment.
          </p>
          {captains.map((c) => (
            <div className="dispatch-captain" key={c.id}>
              <span className="avatar">{c.name[0]}</span>
              <div>
                <RecordLink module="captains" id={c.id}>
                  {c.name}
                </RecordLink>
                <small>
                  {c.city} · {String(c.fields.vehicle)}
                </small>
              </div>
              <span className="availability-dot" />
            </div>
          ))}
          {!captains.length && (
            <p className="empty-state">No eligible captains in this city.</p>
          )}
        </aside>
      </div>
      {selection && (
        <ActionDialog
          module={definition}
          row={selection.row}
          action={selection.action}
          onClose={() => setSelection(null)}
        />
      )}
    </div>
  );
}
