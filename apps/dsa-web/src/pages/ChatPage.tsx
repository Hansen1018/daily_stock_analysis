import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { cn } from '../utils/cn';
import { agentApi } from '../api/agent';
import { systemConfigApi } from '../api/systemConfig';
import { ConfirmDialog } from '../components/common';
import { createParsedApiError, getParsedApiError } from '../api/error';
import type { AgentStatusResponse, SkillInfo } from '../api/agent';
import {
  useAgentChatStore,
  type Message,
  type ProgressStep,
} from '../stores/agentChatStore';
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
  getStrategyCategory,
  localizeSkill,
  resolveMessageSkillLabels,
  type StrategyCategoryId,
} from '../locales/strategyText';
import { ChatSessionSidebar } from './chat/ChatSessionSidebar';
import { ChatPageHeader } from './chat/ChatPageHeader';
import { ChatMessageList } from './chat/ChatMessageList';
import { ChatComposer } from './chat/ChatComposer';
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
        <ChatPageHeader
          t={t}
          language={language}
          messages={messages}
          skills={skills}
          agentStatus={agentStatus}
          sending={sending}
          setSending={setSending}
          sendToast={sendToast}
          setSendToast={setSendToast}
          showSendFeedback={showSendFeedback}
          setSidebarOpen={setSidebarOpen}
        />

        <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
        <ChatMessageList
          t={t}
          text={text}
          messages={messages}
          loading={loading}
          progressSteps={progressSteps}
          quickQuestions={quickQuestions}
          handleQuickQuestion={handleQuickQuestion}
          agentAvailable={agentAvailable}
          getMessageSkillLabel={getMessageSkillLabel}
          expandedThinking={expandedThinking}
          toggleThinking={toggleThinking}
          copyStatusByMessage={copyStatusByMessage}
          copyMessageToClipboard={copyMessageToClipboard}
          downloadMessageAsMarkdown={downloadMessageAsMarkdown}
          getCurrentStage={getCurrentStage}
          messagesViewportRef={messagesViewportRef}
          messagesEndRef={messagesEndRef}
          handleMessagesScroll={handleMessagesScroll}
          showJumpToBottom={showJumpToBottom}
          requestScrollToBottom={requestScrollToBottom}
          scrollToBottom={scrollToBottom}
          hasNewMessagesBelow={hasNewMessagesBelow}
        />

          <ChatComposer
            t={t}
            language={language}
            chatError={chatError}
            navigate={navigate}
            refreshSession={refreshSession}
            terminalStatus={terminalStatus}
            agentUnavailableError={agentUnavailableError}
            loadAgentStatus={loadAgentStatus}
            agentStatusError={agentStatusError}
            agentStatusChecking={agentStatusChecking}
            isFollowUpContextLoading={isFollowUpContextLoading}
            skills={skills}
            mobileSkillPickerOpen={mobileSkillPickerOpen}
            setMobileSkillPickerOpen={setMobileSkillPickerOpen}
            selectedSkillSummary={selectedSkillSummary}
            localizedSkills={localizedSkills}
            skillCategoryCounts={skillCategoryCounts}
            activeSkillCategory={activeSkillCategory}
            setActiveSkillCategory={setActiveSkillCategory}
            selectedSkillIds={selectedSkillIds}
            setSelectedSkillIds={setSelectedSkillIds}
            visibleLocalizedSkills={visibleLocalizedSkills}
            selectedSkillIdSet={selectedSkillIdSet}
            skillLimitReached={skillLimitReached}
            setShowSkillDesc={setShowSkillDesc}
            toggleSkillSelection={toggleSkillSelection}
            showSkillDesc={showSkillDesc}
            activeStockContext={activeStockContext}
            stateContract={stateContract}
            activeStockCode={activeStockCode}
            isWatchlistActioning={isWatchlistActioning}
            stockIndexLoading={stockIndexLoading}
            handleToggleWatchlist={handleToggleWatchlist}
            stockInWatchlist={stockInWatchlist}
            watchlistMessage={watchlistMessage}
            input={input}
            setInput={setInput}
            handleKeyDown={handleKeyDown}
            handleSend={handleSend}
            loading={loading}
            agentAvailable={agentAvailable}
          />
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
