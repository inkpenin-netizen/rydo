import { modules } from "./catalog.js";
import type { DemoRecord, Scalar, Workspace } from "./types.js";
const cities = ["Chennai", "Coimbatore", "Madurai"];
const names = [
  "Arun Kumar",
  "Karthik S",
  "Priya R",
  "Vignesh M",
  "Naveen Raj",
  "Divya S",
  "Sathish K",
  "Deepak R",
  "Meena R",
  "Surya P",
  "Akash V",
  "Ravi M",
  "Siva K",
  "Hari R",
  "Anitha P",
  "Mohan S",
  "Bala R",
  "Nithya K",
  "Vijay P",
  "Ganesh M",
  "Saranya S",
  "Dinesh R",
  "Revathi P",
  "Manoj K",
  "Ram S",
  "Kavya P",
  "Prakash R",
  "Lokesh S",
  "Janani R",
  "Selvam K",
  "Sanjay V",
  "Keerthi M",
  "Ashwin R",
  "Preethi S",
  "Suresh K",
  "Varun M",
];
const zones = ["Central", "North", "South", "East"];
const base = {
  Chennai: [13.0827, 80.2707],
  Coimbatore: [11.0168, 76.9558],
  Madurai: [9.9252, 78.1198],
} as const;
export function seedWorkspace(now = new Date()): Workspace {
  const data: Workspace = {
    seededAt: now.toISOString(),
    modules: Object.fromEntries(modules.map((m) => [m.key, []])),
  };
  const at = (days = 0, hours = 0) =>
    new Date(now.getTime() - days * 86400000 - hours * 3600000).toISOString();
  const add = (
    module: string,
    id: string,
    name: string,
    status: string,
    city: string,
    fields: Record<string, Scalar>,
    days = 0,
  ) => {
    const row: DemoRecord = {
      id,
      name,
      status,
      city,
      createdAt: at(days),
      updatedAt: at(days),
      fields,
      events: [
        {
          at: at(days),
          action: "Seeded fictional record",
          actor: "Demo generator",
          note: "Synthetic data for exploring the admin panel.",
        },
      ],
      documents: [],
    };
    data.modules[module].push(row);
    return row;
  };
  names.forEach((name, i) => {
    const city = cities[i % 3],
      coordinates = base[city as keyof typeof base],
      pending = i >= 28;
    const c = add(
      "captains",
      `CPT-${1001 + i}`,
      `${name} (Demo)`,
      pending ? "PENDING" : i < 8 ? "BUSY" : i % 4 === 0 ? "OFFLINE" : "ONLINE",
      city,
      {
        email: `captain${i + 1}@example.test`,
        phone: `Demo phone ${String(i + 1).padStart(4, "0")}`,
        vehicle: ["Motorbike", "Scooter", "Electric bike"][i % 3],
        vehicleNumber: `DEMO-${1001 + i}`,
        zone: zones[i % 4],
        kycStatus: pending
          ? i % 2 === 0
            ? "PENDING"
            : "UNDER_REVIEW"
          : "APPROVED",
        deliveries: 0,
        earnings: 0,
        rating: Number((4.2 + (i % 8) / 10).toFixed(1)),
        acceptanceRate: 89 + (i % 10),
        completionRate: 94 + (i % 6),
        cancellationRate: i % 4,
        bankAccount: `DEMO •••• ${4100 + i}`,
        bankVerified: !pending,
        lat: coordinates[0] + ((i % 5) - 2) * 0.008,
        lng: coordinates[1] + ((i % 7) - 3) * 0.009,
        lastGpsAt: at(0, i % 6 === 0 ? 2 : 0),
        emergencyContact: "Demo emergency contact",
      },
      25 + i,
    );
    c.documents = [
      "Identity proof",
      "Driving licence",
      "Vehicle RC",
      "Insurance",
      "Selfie",
    ].map((n, d) => ({
      name: n,
      status: pending ? "PENDING" : "APPROVED",
      expiry: new Date(now.getTime() + (20 + ((i + d) % 100)) * 86400000)
        .toISOString()
        .slice(0, 10),
      reference: `DEMO-DOC-${i + 1}-${d + 1}`,
    }));
    if (pending || i < 3) {
      const k = add(
        "kyc",
        `KYC-${2001 + i}`,
        c.name,
        pending ? String(c.fields.kycStatus) : "APPROVED",
        city,
        {
          captainId: c.id,
          submittedAt: at(2 + (i % 5)),
          reviewer: pending ? "Unassigned" : "Demo Verification Admin",
          notes: pending
            ? "Review the fictional document samples."
            : "Demo review completed.",
        },
        2 + (i % 5),
      );
      k.documents = structuredClone(c.documents);
    }
  });
  const shopNames = [
    "Apollo Demo Pharmacy",
    "Wellness Demo Medicals",
    "City Care Demo Pharmacy",
    "Green Cross Demo Medicals",
    "Health First Demo Store",
    "Life Care Demo Pharmacy",
    "Central Demo Medicals",
    "MedPlus Demo Partner",
    "Family Care Demo Pharmacy",
    "Sunrise Demo Medicals",
    "New Hope Demo Pharmacy",
    "Metro Demo Medicals",
  ];
  shopNames.forEach((name, i) => {
    const city = cities[i % 3],
      coordinates = base[city as keyof typeof base];
    add(
      "shops",
      `SHP-${301 + i}`,
      name,
      i === 10 ? "INACTIVE" : i === 11 ? "CLOSED" : "ACTIVE",
      city,
      {
        owner: `Demo Owner ${i + 1}`,
        phone: `Demo shop phone ${i + 1}`,
        email: `shop${i + 1}@example.test`,
        address: `Fictional pickup ${i + 1}, ${zones[i % 4]} district`,
        zone: zones[i % 4],
        licence: `DEMO-PH-${8000 + i}`,
        licenceExpiry: "2027-12-31",
        hours: "08:00–22:00",
        orders: 0,
        preparationMinutes: 8 + (i % 10),
        acceptanceRate: 92 + (i % 8),
        lat: coordinates[0] + ((i % 4) - 1) * 0.012,
        lng: coordinates[1] + ((i % 3) - 1) * 0.012,
      },
      40 + i,
    );
  });
  const activeStatuses = [
    "NEW",
    "SHOP_ASSIGNED",
    "SHOP_ACCEPTED",
    "PREPARING",
    "READY_FOR_PICKUP",
    "CAPTAIN_ASSIGNED",
    "CAPTAIN_ACCEPTED",
    "GOING_TO_PICKUP",
    "ARRIVED_AT_PICKUP",
    "PICKUP_VERIFIED",
    "PICKED_UP",
    "OUT_FOR_DELIVERY",
    "ARRIVED_AT_DROP",
    "DELIVERY_VERIFIED",
    "DELIVERED",
    "DELIVERY_FAILED",
    "RETURN_REQUESTED",
    "RETURN_AUTHORIZED",
    "RETURNING",
    "RETURNED",
    "CANCELLED",
  ];
  for (let i = 0; i < 480; i++) {
    const city = cities[i % 3],
      shop = data.modules.shops.filter(
        (s) => s.city === city && s.status === "ACTIVE",
      )[i % 3],
      captain = data.modules.captains.filter(
        (c) => c.city === city && c.fields.kycStatus === "APPROVED",
      )[i % 7];
    const day = i < 24 ? 0 : 1 + Math.floor((i - 24) / 8),
      status =
        i < 24
          ? activeStatuses[i % activeStatuses.length]
          : i % 29 === 0
            ? "CANCELLED"
            : i % 37 === 0
              ? "RETURNED"
              : "DELIVERED";
    const amount = 3500 + (i % 7) * 1000,
      distanceKm = Number((1.2 + (i % 85) / 10).toFixed(1)),
      assigned = ![
        "NEW",
        "SHOP_ASSIGNED",
        "SHOP_ACCEPTED",
        "PREPARING",
        "READY_FOR_PICKUP",
        "CANCELLED",
      ].includes(status);
    const o = add(
      "orders",
      `ORD-${25001 + i}`,
      `Medical package ${25001 + i}`,
      status,
      city,
      {
        externalId: `DEMO-EXT-${90000 + i}`,
        customer: `Demo Customer ${i + 1}`,
        area: `${zones[i % 4]} ${city}`,
        shopId: status === "NEW" ? null : shop.id,
        shop: status === "NEW" ? "Unassigned" : shop.name,
        captainId: assigned ? captain.id : null,
        captain: assigned ? captain.name : "Unassigned",
        paymentMethod: i % 4 === 0 ? "COD" : "PREPAID",
        amount,
        distanceKm,
        package: "Sealed fictional medical package",
        itemCount: 1 + (i % 4),
        pricingVersion: 1,
        commissionPercent: 20,
        feeSnapshot: amount,
        notes:
          "Demo package only. No prescription or real customer information.",
        pickupLat: shop.fields.lat,
        pickupLng: shop.fields.lng,
        dropLat: Number(shop.fields.lat) + 0.018,
        dropLng: Number(shop.fields.lng) + 0.012,
        pickupMinutes: 5 + (i % 12),
        deliveryMinutes: 14 + (i % 29),
      },
      day,
    );
    o.createdAt = new Date(
      new Date(at(day)).getTime() - (i % 18) * 28 * 60000,
    ).toISOString();
    o.updatedAt = o.createdAt;
    o.events[0].at = o.createdAt;
    if (status === "DELIVERED") {
      captain.fields.deliveries = Number(captain.fields.deliveries) + 1;
      captain.fields.earnings = Number(captain.fields.earnings) + amount * 0.8;
      add(
        "earnings",
        `ERN-${i + 1}`,
        `Delivery earning · ${o.id}`,
        "APPROVED",
        city,
        {
          captainId: captain.id,
          captain: captain.name,
          orderId: o.id,
          type: "DELIVERY",
          amount: amount * 0.8,
          reason: "Completed demo delivery",
          reference: o.id,
        },
        day,
      );
    }
    shop.fields.orders = Number(shop.fields.orders) + 1;
    const payment = add(
      "payments",
      `PAY-${i + 1}`,
      `Payment · ${o.id}`,
      status === "CANCELLED"
        ? "REFUNDED"
        : status === "DELIVERED"
          ? "PAID"
          : "PENDING",
      city,
      {
        orderId: o.id,
        method: o.fields.paymentMethod,
        amount,
        reference: `DEMO-TXN-${7000 + i}`,
      },
      day,
    );
    payment.createdAt = o.createdAt;
    if (i % 4 === 0 && status === "DELIVERED")
      add(
        "cod",
        `COD-${i + 1}`,
        `Cash collection · ${o.id}`,
        i % 12 === 0 ? "COLLECTED" : i % 8 === 0 ? "SUBMITTED" : "RECONCILED",
        city,
        {
          orderId: o.id,
          captainId: captain.id,
          captain: captain.name,
          amount,
          reference: `DEMO-CASH-${i + 1}`,
        },
        day,
      );
    if (status === "DELIVERY_FAILED")
      add(
        "failed-deliveries",
        `FAIL-${i + 1}`,
        `Delivery exception · ${o.id}`,
        "OPEN",
        city,
        {
          orderId: o.id,
          captainId: captain.id,
          reason: "Fictional customer unavailable",
          captain: captain.name,
        },
        day,
      );
    if (
      [
        "RETURN_REQUESTED",
        "RETURN_AUTHORIZED",
        "RETURNING",
        "RETURNED",
      ].includes(status)
    )
      add(
        "returns",
        `RET-${i + 1}`,
        `Return · ${o.id}`,
        (
          {
            RETURN_REQUESTED: "REQUESTED",
            RETURN_AUTHORIZED: "AUTHORIZED",
            RETURNING: "RETURNING",
            RETURNED: "RETURNED",
          } as Record<string, string>
        )[status],
        city,
        {
          orderId: o.id,
          shop: shop.name,
          amount: 2000,
          reason: "Demo package handover exception",
        },
        day,
      );
  }
  data.modules.captains.forEach((c, i) => {
    if (c.fields.kycStatus === "APPROVED")
      c.status = data.modules.orders.some(
        (o) =>
          o.fields.captainId === c.id &&
          !["DELIVERED", "CANCELLED", "RETURNED"].includes(o.status),
      )
        ? "BUSY"
        : i % 4 === 0
          ? "OFFLINE"
          : "ONLINE";
    if (i < 18)
      add(
        "settlements",
        `STL-${i + 1}`,
        `Weekly settlement ${i + 1}`,
        ["PENDING", "APPROVED", "PROCESSING", "COMPLETED", "FAILED"][i % 5],
        c.city,
        {
          captainId: c.id,
          captain: c.name,
          amount: Math.max(10000, Number(c.fields.earnings) - 5000),
          reference: `DEMO-STL-${i + 1}`,
          bankAccount: c.fields.bankAccount,
        },
        i % 9,
      );
  });
  cities.forEach((city, i) => {
    const coordinates = base[city as keyof typeof base];
    zones.forEach((zone, j) =>
      add(
        "zones",
        `ZONE-${i * 4 + j + 1}`,
        `${city} ${zone}`,
        "ACTIVE",
        city,
        {
          maxDistanceKm: 12 + j * 2,
          captains: 3 + j,
          hours: "06:00–23:00",
          lat: coordinates[0] + (j - 1) * 0.02,
          lng: coordinates[1] + (j - 1) * 0.02,
        },
        15,
      ),
    );
    add(
      "pricing",
      `PRC-${i + 1}`,
      `${city} standard delivery`,
      "ACTIVE",
      city,
      {
        baseFee: 3000,
        baseDistanceKm: 2,
        perKm: 1000,
        minimumFee: 3000,
        commissionPercent: 20,
        waitingPerMinute: 200,
        nightCharge: 1500,
        version: 1,
      },
      10,
    );
    add(
      "incentives",
      `INC-${i + 1}`,
      `${city} weekly delivery reward`,
      "ACTIVE",
      city,
      {
        target: 40,
        reward: 50000,
        startDate: at(3).slice(0, 10),
        endDate: new Date(now.getTime() + 4 * 86400000)
          .toISOString()
          .slice(0, 10),
        participants: 8 + i,
        completed: 3 + i,
      },
      3,
    );
  });
  const subjects = [
    "Earning clarification",
    "Package not ready",
    "KYC resubmission help",
    "App login issue",
    "Pickup address question",
    "Delivery handover issue",
    "Cash reconciliation",
    "Document expiry reminder",
    "Vehicle update",
    "Order acceptance query",
    "Settlement reference",
    "Notification settings",
  ];
  subjects.forEach((name, i) => {
    const c = data.modules.captains[i];
    const r = add(
      "support",
      `TKT-${4001 + i}`,
      name,
      [
        "OPEN",
        "IN_PROGRESS",
        "WAITING_FOR_RESPONSE",
        "ESCALATED",
        "RESOLVED",
        "CLOSED",
      ][i % 6],
      c.city,
      {
        captainId: c.id,
        captain: c.name,
        category: [
          "PAYMENT",
          "PICKUP",
          "KYC",
          "TECHNICAL",
          "ACCOUNT",
          "DELIVERY",
        ][i % 6],
        priority: ["LOW", "MEDIUM", "HIGH", "URGENT"][i % 4],
        assignee: i % 3 ? "Demo Support Agent" : "Unassigned",
        description:
          "A fictional support request to explore the support workflow.",
      },
      i % 6,
    );
    r.events.push({
      at: at(i % 6),
      action: "Message",
      actor: c.name,
      note: "Please help me review this demo request.",
    });
  });
  [0, 1, 2].forEach((i) => {
    const c = data.modules.captains[i];
    add(
      "sos",
      `SOS-${i + 1}`,
      ["Demo vehicle breakdown", "Demo unsafe pickup", "Demo minor accident"][
        i
      ],
      ["OPEN", "ACKNOWLEDGED", "RESPONDING"][i],
      c.city,
      {
        captainId: c.id,
        captain: c.name,
        priority: i === 2 ? "CRITICAL" : "HIGH",
        location: `Fictional ${c.city} ${zones[i]}`,
        responder: "Unassigned",
        lat: c.fields.lat,
        lng: c.fields.lng,
      },
      0,
    );
  });
  [
    "Weekend incentive",
    "Safety training reminder",
    "KYC renewal reminder",
    "New service area",
    "App maintenance notice",
    "Weekly earnings statement",
  ].forEach((name, i) =>
    add(
      "notifications",
      `CMP-${i + 1}`,
      name,
      ["SENT", "SENT", "SCHEDULED", "DRAFT", "CANCELLED", "SENT"][i],
      cities[i % 3],
      {
        title: name,
        description:
          "A fictional Pickus announcement for demonstration purposes.",
        audience: ["All captains", "Online captains", "Pending KYC"][i % 3],
        category: ["INCENTIVE", "TRAINING", "KYC", "GENERAL"][i % 4],
        destination: "HOME",
        recipients: i === 0 ? 36 : i === 1 ? 21 : i === 5 ? 28 : 0,
        opened: i === 0 ? 27 : i === 1 ? 16 : i === 5 ? 19 : 0,
        clicked: i === 0 ? 12 : i === 1 ? 8 : i === 5 ? 9 : 0,
        scheduledAt:
          i === 2 ? new Date(now.getTime() + 86400000).toISOString() : null,
      },
      i + 1,
    ),
  );
  add(
    "app-config",
    "CFG-1",
    "Pickus Captain",
    "PUBLISHED",
    "Chennai",
    {
      version: 1,
      supportEmail: "support@example.test",
      supportPhone: "Demo support line",
      minimumVersion: "1.0.0",
      latestVersion: "1.2.0",
      maintenance: false,
      mandatoryUpdate: false,
      acceptanceTimeout: 30,
      maxOrders: 1,
      notes: "Sandbox configuration. Does not change the Flutter app.",
    },
    4,
  );
  [
    "Privacy Policy",
    "Terms and Conditions",
    "Captain Agreement",
    "Medical Package Handling Policy",
    "Cancellation Policy",
    "Data Deletion Policy",
  ].forEach((name, i) =>
    add(
      "legal",
      `DOC-${i + 1}`,
      name,
      i < 3 ? "PUBLISHED" : "DRAFT",
      "Chennai",
      {
        language: "English",
        version: 1,
        effectiveDate: now.toISOString().slice(0, 10),
        content: `DEMO DOCUMENT — NOT LEGAL ADVICE\n\n${name}\n\nThis fictional content is provided to demonstrate drafting, review and publication. It is not an approved policy and must not be used for real operations.\n\nCaptains should follow the authorized package handling process and contact support when an issue occurs.`,
      },
      i + 1,
    ),
  );
  [
    "Third-party orders",
    "Google Maps",
    "Firebase Cloud Messaging",
    "KYC provider",
    "SMS provider",
    "Payment gateway",
    "Payout provider",
    "Object storage",
    "Email provider",
  ].forEach((name, i) =>
    add(
      "integrations",
      `INT-${i + 1}`,
      name,
      [
        "CONNECTED",
        "PENDING",
        "PENDING",
        "PENDING",
        "PENDING",
        "ERROR",
        "DISABLED",
        "CONNECTED",
        "CONNECTED",
      ][i],
      "Chennai",
      {
        provider: `Demo ${name}`,
        lastSuccess: i % 3 ? at(1) : at(),
        errors: i === 5 ? 4 : 0,
        latencyMs: 45 + i * 13,
        notes: "Simulated connection health. No external request is made.",
      },
      3,
    ),
  );
  [
    "API service",
    "PostgreSQL",
    "PostgreSQL notification worker",
    "Notification worker",
    "Order synchronization",
    "Storage",
  ].forEach((name, i) =>
    add(
      "health",
      `SYS-${i + 1}`,
      name,
      i === 4 ? "DEGRADED" : "HEALTHY",
      "Chennai",
      {
        uptime: "99.9%",
        latencyMs: 12 + i * 8,
        errors: i === 4 ? 3 : 0,
        notes: "Synthetic operational metrics.",
      },
      0,
    ),
  );
  [
    ["Business name", "Pickus", "Business"],
    ["Currency", "INR", "Business"],
    ["Default timezone", "Asia/Kolkata", "Business"],
    ["Assignment timeout", "30 seconds", "Delivery"],
    ["Support hours", "06:00–23:00", "Communication"],
    ["Bulk campaign approval", "Required", "Security"],
  ].forEach(([name, value, group], i) =>
    add(
      "settings",
      `SET-${i + 1}`,
      name,
      "ACTIVE",
      "Chennai",
      { value, group },
      5,
    ),
  );
  add(
    "dashboard-config",
    "DASH-1",
    "Operations dashboard",
    "ACTIVE",
    "Chennai",
    { showRevenue: true, showEarnings: true },
    0,
  );
  return data;
}
