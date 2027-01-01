import type React from 'react';
import type { UiTextKey, UiTextParams } from '../../i18n/uiText';
import { EmptyState } from '../../components/common';
import { Button } from '../../components/ui/button';
import type { QuickQuestion } from './chatText';

interface ChatEmptyStateProps {
  t: (key: UiTextKey, params?: UiTextParams) => string;
  quickQuestions: QuickQuestion[];
  onQuickQuestion: (question: QuickQuestion) => void;
  agentAvailable: boolean;
}

export const ChatEmptyState: React.FC<ChatEmptyStateProps> = ({
  t,
  quickQuestions,
  onQuickQuestion,
  agentAvailable,
}) => (
  <div className="flex h-full items-start justify-center pt-4 md:pt-10">
    <EmptyState
      framed={false}
      title={t('chat.startTitle')}
      titleClassName="text-[20px] font-semibold text-foreground max-md:text-[18px]"
      description={t('chat.emptyDescriptionDefault')}
      className="max-w-[800px]"
      icon={(
        <svg
          className="h-8 w-8"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
          />
        </svg>
      )}
      action={(
        <div className="chat-v2-actions mx-auto grid w-full max-w-[640px] grid-cols-1 gap-2 md:grid-cols-2">
          {quickQuestions.map((q, i) => (
            <Button
              key={i}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onQuickQuestion(q)}
              disabled={!agentAvailable}
              className="h-auto rounded-full border-border bg-card/70 px-3 py-1.5 text-sm text-secondary-text hover:text-foreground disabled:opacity-60"
            >
              {q.label}
            </Button>
          ))}
        </div>
      )}
    />
  </div>
);
