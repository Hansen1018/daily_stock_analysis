import { describe, expect, it } from 'vitest';
import {
  buildInitialItemSourceByKey,
  buildPresetOriginMap,
  type ChannelConfig,
} from '../llmChannelEditorParts';

describe('llmChannelEditorParts source helpers', () => {
  it('derives source availability per channel field', () => {
    const sources = buildInitialItemSourceByKey([
      { key: 'LLM_DEEPSEEK_API_KEY', value: 'secret', rawValueExists: true },
    ]);

    expect(sources.get('LLM_DEEPSEEK_API_KEY')).toBe(true);
  });

  it('maps known template channel names to preset origins', () => {
    const channel: ChannelConfig = {
      id: 'ch-1',
      name: 'modelflare',
      protocol: 'openai',
      apiSurface: '',
      baseUrl: '',
      apiKey: '',
      models: '',
      enabled: true,
    };
    expect(buildPresetOriginMap([channel])).toEqual({ 'ch-1': 'modelflare' });
    expect(buildPresetOriginMap([{ ...channel, id: 'ch-2', name: 'custom' }])).toEqual({});
  });
});
