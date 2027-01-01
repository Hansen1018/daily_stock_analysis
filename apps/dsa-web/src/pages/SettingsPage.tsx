import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, RefreshCw, Search, X } from 'lucide-react';
import { useBlocker, useLocation } from 'react-router-dom';
import type { Location } from 'react-router-dom';
import { useAuth, useDesktopUpdate, useSystemConfig } from '../hooks';
import { useUiLanguage } from '../contexts/UiLanguageContext';
import { FirstRunSetupCard, SchedulerSettingsCard } from './settings/SettingsPageCards';
import { getConfigItem } from './settings/settingsPageHelpers';
import { UI_TEXT } from '../i18n/uiText';
import {
  createLocalizedParsedApiError,
  createParsedApiError,
  getParsedApiError,
  type ParsedApiError,
} from '../api/error';
import { analysisApi } from '../api/analysis';
import { screeningApi, notifyScreeningConfigChanged, notifySystemConfigChanged } from '../api/screening';
import { systemConfigApi } from '../api/systemConfig';
import { ApiErrorAlert, Button, ConfirmDialog, EmptyState, InlineAlert } from '../components/common';
import { Input } from '../components/ui/input';
import {
  AgentBackendStatusPanel,
  AuthSettingsCard,
  ChangePasswordCard,
  GenerationBackendStatusPanel,
  IntelligentImport,
  LLMChannelEditor,
  type LLMChannelEditorActions,
  NotificationTestPanel,
  SettingsCategoryNav,
  SettingsAlert,
  SettingsField,
  SettingsLoading,
  SettingsPanelErrorBoundary,
  SettingsSectionCard,
} from '../components/settings';
import { formatWebBuildTime, WEB_BUILD_INFO } from '../utils/constants';
import { parseStockListValue } from '../utils/stockList';
import { getCategoryDescription, getCategoryTitle, getFieldDescriptionZh, getFieldTitleZh, localizeSetupStatus } from '../utils/systemConfigI18n';
import { getSettingsHelpContent } from '../locales/settingsHelp';
import type {
  ConfigValidationIssue,
  SetupStatusResponse,
  SystemConfigCategory,
  SystemConfigItem,
  SystemConfigUpdateItem,
} from '../types/systemConfig';

const LLM_CHANNEL_EDITOR_RUNTIME_KEYS = new Set([
  'LITELLM_MODEL',
  'LITELLM_FALLBACK_MODELS',
  'AGENT_LITELLM_MODEL',
  'VISION_MODEL',
  'LLM_TEMPERATURE',
]);
const GENERATION_BACKEND_STATUS_KEYS = new Set([
  'GENERATION_BACKEND',
  'GENERATION_FALLBACK_BACKEND',
  'GENERATION_BACKEND_TIMEOUT_SECONDS',
  'GENERATION_BACKEND_MAX_OUTPUT_BYTES',
  'GENERATION_BACKEND_MAX_CONCURRENCY',
  'LOCAL_CLI_BACKEND_MAX_CONCURRENCY',
  'OPENCODE_CLI_MODEL',
  'LITELLM_CONFIG',
  'LITELLM_MODEL',
  'LITELLM_FALLBACK_MODELS',
  'GEMINI_API_KEY',
  'GEMINI_API_KEYS',
  'GEMINI_MODEL',
  'GEMINI_MODEL_FALLBACK',
  'GEMINI_TEMPERATURE',
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_API_KEYS',
  'ANTHROPIC_MODEL',
  'ANTHROPIC_TEMPERATURE',
  'ANTHROPIC_MAX_TOKENS',
  'OPENAI_API_KEY',
  'OPENAI_API_KEYS',
  'OPENAI_BASE_URL',
  'OPENAI_MODEL',
  'OPENAI_VISION_MODEL',
  'OPENAI_TEMPERATURE',
  'OLLAMA_API_BASE',
  'OLLAMA_MODEL',
  'DEEPSEEK_API_KEY',
  'DEEPSEEK_API_KEYS',
  'AIHUBMIX_KEY',
  'MODELFLARE_KEY',
  'ANSPIRE_LLM_ENABLED',
  'ANSPIRE_LLM_BASE_URL',
  'ANSPIRE_LLM_MODEL',
  'ANSPIRE_API_KEYS',
]);
const LLM_CHANNEL_STATUS_KEY_PATTERN = /^LLM_[A-Z0-9_]+_(PROTOCOL|API_SURFACE|BASE_URL|API_KEY|API_KEYS|MODELS|EXTRA_HEADERS|ENABLED)$/;
const AGENT_BACKEND_STATUS_KEYS = new Set([
  'AGENT_BACKEND',
  'AGENT_GENERATION_BACKEND',
  'AGENT_LITELLM_MODEL',
  'AGENT_MODE',
  'AGENT_ARCH',
  'AGENT_ORCHESTRATOR_TIMEOUT_S',
]);

function isLlmChannelEditorDraftKey(key: string): boolean {
  const normalized = key.trim().toUpperCase();
  return normalized.startsWith('LLM_') || LLM_CHANNEL_EDITOR_RUNTIME_KEYS.has(normalized);
}

