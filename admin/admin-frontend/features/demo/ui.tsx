"use client";
import { useEffect, useRef } from "react";
import { X, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { pretty } from "../../lib/demo";
export function Status({ value }: { value: string }) {
  const good = [
    "ACTIVE",
    "ONLINE",
    "APPROVED",
    "DELIVERED",
    "COMPLETED",
    "RECONCILED",
    "PAID",
    "PUBLISHED",
    "HEALTHY",
    "CONNECTED",
    "RESOLVED",
    "SENT",
    "RETURNED",
  ];
  const bad = [
    "BLOCKED",
    "REJECTED",
    "FAILED",
    "ERROR",
    "CRITICAL",
    "DELIVERY_FAILED",
    "OFFLINE",
  ];
  return (
    <span
      className={`status-pill ${good.includes(value) ? "good" : bad.includes(value) ? "bad" : "warning"}`}
    >
      <i />
      {pretty(value)}
    </span>
  );
}
export function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} style={{ maxWidth: wide ? 760 : 540 }}>
      <header className="row between" style={{ marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        <button
          className="icon-btn"
          aria-label="Close dialog"
          onClick={() => ref.current?.close()}
        >
          <X size={18} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function DemoNote() {
  return <span className="demo-tag">DEMO DATA</span>;
}
export function RecordLink({
  module,
  id,
  children,
}: {
  module: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <Link className="record-link" href={`/demo/${module}/${id}`}>
      {children}
      <ArrowUpRight size={13} />
    </Link>
  );
}
export function Loading() {
  return (
    <div className="stack">
      <div className="skeleton" />
      <div className="skeleton" style={{ height: 300 }} />
    </div>
  );
}
