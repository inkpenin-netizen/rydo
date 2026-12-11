"use client";

import { useId, useState, type ReactNode } from "react";
import { ListFilter, Search, X } from "lucide-react";

type FilterChip = { label: string; value: string; remove: () => void };

export function FilterToolbar({
  children,
  chips = [],
  search,
  actions,
  onClear,
}: {
  children?: ReactNode;
  chips?: FilterChip[];
  search?: { label: string; placeholder: string; value: string; change: (value: string) => void };
  actions?: ReactNode;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const activeCount = chips.length + (search?.value ? 1 : 0);

  return (
    <div
      className="filter-toolbar"
      role="group"
      aria-label="Filter results"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false);
          event.currentTarget.querySelector<HTMLButtonElement>(".filter-toggle")?.focus();
        }
      }}
    >
      <div className="filter-toolbar-main">
        {children && (
          <button
            type="button"
            className="filter-toggle"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((visible) => !visible)}
          >
            <ListFilter size={16} aria-hidden="true" />
            Filters
            {chips.length > 0 && <span className="filter-count">{chips.length}</span>}
          </button>
        )}
        {search && (
          <div className="filter-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label={search.label}
              placeholder={search.placeholder}
              value={search.value}
              onChange={(event) => search.change(event.target.value)}
            />
          </div>
        )}
        {actions}
      </div>
      {children && <div id={panelId} className="filter-options" hidden={!open}>{children}</div>}
      {activeCount > 0 && (
        <div className="filter-selection">
          {chips.map(({ label, value, remove }) => (
            <button
              key={label}
              type="button"
              className="filter-chip"
              aria-label={`Remove ${label} filter`}
              onClick={remove}
            >
              {label}: {value}
              <X size={14} aria-hidden="true" />
            </button>
          ))}
          <button type="button" className="filter-clear" onClick={onClear}>Clear All</button>
        </div>
      )}
    </div>
  );
}
