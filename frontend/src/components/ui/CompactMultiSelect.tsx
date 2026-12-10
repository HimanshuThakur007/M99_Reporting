import { useMemo } from "react";
import Select, {
  components,
  type MultiValue,
  type OptionProps,
  type ValueContainerProps,
} from "react-select";
import { Check } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import type { OptionType } from "../../context/FilterContext";

export interface CompactMultiSelectProps {
  options: OptionType[];
  value: OptionType[];
  onChange: (value: OptionType[]) => void;
  placeholder?: string;
  isLoading?: boolean;
  isDisabled?: boolean;
  className?: string;
}

const CheckboxOption = (props: OptionProps<OptionType, true>) => {
  const { isSelected, label } = props;
  return (
    <components.Option {...props}>
      <div className="flex items-center gap-2">
        <span
          className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition-colors ${
            isSelected
              ? "bg-primary border-primary text-white"
              : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
          }`}
        >
          {isSelected && <Check size={10} strokeWidth={3} />}
        </span>
        <span className="truncate">{label}</span>
      </div>
    </components.Option>
  );
};

const CompactValueContainer = ({
  children,
  ...props
}: ValueContainerProps<OptionType, true>) => {
  const selected = props.getValue() as MultiValue<OptionType>;
  const count = selected.length;
  const inputValue = props.selectProps.inputValue || "";
  // children[0] is the rendered values array (or Placeholder), children[1] is the Input
  const input = Array.isArray(children) ? children[1] : children;
  const placeholder = Array.isArray(children) && count === 0 && !inputValue ? children[0] : null;

  return (
    <components.ValueContainer {...props}>
      {count === 0 ? (
        placeholder
      ) : !inputValue ? (
        <div className="flex items-center gap-1 min-w-0 flex-1 overflow-hidden pointer-events-none">
          <span className="inline-flex items-center min-w-0 max-w-full px-1.5 h-5 rounded bg-primary/10 text-primary dark:bg-primary/25 dark:text-sky-200 border border-primary/20 text-[10px] font-bold leading-none">
            <span className="truncate">{selected[0].label}</span>
          </span>
          {count > 1 && (
            <span className="inline-flex items-center justify-center px-1.5 h-5 rounded bg-primary text-white text-[9.5px] font-black shrink-0 leading-none">
              +{count - 1}
            </span>
          )}
        </div>
      ) : null}
      {input}
    </components.ValueContainer>
  );
};

export interface CompactSingleSelectProps {
  options: OptionType[];
  value: OptionType | null;
  onChange: (value: OptionType | null) => void;
  placeholder?: string;
  isLoading?: boolean;
  isDisabled?: boolean;
  isClearable?: boolean;
  className?: string;
}

function useCompactSelectStyles() {
  const { isDark, activeAccent } = useTheme();

  return useMemo(
    () => ({
      control: (provided: any, state: any) => ({
        ...provided,
        minHeight: "30px",
        height: "30px",
        fontSize: "11px",
        borderRadius: "3px",
        borderColor: state.isFocused
          ? activeAccent.primary
          : isDark
            ? "#334155"
            : "#cbd5e1",
        backgroundColor: isDark ? "#0f172a" : "#ffffff",
        boxShadow: "none",
        "&:hover": {
          borderColor: isDark ? "#475569" : "#94a3b8",
        },
      }),
      valueContainer: (provided: any) => ({
        ...provided,
        padding: "0 6px",
        height: "28px",
        flexWrap: "nowrap" as const,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
      }),
      singleValue: (provided: any) => ({
        ...provided,
        color: isDark ? "#f8fafc" : "#0f172a",
        fontSize: "11px",
        fontWeight: 700,
        margin: 0,
      }),
      input: (provided: any, state: any) => ({
        ...provided,
        margin: "0px",
        padding: "0px",
        flex: state.selectProps?.inputValue ? "1 1 auto" : "0 0 2px",
        minWidth: "2px",
        color: isDark ? "#f8fafc" : "#0f172a",
      }),
      placeholder: (provided: any) => ({
        ...provided,
        color: isDark ? "#64748b" : "#94a3b8",
        fontSize: "11px",
        whiteSpace: "nowrap" as const,
        overflow: "hidden",
        textOverflow: "ellipsis",
      }),
      indicatorsContainer: (provided: any) => ({
        ...provided,
        height: "28px",
      }),
      clearIndicator: (provided: any) => ({
        ...provided,
        padding: "2px",
        cursor: "pointer",
      }),
      dropdownIndicator: (provided: any) => ({
        ...provided,
        padding: "2px 4px",
        cursor: "pointer",
      }),
      menu: (provided: any) => ({
        ...provided,
        zIndex: 70,
        minWidth: "220px",
        backgroundColor: isDark ? "#0f172a" : "#ffffff",
        border: `1px solid ${isDark ? "#334155" : "#e2e8f0"}`,
        fontSize: "11px",
      }),
      menuPortal: (base: any) => ({ ...base, zIndex: 9999 }),
      option: (provided: any, state: any) => ({
        ...provided,
        fontSize: "11px",
        padding: "6px 8px",
        backgroundColor: state.isSelected
          ? isDark
            ? "#1e293b"
            : "#e2e8f0"
          : state.isFocused
            ? isDark
              ? "#1e293b"
              : "#f1f5f9"
            : "transparent",
        color: isDark ? "#e2e8f0" : "#1e293b",
        fontWeight: state.isSelected ? 700 : 400,
        cursor: "pointer",
      }),
    }),
    [isDark, activeAccent]
  );
}

export function CompactSingleSelect({
  options,
  value,
  onChange,
  placeholder = "Select...",
  isLoading = false,
  isDisabled = false,
  isClearable = false,
  className = "",
}: CompactSingleSelectProps) {
  const styles = useCompactSelectStyles();

  return (
    <div className={className}>
      <Select<OptionType, false>
        options={options}
        value={value}
        onChange={(val) => onChange((val as OptionType | null) ?? null)}
        placeholder={placeholder}
        styles={styles}
        isClearable={isClearable}
        isLoading={isLoading}
        isDisabled={isDisabled}
        menuPortalTarget={typeof document !== "undefined" ? document.body : null}
      />
    </div>
  );
}

export default function CompactMultiSelect({
  options,
  value,
  onChange,
  placeholder = "Select...",
  isLoading = false,
  isDisabled = false,
  className = "",
}: CompactMultiSelectProps) {
  const styles = useCompactSelectStyles();

  return (
    <div className={className}>
      <Select<OptionType, true>
        isMulti
        options={options}
        value={value}
        onChange={(val) => onChange(val ? ([...val] as OptionType[]) : [])}
        placeholder={placeholder}
        styles={styles}
        components={{
          Option: CheckboxOption,
          ValueContainer: CompactValueContainer,
        }}
        closeMenuOnSelect={false}
        hideSelectedOptions={false}
        isClearable
        isLoading={isLoading}
        isDisabled={isDisabled}
        menuPortalTarget={typeof document !== "undefined" ? document.body : null}
      />
    </div>
  );
}
