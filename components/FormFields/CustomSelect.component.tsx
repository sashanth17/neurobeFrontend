import React, { useCallback, useRef } from "react";
import Select from "react-select";
import { ChevronDown } from "lucide-react";

interface Option {
  value: string | number;
  label: string;
}

interface SelectProps {
  options: Option[];
  value: Option | null;
  onChange: (selectedOption: Option | null) => void;
  placeholder?: string;
  title?: string;
  isSearchable?: boolean;
  className?: string;
  error?: string;
  isMulti?: boolean;
  required?: boolean;
  loadMore?: any;
  borderRadius?: number;
  menuOpen?: any;
  disabled?: boolean;
  isClearable?: boolean;
  leftIcon?: React.ReactNode;
  loading?:boolean
  onSearch?:any
  menuPortalTarget?: HTMLElement | null;
  position?: "top" | "bottom";
  variant?: "default" | "ui";
}

const CustomSelect = (props: SelectProps) => {
  const {
    borderRadius,
    disabled,
    options,
    value,
    onChange,
    placeholder = "",
    title,
    isSearchable = true,
    className,
    error,
    isMulti,
    required,
    loadMore,
    menuOpen,
    isClearable,
    leftIcon,
    loading,
    onSearch,
    position,
    variant = "default",
  } = props;

  const isUiVariant = variant === "ui";

  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  const debouncedSearch = useCallback((searchValue: string) => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      if (onSearch) {
        onSearch(searchValue);
      }
    }, 500);
  }, [onSearch]);

  const isFilterInput = className?.includes("filter-input");
  const focusColor = isUiVariant ? "#6366f1" : isFilterInput ? "#7c3aed" : "#7c3aed";

  const customStyles = {
    control: (provided: any, state: any) => ({
      ...provided,
      borderColor: error
        ? "#ef4444"
        : state.isFocused
        ? focusColor
        : isUiVariant
        ? "#DDE3FA"
        : "#d1d5db",
      boxShadow: error
        ? "0 0 0 1px #ef4444"
        : state.isFocused
        ? isUiVariant
          ? "0 0 0 3px rgba(99, 102, 241, 0.12)"
          : `0 0 0 0px ${focusColor}`
        : isUiVariant
        ? "0 1px 2px 0 rgba(15, 23, 42, 0.03)"
        : "none",
      "&:hover": {
        borderColor: error
          ? "#ef4444"
          : state.isFocused
          ? focusColor
          : isUiVariant
          ? "#a5b4fc"
          : "#d1d5db",
      },
      borderRadius: borderRadius ? borderRadius : isUiVariant ? "12px" : "6px",
      paddingLeft: leftIcon ? "40px" : isUiVariant ? "14px" : "12px",
      minHeight: isUiVariant ? "40px" : "38px",
      backgroundColor: "#ffffff",
      transition: "border-color 0.15s ease, box-shadow 0.15s ease",
    }),
    valueContainer: (provided: any) => ({
      ...provided,
      paddingLeft: "0px",
    }),
    menuPortal: (base: any) => ({ ...base, zIndex: 99999 }),
    menu: (base: any) => ({
      ...base,
      zIndex: 99999,
      ...(isUiVariant
        ? {
            borderRadius: "16px",
            border: "1px solid #bfdbfe",
            padding: "6px",
            boxShadow:
              "0 20px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.08)",
            marginTop: "6px",
          }
        : {}),
    }),
    menuList: (base: any) => ({
      ...base,
      maxHeight: isUiVariant ? 210 : 160,
      paddingTop: 0,
      paddingBottom: 0,
    }),
    option: (base: any, state: any) => ({
      ...base,
      fontSize: isUiVariant ? "12px" : "14px",
      padding: "8px 12px",
      borderRadius: isUiVariant ? "10px" : "0px",
      marginBottom: isUiVariant ? "2px" : "0px",
      minHeight: "36px",
      cursor: "pointer",
      backgroundColor: state.isSelected
        ? isUiVariant
          ? "#DED1FF"
          : "#d8c7fc"
        : state.isFocused
        ? isUiVariant
          ? "#EEEAFC"
          : "#f5f3ff"
        : "transparent",
      color: "#0F172A",
      fontWeight: state.isSelected ? "700" : isUiVariant ? "500" : "400",
      "&:active": {
        backgroundColor: "#ECE3FC",
      },
    }),
    dropdownIndicator: (base: any) => ({
      ...base,
      padding: "4px 8px",
    }),
    clearIndicator: (base: any) => ({
      ...base,
      padding: "4px 8px",
    }),
    placeholder: (base: any) => ({
      ...base,
      fontSize: isUiVariant ? "12px" : "14px",
      fontWeight: isUiVariant ? "500" : "600",
      color: isUiVariant ? "#94a3b8" : "#6b7280",
    }),
    singleValue: (base: any) => ({
      ...base,
      fontSize: isUiVariant ? "12px" : "14px",
      fontWeight: "600",
      color: "#0F172A",
    }),
  };

  const CustomDropdownIndicator = (props: any) => {
    return (
      <div {...props.innerProps} className="px-2">
        <ChevronDown
          className={`h-4 w-4 ${isUiVariant ? "text-[#2563EB]" : "text-[#000]"}`}
        />
      </div>
    );
  };

  return (
    <div className={` ${className ||'w-full'}`}>
      {title && (
        <label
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
        {leftIcon && (
          <div className="absolute left-3 top-1/2 transform -translate-y-1/2 z-10 pointer-events-none">
            {leftIcon}
          </div>
        )}
        <Select
          isDisabled={disabled}
          placeholder={placeholder}
          options={options}
          value={value}
          onChange={onChange}
          isLoading={loading}
          isSearchable={isSearchable}
          isMulti={isMulti}
          isClearable={isClearable !== undefined ? isClearable : true}
          styles={customStyles}
          onMenuOpen={() => menuOpen && menuOpen(true)}
          onMenuClose={() => menuOpen && menuOpen(false)}
          onInputChange={(inputValue) => {
            if (inputValue !== null && inputValue !== undefined) {
              const searchValue = String(inputValue);
              debouncedSearch(searchValue);
            }
          }}
          components={{
            DropdownIndicator: CustomDropdownIndicator,
          }}
          classNamePrefix="react-select"
          onMenuScrollToBottom={loadMore}
          menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
           menuPlacement={position??"bottom"}
        menuPosition="fixed"
        />
        {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
};

export default CustomSelect;