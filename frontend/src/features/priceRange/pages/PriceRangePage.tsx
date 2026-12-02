import { Navigate, useSearchParams } from "react-router-dom";
import ItemDetailsPage from "./ItemDetailsPage";
import SubcategoryPriceSummaryPage from "./SubcategoryPriceSummaryPage";
import DepartmentSummaryPage from "./DepartmentSummaryPage";
import { ROUTES } from "../../../app/routes/routePaths";

export default function PriceRangePage() {
  const [searchParams] = useSearchParams();
  const tab = searchParams.get("tab");

  if (!tab) {
    return <Navigate to={ROUTES.PRICE_RANGE_ITEM_DETAILS} replace />;
  }

  if (tab === "subcategory" || tab === "subcategory-summary") {
    return <SubcategoryPriceSummaryPage />;
  }

  if (tab === "department" || tab === "department-summary") {
    return <DepartmentSummaryPage />;
  }

  return <ItemDetailsPage />;
}
