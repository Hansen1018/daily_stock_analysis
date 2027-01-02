



export interface SettingsAlertProps {
  title: string;
  message: string;
  variant?: 'error' | 'success' | 'warning';
  presentation?: 'inline' | 'toast';
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}



export const variantMap: Record<NonNullable<SettingsAlertProps['variant']>, 'danger' | 'success' | 'warning'> = {
  error: 'danger',
  success: 'success',
  warning: 'warning',
};



export const toastHighlightStyle = [
  'relative overflow-hidden bg-card/95 text-foreground shadow-soft-card-strong backdrop-blur-sm',
  'before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-1.5',
  'before:bg-gradient-to-r before:from-cyan/80 before:via-primary/70 before:to-purple/70',
].join(' ');



export const toastVariantStyles: Record<NonNullable<SettingsAlertProps['variant']>, string> = {
  error: toastHighlightStyle,
  success: toastHighlightStyle,
  warning: toastHighlightStyle,
};
