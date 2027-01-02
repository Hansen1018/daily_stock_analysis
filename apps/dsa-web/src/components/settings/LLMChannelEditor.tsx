import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { getParsedApiError } from '../../api/error';
import { systemConfigApi } from '../../api/systemConfig';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import type { LLMApiSurface, LLMCapabilityCheck } from '../../types/systemConfig';
import { ApiErrorAlert, Badge, Button, InlineAlert, Select } from '../common';
import { LLM_PROVIDER_TEMPLATES, getProviderTemplate, getProviderTemplateLabel, getProviderTemplateRegistration, isKnownProviderTemplate, matchesProviderDefaultBaseUrl, matchesProviderDefaultModels } from './llmProviderTemplates';
import { LLM_CHANNEL_EDITOR_TEXT } from './llmChannelEditorText';
import { CHANNEL_FIELD_KEY_PATTERN, isHermesChannel, getRouteProvenance, shouldUseSavedHermesSecret, hasRuntimeOnlyMaskedHermesSecret, type ChannelConfig, type LocalValidationMessageKey, type SaveSuccessMessageKey, type ChannelTestState, type ChannelDiscoveryState, type ChannelCapabilityState, type RuntimeConfig, RUNTIME_FIELD_SOURCE_KEYS, type LLMChannelEditorProps, omitChannelStateKey, HelpLabel, parseChannelFieldKeysFromName, ChannelRow, splitModels, type RouteProvenance, buildRouteProvenanceMap, buildModelOptions, getLlmTroubleshootingHint, buildLlmTestHint, buildLlmFailureText, summarizeCapabilityResults, getFirstCapabilityHint, isRuntimeModelAvailable, hasCanonicalRouteAliasMismatch, sanitizeRuntimeConfigForSave, runtimeConfigsAreEqual, runtimeConfigChangedKeys, normalizeAgentPrimaryModel, parseRuntimeConfigFromItems, parseChannelsFromItems, buildFilteredChannelUpdateResult, buildChannelDraftItems, channelsAreEqual } from './llmChannelEditorParts';
export const LLMChannelEditor: React.FC<LLMChannelEditorProps> = ({
  items,
  configVersion,
  maskToken,
  modelProviderPrefixes = [],
  onSaved,
  onDraftItemsChange,
  onDirtyChange,
  onDirtyCountChange,
  onSavingChange,
  onRegisterActions,
  externalValidationIssues = [],
  draftResetToken = 0,
  llmYamlActive,
  disabled = false,
}) => {
  const { language } = useUiLanguage();
  const text = LLM_CHANNEL_EDITOR_TEXT[language];
  const initialItemSourceByKey = useMemo(() => {
    const sourceByKey = new Map<string, boolean>();
    for (const item of items) {
      sourceByKey.set(item.key.toUpperCase(), item.rawValueExists !== false);
    }
    for (const [key, hasSource] of sourceByKey) {
      if (hasSource) {
        continue;
      }
      const match = CHANNEL_FIELD_KEY_PATTERN.exec(key);
      if (!match) {
        continue;
      }
      const channelName = match[1];
      for (const channelKey of parseChannelFieldKeysFromName(channelName)) {
        if (!sourceByKey.has(channelKey)) {
          sourceByKey.set(channelKey, false);
        }
      }
    }
    return sourceByKey;
  }, [items]);
  const initialChannels = useMemo(
    () => parseChannelsFromItems(items, initialItemSourceByKey),
    [items, initialItemSourceByKey],
  );
  const initialNames = useMemo(() => initialChannels.map((channel) => channel.name), [initialChannels]);
  const initialRuntimeConfig = useMemo(() => parseRuntimeConfigFromItems(items), [items]);
  const savedItemMap = useMemo(() => new Map(items.map((item) => [item.key.toUpperCase(), item.value])), [items]);
  const hasPersistedHermesSecret = (channel: ChannelConfig): boolean => (
    isHermesChannel(channel) && initialItemSourceByKey.get('LLM_HERMES_API_KEY') === true
  );
  // When a valid YAML source is active, the generic settings fields own the
  // runtime model aliases. The channel editor must not submit empty values
  // for aliases that only exist in YAML. If the API does not provide the
  // source status, retain the legacy path-based fallback for older clients.
  const hasActiveYaml = llmYamlActive ?? items.some((item) => item.key === 'LITELLM_CONFIG'
    && item.value.trim().length > 0
    && item.rawValueExists !== false);
  const managesRuntimeConfig = !hasActiveYaml;
  const modelProviderPrefixSet = useMemo(
    () => new Set(modelProviderPrefixes.map((provider) => provider.trim().toLowerCase()).filter(Boolean)),
    [modelProviderPrefixes],
  );

  const channelsFingerprint = useMemo(() => JSON.stringify(initialChannels), [initialChannels]);
  const runtimeFingerprint = useMemo(() => JSON.stringify(initialRuntimeConfig), [initialRuntimeConfig]);
  const runtimeRawFingerprint = useMemo(
    () => JSON.stringify(
      Object.values(RUNTIME_FIELD_SOURCE_KEYS)
        .flat()
        .map((key) => [key, savedItemMap.get(key) ?? '']),
    ),
    [savedItemMap],
  );

  const [channels, setChannels] = useState<ChannelConfig[]>(initialChannels);
  const [runtimeConfig, setRuntimeConfig] = useState<RuntimeConfig>(initialRuntimeConfig);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<
    | { type: 'success'; key: SaveSuccessMessageKey }
    | { type: 'error'; rawError: unknown }
    | { type: 'local-error'; key: LocalValidationMessageKey }
    | null
  >(null);
  const [saveWarnings, setSaveWarnings] = useState<string[]>([]);
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});
  const [testStates, setTestStates] = useState<Record<string, ChannelTestState>>({});
  const [discoveryStates, setDiscoveryStates] = useState<Record<string, ChannelDiscoveryState>>({});
  const [capabilityStates, setCapabilityStates] = useState<Record<string, ChannelCapabilityState>>({});
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [addPreset, setAddPreset] = useState(LLM_PROVIDER_TEMPLATES[0].channelId);
  const addPresetTemplate = getProviderTemplate(addPreset);
  const registration = addPresetTemplate ? getProviderTemplateRegistration(addPresetTemplate, language) : undefined;
  const addChannelIdRef = useRef(0);
  const lastDraftFingerprintRef = useRef<string | null>(null);
  const onDraftItemsChangeRef = useRef(onDraftItemsChange);
  const mountedRef = useRef(true);
  const saveInFlightRef = useRef(false);

  const prevDraftResetTokenRef = useRef(draftResetToken);
  const prevChannelsRef = useRef(channelsFingerprint);
  const prevRuntimeRef = useRef(runtimeFingerprint);
  const prevRuntimeRawRef = useRef(runtimeRawFingerprint);
  const previousInitialChannelsRef = useRef(initialChannels);
  const previousInitialRuntimeConfigRef = useRef(initialRuntimeConfig);
  const previousSavedItemMapRef = useRef(savedItemMap);
  const removedInitialChannelNamesRef = useRef<Set<string>>(new Set());
  const pendingSaveFeedbackFingerprintRef = useRef<{
    channels: string;
    runtime: string;
    resetAfterSave?: boolean;
  } | null>(null);
  const testNonceRef = useRef<Record<string, number>>({});
  const testRequestIdRef = useRef(0);
  const discoveryNonceRef = useRef<Record<string, number>>({});
  const discoveryRequestIdRef = useRef(0);
  const capabilityNonceRef = useRef<Record<string, number>>({});
  const capabilityRequestIdRef = useRef(0);
  const buildPresetOriginMap = (list: ChannelConfig[]): Record<string, string> => {
    const origins: Record<string, string> = {};
    for (const ch of list) {
      if (isKnownProviderTemplate(ch.name)) {
        origins[ch.id] = ch.name;
      }
    }
    return origins;
  };
  const presetOriginByChannelIdRef = useRef<Record<string, string>>(buildPresetOriginMap(initialChannels));

  useEffect(() => {
    if (prevChannelsRef.current === channelsFingerprint
      && prevRuntimeRef.current === runtimeFingerprint
      && prevRuntimeRawRef.current === runtimeRawFingerprint
      && prevDraftResetTokenRef.current === draftResetToken) {
      return;
    }
    const isExplicitReset = prevDraftResetTokenRef.current !== draftResetToken;
    const previousInitialChannels = previousInitialChannelsRef.current;
    const previousInitialRuntimeConfig = previousInitialRuntimeConfigRef.current;
    const previousSavedItemMap = previousSavedItemMapRef.current;
    prevDraftResetTokenRef.current = draftResetToken;
    prevChannelsRef.current = channelsFingerprint;
    prevRuntimeRef.current = runtimeFingerprint;
    prevRuntimeRawRef.current = runtimeRawFingerprint;
    // Keep snapshots for channels that temporarily disappear from `items`.
    // The shorthand MODELFLARE_KEY path can do exactly that while its draft
    // value is cleared and then entered again.
    const nextInitialChannelNames = new Set(initialChannels.map((channel) => channel.name.toLowerCase()));
    previousInitialChannelsRef.current = [
      ...initialChannels,
      ...previousInitialChannels.filter((channel) => !nextInitialChannelNames.has(channel.name.toLowerCase())),
    ];
    previousInitialRuntimeConfigRef.current = initialRuntimeConfig;
    previousSavedItemMapRef.current = savedItemMap;
    const pendingSaveFeedbackFingerprint = pendingSaveFeedbackFingerprintRef.current;
    const resetAfterSave = pendingSaveFeedbackFingerprint?.resetAfterSave === true;
    const preserveSaveFeedback = !resetAfterSave
      && pendingSaveFeedbackFingerprint?.channels === channelsFingerprint
      && pendingSaveFeedbackFingerprint.runtime === runtimeFingerprint;
    pendingSaveFeedbackFingerprintRef.current = null;
    if (isExplicitReset) {
      removedInitialChannelNamesRef.current = new Set();
      presetOriginByChannelIdRef.current = buildPresetOriginMap(initialChannels);
      setChannels(initialChannels);
      setRuntimeConfig(initialRuntimeConfig);
    } else if (resetAfterSave) {
      removedInitialChannelNamesRef.current = new Set();
      presetOriginByChannelIdRef.current = buildPresetOriginMap(initialChannels);
      setChannels(initialChannels);
      setRuntimeConfig(initialRuntimeConfig);
    } else {
      for (const nextInitial of initialChannels) {
        if (!(nextInitial.id in presetOriginByChannelIdRef.current) && isKnownProviderTemplate(nextInitial.name)) {
          presetOriginByChannelIdRef.current[nextInitial.id] = nextInitial.name;
        }
      }
      setChannels((currentChannels) => {
        const removedInitialChannelNames = removedInitialChannelNamesRef.current;
        const currentChannelNames = new Set(currentChannels.map((channel) => channel.name.toLowerCase()));
        previousInitialChannels.forEach((channel) => {
          const name = channel.name.toLowerCase();
          if (!currentChannelNames.has(name)) {
            removedInitialChannelNames.add(name);
          }
        });
        currentChannelNames.forEach((name) => removedInitialChannelNames.delete(name));
        const nextChannelNames = new Set(initialChannels.map((channel) => channel.name.toLowerCase()));
        const mergedChannels = initialChannels.flatMap((nextInitial) => {
          if (removedInitialChannelNames.has(nextInitial.name.toLowerCase())
            && !currentChannelNames.has(nextInitial.name.toLowerCase())) {
            return [];
          }
          const currentChannel = currentChannels.find(
            (channel) => channel.id === nextInitial.id
              || channel.name.toLowerCase() === nextInitial.name.toLowerCase(),
          );
          const previousInitial = previousInitialChannels.find(
            (channel) => channel.id === nextInitial.id
              || channel.name.toLowerCase() === nextInitial.name.toLowerCase(),
          );
          if (!currentChannel || !previousInitial) {
            return [nextInitial];
          }
          const merged = { ...nextInitial };
          (['name', 'protocol', 'apiSurface', 'baseUrl', 'apiKey', 'models', 'enabled'] as const).forEach((field) => {
            const incomingFieldChanged = nextInitial[field] !== previousInitial[field];
            if (!incomingFieldChanged && currentChannel[field] !== previousInitial[field]) {
              Object.assign(merged, { [field]: currentChannel[field] });
            }
          });
          return [merged];
        });

        // A locally added channel has no previous initial snapshot. Keep it
        // until the user explicitly resets, but drop channels removed by the
        // external draft update.
        return [
          ...mergedChannels,
          ...currentChannels.filter((channel) => {
            if (nextChannelNames.has(channel.name.toLowerCase())) return false;
            const previousInitial = previousInitialChannels.find((initial) => (
              initial.id === channel.id || initial.name.toLowerCase() === channel.name.toLowerCase()
            ));
            if (!previousInitial) return true;
            return !channelsAreEqual(channel, previousInitial);
          }),
        ];
      });
      setRuntimeConfig((currentRuntime) => {
        const merged = { ...initialRuntimeConfig };
        (['primaryModel', 'agentPrimaryModel', 'fallbackModels', 'visionModel', 'temperature'] as const).forEach((field) => {
          const incomingFieldChanged =
            JSON.stringify(initialRuntimeConfig[field]) !== JSON.stringify(previousInitialRuntimeConfig[field])
            || RUNTIME_FIELD_SOURCE_KEYS[field].some(
              (sourceKey) => (savedItemMap.get(sourceKey) ?? '') !== (previousSavedItemMap.get(sourceKey) ?? ''),
            );
          if (
            !incomingFieldChanged
            && JSON.stringify(currentRuntime[field]) !== JSON.stringify(previousInitialRuntimeConfig[field])
          ) {
            Object.assign(merged, { [field]: currentRuntime[field] });
          }
        });
        return merged;
      });
    }
    setVisibleKeys({});
    setTestStates({});
    setDiscoveryStates({});
    setCapabilityStates({});
    setExpandedRows({});
    testNonceRef.current = {};
    discoveryNonceRef.current = {};
    capabilityNonceRef.current = {};
    if (!preserveSaveFeedback) {
      setSaveMessage(null);
      setSaveWarnings([]);
    }
    setIsCollapsed(false);
  }, [
    channelsFingerprint,
    runtimeFingerprint,
    runtimeRawFingerprint,
    initialChannels,
    initialRuntimeConfig,
    savedItemMap,
    draftResetToken,
  ]);

  useEffect(() => {
    if (externalValidationIssues.length > 0) {
      setIsCollapsed(false);
      setSaveMessage(null);
    }
  }, [externalValidationIssues]);

  const routeProvenanceMap = useMemo(() => {
    if (!managesRuntimeConfig) {
      return new Map<string, RouteProvenance>();
    }
    return buildRouteProvenanceMap(channels, modelProviderPrefixSet);
  }, [channels, managesRuntimeConfig, modelProviderPrefixSet]);

  const availableModels = useMemo(
    () => Array.from(routeProvenanceMap.values())
      .filter((origin) => !(origin.hasHermes && origin.hasNonHermes))
      .map((origin) => origin.routeName),
    [routeProvenanceMap],
  );

  const agentSafeModels = useMemo(
    () => Array.from(routeProvenanceMap.values())
      .filter((origin) => !origin.hasHermes || origin.hasNonHermes)
      .map((origin) => origin.routeName),
    [routeProvenanceMap],
  );

  const visionSafeModels = useMemo(
    () => Array.from(routeProvenanceMap.values())
      .filter((origin) => !origin.hasHermes)
      .map((origin) => origin.routeName),
    [routeProvenanceMap],
  );

  const agentSelectedModelForOptions = useMemo(() => {
    if (!runtimeConfig.agentPrimaryModel || agentSafeModels.includes(runtimeConfig.agentPrimaryModel)) {
      return runtimeConfig.agentPrimaryModel;
    }
    const origin = getRouteProvenance(routeProvenanceMap, runtimeConfig.agentPrimaryModel);
    return origin?.hasHermes && !origin.hasNonHermes ? '' : runtimeConfig.agentPrimaryModel;
  }, [agentSafeModels, routeProvenanceMap, runtimeConfig.agentPrimaryModel]);

  const visionSelectedModelForOptions = useMemo(() => {
    if (!runtimeConfig.visionModel || visionSafeModels.includes(runtimeConfig.visionModel)) {
      return runtimeConfig.visionModel;
    }
    const origin = getRouteProvenance(routeProvenanceMap, runtimeConfig.visionModel);
    return origin?.hasHermes ? '' : runtimeConfig.visionModel;
  }, [routeProvenanceMap, runtimeConfig.visionModel, visionSafeModels]);

  const hasChanges = useMemo(() => {
    const runtimeChanged = (
      runtimeConfig.primaryModel !== initialRuntimeConfig.primaryModel
      || runtimeConfig.agentPrimaryModel !== initialRuntimeConfig.agentPrimaryModel
      || runtimeConfig.visionModel !== initialRuntimeConfig.visionModel
      || runtimeConfig.temperature !== initialRuntimeConfig.temperature
      || runtimeConfig.fallbackModels.join(',') !== initialRuntimeConfig.fallbackModels.join(',')
    );

    if (runtimeChanged || channels.length !== initialChannels.length) {
      return true;
    }
    return channels.some((channel, index) => !channelsAreEqual(channel, initialChannels[index]));
  }, [channels, initialChannels, initialRuntimeConfig, runtimeConfig]);

  const dirtyCount = useMemo(() => {
    if (!hasChanges) {
      return 0;
    }
    const maxLen = Math.max(channels.length, initialChannels.length);
    let changedChannels = 0;
    for (let index = 0; index < maxLen; index += 1) {
      const current = channels[index];
      const previous = initialChannels[index];
      if (!current || !previous || !channelsAreEqual(current, previous)) {
        changedChannels += 1;
      }
    }
    const changedRuntime = managesRuntimeConfig
      ? runtimeConfigChangedKeys(runtimeConfig, initialRuntimeConfig).size
      : 0;
    return Math.max(1, changedChannels + changedRuntime);
  }, [channels, hasChanges, initialChannels, initialRuntimeConfig, managesRuntimeConfig, runtimeConfig]);

  useEffect(() => {
    onDirtyChange?.(hasChanges);
    return () => onDirtyChange?.(false);
  }, [hasChanges, onDirtyChange]);

  useEffect(() => {
    onDirtyCountChange?.(dirtyCount);
    return () => onDirtyCountChange?.(0);
  }, [dirtyCount, onDirtyCountChange]);

  useEffect(() => {
    onSavingChange?.(isSaving);
    return () => onSavingChange?.(false);
  }, [isSaving, onSavingChange]);

  const draftItems = useMemo(() => buildChannelDraftItems({
    hasChanges,
    channels,
    initialChannels,
    initialNames,
    initialItemSourceByKey,
    savedItemMap,
    runtimeConfig,
    initialRuntimeConfig,
    managesRuntimeConfig,
  }), [
    channels,
    hasChanges,
    initialChannels,
    initialItemSourceByKey,
    initialNames,
    initialRuntimeConfig,
    managesRuntimeConfig,
    runtimeConfig,
    savedItemMap,
  ]);
  const draftFingerprint = useMemo(() => JSON.stringify(draftItems), [draftItems]);

  useEffect(() => {
    onDraftItemsChangeRef.current = onDraftItemsChange;
  }, [onDraftItemsChange]);

  useEffect(() => {
    if (!onDraftItemsChange || lastDraftFingerprintRef.current === draftFingerprint) {
      return;
    }
    lastDraftFingerprintRef.current = draftFingerprint;
    onDraftItemsChange(draftItems);
  }, [draftFingerprint, draftItems, onDraftItemsChange]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      testNonceRef.current = {};
      discoveryNonceRef.current = {};
      capabilityNonceRef.current = {};
      onDraftItemsChangeRef.current?.([]);
    };
  }, []);

  const busy = disabled || isSaving;

  const updateChannel = (index: number, field: keyof ChannelConfig, value: string | boolean) => {
    const currentChannel = channels[index];
    let trackedSourcePresetId: string | undefined;
    if (currentChannel && field === 'name' && typeof value === 'string') {
      if (isKnownProviderTemplate(currentChannel.name)) {
        presetOriginByChannelIdRef.current[currentChannel.id] = currentChannel.name;
      }
      trackedSourcePresetId = presetOriginByChannelIdRef.current[currentChannel.id];
      const matchedTarget = getProviderTemplate(value);
      if (matchedTarget) {
        if (isKnownProviderTemplate(matchedTarget.channelId)) {
          presetOriginByChannelIdRef.current[currentChannel.id] = matchedTarget.channelId;
        } else {
          delete presetOriginByChannelIdRef.current[currentChannel.id];
        }
      }
    }
    setChannels((previous) => previous.map((channel, rowIndex) => {
      if (rowIndex !== index) return channel;
      const updated = { ...channel, [field]: value };

      if (field === 'name' && typeof value === 'string') {
        const newPreset = getProviderTemplate(value);
        if (newPreset) {
          const oldPreset = getProviderTemplate(channel.name)
            ?? (trackedSourcePresetId ? getProviderTemplate(trackedSourcePresetId) : undefined);
          if (matchesProviderDefaultBaseUrl(updated.baseUrl, oldPreset)) {
            updated.baseUrl = newPreset.baseUrl;
          }
          updated.protocol = newPreset.protocol;
          updated.apiSurface = 'chat_completions';
          if (matchesProviderDefaultModels(updated.models, oldPreset)) {
            updated.models = newPreset.placeholderModels;
          }
        }
      }

      return updated;
    }));
    if (currentChannel) {
      delete testNonceRef.current[currentChannel.id];
      setTestStates((previous) => omitChannelStateKey(previous, currentChannel.id));
    }
    if (currentChannel && field !== 'models' && field !== 'enabled') {
      delete discoveryNonceRef.current[currentChannel.id];
      setDiscoveryStates((previous) => omitChannelStateKey(previous, currentChannel.id));
    }
    if (currentChannel) {
      delete capabilityNonceRef.current[currentChannel.id];
      setCapabilityStates((previous) => {
        const current = previous[currentChannel.id];
        if (!current) {
          return previous;
        }
        return {
          ...previous,
          [currentChannel.id]: {
            ...current,
            status: 'idle',
            resolveText: undefined,
            resolveHint: undefined,
            results: {},
          },
        };
      });
    }
  };

  const removeChannel = (index: number) => {
    const removedChannelId = channels[index]?.id || '';
    setChannels((previous) => previous.filter((_, rowIndex) => rowIndex !== index));
    if (!removedChannelId) {
      return;
    }
    delete testNonceRef.current[removedChannelId];
    delete discoveryNonceRef.current[removedChannelId];
    delete capabilityNonceRef.current[removedChannelId];
    delete presetOriginByChannelIdRef.current[removedChannelId];
    setVisibleKeys((previous) => omitChannelStateKey(previous, removedChannelId));
    setTestStates((previous) => omitChannelStateKey(previous, removedChannelId));
    setDiscoveryStates((previous) => omitChannelStateKey(previous, removedChannelId));
    setCapabilityStates((previous) => omitChannelStateKey(previous, removedChannelId));
    setExpandedRows((previous) => omitChannelStateKey(previous, removedChannelId));
  };

  const addChannel = () => {
    const preset = getProviderTemplate(addPreset) || getProviderTemplate('custom');
    if (!preset) {
      return;
    }
    addChannelIdRef.current += 1;
    const newChannelId = `added:${addChannelIdRef.current}`;
    if (isKnownProviderTemplate(preset.channelId)) {
      presetOriginByChannelIdRef.current[newChannelId] = preset.channelId;
    }
    setChannels((previous) => {
      const existingNames = new Set(previous.map((channel) => channel.name));
      const baseName = addPreset === 'custom' ? 'custom' : addPreset;
      let nextName = baseName;
      let counter = 2;
      while (existingNames.has(nextName)) {
        nextName = `${baseName}${counter}`;
        counter += 1;
      }

      return [
        ...previous,
        {
          id: newChannelId,
          name: nextName,
          protocol: preset.protocol,
          apiSurface: 'chat_completions',
          baseUrl: preset.baseUrl,
          apiKey: '',
          models: preset.placeholderModels || '',
          enabled: true,
        },
      ];
    });
    setExpandedRows((prev) => ({ ...prev, [newChannelId]: true }));
    setIsCollapsed(false);
  };

  const validateAndBuildSaveItems = useCallback(():
    | {
        ok: true;
        items: Array<{ key: string; value: string }>;
        changedKeys: string[];
        sanitizedRuntimeConfig: RuntimeConfig;
      }
    | { ok: false } => {
    const hasInvalidName = channels.some((channel) => {
      const trimmed = channel.name.trim();
      return !trimmed || !/^[a-z0-9_]+$/i.test(trimmed);
    });
    if (hasInvalidName) {
      setIsCollapsed(false);
      setSaveMessage({ type: 'local-error', key: 'validationEmptyChannelName' });
      return { ok: false };
    }

    const seenChannelNames = new Set<string>();
    const hasDuplicateName = channels.some((channel) => {
      const normalized = channel.name.trim().toLowerCase();
      if (seenChannelNames.has(normalized)) {
        return true;
      }
      seenChannelNames.add(normalized);
      return false;
    });
    if (hasDuplicateName) {
      setIsCollapsed(false);
      setSaveMessage({ type: 'local-error', key: 'validationDuplicateChannelName' });
      return { ok: false };
    }

    if (managesRuntimeConfig) {
      const mixedPrimary = runtimeConfig.primaryModel
        && getRouteProvenance(routeProvenanceMap, runtimeConfig.primaryModel)?.hasHermes
        && getRouteProvenance(routeProvenanceMap, runtimeConfig.primaryModel)?.hasNonHermes;
      const mixedFallback = runtimeConfig.fallbackModels.find((model) => {
        const origin = getRouteProvenance(routeProvenanceMap, model);
        return origin?.hasHermes && origin.hasNonHermes;
      });
      if (mixedPrimary || mixedFallback) {
        setIsCollapsed(false);
        setSaveMessage({ type: 'local-error', key: 'validationMixedHermesRoute' });
        return { ok: false };
      }

      const nonCanonicalRouteAlias = (
        hasCanonicalRouteAliasMismatch(runtimeConfig.primaryModel, availableModels)
        || hasCanonicalRouteAliasMismatch(runtimeConfig.agentPrimaryModel, agentSafeModels)
        || hasCanonicalRouteAliasMismatch(runtimeConfig.visionModel, visionSafeModels)
        || runtimeConfig.fallbackModels.some((model) => hasCanonicalRouteAliasMismatch(model, availableModels))
      );
      if (nonCanonicalRouteAlias) {
        setIsCollapsed(false);
        setSaveMessage({ type: 'local-error', key: 'validationNonCanonicalRouteAlias' });
        return { ok: false };
      }
    }

    const runtimeConfigForSave = managesRuntimeConfig
      ? sanitizeRuntimeConfigForSave(runtimeConfig, availableModels, agentSafeModels, visionSafeModels, savedItemMap)
      : runtimeConfig;

    if (managesRuntimeConfig) {
      const invalidPrimaryModel = runtimeConfigForSave.primaryModel
        && !isRuntimeModelAvailable(runtimeConfigForSave.primaryModel, availableModels, savedItemMap);
      if (invalidPrimaryModel) {
        setIsCollapsed(false);
        setSaveMessage({ type: 'local-error', key: 'validationInvalidPrimaryModel' });
        return { ok: false };
      }

      const invalidAgentPrimaryModel = runtimeConfigForSave.agentPrimaryModel
        && !isRuntimeModelAvailable(runtimeConfigForSave.agentPrimaryModel, agentSafeModels, savedItemMap);
      if (invalidAgentPrimaryModel) {
        setIsCollapsed(false);
        setSaveMessage({ type: 'local-error', key: 'validationInvalidAgentPrimaryModel' });
        return { ok: false };
      }

      const invalidFallbackModel = runtimeConfigForSave.fallbackModels.some(
        (model) => !isRuntimeModelAvailable(model, availableModels, savedItemMap),
      );
      if (invalidFallbackModel) {
        setIsCollapsed(false);
        setSaveMessage({ type: 'local-error', key: 'validationInvalidFallbackModel' });
        return { ok: false };
      }

      const invalidVisionModel = runtimeConfigForSave.visionModel
        && !isRuntimeModelAvailable(runtimeConfigForSave.visionModel, visionSafeModels, savedItemMap);
      if (invalidVisionModel) {
        setIsCollapsed(false);
        setSaveMessage({ type: 'local-error', key: 'validationInvalidVisionModel' });
        return { ok: false };
      }
    }

    const updateResult = buildFilteredChannelUpdateResult({
      channels,
      initialChannels,
      initialNames,
      initialItemSourceByKey,
      savedItemMap,
      runtimeConfig: runtimeConfigForSave,
      initialRuntimeConfig,
      managesRuntimeConfig,
    });
    return {
      ok: true,
      items: updateResult.items,
      changedKeys: updateResult.changedKeys,
      sanitizedRuntimeConfig: runtimeConfigForSave,
    };
  }, [
    agentSafeModels,
    availableModels,
    channels,
    initialChannels,
    initialItemSourceByKey,
    initialNames,
    initialRuntimeConfig,
    managesRuntimeConfig,
    routeProvenanceMap,
    runtimeConfig,
    savedItemMap,
    visionSafeModels,
  ]);

  useEffect(() => {
    if (!onRegisterActions) {
      return;
    }
    onRegisterActions({
      prepareSaveItems: () => {
        setSaveMessage(null);
        setSaveWarnings([]);
        const prepared = validateAndBuildSaveItems();
        if (!prepared.ok) {
          return { ok: false };
        }
        return { ok: true, items: prepared.items, changedKeys: prepared.changedKeys };
      },
    });
    return () => {
      onRegisterActions(null);
    };
  }, [onRegisterActions, validateAndBuildSaveItems]);

  const handleSave = async () => {
    if (busy || saveInFlightRef.current) {
      return;
    }
    const prepared = validateAndBuildSaveItems();
    if (!prepared.ok) {
      return;
    }
    const updateItems = prepared.items;

    saveInFlightRef.current = true;
    setIsSaving(true);
    setSaveMessage(null);
    setSaveWarnings([]);

    try {
      const response = await systemConfigApi.update({
        configVersion,
        maskToken,
        reloadNow: true,
        items: updateItems,
      });
      const responseWarnings = response.warnings || [];
      const resetAfterSave = updateItems.some((item) => (
        item.key.toUpperCase() === 'LLM_HERMES_API_KEY'
        || (item.key.toUpperCase() === 'MODELFLARE_KEY' && !item.value.trim())
      ));
      if (mountedRef.current) {
        pendingSaveFeedbackFingerprintRef.current = {
          channels: JSON.stringify(parseChannelsFromItems(updateItems)),
          runtime: JSON.stringify(parseRuntimeConfigFromItems(updateItems)),
          resetAfterSave,
        };
        if (!runtimeConfigsAreEqual(prepared.sanitizedRuntimeConfig, runtimeConfig)) {
          setRuntimeConfig(prepared.sanitizedRuntimeConfig);
        }
      }
      // Still notify parent so unmounting mid-save (e.g., parent reload overlay) never leaves stale configVersion/items.
      await onSaved(updateItems);
      if (!mountedRef.current) {
        return;
      }
      if (resetAfterSave) {
        setChannels((currentChannels) => currentChannels.map((channel) => {
          const initialChannel = initialChannels.find((initial) => (
            initial.id === channel.id || initial.name.toLowerCase() === channel.name.toLowerCase()
          ));
          return initialChannel ? { ...channel, apiKey: initialChannel.apiKey } : channel;
        }));
        onDraftItemsChangeRef.current?.([]);
      }
      setSaveWarnings(responseWarnings);
      setSaveMessage({ type: 'success', key: managesRuntimeConfig ? 'saveSuccessAi' : 'saveSuccessChannels' });
    } catch (error: unknown) {
      if (!mountedRef.current) {
        return;
      }
      pendingSaveFeedbackFingerprintRef.current = null;
      setSaveWarnings([]);
      setSaveMessage({ type: 'error', rawError: error });
    } finally {
      saveInFlightRef.current = false;
      if (mountedRef.current) {
        setIsSaving(false);
      }
    }
  };

  const handleTest = async (channel: ChannelConfig) => {
    if (hasRuntimeOnlyMaskedHermesSecret(channel, maskToken, hasPersistedHermesSecret(channel))) {
      delete testNonceRef.current[channel.id];
      setTestStates((previous) => ({
        ...previous,
        [channel.id]: {
          status: 'error',
          resolveText: (locale) => locale.runtimeOnlyHermesSecretMessage,
        },
      }));
      return;
    }

    const requestId = testRequestIdRef.current + 1;
    testRequestIdRef.current = requestId;
    testNonceRef.current[channel.id] = requestId;
    const nonce = requestId;

    setTestStates((previous) => ({
      ...previous,
      [channel.id]: {
        status: 'loading',
        resolveText: (locale) => locale.testLoadingText,
      },
    }));

    try {
      const result = await systemConfigApi.testLLMChannel({
        name: channel.name,
        protocol: channel.protocol,
        apiSurface: channel.apiSurface as LLMApiSurface,
        baseUrl: channel.baseUrl,
        apiKey: channel.apiKey,
        models: splitModels(channel.models),
        enabled: channel.enabled,
        useSavedSecret: shouldUseSavedHermesSecret(channel, maskToken, hasPersistedHermesSecret(channel)),
      });

      if (!mountedRef.current || testNonceRef.current[channel.id] !== nonce) {
        return;
      }

      setTestStates((previous) => ({
        ...previous,
        [channel.id]: {
          status: result.success ? 'success' : 'error',
          resolveText: (locale) => (
            result.success
              ? locale.testSuccessText(result.resolvedModel, result.latencyMs)
              : buildLlmFailureText(result, locale)
          ),
          resolveHint: result.success
            ? undefined
            : (locale) => buildLlmTestHint(result, locale),
        },
      }));
    } catch (error: unknown) {
      if (!mountedRef.current || testNonceRef.current[channel.id] !== nonce) {
        return;
      }

      setTestStates((previous) => ({
        ...previous,
        [channel.id]: {
          status: 'error',
          resolveText: (locale, lang) => getParsedApiError(error, lang).message || locale.testFailureFallback,
        },
      }));
    }
  };

  const handleDiscoverModels = async (channel: ChannelConfig) => {
    if (hasRuntimeOnlyMaskedHermesSecret(channel, maskToken, hasPersistedHermesSecret(channel))) {
      delete discoveryNonceRef.current[channel.id];
      setDiscoveryStates((previous) => ({
        ...previous,
        [channel.id]: {
          status: 'error',
          resolveText: (locale) => locale.runtimeOnlyHermesSecretMessage,
          resolveHint: undefined,
          models: previous[channel.id]?.models || [],
        },
      }));
      return;
    }

    const requestId = discoveryRequestIdRef.current + 1;
    discoveryRequestIdRef.current = requestId;
    discoveryNonceRef.current[channel.id] = requestId;
    const nonce = requestId;

    setDiscoveryStates((previous) => ({
      ...previous,
      [channel.id]: {
        status: 'loading',
        resolveText: (locale) => locale.discoveryLoadingText,
        resolveHint: undefined,
        models: previous[channel.id]?.models || [],
      },
    }));

    try {
      const result = await systemConfigApi.discoverLLMChannelModels({
        name: channel.name,
        protocol: channel.protocol,
        baseUrl: channel.baseUrl,
        apiKey: channel.apiKey,
        models: splitModels(channel.models),
        useSavedSecret: shouldUseSavedHermesSecret(channel, maskToken, hasPersistedHermesSecret(channel)),
      });

      if (!mountedRef.current || discoveryNonceRef.current[channel.id] !== nonce) return;

      setDiscoveryStates((previous) => ({
        ...previous,
        [channel.id]: {
          status: result.success ? 'success' : 'error',
          resolveText: (locale) => (
            result.success
              ? locale.discoverySuccessText(result.models.length, result.latencyMs)
              : buildLlmFailureText(result, locale)
          ),
          resolveHint: result.success
            ? undefined
            : (locale) => getLlmTroubleshootingHint(result.errorCode, result.stage, locale, 'discovery', result.details),
          models: result.success ? result.models : (previous[channel.id]?.models || []),
        },
      }));
    } catch (error: unknown) {
      if (!mountedRef.current || discoveryNonceRef.current[channel.id] !== nonce) return;

      setDiscoveryStates((previous) => ({
        ...previous,
        [channel.id]: {
          status: 'error',
          resolveText: (locale, lang) => getParsedApiError(error, lang).message || locale.discoveryFailureFallback,
          resolveHint: undefined,
          models: previous[channel.id]?.models || [],
        },
      }));
    }
  };

  const toggleCapability = (channel: ChannelConfig, capability: LLMCapabilityCheck) => {
    setCapabilityStates((previous) => {
      const current = previous[channel.id] || { selected: [], status: 'idle', results: {} };
      const selected = current.selected.includes(capability)
        ? current.selected.filter((item) => item !== capability)
        : [...current.selected, capability];
      return {
        ...previous,
        [channel.id]: {
          ...current,
          selected,
          status: current.status === 'loading' ? current.status : 'idle',
          resolveText: current.status === 'loading' ? current.resolveText : undefined,
          resolveHint: current.status === 'loading' ? current.resolveHint : undefined,
          results: current.status === 'loading' ? current.results : {},
        },
      };
    });
  };

  const handleCapabilityCheck = async (channel: ChannelConfig) => {
    const selected = (capabilityStates[channel.id]?.selected || []).filter(
      (capability) => !isHermesChannel(channel) || capability === 'json',
    );
    if (selected.length === 0) return;

    if (hasRuntimeOnlyMaskedHermesSecret(channel, maskToken, hasPersistedHermesSecret(channel))) {
      delete capabilityNonceRef.current[channel.id];
      setCapabilityStates((previous) => ({
        ...previous,
        [channel.id]: {
          selected,
          status: 'error',
          resolveText: (locale) => locale.runtimeOnlyHermesSecretMessage,
          resolveHint: undefined,
          results: {},
        },
      }));
      return;
    }

    const requestId = capabilityRequestIdRef.current + 1;
    capabilityRequestIdRef.current = requestId;
    capabilityNonceRef.current[channel.id] = requestId;
    const nonce = requestId;

    setCapabilityStates((previous) => ({
      ...previous,
      [channel.id]: {
        selected,
        status: 'loading',
        resolveText: (locale) => locale.capabilityCheckingText,
        resolveHint: undefined,
        results: {},
      },
    }));

    try {
      const result = await systemConfigApi.testLLMChannel({
        name: channel.name,
        protocol: channel.protocol,
        apiSurface: channel.apiSurface as LLMApiSurface,
        baseUrl: channel.baseUrl,
        apiKey: channel.apiKey,
        models: splitModels(channel.models),
        enabled: channel.enabled,
        capabilityChecks: selected,
        useSavedSecret: shouldUseSavedHermesSecret(channel, maskToken, hasPersistedHermesSecret(channel)),
      });

      if (!mountedRef.current || capabilityNonceRef.current[channel.id] !== nonce) return;

      const capabilityResults = result.capabilityResults || {};
      const hasFailure = Object.values(capabilityResults).some((item) => item?.status === 'failed');
      const hasSkipped = Object.values(capabilityResults).some((item) => item?.status === 'skipped');
      setCapabilityStates((previous) => ({
        ...previous,
        [channel.id]: {
          selected,
          status: hasFailure || hasSkipped || !result.success ? 'error' : 'success',
          resolveText: (locale) => (
            Object.keys(capabilityResults).length > 0
              ? summarizeCapabilityResults(capabilityResults, locale)
              : result.success
                ? locale.capabilityNoResultsText
                : buildLlmFailureText(result, locale)
          ),
          resolveHint: (locale) => (
            getFirstCapabilityHint(capabilityResults, locale)
            || (!result.success ? buildLlmTestHint(result, locale) : undefined)
          ),
          results: capabilityResults,
        },
      }));
    } catch (error: unknown) {
      if (!mountedRef.current || capabilityNonceRef.current[channel.id] !== nonce) return;

      setCapabilityStates((previous) => ({
        ...previous,
        [channel.id]: {
          selected,
          status: 'error',
          resolveText: (locale, lang) => getParsedApiError(error, lang).message || locale.capabilityFailureFallback,
          resolveHint: undefined,
          results: {},
        },
      }));
    }
  };

  const toggleKeyVisibility = (channelId: string, nextVisible: boolean) => {
    setVisibleKeys((previous) => ({ ...previous, [channelId]: nextVisible }));
  };

  const toggleExpand = (channelId: string) => {
    setExpandedRows((previous) => ({ ...previous, [channelId]: !previous[channelId] }));
  };

  const setPrimaryModel = (value: string) => {
    setRuntimeConfig((previous) => ({
      ...previous,
      primaryModel: value,
      fallbackModels: previous.fallbackModels.filter((model) => model !== value),
    }));
  };

  const toggleFallbackModel = (model: string) => {
    setRuntimeConfig((previous) => {
      const alreadySelected = previous.fallbackModels.includes(model);
      return {
        ...previous,
        fallbackModels: alreadySelected
          ? previous.fallbackModels.filter((item) => item !== model)
          : [...previous.fallbackModels, model],
      };
    });
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        className="flex w-full items-center justify-between rounded-[1.35rem] border border-[var(--settings-border)] bg-[var(--settings-surface)] px-5 py-4 text-left shadow-soft-card transition-[background-color,border-color,box-shadow] duration-200 hover:border-[var(--settings-border-strong)] hover:bg-[var(--settings-surface-hover)]"
        onClick={() => setIsCollapsed((previous) => !previous)}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-foreground">{text.headerTitle}</h3>
            <Badge variant="info" className="settings-accent-badge">{text.headerBadge}</Badge>
          </div>
          <p className="text-xs text-muted-text">
            {text.headerDesc}
          </p>
        </div>
        <span className="text-xs text-muted-text">{isCollapsed ? text.expandLabel : text.collapseLabel}</span>
      </button>

      {!isCollapsed ? (
        <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="rounded-[1.35rem] border border-[var(--settings-border)] bg-[var(--settings-surface)] p-4 shadow-soft-card">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-foreground">{text.quickAddTitle}</h4>
                <p className="mt-1 text-xs text-secondary-text">{text.quickAddDesc}</p>
              </div>
              <Badge variant="default" className="border-[var(--settings-border)] bg-[var(--settings-surface-hover)] text-muted-text">{text.channelCountBadge(channels.length)}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="settings-primary" className="whitespace-nowrap" disabled={busy} onClick={addChannel}>
                {text.addChannelButton}
              </Button>
              <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:flex-1">
                <Select
                  value={addPreset}
                  onChange={setAddPreset}
                  options={LLM_PROVIDER_TEMPLATES.map((preset) => ({
                    value: preset.channelId,
                    label: getProviderTemplateLabel(preset, language),
                  }))}
                  disabled={busy}
                  placeholder={text.selectProviderPlaceholder}
                  className="min-w-0 flex-1"
                />
                {registration ? (
                  <a
                    href={registration.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="settings-button-secondary inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-xl border px-3 text-sm font-medium transition-all duration-200 hover:translate-y-[-1px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan/15"
                  >
                    {registration.label}
                  </a>
                ) : null}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-text">{text.channelListTitle}</span>
              {channels.length > 0 ? (
                <span className="text-[10px] text-muted-text">{text.enabledChannelsSummary(channels.filter((c) => c.enabled).length, channels.length)}</span>
              ) : null}
            </div>

            {channels.length === 0 ? (
              <div className="settings-surface-overlay-muted rounded-[1.35rem] border border-dashed settings-border-strong px-4 py-10 text-center">
                <p className="text-sm font-medium text-secondary-text">{text.emptyChannelsTitle}</p>
                <p className="mt-1 text-xs text-muted-text">{text.emptyChannelsDesc}</p>
              </div>
            ) : channels.map((channel, index) => (
              <ChannelRow
                key={channel.id}
                channel={channel}
                index={index}
                busy={busy}
                visibleKey={Boolean(visibleKeys[channel.id])}
                expanded={Boolean(expandedRows[channel.id])}
                testState={testStates[channel.id]}
                discoveryState={discoveryStates[channel.id]}
                capabilityState={capabilityStates[channel.id]}
                modelProviderPrefixes={modelProviderPrefixSet}
                onUpdate={updateChannel}
                onRemove={removeChannel}
                onToggleExpand={toggleExpand}
                onToggleKeyVisibility={toggleKeyVisibility}
                onTest={(ch) => void handleTest(ch)}
                onDiscoverModels={(channel) => void handleDiscoverModels(channel)}
                onToggleCapability={toggleCapability}
                onCheckCapabilities={(channel) => void handleCapabilityCheck(channel)}
              />
            ))}
          </div>

          {managesRuntimeConfig ? (
            <div className="rounded-[1.35rem] border border-[var(--settings-border)] bg-[var(--settings-surface)] p-4 shadow-soft-card">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <span className="settings-accent-text text-xs font-medium uppercase tracking-wider">{text.runtimeSectionTitle}</span>
                  <p className="mt-1 text-[11px] text-muted-text">{text.runtimeSectionDesc}</p>
                </div>
                <Badge variant="default" className="border-[var(--settings-border)] bg-[var(--settings-surface-hover)] text-muted-text">{text.runtimeBadge}</Badge>
              </div>
              <div className="mb-4">
                <HelpLabel
                  label={text.temperatureLabel}
                  fieldKey="LLM_TEMPERATURE"
                  helpKey="settings.llm_channel.temperature"
                  examples={['LLM_TEMPERATURE=0.2', 'LLM_TEMPERATURE=0.7']}
                  compact
                />
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="0"
                    max="2"
                    step="0.1"
                    value={runtimeConfig.temperature}
                    disabled={busy}
                    onChange={(event) => setRuntimeConfig((previous) => ({ ...previous, temperature: event.target.value }))}
                    className="settings-input-checkbox h-1.5 flex-1 cursor-pointer rounded-full bg-border/60"
                  />
                  <span className="w-8 text-right text-sm text-secondary-text">{runtimeConfig.temperature}</span>
                </div>
                <p className="mt-1 text-[11px] text-secondary-text">
                  {text.temperatureDesc}
                </p>
              </div>

              {availableModels.length === 0 ? (
                <div className="rounded-xl border border-dashed settings-border-strong settings-surface-overlay-soft px-3 py-2 text-xs text-muted-text">
                  {text.noAvailableModelsNotice}
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <HelpLabel
                      htmlFor="runtime-primary-model"
                      label={text.primaryModelLabel}
                      fieldKey="LITELLM_MODEL"
                      helpKey="settings.llm_channel.primary_model"
                      examples={['LITELLM_MODEL=deepseek/deepseek-flash']}
                      compact
                    />
                    <Select
                      id="runtime-primary-model"
                      value={runtimeConfig.primaryModel}
                      onChange={setPrimaryModel}
                      options={buildModelOptions(availableModels, runtimeConfig.primaryModel, text.primaryModelAutoOption, text)}
                      disabled={busy}
                      placeholder=""
                    />
                  </div>

                  <div>
                    <HelpLabel
                      htmlFor="runtime-agent-primary-model"
                      label={text.agentPrimaryModelLabel}
                      fieldKey="AGENT_LITELLM_MODEL"
                      helpKey="settings.llm_channel.agent_primary_model"
                      examples={['AGENT_LITELLM_MODEL=deepseek/deepseek-v4-pro']}
                      compact
                    />
                    <Select
                      id="runtime-agent-primary-model"
                      value={runtimeConfig.agentPrimaryModel}
                      onChange={(value) => setRuntimeConfig((previous) => ({
                        ...previous,
                        agentPrimaryModel: normalizeAgentPrimaryModel(value),
                      }))}
                      options={buildModelOptions(
                        agentSafeModels,
                        agentSelectedModelForOptions,
                        text.agentPrimaryModelAutoOption,
                        text,
                      )}
                      disabled={busy}
                      placeholder=""
                    />
                  </div>

                  <div>
                    <HelpLabel
                      label={text.fallbackModelsLabel}
                      fieldKey="LITELLM_FALLBACK_MODELS"
                      helpKey="settings.llm_channel.fallback_models"
                      examples={['LITELLM_FALLBACK_MODELS=deepseek/deepseek-v4-pro,gemini/gemini-3.5-flash-lite']}
                      compact
                    />
                    <div className="space-y-2 rounded-xl border settings-border-strong settings-surface-overlay-soft p-3">
                      {availableModels.map((model) => (
                        <label key={model} className="flex items-center gap-2 text-sm text-secondary-text">
                          <input
                            type="checkbox"
                            checked={runtimeConfig.fallbackModels.includes(model)}
                            disabled={busy || model === runtimeConfig.primaryModel}
                            onChange={() => toggleFallbackModel(model)}
                            className="settings-input-checkbox h-4 w-4 rounded border-border/70 bg-base"
                          />
                          <span>{model}</span>
                        </label>
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] text-secondary-text">
                      {text.fallbackModelsDesc}
                    </p>
                  </div>

                  <div>
                    <HelpLabel
                      htmlFor="runtime-vision-model"
                      label={text.visionModelLabel}
                      fieldKey="VISION_MODEL"
                      helpKey="settings.llm_channel.vision_model"
                      examples={['VISION_MODEL=gemini/gemini-4-hydrogen']}
                      compact
                    />
                    <Select
                      id="runtime-vision-model"
                      value={runtimeConfig.visionModel}
                      onChange={(value) => setRuntimeConfig((previous) => ({ ...previous, visionModel: value }))}
                      options={buildModelOptions(
                        visionSafeModels,
                        visionSelectedModelForOptions,
                        text.visionModelAutoOption,
                        text,
                      )}
                      disabled={busy}
                      placeholder=""
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <InlineAlert
              variant="warning"
              message={text.yamlActiveNotice}
              className="rounded-[1.35rem] px-4 py-3 text-xs shadow-none"
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="settings-primary"
              glow
              disabled={busy || !hasChanges}
              onClick={() => void handleSave()}
            >
              {isSaving ? text.savingButton : managesRuntimeConfig ? text.saveAiConfigButton : text.saveChannelsButton}
            </Button>
            {!hasChanges ? <span className="text-xs text-muted-text">{text.noUnsavedChanges}</span> : null}
          </div>

          {saveMessage?.type === 'success' ? (
            <InlineAlert
              variant="success"
              message={text[saveMessage.key]}
              className="rounded-lg px-3 py-2 text-sm shadow-none"
            />
          ) : null}

          {saveWarnings.length > 0 ? (
            <InlineAlert
              variant="warning"
              title={text.saveWarningsTitle}
              message={(
                <div className="space-y-1">
                  {saveWarnings.map((warning) => (
                    <p key={warning}>{warning}</p>
                  ))}
                </div>
              )}
              className="rounded-lg px-3 py-2 text-sm shadow-none"
            />
          ) : null}

          {saveMessage?.type === 'local-error' ? (
            <InlineAlert
              variant="danger"
              message={text[saveMessage.key]}
              className="rounded-lg px-3 py-2 text-sm shadow-none"
            />
          ) : null}

          {saveMessage?.type === 'error' ? <ApiErrorAlert error={getParsedApiError(saveMessage.rawError, language)} /> : null}

          {!saveMessage && externalValidationIssues.length > 0 ? (
            <InlineAlert
              variant="danger"
              title={text.serverValidationIssuesTitle}
              message={(
                <div className="space-y-1">
                  {externalValidationIssues.map((issue, index) => (
                    <p key={`${issue.key}-${issue.code}-${index}`}>
                      {issue.key ? `${issue.key}: ${issue.message}` : issue.message}
                    </p>
                  ))}
                </div>
              )}
              className="rounded-lg px-3 py-2 text-sm shadow-none"
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

export type { LLMChannelEditorActions } from './llmChannelEditorParts';
