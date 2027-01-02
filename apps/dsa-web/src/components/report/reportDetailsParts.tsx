import type { ReportDetails as ReportDetailsType, ReportLanguage } from '../../types/analysis';



export interface ReportDetailsProps {
  details?: ReportDetailsType;
  recordId?: number;  // 分析历史记录主键 ID
  language?: ReportLanguage;
}



export type JsonPanel = 'raw' | 'snapshot';


export type CopyStatus = 'idle' | 'copied' | 'failed';


export type PanelCopyEntry = { key: string; status: CopyStatus };


export type PanelCopyState = Record<JsonPanel, PanelCopyEntry>;



export const createIdleCopyState = (): PanelCopyState => ({
  raw: { key: '', status: 'idle' },
  snapshot: { key: '', status: 'idle' },
});



export function clearPanelResetTimers(timers: Partial<Record<JsonPanel, number>>): void {
  (Object.keys(timers) as JsonPanel[]).forEach((panel) => {
    const timerId = timers[panel];
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      delete timers[panel];
    }
  });
}



export function serializeDetailValue(value: unknown): string {
  if (value === undefined || value === null) {
    return '';
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
