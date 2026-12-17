import { useMemo } from "react";
import { sidebarSections } from "../data/menuData";
import { useAuth } from "../../../context/AuthContext";

export const useSidebar = () => {
  const { user, permissions, canAccessPath } = useAuth();

  const sections = useMemo(() => {
    if (!user) return [];

    return sidebarSections
      .map((section) => {
        const allowedItems = section.items
          .map((item) => {
            if (item.subItems && item.subItems.length > 0) {
              const allowedSubItems = item.subItems.filter((sub) =>
                canAccessPath(sub.path),
              );
              if (allowedSubItems.length === 0) return null;
              return { ...item, subItems: allowedSubItems };
            }
            return canAccessPath(item.path) ? item : null;
          })
          .filter(Boolean) as typeof section.items;

        return { ...section, items: allowedItems };
      })
      .filter((section) => section.items.length > 0);
  }, [user, permissions, canAccessPath]);

  return {
    sections,
  };
};
