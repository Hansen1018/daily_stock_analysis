import type React from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { UiLanguage, UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { ParsedApiError } from '../../api/error';
import type { DesktopUpdateNotice } from '../../desktop/updateState';
import type {
  ConfigValidationIssue,
  SetupStatusResponse,
  SystemConfigItem,
  SystemConfigUpdateItem,
} from '../../types/systemConfig';
import { ApiErrorAlert, Button, EmptyState } from '../../components/common';
import {
  AgentBackendStatusPanel,
  AuthSettingsCard,
  ChangePasswordCard,
  GenerationBackendStatusPanel,
  IntelligentImport,
  LLMChannelEditor,
  type LLMChannelEditorActions,
  NotificationTestPanel,
  SettingsAlert,
  SettingsField,
  SettingsPanelErrorBoundary,
  SettingsSectionCard,
} from '../../components/settings';
import { formatWebBuildTime, WEB_BUILD_INFO } from '../../utils/constants';
import { localizeSetupStatus } from '../../utils/systemConfigI18n';
import { FirstRunSetupCard, SchedulerSettingsCard } from './SettingsPageCards';

export interface SettingsPageSectionsProps {
  trimmedSearchQuery: string;
  t: (key: UiTextKey, params?: UiTextParams) => string;
  searchMatches: { category: string; categoryTitle: string; item: SystemConfigItem; }[];
  setSearchQuery: Dispatch<SetStateAction<string>>;
  setActiveCategory: Dispatch<SetStateAction<string>>;
  isSaving: boolean;
  isImportingEnv: boolean;
  setDraftValue: (key: string, value: string) => void;
  issueByKey: Record<string, ConfigValidationIssue[]>;
  shouldShowFirstRunSetup: boolean;
  setupStatus: SetupStatusResponse | null;
  uiLanguage: UiLanguage;
  isRefreshingSetupStatus: boolean;
  setupStatusError: ParsedApiError | null;
  firstSetupStockCode: string;
  isRunningSetupSmoke: boolean;
  setupSmokeError: ParsedApiError | null;
  setupSmokeSuccess: string;
  refreshSetupStatus: () => Promise<void>;
  handleEditSetupStockList: () => void;
  handleRunSetupSmoke: () => Promise<void>;
  shouldShowScreeningSettings: boolean;
  screeningEnabled: boolean;
  updateScreeningEnabled: (nextEnabled: boolean) => Promise<void>;
  isLoading: boolean;
  isUpdatingScreening: boolean;
  screeningActionError: ParsedApiError | null;
  screeningActionSuccess: string;
  activeCategory: string;
  schedulerOverrideFromUi: boolean | null;
  localDraftResetToken: number;
  itemsByCategory: Record<string, SystemConfigItem[]>;
  schedulerStatusRefreshToken: number;
  handleSchedulerRuntimeStateChange: ({ runtimeEnabled, overrideEnabled }: { runtimeEnabled: boolean | null; overrideEnabled: boolean | null; }) => void;
  shouldShowDesktopVersionCard: boolean;
  desktopAppVersion: string;
  canCheckDesktopUpdate: boolean;
  handleDesktopUpdateCheck: () => Promise<void>;
  isDesktopUpdateBusy: boolean;
  isCheckingDesktopUpdate: boolean;
  desktopUpdateNotice: DesktopUpdateNotice | null;
  installDesktopUpdate: () => Promise<void>;
  openDesktopReleasePage: () => Promise<void>;
  isEnvBackupAllowed: boolean;
  downloadEnvBackup: () => Promise<void>;
  envBackupActionDisabled: boolean;
  isExportingEnv: boolean;
  beginEnvBackupImport: () => void;
  hasPendingSave: boolean;
  envBackupImportRef: React.RefObject<HTMLInputElement | null>;
  handleEnvBackupImportFile: (event: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  envBackupActionError: ParsedApiError | null;
  load: () => Promise<boolean>;
  envBackupActionSuccess: string;
  activeItems: SystemConfigItem[];
  configVersion: string;
  maskToken: string;
  refreshAfterExternalSave: (committedKeys: string[]) => Promise<void>;
  llmChannelHasDirty: boolean;
  llmChannelIsSaving: boolean;
  llmChannelValidationIssues: ConfigValidationIssue[];
  generationBackendDraftItems: SystemConfigUpdateItem[];
  setLlmChannelHasDirty: Dispatch<SetStateAction<boolean>>;
  setLlmChannelDirtyCount: Dispatch<SetStateAction<number>>;
  setLlmChannelIsSaving: Dispatch<SetStateAction<boolean>>;
  handleRegisterLlmChannelActions: (actions: LLMChannelEditorActions | null) => void;
  llmModelProviders: string[];
  llmYamlActive: boolean | undefined;
  handleLlmChannelDraftItemsChange: (items: { key: string; value: string; }[]) => void;
  setLlmChannelDraftItems: Dispatch<SetStateAction<SystemConfigUpdateItem[]>>;
  passwordChangeable: boolean;
  settingsPanelDiagnosticHint: React.ReactNode;
  rawActiveItems: SystemConfigItem[];
  agentBackendDraftItems: SystemConfigUpdateItem[];
  selectedAgentBackend: string;
  shouldGuardActiveConfigPanel: boolean;
  hasActiveConfigItems: boolean;
  activeConfigPanelErrorTitle: string;
  activeConfigPanel: React.ReactNode;
}

export const SettingsPageSections: React.FC<SettingsPageSectionsProps> = ({
  trimmedSearchQuery,
  t,
  searchMatches,
  setSearchQuery,
  setActiveCategory,
  isSaving,
  isImportingEnv,
  setDraftValue,
  issueByKey,
  shouldShowFirstRunSetup,
  setupStatus,
  uiLanguage,
  isRefreshingSetupStatus,
  setupStatusError,
  firstSetupStockCode,
  isRunningSetupSmoke,
  setupSmokeError,
  setupSmokeSuccess,
  refreshSetupStatus,
  handleEditSetupStockList,
  handleRunSetupSmoke,
  shouldShowScreeningSettings,
  screeningEnabled,
  updateScreeningEnabled,
  isLoading,
  isUpdatingScreening,
  screeningActionError,
  screeningActionSuccess,
  activeCategory,
  schedulerOverrideFromUi,
  localDraftResetToken,
  itemsByCategory,
  schedulerStatusRefreshToken,
  handleSchedulerRuntimeStateChange,
  shouldShowDesktopVersionCard,
  desktopAppVersion,
  canCheckDesktopUpdate,
  handleDesktopUpdateCheck,
  isDesktopUpdateBusy,
  isCheckingDesktopUpdate,
  desktopUpdateNotice,
  installDesktopUpdate,
  openDesktopReleasePage,
  isEnvBackupAllowed,
  downloadEnvBackup,
  envBackupActionDisabled,
  isExportingEnv,
  beginEnvBackupImport,
  hasPendingSave,
  envBackupImportRef,
  handleEnvBackupImportFile,
  envBackupActionError,
  load,
  envBackupActionSuccess,
  activeItems,
  configVersion,
  maskToken,
  refreshAfterExternalSave,
  llmChannelHasDirty,
  llmChannelIsSaving,
  llmChannelValidationIssues,
  generationBackendDraftItems,
  setLlmChannelHasDirty,
  setLlmChannelDirtyCount,
  setLlmChannelIsSaving,
  handleRegisterLlmChannelActions,
  llmModelProviders,
  llmYamlActive,
  handleLlmChannelDraftItemsChange,
  setLlmChannelDraftItems,
  passwordChangeable,
  settingsPanelDiagnosticHint,
  rawActiveItems,
  agentBackendDraftItems,
  selectedAgentBackend,
  shouldGuardActiveConfigPanel,
  hasActiveConfigItems,
  activeConfigPanelErrorTitle,
  activeConfigPanel
}) => (
          <section className="space-y-4">
            {trimmedSearchQuery ? (
              <SettingsSectionCard
                title={t('settings.searchResultsTitle', { count: searchMatches.length })}
                actions={(
                  <Button type="button" variant="settings-secondary" size="sm" onClick={() => setSearchQuery('')}>
                    {t('settings.searchClear')}
                  </Button>
                )}
              >
                {searchMatches.length ? (
                  <div className="space-y-3">
                    {searchMatches.map(({ category, categoryTitle, item }) => (
                      <div
                        key={`${category}:${item.key}`}
                        className="overflow-hidden rounded-lg border border-[var(--settings-border)] bg-[var(--settings-surface)]"
                      >
                        <div className="flex items-center justify-between border-b border-[var(--settings-border-soft)] bg-background/40 px-3 py-1.5 text-[11px] text-muted-text">
                          <span>{categoryTitle}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCategory(category);
                              setSearchQuery('');
                            }}
                            className="font-medium text-[hsl(var(--primary))] hover:underline"
                          >
                            {t('settings.jumpToCategory')}
                          </button>
                        </div>
                        <SettingsField
                          item={item}
                          value={item.value}
                          disabled={isSaving || isImportingEnv}
                          onChange={setDraftValue}
                          issues={issueByKey[item.key] || []}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title={t('settings.searchNoResults')}
                    action={(
                      <Button type="button" variant="settings-secondary" size="sm" onClick={() => setSearchQuery('')}>
                        {t('settings.searchClear')}
                      </Button>
                    )}
                    className="settings-surface-panel settings-border-strong border-none bg-transparent shadow-none"
                  />
                )}
              </SettingsSectionCard>
            ) : null}
            {!trimmedSearchQuery && shouldShowFirstRunSetup ? (
              <FirstRunSetupCard
                status={localizeSetupStatus(setupStatus, uiLanguage)}
                isLoading={isRefreshingSetupStatus}
                error={setupStatusError}
                firstStockCode={firstSetupStockCode}
                isSaving={isSaving}
                isRunningSmoke={isRunningSetupSmoke}
                smokeError={setupSmokeError}
                smokeSuccess={setupSmokeSuccess}
                onRefresh={refreshSetupStatus}
                onSelectCategory={setActiveCategory}
                onEditStockList={handleEditSetupStockList}
                onRunSmoke={handleRunSetupSmoke}
                listSeparator={uiLanguage === 'en' ? ', ' : '、'}
                t={t}
              />
            ) : null}
            {!trimmedSearchQuery && shouldShowScreeningSettings ? (
              <SettingsSectionCard
                title={t('settings.screening')}
                description={t('settings.screeningDescription')}
              >
                <div className="flex flex-col gap-4 rounded-2xl border settings-border bg-background/35 px-4 py-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {screeningEnabled ? t('settings.screeningEnabled') : t('settings.screeningDisabled')}
                    </p>
                    <p className="mt-1 text-xs leading-6 text-muted-text">
                      {t('settings.screeningSummary')}
                    </p>
                    <p className="mt-2 text-xs leading-6 text-amber-700 dark:text-amber-300">
                      {t('settings.screeningRisk')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant={screeningEnabled ? 'settings-secondary' : 'settings-primary'}
                      onClick={() => void updateScreeningEnabled(!screeningEnabled)}
                      disabled={isSaving || isLoading || isImportingEnv || isUpdatingScreening}
                      isLoading={isUpdatingScreening}
                      loadingText={screeningEnabled ? t('settings.disablingScreening') : t('settings.enablingScreening')}
                    >
                      {screeningEnabled ? t('settings.disableScreening') : t('settings.enableScreening')}
                    </Button>
                  </div>
                </div>
                {screeningActionError ? (
                  <div className="mt-3">
                    <ApiErrorAlert error={screeningActionError} />
                  </div>
                ) : null}
                {!screeningActionError && screeningActionSuccess ? (
                  <div className="mt-3">
                    <SettingsAlert title={t('settings.actionSuccess')} message={screeningActionSuccess} variant="success" />
                  </div>
                ) : null}
              </SettingsSectionCard>
            ) : null}
            {!trimmedSearchQuery && activeCategory === 'system' ? <AuthSettingsCard /> : null}
            {activeCategory === 'system' || schedulerOverrideFromUi !== null ? (
              <div hidden={Boolean(trimmedSearchQuery) || activeCategory !== 'system'}>
              <SchedulerSettingsCard
                draftResetToken={localDraftResetToken}
                items={itemsByCategory.system || []}
                disabled={isSaving || isLoading || isImportingEnv}
                issueByKey={issueByKey}
                statusRefreshToken={schedulerStatusRefreshToken}
                onSchedulerStateChange={handleSchedulerRuntimeStateChange}
                onChange={setDraftValue}
                t={t}
                language={uiLanguage}
              />
              </div>
            ) : null}
            {!trimmedSearchQuery && activeCategory === 'system' ? (
              <div id="desktop-version-info">
              <SettingsSectionCard
                title={t('settings.versionInfo')}
                description={t('settings.versionInfoDescription')}
              >
                <div
                  className={`grid grid-cols-1 gap-3 ${shouldShowDesktopVersionCard ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}
                >
                  <div className="rounded-2xl border settings-border bg-background/40 px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-text">
                      {t('settings.versionWebui')}
                    </p>
                    <p className="mt-2 break-all font-mono text-sm text-foreground">
                      {WEB_BUILD_INFO.version}
                    </p>
                  </div>
                  <div className="rounded-2xl border settings-border bg-background/40 px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-text">
                      {t('settings.versionRevision')}
                    </p>
                    <p className="mt-2 break-all font-mono text-sm text-foreground">
                      {WEB_BUILD_INFO.revision}
                    </p>
                  </div>
                  <div className="rounded-2xl border settings-border bg-background/40 px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-text">
                      {t('settings.versionBuildTime')}
                    </p>
                    <p className="mt-2 break-all font-mono text-sm text-foreground">
                      {formatWebBuildTime(WEB_BUILD_INFO.buildTime, uiLanguage)}
                    </p>
                  </div>
                  {shouldShowDesktopVersionCard ? (
                    <div className="rounded-2xl border settings-border bg-background/40 px-4 py-3">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-text">
                        {t('settings.versionDesktop')}
                      </p>
                      <p className="mt-2 break-all font-mono text-sm text-foreground">
                        {desktopAppVersion}
                      </p>
                    </div>
                  ) : null}
                </div>
                <p className="text-xs leading-6 text-muted-text">
                  {t('settings.updateBuildDescription')}
                </p>
                {canCheckDesktopUpdate ? (
                  <div className="mt-4 space-y-3 rounded-2xl border settings-border bg-background/30 px-4 py-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div>
                        <p className="text-sm font-medium text-foreground">{t('settings.desktopUpdate')}</p>
                        <p className="text-xs leading-6 text-muted-text">
                          {t('settings.desktopUpdateDescription')}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="settings-secondary"
                        onClick={() => void handleDesktopUpdateCheck()}
                        disabled={isDesktopUpdateBusy}
                        isLoading={isCheckingDesktopUpdate}
                        loadingText={t('settings.checkingDesktopUpdate')}
                      >
                        {t('settings.checkDesktopUpdate')}
                      </Button>
                    </div>
                    {desktopUpdateNotice ? (
                      <SettingsAlert
                        title={desktopUpdateNotice.title}
                        message={desktopUpdateNotice.message}
                        variant={desktopUpdateNotice.variant}
                        actionLabel={desktopUpdateNotice.actionLabel}
                        onAction={desktopUpdateNotice.actionLabel ? () => {
                          if (desktopUpdateNotice.actionKind === 'install') {
                            void installDesktopUpdate();
                            return;
                          }
                          void openDesktopReleasePage();
                        } : undefined}
                      />
                    ) : (
                      <p className="text-xs leading-6 text-muted-text">
                        {t('settings.desktopCurrentNoStatus')}
                      </p>
                    )}
                  </div>
                ) : null}
                {WEB_BUILD_INFO.isFallbackVersion ? (
                  <p className="text-xs leading-6 text-amber-700 dark:text-amber-300">
                    {t('settings.fallbackVersionWarning')}
                  </p>
                ) : null}
              </SettingsSectionCard>
              </div>
            ) : null}
            {!trimmedSearchQuery && activeCategory === 'system' ? (
              <SettingsSectionCard
                title={t('settings.configBackup')}
                description={t('settings.configBackupDescription')}
              >
                <div className="space-y-4">
                  {!isEnvBackupAllowed ? (
                    <p className="text-xs leading-6 text-amber-700 dark:text-amber-300">
                      {t('settings.disabledAuthBackupWarning')}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      variant="settings-secondary"
                      onClick={() => void downloadEnvBackup()}
                      disabled={envBackupActionDisabled}
                      isLoading={isExportingEnv}
                      loadingText={t('settings.exportingEnv')}
                    >
                      {t('settings.exportEnv')}
                    </Button>
                    <Button
                      type="button"
                      variant="settings-primary"
                      onClick={beginEnvBackupImport}
                      disabled={envBackupActionDisabled || hasPendingSave}
                      isLoading={isImportingEnv}
                      loadingText={t('settings.importingEnv')}
                    >
                      {t('settings.importEnv')}
                    </Button>
                    <input
                      ref={envBackupImportRef}
                      type="file"
                      accept=".env,.txt"
                      className="hidden"
                      onChange={(event) => {
                        void handleEnvBackupImportFile(event);
                      }}
                    />
                  </div>
                  <p className="text-xs leading-6 text-muted-text">
                    {t('settings.envExportNote')}
                  </p>
                  <p className="text-xs leading-6 text-muted-text">
                    {t('settings.envDockerNote')}
                  </p>
                  {envBackupActionError ? (
                    <ApiErrorAlert
                      error={envBackupActionError}
                      actionLabel={envBackupActionError.status === 409 ? t('settings.reload') : undefined}
                      onAction={envBackupActionError.status === 409 ? () => void load() : undefined}
                    />
                  ) : null}
                  {!envBackupActionError && envBackupActionSuccess ? (
                    <SettingsAlert title={t('settings.actionSuccess')} message={envBackupActionSuccess} variant="success" />
                  ) : null}
                </div>
              </SettingsSectionCard>
            ) : null}
            {!trimmedSearchQuery && activeCategory === 'base' ? (
              <SettingsSectionCard
                title={t('settings.intelligentImport')}
                description={t('settings.intelligentImportDescription')}
              >
                <IntelligentImport
                  stockListValue={
                    (activeItems.find((i) => i.key === 'STOCK_LIST')?.value as string) ?? ''
                  }
                  configVersion={configVersion}
                  maskToken={maskToken}
                  onMerged={async (_value, options) => {
                    await refreshAfterExternalSave(options?.committed === false ? [] : ['STOCK_LIST']);
                    void refreshSetupStatus();
                  }}
                  disabled={isSaving || isLoading || isImportingEnv}
                />
              </SettingsSectionCard>
            ) : null}
            {activeCategory === 'ai_model' || llmChannelHasDirty || llmChannelIsSaving || llmChannelValidationIssues.length > 0 ? (
              <div hidden={Boolean(trimmedSearchQuery) || activeCategory !== 'ai_model'}>
              <SettingsSectionCard
                title={t('settings.llmAccess')}
                description={t('settings.llmAccessDescription')}
              >
                <GenerationBackendStatusPanel
                  items={generationBackendDraftItems}
                  maskToken={maskToken}
                  disabled={isSaving || isLoading || isImportingEnv}
                />
                <LLMChannelEditor
                  draftResetToken={localDraftResetToken}
                  onDirtyChange={setLlmChannelHasDirty}
                  onDirtyCountChange={setLlmChannelDirtyCount}
                  onSavingChange={setLlmChannelIsSaving}
                  onRegisterActions={handleRegisterLlmChannelActions}
                  externalValidationIssues={llmChannelValidationIssues}
                  items={itemsByCategory.ai_model || []}
                  configVersion={configVersion}
                  maskToken={maskToken}
                  modelProviderPrefixes={llmModelProviders}
                  llmYamlActive={llmYamlActive}
                  onDraftItemsChange={handleLlmChannelDraftItemsChange}
                  onSaved={async (updatedItems) => {
                    setLlmChannelDraftItems([]);
                    await refreshAfterExternalSave(updatedItems.map((item) => item.key));
                    void refreshSetupStatus();
                  }}
                  disabled={isSaving || isLoading || isImportingEnv}
                />
              </SettingsSectionCard>
              </div>
            ) : null}
            {!trimmedSearchQuery && activeCategory === 'system' && passwordChangeable ? (
              <ChangePasswordCard />
            ) : null}
            {!trimmedSearchQuery && activeCategory === 'notification' ? (
              <SettingsPanelErrorBoundary
                title={t('settings.notificationTest')}
                resetKey={`notification-test:${configVersion}`}
                diagnosticHint={settingsPanelDiagnosticHint}
              >
                <NotificationTestPanel
                  items={rawActiveItems.map((item) => ({ key: item.key, value: String(item.value ?? '') }))}
                  maskToken={maskToken}
                  disabled={isSaving || isLoading || isImportingEnv}
                />
              </SettingsPanelErrorBoundary>
            ) : null}
            {!trimmedSearchQuery && activeCategory === 'agent' ? (
              <SettingsPanelErrorBoundary
                title={t('settings.agentBackendStatus')}
                resetKey={`agent-backend:${configVersion}`}
                diagnosticHint={settingsPanelDiagnosticHint}
              >
                <SettingsSectionCard
                  title={t('settings.agentBackendSectionTitle')}
                  description={t('settings.agentBackendSectionDescription')}
                >
                  <AgentBackendStatusPanel
                    items={agentBackendDraftItems}
                    maskToken={maskToken}
                    selectedBackend={selectedAgentBackend}
                    disabled={isSaving || isLoading || isImportingEnv}
                    onEnableAgentMode={() => setDraftValue('AGENT_MODE', 'true')}
                  />
                </SettingsSectionCard>
              </SettingsPanelErrorBoundary>
            ) : null}
            {!trimmedSearchQuery ? (
              shouldGuardActiveConfigPanel && hasActiveConfigItems ? (
                <SettingsPanelErrorBoundary
                  title={activeConfigPanelErrorTitle}
                  resetKey={`${activeCategory}:${configVersion}`}
                  diagnosticHint={settingsPanelDiagnosticHint}
                >
                  {activeConfigPanel}
                </SettingsPanelErrorBoundary>
              ) : activeConfigPanel
            ) : null}
          </section>
);
