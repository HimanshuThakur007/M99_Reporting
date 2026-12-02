import { useSearchParams, useLocation } from "react-router-dom";
import StockLedger from "../components/StockLedger";
import StockIngestion from "../components/StockIngestion";
import BranchMaster from "../components/BranchMaster";
import SchemeReport from "../components/SchemeReport";
import MonthlySaleReport from "../components/MonthlySaleReport";
import DayWiseStockSaleReport from "../components/DayWiseStockSaleReport";
import ItemWiseMarginComparisonReport from "../components/ItemWiseMarginComparisonReport";
import ImportLocalSaleStockReport from "../components/ImportLocalSaleStockReport";
import BranchWiseConsolidatedStockReport from "../components/BranchWiseConsolidatedStockReport";
import PoTrackingReport from "../components/PoTrackingReport";
import WhToStoresPendingStoItemWiseReport from "../components/WhToStoresPendingStoItemWiseReport";
import LastGrnReport from "../components/LastGrnReport";
import PurchaseGrnSummaryReport from "../components/PurchaseGrnSummaryReport";
import NewLaunchItemPerformanceReport from "../components/NewLaunchItemPerformanceReport";
import OtpFormatLocalReport from "../components/OtpFormatLocalReport";
import { useStockReports } from "../hooks/useStockReports";
import { useStockIngestion } from "../hooks/useStockIngestion";
import { useBranchMaster } from "../hooks/useBranchMaster";
import { useSchemeReport } from "../hooks/useSchemeReport";
import { useMonthlySaleReport } from "../hooks/useMonthlySaleReport";

type StockViewType =
  | "ledger"
  | "branch-master"
  | "scheme-report"
  | "monthly-sale"
  | "day-wise-stock-sale"
  | "margin-comparison"
  | "import-local-sale-stock"
  | "branch-wise-consolidated"
  | "po-tracking"
  | "wh-to-stores-pending-sto-item-wise"
  | "last-grn"
  | "purchase-grn-summary"
  | "new-launch-item-performance"
  | "otb-format-local"
  | "otp-format-local"
  | "ingestion";

interface Props {
  view?: StockViewType;
}

export default function StockPage({ view }: Props) {
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const getViewTab = (): StockViewType => {
    if (view) return view;
    const path = location.pathname;
    if (path.includes("/day-wise-stock-sale")) return "day-wise-stock-sale";
    if (path.includes("/margin-comparison")) return "margin-comparison";
    if (path.includes("/import-local-sale-stock")) return "import-local-sale-stock";
    if (path.includes("/branch-wise-consolidated")) return "branch-wise-consolidated";
    if (path.includes("/po-tracking")) return "po-tracking";
    if (path.includes("/wh-to-stores-pending-sto-item-wise")) return "wh-to-stores-pending-sto-item-wise";
    if (path.includes("/last-grn")) return "last-grn";
    if (path.includes("/purchase-grn-summary")) return "purchase-grn-summary";
    if (path.includes("/new-launch-item-performance")) return "new-launch-item-performance";
    if (path.includes("/otb-format-local") || path.includes("/otp-format-local")) return "otb-format-local";
    if (path.includes("/branch-master")) return "branch-master";
    if (path.includes("/scheme-report")) return "scheme-report";
    if (path.includes("/monthly-sale")) return "monthly-sale";
    if (path.includes("/ingestion")) return "ingestion";
    if (path.includes("/ledger")) return "ledger";
    return (searchParams.get("tab") || "ledger") as StockViewType;
  };

  const viewTab = getViewTab();

  const reportsState = useStockReports(viewTab === "ledger");
  const branchMasterState = useBranchMaster(viewTab === "branch-master");
  const schemeReportState = useSchemeReport(viewTab === "scheme-report");
  const monthlySaleState = useMonthlySaleReport(viewTab === "monthly-sale");

  const ingestionState = useStockIngestion({
    onSuccess: () => {
      // Auto refresh report grids on successful data ingestion
      reportsState.fetchStockData(1);
      branchMasterState.fetchBranchMaster(1);
      schemeReportState.fetchSchemeReport(1);
      monthlySaleState.fetchMonthlySaleData(1);
    },
  });

  return (
    <div className="font-sans w-full max-w-none px-1 flex-1 min-h-0 flex flex-col overflow-hidden animate-fadeIn">
      {/* Main Render Container */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {viewTab === "ledger" && <StockLedger reportsState={reportsState} />}
        
        {viewTab === "branch-master" && (
          <BranchMaster state={branchMasterState} />
        )}

        {viewTab === "scheme-report" && (
          <SchemeReport state={schemeReportState} />
        )}

        {viewTab === "monthly-sale" && (
          <MonthlySaleReport reportsState={monthlySaleState} />
        )}

        {viewTab === "day-wise-stock-sale" && (
          <DayWiseStockSaleReport />
        )}

        {viewTab === "margin-comparison" && (
          <ItemWiseMarginComparisonReport />
        )}

        {viewTab === "import-local-sale-stock" && (
          <ImportLocalSaleStockReport />
        )}

        {viewTab === "branch-wise-consolidated" && (
          <BranchWiseConsolidatedStockReport />
        )}

        {viewTab === "po-tracking" && (
          <PoTrackingReport />
        )}

        {viewTab === "wh-to-stores-pending-sto-item-wise" && (
          <WhToStoresPendingStoItemWiseReport />
        )}

        {viewTab === "last-grn" && (
          <LastGrnReport />
        )}

        {viewTab === "purchase-grn-summary" && (
          <PurchaseGrnSummaryReport />
        )}

        {viewTab === "new-launch-item-performance" && (
          <NewLaunchItemPerformanceReport />
        )}

        {(viewTab === "otb-format-local" || viewTab === "otp-format-local") && (
          <OtpFormatLocalReport />
        )}
        
        {viewTab === "ingestion" && (
          <div className="flex-1 overflow-y-auto pr-1">
            <StockIngestion ingestionState={ingestionState} />
          </div>
        )}
      </div>
    </div>
  );
}
