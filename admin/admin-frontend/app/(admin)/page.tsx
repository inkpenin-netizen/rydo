"use client";
import { Guard } from "../../components/shell";
import { OperationsDashboard } from "../../features/operations-dashboard";

export default function Page() {
  return <Guard permission="dashboard.view"><OperationsDashboard /></Guard>;
}