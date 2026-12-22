import type { LucideIcon } from "lucide-react";

export interface SidebarSubItemType {
  title: string;
  path: string;
  tooltip?: string;
  indexNo?: number | string;
}

export interface SidebarItemType {
  id: number;
  title: string;
  tooltip?: string;
  icon: LucideIcon;
  path: string;
  indexNo?: number | string;
  subItems?: SidebarSubItemType[];
}

export interface SidebarSectionType {
  id: number;
  section: string;
  items: SidebarItemType[];
}

