import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import ErpLoader from "../../components/ui/ErpLoader";
import { ROUTES } from "./routePaths";

const PublicRoute = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <ErpLoader variant="page" message="Loading Workspace..." />;
  }

  if (isAuthenticated) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  return <Outlet />;
};

export default PublicRoute;
