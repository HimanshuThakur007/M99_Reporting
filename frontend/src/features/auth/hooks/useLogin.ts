import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../../app/routes/routePaths";

export const useLogin = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState("demo@m99.com");
  const [password, setPassword] = useState("1234");

  const handleLogin = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault(); // Prevents the default page reload
    // TODO: Add actual authentication API call here
    navigate(ROUTES.DASHBOARD);
  };

  return {
    username,
    setUsername,
    password,
    setPassword,
    handleLogin,
  };
};
