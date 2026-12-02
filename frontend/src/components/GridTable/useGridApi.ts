import { useCallback } from "react";
import { AgGridReact } from "ag-grid-react";

interface UseGridApiProps {
  gridRef: React.RefObject<AgGridReact<any> | null>;
  enableSelection?: boolean;
  selectedRowsHandler?: (rows: any[]) => void;
  onFilterChanged?: (data: any[]) => void;
}

export const useGridApi = ({
  gridRef,
  enableSelection = false,
  selectedRowsHandler,
  onFilterChanged,
}: UseGridApiProps) => {
  /**
   * Handle row selection
   */
  const onSelectionChanged = useCallback(() => {
    if (!enableSelection) return;

    const selectedRows = gridRef.current?.api.getSelectedRows() || [];

    console.log("Selected Rows:", selectedRows);

    if (selectedRowsHandler) {
      selectedRowsHandler(selectedRows);
    }
  }, [enableSelection, gridRef, selectedRowsHandler]);

  /**
   * Handle filter change
   */
  const onGridFilterChanged = useCallback(
    (params: any) => {
      if (!onFilterChanged) return;

      const filteredRows: any[] = [];

      params.api.forEachNodeAfterFilter((node: any) => {
        filteredRows.push(node.data);
      });

      onFilterChanged(filteredRows);
    },
    [onFilterChanged],
  );

  return {
    onSelectionChanged,
    onGridFilterChanged,
  };
};
