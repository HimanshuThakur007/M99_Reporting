import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ROUTES } from "../../../app/routes/routePaths";
import { useAuth } from "../../../context/AuthContext";
import { canPermissionsAccessPath } from "../types/auth.types";

export const useLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState("admin@99");
  const [password, setPassword] = useState("Admin@123");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestedPath =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
    ROUTES.DASHBOARD;

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const { user, permissions } = await login(email.trim(), password);

      let target = requestedPath;
      if (!canPermissionsAccessPath(user.role, permissions, target)) {
        if (canPermissionsAccessPath(user.role, permissions, ROUTES.DASHBOARD)) {
          target = ROUTES.DASHBOARD;
        } else {
          const firstRoute = permissions.find((p) => p.startsWith("/"));
          target = firstRoute || ROUTES.SETTINGS;
        }
      }

      navigate(target, { replace: true });
    } catch (err: any) {
      setError(
        err?.message || "Authentication failed. Please check your credentials.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    email,
    setEmail,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    isSubmitting,
    error,
    handleSubmit,
  };
};
