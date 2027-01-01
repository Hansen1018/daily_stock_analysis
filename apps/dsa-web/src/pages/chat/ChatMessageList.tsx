import type React from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import type { Message, ProgressStep } from '../../stores/agentChatStore';
import type { getReportText } from '../../utils/reportLanguage';
import { cn } from '../../utils/cn';
import { Badge, ScrollArea } from '../../components/common';
import { Button as UiButton } from '../../components/ui/button';
import { ChatEmptyState } from './ChatEmptyState';
import { ChatThinkingBlock } from './ChatThinkingBlock';
import type { QuickQuestion } from './chatText';

export interface ChatMessageListProps {
  t: (key: UiTextKey, params?: UiTextParams) => string;
  text: ReturnType<typeof getReportText>;
  messages: Message[];
  loading: boolean;
  progressSteps: ProgressStep[];
  quickQuestions: QuickQuestion[];
  handleQuickQuestion: (question: QuickQuestion) => void;
  agentAvailable: boolean;
  getMessageSkillLabel: (msg: Message) => string;
  expandedThinking: Set<string>;
  toggleThinking: (msgId: string) => void;
  copyStatusByMessage: Record<string, 'copied' | 'failed'>;
  copyMessageToClipboard: (msgId: string, content: string) => Promise<void>;
  downloadMessageAsMarkdown: (msg: Message) => void;
  getCurrentStage: (steps: ProgressStep[]) => string;
  messagesViewportRef: React.RefObject<HTMLDivElement | null>;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  handleMessagesScroll: () => void;
  showJumpToBottom: boolean;
  requestScrollToBottom: (behavior?: ScrollBehavior) => void;
  scrollToBottom: (behavior?: ScrollBehavior) => void;
  hasNewMessagesBelow: boolean;
}

