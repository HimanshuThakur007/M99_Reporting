import DayWiseStoreSaleSummary from "../components/DayWiseStoreSaleSummary";
import { useDayWiseStoreSaleSummary } from "../hooks/useDayWiseStoreSaleSummary";

export default function DayWiseStoreSalePage() {
  const storeSaleState = useDayWiseStoreSaleSummary(true);
  return (
    <div className="font-sans w-full max-w-none flex-1 min-h-0 flex flex-col overflow-hidden animate-fadeIn">
      <DayWiseStoreSaleSummary reportsState={storeSaleState} />
    </div>
  );
}
