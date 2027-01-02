import {
  buildFilteredChannelUpdateResult,
  getRouteProvenance,
  hasCanonicalRouteAliasMismatch,
  isRuntimeModelAvailable,
  sanitizeRuntimeConfigForSave,
  type ChannelConfig,
  type LocalValidationMessageKey,
  type RouteProvenance,
  type RuntimeConfig,
} from './llmChannelEditorParts';

export interface ValidateChannelSaveParams {
  channels: ChannelConfig[];
  runtimeConfig: RuntimeConfig;
  managesRuntimeConfig: boolean;
  routeProvenanceMap: Map<string, RouteProvenance>;
  availableModels: string[];
  agentSafeModels: string[];
  visionSafeModels: string[];
  savedItemMap: Map<string, string>;
  initialChannels: ChannelConfig[];
  initialNames: string[];
  initialItemSourceByKey: Map<string, boolean>;
  initialRuntimeConfig: RuntimeConfig;
}

export type ValidateChannelSaveResult =
  | {
      ok: true;
      items: Array<{ key: string; value: string }>;
      changedKeys: string[];
      sanitizedRuntimeConfig: RuntimeConfig;
    }
  | { ok: false; key: LocalValidationMessageKey };

export function validateAndBuildChannelSave(
  params: ValidateChannelSaveParams,
): ValidateChannelSaveResult {
  const {
    channels,
    runtimeConfig,
    managesRuntimeConfig,
    routeProvenanceMap,
    availableModels,
    agentSafeModels,
    visionSafeModels,
    savedItemMap,
    initialChannels,
    initialNames,
    initialItemSourceByKey,
    initialRuntimeConfig,
  } = params;

  const hasInvalidName = channels.some((channel) => {
    const trimmed = channel.name.trim();
    return !trimmed || !/^[a-z0-9_]+$/i.test(trimmed);
  });
  if (hasInvalidName) {
    return { ok: false, key: 'validationEmptyChannelName' };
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
    return { ok: false, key: 'validationDuplicateChannelName' };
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
      return { ok: false, key: 'validationMixedHermesRoute' };
    }

    const nonCanonicalRouteAlias = (
      hasCanonicalRouteAliasMismatch(runtimeConfig.primaryModel, availableModels)
      || hasCanonicalRouteAliasMismatch(runtimeConfig.agentPrimaryModel, agentSafeModels)
      || hasCanonicalRouteAliasMismatch(runtimeConfig.visionModel, visionSafeModels)
      || runtimeConfig.fallbackModels.some((model) => hasCanonicalRouteAliasMismatch(model, availableModels))
    );
    if (nonCanonicalRouteAlias) {
      return { ok: false, key: 'validationNonCanonicalRouteAlias' };
    }
  }

  const runtimeConfigForSave = managesRuntimeConfig
    ? sanitizeRuntimeConfigForSave(runtimeConfig, availableModels, agentSafeModels, visionSafeModels, savedItemMap)
    : runtimeConfig;

  if (managesRuntimeConfig) {
    const invalidPrimaryModel = runtimeConfigForSave.primaryModel
      && !isRuntimeModelAvailable(runtimeConfigForSave.primaryModel, availableModels, savedItemMap);
    if (invalidPrimaryModel) {
      return { ok: false, key: 'validationInvalidPrimaryModel' };
    }

    const invalidAgentPrimaryModel = runtimeConfigForSave.agentPrimaryModel
      && !isRuntimeModelAvailable(runtimeConfigForSave.agentPrimaryModel, agentSafeModels, savedItemMap);
    if (invalidAgentPrimaryModel) {
      return { ok: false, key: 'validationInvalidAgentPrimaryModel' };
    }

    const invalidFallbackModel = runtimeConfigForSave.fallbackModels.some(
      (model) => !isRuntimeModelAvailable(model, availableModels, savedItemMap),
    );
    if (invalidFallbackModel) {
      return { ok: false, key: 'validationInvalidFallbackModel' };
    }

    const invalidVisionModel = runtimeConfigForSave.visionModel
      && !isRuntimeModelAvailable(runtimeConfigForSave.visionModel, visionSafeModels, savedItemMap);
    if (invalidVisionModel) {
      return { ok: false, key: 'validationInvalidVisionModel' };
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
}
