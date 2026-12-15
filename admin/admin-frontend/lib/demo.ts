"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
export type Scalar = string | number | boolean | null;
export type DemoEvent = {
  at: string;
  action: string;
  actor: string;
  note: string;
};
export type Row = {
  id: string;
  name: string;
  status: string;
  city: string;
  createdAt: string;
  updatedAt: string;
  fields: Record<string, Scalar>;
  events: DemoEvent[];
  documents: {
    name: string;
    status: string;
    expiry: string;
    reference: string;
  }[];
  versions?: {
    at: string;
    version: number;
    fields: Record<string, Scalar>;
    status: string;
  }[];
};
export type Field = {
  key: string;
  label: string;
  type:
    | "text"
    | "email"
    | "number"
    | "money"
    | "select"
    | "date"
    | "textarea"
    | "checkbox";
  required?: boolean;
  options?: string[];
  min?: number;
  max?: number;
};
export type Module = {
  key: string;
  title: string;
  singular: string;
  group: string;
  description: string;
  columns: string[];
  fields: Field[];
  statuses: string[];
  actions: string[];
  create: boolean;
  edit: boolean;
};
export type Workspace = {
  simulation: true;
  seededAt: string;
  catalog: Module[];
  modules: Record<string, Row[]>;
};
export const useDemoStatus = (enabled = true) =>
  useQuery({
    queryKey: ["real-data-workspace"],
    // Keep the operational admin on real backend records.
    queryFn: async () => ({ enabled: false }),
    staleTime: 60000,
    enabled,
  });
export const useWorkspace = (enabled = true) =>
  useQuery({
    queryKey: ["demo-workspace"],
    queryFn: () => api<Workspace>("/demo/workspace"),
    enabled,
    refetchInterval: 30000,
  });
export const money = (n: unknown) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(n ?? 0) / 100);
export const time = (value: unknown) => {
  if (!value) return "—";
  const d = new Date(String(value));
  return Number.isFinite(d.getTime())
    ? d.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      })
    : String(value);
};
export const pretty = (value: string) =>
  value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (s) => s.toUpperCase());
export const moneyFields = new Set([
  "amount",
  "earnings",
  "reward",
  "baseFee",
  "perKm",
  "minimumFee",
  "waitingPerMinute",
  "nightCharge",
  "captainEarning",
  "commission",
  "revenue",
  "feeSnapshot",
]);
export const cell = (row: Row, key: string): string => {
  const value = [
    "id",
    "name",
    "status",
    "city",
    "createdAt",
    "updatedAt",
  ].includes(key)
    ? row[key as keyof Row]
    : row.fields[key];
  if (value === null || value === undefined || value === "") return "—";
  if (moneyFields.has(key)) return money(value);
  if (
    [
      "createdAt",
      "updatedAt",
      "lastSuccess",
      "lastGpsAt",
      "scheduledAt",
      "submittedAt",
    ].includes(key)
  )
    return time(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
};
export function exportCsv(
  name: string,
  columns: string[],
  rows: Record<string, unknown>[],
) {
  const safe = (value: unknown) => {
    let text = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const csv =
    "\ufeff" +
    [
      columns.map(safe).join(","),
      ...rows.map((r) => columns.map((k) => safe(r[k])).join(",")),
    ].join("\r\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `pickus-demo-${name}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const exportRows = (module: Module, rows: Row[]) =>
  exportCsv(
    module.key,
    [
      "id",
      "name",
      "city",
      "status",
      ...module.columns.filter(
        (k) => !["id", "name", "city", "status"].includes(k),
      ),
    ],
    rows.map((r) =>
      Object.fromEntries(
        ["id", "name", "city", "status", ...module.columns].map((key) => [
          key,
          cell(r, key),
        ]),
      ),
    ),
  );
export type Analytics = {
  simulation: true;
  seededAt: string;
  filters: { from: string; to: string; city: string };
  kpis: Record<string, number>;
  trend: {
    date: string;
    orders: number;
    delivered: number;
    cancelled: number;
    revenue: number;
    earnings: number;
  }[];
  statusCounts: { name: string; value: number }[];
  cityCounts: { name: string; orders: number; revenue: number }[];
  hours: { hour: string; orders: number }[];
  shopPerformance: {
    id: string;
    name: string;
    city: string;
    orders: number;
    delivered: number;
    preparationMinutes: number;
  }[];
  captainPerformance: {
    id: string;
    name: string;
    city: string;
    status: string;
    deliveries: number;
    earnings: number;
    rating: number;
    acceptanceRate: number;
    completionRate: number;
  }[];
  recentOrders: Row[];
  delayedOrders: Row[];
};
