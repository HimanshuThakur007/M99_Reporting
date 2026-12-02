import { useId } from "react";
import Select, {
  type Props as SelectProps,
  type GroupBase,
} from "react-select";
import { useTheme } from "../../context/ThemeContext";

export interface OptionType {
  label: string;
  value: string | number;
}

export interface InputSelectProps<
  Option = OptionType,
  IsMulti extends boolean = false,
  Group extends GroupBase<Option> = GroupBase<Option>,
> extends SelectProps<Option, IsMulti, Group> {
  label?: string;
  error?: string;
}

function InputSelect<
  Option = OptionType,
  IsMulti extends boolean = false,
  Group extends GroupBase<Option> = GroupBase<Option>,
>({
  label,
  error,
  id,
  className = "",
  ...props
}: InputSelectProps<Option, IsMulti, Group>) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const { isDark } = useTheme();

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label htmlFor={inputId} className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">
          {label}
        </label>
      )}
      <Select
        inputId={inputId}
        unstyled
        classNames={{
          control: ({ isDisabled }) =>
            `flex w-full rounded-lg border px-2.5 py-1 text-sm transition-all min-h-[38px] ${
              error
                ? "border-rose-500 focus-within:border-rose-500 focus-within:ring-2 focus-within:ring-rose-500/20"
                : "border-slate-200 dark:border-slate-750 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
            } ${
              isDisabled
                ? "cursor-not-allowed bg-slate-50 dark:bg-slate-900 opacity-50"
                : "bg-white dark:bg-slate-850"
            }`,
          placeholder: () => "text-slate-400 dark:text-slate-500 mx-0.5 text-xs",
          input: () => "text-slate-800 dark:text-slate-100 mx-0.5 m-0 p-0 text-xs",
          singleValue: () => "text-slate-800 dark:text-slate-100 mx-0.5 text-xs font-medium",
          multiValue: () =>
            "bg-accent/15 dark:bg-accent/25 border border-accent/30 rounded-md m-0.5 px-1.5 py-0.5 flex items-center text-xs",
          multiValueLabel: () => "text-xs font-semibold text-accent dark:text-slate-100",
          multiValueRemove: () =>
            "hover:bg-rose-100 dark:hover:bg-rose-950/40 hover:text-rose-600 text-slate-400 rounded ml-1 px-0.5 cursor-pointer transition-colors",
          menu: () =>
            "mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-750 rounded-xl shadow-xl z-50 overflow-hidden",
          menuList: () => "py-1 max-h-60 overflow-y-auto",
          option: ({ isFocused, isSelected }) =>
            `px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
              isSelected
                ? "bg-primary text-white font-bold"
                : isFocused
                  ? isDark ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-900"
                  : isDark ? "bg-slate-900 text-slate-200" : "bg-white text-slate-700"
            }`,
          noOptionsMessage: () => "text-slate-400 dark:text-slate-500 p-3 text-xs",
          indicatorSeparator: () => "bg-slate-200 dark:bg-slate-750 my-1 mx-2 w-[1px]",
          dropdownIndicator: () =>
            "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 p-1 cursor-pointer transition-colors",
          clearIndicator: () =>
            "text-slate-400 dark:text-slate-500 hover:text-rose-500 p-1 cursor-pointer transition-colors",
        }}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
    </div>
  );
}

export default InputSelect;
