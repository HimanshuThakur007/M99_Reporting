import DataSyncSummaryView from "../components/DataSyncSummaryView";

export default function DataSyncPage() {
  return (
    <div className="flex-1 overflow-y-auto p-2 space-y-2.5 animate-fadeIn">
      <DataSyncSummaryView />
    </div>
  );
}