function isGenerationBackendStatusDraftKey(key: string): boolean {
  const normalized = key.trim().toUpperCase();
  return (
    GENERATION_BACKEND_STATUS_KEYS.has(normalized)
    || normalized === 'LLM_CHANNELS'
    || LLM_CHANNEL_STATUS_KEY_PATTERN.test(normalized)
  );
}

function mergeGenerationBackendDraftItems(
  outerItems: SystemConfigUpdateItem[],
  llmChannelItems: SystemConfigUpdateItem[],
): SystemConfigUpdateItem[] {
  const merged = new Map<string, SystemConfigUpdateItem>();
  for (const item of outerItems) {
    const normalizedKey = item.key.trim().toUpperCase();
    if (isGenerationBackendStatusDraftKey(normalizedKey)) {
      merged.set(normalizedKey, item);
    }
  }
  for (const item of llmChannelItems) {
    const normalizedKey = item.key.trim().toUpperCase();
    if (isLlmChannelEditorDraftKey(normalizedKey) && isGenerationBackendStatusDraftKey(normalizedKey)) {
      merged.set(normalizedKey, item);
    }
  }
  return Array.from(merged.values());
}

const PROMPT_CACHE_ADVANCED_SETTING_KEYS = new Set([
  'LLM_PROMPT_CACHE_TELEMETRY_ENABLED',
  'LLM_PROMPT_CACHE_HINTS_ENABLED',
  'LLM_PROMPT_CACHE_DIAGNOSTICS_LEVEL',
]);

function isPromptCacheAdvancedSetting(item: { key: string }) {
  return PROMPT_CACHE_ADVANCED_SETTING_KEYS.has(item.key);
}

function formatEnvBackupFilename(isDesktopRuntime: boolean) {
  const now = new Date();
  const pad = (value: number) => value.toString().padStart(2, '0');
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `${isDesktopRuntime ? 'dsa-desktop-env' : 'dsa-env'}_${date}_${time}.env`;
}

const SCHEDULER_SETTING_KEYS = new Set([
  'SCHEDULE_ENABLED',
  'SCHEDULE_TIME',
  'SCHEDULE_TIMES',
  'SCHEDULE_RUN_IMMEDIATELY',
]);
const SYSTEM_HIDDEN_KEYS = new Set([
  'ADMIN_AUTH_ENABLED',
  ...SCHEDULER_SETTING_KEYS,
]);
const BASE_HIDDEN_KEYS = new Set([
  'SCREENING_ENABLED',
]);
const AGENT_HIDDEN_KEYS = new Set(['AGENT_GENERATION_BACKEND']);
const LLM_CHANNEL_KEY_RE = /^LLM_[A-Z0-9_]+_(PROTOCOL|API_SURFACE|BASE_URL|API_KEY|API_KEYS|MODELS|EXTRA_HEADERS|ENABLED)$/;
const AI_MODEL_HIDDEN_KEYS = new Set([
  'LLM_CHANNELS',
  'LLM_TEMPERATURE',
  'LITELLM_MODEL',
  'AGENT_LITELLM_MODEL',
  'LITELLM_FALLBACK_MODELS',
  'AIHUBMIX_KEY',
  'DEEPSEEK_API_KEY',
  'DEEPSEEK_API_KEYS',
  'GEMINI_API_KEY',
  'GEMINI_API_KEYS',
  'GEMINI_MODEL',
  'GEMINI_MODEL_FALLBACK',
  'GEMINI_TEMPERATURE',
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_API_KEYS',
  'ANTHROPIC_MODEL',
  'ANTHROPIC_TEMPERATURE',
  'ANTHROPIC_MAX_TOKENS',
  'OPENAI_API_KEY',
  'OPENAI_API_KEYS',
  'OPENAI_BASE_URL',
  'OPENAI_MODEL',
  'OPENAI_VISION_MODEL',
  'OPENAI_TEMPERATURE',
  'VISION_MODEL',
]);

// UI rendering rule only: keep channel-managed and legacy provider keys out
// of both generic category views and cross-category search so edits stay
// coordinated through LLMChannelEditor.
function isItemHiddenInSettings(
  category: string,
  item: SystemConfigItem,
  aiModelHasConfiguredChannels: boolean,
  aiModelHasConfiguredYaml: boolean,
): boolean {
  if (category === 'base') {
    return BASE_HIDDEN_KEYS.has(item.key);
  }
  if (category === 'system') {
    return SYSTEM_HIDDEN_KEYS.has(item.key);
  }
  if (category === 'agent') {
    return AGENT_HIDDEN_KEYS.has(item.key);
  }
  if (category === 'ai_model') {
    if (item.key === 'LLM_CHANNELS') {
      return true;
    }
    // A non-empty YAML path is not proof that LiteLLM loaded it. When the
    // path is invalid, runtime falls back to channel configuration, so keep
    // the channel list out of the generic editor/search path.
    if (aiModelHasConfiguredChannels && LLM_CHANNEL_KEY_RE.test(item.key)) {
      return true;
    }
    // A configured YAML path may be missing or invalid at runtime. In that
    // case Config falls back to LLM_CHANNELS, so exposing legacy runtime
    // fields would allow a stale Vision/primary-model reference to be edited
    // independently of the channel editor.
    if (aiModelHasConfiguredChannels && !aiModelHasConfiguredYaml && AI_MODEL_HIDDEN_KEYS.has(item.key)) {
      return true;
    }
  }
  return false;
}
const ESSENTIAL_SETTING_KEYS = new Set([
  'STOCK_LIST',
  'REPORT_LANGUAGE',
  'MARKET_REVIEW_ENABLED',
  'LLM_CHANNELS',
  'MODELFLARE_KEY',
  'AIHUBMIX_KEY',
  'GEMINI_API_KEY',
  'DEEPSEEK_API_KEY',
  'OPENAI_API_KEY',
  'ANTHROPIC_API_KEY',
  'OLLAMA_API_BASE',
  'TUSHARE_TOKEN',
  'TICKPLUS_API_KEY',
  'WECHAT_WEBHOOK_URL',
  'FEISHU_WEBHOOK_URL',
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_CHAT_ID',
  'EMAIL_SENDER',
  'SCHEDULE_ENABLED',
  'SCHEDULE_TIME',
  'AGENT_MODE',
]);

