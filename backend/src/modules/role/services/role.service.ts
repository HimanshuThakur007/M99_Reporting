import prisma from "../../../database/prisma";
import { mapRoleRecord } from "../../auth/repositories/auth.repository";
import { CreateRoleInput, UpdateRoleInput } from "../schemas/role.schema";

export const PERMISSION_CATALOG = [
  // Overview
  { key: "/dashboard", label: "Executive Dashboard", group: "Overview" },

  // Inventory Reports
  { key: "/stock/branch-master", label: "Branch Master", group: "Inventory Reports" },
  { key: "/stock/oracle-item-master", label: "Oracle Item Master", group: "Inventory Reports" },
  { key: "/stock/scheme-report", label: "Scheme Report", group: "Inventory Reports" },
  { key: "/stock/monthly-dcsi-ason", label: "Monthly DCSI Ason", group: "Inventory Reports" },
  { key: "/stock/day-wise-stock-sale", label: "Daily Stock & Sale", group: "Inventory Reports" },
  { key: "/stock/day-wise-opening-stock-sale", label: "Item-Wise Daily Stock & Sale", group: "Inventory Reports" },
  { key: "/stock/margin-comparison", label: "Item Margin Comparison", group: "Inventory Reports" },
  { key: "/stock/import-local-sale-stock", label: "Import/Local Sale & Stock", group: "Inventory Reports" },
  { key: "/stock/daily-import-local-sale-cont", label: "Daily Import-Local Cont%", group: "Inventory Reports" },
  { key: "/stock/holding-inventory-pending-po", label: "Holding Inv & Pending PO", group: "Inventory Reports" },
  { key: "/stock/branch-wise-consolidated", label: "Branch Wise Stock", group: "Inventory Reports" },
  { key: "/stock/po-tracking", label: "PO Tracking", group: "Inventory Reports" },
  { key: "/stock/wh-to-stores-pending-sto-item-wise", label: "WH Pending STO (Item)", group: "Inventory Reports" },
  { key: "/stock/last-grn", label: "Last GRN", group: "Inventory Reports" },
  { key: "/stock/purchase-grn-summary", label: "Purchase GRN Summary", group: "Inventory Reports" },
  { key: "/stock/new-launch-item-performance", label: "New Launch Performance", group: "Inventory Reports" },
  { key: "/stock/supplier-performance", label: "Supplier Performance", group: "Inventory Reports" },
  { key: "/stock/otb-format-local", label: "OTB Format Local", group: "Inventory Reports" },

  // Closing Stock
  { key: "/stock/branch-closing-stock", label: "Closing Stock - Branch Wise", group: "Closing Stock" },
  { key: "/stock/department-closing-stock", label: "Closing Stock - Department Wise", group: "Closing Stock" },
  { key: "/stock/subcategory-closing-stock", label: "Closing Stock - Subcategory Wise", group: "Closing Stock" },
  { key: "/stock/scheme-closing-stock", label: "Closing Stock - Scheme Wise", group: "Closing Stock" },

  // Price Range
  { key: "/price-range/item-details", label: "Price Range - Item Details", group: "Price Range" },
  { key: "/price-range/subcategory-summary", label: "Price Range - Subcategory Summary", group: "Price Range" },
  { key: "/price-range/department-summary", label: "Price Range - Department Summary", group: "Price Range" },

  // Margin Reports
  { key: "/margin/daily-margin", label: "Daily Margin Report", group: "Margin Reports" },
  { key: "/margin/monthly-vendor-margin", label: "Monthly Vendor Margin", group: "Margin Reports" },
  { key: "/margin/dept-monthly-growth", label: "Dept Monthly Growth", group: "Margin Reports" },
  { key: "/margin/dept-yearly-growth", label: "Dept Yearly Growth", group: "Margin Reports" },

  // Target vs Achievement
  { key: "/target-achievement/store-targets", label: "Store Targets", group: "Target vs Achievement" },
  { key: "/target-achievement/department", label: "Department Targets", group: "Target vs Achievement" },
  { key: "/target-achievement/subcategory", label: "Subcategory Wise Targets", group: "Target vs Achievement" },
  { key: "/target-achievement/day-wise-store-sale", label: "Day Wise Store Sale", group: "Target vs Achievement" },

  // Vendor & SubCat Sales
  { key: "/sales/local-imp-dept-wise", label: "Local - Imp Dept Wise", group: "Vendor & SubCat Sales" },
  { key: "/sales/local-imp-subcat-wise", label: "Local - Imp Sub-Cat Wise", group: "Vendor & SubCat Sales" },
  { key: "/sales/local-imp-vendor-wise", label: "Local - Imp Vendor Wise", group: "Vendor & SubCat Sales" },

  // Operations
  { key: "/stock/ingestion", label: "Ingestion Engine", group: "Operations" },
  { key: "/data-sync", label: "Data Sync & Summary", group: "Operations" },
  { key: "/api-docs", label: "API Catalog", group: "Operations" },

  // Preferences & Admin
  { key: "/admin/users", label: "User & Role Access", group: "Preferences & Admin" },
  { key: "/settings", label: "Settings", group: "Preferences & Admin" },
];

