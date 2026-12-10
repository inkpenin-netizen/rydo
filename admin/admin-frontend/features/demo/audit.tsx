"use client";
import { useState } from "react";
import { Download, Search } from "lucide-react";
import { useWorkspace, time, exportCsv } from "../../lib/demo";
import { ErrorMessage } from "../../components/shell";
import { Loading, RecordLink } from "./ui";
export function DemoAudit() {
  const q = useWorkspace(),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1);
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorMessage error={q.error} />;
  const rows = Object.entries(q.data.modules)
    .flatMap(([module, records]) =>
      records.flatMap((r) =>
        r.events
          .filter((e) => e.actor !== "Demo generator")
          .map((e) => ({ ...e, module, id: r.id, name: r.name })),
      ),
    )
    .filter((e) =>
      `${e.action} ${e.actor} ${e.note} ${e.id}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    )
    .sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <span className="eyebrow">Administration</span>
          <h1>Demo activity log</h1>
          <p className="muted">
            Trace sandbox workflow actions and internal notes. Times shown in
            Asia/Kolkata.
          </p>
        </div>
        <button
          className="btn secondary"
          onClick={() =>
            exportCsv(
              "activity",
              ["at", "action", "actor", "module", "id", "note"],
              rows,
            )
          }
        >
          <Download size={16} />
          Export CSV
        </button>
      </header>
      <section className="card data-card">
        <div className="data-toolbar">
          <div className="search-input">
            <Search size={16} />
            <input
              aria-label="Search demo activity"
              placeholder="Search activity…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Action</th>
                <th>Actor</th>
                <th>Record</th>
                <th>Details</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice((page - 1) * 25, page * 25).map((r, i) => (
                <tr key={`${r.id}-${r.at}-${i}`}>
                  <td>{r.action}</td>
                  <td>{r.actor}</td>
                  <td>
                    <RecordLink module={r.module} id={r.id}>
                      {r.id}
                    </RecordLink>
                  </td>
                  <td>{r.note}</td>
                  <td>{time(r.at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <p className="empty-state">No matching demo actions.</p>
        )}
        <div className="pagination">
          <span>{rows.length} events</span>
          <button
            className="btn secondary"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span>{page}</span>
          <button
            className="btn secondary"
            disabled={page * 25 >= rows.length}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </section>
    </div>
  );
}
