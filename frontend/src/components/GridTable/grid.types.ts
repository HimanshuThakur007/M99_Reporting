import type { ColDef, ColGroupDef } from "ag-grid-community";

export interface AgGridTableProps {
  rowData?: any[] | null;
  columnDefs?: (ColDef | ColGroupDef)[];
  height?: string;
  headerHeight?: number;
  enableEditing?: boolean;
  enableSelection?: boolean;
  loading?: boolean;
  rowClassRules?: any;
  onBodyScroll?: (event: any) => void;
  onCellValueChanged?: (event: any) => void;
  pinnedTopRowData?: any[];
  pinnedBottomRowData?: any[];
  reportHeader?: any;
  leftHeaders?: string[];
  rightHeaders?: string[];
  headerData?: string[];
  footerData?: string[];
  Caption?: any;
  RptColWidthInfo?: number[];
  RptColAlignInfo?: (
    | "left"
    | "center"
    | "right"
    | "justify"
    | "fill"
    | "centerContinuous"
    | "distributed"
  )[];
  CPrintName?: string;
  CAddress1?: string;
  CAddress2?: string;
  CAddress3?: string;
  CAddress4?: string;
  onRowClick?: (rowData: any) => void;
  cursor?: string;
  domLayout?: any;
  selectedRowsHandler?: any;
  onGridReady?: any;
  onColumnMoved?: any;
  onFilterChanged?: (data: any[]) => void;
  compact?: boolean;
  onLoadMore?: () => void;
  showToolbar?: boolean;
  showColumnToggler?: boolean;
  isLoadingMore?: boolean;
  autoSizeColumns?: boolean;
  getRowId?: (params: any) => string;
}

export interface RootState {
  theme: string;
  root: any;
}
