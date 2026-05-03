import React from "react";

type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
  error?: string; // ✅ AGREGAR
  labelClassName?: string;
  containerClassName?: string;
  shadow?: boolean;
  dark?: boolean;
};

const Input: React.FC<Props> = ({
  id,
  label,
  hint,
  error,
  labelClassName,
  containerClassName,
  shadow,
  dark,
  className,
  ...rest
}) => {
  const resolvedLabelClass =
    labelClassName ?? (dark ? "text-slate-200" : "text-slate-700");
  const resolvedHintClass = dark ? "text-slate-400" : "text-slate-500";
  const resolvedErrorClass = dark ? "text-rose-300" : "text-rose-600";

  return (
    <div className={containerClassName}>
      {label && (
        <label
          htmlFor={id}
          className={`block text-sm font-semibold ${resolvedLabelClass}`}
        >
          {label}
        </label>
      )}

      <input
        id={id}
        className={
          "mt-1 w-full rounded-xl border px-3 py-2 outline-none " +
          (dark
            ? "bg-slate-800 text-slate-200 placeholder-slate-400 "
            : "bg-white text-slate-800 placeholder-slate-400 ") +
          (shadow ? "shadow-sm " : "") +
          (error
            ? "border-rose-400 focus:ring-2 focus:ring-rose-200 "
            : dark
            ? "border-slate-700 focus:ring-2 focus:ring-sky-600 "
            : "border-slate-200 focus:ring-2 focus:ring-sky-200 ") +
          (className ?? "")
        }
        {...rest}
      />

      {/* ✅ Mensajes */}
      {error ? (
        <p className={`mt-1 text-xs ${resolvedErrorClass}`}>{error}</p>
      ) : hint ? (
        <p className={`mt-1 text-xs ${resolvedHintClass}`}>{hint}</p>
      ) : null}
    </div>
  );
};

export default Input;
