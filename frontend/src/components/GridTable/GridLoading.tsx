import { Loader2 } from "lucide-react";

const GridLoading = () => {
  return (
    <div
      className="ag-overlay-loading-center flex items-center justify-center h-full w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs"
    >
      <Loader2 className="animate-spin text-primary" size={32} />
    </div>
  );
};

export default GridLoading;
