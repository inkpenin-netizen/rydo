"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  Users,
  ShoppingBag,
  PackageCheck,
  IndianRupee,
  Truck,
  ShieldCheck,
  ArrowUpRight,
  Download,
  RefreshCw,
  AlertTriangle,
  MapPin,
  Wallet,
  Clock3,
} from "lucide-react";
import { FilterToolbar } from "../../components/filter-toolbar";
import { api } from "../../lib/api";
import {
  useWorkspace,
  money,
  pretty,
  exportCsv,
  type Analytics,
} from "../../lib/demo";
import { ErrorMessage } from "../../components/shell";
import { Status, RecordLink, Loading } from "./ui";
import { FleetMap } from "./tracking";
const day = (d: Date) =>
  new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
const colors = ["#02A8C3", "#024386", "#3EF0D6", "#f0b44b", "#dc6680"];
const rangeLabels: Record<string, string> = {
  today: "Today",
  yesterday: "Yesterday",
  "7": "Last 7 days",
  "30": "Last 30 days",
  "60": "Last 60 days",
  custom: "Custom dates",
};
function AnalyticsView({
  reports = false,
  dashboard = false,
}: {
  reports?: boolean;
  dashboard?: boolean;
}) {
  const now = new Date(),
    [from, setFrom] = useState(day(new Date(now.getTime() - 29 * 86400000))),
    [to, setTo] = useState(day(now)),
    [range, setRange] = useState("30"),
    [city, setCity] = useState(""),
    [captainId, setCaptain] = useState(""),
    [shopId, setShop] = useState(""),
    [report, setReport] = useState("orders");
  const workspace = useWorkspace();
  const params = new URLSearchParams({
    from,
    to,
    ...(city ? { city } : {}),
    ...(captainId ? { captainId } : {}),
    ...(shopId ? { shopId } : {}),
  });
  const validRange =
    /^\d{4}-\d{2}-\d{2}$/.test(from) &&
    /^\d{4}-\d{2}-\d{2}$/.test(to) &&
    from <= to &&
    Date.parse(to) - Date.parse(from) <= 366 * 86400000;
  const q = useQuery({
    enabled: validRange,
    queryKey: ["demo-analytics", from, to, city, captainId, shopId],
    queryFn: () => api<Analytics>(`/demo/analytics?${params}`),
    refetchInterval: 30000,
  });
  const changeRange = (value: string) => {
    setRange(value);
    if (value === "custom") return;
    const today = new Date();
    setTo(day(today));
    if (value === "today") setFrom(day(today));
    else if (value === "yesterday") {
      const yesterday = day(new Date(today.getTime() - 86400000));
      setFrom(yesterday);
      setTo(yesterday);
    } else
      setFrom(day(new Date(today.getTime() - (Number(value) - 1) * 86400000)));
  };
  const updateCity = (value: string) => {
    setCity(value);
    setCaptain("");
    setShop("");
  };
  const data = validRange ? q.data : undefined,
    k = data?.kpis;
  const exportReport = () => {
    if (!data) return;
    if (report === "captains")
      exportCsv(
        "captain-performance",
        [
          "name",
          "city",
          "deliveries",
          "earningsINR",
          "rating",
          "acceptanceRate",
          "completionRate",
        ],
        data.captainPerformance.map((r) => ({
          ...r,
          earningsINR: (r.earnings / 100).toFixed(2),
        })),
      );
    else if (report === "shops")
      exportCsv(
        "shop-performance",
        ["name", "city", "orders", "delivered", "preparationMinutes"],
        data.shopPerformance,
      );
    else
      exportCsv(
        report === "revenue" ? "revenue-trend" : "order-trend",
        [
          "date",
          "orders",
          "delivered",
          "cancelled",
          "revenueINR",
          "earningsINR",
        ],
        data.trend.map((r) => ({
          ...r,
          revenueINR: (r.revenue / 100).toFixed(2),
          earningsINR: (r.earnings / 100).toFixed(2),
        })),
      );
  };
  return (
    <div className="stack analytics-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">
            {dashboard ? "Operations overview" : "Analytics & insights"}
          </span>
          <h1>
            {dashboard
              ? "Your operations, at a glance"
              : reports
                ? "Reports & exports"
                : "Performance analytics"}
          </h1>
          <p className="muted">
            {dashboard
              ? "A complete view of your fictional Pickus delivery network."
              : "Explore order trends, revenue and delivery performance from demo records."}
          </p>
        </div>
        <div className="row">
          <button
            className="icon-btn"
            aria-label="Refresh analytics"
            disabled={!validRange}
            onClick={() => {
              q.refetch();
              workspace.refetch();
            }}
          >
            <RefreshCw size={17} />
          </button>
          <button
            className="btn secondary"
            onClick={exportReport}
            disabled={!data}
          >
            <Download size={16} />
            Export report
          </button>
        </div>
      </header>
      <section className="card">
        <FilterToolbar
          chips={[
            ...(range !== "30" ? [{
              label: "Date",
              value: range === "custom" && from && to ? `${from} to ${to}` : rangeLabels[range],
              remove: () => changeRange("30"),
            }] : []),
            ...(city ? [{ label: "City", value: city, remove: () => updateCity("") }] : []),
            ...(shopId ? [{
              label: "Medical shop",
              value: workspace.data?.modules.shops.find((shop) => shop.id === shopId)?.name ?? shopId,
              remove: () => setShop(""),
            }] : []),
            ...(captainId ? [{
              label: "Captain",
              value: workspace.data?.modules.captains.find((captain) => captain.id === captainId)?.name ?? captainId,
              remove: () => setCaptain(""),
            }] : []),
          ]}
          onClear={() => {
            changeRange("30");
            updateCity("");
          }}
        >
          <label>
            Date range
            <select value={range} onChange={(event) => changeRange(event.target.value)}>
              {["today", "yesterday", "7", "30", "60", "custom"].map((value) => (
                <option key={value} value={value}>{rangeLabels[value]}</option>
              ))}
            </select>
          </label>
          <label>
            From
            <input
              aria-label="From date"
              type="date"
              value={from}
              onChange={(e) => { setRange("custom"); setFrom(e.target.value); }}
            />
          </label>
          <label>
            To
            <input
              aria-label="To date"
              type="date"
              value={to}
              onChange={(e) => { setRange("custom"); setTo(e.target.value); }}
            />
          </label>
          <label>
            City
            <select
              aria-label="Analytics city"
              value={city}
              onChange={(event) => updateCity(event.target.value)}
            >
              <option value="">All cities</option>
              {["Chennai", "Coimbatore", "Madurai"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {!dashboard && (
            <>
              <label>
                Medical shop
                <select value={shopId} onChange={(e) => setShop(e.target.value)}>
                  <option value="">All shops</option>
                  {workspace.data?.modules.shops
                    .filter((s) => !city || s.city === city)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Captain
                <select
                  value={captainId}
                  onChange={(e) => setCaptain(e.target.value)}
                >
                  <option value="">All captains</option>
                  {workspace.data?.modules.captains
                    .filter((c) => !city || c.city === city)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
            </>
          )}
        </FilterToolbar>
      </section>
      {!validRange && <p className="error" role="alert">Choose an ordered date range of at most 366 days.</p>}
      <ErrorMessage error={q.error} />
      {q.isPending && validRange ? (
        <Loading />
      ) : (
        data &&
        k && (
          <>
            <div className="metric-grid">
              {[
                {
                  label: "Total orders",
                  value: k.totalOrders,
                  caption: `${k.todaysOrders} today`,
                  icon: ShoppingBag,
                  href: "/demo/orders",
                },
                {
                  label: "Delivery revenue",
                  value: money(k.revenue),
                  caption: "Completed demo deliveries",
                  icon: IndianRupee,
                  href: "/demo/payments",
                },
                {
                  label: "Active deliveries",
                  value: k.activeDeliveries,
                  caption: `${k.readyOrders} ready for pickup`,
                  icon: Truck,
                  href: "/demo/dispatch",
                },
                {
                  label: "Online captains",
                  value: k.onlineCaptains,
                  caption: `${k.busyCaptains} busy · ${k.offlineCaptains} offline`,
                  icon: Users,
                  href: "/demo/captains",
                },
                {
                  label: "Completed deliveries",
                  value: k.completedDeliveries,
                  caption: `${k.completionRate}% completion rate`,
                  icon: PackageCheck,
                  href: "/demo/orders",
                },
                {
                  label: "Captain earnings",
                  value: money(k.captainEarnings),
                  caption: "Selected delivery period",
                  icon: Wallet,
                  href: "/demo/earnings",
                },
                {
                  label: "Pending KYC reviews",
                  value: k.pendingKyc,
                  caption: `${k.totalCaptains} total captains`,
                  icon: ShieldCheck,
                  href: "/demo/kyc",
                },
                {
                  label: "Active medical shops",
                  value: k.activeShops,
                  caption: `${k.totalShops} partner shops`,
                  icon: MapPin,
                  href: "/demo/shops",
                },
              ]
                .filter(
                  (metric) =>
                    !(
                      metric.label === "Delivery revenue" &&
                      workspace.data?.modules["dashboard-config"]?.[0]?.fields
                        .showRevenue === false
                    ) &&
                    !(
                      metric.label === "Captain earnings" &&
                      workspace.data?.modules["dashboard-config"]?.[0]?.fields
                        .showEarnings === false
                    ),
                )
                .map((metric, i) => (
                  <Link
                    className="card metric-card"
                    href={metric.href}
                    key={metric.label}
                  >
                    <div className="row between">
                      <span className="muted">{metric.label}</span>
                      <span className={`metric-icon tone-${i % 3}`}>
                        <metric.icon size={19} />
                      </span>
                    </div>
                    <strong>{metric.value}</strong>
                    <div className="row between">
                      <span className="metric-caption">{metric.caption}</span>
                      <ArrowUpRight size={15} />
                    </div>
                  </Link>
                ))}
            </div>
            <details className="card all-metrics">
              <summary>
                All operational metrics{" "}
                <span className="muted">({Object.keys(k).length})</span>
              </summary>
              <div className="mini-stats">
                {Object.entries(k).map(([key, value]) => (
                  <div className="mini-stat" key={key}>
                    <span className="muted">
                      {key
                        .replace(/([A-Z])/g, " $1")
                        .replace(/^./, (s) => s.toUpperCase())}
                    </span>
                    <strong>
                      {[
                        "revenue",
                        "captainEarnings",
                        "companyRevenue",
                        "pendingSettlements",
                        "codCollections",
                      ].includes(key)
                        ? money(value)
                        : key.endsWith("Rate")
                          ? `${value}%`
                          : value}
                    </strong>
                  </div>
                ))}
              </div>
            </details>
            <div className="chart-grid">
              <section className="card">
                <div className="chart-heading">
                  <div>
                    <h2>Order activity</h2>
                    <p className="muted">Incoming and completed deliveries</p>
                  </div>
                  <span className="legend-key">
                    <i />
                    Orders
                  </span>
                </div>
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.trend}>
                      <defs>
                        <linearGradient
                          id="ordersFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#02A8C3"
                            stopOpacity={0.24}
                          />
                          <stop
                            offset="100%"
                            stopColor="#02A8C3"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#edf2f5" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(v) => String(v).slice(5)}
                        tickLine={false}
                        axisLine={false}
                        fontSize={11}
                        minTickGap={25}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        fontSize={11}
                        width={30}
                      />
                      <Tooltip />
                      <Area
                        isAnimationActive={false}
                        type="monotone"
                        dataKey="orders"
                        stroke="#02A8C3"
                        fill="url(#ordersFill)"
                        strokeWidth={2.5}
                      />
                      <Area
                        isAnimationActive={false}
                        type="monotone"
                        dataKey="delivered"
                        stroke="#024386"
                        fill="transparent"
                        strokeWidth={1.8}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>
              <section className="card">
                <h2>Order completion</h2>
                <p className="muted">
                  Delivery outcomes in the selected period
                </p>
                <div className="chart-box donut-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        isAnimationActive={false}
                        data={[
                          { name: "Delivered", value: k.completedDeliveries },
                          { name: "Cancelled", value: k.cancelledOrders },
                          { name: "Returned", value: k.returnedOrders },
                          {
                            name: "In progress",
                            value:
                              k.totalOrders -
                              k.completedDeliveries -
                              k.cancelledOrders -
                              k.returnedOrders,
                          },
                        ]}
                        innerRadius={65}
                        outerRadius={88}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {colors.slice(0, 4).map((c) => (
                          <Cell key={c} fill={c} stroke="none" />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend iconType="circle" iconSize={8} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>
            <div className="chart-grid equal">
              <section className="card">
                <h2>Revenue & captain earnings</h2>
                <p className="muted">Delivery fees and captain share in INR</p>
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.trend}>
                      <CartesianGrid stroke="#edf2f5" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(v) => String(v).slice(5)}
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={25}
                      />
                      <YAxis
                        tickFormatter={(v) => `₹${Number(v) / 100}`}
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        width={60}
                      />
                      <Tooltip formatter={(v) => money(v)} />
                      <Bar
                        isAnimationActive={false}
                        name="Revenue"
                        dataKey="revenue"
                        fill="#024386"
                        radius={[3, 3, 0, 0]}
                      />
                      <Bar
                        isAnimationActive={false}
                        name="Captain earnings"
                        dataKey="earnings"
                        fill="#3EF0D6"
                        radius={[3, 3, 0, 0]}
                      />
                      <Legend iconType="circle" iconSize={8} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
              <section className="card">
                <h2>Orders by city</h2>
                <p className="muted">Demand across your service network</p>
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.cityCounts}
                      layout="vertical"
                      margin={{ left: 20, right: 20 }}
                    >
                      <CartesianGrid stroke="#edf2f5" horizontal={false} />
                      <XAxis
                        type="number"
                        fontSize={11}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={90}
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip />
                      <Bar
                        isAnimationActive={false}
                        dataKey="orders"
                        name="Orders"
                        fill="#02A8C3"
                        radius={[0, 5, 5, 0]}
                        barSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>
            {dashboard ? (
              <>
                <div className="chart-grid">
                  <section className="card">
                    <div className="row between">
                      <div>
                        <h2>Fleet overview</h2>
                        <p className="muted">
                          Fictional captain locations · schematic map
                        </p>
                      </div>
                      <Link className="text-link" href="/demo/tracking">
                        View fleet <ArrowUpRight size={14} />
                      </Link>
                    </div>
                    {workspace.data && (
                      <FleetMap
                        captains={workspace.data.modules.captains.filter(
                          (c) => !city || c.city === city,
                        )}
                        shops={workspace.data.modules.shops.filter(
                          (s) => !city || s.city === city,
                        )}
                        city={city || "Chennai"}
                        compact
                      />
                    )}
                  </section>
                  <section className="card stack">
                    <div>
                      <h2>Needs your attention</h2>
                      <p className="muted">Current operational queues</p>
                    </div>
                    {[
                      {
                        label: "Open safety alerts",
                        value: k.sosAlerts,
                        href: "/demo/sos",
                        icon: AlertTriangle,
                      },
                      {
                        label: "Waiting for KYC review",
                        value: k.pendingKyc,
                        href: "/demo/kyc",
                        icon: ShieldCheck,
                      },
                      {
                        label: "Unassigned orders",
                        value: k.pendingOrders,
                        href: "/demo/dispatch",
                        icon: Truck,
                      },
                      {
                        label: "Pending settlements",
                        value: money(k.pendingSettlements),
                        href: "/demo/settlements",
                        icon: Wallet,
                      },
                    ].map((item) => (
                      <Link
                        href={item.href}
                        key={item.label}
                        className="attention-row"
                      >
                        <span className="row">
                          <item.icon size={17} />
                          {item.label}
                        </span>
                        <strong>{item.value}</strong>
                        <ArrowUpRight size={15} />
                      </Link>
                    ))}
                  </section>
                </div>
                <section className="card data-card">
                  <div className="row between section-heading">
                    <div>
                      <h2>Recent orders</h2>
                      <p className="muted">
                        Latest requests and delivery progress
                      </p>
                    </div>
                    <Link className="text-link" href="/demo/orders">
                      View all orders <ArrowUpRight size={14} />
                    </Link>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Order</th>
                          <th>Customer</th>
                          <th>Shop</th>
                          <th>Captain</th>
                          <th>Fee</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.recentOrders.map((o) => (
                          <tr key={o.id}>
                            <td>
                              <RecordLink module="orders" id={o.id}>
                                {o.id}
                              </RecordLink>
                            </td>
                            <td>{String(o.fields.customer)}</td>
                            <td>{String(o.fields.shop)}</td>
                            <td>{String(o.fields.captain)}</td>
                            <td className="money-cell">
                              {money(o.fields.amount)}
                            </td>
                            <td>
                              <Status value={o.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!data.recentOrders.length && (
                    <p className="empty-state">No orders in this date range.</p>
                  )}
                </section>
              </>
            ) : (
              <>
                <div className="chart-grid equal">
                  <section className="card">
                    <h2>Peak delivery hours</h2>
                    <div className="chart-box">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.hours}>
                          <XAxis dataKey="hour" fontSize={10} minTickGap={18} />
                          <YAxis fontSize={11} />
                          <Tooltip />
                          <Bar
                            isAnimationActive={false}
                            dataKey="orders"
                            fill="#02A8C3"
                            radius={[3, 3, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </section>
                  <section className="card">
                    <h2>Delivery efficiency</h2>
                    <div className="efficiency-grid">
                      {[
                        {
                          label: "Average pickup",
                          value: `${k.averagePickupMinutes} min`,
                        },
                        {
                          label: "Average delivery",
                          value: `${k.averageDeliveryMinutes} min`,
                        },
                        {
                          label: "Completion rate",
                          value: `${k.completionRate}%`,
                        },
                        {
                          label: "Cancellation rate",
                          value: `${k.cancellationRate}%`,
                        },
                      ].map((s) => (
                        <div key={s.label}>
                          <Clock3 size={18} />
                          <strong>{s.value}</strong>
                          <span className="muted">{s.label}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
                <section className="card">
                  <div className="row between">
                    <h2>
                      {reports
                        ? "Download operational reports"
                        : "Captain performance"}
                    </h2>
                    <div className="row">
                      <select
                        aria-label="Report type"
                        value={report}
                        onChange={(e) => setReport(e.target.value)}
                      >
                        <option value="orders">Daily order report</option>
                        <option value="revenue">Revenue report</option>
                        <option value="captains">
                          Captain performance report
                        </option>
                        <option value="shops">Medical shop report</option>
                      </select>
                      <button className="btn secondary" onClick={exportReport}>
                        <Download size={15} />
                        CSV
                      </button>
                      <button
                        className="btn secondary"
                        onClick={() => window.print()}
                      >
                        Print / PDF
                      </button>
                    </div>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Captain</th>
                          <th>City</th>
                          <th>Deliveries</th>
                          <th>Earnings</th>
                          <th>Rating</th>
                          <th>Acceptance</th>
                          <th>Completion</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.captainPerformance.map((c) => (
                          <tr key={c.id}>
                            <td>
                              <RecordLink module="captains" id={c.id}>
                                {c.name}
                              </RecordLink>
                            </td>
                            <td>{c.city}</td>
                            <td>{c.deliveries}</td>
                            <td>{money(c.earnings)}</td>
                            <td>{c.rating}</td>
                            <td>{c.acceptanceRate}%</td>
                            <td>{c.completionRate}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                <section className="card">
                  <h2>Medical shop performance</h2>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Shop</th>
                          <th>City</th>
                          <th>Orders</th>
                          <th>Delivered</th>
                          <th>Preparation time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.shopPerformance.map((s) => (
                          <tr key={s.id}>
                            <td>
                              <RecordLink module="shops" id={s.id}>
                                {s.name}
                              </RecordLink>
                            </td>
                            <td>{s.city}</td>
                            <td>{s.orders}</td>
                            <td>{s.delivered}</td>
                            <td>{s.preparationMinutes} min</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </>
        )
      )}
    </div>
  );
}
export function DemoDashboard() {
  return <AnalyticsView dashboard />;
}
export function AnalyticsPage({ reports = false }: { reports?: boolean }) {
  return <AnalyticsView reports={reports} />;
}
