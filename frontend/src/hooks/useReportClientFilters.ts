import { useMemo } from "react";
import { useLocalReportFilters } from "./useLocalReportFilters";

function norm(val: unknown): string {
  return String(val ?? "").trim().toLowerCase();
}

export function useReportClientFilters<T extends Record<string, any>>(
  rawData: T[] | null | undefined
) {
  const localFilters = useLocalReportFilters();
  const rows = useMemo(() => rawData || [], [rawData]);

  const capabilities = useMemo(() => {
    const sample = rows.slice(0, 25);
    const hasKey = (keys: string[]) =>
      sample.some((r) => keys.some((k) => r && r[k] !== undefined && r[k] !== null && r[k] !== ""));

    return {
      showBranches: hasKey(["branchCode", "storeCode", "locationId", "branchName", "storeName"]),
      showDepartments: hasKey(["department", "dept", "deptName"]),
      showCategories: hasKey(["category", "catName"]),
      showSubcategories: hasKey(["subCategory", "subcategory", "subCat"]),
      showSourcing: hasKey(["sourcing", "impLocal", "expImpSur"]),
      showDateRange: hasKey(["date", "statusDate", "grnDate", "poDate", "docDate", "createdOn"]),
      showItemCode: true,
    };
  }, [rows]);

  const filteredData = useMemo(() => {
    const f = localFilters.applied;
    const hasAny =
      f.branches.length > 0 ||
      f.departments.length > 0 ||
      f.categories.length > 0 ||
      (f.subcategories?.length || 0) > 0 ||
      (f.sourcing?.length || 0) > 0 ||
      Boolean((f.itemCode || "").trim()) ||
      Boolean(f.startDate) ||
      Boolean(f.endDate);

    if (!hasAny) return rows;

    const branchVals = new Set(f.branches.map((b) => norm(b.value)));
    const branchLabels = new Set(f.branches.map((b) => norm(b.label)));
    const deptSet = new Set(f.departments.map((d) => norm(d.value)));
    const catSet = new Set(f.categories.map((c) => norm(c.value)));
    const subSet = new Set((f.subcategories || []).map((s) => norm(s.value)));
    const srcSet = new Set((f.sourcing || []).map((s) => norm(s.value)));
    const searchTerms = (f.itemCode || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    return rows.filter((row) => {
      if (!row) return false;

      if (branchVals.size > 0) {
        const code = norm(row.branchCode ?? row.storeCode ?? row.locationId);
        const name = norm(row.branchName ?? row.storeName);
        if (!branchVals.has(code) && !branchLabels.has(name)) return false;
      }

      if (deptSet.size > 0) {
        const d = norm(row.department ?? row.dept ?? row.deptName);
        if (!deptSet.has(d)) return false;
      }

      if (catSet.size > 0) {
        const c = norm(row.category ?? row.catName);
        if (!catSet.has(c)) return false;
      }

      if (subSet.size > 0) {
        const s = norm(row.subCategory ?? row.subcategory ?? row.subCat);
        if (!subSet.has(s)) return false;
      }

      if (srcSet.size > 0) {
        const src = norm(row.sourcing ?? row.impLocal ?? row.expImpSur);
        if (!srcSet.has(src)) return false;
      }

      if (searchTerms.length > 0) {
        const haystack = [
          row.itemCode,
          row.sku,
          row.skuId,
          row.itemName,
          row.productName,
          row.branchName,
          row.storeName,
          row.vendorName,
          row.supplierName,
          row.schemeName,
          row.poNumber,
          row.grnNo,
          row.department,
          row.category,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!searchTerms.some((t) => haystack.includes(t))) return false;
      }

      if (f.startDate || f.endDate) {
        const rawDate =
          row.date ?? row.statusDate ?? row.grnDate ?? row.poDate ?? row.docDate;
        if (rawDate) {
          const iso = String(rawDate).slice(0, 10);
          if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
            if (f.startDate && iso < f.startDate) return false;
            if (f.endDate && iso > f.endDate) return false;
          }
        }
      }

      return true;
    });
  }, [rows, localFilters.applied]);

  return {
    localFilters,
    filteredData,
    capabilities,
  };
}
