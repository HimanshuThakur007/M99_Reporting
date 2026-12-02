import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import { useFilterOptions, useSubcategoryOptions } from "../hooks/useFilterOptions";

export interface OptionType {
  value: string | number;
  label: string;
}

export interface DropdownOptions {
  branches: OptionType[];
  states?: OptionType[];
  cities?: OptionType[];
  categories: OptionType[];
  subcategories: OptionType[];
  departments: OptionType[];
  vendors?: OptionType[];
  months?: OptionType[];
}

interface FilterContextType {
  options: DropdownOptions;
  isLoadingOptions: boolean;
  selectedBranches: OptionType[];
  setSelectedBranches: (val: OptionType[]) => void;
  selectedCategories: OptionType[];
  setSelectedCategories: (val: OptionType[]) => void;
  selectedSubCategories: OptionType[];
  setSelectedSubCategories: (val: OptionType[]) => void;
  selectedDepartments: OptionType[];
  setSelectedDepartments: (val: OptionType[]) => void;
  selectedVendors: OptionType[];
  setSelectedVendors: (val: OptionType[]) => void;
  selectedStatus: OptionType[];
  setSelectedStatus: (val: OptionType[]) => void;
  selectedSourcing: OptionType[];
  setSelectedSourcing: (val: OptionType[]) => void;
  selectedMonths: OptionType[];
  setSelectedMonths: (val: OptionType[]) => void;
  itemSearch: string;
  setItemSearch: (val: string) => void;
  startDate: string;
  setStartDate: (val: string) => void;
  endDate: string;
  setEndDate: (val: string) => void;
  isDrawerOpen: boolean;
  setIsDrawerOpen: (val: boolean) => void;
  handleClearFilters: () => void;
  activeFiltersCount: number;
}

const FilterContext = createContext<FilterContextType | undefined>(undefined);

export const FilterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Filter States
  const [selectedBranches, setSelectedBranches] = useState<OptionType[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<OptionType[]>([]);
  const [selectedSubCategories, setSelectedSubCategories] = useState<OptionType[]>([]);
  const [selectedDepartments, setSelectedDepartments] = useState<OptionType[]>([]);
  const [selectedVendors, setSelectedVendors] = useState<OptionType[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<OptionType[]>([]);
  const [selectedSourcing, setSelectedSourcing] = useState<OptionType[]>([]);
  const [selectedMonths, setSelectedMonths] = useState<OptionType[]>([]);
  const [itemSearch, setItemSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Drawer Toggle
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Centralized React Query options (fetches ONCE across entire app)
  const { options: baseOptions, isLoadingOptions } = useFilterOptions();
  const { subcategories: dynamicSubcategories } = useSubcategoryOptions(selectedCategories);

  const options = useMemo<DropdownOptions>(
    () => ({
      ...baseOptions,
      subcategories:
        selectedCategories.length > 0 ? dynamicSubcategories : baseOptions.subcategories,
    }),
    [baseOptions, dynamicSubcategories, selectedCategories.length]
  );

  // Filter invalid subcategories or reset if categories are empty
  useEffect(() => {
    if (selectedCategories.length === 0) {
      if (selectedSubCategories.length > 0) {
        setSelectedSubCategories([]);
      }
    } else if (selectedSubCategories.length > 0 && options.subcategories.length > 0) {
      const validValues = new Set(options.subcategories.map((s) => s.value));
      setSelectedSubCategories((prev) => prev.filter((s) => validValues.has(s.value)));
    }
  }, [selectedCategories, options.subcategories]);

  const handleClearFilters = () => {
    setSelectedBranches([]);
    setSelectedCategories([]);
    setSelectedSubCategories([]);
    setSelectedDepartments([]);
    setSelectedVendors([]);
    setSelectedStatus([]);
    setSelectedSourcing([]);
    setSelectedMonths([]);
    setItemSearch("");
    setStartDate("");
    setEndDate("");
  };

  const activeFiltersCount =
    (selectedBranches.length > 0 ? 1 : 0) +
    (selectedCategories.length > 0 ? 1 : 0) +
    (selectedSubCategories.length > 0 ? 1 : 0) +
    (selectedDepartments.length > 0 ? 1 : 0) +
    (selectedVendors.length > 0 ? 1 : 0) +
    (selectedStatus.length > 0 ? 1 : 0) +
    (selectedSourcing.length > 0 ? 1 : 0) +
    (selectedMonths.length > 0 ? 1 : 0) +
    (itemSearch.trim() ? 1 : 0) +
    (startDate ? 1 : 0) +
    (endDate ? 1 : 0);

  return (
    <FilterContext.Provider
      value={{
        options,
        isLoadingOptions,
        selectedBranches,
        setSelectedBranches,
        selectedCategories,
        setSelectedCategories,
        selectedSubCategories,
        setSelectedSubCategories,
        selectedDepartments,
        setSelectedDepartments,
        selectedVendors,
        setSelectedVendors,
        selectedStatus,
        setSelectedStatus,
        selectedSourcing,
        setSelectedSourcing,
        selectedMonths,
        setSelectedMonths,
        itemSearch,
        setItemSearch,
        startDate,
        setStartDate,
        endDate,
        setEndDate,
        isDrawerOpen,
        setIsDrawerOpen,
        handleClearFilters,
        activeFiltersCount,
      }}
    >
      {children}
    </FilterContext.Provider>
  );
};

export const useFilter = () => {
  const context = useContext(FilterContext);
  if (!context) {
    throw new Error("useFilter must be used within a FilterProvider");
  }
  return context;
};
