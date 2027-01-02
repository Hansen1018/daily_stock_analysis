import type React from 'react';
import { getParsedApiError } from '../../api/error';
import type { UiLanguage } from '../../i18n/uiText';
import type { ConfigValidationIssue, LLMCapabilityCheck } from '../../types/systemConfig';
import { ApiErrorAlert, Badge, Button, InlineAlert, Select } from '../common';
import {
  ChannelRow,
  type ChannelCapabilityState,
  type ChannelConfig,
  type ChannelDiscoveryState,
  type ChannelTestState,
  type LocalValidationMessageKey,
  type SaveSuccessMessageKey,
} from './llmChannelEditorParts';
import type { LlmChannelEditorLocale } from './llmChannelEditorText';
import { LLM_PROVIDER_TEMPLATES, getProviderTemplateLabel } from './llmProviderTemplates';

export type LLMChannelEditorSaveMessage =
  | { type: 'success'; key: SaveSuccessMessageKey }
  | { type: 'error'; rawError: unknown }
  | { type: 'local-error'; key: LocalValidationMessageKey }
  | null;

export const LLMChannelEditorHeader: React.FC<{
  text: LlmChannelEditorLocale;
  isCollapsed: boolean;
  onToggle: () => void;
}> = ({ text, isCollapsed, onToggle }) => (
  <button
    type="button"
    className="flex w-full items-center justify-between rounded-[1.35rem] border border-[var(--settings-border)] bg-[var(--settings-surface)] px-5 py-4 text-left shadow-soft-card transition-[background-color,border-color,box-shadow] duration-200 hover:border-[var(--settings-border-strong)] hover:bg-[var(--settings-surface-hover)]"
    onClick={onToggle}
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
);

export const LLMChannelEditorQuickAdd: React.FC<{
  text: LlmChannelEditorLocale;
  channelsCount: number;
  busy: boolean;
  addChannel: () => void;
  addPreset: string;
  onAddPresetChange: (value: string) => void;
  language: UiLanguage;
  registration?: { label: string; url: string };
}> = ({
  text,
  channelsCount,
  busy,
  addChannel,
  addPreset,
  onAddPresetChange,
  language,
  registration,
}) => (
  <div className="rounded-[1.35rem] border border-[var(--settings-border)] bg-[var(--settings-surface)] p-4 shadow-soft-card">
    <div className="mb-3 flex items-center justify-between">
      <div>
        <h4 className="text-sm font-medium text-foreground">{text.quickAddTitle}</h4>
        <p className="mt-1 text-xs text-secondary-text">{text.quickAddDesc}</p>
      </div>
      <Badge variant="default" className="border-[var(--settings-border)] bg-[var(--settings-surface-hover)] text-muted-text">{text.channelCountBadge(channelsCount)}</Badge>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="settings-primary" className="whitespace-nowrap" disabled={busy} onClick={addChannel}>
        {text.addChannelButton}
      </Button>
      <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:flex-1">
        <Select
          value={addPreset}
          onChange={onAddPresetChange}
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
);

export const LLMChannelEditorChannelList: React.FC<{
  text: LlmChannelEditorLocale;
  channels: ChannelConfig[];
  busy: boolean;
  visibleKeys: Record<string, boolean>;
  expandedRows: Record<string, boolean>;
  testStates: Record<string, ChannelTestState>;
  discoveryStates: Record<string, ChannelDiscoveryState>;
  capabilityStates: Record<string, ChannelCapabilityState>;
  modelProviderPrefixSet: ReadonlySet<string>;
  updateChannel: (index: number, field: keyof ChannelConfig, value: string | boolean) => void;
  removeChannel: (index: number) => void;
  toggleExpand: (channelId: string) => void;
  toggleKeyVisibility: (channelId: string, nextVisible: boolean) => void;
  onTest: (channel: ChannelConfig) => void;
  onDiscoverModels: (channel: ChannelConfig) => void;
  toggleCapability: (channel: ChannelConfig, capability: LLMCapabilityCheck) => void;
  onCheckCapabilities: (channel: ChannelConfig) => void;
}> = ({
  text,
  channels,
  busy,
  visibleKeys,
  expandedRows,
  testStates,
  discoveryStates,
  capabilityStates,
  modelProviderPrefixSet,
  updateChannel,
  removeChannel,
  toggleExpand,
  toggleKeyVisibility,
  onTest,
  onDiscoverModels,
  toggleCapability,
  onCheckCapabilities,
}) => (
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
        onTest={onTest}
        onDiscoverModels={onDiscoverModels}
        onToggleCapability={toggleCapability}
        onCheckCapabilities={onCheckCapabilities}
      />
    ))}
  </div>
);

export const LLMChannelEditorSaveFeedback: React.FC<{
  text: LlmChannelEditorLocale;
  language: UiLanguage;
  saveMessage: LLMChannelEditorSaveMessage;
  saveWarnings: string[];
  externalValidationIssues: ConfigValidationIssue[];
}> = ({ text, language, saveMessage, saveWarnings, externalValidationIssues }) => (
  <>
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
  </>
);