export const ChatMessageList: React.FC<ChatMessageListProps> = ({
  t,
  text,
  messages,
  loading,
  progressSteps,
  quickQuestions,
  handleQuickQuestion,
  agentAvailable,
  getMessageSkillLabel,
  expandedThinking,
  toggleThinking,
  copyStatusByMessage,
  copyMessageToClipboard,
  downloadMessageAsMarkdown,
  getCurrentStage,
  messagesViewportRef,
  messagesEndRef,
  handleMessagesScroll,
  showJumpToBottom,
  requestScrollToBottom,
  scrollToBottom,
  hasNewMessagesBelow,
}) => (
          <div
            className="relative flex min-h-0 flex-1 flex-col overflow-hidden"
            data-testid="chat-message-region"
          >
            <ScrollArea
              className="relative z-10 flex-1"
              viewportRef={messagesViewportRef}
              onScroll={handleMessagesScroll}
              viewportClassName="chat-v2-message-scroll space-y-6 py-4"
              testId="chat-message-scroll"
            >
            {messages.length === 0 && !loading ? (
              <ChatEmptyState
                t={t}
                quickQuestions={quickQuestions}
                onQuickQuestion={handleQuickQuestion}
                agentAvailable={agentAvailable}
              />
            ) : (
              messages.map((msg) => {
                const skillLabel = getMessageSkillLabel(msg);
                return (
                <div
                  key={msg.id}
                  className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold shadow-sm transition-all',
                      msg.role === 'user' ? 'chat-avatar-user' : 'chat-avatar-ai'
                    )}
                  >
                    {msg.role === 'user' ? 'U' : 'AI'}
                  </div>
                  <div
                    className={cn(
                      'group/message min-w-0 w-fit max-w-[min(100%,48rem)] overflow-hidden px-5 py-3.5 transition-colors',
                      msg.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-ai'
                    )}
                  >
                    {msg.role === 'assistant' && (skillLabel || msg.backend) && (
                      <div className="mb-2 flex flex-wrap gap-2">
                        {skillLabel ? <Badge variant="info" className="chat-skill-badge shadow-none" aria-label={t('chat.skillBadgeAria', { skills: skillLabel })}>
                          <svg
                            className="w-3 h-3"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M13 10V3L4 14h7v7l9-11h-7z"
                            />
                          </svg>
                          {skillLabel}
                        </Badge> : null}
                        {msg.backend ? (
                          <Badge variant={msg.backend === 'codex_app_server' ? 'warning' : 'history'} size="sm">
                            {t(msg.backend === 'codex_app_server' ? 'chat.historicalCodexBackendBadge' : 'chat.defaultBackendBadge')}
                          </Badge>
                        ) : null}
                      </div>
                    )}
                    {msg.role === 'assistant' && (
                      <ChatThinkingBlock
                        message={msg}
                        expanded={expandedThinking.has(msg.id)}
                        onToggle={() => toggleThinking(msg.id)}
                        t={t}
                      />
                    )}
                    {msg.role === 'assistant' ? (() => {
                      const copyStatus = copyStatusByMessage[msg.id];
                      const copyLabel =
                        copyStatus === 'copied'
                          ? text.copied
                          : copyStatus === 'failed'
                            ? text.copyFailed
                            : text.copy;
                      return (
                      <div className="relative">
                        <div className="chat-message-actions">
                          <UiButton
                            variant="ghost"
                            size="xs"
                            onClick={() => copyMessageToClipboard(msg.id, msg.content)}
                            aria-label={copyLabel}
                            className="h-[1.625rem] rounded-md px-2.5 text-xs text-[var(--home-action-ai-text)]"
                          >
                            {copyLabel}
                          </UiButton>
                          <UiButton
                            variant="ghost"
                            size="xs"
                            onClick={() => downloadMessageAsMarkdown(msg)}
                            aria-label={t('chat.exportMessageAria')}
                            className="h-[1.625rem] rounded-md px-2.5 text-xs text-[var(--home-action-ai-text)]"
                          >
                            {t('chat.exportMessage')}
                          </UiButton>
                        </div>
                        <div className="chat-prose pr-20 sm:pr-24">
                          <Markdown remarkPlugins={[remarkGfm]}>
                            {msg.content}
                          </Markdown>
                        </div>
                      </div>
                      );
                    })() : (
                      msg.content
                        .split('\n')
                        .map((line, i) => (
                          <p
                            key={i}
                            className="mb-1 last:mb-0 leading-relaxed"
                          >
                            {line || '\u00A0'}
                          </p>
                        ))
                    )}
                  </div>
                </div>
                );
              })
            )}

            {loading && (
              <div className="flex gap-4">
                <div className="w-8 h-8 rounded-full bg-elevated text-foreground flex items-center justify-center flex-shrink-0 text-xs font-bold">
                  AI
                </div>
                <div className="min-w-[200px] max-w-[min(100%,48rem)] overflow-hidden rounded-2xl rounded-tl-sm border border-white/6 bg-card/72 px-5 py-4">
                  <div className="flex items-center gap-2.5 text-sm text-secondary-text">
                    <div className="relative w-4 h-4 flex-shrink-0">
                      <div className="absolute inset-0 rounded-full border-2 border-cyan/20" />
                      <div className="absolute inset-0 rounded-full border-2 border-cyan border-t-transparent animate-spin" />
                    </div>
                    <span className="text-secondary-text">
                      {getCurrentStage(progressSteps)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
            </ScrollArea>

            {showJumpToBottom && (
              <div
                className="pointer-events-none absolute bottom-3 right-4 z-30 md:bottom-4 md:right-6"
                data-testid="chat-jump-bottom-anchor"
              >
                <UiButton
                  variant="outline"
                  size="xs"
                  className="pointer-events-auto h-[1.625rem] rounded-md px-2.5 text-xs shadow-soft-card"
                  onClick={() => {
                    requestScrollToBottom('smooth');
                    scrollToBottom('smooth');
                  }}
                  aria-label={t(hasNewMessagesBelow ? 'chat.jumpLatestAria' : 'chat.jumpToBottom')}
                >
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 14l-7 7m0 0l-7-7m7 7V3"
                    />
                  </svg>
                  {t(hasNewMessagesBelow ? 'chat.jumpLatest' : 'chat.jumpToBottom')}
                </UiButton>
              </div>
            )}
          </div>
);
