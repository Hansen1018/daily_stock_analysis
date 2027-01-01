import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChevronDown, History, SlidersHorizontal } from 'lucide-react';
import { cn } from '../utils/cn';
import { agentApi } from '../api/agent';
import { systemConfigApi } from '../api/systemConfig';
import { ApiErrorAlert, Badge, Button, ConfirmDialog, InlineAlert, ScrollArea, Tooltip } from '../components/common';
import { Button as UiButton } from '../components/ui/button';
import { Checkbox } from '../components/ui/checkbox';
import { createParsedApiError, getParsedApiError } from '../api/error';
import type { AgentStatusResponse, SkillInfo } from '../api/agent';
import {
  useAgentChatStore,
  type Message,
  type ProgressStep,
} from '../stores/agentChatStore';
import { downloadSession, formatSessionForNotification } from '../utils/chatExport';
import type { ChatFollowUpContext } from '../utils/chatFollowUp';
import {
  buildFollowUpPrompt,
  parseFollowUpRecordId,
  resolveChatFollowUpContext,
  sanitizeFollowUpStockCode,
  sanitizeFollowUpStockName,
} from '../utils/chatFollowUp';
import { isNearBottom } from '../utils/chatScroll';
import { copyTextToClipboard } from '../utils/clipboard';
import { getReportText } from '../utils/reportLanguage';
import {
  includesStockCode,
  resolveRegisteredIndexCanonical,
  toAssetAwareCodeKey,
} from '../utils/stockCode';
import { useStockIndex } from '../hooks/useStockIndex';
import { useUiLanguage } from '../contexts/UiLanguageContext';
import {
  BUILTIN_STRATEGY_CATEGORIES,
  STRATEGY_CATEGORY_LABELS,
  getStrategyCategory,
  localizeSkill,
  resolveMessageSkillLabels,
  type StrategyCategoryId,
} from '../locales/strategyText';
import { ChatEmptyState } from './chat/ChatEmptyState';
import { ChatSessionSidebar } from './chat/ChatSessionSidebar';
import { ChatThinkingBlock } from './chat/ChatThinkingBlock';
import {
  getPipelineBudgetSkippedLabel,
  getStageDoneLabel,
  MAX_SELECTED_SKILLS,
  QUICK_QUESTIONS,
  type ActiveStockContext,
} from './chat/chatText';

