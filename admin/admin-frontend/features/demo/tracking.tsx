"use client";
import { FilterToolbar } from "../../components/filter-toolbar";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  Navigation,
  Maximize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X,
  Play,
  Pause,
  Clock3,
  Truck,
} from "lucide-react";
import { useWorkspace, type Row, time, pretty } from "../../lib/demo";
import { ErrorMessage } from "../../components/shell";
import { Status, RecordLink, Loading } from "./ui";
const centres: Record<string, [number, number]> = {
  Chennai: [13.0827, 80.2707],
  Coimbatore: [11.0168, 76.9558],
  Madurai: [9.9252, 78.1198],
  Erode: [11.3410, 77.7172],
};
export function FleetMap({
  captains,
  shops,
  city,
  onSelect,
  selected,
  compact = false,
  moving = false,
  zones = false,
  order,
}: {
  captains: Row[];
  shops: Row[];
  city: string;
  onSelect?: (row: Row) => void;
  selected?: string;
  compact?: boolean;
  moving?: boolean;
  zones?: boolean;
  order?: Row;
}) {
  const [frame, setFrame] = useState(0),
    [zoom, setZoom] = useState(1),
    [pan, setPan] = useState({ x: 0, y: 0 }),
    drag = useRef<{ x: number; y: number; px: number; py: number } | null>(
      null,
    ),
    element = useRef<HTMLDivElement>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => setFrame((v) => v + 1), 1500);
    return () => clearInterval(timer);
  }, [moving]);
  const centre = centres[city] ?? centres.Chennai;
  const point = (lat: unknown, lng: unknown) => ({
    x: Math.max(
      45,
      Math.min(855, 450 + (Number(lng ?? centre[1]) - centre[1]) * 6500),
    ),
    y: Math.max(
      40,
      Math.min(420, 230 - (Number(lat ?? centre[0]) - centre[0]) * 6000),
    ),
  });
  const filtered = captains.filter((c) => c.city === city),
    partners = shops.filter((s) => s.city === city);
  const route = order
    ? [
        point(order.fields.pickupLat, order.fields.pickupLng),
        point(order.fields.dropLat, order.fields.dropLng),
      ]
    : null;
  return (
    <div className={`fleet-map ${compact ? "compact" : ""}`} ref={element}>
      <div className="map-caption">
        <MapPin size={14} />
        {city} · Schematic demo map
      </div>
      <div className="map-tools">
        <button
          className="icon-btn"
          aria-label="Zoom in"
          onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
        >
          <ZoomIn size={16} />
        </button>
        <button
          className="icon-btn"
          aria-label="Zoom out"
          onClick={() => setZoom((z) => Math.max(0.7, z - 0.25))}
        >
          <ZoomOut size={16} />
        </button>
        <button
          className="icon-btn"
          aria-label="Reset map"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
        >
          <RotateCcw size={16} />
        </button>
        {!compact && (
          <button
            className="icon-btn"
            aria-label="Full screen map"
            onClick={() => {
              if (document.fullscreenElement)
                document
                  .exitFullscreen()
                  .catch(() => setError("Unable to exit full screen"));
              else
                element.current
                  ?.requestFullscreen()
                  .catch(() =>
                    setError("Full screen is unavailable in this browser"),
                  );
            }}
          >
            <Maximize2 size={16} />
          </button>
        )}
      </div>
      <svg
        viewBox="0 0 900 460"
        role="img"
        aria-label={`Fictional fleet map for ${city}`}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current)
            setPan({
              x: drag.current.px + (e.clientX - drag.current.x),
              y: drag.current.py + (e.clientY - drag.current.y),
            });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <defs>
          <pattern
            id={`grid-${compact ? "small" : "large"}`}
            width="105"
            height="88"
            patternUnits="userSpaceOnUse"
          >
            <rect width="105" height="88" fill="#eef4ef" />
            <rect x="8" y="9" width="88" height="69" rx="9" fill="#e2eae4" />
            <rect x="16" y="17" width="28" height="22" rx="4" fill="#d3e1d6" />
            <rect x="52" y="48" width="34" height="22" rx="4" fill="#dbe5da" />
          </pattern>
          <filter id="markerShadow">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity=".2" />
          </filter>
        </defs>
        <rect
          width="900"
          height="460"
          fill={`url(#grid-${compact ? "small" : "large"})`}
        />
        <g
          transform={`translate(${450 + pan.x} ${230 + pan.y}) scale(${zoom}) translate(-450 -230)`}
        >
          <path
            d="M740 -20 C650 80 820 120 760 250 S690 420 850 500 L980 500 L980 -20Z"
            fill="#c6e7ee"
          />
          <path
            d="M-30 330 C170 280 250 400 420 290 S620 170 900 220"
            stroke="#fff"
            strokeWidth="23"
            fill="none"
          />
          <path
            d="M-30 330 C170 280 250 400 420 290 S620 170 900 220"
            stroke="#f2d599"
            strokeWidth="11"
            fill="none"
          />
          <path
            d="M260 -30 L320 130 L260 340 L360 490 M-20 140 L920 95"
            stroke="white"
            strokeWidth="18"
            fill="none"
          />
          <path
            d="M260 -30 L320 130 L260 340 L360 490 M-20 140 L920 95"
            stroke="#f5e3b9"
            strokeWidth="7"
            fill="none"
          />
          <rect x="430" y="45" width="140" height="85" rx="20" fill="#d5e9cc" />
          <rect x="80" y="350" width="120" height="85" rx="20" fill="#d5e9cc" />
          <g fill="#81958e" fontSize="12" fontFamily="Arial">
            <text x="457" y="86">
              Demo Park
            </text>
            <text x="102" y="393">
              Green space
            </text>
            <text x="430" y="200" fontSize="20" fontWeight="700" fill="#667b77">
              {city}
            </text>
            <text x="95" y="80">
              NORTH DISTRICT
            </text>
            <text x="460" y="375">
              SOUTH DISTRICT
            </text>
            <text x="770" y="400" fill="#70a3b0">
              Demo waterfront
            </text>
          </g>
          {zones && (
            <polygon
              points="130,120 490,65 670,225 560,390 195,360"
              stroke="#02A8C3"
              strokeWidth="3"
              strokeDasharray="8 5"
              fill="#02A8C315"
            />
          )}
          {route && (
            <>
              <path
                d={`M ${route[0].x} ${route[0].y} Q ${route[0].x + 80} ${route[1].y - 80} ${route[1].x} ${route[1].y}`}
                fill="none"
                stroke="#024386"
                strokeWidth="5"
                strokeDasharray="10 6"
              />
              <circle
                cx={route[1].x}
                cy={route[1].y}
                r="13"
                fill="#024386"
                stroke="white"
                strokeWidth="4"
              />
              <text
                x={route[1].x + 18}
                y={route[1].y + 4}
                fontSize="12"
                fill="#024386"
              >
                Demo drop
              </text>
            </>
          )}
          {partners.map((s) => {
            const p = point(s.fields.lat, s.fields.lng);
            return (
              <g key={s.id}>
                <title>{s.name}</title>
                <rect
                  x={p.x - 10}
                  y={p.y - 10}
                  width="20"
                  height="20"
                  rx="5"
                  fill="white"
                  stroke="#024386"
                  strokeWidth="2"
                />
                <path
                  d={`M ${p.x - 5} ${p.y} H ${p.x + 5} M ${p.x} ${p.y - 5} V ${p.y + 5}`}
                  stroke="#024386"
                  strokeWidth="2"
                />
              </g>
            );
          })}
          {filtered.map((c, i) => {
            const p = point(c.fields.lat, c.fields.lng),
              x =
                p.x +
                (moving && c.status !== "OFFLINE"
                  ? Math.sin((frame + i) / 3) * 15
                  : 0),
              y =
                p.y +
                (moving && c.status !== "OFFLINE"
                  ? Math.cos((frame + i) / 4) * 10
                  : 0),
              color =
                c.status === "ONLINE"
                  ? "#02A8C3"
                  : c.status === "BUSY"
                    ? "#024386"
                    : "#91a3ad";
            return (
              <g
                key={c.id}
                role="button"
                aria-label={`Select ${c.name}`}
                tabIndex={0}
                onClick={() => onSelect?.(c)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect?.(c);
                  }
                }}
                style={{
                  cursor: onSelect ? "pointer" : "default",
                  outline: "none",
                }}
              >
                <title>
                  {c.name} · {pretty(c.status)}
                </title>
                {selected === c.id && (
                  <circle
                    cx={x}
                    cy={y}
                    r="25"
                    fill="#02A8C32a"
                    stroke="#02A8C3"
                  />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r="14"
                  fill={color}
                  stroke="white"
                  strokeWidth="3"
                  filter="url(#markerShadow)"
                />
                <path
                  d={`M ${x} ${y - 6} L ${x + 5} ${y + 5} L ${x} ${y + 2} L ${x - 5} ${y + 5} Z`}
                  fill="white"
                />
              </g>
            );
          })}
        </g>
      </svg>
      <div className="map-legend">
        <span>
          <i style={{ background: "#02A8C3" }} />
          Online
        </span>
        <span>
          <i style={{ background: "#024386" }} />
          Busy
        </span>
        <span>
          <i style={{ background: "#91a3ad" }} />
          Offline
        </span>
        <span>+ Medical shop</span>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
