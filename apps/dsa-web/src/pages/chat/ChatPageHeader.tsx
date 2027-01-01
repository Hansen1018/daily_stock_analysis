import type React from 'react';
import { History } from 'lucide-react';
import { agentApi, type AgentStatusResponse, type SkillInfo } from '../../api/agent';
import { getParsedApiError } from '../../api/error';
import type { UiLanguage, UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { Message } from '../../stores/agentChatStore';
import { downloadSession, formatSessionForNotification } from '../../utils/chatExport';
import { Badge, Button, InlineAlert, Tooltip } from '../../components/common';

export interface ChatSendToast {
  type: 'success' | 'error';
  messageKey: 'chat.sendSuccessMessage' | 'chat.sendFailedMessage';
  rawMessage?: string;
}

export interface ChatPageHeaderProps {
  t: (key: UiTextKey, params?: UiTextParams) => string;
  language: UiLanguage;
  messages: Message[];
  skills: SkillInfo[];
  agentStatus: AgentStatusResponse | null;
  sending: boolean;
  setSending: React.Dispatch<React.SetStateAction<boolean>>;
  sendToast: ChatSendToast | null;
  setSendToast: React.Dispatch<React.SetStateAction<ChatSendToast | null>>;
  showSendFeedback: (nextToast: ChatSendToast, durationMs: number) => void;
  setSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export const ChatPageHeader: React.FC<ChatPageHeaderProps> = ({
  t,
  language,
  messages,
  skills,
  agentStatus,
  sending,
  setSending,
  sendToast,
  setSendToast,
  showSendFeedback,
  setSidebarOpen,
}) => (
        <header className="chat-v2-header mb-2 flex-shrink-0 space-y-2">
          <div className="mx-auto w-full max-w-[800px] px-4 md:px-0">
            <div className="flex items-start justify-between gap-2 sm:gap-4">
              <h1 className="flex flex-wrap items-center gap-2 text-[22px] font-bold text-foreground">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-border text-secondary-text transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring md:hidden"
                  aria-label={t('chat.historyTitle')}
                >
                  <History className="h-4 w-4" aria-hidden="true" />
                </button>
                <svg
                  className="hidden h-5 w-5 text-cyan sm:block"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
                  />
                </svg>
                <span className="whitespace-nowrap">{t('chat.title')}</span>
                {agentStatus ? (
                  <Badge
                    variant={agentStatus.errorCode === 'backend_removed' ? 'warning' : 'history'}
                    size="sm"
                  >
                    {t(agentStatus.errorCode === 'backend_removed' ? 'settings.agentBackendRemovedLabel' : 'chat.defaultBackendBadge')}
                  </Badge>
                ) : null}
              </h1>
            {messages.length > 0 && (
              <div className="flex flex-shrink-0 flex-wrap items-center justify-end gap-2">
                <Tooltip content={t('chat.exportSessionTooltip')}>
                  <span className="inline-flex">
                    <Button
                      variant="action-primary"
                      size="sm"
                      onClick={() => downloadSession(messages, language, skills)}
                      aria-label={t('chat.exportSessionTooltip')}
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                        />
                      </svg>
                      <span className="hidden sm:inline">{t('chat.exportSession')}</span>
                    </Button>
                  </span>
                </Tooltip>
                <Tooltip content={t('chat.sendNotificationTooltip')}>
                  <span className="inline-flex">
                    <Button
                      variant="action-primary"
                      size="sm"
                      disabled={sending}
                      onClick={async () => {
                        if (sending) return;
                        setSending(true);
                        setSendToast(null);
                        try {
                          const content = formatSessionForNotification(messages, language, skills);
                          await agentApi.sendChat(content);
                          showSendFeedback({ type: 'success', messageKey: 'chat.sendSuccessMessage' }, 3000);
                        } catch (err) {
                          const parsed = getParsedApiError(err);
                          showSendFeedback({
                            type: 'error',
                            messageKey: 'chat.sendFailedMessage',
                            rawMessage: parsed.message || undefined,
                          }, 5000);
                        } finally {
                          setSending(false);
                        }
                      }}
                      aria-label={t('chat.sendNotificationTooltip')}
                    >
                      {sending ? (
                        <svg
                          className="w-4 h-4 animate-spin"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                          />
                        </svg>
                      ) : (
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                          />
                        </svg>
                      )}
                      {t('chat.sendNotification')}
                    </Button>
                  </span>
                </Tooltip>
              </div>
            )}
            </div>
          </div>
          <p className="mx-auto w-full max-w-[800px] px-4 text-secondary-text text-sm md:px-0">
            {t('chat.introDefault')}
          </p>
          {sendToast ? (
            <div className="mx-auto w-full max-w-[800px] px-4 md:px-0">
              <InlineAlert
                variant={sendToast.type === 'success' ? 'success' : 'danger'}
                title={sendToast.type === 'success' ? t('chat.sendSuccessTitle') : t('chat.sendFailedTitle')}
                message={sendToast.rawMessage || t(sendToast.messageKey)}
                className="rounded-xl px-3 py-2 text-xs shadow-none"
              />
            </div>
          ) : null}
        </header>
);
