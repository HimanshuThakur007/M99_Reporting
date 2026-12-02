// Format Indian Rupee Currency
export const formatINR = (val: number | null | undefined): string => {
  if (val === null || val === undefined) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(val);
};

// Format percentages
export const formatPercent = (val: number | null | undefined, decimals = 1): string => {
  if (val === null || val === undefined || isNaN(val)) return "0.0%";
  return `${val.toFixed(decimals)}%`;
};
