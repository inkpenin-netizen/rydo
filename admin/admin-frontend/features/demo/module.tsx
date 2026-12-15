"use client";
import { FilterToolbar } from "../../components/filter-toolbar";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import {
  Plus,
  Download,
  Search,
  ArrowUpDown,
} from "lucide-react";
import { type Admin } from "../../lib/api";
import {
  useWorkspace,
  cell,
  exportRows,
  pretty,
  type Row,
  type Module,
} from "../../lib/demo";
import { ErrorMessage } from "../../components/shell";
import { Status, RecordLink, Loading } from "./ui";
import { Editor } from "./editor";
export function ModulePage({ moduleKey }: { moduleKey: string }) {
  const query = useWorkspace(),
    me = useQuery<Admin>({ queryKey: ["me"] }),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [city, setCity] = useState(""),
    [page, setPage] = useState(1),
    [creating, setCreating] = useState(false),
    [sorting, setSorting] = useState<SortingState>([]),
    [selected, setSelected] = useState<Record<string, boolean>>({});
  const module = query.data?.catalog.find((m) => m.key === moduleKey);
  const all = query.data?.modules[moduleKey] ?? [];
  const updateSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };
  const updateCity = (value: string) => {
    setCity(value);
    setPage(1);
  };
  const updateStatus = (value: string) => {
    setStatus(value);
    setPage(1);
  };
  const rows = useMemo(
    () =>
      all.filter(
        (r) =>
          (!status || r.status === status) &&
          (!city || r.city === city) &&
          (!search ||
            `${r.id} ${r.name} ${r.city} ${Object.values(r.fields).join(" ")}`
              .toLowerCase()
              .includes(search.toLowerCase())),
      ),
    [all, status, city, search],
  );
  const columns = useMemo<ColumnDef<Row>[]>(
    () =>
      module
        ? [
            {
              id: "select",
              header: () => null,
              cell: ({ row }) => (
                <input
                  aria-label={`Select ${row.original.id}`}
                  type="checkbox"
                  style={{ width: 16 }}
                  checked={!!selected[row.original.id]}
                  onChange={(e) =>
                    setSelected({
                      ...selected,
                      [row.original.id]: e.target.checked,
                    })
                  }
                />
              ),
            },
            ...module.columns.map((key) => ({
              id: key,
              accessorFn: (r: Row) =>
                [
                  "name",
                  "city",
                  "status",
                  "id",
                  "createdAt",
                  "updatedAt",
                ].includes(key)
                  ? r[key as keyof Row]
                  : r.fields[key],
              header: () => (
                <button
                  className="table-sort"
                  onClick={() => {
                    setSorting([
                      {
                        id: key,
                        desc: sorting[0]?.id === key ? !sorting[0].desc : false,
                      },
                    ]);
                    setPage(1);
                  }}
                >
                  {key === "createdAt"
                    ? "Created"
                    : (module.fields
                        .find((f) => f.key === key)
                        ?.label.replace(" (INR)", "") ?? pretty(key))}
                  <ArrowUpDown size={12} />
                </button>
              ),
              cell: ({ row }: { row: { original: Row } }) =>
                key === "status" ? (
                  <Status value={row.original.status} />
                ) : key === "name" || key === "id" ? (
                  <RecordLink module={moduleKey} id={row.original.id}>
                    {cell(row.original, key)}
                  </RecordLink>
                ) : (
                  <span
                    className={
                      key === "amount" || key === "earnings" ? "money-cell" : ""
                    }
                  >
                    {cell(row.original, key)}
                  </span>
                ),
            })),
            {
              id: "view",
              header: "",
              cell: ({ row }) => (
                <RecordLink module={moduleKey} id={row.original.id}>
                  View
                </RecordLink>
              ),
            },
          ]
        : [],
    [module, moduleKey, sorting, selected],
  );
  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
  });
  if (query.isPending) return <Loading />;
  if (!module)
    return (
      <div className="card">
        <h1>Module unavailable</h1>
        <ErrorMessage error={query.error} />
      </div>
    );
  const clearFilters = () => {
    setSearch("");
    setCity("");
    setStatus("");
    setPage(1);
  };
  const selectedRows = rows.filter((r) => selected[r.id]);
  const sorted = table.getRowModel().rows,
    pageRows = sorted.slice((page - 1) * 15, page * 15);
  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <span className="eyebrow">{module.group}</span>
          <h1>{module.title}</h1>
          <p className="muted">{module.description}</p>
        </div>
        <div className="row">
          <button
            className="btn secondary"
            onClick={() =>
              exportRows(module, selectedRows.length ? selectedRows : rows)
            }
          >
            <Download size={16} />
            Export {selectedRows.length ? `(${selectedRows.length})` : "CSV"}
          </button>
          {module.create && me.data?.permissions.includes("demo.manage") && (
            <button className="btn" onClick={() => setCreating(true)}>
              <Plus size={16} />
              Add {module.singular.toLowerCase()}
            </button>
          )}
        </div>
      </header>
      <div className="mini-stats">
        {[
          { label: `Total ${module.title.toLowerCase()}`, value: all.length },
          ...module.statuses.slice(0, 3).map((s) => ({
            label: pretty(s),
            value: all.filter((r) => r.status === s).length,
          })),
        ].map((s) => (
          <div className="card mini-stat" key={s.label}>
            <span className="muted">{s.label}</span>
            <strong>{s.value}</strong>
          </div>
        ))}
      </div>
      <section className="card data-card">
        <FilterToolbar
          search={{
            label: `Search ${module.title.toLowerCase()}`,
            placeholder: `Search ${module.title.toLowerCase()}...`,
            value: search,
            change: updateSearch,
          }}
          chips={[
            ...(city ? [{ label: "City", value: city, remove: () => updateCity("") }] : []),
            ...(status ? [{ label: "Status", value: pretty(status), remove: () => updateStatus("") }] : []),
          ]}
          onClear={clearFilters}
          actions={
            <select
              aria-label="Sort by"
              value={sorting.length ? `${sorting[0].id}:${sorting[0].desc ? "desc" : "asc"}` : ""}
              onChange={(event) => {
                const [id, direction] = event.target.value.split(":");
                setSorting(id ? [{ id, desc: direction === "desc" }] : []);
                setPage(1);
              }}
            >
              <option value="">Sort by</option>
              {module.columns.flatMap((key) =>
                ["asc", "desc"].map((direction) => (
                  <option key={`${key}:${direction}`} value={`${key}:${direction}`}>
                    {module.fields.find((field) => field.key === key)?.label ?? pretty(key)} ({direction === "asc" ? "ascending" : "descending"})
                  </option>
                )),
              )}
            </select>
          }
        >
          <label>
            City
            <select value={city} onChange={(event) => updateCity(event.target.value)}>
              <option value="">All cities</option>
              {["Chennai", "Coimbatore", "Madurai", "Erode"].map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label>
            Status
            <select value={status} onChange={(event) => updateStatus(event.target.value)}>
              <option value="">All statuses</option>
              {module.statuses.map((value) => <option key={value} value={value}>{pretty(value)}</option>)}
            </select>
          </label>
        </FilterToolbar>
        <ErrorMessage error={query.error} />
        <div className="table-wrap">
          <table>
            <thead>
              {table.getHeaderGroups().map((g) => (
                <tr key={g.id}>
                  {g.headers.map((h) => (
                    <th key={h.id}>
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.original.id}>
                  {r.getVisibleCells().map((c) => (
                    <td key={c.id}>
                      {flexRender(c.column.columnDef.cell, c.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <div className="empty-state">
            <Search size={28} />
            <h2>No matching records</h2>
            <p>Try another search or clear your filters.</p>
            <button
              className="btn secondary"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          </div>
        )}
        <div className="pagination">
          <span className="muted">
            {rows.length
              ? `${(page - 1) * 15 + 1}–${Math.min(page * 15, rows.length)} of ${rows.length}`
              : "0 records"}
          </span>
          <button
            className="btn secondary"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span>
            {page} / {Math.max(1, Math.ceil(rows.length / 15))}
          </span>
          <button
            className="btn secondary"
            disabled={page * 15 >= rows.length}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </section>
      {creating && (
        <Editor module={module} onClose={() => setCreating(false)} />
      )}
    </div>
  );
}
