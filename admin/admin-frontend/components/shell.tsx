"use client";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { BrandLogo } from "./brand-logo";
import { useEffect, useState } from "react";
import {
  Activity,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
  Settings,
  Bell,
  MapPin,
  Package,
  Store,
  FileCheck,
  RotateCcw,
  Wallet,
  CircleDollarSign,
  Receipt,
  Gift,
  Headphones,
  ShieldAlert,
  ChartNoAxesCombined,
  FileBarChart,
  SlidersHorizontal,
  FileText,
  Plug,
  HeartPulse,
  Search,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowUpRight,
  Navigation,
} from "lucide-react";
import { api, ApiError, type Admin } from "../lib/api";
import { useDemoStatus, useWorkspace } from "../lib/demo";
import { Modal } from "../features/demo/ui";
export function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter(),
    path = usePathname(),
    client = useQueryClient(),
    [open, setOpen] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [error, setError] = useState(""),
    [search, setSearch] = useState(""),
    [resetting, setResetting] = useState(false),
    [confirmation, setConfirmation] = useState("");
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => api<Admin>("/auth/me"),
  });
  const demo = useDemoStatus(!!me.data),
    isDemo =
      !!demo.data?.enabled && !!me.data?.permissions.includes("demo.view"),
    workspace = useWorkspace(isDemo);
  useEffect(() => {
    const expired = () => {
      client.clear();
      router.replace("/login?expired=1");
    };
    window.addEventListener("pickus-session-expired", expired);
    return () => window.removeEventListener("pickus-session-expired", expired);
  }, [client, router]);
  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) {
      client.clear();
      router.replace("/login?expired=1");
    }
  }, [me.error, router, client]);
  useEffect(() => {
    setOpen(false);
    setSearch("");
  }, [path]);
  const reset = useMutation({
    mutationFn: () =>
      api("/demo/reset", {
        method: "POST",
        body: JSON.stringify({ confirmation }),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["demo-workspace"] });
      client.invalidateQueries({ queryKey: ["demo-analytics"] });
      setResetting(false);
      setConfirmation("");
    },
  });
  const logout = async () => {
    try {
      await api("/auth/logout", { method: "POST", body: "{}" });
      client.clear();
      router.replace("/login");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  if (me.isPending)
    return (
      <main className="content stack" aria-label="Loading account">
        <div className="skeleton" />
        <div className="skeleton" />
      </main>
    );
  if (!me.data)
    return (
      <div className="page-error card stack">
        <h1>Unable to load your account</h1>
        <p className="error">{me.error?.message}</p>
        <button className="btn" onClick={() => me.refetch()}>
          Try again
        </button>
      </div>
    );
  const allowed = (p: string) => !p || me.data!.permissions.includes(p);
  const liveLinks = [
    { href: "/captains", label: "App captains", icon: Users, permission: "captains.view", group: "Operations" },
    { href: "/delivery", label: "App deliveries", icon: Package, permission: "delivery.view", group: "Operations" },
    { href: "/captain-support", label: "App support", icon: Headphones, permission: "support.view", group: "Operations" },
    { href: "/splash", label: "Splash video", icon: FileText, permission: "app-content.view", group: "Application" },
    {
      href: "/",
      label: "Dashboard",
      icon: LayoutDashboard,
      permission: "dashboard.view",
      group: "Overview",
    },
    {
      href: "/admins",
      label: "Admin management",
      icon: Users,
      permission: "admins.view",
      group: "Administration",
    },
    {
      href: "/roles",
      label: "Roles & permissions",
      icon: ShieldCheck,
      permission: "roles.view",
      group: "Administration",
    },
    {
      href: "/audit",
      label: "Security audit",
      icon: Activity,
      permission: "audit.view",
      group: "Administration",
    },
    {
      href: "/notifications",
      label: "Notifications",
      icon: Bell,
      permission: "notifications.view",
      group: "Communication",
    },
    {
      href: "/account",
      label: "My account",
      icon: Settings,
      permission: "",
      group: "Administration",
    },
  ].filter((l) => allowed(l.permission));
  const demoLinks = [
    {
      key: "dashboard-config",
      label: "Dashboard configuration",
      icon: SlidersHorizontal,
      group: "Administration",
    },
    { key: "", label: "Dashboard", icon: LayoutDashboard, group: "Overview" },
    {
      key: "tracking",
      label: "Live tracking",
      icon: MapPin,
      group: "Overview",
    },
    {
      key: "dispatch",
      label: "Dispatch centre",
      icon: Navigation,
      group: "Overview",
    },
    { key: "orders", label: "Orders", icon: Package, group: "Operations" },
    { key: "shops", label: "Medical shops", icon: Store, group: "Operations" },
    { key: "captains", label: "Captains", icon: Users, group: "Operations" },
    {
      key: "kyc",
      label: "KYC verification",
      icon: FileCheck,
      group: "Operations",
    },
    {
      key: "failed-deliveries",
      label: "Failed deliveries",
      icon: ShieldAlert,
      group: "Operations",
    },
    { key: "returns", label: "Returns", icon: RotateCcw, group: "Operations" },
    { key: "zones", label: "Service zones", icon: MapPin, group: "Operations" },
    {
      key: "pricing",
      label: "Delivery pricing",
      icon: CircleDollarSign,
      group: "Finance",
    },
    {
      key: "earnings",
      label: "Captain earnings",
      icon: Wallet,
      group: "Finance",
    },
    {
      key: "payments",
      label: "Payments",
      icon: CircleDollarSign,
      group: "Finance",
    },
    { key: "cod", label: "COD management", icon: Receipt, group: "Finance" },
    {
      key: "settlements",
      label: "Settlements",
      icon: Wallet,
      group: "Finance",
    },
    { key: "incentives", label: "Incentives", icon: Gift, group: "Finance" },
    {
      key: "notifications",
      label: "Notifications",
      icon: Bell,
      group: "Communication",
    },
    {
      key: "support",
      label: "Support tickets",
      icon: Headphones,
      group: "Communication",
    },
    {
      key: "sos",
      label: "Safety & SOS",
      icon: ShieldAlert,
      group: "Communication",
    },
    {
      key: "reports",
      label: "Reports",
      icon: FileBarChart,
      group: "Analytics",
    },
    {
      key: "analytics",
      label: "Performance analytics",
      icon: ChartNoAxesCombined,
      group: "Analytics",
    },
    {
      key: "app-config",
      label: "Captain app configuration",
      icon: SlidersHorizontal,
      group: "Administration",
    },
    {
      key: "legal",
      label: "Legal content",
      icon: FileText,
      group: "Administration",
    },
    {
      key: "integrations",
      label: "API integrations",
      icon: Plug,
      group: "Administration",
    },
    {
      key: "audit",
      label: "Demo activity",
      icon: Activity,
      group: "Administration",
    },
    {
      key: "health",
      label: "System health",
      icon: HeartPulse,
      group: "Administration",
    },
    {
      key: "settings",
      label: "Settings",
      icon: Settings,
      group: "Administration",
    },
  ].map((l) => ({
    ...l,
    href: l.key ? `/demo/${l.key}` : "/",
    permission: "demo.view",
  }));
  const links = isDemo
    ? [
        ...demoLinks,
        ...liveLinks.filter((l) => !["/", "/notifications"].includes(l.href)),
      ]
    : liveLinks;
  const groups = [
      "Overview",
      "Operations",
      "Finance",
      "Communication",
      "Analytics",
      "Administration",
    ].filter((group) => links.some((l) => l.group === group)),
    current = links.find(
      (l) =>
        l.href === path || (l.href !== "/" && path.startsWith(`${l.href}/`)),
    );
  const results =
    isDemo && search.trim().length > 1
      ? Object.entries(workspace.data?.modules ?? {})
          .flatMap(([module, rows]) =>
            rows
              .filter((r) =>
                `${r.name} ${r.id} ${r.city}`
                  .toLowerCase()
                  .includes(search.trim().toLowerCase()),
              )
              .map((row) => ({ module, row })),
          )
          .slice(0, 8)
      : [];
  const alerts =
    workspace.data?.modules.sos.filter((r) => r.status !== "RESOLVED") ?? [];
  return (
    <div className={`shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="row between brand-row">
          <Link href="/" aria-label="Pickus home">
            <BrandLogo />
          </Link>
          <button
            aria-label="Close menu"
            className="icon-btn mobile-menu"
            onClick={() => setOpen(false)}
          >
            <X size={17} />
          </button>
        </div>
        <div className="workspace-label">
          <span className="availability-dot" />
          Operations workspace
        </div>
        <nav aria-label="Admin navigation">
          {groups.map((group) => (
            <section className="nav-group" key={group}>
              <h3>{group}</h3>
              {links
                .filter((l) => l.group === group)
                .map((l) => (
                  <Link
                    title={l.label}
                    className={
                      path === l.href ||
                      (l.href !== "/" && path.startsWith(`${l.href}/`))
                        ? "active"
                        : ""
                    }
                    key={l.href}
                    href={l.href}
                  >
                    <l.icon size={17} />
                    <span>{l.label}</span>
                    {l.href === "/demo/sos" && alerts.length > 0 && (
                      <b className="nav-count">{alerts.length}</b>
                    )}
                  </Link>
                ))}
            </section>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="demo-tag">
            {isDemo ? "Demo workspace" : "Administration"}
          </span>
          <button
            className="icon-btn desktop-collapse"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} />
            ) : (
              <PanelLeftClose size={18} />
            )}
          </button>
        </div>
      </aside>
      {open && (
        <button
          className="mobile-overlay"
          aria-label="Dismiss menu"
          onClick={() => setOpen(false)}
        />
      )}
      <div className="main">
        <header className="topbar">
          <div className="row topbar-left">
            <button
              aria-label="Open menu"
              className="icon-btn mobile-menu"
              onClick={() => setOpen(true)}
            >
              <Menu size={19} />
            </button>
            <span className="breadcrumb">
              Workspace <span>/</span>{" "}
              <strong>{current?.label ?? "Administration"}</strong>
            </span>
          </div>
          <div className="topbar-controls">
            {isDemo && (
              <div className="global-search">
                <Search size={16} />
                <input
                  aria-label="Global search"
                  placeholder="Search orders, captains, shops…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    className="icon-btn"
                    aria-label="Clear global search"
                    onClick={() => setSearch("")}
                  >
                    <X size={14} />
                  </button>
                )}
                {search.trim().length > 1 && (
                  <div className="search-results">
                    {results.length ? (
                      results.map(({ module, row }) => (
                        <Link
                          href={`/demo/${module}/${row.id}`}
                          key={`${module}-${row.id}`}
                        >
                          <span>
                            <strong>{row.name}</strong>
                            <small>
                              {row.id} · {row.city}
                            </small>
                          </span>
                          <ArrowUpRight size={15} />
                        </Link>
                      ))
                    ) : (
                      <p>No matching demo records.</p>
                    )}
                  </div>
                )}
              </div>
            )}
            {isDemo && (
              <details className="top-dropdown">
                <summary aria-label="Open alerts" className="icon-btn">
                  <Bell size={18} />
                  {alerts.length > 0 && <i className="alert-dot" />}
                </summary>
                <div className="dropdown-panel">
                  <h2>Needs attention</h2>
                  {alerts.map((a) => (
                    <Link href={`/demo/sos/${a.id}`} key={a.id}>
                      <ShieldAlert size={16} />
                      <span>
                        {a.name}
                        <small>
                          {a.city} · {a.status}
                        </small>
                      </span>
                    </Link>
                  ))}
                  <Link href="/demo/notifications">
                    View demo notifications <ArrowUpRight size={14} />
                  </Link>
                </div>
              </details>
            )}
            <details className="top-dropdown profile-dropdown">
              <summary className="row" aria-label="Account menu">
                <span className="avatar">{me.data.name.slice(0, 1)}</span>
                <span className="profile-name">
                  <strong>{me.data.name}</strong>
                  <small>
                    {me.data.superAdmin ? "Super Admin" : "Administrator"}
                  </small>
                </span>
                <ChevronDown size={14} />
              </summary>
              <div className="dropdown-panel">
                <Link href="/account">
                  <Settings size={16} />
                  My account
                </Link>
                {allowed("notifications.view") && isDemo && (
                  <Link href="/notifications">
                    <Bell size={16} />
                    Live campaign manager
                  </Link>
                )}
                <button onClick={logout}>
                  <LogOut size={16} />
                  Sign out
                </button>
              </div>
            </details>
            <button
              className="icon-btn standalone-logout"
              aria-label="Sign out"
              onClick={logout}
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>
        {isDemo && (
          <div className="demo-banner">
            <div>
              <span className="demo-tag">DEMO MODE</span>
              <span>
                Fictional data. Actions stay in this sandbox; no real orders,
                payments or messages are sent.
              </span>
            </div>
            {allowed("demo.manage") && (
              <button onClick={() => setResetting(true)}>
                <RotateCcw size={13} />
                Reset demo
              </button>
            )}
          </div>
        )}
        <main className="content">
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {children}
        </main>
      </div>
      {resetting && (
        <Modal title="Reset demo workspace" onClose={() => setResetting(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              reset.mutate();
            }}
          >
            <p>
              This replaces fictional records and your demo changes with the
              original dataset. Real admins and live campaigns are unaffected.
            </p>
            <label>
              Type RESET DEMO
              <input
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                required
              />
            </label>
            <ErrorMessage error={reset.error} />
            <button
              className="btn danger"
              disabled={confirmation !== "RESET DEMO" || reset.isPending}
            >
              Reset fictional data
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
export function Guard({
  permission,
  children,
}: {
  permission: string;
  children: React.ReactNode;
}) {
  const { data } = useQuery<Admin>({ queryKey: ["me"] });
  return data?.permissions.includes(permission) ? (
    <>{children}</>
  ) : (
    <div className="card">
      <h1>Access denied</h1>
      <p className="muted">
        Your account does not have permission to view this module.
      </p>
    </div>
  );
}
export function ErrorMessage({ error }: { error: unknown }) {
  return error ? (
    <p className="error" role="alert">
      {error instanceof Error ? error.message : "Request failed"}
    </p>
  ) : null;
}
