import type React from 'react';
import { useId } from 'react';
import { cn } from '../../utils/cn';
import { Checkbox as ShadcnCheckbox } from '../ui/checkbox';

interface CheckboxProps
  extends Omit<React.ComponentProps<typeof ShadcnCheckbox>, 'onChange' | 'onCheckedChange'> {
  label?: string;
  containerClassName?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  onCheckedChange?: (checked: boolean | 'indeterminate') => void;
}

/**
 * Styled checkbox backed by the shadcn Checkbox primitive.
 * Keeps the legacy native-input onChange signature for existing callers.
 */
export const Checkbox: React.FC<CheckboxProps> = ({
  label,
  id,
  className = '',
  containerClassName = '',
  onChange,
  onCheckedChange,
  ...props
}) => {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;

  const handleCheckedChange = (checked: boolean | 'indeterminate') => {
    onCheckedChange?.(checked);
    if (onChange) {
      onChange({ target: { checked: checked === true } } as React.ChangeEvent<HTMLInputElement>);
    }
  };

  return (
    <div className={cn('flex items-center gap-3', containerClassName)}>
      <ShadcnCheckbox
        id={checkboxId}
        className={cn('cursor-pointer', className)}
        onCheckedChange={handleCheckedChange}
        {...props}
      />
      {label && (
        <label
          htmlFor={checkboxId}
          className="cursor-pointer select-none text-sm font-medium text-foreground"
        >
          {label}
        </label>
      )}
    </div>
  );
};
