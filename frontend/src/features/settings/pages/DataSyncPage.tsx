import DataSyncSummaryView from "../components/DataSyncSummaryView";

export default function DataSyncPage() {
  return (
    <div className="flex-1 overflow-y-auto bg-[#f1f5f9] dark:bg-[#070a13] p-3 space-y-2.5">
      <DataSyncSummaryView />
    </div>
  );
}
