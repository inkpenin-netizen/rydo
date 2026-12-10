import type { Row } from "../../lib/demo";
export function availableActions(
  module: string,
  row: Row,
  all: string[],
  orders: Row[],
) {
  const status = row.status;
  let allowed: string[] | null = null;
  if (module === "orders") {
    const next = [
      "SHOP_ASSIGNED",
      "SHOP_ACCEPTED",
      "PREPARING",
      "CAPTAIN_ASSIGNED",
      "CAPTAIN_ACCEPTED",
      "GOING_TO_PICKUP",
      "ARRIVED_AT_PICKUP",
      "PICKUP_VERIFIED",
      "PICKED_UP",
      "OUT_FOR_DELIVERY",
      "ARRIVED_AT_DROP",
      "DELIVERY_VERIFIED",
    ];
    allowed = [
      ...(["NEW", "SHOP_ASSIGNED"].includes(status) ? ["Assign shop"] : []),
      ...(["READY_FOR_PICKUP", "CAPTAIN_ASSIGNED"].includes(status)
        ? ["Assign captain"]
        : []),
      ...(next.includes(status) ? ["Advance order"] : []),
      ...([
        "NEW",
        "SHOP_ASSIGNED",
        "SHOP_ACCEPTED",
        "PREPARING",
        "READY_FOR_PICKUP",
        "CAPTAIN_ASSIGNED",
      ].includes(status)
        ? ["Cancel order"]
        : []),
      ...([
        "PICKED_UP",
        "OUT_FOR_DELIVERY",
        "ARRIVED_AT_DROP",
        "DELIVERY_VERIFIED",
      ].includes(status)
        ? ["Report failed delivery"]
        : []),
      ...(status === "DELIVERY_FAILED"
        ? ["Request return", "Authorize return"]
        : []),
      ...(status === "RETURN_REQUESTED" ? ["Authorize return"] : []),
      ...(["RETURN_AUTHORIZED", "RETURNING"].includes(status)
        ? ["Complete return"]
        : []),
    ];
  } else if (module === "captains") {
    const active = orders.some(
      (o) =>
        o.fields.captainId === row.id &&
        !["DELIVERED", "RETURNED", "CANCELLED"].includes(o.status),
    );
    allowed = [
      ...(status === "OFFLINE" && row.fields.kycStatus === "APPROVED"
        ? ["Go online"]
        : []),
      ...(!active && status === "ONLINE" ? ["Go offline"] : []),
      ...(!active && !["SUSPENDED", "BLOCKED"].includes(status)
        ? ["Suspend", "Block"]
        : []),
      ...(["SUSPENDED", "BLOCKED"].includes(status) &&
      row.fields.kycStatus === "APPROVED"
        ? ["Reactivate"]
        : []),
    ];
  } else if (module === "kyc")
    allowed = ["PENDING", "UNDER_REVIEW", "RESUBMISSION_REQUIRED"].includes(
      status,
    )
      ? [
          ...(["PENDING", "RESUBMISSION_REQUIRED"].includes(status)
            ? ["Start review"]
            : []),
          ...(row.documents.length >= 5 ? ["Approve KYC"] : []),
          "Reject KYC",
          "Request resubmission",
        ]
      : [];
  else if (module === "settlements")
    allowed =
      (
        {
          PENDING: ["Approve settlement"],
          APPROVED: ["Simulate processing"],
          PROCESSING: ["Simulate confirmation", "Mark failed"],
        } as Record<string, string[]>
      )[status] ?? [];
  else if (module === "earnings")
    allowed = status === "PENDING" ? ["Approve adjustment"] : [];
  else if (module === "payments")
    allowed =
      status === "PAID"
        ? ["Record refund"]
        : ["PENDING", "FAILED"].includes(status)
          ? ["Record reconciliation"]
          : [];
  else if (module === "cod")
    allowed =
      status === "COLLECTED"
        ? ["Record submission"]
        : status === "SUBMITTED"
          ? ["Reconcile"]
          : [];
  else if (module === "notifications")
    allowed =
      status === "DRAFT"
        ? ["Simulate send", "Schedule", "Cancel campaign"]
        : status === "SCHEDULED"
          ? ["Simulate send", "Cancel campaign"]
          : [];
  else if (module === "sos")
    allowed =
      status === "OPEN"
        ? ["Acknowledge", "Assign responder"]
        : ["ACKNOWLEDGED", "RESPONDING"].includes(status)
          ? ["Assign responder", "Resolve"]
          : [];
  else if (module === "support")
    allowed = ["RESOLVED", "CLOSED"].includes(status)
      ? ["Reopen"]
      : [
          "Assign agent",
          "Reply",
          ...(status !== "ESCALATED" ? ["Escalate"] : []),
          "Resolve",
        ];
  else if (module === "returns")
    allowed =
      status === "REQUESTED"
        ? ["Authorize return"]
        : status === "AUTHORIZED"
          ? ["Start return", "Complete return"]
          : status === "RETURNING"
            ? ["Complete return"]
            : [];
  else if (module === "app-config" || module === "legal")
    allowed = [
      ...(status === "DRAFT" ? ["Publish"] : []),
      ...(row.versions?.length ? ["Rollback"] : []),
    ];
  return allowed ? [...allowed, "Add note"] : all;
}
