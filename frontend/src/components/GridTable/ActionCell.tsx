import { Eye, Pencil, Trash2 } from "lucide-react";

const ActionCell = (props: any) => {
  return (
    <div className="flex items-center gap-2 h-full">
      <button
        className="p-2 rounded bg-primary text-white hover:bg-primary-hover transition-colors cursor-pointer"
        onClick={() => console.log("view", props.data)}
      >
        <Eye size={16} />
      </button>

      <button
        className="p-2 rounded bg-yellow-500 text-white hover:bg-yellow-600 transition-colors"
        onClick={() => console.log("edit", props.data)}
      >
        <Pencil size={16} />
      </button>

      <button
        className="p-2 rounded bg-red-500 text-white hover:bg-red-600 transition-colors"
        onClick={() => console.log("delete", props.data)}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
};

export default ActionCell;
