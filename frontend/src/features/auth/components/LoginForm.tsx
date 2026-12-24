import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import InputField from "../../../components/ui/InputField";
import Button from "../../../components/ui/CustomButton";
import { useLogin } from "../hooks/useLogin";

const LoginForm = () => {
  const {
    email,
    setEmail,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    isSubmitting,
    error,
    handleSubmit,
  } = useLogin();

  return (
    <div className="space-y-4">
      {/* API Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[4px] border border-rose-300 dark:border-rose-800/70 bg-rose-50/90 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200 shadow-2xs"
        >
          <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
          <div className="space-y-0.5">
            <div className="font-extrabold text-[11px] uppercase tracking-wider text-rose-700 dark:text-rose-300">
              Sign-In Failed
            </div>
            <p className="font-medium leading-snug">{error}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        <InputField
          id="email"
          type="text"
          label="Username or Email"
          placeholder="admin@99 or admin"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          startIcon={<Mail size={16} />}
          autoComplete="off"
          required
        />

        <div className="relative">
          <InputField
            id="password"
            type={showPassword ? "text" : "password"}
            label="Password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            startIcon={<Lock size={16} />}
            className="pr-10"
            autoComplete="new-password"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 top-[31px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer transition-colors"
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-10 bg-[#0d6b8b] hover:bg-[#084e66] text-white font-bold text-xs uppercase tracking-wider rounded-[4px] shadow-md shadow-[#0d6b8b]/20 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Authenticating...</span>
              </>
            ) : (
              <>
                <ShieldCheck size={15} />
                <span>Sign In to Portal</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default LoginForm;