const ChatPage: React.FC = () => {
  const { language, t } = useUiLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [input, setInput] = useState('');
  const [skills, setSkills] = useState<SkillInfo[]>([]);
  const [defaultSkillIds, setDefaultSkillIds] = useState<string[]>([]);
  const [showSkillDesc, setShowSkillDesc] = useState<string | null>(null);
  const [mobileSkillPickerOpen, setMobileSkillPickerOpen] = useState(false);
  const [activeSkillCategory, setActiveSkillCategory] = useState<StrategyCategoryId>('all');
  const [expandedThinking, setExpandedThinking] = useState<Set<string>>(new Set());
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sessionListCollapsed, setSessionListCollapsed] = useState(false);
  const [sending, setSending] = useState(false);
  const [isFollowUpContextLoading, setIsFollowUpContextLoading] = useState(false);
  const [sendToast, setSendToast] = useState<{
    type: 'success' | 'error';
    messageKey: 'chat.sendSuccessMessage' | 'chat.sendFailedMessage';
    rawMessage?: string;
  } | null>(null);
  const [copyStatusByMessage, setCopyStatusByMessage] = useState<Record<string, 'copied' | 'failed'>>({});
  const [showJumpToBottom, setShowJumpToBottom] = useState(false);
  const [hasNewReplyBelow, setHasNewReplyBelow] = useState(false);
  const [hasNewProgressBelow, setHasNewProgressBelow] = useState(false);
  const [watchlistCodes, setWatchlistCodes] = useState<string[]>([]);
  const [isWatchlistActioning, setIsWatchlistActioning] = useState(false);
  const [watchlistMessage, setWatchlistMessage] = useState<{
    key: 'chat.watchlistAdded' | 'chat.watchlistRemoved' | 'chat.watchlistActionFailed';
    code?: string;
  } | null>(null);
  const [agentStatus, setAgentStatus] = useState<AgentStatusResponse | null>(null);
  const [agentStatusError, setAgentStatusError] = useState<string | null>(null);
  const [agentStatusChecking, setAgentStatusChecking] = useState(true);
  // The registry is used only to validate report hints, never to confirm Chat state.
  const { index: stockIndex, loading: stockIndexLoading } = useStockIndex();

  const watchlistMessageTimerRef = useRef<number | null>(null);
  const copyResetTimerRef = useRef<Partial<Record<string, number>>>({});
  const copyRequestTokenRef = useRef<Record<string, number>>({});
  const clipboardAttemptIdRef = useRef(0);
  const messagesViewportRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isMountedRef = useRef(true);
  const sendToastTimerRef = useRef<number | null>(null);
  const followUpHydrationTokenRef = useRef(0);
  const followUpContextRef = useRef<ChatFollowUpContext | null>(null);
  const shouldStickToBottomRef = useRef(true);
  const hasConversationContentRef = useRef(false);
  const pendingScrollBehaviorRef = useRef<ScrollBehavior>('auto');
  const contentSnapshotRef = useRef<{
    sessionId: string | null;
    messageCount: number;
    lastMessageId: string | null;
    lastContentLength: number;
    progressCount: number;
  }>({
    sessionId: null,
    messageCount: 0,
    lastMessageId: null,
    lastContentLength: 0,
    progressCount: 0,
  });
  const agentStatusRequestIdRef = useRef(0);

  // Get localized text matching active UI language
  const text = getReportText(language);

  const getMessageSkillLabel = useCallback(
    (msg: Message): string =>
      resolveMessageSkillLabels(msg, language, skills)
        .join(language === 'en' ? ', ' : '、'),
    [language, skills],
  );

  // Cleanup timers on unmount
  useEffect(() => {
    const timers = copyResetTimerRef.current;
    return () => {
      clipboardAttemptIdRef.current += 1;
      if (sendToastTimerRef.current !== null) {
        window.clearTimeout(sendToastTimerRef.current);
      }
      Object.keys(timers).forEach((key) => {
        const timerId = timers[key];
        if (timerId !== undefined) {
          window.clearTimeout(timerId);
          delete timers[key];
        }
      });
    };
  }, []);

  // Set page title
  useEffect(() => {
    document.title = t('chat.pageTitle');
  }, [t]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadWatchlist = useCallback(async () => {
    try {
      const codes = await systemConfigApi.getWatchlist();
      if (isMountedRef.current) {
        setWatchlistCodes(codes);
      }
    } catch {
      // ignore error silently
    }
  }, []);

  useEffect(() => {
    void loadWatchlist();
  }, [loadWatchlist]);

  const stockInWatchlist = useCallback(
    (stockCode: string) => includesStockCode(
      watchlistCodes,
      stockCode,
      (code) => resolveRegisteredIndexCanonical(stockIndex, code) ?? toAssetAwareCodeKey(code, 'stock'),
    ),
    [stockIndex, watchlistCodes],
  );

  const handleToggleWatchlist = useCallback(
    async (stockCode: string) => {
      if (!stockCode || isWatchlistActioning) return;
      setIsWatchlistActioning(true);
      setWatchlistMessage(null);
      try {
        if (stockInWatchlist(stockCode)) {
          const codes = await systemConfigApi.removeFromWatchlist(stockCode);
          if (isMountedRef.current) {
            setWatchlistCodes(codes);
            setWatchlistMessage({ key: 'chat.watchlistRemoved', code: stockCode });
          }
        } else {
          const codes = await systemConfigApi.addToWatchlist(stockCode);
          if (isMountedRef.current) {
            setWatchlistCodes(codes);
            setWatchlistMessage({ key: 'chat.watchlistAdded', code: stockCode });
          }
        }
      } catch {
        if (isMountedRef.current) {
          setWatchlistMessage({ key: 'chat.watchlistActionFailed' });
        }
      } finally {
        if (isMountedRef.current) {
          setIsWatchlistActioning(false);
          if (watchlistMessageTimerRef.current !== null) {
            window.clearTimeout(watchlistMessageTimerRef.current);
          }
          watchlistMessageTimerRef.current = window.setTimeout(() => {
            if (isMountedRef.current) {
              setWatchlistMessage(null);
            }
          }, 3000);
        }
      }
      },
    [isWatchlistActioning, stockInWatchlist],
  );

  const {
    messages,
    selectedSkillIds: sessionSelectedSkillIds,
    activeStockContext,
    stateContract,
    loading,
    progressSteps,
    sessionId,
    sessions,
    sessionsLoading,
    chatError,
    terminalStatus,
    setSelectedSkillIds,
    loadSessions,
    loadInitialSession,
    switchSession,
    refreshSession,
    startStream,
    clearCompletionBadge,
  } = useAgentChatStore();
  const selectedSkillIds = sessionSelectedSkillIds ?? defaultSkillIds;

  const activeStockCode = activeStockContext?.stock_code ?? null;
  const hasConversationContent = messages.length > 0 || progressSteps.length > 0 || loading;
  hasConversationContentRef.current = hasConversationContent;
  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;
  const lastMessageId = lastMessage?.id ?? null;
  const lastContentLength = lastMessage?.content.length ?? 0;
  const progressCount = progressSteps.length;
  const hasNewMessagesBelow = hasNewReplyBelow || (hasNewProgressBelow && progressCount > 0);

  const syncScrollState = useCallback(() => {
    const viewport = messagesViewportRef.current;
    if (!viewport) return;
    const nearBottom = isNearBottom({
      scrollTop: viewport.scrollTop,
      clientHeight: viewport.clientHeight,
      scrollHeight: viewport.scrollHeight,
    });
    shouldStickToBottomRef.current = nearBottom;
    if (nearBottom) {
      setShowJumpToBottom(false);
      setHasNewReplyBelow(false);
      setHasNewProgressBelow(false);
    } else if (hasConversationContentRef.current) {
      setShowJumpToBottom(true);
    }
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    messagesEndRef.current?.scrollIntoView({ behavior, block: 'nearest' });
  }, []);

  const requestScrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    shouldStickToBottomRef.current = true;
    pendingScrollBehaviorRef.current = behavior;
    setShowJumpToBottom(false);
    setHasNewReplyBelow(false);
    setHasNewProgressBelow(false);
  }, []);

  const handleMessagesScroll = useCallback(() => {
    syncScrollState();
  }, [syncScrollState]);

  // Invalidate prior-session clipboard attempts synchronously on commit so a
  // delayed passive effect cannot cancel a click right after switching sessions.
  useLayoutEffect(() => {
    clipboardAttemptIdRef.current += 1;
  }, [sessionId]);

  useEffect(() => {
    if (!shouldStickToBottomRef.current) {
      syncScrollState();
    }
  }, [syncScrollState, sessionId]);

  useEffect(() => {
    const prevSnapshot = contentSnapshotRef.current;
    const isSameSession = prevSnapshot.sessionId === sessionId;
    const didContentAdvance =
      isSameSession &&
      (messages.length > prevSnapshot.messageCount ||
        (messages.length === prevSnapshot.messageCount &&
          messages.length > 0 &&
          (lastMessageId !== prevSnapshot.lastMessageId ||
            lastContentLength > prevSnapshot.lastContentLength)));
    contentSnapshotRef.current = {
      sessionId,
      messageCount: messages.length,
      lastMessageId,
      lastContentLength,
      progressCount,
    };

    if (!isSameSession) {
      setHasNewReplyBelow(false);
      setHasNewProgressBelow(false);
    }

    if (!hasConversationContent) {
      setShowJumpToBottom(false);
      setHasNewReplyBelow(false);
      setHasNewProgressBelow(false);
      return;
    }
    const behavior = pendingScrollBehaviorRef.current;
    const shouldAutoScroll = shouldStickToBottomRef.current;
    if (!shouldAutoScroll) {
      setShowJumpToBottom(true);
      if (didContentAdvance) {
        setHasNewReplyBelow(true);
      }
      // Ephemeral progress can disappear on timeout without a new reply.
      if (isSameSession && progressCount > prevSnapshot.progressCount) {
        setHasNewProgressBelow(true);
      } else if (progressCount === 0) {
        setHasNewProgressBelow(false);
      }
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      scrollToBottom(behavior);
      pendingScrollBehaviorRef.current = loading ? 'auto' : 'smooth';
    });

    return () => window.cancelAnimationFrame(frame);
  }, [
    hasConversationContent,
    messages,
    progressSteps,
    loading,
    sessionId,
    scrollToBottom,
    lastMessageId,
    lastContentLength,
    progressCount,
  ]);

  useEffect(() => {
    if (!loading) {
      pendingScrollBehaviorRef.current = 'smooth';
    }
  }, [loading]);

  useEffect(() => {
    clearCompletionBadge();
  }, [clearCompletionBadge]);

  useEffect(() => {
    loadInitialSession();
  }, [loadInitialSession]);

  useEffect(() => {
    agentApi.getSkills()
      .then((res) => {
        setSkills(res.skills);
        const defaultId =
          res.default_skill_id ||
          res.skills[0]?.id ||
          '';
        setDefaultSkillIds(defaultId ? [defaultId] : []);
      })
      .catch((error) => {
        console.error('Failed to load chat skills:', error);
      });
  }, []);

  const loadAgentStatus = useCallback(async () => {
    const requestId = agentStatusRequestIdRef.current + 1;
    agentStatusRequestIdRef.current = requestId;
    setAgentStatusChecking(true);
    try {
      const status = await agentApi.getStatus();
      if (!isMountedRef.current || agentStatusRequestIdRef.current !== requestId) return;
      setAgentStatus(status);
      setAgentStatusError(null);
    } catch (error: unknown) {
      if (!isMountedRef.current || agentStatusRequestIdRef.current !== requestId) return;
      setAgentStatus(null);
      setAgentStatusError(getParsedApiError(error).message);
    } finally {
      if (isMountedRef.current && agentStatusRequestIdRef.current === requestId) {
        setAgentStatusChecking(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadAgentStatus();
  }, [loadAgentStatus]);

  const availableSkillIds = new Set(skills.map((skill) => skill.id));
  const quickQuestions = QUICK_QUESTIONS.filter((question) => availableSkillIds.size === 0 || availableSkillIds.has(question.skill));
  const selectedSkillIdSet = new Set(selectedSkillIds);
  const skillLimitReached = selectedSkillIds.length >= MAX_SELECTED_SKILLS;
  const agentConfirmedUnavailable = Boolean(agentStatus && !agentStatus.available);
  const agentAvailable = Boolean(agentStatus?.available) && !agentStatusChecking;
  const agentUnavailableMessage = agentStatus?.errorCode === 'backend_removed'
    ? t('settings.agentBackendRemoved')
    : agentStatus?.errorCode === 'agent_mode_disabled'
      ? t('chat.agentModeDisabled')
      : t('chat.defaultUnavailableMessage');
  const agentUnavailableError = agentConfirmedUnavailable
    ? createParsedApiError({
        title: t('chat.agentBackendUnavailableTitle'),
        message: agentUnavailableMessage,
        rawMessage: `${agentStatus?.errorCode || 'capability_unsupported'}: ${agentStatus?.message || ''}`,
        category: 'upstream_network',
      })
    : null;

  const localizedSkills = useMemo(
    () => skills.map((skill) => localizeSkill(skill, language)),
    [language, skills],
  );
  const skillCategoryCounts = useMemo(() => {
    const counts: Record<StrategyCategoryId, number> = {
      all: localizedSkills.length,
      quant: 0,
      trend: 0,
      pattern_reversal: 0,
      framework: 0,
    };
    for (const skill of localizedSkills) {
      counts[getStrategyCategory(skill.id, skill.category)] += 1;
    }
    return counts;
  }, [localizedSkills]);
  const visibleLocalizedSkills = useMemo(() => {
    if (activeSkillCategory === 'all') {
      return localizedSkills;
    }
    return localizedSkills.filter(
      (skill) => getStrategyCategory(skill.id, skill.category) === activeSkillCategory,
    );
  }, [activeSkillCategory, localizedSkills]);
  const getSkillNames = useCallback(
    (skillIds: string[]) => skillIds.map((id) => localizedSkills.find((s) => s.id === id)?.name || id),
    [localizedSkills],
  );

  const normalizeSelectedSkillIds = useCallback((skillIds: string[]) => {
    const normalized: string[] = [];
    for (const skillId of skillIds) {
      const cleaned = skillId.trim();
      if (cleaned && !normalized.includes(cleaned)) {
        normalized.push(cleaned);
      }
    }
    return normalized.slice(0, MAX_SELECTED_SKILLS);
  }, []);

  const toggleSkillSelection = useCallback((skillId: string) => {
    if (selectedSkillIds.includes(skillId)) {
      setSelectedSkillIds(selectedSkillIds.filter((id) => id !== skillId));
      return;
    }
    if (selectedSkillIds.length < MAX_SELECTED_SKILLS) {
      setSelectedSkillIds([...selectedSkillIds, skillId]);
    }
  }, [selectedSkillIds, setSelectedSkillIds]);

  const handleStartNewChat = useCallback(() => {
    followUpContextRef.current = null;
    requestScrollToBottom('auto');
    useAgentChatStore.getState().startNewChat();
    setSidebarOpen(false);
  }, [requestScrollToBottom]);

  const handleSwitchSession = useCallback((targetSessionId: string) => {
    if (targetSessionId === sessionId) {
      setSidebarOpen(false);
      return;
    }
    followUpContextRef.current = null;
    requestScrollToBottom('auto');
    switchSession(targetSessionId);
    setSidebarOpen(false);
  }, [requestScrollToBottom, sessionId, switchSession]);

  const confirmDelete = useCallback(() => {
    if (!deleteConfirmId) return;
    agentApi.deleteChatSession(deleteConfirmId)
      .then(() => {
        loadSessions();
        if (deleteConfirmId === sessionId) {
          handleStartNewChat();
        }
      })
      .catch((error) => {
        console.error('Failed to delete chat session:', error);
      });
    setDeleteConfirmId(null);
  }, [deleteConfirmId, sessionId, loadSessions, handleStartNewChat]);

  // Handle follow-up from report page: ?stock=600519&name=贵州茅台&recordId=xxx
  useEffect(() => {
    const rawStockCode = searchParams.get('stock');
    if (!rawStockCode) {
      // Nothing to follow up — only clear when there actually ARE stale query
      // params. Skipping the empty case avoids redundant `replace: true`
      // navigations on every effect re-run (the gate below legitimately re-runs
      // as status/registry state settles), which would otherwise clobber
      // subsequent RouterProvider navigation state asserted by other tests.
      if (searchParams.size === 0) {
        return;
      }
      setSearchParams({}, { replace: true });
      return;
    }

    if (stockIndexLoading) {
      return;
    }
    if (agentStatusChecking) {
      return;
    }

    // Registry canonical first for explicit index follow-ups (sh000016 /
    // 000016.SH / 930955.CSI / csi930955) so the report-follow-up canonical is
    // preserved end-to-end; the sanitize contract is untouched and remains the
    // stock fail-open when the registry is unavailable or the code unregistered.
    const registryCanonical = resolveRegisteredIndexCanonical(stockIndex, rawStockCode);
    const stock = registryCanonical ?? sanitizeFollowUpStockCode(rawStockCode);
    const name = sanitizeFollowUpStockName(searchParams.get('name'));
    const recordId = parseFollowUpRecordId(searchParams.get('recordId'));

    if (!stock) {
      setSearchParams({}, { replace: true });
      return;
    }

    const hydrationToken = ++followUpHydrationTokenRef.current;
    setInput(buildFollowUpPrompt(stock, name));
    followUpContextRef.current = {
      stock_code: stock,
      stock_name: name,
    };
    if (recordId !== undefined) {
      setIsFollowUpContextLoading(true);
    }
    void resolveChatFollowUpContext({
      stockCode: stock,
      stockName: name,
      recordId,
      index: stockIndex,
    }).then((context) => {
      if (!isMountedRef.current || followUpHydrationTokenRef.current !== hydrationToken) {
        return;
      }
      followUpContextRef.current = context;
    }).finally(() => {
      if (isMountedRef.current && followUpHydrationTokenRef.current === hydrationToken) {
        setIsFollowUpContextLoading(false);
      }
    });
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, stockIndex, stockIndexLoading, agentStatusChecking]);

  const handleSend = useCallback(
    async (
      overrideMessage?: string,
      overrideSkillIds?: string[],
      overrideStockContext?: ActiveStockContext,
    ) => {
      const msgText = (overrideMessage ?? input).trim();
      if (!msgText || loading || !agentAvailable || !agentStatus) return;
      if (overrideMessage !== undefined) {
        setInput(msgText);
      }
      const requestedSkillIds = overrideSkillIds ?? sessionSelectedSkillIds;
      const usedSkillIds = normalizeSelectedSkillIds(
        requestedSkillIds ?? selectedSkillIds,
      );
      const usedSkillNames = usedSkillIds.length > 0 ? getSkillNames(usedSkillIds) : [t('chat.generalSkillShort')];
      // Only report/shortcut hints accompany this request. Ordinary follow-ups
      // rely on the server's accepted state, not a replay or a client-selected fact.
      const contextForSend = overrideStockContext ?? followUpContextRef.current ?? undefined;

      const payload = {
        message: msgText,
        session_id: sessionId,
        ...(requestedSkillIds !== null
          ? { skills: normalizeSelectedSkillIds(requestedSkillIds) }
          : {}),
        context: contextForSend ?? undefined,
      };
      await startStream(payload, {
        skillNames: usedSkillNames,
        skillName: usedSkillNames.join('、'),
        onAccepted: () => {
          followUpHydrationTokenRef.current += 1;
          followUpContextRef.current = null;
          setIsFollowUpContextLoading(false);
          setInput('');
          setMobileSkillPickerOpen(false);
          requestScrollToBottom('smooth');
        },
      });
    },
    [agentAvailable, agentStatus, getSkillNames, input, loading, normalizeSelectedSkillIds, requestScrollToBottom, selectedSkillIds, sessionId, sessionSelectedSkillIds, startStream, t],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleQuickQuestion = (q: (typeof QUICK_QUESTIONS)[0]) => {
    setSelectedSkillIds([q.skill]);
    handleSend(q.label, [q.skill], q.stockContext);
  };

  const showSendFeedback = useCallback(
    (
      nextToast: {
        type: 'success' | 'error';
        messageKey: 'chat.sendSuccessMessage' | 'chat.sendFailedMessage';
        rawMessage?: string;
      },
      durationMs: number,
    ) => {
    if (sendToastTimerRef.current !== null) {
      window.clearTimeout(sendToastTimerRef.current);
    }
    setSendToast(nextToast);
    sendToastTimerRef.current = window.setTimeout(() => {
      setSendToast(null);
      sendToastTimerRef.current = null;
    }, durationMs);
  }, []);

  const toggleThinking = (msgId: string) => {
    setExpandedThinking((prev) => {
      const next = new Set(prev);
      if (next.has(msgId)) next.delete(msgId);
      else next.add(msgId);
      return next;
    });
  };

  const copyMessageToClipboard = async (msgId: string, content: string) => {
    const token = (copyRequestTokenRef.current[msgId] ?? 0) + 1;
    copyRequestTokenRef.current[msgId] = token;
    const clipboardAttemptId = ++clipboardAttemptIdRef.current;
    const existingTimer = copyResetTimerRef.current[msgId];
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      delete copyResetTimerRef.current[msgId];
    }
    setCopyStatusByMessage((prev) => {
      if (!(msgId in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[msgId];
      return next;
    });

    const isAttemptCurrent = () =>
      isMountedRef.current &&
      copyRequestTokenRef.current[msgId] === token &&
      clipboardAttemptIdRef.current === clipboardAttemptId;

    let copied = false;
    try {
      copied = await copyTextToClipboard(content, {
        shouldFallback: isAttemptCurrent,
      });
      if (!copied && isAttemptCurrent()) {
        console.error('Copy failed: clipboard unavailable');
      }
    } catch (err) {
      if (isAttemptCurrent()) {
        console.error('Copy failed:', err);
      }
      copied = false;
    }

    if (!isAttemptCurrent()) {
      return;
    }

    setCopyStatusByMessage((prev) => ({
      ...prev,
      [msgId]: copied ? 'copied' : 'failed',
    }));

    copyResetTimerRef.current[msgId] = window.setTimeout(() => {
      delete copyResetTimerRef.current[msgId];
      if (!isMountedRef.current || copyRequestTokenRef.current[msgId] !== token) {
        return;
      }
      setCopyStatusByMessage((prev) => {
        if (!(msgId in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[msgId];
        return next;
      });
    }, 2000);
  };

  const downloadMessageAsMarkdown = useCallback((msg: Message) => {
    const skillLabel = getMessageSkillLabel(msg);
    const heading = msg.role === 'user'
      ? t('chat.markdownUserHeading')
      : skillLabel
        ? t('chat.markdownAssistantHeadingWithSkill', { skill: skillLabel })
        : t('chat.markdownAssistantHeading');
    const content = [heading, '', msg.content].join('\n');
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${msg.role === 'user' ? 'user' : 'assistant'}-message-${msg.id}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, [getMessageSkillLabel, t]);

  const getCurrentStage = (steps: ProgressStep[]): string => {
    if (steps.length === 0) return t('chat.stageConnecting');
    const last = steps[steps.length - 1];
    if (last.type === 'thinking') return last.message || t('chat.stageThinking');
    if (last.type === 'tool_start')
      return `${last.display_name || last.tool}...`;
    if (last.type === 'tool_done') {
      const doneText = t('chat.stageToolDone', { tool: last.display_name || last.tool || '' });
      const summary = typeof last.summary === 'string' ? last.summary.trim() : '';
      return summary ? `${doneText} · ${summary}` : doneText;
    }
    if (last.type === 'stage_start')
      return last.message || `Starting ${last.stage || 'stage'}...`;
    if (last.type === 'stage_done')
      return getStageDoneLabel(last);
    if (last.type === 'pipeline_timeout')
      return last.message || `${last.stage || 'pipeline'} timed out`;
    if (last.type === 'pipeline_budget_skipped')
      return getPipelineBudgetSkippedLabel(last);
    if (last.type === 'generating')
      return last.message || t('chat.stageGenerating');
    return t('common.processing');
  };

  const selectedSkillSummary = selectedSkillIds.length > 0
    ? getSkillNames(selectedSkillIds).join(language === 'en' ? ', ' : '、')
    : t('chat.generalSkill');

  return (
    <div
      data-testid="chat-workspace"
      className="mx-auto flex h-[calc(100dvh-68px)] w-full min-w-0 max-w-7xl gap-0 overflow-hidden sm:h-[calc(100dvh-76px)] md:gap-3 lg:h-[calc(100dvh-84px)]"
    >
      {/* Desktop sidebar */}
      <div
        data-testid="chat-session-list"
        data-collapsed={sessionListCollapsed ? 'true' : 'false'}
        className={cn(
          'chat-v2-session-list hidden h-full flex-shrink-0 flex-col overflow-hidden border-r border-border bg-transparent md:flex',
          sessionListCollapsed ? 'w-12' : 'w-60',
        )}
      >
        <ChatSessionSidebar
          collapsed={sessionListCollapsed}
          sessions={sessions}
          sessionsLoading={sessionsLoading}
          sessionId={sessionId}
          language={language}
          t={t}
          onStartNewChat={handleStartNewChat}
          onToggleCollapsed={() => setSessionListCollapsed((prev) => !prev)}
          onSwitchSession={handleSwitchSession}
          onDeleteSession={setDeleteConfirmId}
        />
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="page-drawer-overlay absolute inset-0" />
          <div
            className="absolute left-0 top-0 bottom-0 flex w-72 flex-col overflow-hidden border-r border-border bg-card/95"
            onClick={(e) => e.stopPropagation()}
          >
            <ChatSessionSidebar
              collapsed={false}
              sessions={sessions}
              sessionsLoading={sessionsLoading}
              sessionId={sessionId}
              language={language}
              t={t}
              onStartNewChat={handleStartNewChat}
              onToggleCollapsed={() => setSessionListCollapsed((prev) => !prev)}
              onSwitchSession={handleSwitchSession}
              onDeleteSession={setDeleteConfirmId}
            />
          </div>
        </div>
      )}

      {/* Delete confirmation dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirmId)}
        title={t('chat.deleteDialogTitle')}
        message={t('chat.deleteDialogMessage')}
        confirmText={t('common.delete')}
        cancelText={t('common.cancel')}
        isDanger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />

      {/* Main chat area */}
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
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

        <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Messages */}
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

          {/* Input area */}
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
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
