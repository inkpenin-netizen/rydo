"use client";
import { use } from "react";
import { Guard } from "../../../../components/shell";
import { ModulePage } from "../../../../features/demo/module";
import { TrackingPage } from "../../../../features/demo/tracking";
import { AnalyticsPage } from "../../../../features/demo/dashboard";
import { DispatchPage } from "../../../../features/demo/dispatch";
import { PricingPage } from "../../../../features/demo/pricing";
import { DemoAudit } from "../../../../features/demo/audit";
export default function Page({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module } = use(params);
  return (
    <Guard permission="demo.view">
      {module === "tracking" ? (
        <TrackingPage />
      ) : module === "dispatch" ? (
        <DispatchPage />
      ) : module === "analytics" || module === "reports" ? (
        <AnalyticsPage reports={module === "reports"} />
      ) : module === "pricing" ? (
        <PricingPage />
      ) : module === "audit" ? (
        <DemoAudit />
      ) : (
        <ModulePage key={module} moduleKey={module} />
      )}
    </Guard>
  );
}
