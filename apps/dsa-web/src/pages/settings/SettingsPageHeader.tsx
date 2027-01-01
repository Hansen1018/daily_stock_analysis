import type React from 'react';
import { CheckCircle2, RefreshCw, Search, X } from 'lucide-react';
import type { ParsedApiError } from '../../api/error';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { ConfigValidationIssue } from '../../types/systemConfig';
import { ApiErrorAlert, Button, InlineAlert } from '../../components/common';
import { Input } from '../../components/ui/input';

export interface SettingsPageHeaderProps {
  t: (key: UiTextKey, params?: UiTextParams) => string;
  resetAllDrafts: () => void;
  isLoading: boolean;
  hasPendingSave: boolean;
  handleSaveConfig: () => Promise<void>;
  hasUnsavedEdits: boolean;
  isSaving: boolean;
  effectiveDirtyCount: number;
  searchQuery: string;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  settingsMode: 'all' | 'essential';
  setSettingsMode: React.Dispatch<React.SetStateAction<'all' | 'essential'>>;
  saveError: ParsedApiError | null;
  retryAction: 'load' | 'save' | null;
  llmChannelValidationIssues: ConfigValidationIssue[];
  activeCategory: string;
  trimmedSearchQuery: string;
}

export const SettingsPageHeader: React.FC<SettingsPageHeaderProps> = ({
  t,
  resetAllDrafts,
  isLoading,
  hasPendingSave,
  handleSaveConfig,
  hasUnsavedEdits,
  isSaving,
  effectiveDirtyCount,
  searchQuery,
  setSearchQuery,
  settingsMode,
  setSettingsMode,
  saveError,
  retryAction,
  llmChannelValidationIssues,
  activeCategory,
  trimmedSearchQuery,
}) => (
      <div className="mb-4 rounded-lg border settings-border bg-card/90 px-4 py-4 shadow-soft-card backdrop-blur-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">{t('settings.pageTitle')}</h1>
            <p className="max-w-3xl text-xs leading-5 text-muted-text sm:text-sm sm:leading-6">
              {t('settings.pageDescription')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="settings-secondary"
              size="sm"
              className="px-2.5"
              onClick={resetAllDrafts}
              disabled={isLoading || hasPendingSave}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {t('settings.reset')}
            </Button>
            <Button
              type="button"
              variant="settings-primary"
              size="sm"
              className="px-2.5"
              onClick={() => void handleSaveConfig()}
              disabled={!hasUnsavedEdits || hasPendingSave || isLoading}
              isLoading={isSaving}
              loadingText={t('settings.saving')}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {isSaving
                ? t('settings.saving')
                : effectiveDirtyCount
                  ? t('settings.saveConfigWithCount', { count: effectiveDirtyCount })
                  : t('settings.saveConfig')}
            </Button>
          </div>
        </div>

        {!isLoading ? (
          <div className="mt-3 flex flex-col gap-2 border-t border-[var(--settings-border-soft)] pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-text" aria-hidden="true" />
              <Input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={t('settings.searchPlaceholder')}
                aria-label={t('settings.searchPlaceholder')}
                className="h-auto w-full rounded-md border border-[var(--settings-border)] bg-[var(--settings-surface)] py-1.5 pl-8 pr-8 text-xs text-foreground placeholder:text-muted-text focus-visible:border-[hsl(var(--primary))] focus-visible:ring-0 md:text-xs [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t('settings.searchClear')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-text hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <div className="inline-flex items-center rounded-md border border-[var(--settings-border)] bg-[var(--settings-surface)] p-0.5">
              <button
                type="button"
                aria-pressed={settingsMode === 'all'}
                onClick={() => setSettingsMode('all')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  settingsMode === 'all'
                    ? 'bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]'
                    : 'text-secondary-text hover:text-foreground'
                }`}
              >
                {t('settings.modeAll')}
              </button>
              <button
                type="button"
                aria-pressed={settingsMode === 'essential'}
                onClick={() => setSettingsMode('essential')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  settingsMode === 'essential'
                    ? 'bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]'
                    : 'text-secondary-text hover:text-foreground'
                }`}
              >
                {t('settings.modeEssential')}
              </button>
            </div>
          </div>
        ) : null}

        {saveError ? (
          <ApiErrorAlert
            className="mt-3"
            error={saveError}
            actionLabel={retryAction === 'save' ? t('settings.saveRetry') : undefined}
            onAction={retryAction === 'save' ? () => void handleSaveConfig() : undefined}
          />
        ) : null}
        {saveError && llmChannelValidationIssues.length > 0 && (activeCategory !== 'ai_model' || Boolean(trimmedSearchQuery)) ? (
          <InlineAlert
            className="mt-2 rounded-lg px-3 py-2 text-xs shadow-none"
            variant="danger"
            message={(
              <div className="space-y-1">
                {llmChannelValidationIssues.map((issue, index) => (
                  <p key={`${issue.key}-${issue.code}-${index}`}>
                    {issue.key ? `${issue.key}: ${issue.message}` : issue.message}
                  </p>
                ))}
              </div>
            )}
          />
        ) : null}
      </div>
);
