import { Outlet } from "react-router-dom";

const ProtectedRoute = () => {
  // TODO: Re-enable token validation later
  // const token = localStorage.getItem("token");
  // return token ? <Outlet /> : <Navigate to="/" replace />;

  return <Outlet />;
};

export default ProtectedRoute;
