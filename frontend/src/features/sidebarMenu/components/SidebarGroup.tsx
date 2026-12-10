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
    <div className={isCollapsed ? "space-y-0.5" : "space-y-0.5"}>
      {!isCollapsed && (
        <div className="px-3 py-1">
          <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400/80 select-none">
            {title}
          </span>
        </div>
      )}

      {isCollapsed && (
        <div className="w-6 h-[1px] bg-white/10 mx-auto my-1" />
      )}

      <div className={isCollapsed ? "space-y-0.5" : "space-y-0.5"}>
        {items.map((item) => (
          <SidebarItem key={item.id} item={item} isCollapsed={isCollapsed} />
        ))}
      </div>
    </div>
  );
};

export default SidebarGroup;
