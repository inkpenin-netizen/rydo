import { randomUUID } from "node:crypto";
import type { PrismaClient, Prisma } from "@prisma/client";
import { HttpError } from "../errors.js";
import { moduleFor, modules } from "./catalog.js";
import { emptyWorkspace } from "./empty.js";
import type { DemoRecord, Scalar, Workspace } from "./types.js";
const terminal = ["DELIVERED", "CANCELLED", "RETURNED"];
const nextOrder: Record<string, string> = {
  SHOP_ASSIGNED: "SHOP_ACCEPTED",
  SHOP_ACCEPTED: "PREPARING",
  PREPARING: "READY_FOR_PICKUP",
  CAPTAIN_ASSIGNED: "CAPTAIN_ACCEPTED",
  CAPTAIN_ACCEPTED: "GOING_TO_PICKUP",
  GOING_TO_PICKUP: "ARRIVED_AT_PICKUP",
  ARRIVED_AT_PICKUP: "PICKUP_VERIFIED",
  PICKUP_VERIFIED: "PICKED_UP",
  PICKED_UP: "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "ARRIVED_AT_DROP",
  ARRIVED_AT_DROP: "DELIVERY_VERIFIED",
  DELIVERY_VERIFIED: "DELIVERED",
};
const forbidden = (message: string): never => {
  throw new HttpError(409, message);
};
const json = (data: Workspace) => data as unknown as Prisma.InputJsonValue;
export async function workspace(db: PrismaClient) {
  const row = await db.demoWorkspace.upsert({
    where: { id: "sandbox" },
    create: { id: "sandbox", data: json(emptyWorkspace()) },
    update: {},
  });
  return row.data as unknown as Workspace;
}
export async function changeWorkspace<T>(
  db: PrismaClient,
  actor: string,
  action: string,
  change: (data: Workspace, tx: Prisma.TransactionClient) => T | Promise<T>,
) {
  await workspace(db);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "DemoWorkspace" WHERE id = 'sandbox' FOR UPDATE`;
    const current = await tx.demoWorkspace.findUniqueOrThrow({
        where: { id: "sandbox" },
      }),
      data = current.data as unknown as Workspace;
    const result = await change(data, tx);
    await tx.demoWorkspace.update({
      where: { id: "sandbox" },
      data: { data: json(data) },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor,
        action: `demo.${action}`,
        resourceId: "sandbox",
        details: { simulation: true },
      },
    });
    return result;
  });
}
function find(data: Workspace, module: string, id: string) {
  const row = Object.hasOwn(data.modules, module)
    ? data.modules[module]?.find((r) => r.id === id)
    : undefined;
  if (!row) throw new HttpError(404, "Demo record not found");
  return row;
}
function event(row: DemoRecord, action: string, actor: string, note: string) {
  row.updatedAt = new Date().toISOString();
  row.events.push({ at: row.updatedAt, action, actor, note });
}
function requireState(row: DemoRecord, allowed: string[]) {
  if (!allowed.includes(row.status))
    forbidden(`This action is unavailable while status is ${row.status}`);
}
function financialRecord(
  data: Workspace,
  module: string,
  id: string,
  name: string,
  source: DemoRecord,
  fields: Record<string, Scalar>,
  status: string,
) {
  if (data.modules[module].some((r) => r.id === id)) return;
  const now = new Date().toISOString();
  data.modules[module].unshift({
    id,
    name,
    status,
    city: source.city,
    createdAt: now,
    updatedAt: now,
    fields,
    documents: [],
    events: [
      {
        at: now,
        action: "Created by demo workflow",
        actor: "Demo system",
        note: source.id,
      },
    ],
  });
}
function settleDelivery(data: Workspace, order: DemoRecord) {
  if (!order.fields.captainId) return;
  const captain = find(data, "captains", String(order.fields.captainId));
  if (
    !data.modules.earnings.some(
      (r) => r.fields.orderId === order.id && r.fields.type === "DELIVERY",
    )
  ) {
    const amount = Math.round(
      (Number(order.fields.amount) *
        (100 - Number(order.fields.commissionPercent ?? 20))) /
        100,
    );
    financialRecord(
      data,
      "earnings",
      `ERN-${order.id}`,
      `Delivery earning · ${order.id}`,
      order,
      {
        captainId: captain.id,
        captain: captain.name,
        orderId: order.id,
        type: "DELIVERY",
        amount,
        reason: "Completed simulated delivery",
        reference: order.id,
      },
      "APPROVED",
    );
    captain.fields.earnings = Number(captain.fields.earnings) + amount;
    captain.fields.deliveries = Number(captain.fields.deliveries) + 1;
  }
  const payment = data.modules.payments.find(
    (p) => p.fields.orderId === order.id,
  );
  if (payment) payment.status = "PAID";
  if (order.fields.paymentMethod === "COD")
    financialRecord(
      data,
      "cod",
      `COD-${order.id}`,
      `Cash collection · ${order.id}`,
      order,
      {
        orderId: order.id,
        captainId: captain.id,
        captain: captain.name,
        amount: order.fields.amount,
        reference: "Awaiting demo reconciliation",
      },
      "COLLECTED",
    );
  captain.status = "ONLINE";
}
export function validateValues(module: string, values: Record<string, Scalar>) {
  const definition = moduleFor(module);
  if (!definition) throw new HttpError(404, "Unknown demo module");
  const result: Record<string, Scalar> = {};
  for (const key of Object.keys(values))
    if (!definition.fields.some((f) => f.key === key))
      throw new HttpError(400, `Unsupported field: ${key}`);
  for (const field of definition.fields) {
    const value = values[field.key];
    if (value === undefined || value === null || value === "") {
      if (field.required)
        throw new HttpError(400, `${field.label} is required`);
      result[field.key] = field.type === "checkbox" ? false : "";
      continue;
    }
    if (field.type === "number" || field.type === "money") {
      if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < (field.min ?? 0) ||
        value > (field.max ?? 100000000)
      )
        throw new HttpError(400, `Invalid ${field.label}`);
      if (field.type === "money" && !Number.isSafeInteger(value))
        throw new HttpError(400, "Send currency in integer paise");
      result[field.key] = value;
    } else if (field.type === "checkbox") {
      if (typeof value !== "boolean")
        throw new HttpError(400, `Invalid ${field.label}`);
      result[field.key] = value;
    } else {
      if (typeof value !== "string" || value.length > 10000)
        throw new HttpError(400, `Invalid ${field.label}`);
      const clean = value.trim();
      if (field.required && !clean)
        throw new HttpError(400, `${field.label} is required`);
      if (field.options && !field.options.includes(clean))
        throw new HttpError(400, `Invalid ${field.label}`);
      if (field.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(clean))
        throw new HttpError(400, "Use a valid date");
      if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean))
        throw new HttpError(400, "Use a valid email");
      result[field.key] = clean;
    }
  }
  if (
    result.startDate &&
    result.endDate &&
    String(result.startDate) > String(result.endDate)
  )
    throw new HttpError(400, "End date must be after start date");
  return result;
}
export function saveRecord(
  data: Workspace,
  module: string,
  id: string | null,
  values: Record<string, Scalar>,
  actor: string,
) {
  const definition = moduleFor(module);
  if (!definition || !(id ? definition.edit : definition.create))
    throw new HttpError(403, "This record cannot be edited here");
  const validated = validateValues(module, values);
  let row: DemoRecord;
  if (id) {
    row = find(data, module, id);
    if (module === "app-config" || module === "legal" || module === "pricing") {
      row.versions ??= [];
      row.versions.push({
        at: row.updatedAt,
        version: Number(row.fields.version ?? 1),
        fields: structuredClone(row.fields),
        status: row.status,
      });
      row.status = "DRAFT";
      row.fields.version = Number(row.fields.version ?? 1) + 1;
    }
  } else {
    const now = new Date().toISOString();
    row = {
      id: `DEMO-${module.toUpperCase().slice(0, 4)}-${randomUUID().slice(0, 8)}`,
      name: String(validated.name ?? definition.singular),
      status: definition.statuses[0],
      city: String(validated.city ?? "Chennai"),
      createdAt: now,
      updatedAt: now,
      fields: {},
      events: [],
      documents: [],
    };
    data.modules[module].unshift(row);
    if (module === "captains") {
      row.status = "PENDING";
      row.fields = {
        kycStatus: "PENDING",
        deliveries: 0,
        earnings: 0,
        rating: 0,
        lat: 13.0827,
        lng: 80.2707,
        lastGpsAt: now,
      };
      const kyc: DemoRecord = {
        ...structuredClone(row),
        id: `KYC-${row.id}`,
        fields: { captainId: row.id, submittedAt: now, reviewer: "Unassigned" },
      };
      data.modules.kyc.unshift(kyc);
    }
    if (module === "orders") {
      row.status = "NEW";
      Object.assign(row.fields, {
        shopId: null,
        shop: "Unassigned",
        captainId: null,
        captain: "Unassigned",
        commissionPercent: 20,
        pricingVersion: 1,
        feeSnapshot: validated.amount,
        externalId: `DEMO-MANUAL-${row.id}`,
      });
    }
    if (module === "shops")
      Object.assign(row.fields, { orders: 0, preparationMinutes: 12 });
    if (module === "notifications")
      Object.assign(row.fields, { recipients: 0, opened: 0, clicked: 0 });
    if (module === "legal" || module === "pricing") row.fields.version = 1;
    if (
      ["earnings", "settlements", "support", "sos"].includes(module) &&
      validated.captainId
    ) {
      const captain = find(data, "captains", String(validated.captainId));
      row.fields.captain = captain.name;
    }
  }
  row.name = String(validated.name ?? row.name);
  row.city = String(validated.city ?? row.city);
  for (const [key, value] of Object.entries(validated))
    if (key !== "name" && key !== "city") row.fields[key] = value;
  event(
    row,
    id ? "Record updated" : "Record created",
    actor,
    "Demo record saved",
  );
  return row;
}
export type ActionInput = {
  action: string;
  note?: string;
  targetId?: string;
  proofCode?: string;
  confirmed?: boolean;
};
export function act(
  data: Workspace,
  module: string,
  id: string,
  input: ActionInput,
  actor: string,
) {
  const definition = moduleFor(module),
    row = find(data, module, id),
    note = input.note?.trim() ?? "";
  if (!definition?.actions.includes(input.action) &&
      !(input.action === "Assign captain" && definition?.actions.includes("Assign rider")))
    throw new HttpError(400, "Unsupported action");
  if (input.action === "Add note") {
    if (!note) throw new HttpError(400, "Enter a note");
    event(row, "Internal note", actor, note);
    return row;
  }
  const reason = () => {
    if (!note) throw new HttpError(400, "A reason or reference is required");
  };
  const target = (key: string) => {
    if (!input.targetId) throw new HttpError(400, "Select a record");
    return find(data, key, input.targetId);
  };
  if (module === "orders") {
    if (input.action === "Assign shop") {
      requireState(row, ["NEW", "SHOP_ASSIGNED"]);
      const shop = target("shops");
      if (shop.status !== "ACTIVE" || shop.city !== row.city)
        forbidden("Choose an active shop in this city");
      Object.assign(row.fields, {
        shopId: shop.id,
        shop: shop.name,
        pickupLat: shop.fields.lat,
        pickupLng: shop.fields.lng,
      });
      row.status = "SHOP_ASSIGNED";
    } else if (input.action === "Assign rider" || input.action === "Assign captain") {
      requireState(row, ["READY_FOR_PICKUP", "CAPTAIN_ASSIGNED"]);
      const captain = target("captains");
      if (
        captain.city !== row.city ||
        captain.fields.kycStatus !== "APPROVED" ||
        !["ONLINE", "BUSY"].includes(captain.status)
      )
        forbidden("Choose an online, KYC-approved rider in this city");
      if (
        data.modules.orders.some(
          (o) =>
            o.id !== row.id &&
            o.fields.captainId === captain.id &&
            !terminal.includes(o.status),
        )
      )
        forbidden("Rider already has an active package");
      if (captain.status === "BUSY" && row.fields.captainId !== captain.id)
        forbidden("Rider is unavailable");
      const old = row.fields.captainId;
      if (old && old !== captain.id)
        find(data, "captains", String(old)).status = "ONLINE";
      captain.status = "BUSY";
      Object.assign(row.fields, {
        captainId: captain.id,
        captain: captain.name,
      });
      row.status = "CAPTAIN_ASSIGNED";
    } else if (input.action === "Advance order") {
      const next = nextOrder[row.status];
      if (!next)
        forbidden("Assign a shop or rider, or use the exception workflow first");
      if (["PICKUP_VERIFIED", "DELIVERY_VERIFIED"].includes(next)) {
        if (input.proofCode !== "123456")
          throw new HttpError(
            400,
            "Use the displayed demo verification code: 123456",
          );
        if (next === "PICKUP_VERIFIED" && !input.confirmed)
          throw new HttpError(
            400,
            "Confirm the fictional package seal is intact",
          );
      }
      row.status = next;
      if (next === "DELIVERED") settleDelivery(data, row);
    } else if (input.action === "Cancel order") {
      reason();
      requireState(row, [
        "NEW",
        "SHOP_ASSIGNED",
        "SHOP_ACCEPTED",
        "PREPARING",
        "READY_FOR_PICKUP",
        "CAPTAIN_ASSIGNED",
      ]);
      row.status = "CANCELLED";
      if (row.fields.captainId)
        find(data, "captains", String(row.fields.captainId)).status = "ONLINE";
    } else if (input.action === "Report failed delivery") {
      reason();
      requireState(row, [
        "PICKED_UP",
        "OUT_FOR_DELIVERY",
        "ARRIVED_AT_DROP",
        "DELIVERY_VERIFIED",
      ]);
      row.status = "DELIVERY_FAILED";
      financialRecord(
        data,
        "failed-deliveries",
        `FAIL-${row.id}`,
        `Delivery exception · ${row.id}`,
        row,
        { orderId: row.id, captainId: row.fields.captainId, reason: note },
        "OPEN",
      );
    } else if (input.action === "Request return") {
      reason();
      requireState(row, ["DELIVERY_FAILED"]);
      row.status = "RETURN_REQUESTED";
      financialRecord(
        data,
        "returns",
        `RET-${row.id}`,
        `Return · ${row.id}`,
        row,
        { orderId: row.id, shop: row.fields.shop, reason: note, amount: 2000 },
        "REQUESTED",
      );
    } else if (input.action === "Authorize return") {
      reason();
      requireState(row, ["DELIVERY_FAILED", "RETURN_REQUESTED"]);
      row.status = "RETURN_AUTHORIZED";
      financialRecord(
        data,
        "returns",
        `RET-${row.id}`,
        `Return · ${row.id}`,
        row,
        { orderId: row.id, shop: row.fields.shop, reason: note, amount: 2000 },
        "AUTHORIZED",
      );
      const ret = data.modules.returns.find((r) => r.fields.orderId === row.id);
      if (ret) ret.status = "AUTHORIZED";
    } else if (input.action === "Complete return") {
      reason();
      requireState(row, ["RETURN_AUTHORIZED", "RETURNING"]);
      if (input.proofCode !== "123456")
        throw new HttpError(400, "Use demo handover code 123456");
      row.status = "RETURNED";
      if (row.fields.captainId)
        find(data, "captains", String(row.fields.captainId)).status = "ONLINE";
      const ret = data.modules.returns.find((r) => r.fields.orderId === row.id);
      if (ret) ret.status = "RETURNED";
    }
  } else if (module === "captains") {
    if (
      ["Suspend", "Block", "Go offline"].includes(input.action) &&
      data.modules.orders.some(
        (o) => o.fields.captainId === row.id && !terminal.includes(o.status),
      )
    )
      forbidden(
        "Resolve or reassign the active delivery before changing availability",
      );
    if (["Suspend", "Block"].includes(input.action)) reason();
    if (
      ["Go online", "Reactivate"].includes(input.action) &&
      row.fields.kycStatus !== "APPROVED"
    )
      forbidden("Approve mandatory KYC before activating a rider");
    if (
      input.action === "Go online" &&
      ["SUSPENDED", "BLOCKED"].includes(row.status)
    )
      forbidden("Reactivate the rider first");
    row.status = (
      {
        "Go online": "ONLINE",
        "Go offline": "OFFLINE",
        Suspend: "SUSPENDED",
        Block: "BLOCKED",
        Reactivate: "OFFLINE",
      } as Record<string, string>
    )[input.action];
  } else if (module === "kyc") {
    const captain = find(data, "captains", String(row.fields.captainId));
    if (input.action === "Start review") {
      requireState(row, ["PENDING", "RESUBMISSION_REQUIRED"]);
      row.status = "UNDER_REVIEW";
    } else {
      requireState(row, ["PENDING", "UNDER_REVIEW", "RESUBMISSION_REQUIRED"]);
      if (input.action === "Approve KYC" && row.documents.length < 5)
        forbidden("Mandatory fictional documents have not been submitted");
      if (input.action !== "Approve KYC") reason();
      row.status =
        input.action === "Approve KYC"
          ? "APPROVED"
          : input.action === "Reject KYC"
            ? "REJECTED"
            : "RESUBMISSION_REQUIRED";
      for (const doc of row.documents) doc.status = row.status;
      captain.documents = structuredClone(row.documents);
    }
    row.fields.reviewer = actor;
    captain.fields.kycStatus = row.status;
    if (row.status === "APPROVED") captain.status = "OFFLINE";
    event(captain, "KYC updated", actor, note || row.status);
  } else if (
    module === "shops" ||
    module === "zones" ||
    module === "incentives" ||
    module === "pricing"
  ) {
    if (
      input.action === "Deactivate" &&
      module === "shops" &&
      data.modules.orders.some(
        (o) => o.fields.shopId === row.id && !terminal.includes(o.status),
      )
    )
      forbidden("Resolve active orders before deactivating this shop");
    row.status = (
      {
        Activate: "ACTIVE",
        Deactivate: "INACTIVE",
        "Close shop": "CLOSED",
        Pause: "PAUSED",
        Complete: "COMPLETED",
      } as Record<string, string>
    )[input.action];
  } else if (module === "settlements") {
    const transitions: Record<string, [string, string]> = {
      "Approve settlement": ["PENDING", "APPROVED"],
      "Simulate processing": ["APPROVED", "PROCESSING"],
      "Simulate confirmation": ["PROCESSING", "COMPLETED"],
      "Mark failed": ["PROCESSING", "FAILED"],
    };
    const transition = transitions[input.action];
    requireState(row, [transition[0]]);
    reason();
    row.status = transition[1];
    row.fields.reference = note;
  } else if (module === "earnings") {
    requireState(row, ["PENDING"]);
    reason();
    row.status = "APPROVED";
    const captain = find(data, "captains", String(row.fields.captainId));
    const amount =
      Number(row.fields.amount) * (row.fields.type === "DEDUCTION" ? -1 : 1);
    captain.fields.earnings = Number(captain.fields.earnings) + amount;
  } else if (module === "payments") {
    reason();
    requireState(
      row,
      input.action === "Record refund" ? ["PAID"] : ["PENDING", "FAILED"],
    );
    row.status = input.action === "Record refund" ? "REFUNDED" : "PAID";
    row.fields.reference = note;
  } else if (module === "cod") {
    reason();
    requireState(
      row,
      input.action === "Record submission" ? ["COLLECTED"] : ["SUBMITTED"],
    );
    row.status =
      input.action === "Record submission" ? "SUBMITTED" : "RECONCILED";
    row.fields.reference = note;
  } else if (module === "support") {
    if (input.action === "Assign agent") {
      reason();
      row.fields.assignee = note;
      row.status = "IN_PROGRESS";
    } else if (input.action === "Reply") {
      reason();
      requireState(row, [
        "OPEN",
        "IN_PROGRESS",
        "WAITING_FOR_RESPONSE",
        "ESCALATED",
      ]);
      row.status = "WAITING_FOR_RESPONSE";
    } else if (input.action === "Resolve") {
      reason();
      requireState(row, [
        "OPEN",
        "IN_PROGRESS",
        "WAITING_FOR_RESPONSE",
        "ESCALATED",
      ]);
      row.status = "RESOLVED";
    } else if (input.action === "Reopen") {
      requireState(row, ["RESOLVED", "CLOSED"]);
      row.status = "OPEN";
    } else {
      reason();
      requireState(row, ["OPEN", "IN_PROGRESS", "WAITING_FOR_RESPONSE"]);
      row.status = "ESCALATED";
    }
  } else if (module === "sos") {
    reason();
    if (input.action === "Acknowledge") {
      requireState(row, ["OPEN"]);
      row.status = "ACKNOWLEDGED";
    } else if (input.action === "Assign responder") {
      requireState(row, ["OPEN", "ACKNOWLEDGED", "RESPONDING"]);
      row.status = "RESPONDING";
      row.fields.responder = note;
    } else {
      requireState(row, ["ACKNOWLEDGED", "RESPONDING"]);
      row.status = "RESOLVED";
    }
  } else if (module === "returns" || module === "failed-deliveries") {
    reason();
    const order = find(data, "orders", String(row.fields.orderId));
    if (input.action === "Authorize return") {
      requireState(order, ["DELIVERY_FAILED", "RETURN_REQUESTED"]);
      order.status = "RETURN_AUTHORIZED";
      row.status = module === "returns" ? "AUTHORIZED" : "RETURN_AUTHORIZED";
      financialRecord(
        data,
        "returns",
        `RET-${order.id}`,
        `Return · ${order.id}`,
        order,
        {
          orderId: order.id,
          shop: order.fields.shop,
          amount: 2000,
          reason: note,
        },
        "AUTHORIZED",
      );
    } else if (input.action === "Start return") {
      requireState(row, ["AUTHORIZED"]);
      row.status = "RETURNING";
      order.status = "RETURNING";
    } else if (input.action === "Complete return") {
      requireState(row, ["AUTHORIZED", "RETURNING"]);
      if (input.proofCode !== "123456")
        throw new HttpError(400, "Use demo handover code 123456");
      row.status = "RETURNED";
      order.status = "RETURNED";
      if (order.fields.captainId)
        find(data, "captains", String(order.fields.captainId)).status =
          "ONLINE";
    } else {
      requireState(order, ["RETURNED", "CANCELLED", "DELIVERED"]);
      row.status = "RESOLVED";
    }
    event(order, input.action, actor, note);
  } else if (module === "notifications") {
    if (input.action === "Cancel campaign") {
      requireState(row, ["DRAFT", "SCHEDULED"]);
      row.status = "CANCELLED";
    } else if (input.action === "Schedule") {
      requireState(row, ["DRAFT"]);
      if (
        !row.fields.scheduledAt ||
        new Date(String(row.fields.scheduledAt)) <= new Date()
      )
        throw new HttpError(
          400,
          "Edit the draft and choose a future schedule date",
        );
      row.status = "SCHEDULED";
    } else {
      requireState(row, ["DRAFT", "SCHEDULED"]);
      const audience = row.fields.audience;
      const recipients =
        audience === "All medical shops"
          ? data.modules.shops.filter((s) => s.status === "ACTIVE").length
          : data.modules.captains.filter((c) =>
              audience === "Online riders"
                ? c.status === "ONLINE"
                : audience === "Pending KYC"
                  ? c.fields.kycStatus !== "APPROVED"
                  : !["BLOCKED", "SUSPENDED"].includes(c.status),
            ).length;
      Object.assign(row.fields, {
        recipients,
        opened: 0,
        clicked: 0,
        sentAt: new Date().toISOString(),
        simulation: true,
      });
      row.status = "SENT";
    }
  } else if (module === "app-config" || module === "legal") {
    if (input.action === "Publish") {
      requireState(row, ["DRAFT"]);
      reason();
      row.status = "PUBLISHED";
      row.fields.publishedAt = new Date().toISOString();
      row.fields.publishedBy = actor;
    } else {
      reason();
      const previous = row.versions?.at(-1);
      if (!previous)
        throw new HttpError(409, "No previous saved version is available");
      const nextVersion = Number(row.fields.version ?? 1) + 1;
      row.versions!.push({
        at: row.updatedAt,
        version: Number(row.fields.version ?? 1),
        fields: structuredClone(row.fields),
        status: row.status,
      });
      row.fields = structuredClone(previous.fields);
      row.status = "DRAFT";
      row.fields.version = nextVersion;
    }
  } else if (module === "integrations") {
    if (input.action === "Disable") row.status = "DISABLED";
    else if (input.action === "Enable") row.status = "PENDING";
    else {
      requireState(row, ["PENDING", "ERROR", "CONNECTED"]);
      row.status = "CONNECTED";
      Object.assign(row.fields, {
        lastSuccess: new Date().toISOString(),
        errors: 0,
        latencyMs: 48,
      });
    }
  } else if (module === "health") {
    row.status = "HEALTHY";
    Object.assign(row.fields, { errors: 0, latencyMs: 15 });
  }
  event(
    row,
    input.action,
    actor,
    note || "Sandbox action completed; no external service was contacted.",
  );
  return row;
}
export function calculatePrice(
  rule: DemoRecord,
  distanceKm: number,
  waitingMinutes: number,
  night: boolean,
) {
  const extraDistance = Math.max(
    0,
    Math.round(distanceKm * 1000) -
      Math.round(Number(rule.fields.baseDistanceKm) * 1000),
  );
  const distanceCharge = Math.round(
      (extraDistance * Number(rule.fields.perKm)) / 1000,
    ),
    waitingCharge = waitingMinutes * Number(rule.fields.waitingPerMinute),
    nightCharge = night ? Number(rule.fields.nightCharge) : 0;
  const total = Math.max(
      Number(rule.fields.minimumFee),
      Number(rule.fields.baseFee) +
        distanceCharge +
        waitingCharge +
        nightCharge,
    ),
    commission = Math.round(
      (total * Number(rule.fields.commissionPercent)) / 100,
    );
  return {
    baseFee: Number(rule.fields.baseFee),
    distanceCharge,
    waitingCharge,
    nightCharge,
    total,
    commission,
    captainEarning: total - commission,
    currency: "INR",
    unit: "paise",
  };
}
export { modules };
