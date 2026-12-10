// Shared registry mapping current route pathname -> hidden column fields, headers, and live ColumnToggler bindings.

export interface ColumnItem {
  field: string;
  headerName: string;
}

interface HiddenEntry {
  fields: Set<string>;
  headers: Set<string>;
  columns: ColumnItem[];
  onToggle?: (field: string) => void;
}

const registry = new Map<string, HiddenEntry>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((cb) => cb());
}

export function subscribeColumnVisibility(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function registerRouteGridColumns(
  pathname: string,
  columns: ColumnItem[],
  fields: Set<string>,
  onToggle: (field: string) => void
) {
  const hiddenHeaders = new Set<string>();
  for (const col of columns) {
    if (fields.has(col.field)) {
      hiddenHeaders.add(col.headerName.trim().toLowerCase());
    }
  }
  registry.set(pathname, {
    fields: new Set(fields),
    headers: hiddenHeaders,
    columns,
    onToggle,
  });
  notify();
}

export function setRouteHiddenColumns(
  pathname: string,
  fields: Set<string>,
  headers: Set<string>
) {
  const prev = registry.get(pathname);
  registry.set(pathname, {
    fields: new Set(fields),
    headers: new Set(Array.from(headers).map((h) => h.trim().toLowerCase())),
    columns: prev?.columns || [],
    onToggle: prev?.onToggle,
  });
  notify();
}

export function getRouteHiddenColumns(pathname?: string): HiddenEntry {
  const key =
    pathname ??
    (typeof window !== "undefined" ? window.location.pathname : "");
  return (
    registry.get(key) || {
      fields: new Set(),
      headers: new Set(),
      columns: [],
    }
  );
}
