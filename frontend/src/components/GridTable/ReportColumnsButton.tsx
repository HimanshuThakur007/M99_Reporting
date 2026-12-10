import { useEffect, useState } from "react";
import { ColumnToggler } from "./ColumnToggler";
import {
  getRouteHiddenColumns,
  subscribeColumnVisibility,
} from "./columnVisibilityRegistry";

export default function ReportColumnsButton() {
  const [, setTick] = useState(0);

  useEffect(() => {
    return subscribeColumnVisibility(() => setTick((t) => t + 1));
  }, []);

  const entry = getRouteHiddenColumns();
  if (!entry.columns.length || !entry.onToggle) return null;

  return (
    <ColumnToggler
      columns={entry.columns}
      hiddenColumns={entry.fields}
      onToggleColumn={entry.onToggle}
    />
  );
}