export const listRolesWithCounts = async () => {
  const [roles, userCounts] = await Promise.all([
    prisma.role.findMany({
      orderBy: [{ isSystem: "desc" }, { id: "asc" }],
    }),
    prisma.user.groupBy({
      by: ["role"],
      _count: { id: true },
    }),
  ]);

  const countMap = new Map<string, number>();
  for (const row of userCounts) {
    countMap.set(String(row.role).toUpperCase(), row._count.id);
  }

  return roles.map((r) => ({
    ...mapRoleRecord(r),
    userCount: countMap.get(r.code.toUpperCase()) ?? 0,
  }));
};

export const createRole = async (payload: CreateRoleInput) => {
  if (!payload.code) {
    return {
      success: false,
      statusCode: 400,
      message: "Role code must contain alphanumeric characters",
    };
  }

  const existing = await prisma.role.findUnique({
    where: { code: payload.code },
  });
  if (existing) {
    return {
      success: false,
      statusCode: 409,
      message: `Role code "${payload.code}" already exists`,
    };
  }

  const created = await prisma.role.create({
    data: {
      code: payload.code,
      label: payload.label,
      description: payload.description ?? null,
      permissions: JSON.stringify(Array.from(new Set(payload.permissions))),
      badgeTone: payload.badgeTone || "teal",
      isSystem: false,
    },
  });

  return {
    success: true,
    message: "Role created successfully",
    data: {
      ...mapRoleRecord(created),
      userCount: 0,
    },
  };
};

export const updateRole = async (id: number, payload: UpdateRoleInput) => {
  const existing = await prisma.role.findUnique({ where: { id } });
  if (!existing) {
    return {
      success: false,
      statusCode: 404,
      message: "Role not found",
    };
  }

  const updateData: any = {};
  if (payload.label !== undefined) updateData.label = payload.label;
  if (payload.description !== undefined) updateData.description = payload.description;
  if (payload.badgeTone !== undefined) updateData.badgeTone = payload.badgeTone;
  if (payload.permissions !== undefined) {
    const uniquePerms = Array.from(new Set(payload.permissions));
    if (existing.code === "ADMIN" && !uniquePerms.includes("*")) {
      uniquePerms.unshift("*");
    }
    if (existing.code === "ADMIN" && !uniquePerms.includes("users:manage")) {
      uniquePerms.push("users:manage");
    }
    updateData.permissions = JSON.stringify(uniquePerms);
  }

  const updated = await prisma.role.update({
    where: { id },
    data: updateData,
  });

  const userCount = await prisma.user.count({
    where: { role: updated.code },
  });

  return {
    success: true,
    message: "Role updated successfully",
    data: {
      ...mapRoleRecord(updated),
      userCount,
    },
  };
};

export const deleteRole = async (id: number) => {
  const existing = await prisma.role.findUnique({ where: { id } });
  if (!existing) {
    return {
      success: false,
      statusCode: 404,
      message: "Role not found",
    };
  }

  if (existing.isSystem) {
    return {
      success: false,
      statusCode: 400,
      message: "System roles cannot be deleted",
    };
  }

  const assignedUsers = await prisma.user.count({
    where: { role: existing.code },
  });
  if (assignedUsers > 0) {
    return {
      success: false,
      statusCode: 400,
      message: `Cannot delete role "${existing.label}" because ${assignedUsers} user(s) are assigned to it`,
    };
  }

  await prisma.role.delete({ where: { id } });
  return {
    success: true,
    message: "Role deleted successfully",
  };
};
