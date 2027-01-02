import { useState } from 'react';
import type React from 'react';
import { Badge } from '../common';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { getSettingsHelpContent } from '../../locales/settingsHelp';
import { getFieldDescriptionZh, getFieldTitleZh } from '../../utils/systemConfigI18n';
import { cn } from '../../utils/cn';
import { SettingsHelpButton } from './SettingsHelpButton';
import { isMultiValueField, resolveDisplayValue, type SettingsFieldProps, renderFieldControl } from './settingsFieldParts';
export const SettingsField: React.FC<SettingsFieldProps> = ({
  item,
  value,
  disabled = false,
  onChange,
  issues = [],
}) => {
  const { language, t } = useUiLanguage();
  const schema = item.schema;
  const isMultiValue = isMultiValueField(item);
  const helpContent = getSettingsHelpContent(schema?.helpKey, schema?.description, language);
  const localizationKey = schema?.key ?? item.key;
  const fallbackTitle = schema?.title ?? item.key;
  const title = language === 'zh'
    ? getFieldTitleZh(localizationKey, getFieldTitleZh(item.key, fallbackTitle))
    : fallbackTitle;
  const description = language === 'en'
    ? helpContent?.summary ?? schema?.description ?? ''
    : getFieldDescriptionZh(localizationKey, getFieldDescriptionZh(item.key, schema?.description));
  const hasError = issues.some((issue) => issue.severity === 'error');
  const [isPasswordEditable, setIsPasswordEditable] = useState(false);
  const controlId = `setting-${item.key}`;
  const displayValue = resolveDisplayValue(item, value);

  return (
    <div
      className={cn(
        'grid gap-3 px-4 py-4 transition-colors duration-200 md:grid-cols-[minmax(0,250px)_minmax(0,1fr)] md:gap-6',
        hasError ? 'bg-danger/5' : 'hover:bg-[var(--settings-surface-hover)]',
      )}
    >
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm font-semibold text-foreground" htmlFor={controlId}>
            {title}
          </label>
          <SettingsHelpButton
            fieldKey={localizationKey}
            title={title}
            schema={schema}
            description={description}
          />
          {schema?.isSensitive ? (
            <Badge variant="history" size="sm">
              {t('common.sensitive')}
            </Badge>
          ) : null}
          {!schema?.isEditable ? (
            <Badge variant="default" size="sm">
              {t('common.readOnly')}
            </Badge>
          ) : null}
        </div>

        {description ? (
          <p className="text-xs leading-5 text-muted-text">
            {description}
          </p>
        ) : null}
      </div>

      <div className="min-w-0">
        {renderFieldControl(
          item,
          displayValue,
          disabled,
          (nextValue) => onChange(item.key, nextValue),
          isPasswordEditable,
          () => setIsPasswordEditable(true),
          controlId,
          language,
          t,
        )}

        {schema?.isSensitive ? (
          <p className="mt-2 text-[11px] leading-5 text-secondary-text">
            {t('settings.fieldSensitiveHint')}
            {isMultiValue ? t('settings.fieldSensitiveMultiHint') : ''}
          </p>
        ) : null}

        {issues.length ? (
          <div className="mt-2 space-y-1">
            {issues.map((issue, index) => (
              <p
                key={`${issue.code}-${issue.key}-${index}`}
                className={issue.severity === 'error' ? 'text-xs text-danger' : 'text-xs text-warning'}
              >
                {issue.message}
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
};