function parseSetupStockList(value: unknown) {
  return parseStockListValue(String(value ?? ''));
}

const SettingsPage: React.FC = () => {
  const { authEnabled, passwordChangeable } = useAuth();
  const location = useLocation();
  const { language: uiLanguage, t } = useUiLanguage();
  const [envBackupActionError, setEnvBackupActionError] = useState<ParsedApiError | null>(null);
  const [envBackupActionSuccess, setEnvBackupActionSuccess] = useState<string>('');
  const [screeningActionError, setScreeningActionError] = useState<ParsedApiError | null>(null);
  const [screeningActionSuccess, setScreeningActionSuccess] = useState<string>('');
  const [isExportingEnv, setIsExportingEnv] = useState(false);
  const [isImportingEnv, setIsImportingEnv] = useState(false);
  const [isUpdatingScreening, setIsUpdatingScreening] = useState(false);
  const [showImportConfirm, setShowImportConfirm] = useState(false);
  const [schedulerStatusRefreshToken, setSchedulerStatusRefreshToken] = useState(0);
  const [schedulerRuntimeEnabled, setSchedulerRuntimeEnabled] = useState<boolean | null>(null);
  const [schedulerOverrideFromUi, setSchedulerOverrideFromUi] = useState<boolean | null>(null);
  const [setupStatus, setSetupStatus] = useState<SetupStatusResponse | null>(null);
  const [isRefreshingSetupStatus, setIsRefreshingSetupStatus] = useState(false);
  const [setupStatusError, setSetupStatusError] = useState<ParsedApiError | null>(null);
  const [isRunningSetupSmoke, setIsRunningSetupSmoke] = useState(false);
  const [setupSmokeError, setSetupSmokeError] = useState<ParsedApiError | null>(null);
  const [setupSmokeSuccess, setSetupSmokeSuccess] = useState('');
  const [localDraftResetToken, setLocalDraftResetToken] = useState(0);
  const [llmChannelHasDirty, setLlmChannelHasDirty] = useState(false);
  const [llmChannelIsSaving, setLlmChannelIsSaving] = useState(false);
  const [llmChannelDraftItems, setLlmChannelDraftItems] = useState<SystemConfigUpdateItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [settingsMode, setSettingsMode] = useState<'all' | 'essential'>('essential');
  const envBackupImportRef = useRef<HTMLInputElement | null>(null);
  const setupStatusRequestIdRef = useRef(0);
  const lastAppliedCategorySearchRef = useRef<string | null>(null);
  const {
    isDesktopRuntime,
    canCheckDesktopUpdate,
    desktopAppVersion,
    isBusy: isDesktopUpdateBusy,
    isChecking: isCheckingDesktopUpdate,
    notice: desktopUpdateNotice,
    checkForUpdates: handleDesktopUpdateCheck,
    openReleasePage: openDesktopReleasePage,
    installDownloadedUpdate: installDesktopUpdate,
  } = useDesktopUpdate();
  const shouldShowDesktopVersionCard = Boolean(desktopAppVersion);

  // Set page title
  useEffect(() => {
    document.title = t('settings.pageTitleDocument');
  }, [t]);

  const {
    categories,
    itemsByCategory,
    issueByKey,
    activeCategory,
    setActiveCategory,
    hasDirty,
    dirtyCount,
    toast,
    clearToast,
    isLoading,
    isSaving,
    loadError,
    saveError,
    retryAction,
    load,
    retry,
    save,
    resetDraft,
    setDraftValue,
    getChangedItems,
    refreshAfterExternalSave,
    configVersion,
    maskToken,
    llmYamlActive,
    llmModelProviders,
  } = useSystemConfig();

  const currentChangedItems = getChangedItems();
  const currentChangedItemsFingerprint = JSON.stringify(currentChangedItems);
  const llmChannelDraftItemsFingerprint = JSON.stringify(llmChannelDraftItems);
  const generationBackendDraftItems = useMemo(
    () => mergeGenerationBackendDraftItems(currentChangedItems, llmChannelDraftItems),
    // Fingerprints keep the status panel from refreshing when parent renders do not change draft content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentChangedItemsFingerprint, llmChannelDraftItemsFingerprint],
  );
  const agentBackendDraftItems = useMemo(
    () => {
      const merged = new Map(
        generationBackendDraftItems.map((item) => [item.key.trim().toUpperCase(), item]),
      );
      for (const item of currentChangedItems) {
        const key = item.key.trim().toUpperCase();
        if (AGENT_BACKEND_STATUS_KEYS.has(key)) {
          merged.set(key, item);
        }
      }
      return Array.from(merged.values());
    },
    // The fingerprint changes only when the draft content changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentChangedItemsFingerprint, generationBackendDraftItems],
  );
  const handleLlmChannelDraftItemsChange = useCallback((items: Array<{ key: string; value: string }>) => {
    setLlmChannelDraftItems(items);
  }, []);

  const refreshSetupStatus = useCallback(async () => {
    const requestId = setupStatusRequestIdRef.current + 1;
    setupStatusRequestIdRef.current = requestId;
    setSetupStatusError(null);
    setIsRefreshingSetupStatus(true);
    try {
      const status = await systemConfigApi.getSetupStatus();
      if (setupStatusRequestIdRef.current !== requestId) {
        return;
      }
      setSetupStatus(status);
    } catch (error: unknown) {
      if (setupStatusRequestIdRef.current !== requestId) {
        return;
      }
      setSetupStatusError(getParsedApiError(error));
    } finally {
      if (setupStatusRequestIdRef.current === requestId) {
        setIsRefreshingSetupStatus(false);
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const requestedCategory = new URLSearchParams(location.search).get('category');
    if (!requestedCategory) {
      lastAppliedCategorySearchRef.current = null;
      return;
    }
    const navigationSignature = `${location.key}:${location.search}:${requestedCategory}`;
    if (lastAppliedCategorySearchRef.current === navigationSignature) {
      return;
    }
    if (categories.some((category) => category.category === requestedCategory)) {
      lastAppliedCategorySearchRef.current = navigationSignature;
      setActiveCategory(requestedCategory);
    }
  }, [categories, location.key, location.search, setActiveCategory]);

  useEffect(() => {
    if (isLoading || activeCategory !== 'system' || location.hash !== '#desktop-version-info') {
      return;
    }

    const node = document.getElementById('desktop-version-info');
    node?.scrollIntoView({ block: 'start' });
  }, [activeCategory, isLoading, location.hash]);

  useEffect(() => {
    void refreshSetupStatus();
  }, [refreshSetupStatus]);

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timer = window.setTimeout(() => {
      clearToast();
    }, 3200);

    return () => {
      window.clearTimeout(timer);
    };
  }, [clearToast, toast]);

  const rawActiveItems = itemsByCategory[activeCategory] || [];
  const rawActiveItemMap = new Map(rawActiveItems.map((item) => [item.key, String(item.value ?? '')]));
  const aiModelItems = itemsByCategory.ai_model || [];
  const aiModelItemMap = new Map(aiModelItems.map((item) => [item.key, String(item.value ?? '')]));
  const firstSetupStockCode = parseSetupStockList(getConfigItem(itemsByCategory.base || [], 'STOCK_LIST')?.value)[0] || '';
  const screeningItem = (itemsByCategory.base || []).find((item) => item.key === 'SCREENING_ENABLED');
  const screeningEnabled = String(screeningItem?.value ?? '').trim().toLowerCase() === 'true';
  const shouldShowFirstRunSetup = activeCategory === 'base';
  const shouldShowScreeningSettings = activeCategory === 'base' && Boolean(screeningItem);
  const aiModelHasConfiguredChannels = Boolean((aiModelItemMap.get('LLM_CHANNELS') || '').trim()
    || (aiModelItemMap.get('MODELFLARE_KEY') || '').trim());
  const aiModelYamlItem = aiModelItems.find((item) => item.key === 'LITELLM_CONFIG');
  const aiModelHasConfiguredYaml = llmYamlActive ?? Boolean((aiModelYamlItem?.value || '').trim()
    && aiModelYamlItem?.rawValueExists !== false);
  const hasRuntimeSchedulerMismatch =
    schedulerRuntimeEnabled !== null
    && schedulerOverrideFromUi !== null
    && schedulerOverrideFromUi !== schedulerRuntimeEnabled;
  const hasRuntimeSchedulerMismatchInDraft = hasRuntimeSchedulerMismatch
    && !currentChangedItems.some((item) => item.key === 'SCHEDULE_ENABLED');
  const [llmChannelDirtyCount, setLlmChannelDirtyCount] = useState(0);
  const llmChannelEditorActionsRef = useRef<LLMChannelEditorActions | null>(null);
  const handleRegisterLlmChannelActions = useCallback((actions: LLMChannelEditorActions | null) => {
    llmChannelEditorActionsRef.current = actions;
  }, []);
  const isLlmChannelEditorManagedIssueKey = useCallback((rawKey: string) => {
    const key = rawKey.toUpperCase();
    if (key === 'LLM_CHANNELS' || LLM_CHANNEL_KEY_RE.test(key)) {
      return true;
    }
    if (!aiModelHasConfiguredYaml && LLM_CHANNEL_EDITOR_RUNTIME_KEYS.has(key)) {
      return aiModelHasConfiguredChannels || settingsMode === 'essential';
    }
    return false;
  }, [aiModelHasConfiguredChannels, aiModelHasConfiguredYaml, settingsMode]);
  const llmChannelValidationIssues = useMemo(() => {
    const issues: ConfigValidationIssue[] = [];
    for (const [key, list] of Object.entries(issueByKey)) {
      if (isLlmChannelEditorManagedIssueKey(key)) {
        issues.push(...list);
      }
    }
    return issues;
  }, [isLlmChannelEditorManagedIssueKey, issueByKey]);
  const effectiveHasDirty = hasDirty || hasRuntimeSchedulerMismatchInDraft;
  const hasUnsavedEdits = effectiveHasDirty || llmChannelHasDirty;
  const hasPendingSave = isSaving || llmChannelIsSaving || isImportingEnv;
  const shouldGuardDeparture = hasUnsavedEdits || hasPendingSave;
  const clearAllDrafts = () => {
    resetDraft();
    setSchedulerOverrideFromUi(null);
    setLlmChannelDraftItems([]);
    setLlmChannelHasDirty(false);
    setLlmChannelDirtyCount(0);
    setLocalDraftResetToken((current) => current + 1);
  };
  const resetAllDrafts = () => {
    if (!hasPendingSave) {
      clearAllDrafts();
    }
  };
  const llmDraftValueByKey = useMemo(
    () => new Map(llmChannelDraftItems.map((item) => [item.key.toUpperCase(), item.value])),
    [llmChannelDraftItems],
  );
  const overlappingDirtyCount = llmChannelHasDirty
    ? currentChangedItems.filter((item) => {
      const key = item.key.toUpperCase();
      return (LLM_CHANNEL_EDITOR_RUNTIME_KEYS.has(key) || key === 'MODELFLARE_KEY')
        && llmDraftValueByKey.has(key)
        && llmDraftValueByKey.get(key) !== item.value;
    }).length
    : 0;
  const effectiveLlmDirtyCount = llmChannelHasDirty ? Math.max(1, llmChannelDirtyCount) : 0;
  const rawDirtyCount = dirtyCount + (hasRuntimeSchedulerMismatchInDraft ? 1 : 0) + effectiveLlmDirtyCount;
  const effectiveDirtyCount = rawDirtyCount > 0 ? Math.max(1, rawDirtyCount - overlappingDirtyCount) : 0;

  // Guard every draft owner, including editor-local changes that are not yet
  // serializable as valid configuration update items.
  useEffect(() => {
    if (!shouldGuardDeparture) {
      return;
    }
    const handler = (event: BeforeUnloadEvent) => {
      // preventDefault is the modern cancellation signal; returnValue keeps
      // compatibility with browsers using the legacy beforeunload contract.
      event.preventDefault();
      event.returnValue = t('settings.unsavedChangesMessage');
      return event.returnValue;
    };
    window.addEventListener('beforeunload', handler);
    return () => {
      window.removeEventListener('beforeunload', handler);
    };
  }, [shouldGuardDeparture, t]);

  // Category changes stay within /settings; leaving through browser history
  // or an in-app link must use the same complete dirty-state predicate.
  const settingsBlocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }: { currentLocation: Location; nextLocation: Location }) =>
        shouldGuardDeparture && nextLocation.pathname !== '/settings'
        // Only block when actually leaving /settings. Reload-stay on
        // /settings?foo=bar (search-only change on the same pathname) would
        // otherwise prompt unnecessarily.
        ? nextLocation.pathname !== currentLocation.pathname
        : false,
      [shouldGuardDeparture],
    ),
  );


  const handleSchedulerRuntimeStateChange = useCallback(({ runtimeEnabled, overrideEnabled }: {
    runtimeEnabled: boolean | null;
    overrideEnabled: boolean | null;
  }) => {
    setSchedulerRuntimeEnabled(runtimeEnabled);
    setSchedulerOverrideFromUi(overrideEnabled);
  }, []);

  const activeItems = rawActiveItems.filter(
    (item) => !isItemHiddenInSettings(activeCategory, item, aiModelHasConfiguredChannels, aiModelHasConfiguredYaml),
  );
  const promptCacheAdvancedItems = activeCategory === 'ai_model'
    ? activeItems.filter(isPromptCacheAdvancedSetting)
    : [];
  const visibleActiveItems = activeCategory === 'ai_model'
    ? activeItems.filter((item) => !isPromptCacheAdvancedSetting(item))
    : activeItems;
  const essentialVisibleItems = visibleActiveItems.filter((item) => ESSENTIAL_SETTING_KEYS.has(item.key));
  const effectiveVisibleItems = settingsMode === 'essential' && essentialVisibleItems.length > 0
    ? essentialVisibleItems
    : visibleActiveItems;
  const effectivePromptCacheAdvancedItems = settingsMode === 'essential' ? [] : promptCacheAdvancedItems;
  const hiddenEssentialCount = settingsMode === 'essential'
    ? Math.max(0, activeItems.length - effectiveVisibleItems.length)
    : 0;
  const hasActiveConfigItems = effectiveVisibleItems.length > 0 || effectivePromptCacheAdvancedItems.length > 0;
  const trimmedSearchQuery = searchQuery.trim().toLowerCase();
  const searchMatches = useMemo(() => {
    if (!trimmedSearchQuery) {
      return [] as Array<{ category: string; categoryTitle: string; item: SystemConfigItem }>;
    }
    const matches: Array<{ category: string; categoryTitle: string; item: SystemConfigItem }> = [];
    for (const category of categories) {
      const catTitle = getCategoryTitle(category.category as SystemConfigCategory, category.title, uiLanguage);
      const list = itemsByCategory[category.category] || [];
      for (const item of list) {
        if (isItemHiddenInSettings(category.category, item, aiModelHasConfiguredChannels, aiModelHasConfiguredYaml)) {
          continue;
        }
        const localizationKey = item.schema?.key ?? item.key;
        const localizedTitle = uiLanguage === 'zh'
          ? getFieldTitleZh(localizationKey, getFieldTitleZh(item.key, item.schema?.title ?? item.key))
          : (item.schema?.title ?? item.key);
        const helpContent = getSettingsHelpContent(item.schema?.helpKey, item.schema?.description, uiLanguage);
        const localizedDescription = uiLanguage === 'en'
          ? helpContent?.summary ?? item.schema?.description ?? ''
          : getFieldDescriptionZh(localizationKey, getFieldDescriptionZh(item.key, item.schema?.description));
        const haystack = [
          item.key,
          item.schema?.title ?? '',
          item.schema?.description ?? '',
          localizedTitle,
          localizedDescription,
          catTitle,
        ].join(' ').toLowerCase();
        if (haystack.includes(trimmedSearchQuery)) {
          matches.push({ category: category.category, categoryTitle: catTitle, item });
        }
      }
    }
    return matches;
  }, [aiModelHasConfiguredChannels, aiModelHasConfiguredYaml, categories, itemsByCategory, trimmedSearchQuery, uiLanguage]);
  const isEnvBackupAllowed = isDesktopRuntime || authEnabled;
  const envBackupActionDisabled = isLoading || isSaving || isExportingEnv || isImportingEnv || !isEnvBackupAllowed;

  const downloadEnvBackup = async () => {
    setEnvBackupActionError(null);
    setEnvBackupActionSuccess('');
    setIsExportingEnv(true);
    try {
      const payload = await systemConfigApi.exportEnv();
      const blob = new Blob([payload.content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = formatEnvBackupFilename(isDesktopRuntime);
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      setEnvBackupActionSuccess(t('settings.envExported'));
    } catch (error: unknown) {
      setEnvBackupActionError(getParsedApiError(error));
    } finally {
      setIsExportingEnv(false);
    }
  };

  const beginEnvBackupImport = () => {
    if (hasPendingSave) {
      return;
    }
    setEnvBackupActionError(null);
    setEnvBackupActionSuccess('');
    if (hasUnsavedEdits) {
      setShowImportConfirm(true);
      return;
    }
    envBackupImportRef.current?.click();
  };

  const handleEnvBackupImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setShowImportConfirm(false);
    if (!file || hasPendingSave) {
      return;
    }

    setEnvBackupActionError(null);
    setEnvBackupActionSuccess('');
    setIsImportingEnv(true);
    try {
      const content = await file.text();
      const importResult = await systemConfigApi.importEnv({
        configVersion,
        content,
        reloadNow: true,
      });
      // The server accepted the replacement. Discard every local draft even
      // if the following refresh fails or the model fingerprint is unchanged.
      clearAllDrafts();
      const reloaded = await load();
      if (!reloaded) {
        setEnvBackupActionError(createLocalizedParsedApiError((lang) => createParsedApiError({
          title: UI_TEXT[lang]['settings.envImportedRefreshFailedTitle'],
          message: UI_TEXT[lang]['settings.envImportedRefreshFailedMessage'],
          rawMessage: UI_TEXT[lang]['settings.envImportedRefreshFailedRaw'],
          category: 'http_error',
        })));
        return;
      }
      if (importResult.updatedKeys.some((key) => SCHEDULER_SETTING_KEYS.has(key))) {
        setSchedulerStatusRefreshToken((current) => current + 1);
      }
      notifySystemConfigChanged();
      void refreshSetupStatus();
      setEnvBackupActionSuccess(t('settings.envImported'));
    } catch (error: unknown) {
      setEnvBackupActionError(getParsedApiError(error));
    } finally {
      setIsImportingEnv(false);
    }
  };

  const updateScreeningEnabled = async (nextEnabled: boolean) => {
    setScreeningActionError(null);
    setScreeningActionSuccess('');
    setIsUpdatingScreening(true);
    try {
      if (nextEnabled) {
        await screeningApi.enable();
        await refreshAfterExternalSave(['SCREENING_ENABLED']);
        setScreeningActionSuccess(t('settings.enabledScreeningSuccess'));
        return;
      }

      await systemConfigApi.update({
        configVersion,
        maskToken,
        reloadNow: true,
        items: [{ key: 'SCREENING_ENABLED', value: 'false' }],
      });
      notifyScreeningConfigChanged();
      await refreshAfterExternalSave(['SCREENING_ENABLED']);
      setScreeningActionSuccess(t('settings.disabledScreeningSuccess'));
    } catch (error: unknown) {
      setScreeningActionError(getParsedApiError(error));
      await refreshAfterExternalSave(['SCREENING_ENABLED']);
    } finally {
      setIsUpdatingScreening(false);
    }
  };

  const handleSaveConfig = async () => {
    if (hasPendingSave) {
      return;
    }
    let llmItemsToSave: SystemConfigUpdateItem[] = [];
    let llmChangedKeys = new Set<string>();
    const hadLlmDirty = llmChannelHasDirty;
    if (hadLlmDirty) {
      if (llmChannelEditorActionsRef.current) {
        const prepared = llmChannelEditorActionsRef.current.prepareSaveItems();
        if (!prepared.ok) {
          if (activeCategory !== 'ai_model') {
            setActiveCategory('ai_model');
          }
          if (searchQuery) {
            setSearchQuery('');
          }
          return;
        }
        llmItemsToSave = prepared.items;
        llmChangedKeys = new Set(prepared.changedKeys.map((key) => key.toUpperCase()));
      } else {
        llmItemsToSave = llmChannelDraftItems;
        llmChangedKeys = new Set(llmChannelDraftItems.map((item) => item.key.toUpperCase()));
      }
    }
    const changedItems = getChangedItems();
    const syncRuntimeSchedulerState =
      schedulerOverrideFromUi !== null
      && schedulerRuntimeEnabled !== null
      && schedulerOverrideFromUi !== schedulerRuntimeEnabled
      && !changedItems.some((item) => item.key === 'SCHEDULE_ENABLED');
    const schedulerSyncItem: SystemConfigUpdateItem[] = syncRuntimeSchedulerState
      ? [{ key: 'SCHEDULE_ENABLED', value: schedulerOverrideFromUi ? 'true' : 'false' }]
      : [];
    const mergedByKey = new Map<string, SystemConfigUpdateItem>();
    for (const item of llmItemsToSave) {
      mergedByKey.set(item.key, item);
    }
    for (const item of [...changedItems, ...schedulerSyncItem]) {
      if (!llmChangedKeys.has(item.key.toUpperCase())) {
        mergedByKey.set(item.key, item);
      }
    }
    const changedItemsToSave = Array.from(mergedByKey.values());
    const changedScreeningItem = changedItems.find((item) => item.key === 'SCREENING_ENABLED');
    const changedSchedulerSettings = changedItemsToSave.some((item) => SCHEDULER_SETTING_KEYS.has(item.key));
    const result = await save(changedItemsToSave);
    if (!result.success) {
      const returnedIssues = result.issues ?? [];
      const hasLlmChannelIssue = returnedIssues.some(
        (issue) => isLlmChannelEditorManagedIssueKey(issue.key)
          || (hadLlmDirty && LLM_CHANNEL_EDITOR_RUNTIME_KEYS.has(issue.key.toUpperCase())),
      );
      if (hasLlmChannelIssue) {
        const activeVisibleKeys = new Set(
          [...effectiveVisibleItems, ...effectivePromptCacheAdvancedItems].map((item) => item.key.toUpperCase()),
        );
        const hasVisibleIssueInActiveCategory = !trimmedSearchQuery
          && returnedIssues.some((issue) => activeVisibleKeys.has(issue.key.toUpperCase()));
        if (!hasVisibleIssueInActiveCategory) {
          if (activeCategory !== 'ai_model') {
            setActiveCategory('ai_model');
          }
          if (searchQuery) {
            setSearchQuery('');
          }
        }
      }
      return;
    }
    if (hadLlmDirty || llmItemsToSave.length > 0) {
      setLlmChannelDraftItems([]);
      setLlmChannelHasDirty(false);
      setLlmChannelDirtyCount(0);
      setLocalDraftResetToken((current) => current + 1);
    }
    if (syncRuntimeSchedulerState) {
      setSchedulerOverrideFromUi(null);
    }
    notifySystemConfigChanged();
    if (changedSchedulerSettings) {
      setSchedulerStatusRefreshToken((current) => current + 1);
    }
    void refreshSetupStatus();
    if (!changedScreeningItem) {
      return;
    }

    setScreeningActionError(null);
    setScreeningActionSuccess('');
    try {
      const isScreeningEnabled = changedScreeningItem.value.trim().toLowerCase() === 'true';
      if (isScreeningEnabled) {
        await screeningApi.enable();
        await refreshAfterExternalSave(['SCREENING_ENABLED']);
        setScreeningActionSuccess(t('settings.enabledScreeningSuccess'));
        return;
      }

      notifyScreeningConfigChanged();
      setScreeningActionSuccess(t('settings.disabledScreeningSuccess'));
    } catch (error: unknown) {
      setScreeningActionError(getParsedApiError(error));
      await refreshAfterExternalSave(['SCREENING_ENABLED']);
    }
  };

  // Setup guide renders only under the base category, so switching category changes
  // nothing here: scroll to the SettingsField control for STOCK_LIST and focus it.
  const handleEditSetupStockList = () => {
    setActiveCategory('base');
    const node = document.getElementById('setting-STOCK_LIST');
    node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    node?.focus({ preventScroll: true });
  };

  const handleRunSetupSmoke = async () => {
    setSetupSmokeError(null);
    setSetupSmokeSuccess('');

    if (!setupStatus?.readyForSmoke) {
      setSetupSmokeError(createLocalizedParsedApiError((lang) => createParsedApiError({
        title: UI_TEXT[lang]['settings.setupGuideSmokeUnavailableTitle'],
        message: UI_TEXT[lang]['settings.setupGuideSmokeNotReady'],
        rawMessage: UI_TEXT[lang]['settings.setupGuideSmokeNotReady'],
        category: 'missing_params',
      })));
      return;
    }

    if (!firstSetupStockCode) {
      setSetupSmokeError(createLocalizedParsedApiError((lang) => createParsedApiError({
        title: UI_TEXT[lang]['settings.setupGuideSmokeUnavailableTitle'],
        message: UI_TEXT[lang]['settings.setupGuideSmokeNeedsStock'],
        rawMessage: UI_TEXT[lang]['settings.setupGuideSmokeNeedsStock'],
        category: 'missing_params',
      })));
      return;
    }

    setIsRunningSetupSmoke(true);
    try {
      const result = await analysisApi.analyzeAsync({
        stockCode: firstSetupStockCode,
        reportType: 'brief',
        asyncMode: true,
        notify: false,
        originalQuery: firstSetupStockCode,
        selectionSource: 'manual',
      });
      const taskId = 'taskId' in result ? result.taskId : result.accepted?.[0]?.taskId;
      setSetupSmokeSuccess(
        taskId
          ? t('settings.setupGuideSmokeAcceptedWithTask', { stock: firstSetupStockCode, taskId })
          : t('settings.setupGuideSmokeAccepted', { stock: firstSetupStockCode }),
      );
      void refreshSetupStatus();
    } catch (error: unknown) {
      setSetupSmokeError(getParsedApiError(error));
    } finally {
      setIsRunningSetupSmoke(false);
    }
  };

  const shouldGuardActiveConfigPanel = activeCategory === 'notification' || activeCategory === 'agent';
  const activeConfigPanelErrorTitle = activeCategory === 'agent' ? t('settings.agentSettings') : t('settings.notificationSettings');
  const settingsPanelDiagnosticHint = isDesktopRuntime
    ? uiLanguage === 'en'
      ? <>Check and provide the desktop log <code>desktop.log</code>, plus the release version, Windows version, and trigger path.</>
      : <>请查看并提供桌面端日志 <code>desktop.log</code>，同时补充 release 版本、Windows 版本和触发入口。</>
    : t('settings.diagnosticHintWeb');
  const activeCategoryTitle = getCategoryTitle(activeCategory as SystemConfigCategory, t('settings.activePanelTitle'), uiLanguage);
  const activeCategoryDescription = getCategoryDescription(activeCategory as SystemConfigCategory, '', uiLanguage);
  const selectedAgentBackend = (rawActiveItemMap.get('AGENT_BACKEND') || 'auto').trim().toLowerCase();
  const activeConfigPanel = hasActiveConfigItems ? (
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
  );

  return (
    <div className="settings-page mx-auto min-h-full w-full max-w-7xl px-4 pb-8 pt-4 md:px-6 lg:px-8">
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

      {loadError ? (
        <ApiErrorAlert
          error={loadError}
          actionLabel={retryAction === 'load' ? t('common.retry') : t('settings.reload')}
          onAction={() => void retry()}
          className="mb-4"
        />
      ) : null}

      {isLoading ? (
        <SettingsLoading />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-4 lg:self-start">
            <SettingsCategoryNav
              categories={categories}
              itemsByCategory={itemsByCategory}
              activeCategory={activeCategory}
              onSelect={setActiveCategory}
            />
          </aside>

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
        </div>
      )}

      {toast ? (
        <div className="fixed bottom-5 right-5 z-50 w-[320px] max-w-[calc(100vw-24px)]">
          {toast.type === 'success'
            ? (
                <SettingsAlert
                  title={t('settings.actionSuccess')}
                  message={toast.message}
                  variant="success"
                  presentation="toast"
                />
              )
            : <ApiErrorAlert error={toast.error} />}
        </div>
      ) : null}
      <ConfirmDialog
        isOpen={showImportConfirm}
        title={t('settings.importConfirmTitle')}
        message={t('settings.importConfirmMessage')}
        confirmText={t('settings.importConfirmContinue')}
        cancelText={t('common.cancel')}
        confirmDisabled={hasPendingSave}
        onConfirm={() => {
          if (hasPendingSave) {
            return;
          }
          setShowImportConfirm(false);
          envBackupImportRef.current?.click();
        }}
        onCancel={() => {
          setShowImportConfirm(false);
        }}
      />
      <ConfirmDialog
        isOpen={settingsBlocker.state === 'blocked'}
        title={t(hasPendingSave ? 'settings.saving' : hasUnsavedEdits ? 'settings.unsavedChangesTitle' : 'settings.actionSuccess')}
        message={t(hasPendingSave ? 'settings.pendingSaveLeaveMessage' : hasUnsavedEdits ? 'settings.unsavedChangesMessage' : 'settings.savedChangesLeaveMessage')}
        confirmText={t(hasPendingSave ? 'settings.saving' : hasUnsavedEdits ? 'settings.unsavedChangesDiscard' : 'common.confirm')}
        cancelText={t('common.cancel')}
        confirmDisabled={hasPendingSave}
        onConfirm={() => {
          if (hasPendingSave) {
            return;
          }
          resetAllDrafts();
          settingsBlocker.proceed?.();
        }}
        onCancel={() => {
          settingsBlocker.reset?.();
        }}
      />
    </div>
  );
};

export default SettingsPage;
