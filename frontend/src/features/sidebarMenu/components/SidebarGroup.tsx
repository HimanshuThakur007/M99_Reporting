import SidebarItem from "./SidebarItem";
import type { SidebarItemType } from "../types/sidebar.types";

interface Props {
  title: string;
  items: SidebarItemType[];
  isCollapsed?: boolean;
}

const SidebarGroup = ({ title, items, isCollapsed }: Props) => {
  if (items.length === 0) return null;

  return (
    <div className="space-y-1">
      {!isCollapsed && (
        <div className="flex items-center gap-2 px-3 py-1 mb-0.5">
          <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 select-none">
            {title}
          </span>
          <div className="flex-1 h-[1px] bg-slate-200/60 dark:bg-slate-800/60" />
        </div>
      )}

      {isCollapsed && (
        <div className="w-6 h-[1px] bg-slate-200/80 dark:bg-slate-800/80 mx-auto my-2" />
      )}

      <div className="space-y-1">
        {items.map((item) => (
          <SidebarItem key={item.id} item={item} isCollapsed={isCollapsed} />
        ))}
      </div>
    </div>
  );
};

export default SidebarGroup;
