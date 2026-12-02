import { useSearchParams, useLocation } from "react-router-dom";
import TargetAchievementSummary from "../components/TargetAchievementSummary";
import DayWiseStoreSaleSummary from "../components/DayWiseStoreSaleSummary";
import StoreTargetManagement from "../components/StoreTargetManagement";
import { useTargetAchievementSummary } from "../hooks/useTargetAchievementSummary";
import { useDayWiseStoreSaleSummary } from "../hooks/useDayWiseStoreSaleSummary";
import { useStoreTargets } from "../hooks/useStoreTargets";

interface Props {
  view?: "dept" | "store" | "targets";
}

export default function TargetAchievementPage({ view }: Props) {
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const getActiveTab = (): "dept" | "store" | "targets" => {
    if (view) return view;
    if (location.pathname.includes("/store-targets")) return "targets";
    if (location.pathname.includes("/day-wise-store-sale")) return "store";
    if (location.pathname.includes("/department")) return "dept";
    const tabParam = searchParams.get("tab");
    if (tabParam === "store-targets") return "targets";
    if (tabParam === "day-wise-store-sale") return "store";
    return "dept";
  };

  const activeTab = getActiveTab();

  const deptState = useTargetAchievementSummary(activeTab === "dept");
  const storeState = useDayWiseStoreSaleSummary(activeTab === "store");
  const storeTargetState = useStoreTargets(activeTab === "targets");

  return (
    <div className="font-sans w-full max-w-none px-1 flex-1 min-h-0 flex flex-col overflow-hidden animate-fadeIn">
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {activeTab === "targets" && (
          <StoreTargetManagement storeTargetState={storeTargetState} />
        )}
        {activeTab === "store" && (
          <DayWiseStoreSaleSummary reportsState={storeState} />
        )}
        {activeTab === "dept" && (
          <TargetAchievementSummary reportsState={deptState} />
        )}
      </div>
    </div>
  );
}
