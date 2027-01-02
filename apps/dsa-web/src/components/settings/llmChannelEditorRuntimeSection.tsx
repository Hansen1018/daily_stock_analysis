import type React from 'react';
import { Badge, Select } from '../common';
import {
  buildModelOptions,
  HelpLabel,
  normalizeAgentPrimaryModel,
  type RuntimeConfig,
} from './llmChannelEditorParts';
import type { LlmChannelEditorLocale } from './llmChannelEditorText';

interface LLMChannelEditorRuntimeSectionProps {
  text: LlmChannelEditorLocale;
  runtimeConfig: RuntimeConfig;
  setRuntimeConfig: React.Dispatch<React.SetStateAction<RuntimeConfig>>;
  busy: boolean;
  availableModels: string[];
  agentSafeModels: string[];
  visionSafeModels: string[];
  agentSelectedModelForOptions: string;
  visionSelectedModelForOptions: string;
  setPrimaryModel: (value: string) => void;
  toggleFallbackModel: (model: string) => void;
}

export const LLMChannelEditorRuntimeSection: React.FC<LLMChannelEditorRuntimeSectionProps> = ({
  text,
  runtimeConfig,
  setRuntimeConfig,
  busy,
  availableModels,
  agentSafeModels,
  visionSafeModels,
  agentSelectedModelForOptions,
  visionSelectedModelForOptions,
  setPrimaryModel,
  toggleFallbackModel,
}) => {
  return (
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
  );
};
