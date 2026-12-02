import M99Logo from "../../../assets/images/M_LOGO.png";

const LoginHeader = () => {
  return (
    <header className="flex h-14 items-center bg-gradient-to-r from-[#293c53] to-[#354A5F] px-6 text-white shadow-md">
      <div className="flex items-center">
        <img
          src={M99Logo}
          alt="Enterprise Reporting Logo"
          className="h-8 w-auto object-contain"
        />
      </div>
    </header>
  );
};

export default LoginHeader;
