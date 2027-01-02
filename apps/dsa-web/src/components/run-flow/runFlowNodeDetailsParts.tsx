/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import type { RunFlowNode, RunFlowStatus } from '../../types/runFlow';
import { RUN_FLOW_STATUS_STYLE } from './utils';



export interface RunFlowNodeDetailsProps {
  node?: RunFlowNode | null;
  isExpanded?: boolean;
  onToggleExpanded?: (nodeId: string) => void;
  onClose?: () => void;
}



export interface DetailItem {
  id?: string;
  label?: string;
  provider?: string | null;
  status?: string;
  durationMs?: number | null;
  recordCount?: number | null;
  startedAt?: string | null;
  endedAt?: string | null;
  message?: string | null;
}



export const ALWAYS_HIDDEN_METADATA_KEYS = new Set([
  'attempts',
  'context_blocks',
  'topologyGroup',
  'expanded',
  'counts',
  'dataQuality',
  'packVersion',
]);


export const TOPOLOGY_SUMMARY_METADATA_KEYS = new Set([
  'data_type',
  'dataType',
  'provider_chain',
  'providerChain',
  'success_count',
  'successCount',
  'failed_count',
  'failedCount',
  'fallback_count',
  'fallbackCount',
  'retry_count',
  'retryCount',
  'context_status_counts',
  'contextStatusCounts',
]);



export type DetailRow = [string, string];



export interface DataQualityMetadata {
  overallScore?: number;
  level?: string;
  blockScores?: Record<string, number>;
}



export const readDetailItems = (node: RunFlowNode, key: string): DetailItem[] => {
  const value = node.metadata?.[key];
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is DetailItem => Boolean(item) && typeof item === 'object');
};



export const readNumberRecord = (value: unknown): Record<string, number> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.entries(value as Record<string, unknown>).reduce<Record<string, number>>((items, [key, item]) => {
    if (typeof item === 'number' && Number.isFinite(item)) {
      items[key] = item;
    }
    return items;
  }, {});
};



export const readDataQuality = (value: unknown): DataQualityMetadata | null => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  return {
    overallScore: typeof raw.overallScore === 'number' ? raw.overallScore : undefined,
    level: typeof raw.level === 'string' ? raw.level : undefined,
    blockScores: readNumberRecord(raw.blockScores),
  };
};



export const shouldHideMetadataKey = (node: RunFlowNode, key: string): boolean => (
  ALWAYS_HIDDEN_METADATA_KEYS.has(key)
  || (Boolean(node.metadata?.topologyGroup) && TOPOLOGY_SUMMARY_METADATA_KEYS.has(key))
);



export const isRunFlowStatus = (value: unknown): value is RunFlowStatus => (
  typeof value === 'string' && value in RUN_FLOW_STATUS_STYLE
);



export const hasFiniteNumber = (value: unknown): value is number => (
  typeof value === 'number' && Number.isFinite(value)
);



export const isContextPackNode = (node: RunFlowNode): boolean => (
  node.id === 'context_pack' || node.metadata?.topologyGroup === 'context_pack'
);
