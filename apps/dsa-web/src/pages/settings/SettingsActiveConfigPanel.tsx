import type React from 'react';
import { ChevronDown } from 'lucide-react';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { ConfigValidationIssue, SystemConfigItem } from '../../types/systemConfig';
import { Button, EmptyState } from '../../components/common';
import { SettingsField, SettingsSectionCard } from '../../components/settings';

export interface SettingsActiveConfigPanelProps {
  hasActiveConfigItems: boolean;
  activeCategoryTitle: string;
  activeCategoryDescription: string;
  t: (key: UiTextKey, params?: UiTextParams) => string;
  settingsMode: 'all' | 'essential';
  hiddenEssentialCount: number;
  setSettingsMode: React.Dispatch<React.SetStateAction<'all' | 'essential'>>;
  effectiveVisibleItems: SystemConfigItem[];
  issueByKey: Record<string, ConfigValidationIssue[]>;
  isSaving: boolean;
  isImportingEnv: boolean;
  setDraftValue: (key: string, value: string) => void;
  effectivePromptCacheAdvancedItems: SystemConfigItem[];
  activeItems: SystemConfigItem[];
}

export const SettingsActiveConfigPanel: React.FC<SettingsActiveConfigPanelProps> = ({
  hasActiveConfigItems,
  activeCategoryTitle,
  activeCategoryDescription,
  t,
  settingsMode,
  hiddenEssentialCount,
  setSettingsMode,
  effectiveVisibleItems,
  issueByKey,
  isSaving,
  isImportingEnv,
  setDraftValue,
  effectivePromptCacheAdvancedItems,
  activeItems,
}) => (
hasActiveConfigItems ? (
    <SettingsSectionCard
      title={activeCategoryTitle}
      description={activeCategoryDescription || t('settings.activePanelDescription')}
    >
      {settingsMode === 'essential' && hiddenEssentialCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs text-muted-text">
          <span>{t('settings.essentialBanner', { hidden: hiddenEssentialCount })}</span>
          <button
            type="button"
            onClick={() => setSettingsMode('all')}
            className="font-medium text-[hsl(var(--primary))] hover:underline"
          >
            {t('settings.showAllSettings')}
          </button>
        </div>
      ) : null}
      {effectiveVisibleItems.length ? (
        <div className="divide-y divide-[var(--settings-border-soft)] overflow-hidden rounded-lg border border-[var(--settings-border)] bg-[var(--settings-surface)]">
          {effectiveVisibleItems.map((item) => {
            const fieldIssues = issueByKey[item.key] || [];
            return (
              <SettingsField
                key={item.key}
                item={item}
                value={item.value}
                disabled={isSaving || isImportingEnv}
                onChange={setDraftValue}
                issues={fieldIssues}
              />
            );
          })}
        </div>
      ) : null}
      {effectivePromptCacheAdvancedItems.length ? (
        <details className="group/prompt-cache overflow-hidden rounded-lg border border-[var(--settings-border)] bg-[var(--settings-surface)] transition-colors duration-200 hover:bg-[var(--settings-surface-hover)]">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-4 [&::-webkit-details-marker]:hidden">
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-foreground">
                {t('settings.promptCacheAdvancedTitle')}
              </p>
              <p className="text-xs leading-5 text-muted-text">
                {t('settings.promptCacheAdvancedDescription')}
              </p>
            </div>
            <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-text transition-transform group-open/prompt-cache:rotate-180" aria-hidden="true" />
          </summary>
          <div className="divide-y divide-[var(--settings-border-soft)] border-t border-[var(--settings-border-soft)]">
            {effectivePromptCacheAdvancedItems.map((item) => (
              <SettingsField
                key={item.key}
                item={item}
                value={item.value}
                disabled={isSaving || isImportingEnv}
                onChange={setDraftValue}
                issues={issueByKey[item.key] || []}
              />
            ))}
          </div>
        </details>
      ) : null}
    </SettingsSectionCard>
  ) : (
    <EmptyState
      title={t('settings.currentCategoryEmptyTitle')}
      description={settingsMode === 'essential' ? t('settings.essentialBanner', { hidden: activeItems.length }) : t('settings.currentCategoryEmptyDescription')}
      action={settingsMode === 'essential' ? (
        <Button type="button" variant="settings-secondary" size="sm" onClick={() => setSettingsMode('all')}>
          {t('settings.showAllSettings')}
        </Button>
      ) : undefined}
      className="settings-surface-panel settings-border-strong border-none bg-transparent shadow-none"
    />
  )
);
