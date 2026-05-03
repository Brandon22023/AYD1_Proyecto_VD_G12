import React from "react";

type ButtonProps = {
  children: React.ReactNode;
  type?: "button" | "submit";
  onClick?: () => void;
  variant?: "primary" | "ghost" | "socio" | "compania";
  full?: boolean;
  disabled?: boolean;
  className?: string;
};

export const Button: React.FC<ButtonProps> = ({
  children,
  type = "button",
  onClick,
  variant = "primary",
  full = false,
  disabled = false,
  className,
}) => {
  const size = full ? "w-full" : "inline-block";
  const disabledCls = disabled ? "opacity-60 cursor-not-allowed" : "";
  const base = `${size} rounded-lg font-medium transition-shadow transition-transform focus:outline-none ${disabledCls}`;
  const primary = `${base} bg-gradient-to-r from-brand-500 to-sky-400 text-white py-3 px-4 text-sm shadow-card-sm hover:brightness-105 active:scale-[0.998]`;
  const socio = `${base} bg-gradient-to-r from-emerald-500 to-emerald-300 text-white py-3 px-4 text-sm shadow-card-sm hover:brightness-105 active:scale-[0.998]`;
  const compania = `${base} bg-gradient-to-r from-purple-600 to-pink-500 text-white py-3 px-4 text-sm shadow-card-sm hover:brightness-105 active:scale-[0.998]`;
  const ghost = `${base} bg-white/60 border border-slate-200 text-slate-700 py-2 px-3 text-sm`;
  const classes =
    variant === "primary"
      ? primary
      : variant === "socio"
      ? socio
      : variant === "compania"
      ? compania
      : ghost;

  return (
    <button
      type={type}
      onClick={onClick}
      className={`${classes} ${className ?? ""}`.trim()}
      disabled={disabled}
    >
      {children}
    </button>
  );
};
export default Button;
