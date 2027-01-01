import type React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ChatSessionItem } from '../../api/agent';
import type { UiLanguage, UiTextKey, UiTextParams } from '../../i18n/uiText';
import { DashboardStateBlock } from '../../components/dashboard';
import { ScrollArea } from '../../components/common';
import { cn } from '../../utils/cn';

interface ChatSessionSidebarProps {
  collapsed: boolean;
  sessions: ChatSessionItem[];
  sessionsLoading: boolean;
  sessionId: string | null;
  language: UiLanguage;
  t: (key: UiTextKey, params?: UiTextParams) => string;
  onStartNewChat: () => void;
  onToggleCollapsed: () => void;
  onSwitchSession: (targetSessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
}

export const ChatSessionSidebar: React.FC<ChatSessionSidebarProps> = ({
  collapsed,
  sessions,
  sessionsLoading,
  sessionId,
  language,
  t,
  onStartNewChat,
  onToggleCollapsed,
  onSwitchSession,
  onDeleteSession,
}) => (
  <>
    <div
      className={cn(
        'flex shrink-0 border-b border-border',
        collapsed
          ? 'flex-col items-center gap-1 px-1 py-2'
          : 'items-center justify-between gap-2 px-2 py-2.5',
      )}
    >
      {!collapsed ? (
        <h2 className="text-[12px] font-medium text-muted-foreground">
          {t('chat.historyTitle')}
        </h2>
      ) : null}
      <div className={cn('flex items-center gap-1', collapsed ? 'flex-col' : '')}>
        <button
          type="button"
          onClick={onStartNewChat}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
          aria-label={t('chat.newChatAria')}
        >
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
        </button>
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-border text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
          aria-label={collapsed ? t('chat.expandSessionList') : t('chat.collapseSessionList')}
          aria-expanded={!collapsed}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
    {!collapsed ? (
      <ScrollArea testId="chat-session-list-scroll" viewportClassName="p-2">
      {sessionsLoading ? (
        <DashboardStateBlock
          loading
          compact
          title={t('chat.loadingSessions')}
          className="rounded-lg border border-dashed border-border/70 bg-transparent"
        />
      ) : sessions.length === 0 ? (
        <DashboardStateBlock
          compact
          title={t('chat.noSessionsTitle')}
          description={t('chat.noSessionsDescription')}
          className="rounded-lg border border-dashed border-border/70 bg-transparent"
        />
      ) : (
        <div className="space-y-1">
          {sessions.map((s) => (
            <div key={s.session_id} className="session-item-row">
              <button
                type="button"
                onClick={() => onSwitchSession(s.session_id)}
                className={`session-item ${s.session_id === sessionId ? 'active' : ''}`}
                aria-label={t('chat.switchSessionAria', { title: s.title })}
                aria-current={s.session_id === sessionId ? 'page' : undefined}
              >
                <div className="indicator" />
                <div className="content">
                  <span className="title">{s.title}</span>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className="meta">
                      {s.message_count === 1 ? t('chat.messageCountSingle') : t('chat.messageCount', { count: s.message_count })}
                    </span>
                    {s.last_active && (
                      <>
                        <span className="separator" />
                        <span className="meta">
                          {new Date(s.last_active).toLocaleDateString(language === 'en' ? 'en-US' : 'zh-CN', { month: 'short', day: 'numeric' })}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </button>
              <button
                type="button"
                className="delete-btn"
                onClick={() => onDeleteSession(s.session_id)}
                aria-label={t('chat.deleteSessionAria', { title: s.title })}
              >
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
      </ScrollArea>
    ) : null}
  </>
);
