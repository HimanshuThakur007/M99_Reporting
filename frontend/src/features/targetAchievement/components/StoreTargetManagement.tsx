import { useState, useCallback, useEffect, useMemo } from "react";
import { useStoreTargets, getDefaultDatesForMonth } from "../hooks/useStoreTargets";
import type { StoreTargetRecord } from "../types/targetAchievement.types";
import { StoreTargetToolbar } from "./storeTargets/StoreTargetToolbar";
import { StoreTargetAgGrid } from "./storeTargets/StoreTargetAgGrid";
import { StoreTargetIndividualModal } from "./storeTargets/StoreTargetIndividualModal";
import { StoreTargetBulkModal } from "./storeTargets/StoreTargetBulkModal";
import {
  StoreTargetFilterBar,
  areStoreTargetFiltersEqual,
  type StoreTargetFilterValues,
  type StoreTargetFilterKey,
} from "./storeTargets/StoreTargetFilterBar";

interface Props {
  storeTargetState: ReturnType<typeof useStoreTargets>;
}

/**
 * StoreTargetManagement
 * Orchestrates store targets view with separate modular subcomponents for
 * toolbar, AG Grid table, edit entry, and bulk Excel upload.
 */
export default function StoreTargetManagement({ storeTargetState }: Props) {
  const {
    targets,
    hideZeroTargets,
    setHideZeroTargets,
    summary,
    availableMonths,
    availableRegions,
    selectedMonth,
    setSelectedMonth,
    selectedFinYear,
    setSelectedFinYear,
    selectedStartDate,
    setSelectedStartDate,
    selectedEndDate,
    setSelectedEndDate,
    selectedBranches,
    setSelectedBranches,
    selectedRegions,
    setSelectedRegions,
    isLoading,
    errorMessage,
    branches,
    fetchTargets,
    saveIndividualTarget,
    deleteTarget,
    bulkUpload,
    downloadTemplate,
    exportCurrentTargets,
  } = storeTargetState;

  const [showFiltersBar, setShowFiltersBar] = useState(false);

  const appliedFilters = useMemo<StoreTargetFilterValues>(
    () => ({
      month: selectedMonth,
      finYear: selectedFinYear,
      startDate: selectedStartDate,
      endDate: selectedEndDate,
      branches: branches
        .filter((b) => selectedBranches.includes(b.branchCode))
        .map((b) => ({ value: b.branchCode, label: `${b.branchCode} - ${b.branchName}` })),
      regions: selectedRegions.map((r) => ({ value: r, label: r })),
    }),
    [
      selectedMonth,
      selectedFinYear,
      selectedStartDate,
      selectedEndDate,
      branches,
      selectedBranches,
      selectedRegions,
    ]
  );

  const [draftFilters, setDraftFilters] = useState<StoreTargetFilterValues>(appliedFilters);

  useEffect(() => {
    setDraftFilters(appliedFilters);
  }, [appliedFilters]);

  const hasPendingChanges = useMemo(
    () => !areStoreTargetFiltersEqual(draftFilters, appliedFilters),
    [draftFilters, appliedFilters]
  );

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedBranches.length > 0) count += selectedBranches.length;
    if (selectedRegions.length > 0) count += selectedRegions.length;
    const defaults = getDefaultDatesForMonth(selectedMonth, summary.targetDays);
    if (
      (selectedStartDate && selectedStartDate !== defaults.startDate) ||
      (selectedEndDate && selectedEndDate !== defaults.endDate)
    ) {
      count += 1;
    }
    return count;
  }, [
    selectedBranches,
    selectedRegions,
    selectedMonth,
    summary.targetDays,
    selectedStartDate,
    selectedEndDate,
  ]);

  // Modals state
  const [isIndividualModalOpen, setIsIndividualModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<StoreTargetRecord | null>(null);

  const handleOpenEditModal = useCallback((item: StoreTargetRecord) => {
    setEditingTarget(item);
    setIsIndividualModalOpen(true);
  }, []);

  const handleCloseIndividualModal = useCallback(() => {
    setIsIndividualModalOpen(false);
    setEditingTarget(null);
  }, []);

  const handleOpenBulkModal = useCallback(() => {
    setIsBulkModalOpen(true);
  }, []);

  const handleCloseBulkModal = useCallback(() => {
    setIsBulkModalOpen(false);
  }, []);

  const handleDeleteRow = useCallback(
    (id: number, name: string) => {
      if (confirm(`Delete target for ${name}?`)) {
        deleteTarget(id);
      }
    },
    [deleteTarget]
  );

  const commitFilters = useCallback(
    (next: StoreTargetFilterValues) => {
      const nextBranchCodes = next.branches.map((b) => b.value);
      const nextRegions = next.regions.map((r) => String(r.value));
      setSelectedMonth(next.month);
      setSelectedFinYear(next.finYear);
      setSelectedStartDate(next.startDate);
      setSelectedEndDate(next.endDate);
      setSelectedBranches(nextBranchCodes);
      setSelectedRegions(nextRegions);
      fetchTargets(
        {
          month: next.month,
          finYear: next.finYear,
          startDate: next.startDate,
          endDate: next.endDate,
          branches: nextBranchCodes,
          regions: nextRegions,
        },
        true
      );
    },
    [
      setSelectedMonth,
      setSelectedFinYear,
      setSelectedStartDate,
      setSelectedEndDate,
      setSelectedBranches,
      setSelectedRegions,
      fetchTargets,
    ]
  );

  const handleApplyFilters = useCallback(() => {
    commitFilters(draftFilters);
  }, [commitFilters, draftFilters]);

  const handleResetFilters = useCallback(() => {
    const initialMonth = availableMonths[0] || selectedMonth || "OCT-2026";
    const defaults = getDefaultDatesForMonth(initialMonth, summary.targetDays);
    const resetValues: StoreTargetFilterValues = {
      month: initialMonth,
      finYear: defaults.finYear,
      startDate: defaults.startDate,
      endDate: defaults.endDate,
      branches: [],
      regions: [],
    };
    setDraftFilters(resetValues);
    commitFilters(resetValues);
  }, [availableMonths, selectedMonth, summary.targetDays, commitFilters]);

  const handleRemoveAppliedFilter = useCallback(
    (key: StoreTargetFilterKey, value?: string | number) => {
      const next: StoreTargetFilterValues = { ...appliedFilters };
      if (key === "branches" && value !== undefined) {
        next.branches = appliedFilters.branches.filter((b) => b.value !== value);
      } else if (key === "regions" && value !== undefined) {
        next.regions = appliedFilters.regions.filter((r) => r.value !== value);
      } else if (key === "dateRange") {
        const defaults = getDefaultDatesForMonth(appliedFilters.month, summary.targetDays);
        next.startDate = defaults.startDate;
        next.endDate = defaults.endDate;
      }
      setDraftFilters(next);
      commitFilters(next);
    },
    [appliedFilters, summary.targetDays, commitFilters]
  );

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-[#070a13] overflow-hidden font-sans">
      {/* Top Toolbar */}
      <StoreTargetToolbar
        summary={summary}
        targetsCount={targets.length}
        hideZeroTargets={hideZeroTargets}
        onToggleHideZeroTargets={setHideZeroTargets}
        onOpenBulkModal={handleOpenBulkModal}
        onDownloadTemplate={downloadTemplate}
        onExport={exportCurrentTargets}
        showFiltersBar={showFiltersBar}
        activeFiltersCount={activeFiltersCount}
        onToggleFilters={() => setShowFiltersBar((prev) => !prev)}
      />

      {/* Active Filter Pills & Inline Filter Bar */}
      <StoreTargetFilterBar
        show={showFiltersBar}
        draft={draftFilters}
        applied={appliedFilters}
        availableMonths={availableMonths}
        availableRegions={availableRegions}
        branchesList={branches}
        hasPendingChanges={hasPendingChanges}
        activeFiltersCount={activeFiltersCount}
        onChange={setDraftFilters}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        onRemoveApplied={handleRemoveAppliedFilter}
        onClose={() => setShowFiltersBar(false)}
      />

      {/* Main Table Content - AG Grid */}
      <StoreTargetAgGrid
        targets={targets}
        summary={summary}
        selectedMonth={selectedMonth}
        isLoading={isLoading}
        errorMessage={errorMessage}
        onOpenBulkModal={handleOpenBulkModal}
        onEdit={handleOpenEditModal}
        onDelete={handleDeleteRow}
      />

      {/* Modal 1: Individual Edit Target */}
      <StoreTargetIndividualModal
        isOpen={isIndividualModalOpen}
        onClose={handleCloseIndividualModal}
        editingTarget={editingTarget}
        selectedMonth={selectedMonth}
        defaultPeriodName={summary.periodName}
        defaultTargetDays={summary.targetDays}
        branches={branches}
        isLoading={isLoading}
        onSave={saveIndividualTarget}
      />

      {/* Modal 2: Bulk Excel Upload */}
      <StoreTargetBulkModal
        isOpen={isBulkModalOpen}
        onClose={handleCloseBulkModal}
        selectedMonth={selectedMonth}
        defaultPeriodName={summary.periodName}
        defaultTargetDays={summary.targetDays}
        isLoading={isLoading}
        onDownloadTemplate={downloadTemplate}
        onBulkUpload={bulkUpload}
      />
    </div>
  );
}
