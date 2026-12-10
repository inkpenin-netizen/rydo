import type { DemoRecord, Workspace } from "./types.js";
export type AnalyticsFilters = {
  from?: string;
  to?: string;
  city?: string;
  shopId?: string;
  captainId?: string;
};
const dayKey = (date: string | Date) =>
  new Date(new Date(date).getTime() + 330 * 60000).toISOString().slice(0, 10);
export function analytics(
  data: Workspace,
  filters: AnalyticsFilters = {},
  now = new Date(),
) {
  const to = filters.to ?? dayKey(now),
    from = filters.from ?? dayKey(new Date(now.getTime() - 29 * 86400000));
  const start = new Date(`${from}T00:00:00+05:30`).getTime(),
    end = new Date(`${to}T23:59:59.999+05:30`).getTime();
  const orders = data.modules.orders.filter((o) => {
    const date = new Date(o.createdAt).getTime();
    return (
      date >= start &&
      date <= end &&
      (!filters.city || o.city === filters.city) &&
      (!filters.shopId || o.fields.shopId === filters.shopId) &&
      (!filters.captainId || o.fields.captainId === filters.captainId)
    );
  });
  const cityMatch = (r: DemoRecord) => !filters.city || r.city === filters.city;
  const captains = data.modules.captains.filter(cityMatch),
    shops = data.modules.shops.filter(cityMatch);
  const delivered = orders.filter((o) => o.status === "DELIVERED"),
    cancelled = orders.filter((o) => o.status === "CANCELLED");
  const revenue = delivered.reduce((n, o) => n + Number(o.fields.amount), 0),
    earnings = delivered.reduce(
      (n, o) =>
        n +
        Math.round(
          (Number(o.fields.amount) *
            (100 - Number(o.fields.commissionPercent ?? 20))) /
            100,
        ),
      0,
    );
  const counts = new Map<
    string,
    {
      date: string;
      orders: number;
      delivered: number;
      cancelled: number;
      revenue: number;
      earnings: number;
    }
  >();
  for (let at = start; at <= end; at += 86400000) {
    const date = dayKey(new Date(at));
    counts.set(date, {
      date,
      orders: 0,
      delivered: 0,
      cancelled: 0,
      revenue: 0,
      earnings: 0,
    });
  }
  for (const o of orders) {
    const bucket = counts.get(dayKey(o.createdAt));
    if (!bucket) continue;
    bucket.orders++;
    if (o.status === "DELIVERED") {
      bucket.delivered++;
      bucket.revenue += Number(o.fields.amount);
      bucket.earnings += Math.round(
        (Number(o.fields.amount) *
          (100 - Number(o.fields.commissionPercent ?? 20))) /
          100,
      );
    }
    if (o.status === "CANCELLED") bucket.cancelled++;
  }
  const statusCounts = Object.entries(
    orders.reduce<Record<string, number>>((a, o) => {
      a[o.status] = (a[o.status] ?? 0) + 1;
      return a;
    }, {}),
  ).map(([name, value]) => ({ name, value }));
  const cityCounts = ["Chennai", "Coimbatore", "Madurai"].map((name) => ({
    name,
    orders: orders.filter((o) => o.city === name).length,
    revenue: delivered
      .filter((o) => o.city === name)
      .reduce((n, o) => n + Number(o.fields.amount), 0),
  }));
  const hours = Array.from({ length: 24 }, (_, hour) => ({
    hour: `${String(hour).padStart(2, "0")}:00`,
    orders: orders.filter(
      (o) =>
        new Date(
          new Date(o.createdAt).getTime() + 330 * 60000,
        ).getUTCHours() === hour,
    ).length,
  }));
  const shopPerformance = shops
    .map((s) => ({
      id: s.id,
      name: s.name,
      city: s.city,
      orders: orders.filter((o) => o.fields.shopId === s.id).length,
      delivered: delivered.filter((o) => o.fields.shopId === s.id).length,
      preparationMinutes: Number(s.fields.preparationMinutes),
    }))
    .sort((a, b) => b.orders - a.orders);
  const captainPerformance = captains
    .map((c) => {
      const completed = delivered.filter((o) => o.fields.captainId === c.id);
      return {
        id: c.id,
        name: c.name,
        city: c.city,
        status: c.status,
        deliveries: completed.length,
        earnings: completed.reduce(
          (n, o) => n + Math.round(Number(o.fields.amount) * 0.8),
          0,
        ),
        rating: Number(c.fields.rating),
        acceptanceRate: Number(c.fields.acceptanceRate ?? 0),
        completionRate: Number(c.fields.completionRate ?? 0),
      };
    })
    .sort((a, b) => b.deliveries - a.deliveries);
  const active = orders.filter(
    (o) =>
      ![
        "DELIVERED",
        "CANCELLED",
        "RETURNED",
        "NEW",
        "SHOP_ASSIGNED",
        "SHOP_ACCEPTED",
        "PREPARING",
        "READY_FOR_PICKUP",
      ].includes(o.status),
  );
  const today = orders.filter((o) => dayKey(o.createdAt) === dayKey(now));
  const sum = (module: string, statuses: string[]) =>
    data.modules[module]
      .filter((r) => cityMatch(r) && statuses.includes(r.status))
      .reduce((n, r) => n + Number(r.fields.amount), 0);
  return {
    simulation: true,
    seededAt: data.seededAt,
    filters: { from, to, city: filters.city ?? "All cities" },
    kpis: {
      totalCaptains: captains.length,
      activeCaptains: captains.filter(
        (c) => !["PENDING", "SUSPENDED", "BLOCKED"].includes(c.status),
      ).length,
      onlineCaptains: captains.filter((c) => c.status === "ONLINE").length,
      offlineCaptains: captains.filter((c) => c.status === "OFFLINE").length,
      busyCaptains: captains.filter((c) => c.status === "BUSY").length,
      pendingKyc: data.modules.kyc.filter(
        (r) =>
          cityMatch(r) &&
          ["PENDING", "UNDER_REVIEW", "RESUBMISSION_REQUIRED"].includes(
            r.status,
          ),
      ).length,
      rejectedKyc: data.modules.kyc.filter(
        (r) => cityMatch(r) && r.status === "REJECTED",
      ).length,
      totalShops: shops.length,
      activeShops: shops.filter((s) => s.status === "ACTIVE").length,
      totalOrders: orders.length,
      todaysOrders: today.length,
      pendingOrders: orders.filter((o) =>
        ["NEW", "SHOP_ASSIGNED", "SHOP_ACCEPTED"].includes(o.status),
      ).length,
      preparingOrders: orders.filter((o) => o.status === "PREPARING").length,
      readyOrders: orders.filter((o) => o.status === "READY_FOR_PICKUP").length,
      activeDeliveries: active.length,
      completedDeliveries: delivered.length,
      cancelledOrders: cancelled.length,
      failedDeliveries: orders.filter((o) => o.status === "DELIVERY_FAILED")
        .length,
      returnedOrders: orders.filter((o) => o.status === "RETURNED").length,
      revenue,
      captainEarnings: earnings,
      companyRevenue: revenue - earnings,
      pendingSettlements: sum("settlements", [
        "PENDING",
        "APPROVED",
        "PROCESSING",
      ]),
      codCollections: sum("cod", ["COLLECTED", "SUBMITTED"]),
      completionRate: orders.length
        ? Number(((delivered.length / orders.length) * 100).toFixed(1))
        : 0,
      cancellationRate: orders.length
        ? Number(((cancelled.length / orders.length) * 100).toFixed(1))
        : 0,
      averagePickupMinutes: delivered.length
        ? Math.round(
            delivered.reduce(
              (n, o) => n + Number(o.fields.pickupMinutes ?? 0),
              0,
            ) / delivered.length,
          )
        : 0,
      averageDeliveryMinutes: delivered.length
        ? Math.round(
            delivered.reduce(
              (n, o) => n + Number(o.fields.deliveryMinutes ?? 0),
              0,
            ) / delivered.length,
          )
        : 0,
      sosAlerts: data.modules.sos.filter(
        (r) => cityMatch(r) && r.status !== "RESOLVED",
      ).length,
    },
    trend: [...counts.values()],
    statusCounts,
    cityCounts,
    hours,
    shopPerformance,
    captainPerformance,
    recentOrders: [...orders]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 8),
    delayedOrders: active
      .filter((o) => Number(o.fields.deliveryMinutes ?? 30) > 30)
      .slice(0, 5),
  };
}
