import type React from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import type { ParsedApiError } from '../../api/error';
import type { ActiveStockContext, SkillInfo } from '../../api/agent';
import type { UiLanguage, UiTextKey, UiTextParams } from '../../i18n/uiText';
import { BUILTIN_STRATEGY_CATEGORIES, STRATEGY_CATEGORY_LABELS, type StrategyCategoryId } from '../../locales/strategyText';
import { cn } from '../../utils/cn';
import { ApiErrorAlert, Button, InlineAlert } from '../../components/common';
import { Checkbox } from '../../components/ui/checkbox';

export interface ChatComposerProps {
  t: (key: UiTextKey, params?: UiTextParams) => string;
  language: UiLanguage;
  chatError: ParsedApiError | null;
  navigate: NavigateFunction;
  refreshSession: () => Promise<void>;
  terminalStatus: 'timeout' | null;
  agentUnavailableError: ParsedApiError | null;
  loadAgentStatus: () => Promise<void>;
  agentStatusError: string | null;
  agentStatusChecking: boolean;
  isFollowUpContextLoading: boolean;
  skills: SkillInfo[];
  mobileSkillPickerOpen: boolean;
  setMobileSkillPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  selectedSkillSummary: string;
  localizedSkills: SkillInfo[];
  skillCategoryCounts: Record<StrategyCategoryId, number>;
  activeSkillCategory: StrategyCategoryId;
  setActiveSkillCategory: React.Dispatch<React.SetStateAction<StrategyCategoryId>>;
  selectedSkillIds: string[];
  setSelectedSkillIds: (skillIds: string[]) => void;
  visibleLocalizedSkills: SkillInfo[];
  selectedSkillIdSet: Set<string>;
  skillLimitReached: boolean;
  setShowSkillDesc: React.Dispatch<React.SetStateAction<string | null>>;
  toggleSkillSelection: (skillId: string) => void;
  showSkillDesc: string | null;
  activeStockContext: ActiveStockContext | null;
  stateContract: 'unbound' | 'authoritative' | 'legacy';
  activeStockCode: string | null;
  isWatchlistActioning: boolean;
  stockIndexLoading: boolean;
  handleToggleWatchlist: (stockCode: string) => Promise<void>;
  stockInWatchlist: (stockCode: string) => boolean;
  watchlistMessage: { key: 'chat.watchlistAdded' | 'chat.watchlistRemoved' | 'chat.watchlistActionFailed'; code?: string } | null;
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  handleKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  handleSend: (overrideMessage?: string, overrideSkillIds?: string[], overrideStockContext?: ActiveStockContext) => Promise<void>;
  loading: boolean;
  agentAvailable: boolean;
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  t,
  language,
  chatError,
  navigate,
  refreshSession,
  terminalStatus,
  agentUnavailableError,
  loadAgentStatus,
  agentStatusError,
  agentStatusChecking,
  isFollowUpContextLoading,
  skills,
  mobileSkillPickerOpen,
  setMobileSkillPickerOpen,
  selectedSkillSummary,
  localizedSkills,
  skillCategoryCounts,
  activeSkillCategory,
  setActiveSkillCategory,
  selectedSkillIds,
  setSelectedSkillIds,
  visibleLocalizedSkills,
  selectedSkillIdSet,
  skillLimitReached,
  setShowSkillDesc,
  toggleSkillSelection,
  showSkillDesc,
  activeStockContext,
  stateContract,
  activeStockCode,
  isWatchlistActioning,
  stockIndexLoading,
  handleToggleWatchlist,
  stockInWatchlist,
  watchlistMessage,
  input,
  setInput,
  handleKeyDown,
  handleSend,
  loading,
  agentAvailable,
}) => (
          <div
            className="chat-v2-input-region sticky bottom-0 z-20 shrink-0 bg-transparent px-0 pb-3 pt-2"
            data-testid="chat-input-region"
          >
            <div className="chat-v2-input-inner mx-auto w-full max-w-[800px] space-y-3 px-4 md:px-0">
              {chatError ? <ApiErrorAlert error={chatError.code === 'backend_removed'
                ? { ...chatError, title: t('settings.agentBackendRemovedLabel'), message: t('settings.agentBackendRemoved') }
                : chatError} /> : null}
              {chatError?.code === 'backend_removed' && (
                <Button variant="secondary" size="sm" onClick={() => navigate('/settings?category=agent')}>
                  {t('chat.openAgentSettings')}
                </Button>
              )}
              {chatError?.code === 'session_state_conflict' && (
                <Button variant="secondary" size="xsm" onClick={() => void refreshSession()}>
                  {t('chat.refreshSession')}
                </Button>
              )}
              {terminalStatus === 'timeout' ? (
                <div role="status" className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm">
                  {t('chat.analysisTimedOut')}
                </div>
              ) : null}
              {agentUnavailableError ? (
                <div className="space-y-2">
                  <ApiErrorAlert
                    error={agentUnavailableError}
                    actionLabel={t('chat.openAgentSettings')}
                    onAction={() => navigate('/settings?category=agent')}
                  />
                  <Button variant="secondary" size="sm" onClick={() => void loadAgentStatus()}>
                    {t('chat.recheckAgentStatus')}
                  </Button>
                </div>
              ) : null}
              {agentStatusError ? (
                <InlineAlert
                  variant="warning"
                  title={t('chat.statusUnavailableTitle')}
                  message={t('chat.statusUnavailableMessage')}
                  action={(
                    <Button variant="secondary" size="sm" onClick={() => void loadAgentStatus()}>
                      {t('chat.recheckAgentStatus')}
                    </Button>
                  )}
                  className="rounded-xl px-3 py-2 text-xs shadow-none"
                />
              ) : null}
              {agentStatusChecking ? (
                <InlineAlert
                  variant="info"
                  title={t('chat.statusCheckingTitle')}
                  message={t('chat.statusCheckingMessage')}
                  className="rounded-xl px-3 py-2 text-xs shadow-none"
                />
              ) : null}
              {isFollowUpContextLoading ? (
                <InlineAlert
                  variant="info"
                  title={t('chat.followUpLoadingTitle')}
                  message={t('chat.followUpLoadingMessage')}
                  className="rounded-xl px-3 py-2 text-xs shadow-none"
                />
              ) : null}
              {skills.length > 0 && (
                <div className="space-y-2">
                  <button
                    type="button"
                    className="home-surface-button flex h-10 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-sm text-foreground md:hidden"
                    aria-label={mobileSkillPickerOpen ? t('chat.collapseSkillPicker') : t('chat.expandSkillPicker')}
                    aria-expanded={mobileSkillPickerOpen}
                    aria-controls="chat-skill-picker-panel"
                    onClick={() => setMobileSkillPickerOpen((open) => !open)}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <SlidersHorizontal className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
                      <span className="flex-shrink-0 font-medium">{t('chat.skillPickerLabel')}</span>
                      <span className="truncate text-xs text-muted-text">{selectedSkillSummary}</span>
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 flex-shrink-0 text-muted-text transition-transform',
                        mobileSkillPickerOpen ? 'rotate-180' : '',
                      )}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    id="chat-skill-picker-panel"
                    data-testid="chat-skill-picker-panel"
                    className={cn(
                      mobileSkillPickerOpen ? 'flex' : 'hidden',
                      'max-h-40 flex-wrap items-start gap-x-5 gap-y-2 overflow-y-auto rounded-xl border border-white/6 bg-surface/25 px-3 py-2 md:flex md:max-h-none md:overflow-visible md:border-0 md:bg-transparent md:p-0',
                    )}
                  >
                    <span className="text-xs text-muted-text font-medium uppercase tracking-wider flex-shrink-0 mt-1">
                      {t('chat.skillPickerLabel')}
                    </span>
                    {localizedSkills.length >= 6 && (
                      <div
                        className="flex w-full flex-wrap items-center gap-1 pb-1"
                        role="group"
                        aria-label={language === 'en' ? 'Strategy categories' : '策略分类'}
                      >
                        {BUILTIN_STRATEGY_CATEGORIES.map((categoryId) => {
                          const count = skillCategoryCounts[categoryId];
                          if (categoryId !== 'all' && count === 0) {
                            return null;
                          }
                          const isActive = activeSkillCategory === categoryId;
                          return (
                            <button
                              key={categoryId}
                              type="button"
                              aria-pressed={isActive}
                              onClick={() => setActiveSkillCategory(categoryId)}
                              className={cn(
                                'rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors',
                                isActive
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-surface/60 text-secondary-text hover:bg-hover hover:text-foreground',
                              )}
                            >
                              {STRATEGY_CATEGORY_LABELS[categoryId][language]} ({count})
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <label className="flex items-center gap-1.5 text-sm cursor-pointer group mt-0.5">
                      <Checkbox
                        checked={selectedSkillIds.length === 0}
                        onCheckedChange={() => setSelectedSkillIds([])}
                      />
                      <span
                        className={`transition-colors text-sm ${selectedSkillIds.length === 0 ? 'text-foreground font-medium' : 'text-secondary-text group-hover:text-foreground'}`}
                      >
                        {t('chat.generalSkill')}
                      </span>
                    </label>
                    {visibleLocalizedSkills.map((s) => {
                      const checked = selectedSkillIdSet.has(s.id);
                      const disabled = !checked && skillLimitReached;
                      return (
                        <label
                          key={s.id}
                          className={`flex items-center gap-1.5 cursor-pointer group relative mt-0.5 ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
                          onMouseEnter={() => setShowSkillDesc(s.id)}
                          onMouseLeave={() => setShowSkillDesc(null)}
                        >
                          <Checkbox
                            checked={checked}
                            disabled={disabled}
                            onCheckedChange={() => toggleSkillSelection(s.id)}
                          />
                          <span
                            className={`transition-colors text-sm ${checked ? 'text-foreground font-medium' : 'text-secondary-text group-hover:text-foreground'}`}
                          >
                            {s.name}
                          </span>
                          {showSkillDesc === s.id && s.description && (
                            <div className="skill-desc-tooltip">
                              <p className="skill-title">{s.name}</p>
                              <p>{s.description}</p>
                            </div>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

            <div className="text-xs text-muted-text" aria-label={t('chat.currentObjectLabel')}>
              {activeStockContext
                ? t('chat.currentObject', { object: `${activeStockContext.stock_name ? `${activeStockContext.stock_name} · ` : ''}${activeStockContext.stock_code}` })
                : t(stateContract === 'legacy' ? 'chat.objectUnconfirmedLegacy' : 'chat.objectUnconfirmed')}
            </div>
            {activeStockCode && activeStockContext?.asset_type === 'stock' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-text font-mono">{activeStockCode}</span>
                <Button
                  variant="secondary"
                  size="xsm"
                  isLoading={isWatchlistActioning}
                  disabled={stockIndexLoading}
                  onClick={() => void handleToggleWatchlist(activeStockCode)}
                  className="text-[11px]"
                >
                  {stockInWatchlist(activeStockCode) ? t('chat.watchlistRemove') : t('chat.watchlistAdd')}
                </Button>
                {watchlistMessage && (
                  <span className="text-[11px] text-secondary-text animate-in fade-in">
                    {watchlistMessage.code
                      ? t(watchlistMessage.key, { code: watchlistMessage.code })
                      : t(watchlistMessage.key)}
                  </span>
                )}
              </div>
            )}

              <div className="flex items-end gap-3">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={t('chat.inputPlaceholder')}
                  disabled={loading || !agentAvailable}
                  rows={1}
                  className="input-surface input-focus-glow flex-1 min-h-[56px] max-h-[200px] rounded-[8px] border bg-transparent px-4 py-2.5 text-sm transition-all focus:outline-none resize-none disabled:cursor-not-allowed disabled:opacity-60"
                  style={{ height: 'auto' }}
                  onInput={(e) => {
                    const t = e.target as HTMLTextAreaElement;
                    t.style.height = 'auto';
                    t.style.height = `${Math.min(t.scrollHeight, 200)}px`;
                  }}
                />
                  <Button
                    variant="primary"
                    onClick={() => handleSend()}
                    disabled={!input.trim() || loading || !agentAvailable}
                    isLoading={loading}
                    className="btn-primary flex-shrink-0 rounded-[8px]"
                  >
                    {t('chat.send')}
                  </Button>

              </div>
            </div>
          </div>
);
