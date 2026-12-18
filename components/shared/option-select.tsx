'use client';

import { Children, isValidElement, type ReactNode } from 'react';

import { AppSelect, type AppSelectOption } from '@/components/shared/app-select';

type OptionProps = { value?: string | number; children?: ReactNode };

/**
 * The app-themed dropdown (AppSelect) for a form written with <option> children, so a browser <select> can be
 * swapped for it without rewriting its options (boss, 2026-12-18: no browser dropdowns in the web app). An option
 * with value "" is the placeholder. `onChange` gets the chosen value.
 */
export function OptionSelect({
  id,
  value,
  onChange,
  invalid,
  disabled,
  className,
  children,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  /** The closed box: size, border, padding, text. */
  className?: string;
  children: ReactNode;
}) {
  let placeholder = 'Select';
  const options: AppSelectOption[] = [];
  for (const child of Children.toArray(children)) {
    if (!isValidElement<OptionProps>(child)) continue;
    const optionValue = String(child.props.value ?? '');
    const label = Children.toArray(child.props.children).join('');
    if (optionValue === '') placeholder = label || placeholder;
    else options.push({ value: optionValue, label });
  }
  return (
    <AppSelect
      id={id}
      value={value}
      options={options}
      onChange={onChange}
      placeholder={placeholder}
      invalid={invalid}
      disabled={disabled}
      chevronClassName="h-5 w-5 text-primary"
      className={className}
    />
  );
}
