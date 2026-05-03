import React from "react";

type Option = { value: string; label: string };

type Props = {
  name: string;
  label?: string;
  options: Option[];
  value?: string;
  onChange?: (v: string) => void;
  className?: string;
  disabled?: boolean;
};

const SimpleRadioGroup: React.FC<Props> = ({
  name,
  label,
  options,
  value = "",
  onChange,
  className = "",
  disabled = false,
}) => {
  return (
    <fieldset className={`${className} ${disabled ? "opacity-70 pointer-events-none" : ""}`}>
      {label && <legend className="text-sm font-medium text-slate-700 mb-2">{label}</legend>}
      <div className="flex gap-3">
        {options.map((opt) => (
          <label
            key={opt.value}
            className={`flex items-center gap-2 cursor-${disabled ? "not-allowed" : "pointer"} select-none rounded-md px-3 py-2 border ${
              value === opt.value ? "border-sky-400 bg-sky-50" : "border-slate-200 bg-white"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={value === opt.value}
              onChange={() => onChange && onChange(opt.value)}
              className="accent-sky-500"
              disabled={disabled}
            />
            <span className="text-sm text-slate-700">{opt.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};

export default SimpleRadioGroup;