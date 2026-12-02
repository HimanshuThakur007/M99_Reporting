import InputField from "../../../components/ui/InputField";
import Button from "../../../components/ui/CustomButton";
import { useLogin } from "../hooks/useLogin";
import { User, Lock } from "lucide-react";

const LoginForm = () => {
  const { username, setUsername, password, setPassword, handleLogin } =
    useLogin();

  return (
    <form onSubmit={handleLogin} className="space-y-5">
      <InputField
        id="username"
        label="User Name"
        placeholder="Enter your username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        startIcon={<User size={18} />}
        required
      />

      <InputField
        id="password"
        type="password"
        label="Password"
        placeholder="Enter your password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        startIcon={<Lock size={18} />}
        required
      />

      <div className="pt-2">
        <Button type="submit" className="w-full">
          Sign In
        </Button>
      </div>
    </form>
  );
};

export default LoginForm;
