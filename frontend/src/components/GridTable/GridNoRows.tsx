import { DatabaseZap } from "lucide-react";

const GridNoRows = () => {
  return (
    <div className="flex flex-col items-center justify-center h-full text-slate-400 dark:text-slate-500 gap-2">
      <DatabaseZap size={40} />
      <span className="text-lg font-medium">No Records Found</span>
    </div>
  );
};

export default GridNoRows;
