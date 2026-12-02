import {
  Package,
  CircleDollarSign,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";

export const summaryMatrix = [
  {
    id: "totalOpeningStock",
    title: "Total Opening Stock",
    icon: Package,
    color: "blue",
    prefix: "",
  },
  {
    id: "totalOpeningStockValue",
    title: "Total Stock Value",
    icon: CircleDollarSign,
    color: "indigo",
    prefix: "₹",
  },
  {
    id: "totalSaleQty",
    title: "Total Sale Qty",
    icon: ShoppingCart,
    color: "emerald",
    prefix: "",
  },
  {
    id: "totalSaleValue",
    title: "Total Sale Value",
    icon: TrendingUp,
    color: "violet",
    prefix: "₹",
  },
];

export const getSummaryValue = (
  summaryData: Record<string, number>,
  id: string,
) => {
  const value = summaryData[id] ?? 0;
  return value.toLocaleString(undefined, {
    maximumFractionDigits: 0,
  });
};
