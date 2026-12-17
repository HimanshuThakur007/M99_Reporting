import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import ErpLoader from "../../components/ui/ErpLoader";
import { type UserRole } from "../../features/auth/types/auth.types";
import { ROUTES } from "./routePaths";

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
}

const ProtectedRoute = ({ allowedRoles }: ProtectedRouteProps) => {
  const { isAuthenticated, isLoading, user, canAccessPath, getRoleMeta } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (isLoading) {
    return <ErpLoader variant="page" message="Verifying Session..." />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  const roleAllowed = allowedRoles ? allowedRoles.includes(user.role) : true;
  const pathAllowed = canAccessPath(location.pathname);

  if (!roleAllowed || !pathAllowed) {
    const roleMeta = getRoleMeta(user.role);
    return (
      <div className="flex h-full min-h-[70vh] w-full items-center justify-center p-6">
        <div className="w-full max-w-md rounded-[6px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120] shadow-xl overflow-hidden">
          <div className="h-[3px] bg-gradient-to-r from-rose-500 via-[#feed00] to-[#0d6b8b]" />
          <div className="p-6 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-400">
              <ShieldAlert size={24} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[3px] text-[10px] font-extrabold uppercase tracking-wider bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                403 • Access Restricted
              </span>
              <h2 className="mt-2.5 text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
                Insufficient Role Permissions
              </h2>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Your current role{" "}
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  ({roleMeta.label})
                </span>{" "}
                does not have permission to access{" "}
                <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-mono">
                  {location.pathname}
                </code>
                .
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(ROUTES.DASHBOARD, { replace: true })}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-[4px] bg-[#0d6b8b] hover:bg-[#084e66] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Return to Dashboard</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
