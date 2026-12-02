import TargetAchievementSummary from "../components/TargetAchievementSummary";
import { useTargetAchievementSummary } from "../hooks/useTargetAchievementSummary";

export default function DepartmentTargetPage() {
  const deptState = useTargetAchievementSummary(true);
  return (
    <div className="font-sans w-full max-w-none flex-1 min-h-0 flex flex-col overflow-hidden animate-fadeIn">
      <TargetAchievementSummary reportsState={deptState} />
    </div>
  );
}
