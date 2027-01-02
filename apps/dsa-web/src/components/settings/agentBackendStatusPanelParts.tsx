/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import type { AgentBackendStatusResponse, SystemConfigUpdateItem } from '../../types/systemConfig';
import { CheckCircle2, CircleAlert, CircleDashed } from 'lucide-react';



export interface AgentBackendStatusPanelProps {
  items: SystemConfigUpdateItem[];
  maskToken: string;
  selectedBackend: string;
  disabled?: boolean;
  onEnableAgentMode: () => void;
}



export function backendLabel(backendId: string, t: ReturnType<typeof useUiLanguage>['t']): string {
  return backendId === 'codex_app_server'
    ? t('settings.agentBackendRemovedLabel')
    : t('settings.agentBackendDefaultLabel');
}



export function statusMessage(status: AgentBackendStatusResponse, t: ReturnType<typeof useUiLanguage>['t']): string {
  if (status.available) return t('settings.agentBackendCanTryDescription');
  if (status.errorCode === 'backend_removed') return t('settings.agentBackendRemoved');
  if (status.errorCode === 'agent_mode_disabled') return t('settings.agentBackendModeDisabled');
  if (status.errorCode === 'capability_unsupported' && status.message === 'no_agent_primary') {
    return t('chat.defaultUnavailableMessage');
  }
  return status.message || t('settings.agentBackendUnavailableDescription');
}



export function StatusIcon({ status }: { status: AgentBackendStatusResponse }) {
  if (status.available) {
    return <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />;
  }
  if (status.errorCode) {
    return <CircleAlert className="h-4 w-4 text-warning" aria-hidden="true" />;
  }
  return <CircleDashed className="h-4 w-4 text-muted-text" aria-hidden="true" />;
}
