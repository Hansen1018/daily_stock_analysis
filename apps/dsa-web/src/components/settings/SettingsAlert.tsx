import type React from 'react';
import { Button, InlineAlert } from '../common';
import { cn } from '../../utils/cn';
import { type SettingsAlertProps, variantMap, toastVariantStyles } from './settingsAlertParts';
export const SettingsAlert: React.FC<SettingsAlertProps> = ({
  title,
  message,
  variant = 'error',
  presentation = 'inline',
  actionLabel,
  onAction,
  className = '',
}) => {
  const presentationClassName = presentation === 'toast' ? toastVariantStyles[variant] : '';

  return (
    <InlineAlert
      title={title}
      message={message}
      variant={variantMap[variant]}
      className={cn(presentationClassName, className)}
      action={actionLabel && onAction ? (
        <Button
          type="button"
          variant="settings-secondary"
          size="xsm"
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      ) : undefined}
    />
  );
};
