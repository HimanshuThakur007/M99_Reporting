import { Link } from "react-router-dom";
import M99Logo from "../../../assets/images/M_LOGO.png";
import SmallLogo from "../../../assets/images/logo1.png";

interface Props {
  isCollapsed?: boolean;
}

const Logo = ({ isCollapsed }: Props) => {
  return (
    <Link
      to="/dashboard"
      className="flex items-center gap-2.5 group cursor-pointer focus:outline-none"
      title="Market99 Analytics"
    >
      <div className="flex items-center justify-center transition-transform duration-200 group-hover:scale-102">
        <img
          src={isCollapsed ? SmallLogo : M99Logo}
          alt="Market99 Logo"
          className={`transition-all duration-300 ${
            isCollapsed ? "h-7 w-7" : "h-8 w-auto max-w-[135px]"
          } shrink-0 object-contain drop-shadow-2xs`}
        />
      </div>
      {!isCollapsed && (
        <span className="hidden xl:inline-block text-[9px] font-black tracking-widest text-accent uppercase bg-accent/10 dark:bg-accent/20 px-1.5 py-0.5 rounded-md border border-accent/20">
          v2.4
        </span>
      )}
    </Link>
  );
};

export default Logo;
