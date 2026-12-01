import React from "react";

interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  title?: string;
  error?: string;
  className?: string;
  icon?: React.ReactNode; 
  rightIcon?: React.ReactNode;
  rightIconOnlick?: any;
  rightIconOnClick?: any;
  parentClassName?: any;
  variant?: "default" | "ui";
}

const TextInput: React.FC<TextInputProps> = ({
  value,
  onChange,
  placeholder,
  type = "text",
  title,
  name,
  required,
  className = "",
  error,
  icon,
  rightIcon,
  rightIconOnlick,
  rightIconOnClick,
  parentClassName = "",
  variant = "default",
  ...rest
}) => {
  const isUiVariant = variant === "ui";
  const handleRightIconClick = () => {
    if (typeof rightIconOnlick === "function") {
      rightIconOnlick();
    } else if (typeof rightIconOnClick === "function") {
      rightIconOnClick();
    }
  };

  return (
    <div className={`${parentClassName  || "w-full"}`}>
      {title && (
        <label
          htmlFor={name}
          className={
            isUiVariant
              ? "ui-label mb-1.5 block"
              : "block text-sm font-bold text-[#000] mb-1"
          }
        >
          {title} {required && <span className="text-red-500">*</span>}
        </label>
      )}

      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#000] pointer-events-none">
            {icon}
          </span>
        )}

        <input
          id={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete="off"
          name={name}
          className={
            isUiVariant
              ? `ui-input !mt-0 !h-10 !rounded-xl !px-3.5 !text-xs !font-medium !text-[#0F172A] shadow-2xs transition placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500/15 dark:!text-slate-100 ${
                  error
                    ? "!border-red-500"
                    : "!border-[#DDE3FA] hover:!border-indigo-300 focus:!border-indigo-500 dark:!border-slate-700"
                } ${icon ? "!pl-10" : ""} ${rightIcon ? "!pr-10" : ""} ${
                  rest.disabled ? "!bg-slate-100 !text-slate-500 cursor-not-allowed dark:!bg-slate-800/60" : ""
                } ${className}`
              : `form-input w-full rounded-md border px-3 py-2 outline-none focus:ring-[0.2px] focus:ring-[#7c3aed] ${
                  error ? "border-red-500" : "border-gray-300"
                } ${icon ? "pl-10" : ""} ${rightIcon ? "pr-10" : ""} ${
                  rest.disabled ? "bg-gray-100 text-[#000] cursor-not-allowed" : ""
                } ${className || 'w-full'}`
          }
          {...rest}
        />

        {rightIcon && (
          <span
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#000] cursor-pointer"
            onClick={handleRightIconClick}
          >
            {rightIcon}
          </span>
        )}
      </div>

      {error && (
        <p className="mt-1 text-sm text-red-600" id={`${name}-error`}>
          {error}
        </p>
      )}
    </div>
  );
};

export default TextInput;
