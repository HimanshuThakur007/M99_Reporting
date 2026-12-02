import { Outlet } from "react-router-dom";

const PublicRoute = () => {
  // TODO: Re-enable token validation later
  // const token = localStorage.getItem("token");
  // return token ? <Navigate to="/dashboard" replace /> : <Outlet />;

  return <Outlet />;
};

export default PublicRoute;
