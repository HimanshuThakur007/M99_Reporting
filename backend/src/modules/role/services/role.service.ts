import prisma from "../../../database/prisma";
import { mapRoleRecord } from "../../auth/repositories/auth.repository";
import { CreateRoleInput, UpdateRoleInput } from "../schemas/role.schema";

export const PERMISSION_CATALOG = [
  // Overview
  { key: "/dashboard", label: "Executive Dashboard", reportName: "Executive Overview & KPI Summary", group: "Overview" },

  // Masters & Schemes
  { key: "/masters/branch-master", label: "Branch Master", reportName: "Store & Warehouse Branch Directory", group: "Masters & Schemes" },
  { key: "/masters/oracle-item-master", label: "Oracle Item Master", reportName: "ITEM DIRECTORY FORMAT (Oracle Item Master)", group: "Masters & Schemes" },
  { key: "/schemes/campaign-report", label: "Scheme Report", reportName: "SCHEME CAMPAIGN REPORT ITEM WISE (reg_offer)", group: "Masters & Schemes" },
  { key: "/suppliers/performance", label: "Supplier Performance", reportName: "Supplier Performance: SKU Catalog Status & Sales Velocity", group: "Masters & Schemes" },

  // Stock & Sales Combined Reports
  { key: "/stock-sales/monthly-dcsi-ason", label: "Monthly DCSI Ason", reportName: "ITEM WISE MONTH WISE SALE & STOCK (Monthly DCSI Ason)", group: "Stock & Sales Reports" },
  { key: "/stock-sales/day-wise-stock-sale", label: "Daily Stock & Sale", reportName: "DAY-WISE STOCK AND SALE REPORT STORE WISE", group: "Stock & Sales Reports" },
  { key: "/stock-sales/day-wise-opening-stock-sale", label: "Item-Wise Daily Stock & Sale", reportName: "ITEM WISE DAY WISE CONSOLIDATED SALE REPORT", group: "Stock & Sales Reports" },
  { key: "/stock-sales/import-local-sale-stock", label: "Import/Local Sale & Stock", reportName: "LOCAL IMPORT- MTD SALE & CLOSING STK", group: "Stock & Sales Reports" },

  // Inventory & Stock Reports
  { key: "/stock/holding-inventory-pending-po", label: "Holding Inv & Pending PO", reportName: "SUB CAT WISE HOLDING INVENTORY & PENDING PO REPORT", group: "Inventory Reports" },
  { key: "/stock/branch-wise-consolidated", label: "Branch Wise Stock", reportName: "BRANCH WISE CONSOLIDATED STOCK REPORT", group: "Inventory Reports" },
  { key: "/stock/wh-to-stores-pending-sto-item-wise", label: "WH Pending STO (Item)", reportName: "PENDING GIT - WH TO STORES PENDING STO - ITEM WISE", group: "Inventory Reports" },

  // Purchase & Procurement
  { key: "/purchase/po-tracking", label: "PO Tracking", reportName: "PO TRACKING REPORT", group: "Purchase & Procurement" },
  { key: "/purchase/last-grn", label: "Last GRN", reportName: "LAST GRN DATE", group: "Purchase & Procurement" },
  { key: "/purchase/grn-summary", label: "Purchase GRN Summary", reportName: "PURCHASE (GRN) (SUMMARY) FROM DATE RANGE", group: "Purchase & Procurement" },
  { key: "/purchase/otb-format-local", label: "OTB Format Local", reportName: "OTB FORMAT LOCAL", group: "Purchase & Procurement" },

  // Closing Stock
  { key: "/stock/branch-closing-stock", label: "Closing Stock - Branch Wise", reportName: "Branch Wise Monthly Closing Stock (Drill-Down)", group: "Closing Stock" },
  { key: "/stock/department-closing-stock", label: "Closing Stock - Department Wise", reportName: "Department Wise Monthly Closing Stock (Drill-Down)", group: "Closing Stock" },
  { key: "/stock/subcategory-closing-stock", label: "Closing Stock - Subcategory Wise", reportName: "Subcategory Wise Monthly Closing Stock (Drill-Down)", group: "Closing Stock" },
  { key: "/stock/scheme-closing-stock", label: "Closing Stock - Scheme Wise", reportName: "Scheme Wise Monthly Closing Stock (Drill-Down)", group: "Closing Stock" },

  // Price Range
  { key: "/price-range/item-details", label: "Price Range - Item Details", reportName: "Item Details with Pricing, Cost, Sales, Stock & Price Range", group: "Price Range" },
  { key: "/price-range/subcategory-summary", label: "Price Range - Subcategory Summary", reportName: "Subcategory Wise Price Range Summary & Sourcing", group: "Price Range" },
  { key: "/price-range/department-summary", label: "Price Range - Department Summary", reportName: "Department Summary of SKU Count, Sales & Stock Value", group: "Price Range" },

  // Margin Reports
  { key: "/margin/daily-margin", label: "Daily Margin Report", reportName: "DAILY MARGIN REPORT", group: "Margin Reports" },
  { key: "/margin/monthly-vendor-margin", label: "Monthly Vendor Margin", reportName: "VENDOR WISE MARGIN REPORT", group: "Margin Reports" },
  { key: "/margin/item-comparison", label: "Item Margin Comparison", reportName: "ITEM WISE MONTHLY MARGIN REPORT COMPARISON", group: "Margin Reports" },
  { key: "/margin/dept-monthly-growth", label: "Dept Monthly Growth", reportName: "Department Wise Margin Growth-Degrowth Monthly", group: "Margin Reports" },
  { key: "/margin/dept-yearly-growth", label: "Dept Yearly Growth", reportName: "Department Wise Margin Growth-Degrowth Yearly", group: "Margin Reports" },

  // Target vs Achievement
  { key: "/target-achievement/store-targets", label: "Store Targets", reportName: "TARGET VS ACHIEVEMENT - Store Targets & Upload", group: "Target vs Achievement" },
  { key: "/target-achievement/department", label: "Department Targets", reportName: "TARGET VS ACHIEVEMENT - Department Target vs Actual", group: "Target vs Achievement" },
  { key: "/target-achievement/subcategory", label: "Subcategory Wise Targets", reportName: "LOCAL-IMPORT SUB-CATEGORY WISE TARGET VS. ACHIEVEMENT", group: "Target vs Achievement" },
  { key: "/target-achievement/day-wise-store-sale", label: "Day Wise Store Sale", reportName: "Day-Wise Store Sale Performance", group: "Target vs Achievement" },

  // Sales Reports
  { key: "/sales/branch-day-date-sale", label: "Branch Day & Date Sale", reportName: "BRANCH WISE DAY & DATE WISE SALE REPORT", group: "Sales Reports" },
  { key: "/sales/monthly-sale", label: "Monthly Sale Report", reportName: "MONTHLY SALE REPORT WITH QTY & VALUE", group: "Sales Reports" },
  { key: "/sales/branch-monthly-sale", label: "Branch Monthly Sale", reportName: "Branch Wise Monthly Sale Report (Drill-Down)", group: "Sales Reports" },
  { key: "/sales/daily-import-local-sale-cont", label: "Daily Import-Local Cont%", reportName: "DAILY IMPORT - LOCAL SALE CONT%", group: "Sales Reports" },
  { key: "/sales/new-launch-item-performance", label: "New Launch Performance", reportName: "NEW LAUNCH ITEM REPORT SALE PERFORMANCE", group: "Sales Reports" },
  { key: "/sales/vendor-subcat-sale", label: "Vendor & SubCat Sale Value", reportName: "LOCAL- ALL VENDOR & SUB CATEGORY WISE SALE VALUE", group: "Sales Reports" },
  { key: "/sales/local-imp-dept-wise", label: "Local - Imp Dept Wise", reportName: "SALE COMPARISON Y TO Y (Branch & Department Wise)", group: "Sales Reports" },
  { key: "/sales/local-imp-subcat-wise", label: "Local - Imp Sub-Cat Wise", reportName: "SALE COMPARISON Y TO Y (Sub-Category Wise)", group: "Sales Reports" },
  { key: "/sales/local-imp-vendor-wise", label: "Local - Imp Vendor Wise", reportName: "SALE COMPARISON Y TO Y (Vendor Wise)", group: "Sales Reports" },

  // Operations
  { key: "/operations/ingestion", label: "Ingestion Engine", reportName: "Operations / Excel & Data Ingestion Engine", group: "Operations" },
  { key: "/data-sync", label: "Data Sync & Summary", reportName: "Backend Data Counts, Date Availability & Manual Sync", group: "Operations" },
  { key: "/api-docs", label: "API Catalog", reportName: "Complete API Catalog, Parameters & Response Examples", group: "Operations" },

  // Preferences & Admin
  { key: "/admin/users", label: "User & Role Access", reportName: "Manage Portal Users, Roles & Branch Assignments", group: "Preferences & Admin" },
  { key: "/settings", label: "Settings", reportName: "Portal Appearance & Typography Settings", group: "Preferences & Admin" },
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