const defaultTrackingCity = "Chennai";

export function TrackingPage() {
  const q = useWorkspace(),
    [city, setCity] = useState(defaultTrackingCity),
    [status, setStatus] = useState(""),
    [search, setSearch] = useState(""),
    [selected, setSelected] = useState(""),
    [moving, setMoving] = useState(false),
    [zones, setZones] = useState(false);
  const updateCity = (value: string) => {
    setCity(value);
    setSelected("");
  };
  const updateStatus = (value: string) => {
    setStatus(value);
    setSelected("");
  };
  const updateSearch = (value: string) => {
    setSearch(value);
    setSelected("");
  };
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorMessage error={q.error} />;
  const captains = q.data.modules.captains.filter(
      (c) =>
        c.city === city &&
        (!status || c.status === status) &&
        c.name.toLowerCase().includes(search.toLowerCase()),
    ),
    captain = captains.find((c) => c.id === selected),
    order = captain
      ? q.data.modules.orders.find(
          (o) =>
            o.fields.captainId === captain.id &&
            !["DELIVERED", "CANCELLED", "RETURNED"].includes(o.status),
        )
      : undefined;
  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <span className="eyebrow">Fleet operations</span>
          <h1>Live tracking</h1>
          <p className="muted">
            Explore fictional rider positions and routes on a schematic map.
          </p>
        </div>
        <button
          className={`btn ${moving ? "" : "secondary"}`}
          onClick={() => setMoving((v) => !v)}
        >
          {moving ? <Pause size={16} /> : <Play size={16} />}{" "}
          {moving ? "Pause demo movement" : "Simulate movement"}
        </button>
      </header>
      <section className="card">
        <FilterToolbar
          search={{ label: "Find rider on map", placeholder: "Find rider...", value: search, change: updateSearch }}
          chips={[
            ...(city !== defaultTrackingCity ? [{ label: "City", value: city, remove: () => updateCity(defaultTrackingCity) }] : []),
            ...(status ? [{ label: "Status", value: status, remove: () => updateStatus("") }] : []),
          ]}
          onClear={() => {
            updateCity(defaultTrackingCity);
            updateStatus("");
            updateSearch("");
          }}
          actions={
            <label className="permission">
              <input
                type="checkbox"
                checked={zones}
                onChange={(event) => setZones(event.target.checked)}
              />
              Show sample service boundary
            </label>
          }
        >
          <label>
            City
            <select
              value={city}
              onChange={(e) => updateCity(e.target.value)}
            >
              {Object.keys(centres).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select value={status} onChange={(e) => updateStatus(e.target.value)}>
              <option value="">All riders</option>
              {["ONLINE", "BUSY", "OFFLINE"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </FilterToolbar>
      </section>
      <div className="tracking-layout">
        <section className="card map-card">
          <FleetMap
            captains={captains}
            shops={q.data.modules.shops}
            city={city}
            selected={selected}
            onSelect={(c) => setSelected(c.id)}
            moving={moving}
            zones={zones}
            order={order}
          />
          <p className="muted map-disclaimer">
            Simulated positions and geometry. Google Maps, GPS tracking and real
            route estimates remain unconnected.
          </p>
        </section>
        <aside className="card stack tracking-directory">
          {captain ? (
            <>
              <div className="row between">
                <h2>Rider details</h2>
                <button
                  className="icon-btn"
                  aria-label="Close rider details"
                  onClick={() => setSelected("")}
                >
                  <X size={16} />
                </button>
              </div>
              <span className="profile-avatar">{captain.name.slice(0, 1)}</span>
              <h2>{captain.name}</h2>
              <Status value={captain.status} />
              <dl className="detail-grid single">
                <div>
                  <dt>Rider</dt>
                  <dd>{captain.id}</dd>
                </div>
                <div>
                  <dt>Vehicle</dt>
                  <dd>
                    {String(captain.fields.vehicle)} ·{" "}
                    {String(captain.fields.vehicleNumber)}
                  </dd>
                </div>
                <div>
                  <dt>Contact</dt>
                  <dd>{String(captain.fields.phone)}</dd>
                </div>
                <div>
                  <dt>Last stored location</dt>
                  <dd>{time(captain.fields.lastGpsAt)}</dd>
                </div>
              </dl>
              {Date.now() -
                new Date(String(captain.fields.lastGpsAt)).getTime() >
                30 * 60000 && (
                <p className="warning-note">Stored demo location is stale.</p>
              )}
              {order ? (
                <div className="notice">
                  <strong>Active order</strong>
                  <br />
                  <RecordLink module="orders" id={order.id}>
                    {order.id}
                  </RecordLink>
                  <p>
                    {String(order.fields.shop)} → {String(order.fields.area)}
                  </p>
                  <Status value={order.status} />
                </div>
              ) : (
                <p className="muted">No active order</p>
              )}
              <Link className="btn" href={`/demo/captains/${captain.id}`}>
                View rider profile
              </Link>
            </>
          ) : (
            <>
              <h2>
                {captains.length} riders in {city}
              </h2>
              <p className="muted">
                Choose a rider to see their current assignment.
              </p>
              {captains.map((c) => (
                <button
                  key={c.id}
                  className="captain-list-item"
                  onClick={() => setSelected(c.id)}
                >
                  <span className="avatar">{c.name[0]}</span>
                  <span>
                    <strong>{c.name}</strong>
                    <small>
                      {c.id} · {String(c.fields.vehicle)}
                    </small>
                  </span>
                  <Status value={c.status} />
                </button>
              ))}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
