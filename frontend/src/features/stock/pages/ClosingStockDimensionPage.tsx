import ClosingStockDimensionReport from "../components/ClosingStockDimensionReport";
import type { ClosingStockDimension } from "../services/branchClosingStock.api";

interface Props {
  dimension: ClosingStockDimension;
}

export default function ClosingStockDimensionPage({ dimension }: Props) {
  return (
    <div className="font-sans w-full max-w-none flex-1 min-h-0 flex flex-col overflow-hidden animate-fadeIn">
      <ClosingStockDimensionReport dimension={dimension} />
    </div>
  );
}
