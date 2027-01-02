/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import type { RunFlowEvent } from '../../types/runFlow';
import { AlertTriangle, GitBranch, ListFilter, OctagonAlert, XCircle } from 'lucide-react';



export interface RunFlowEventListProps {
  events: RunFlowEvent[];
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string) => void;
}



export type EventFilter = 'all' | 'important' | 'problems' | 'fallback' | 'cancelled';



export const FILTER_ICONS = {
  all: ListFilter,
  important: AlertTriangle,
  problems: OctagonAlert,
  fallback: GitBranch,
  cancelled: XCircle,
} as const;



export const eventText = (event: RunFlowEvent): string =>
  `${event.type} ${event.title} ${event.message || ''}`.toLowerCase();



export const matchesFilter = (event: RunFlowEvent, filter: EventFilter): boolean => {
  if (filter === 'all') return true;
  const text = eventText(event);
  if (filter === 'important') {
    return event.severity === 'warning'
      || event.severity === 'danger'
      || /fallback|retry|cancel|failed|error|timeout/.test(text);
  }
  if (filter === 'problems') {
    return event.severity === 'warning'
      || event.severity === 'danger'
      || /failed|error|timeout/.test(text);
  }
  if (filter === 'fallback') {
    return /fallback|retry|降级|重试/.test(text);
  }
  return /cancel|取消/.test(text);
};
