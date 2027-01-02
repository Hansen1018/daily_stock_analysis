import type { AnalysisReport, MarketReviewPayload, MarketReviewPayloadSection, ReportLanguage } from '../../types/analysis';
import { BarChart3, FileText, Gauge, Layers, ShieldAlert, TrendingUp, WalletCards } from 'lucide-react';



export interface MarketReviewReportViewProps {
  report?: AnalysisReport;
  recordId?: number;
  content?: string;
  payload?: MarketReviewPayload | null;
  reportLanguage?: ReportLanguage;
  className?: string;
  onOpenRunFlow?: (recordId: number) => void;
}



export type CopyType = 'markdown' | 'text';


export type CopyStatus = 'copied' | 'failed';


export type CopyFeedback = {
  type: CopyType;
  status: CopyStatus;
  contentKey: string;
};


export type LoadedMarkdown = {
  recordId: number;
  content: string;
};


export type LoadError = {
  recordId: number;
  message: string;
};


export type MarketReviewSection = {
  id: string;
  title: string;
  content: string;
  icon: typeof FileText;
};


export type StructuredMarketData = {
  id: string;
  title?: string;
  breadth?: MarketReviewPayload['breadth'];
  indices: NonNullable<MarketReviewPayload['indices']>;
  sectors?: MarketReviewPayload['sectors'];
  concepts?: MarketReviewPayload['concepts'];
  summary?: MarketReviewPayload['summary'];
  styleRotation?: MarketReviewPayload['styleRotation'];
  catalysts?: MarketReviewPayload['catalysts'];
  nextDayPlan?: MarketReviewPayload['nextDayPlan'];
  crossMarketNote?: MarketReviewPayload['crossMarketNote'];
};



export const isMarketReviewPayload = (value: unknown): value is MarketReviewPayload =>
  Boolean(value && typeof value === 'object');



export const TOP_HEADING_PATTERN = /^\s*#\s+(.+?)\s*(?:\n+|$)/;


export const SECTION_HEADING_PATTERN = /^(#{2,3})\s+(.+?)\s*$/gm;



export const normalizeHeading = (value: string): string =>
  value.trim().replace(/\s+/g, ' ').toLowerCase();



export const stripTopHeading = (markdown: string, title?: string): string => {
  const match = markdown.match(TOP_HEADING_PATTERN);
  if (!match) {
    return markdown.trim();
  }

  const heading = normalizeHeading(match[1]);
  const reportTitle = normalizeHeading(title || '');
  const genericTitles = new Set([
    'market review',
    '大盘复盘',
    '大盘复盘详情',
    'a股市场复盘',
    'a 股市场复盘',
  ]);

  if (heading === reportTitle || genericTitles.has(heading)) {
    return markdown.slice(match[0].length).trim();
  }

  return markdown.trim();
};



export const getSectionIcon = (title: string): typeof FileText => {
  const normalized = normalizeHeading(title);
  if (/指数|index|overview|大盘/.test(normalized)) {
    return BarChart3;
  }
  if (/情绪|赚钱|sentiment|breadth|temperature/.test(normalized)) {
    return Gauge;
  }
  if (/行业|板块|主题|轮动|sector|theme|rotation/.test(normalized)) {
    return TrendingUp;
  }
  if (/资金|成交|量能|flow|turnover|volume|capital/.test(normalized)) {
    return WalletCards;
  }
  if (/风险|机会|观察|risk|watch|next/.test(normalized)) {
    return ShieldAlert;
  }
  return FileText;
};



export const splitMarketReviewSections = (
  markdown: string,
  fallbackTitles: { fullReview: string; overview: string } = {
    fullReview: MARKET_REVIEW_TEXT.zh.fullReview,
    overview: MARKET_REVIEW_TEXT.zh.overview,
  },
): MarketReviewSection[] => {
  const matches = Array.from(markdown.matchAll(SECTION_HEADING_PATTERN));
  if (matches.length === 0) {
    return [{
      id: 'full-review',
      title: fallbackTitles.fullReview,
      content: markdown,
      icon: FileText,
    }];
  }

  const intro = markdown.slice(0, matches[0].index).trim();
  const sections: MarketReviewSection[] = intro
    ? [{
        id: 'overview',
        title: fallbackTitles.overview,
        content: intro,
        icon: FileText,
      }]
    : [];

  matches.forEach((match, index) => {
    const start = (match.index ?? 0) + match[0].length;
    const end = index + 1 < matches.length ? matches[index + 1].index ?? markdown.length : markdown.length;
    const title = match[2].trim();
    const content = markdown.slice(start, end).trim();
    if (!content) {
      return;
    }
    sections.push({
      id: `${index}-${normalizeHeading(title).replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, '') || 'section'}`,
      title,
      content,
      icon: getSectionIcon(title),
    });
  });

  return sections;
};



export const getPayloadSections = (payload?: MarketReviewPayload | null): MarketReviewSection[] => {
  if (!payload) {
    return [];
  }

  if (payload.markets) {
    return Object.entries(payload.markets).flatMap(([region, marketPayload]) => {
      const marketTitle = marketPayload.title || region.toUpperCase();
      return getPayloadSections(marketPayload).map((section) => ({
        ...section,
        id: `${region}-${section.id}`,
        title: `${marketTitle} / ${section.title}`,
      }));
    });
  }

  const payloadTitle = normalizeHeading(payload.title || '');
  return (payload.sections || [])
    .filter((section: MarketReviewPayloadSection) => section.markdown?.trim())
    .filter((section: MarketReviewPayloadSection) => normalizeHeading(section.title || '') !== payloadTitle)
    .map((section, index) => ({
      id: `${section.key || index}-${normalizeHeading(section.title).replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-') || 'section'}`,
      title: section.title || 'Review',
      content: stripInvalidSavedRankingTables(section.markdown, payload.concepts),
      icon: getSectionIcon(section.title || ''),
    }))
    .filter((section) => section.content.trim());
};



export const hasRankingRows = (rankings?: MarketReviewPayload['sectors']): boolean =>
  Boolean(rankings?.top?.length || rankings?.bottom?.length);



// Keep in sync with the board-name exclusions in data_provider/board_rankings.py.
export const broadBoardKeywords = [
  '融资融券', '深股通', '沪股通', '创业板', '昨日', '机构重仓', '富时罗素', 'MSCI',
  '标普', '上证', '深证', '中证', 'HS300', '证金', 'QFII', '基金', '转融券', '预增',
  '预盈', '亏损', '低价', '小盘股', '中盘股', '百元股', '破发', '破增发', '趋势股',
  '广东板块', '江苏板块', '浙江板块', '上海板块', '深圳特区', '央国企', '国企改革',
  '专精特新', '其他', 'Ⅱ', 'Ⅲ',
];



export const filterConceptRankings = (concepts?: MarketReviewPayload['concepts']): MarketReviewPayload['concepts'] => {
  if (!concepts) {
    return undefined;
  }
  const filterSide = (rows: typeof concepts.top, direction: number) =>
    (Array.isArray(rows) ? rows : []).filter((row) => {
      const name = row?.name;
      const change = coerceFiniteNumber(row?.changePct);
      return typeof name === 'string' && Boolean(name.trim())
        && !broadBoardKeywords.some((keyword) => name.includes(keyword))
        && change !== null && direction * change > 0;
    });
  return { top: filterSide(concepts.top, 1), bottom: filterSide(concepts.bottom, -1) };
};



export const stripInvalidSavedRankingTables = (markdown: string, concepts: MarketReviewPayload['concepts']): string => {
  const filtered = filterConceptRankings(concepts);
  const hasInvalidRows = (['top', 'bottom'] as const).some((side) =>
    Array.isArray(concepts?.[side]) && concepts[side].length !== filtered?.[side]?.length);
  if (!hasInvalidRows) {
    return markdown;
  }

  const conceptHeading = '(?:概念板块领[涨跌]|领[涨跌](?:概念|题材)|(?:Leading|Lagging) (?:Concept|Theme))';
  const hasThemes = hasRankingRows(filtered);
  const headings = hasThemes
    ? `${conceptHeading}|领[涨跌]板块|行业板块领[涨跌]|(?:Leading|Lagging) (?:Industry )?Sectors`
    : conceptHeading;
  const labels = hasThemes
    ? '概念板块|概念|题材|Concept|Theme|行业板块|板块|Sector'
    : '概念板块|概念|题材|Concept|Theme';
  const headingSuffix = String.raw`[^\r\n]*\r?\n(?:[ \t]*\r?\n)*`;
  const tableHeader = String.raw`\|[ \t]*(?:排名|Rank)[ \t]*\|[ \t]*`;
  const rankingTable = new RegExp(
    String.raw`^(?:(?:####[ \t]+(?:${headings})${headingSuffix})?${tableHeader}(?:${labels})`
    + String.raw`|####[ \t]+${conceptHeading}${headingSuffix}${tableHeader}Sector)`
    + String.raw`[ \t]*\|[ \t]*(?:涨跌幅|Change)[ \t]*\|[ \t]*\r?\n`
    + String.raw`\|[ \t:|\-]+\|[ \t]*(?:\r?\n|$)(?:\|[^\r\n]+(?:\r?\n|$))*`,
    'gim',
  );
  return markdown.replace(rankingTable, '');
};



/** Issue #1584: optional enhanced structured fields (summary/rotation/catalysts/plan). */
export const hasEnhancedInsightData = (payload?: MarketReviewPayload | null): boolean =>
  Boolean(
    payload?.summary
    || payload?.styleRotation
    || payload?.catalysts?.length
    || payload?.nextDayPlan
    || payload?.crossMarketNote,
  );



export const hasStructuredMarketData = (payload?: MarketReviewPayload | null): boolean =>
  Boolean(
    payload?.breadth
    || payload?.indices?.length
    || hasRankingRows(payload?.sectors)
    || hasRankingRows(payload?.concepts)
    || hasEnhancedInsightData(payload),
  );



export const getStructuredMarketData = (payload?: MarketReviewPayload | null): StructuredMarketData[] => {
  if (!payload) {
    return [];
  }

  if (payload.markets) {
    return Object.entries(payload.markets)
      .map(([region, marketPayload]) => ({
        id: region,
        title: marketPayload.title || region.toUpperCase(),
        breadth: marketPayload.breadth,
        indices: marketPayload.indices || [],
        sectors: marketPayload.sectors,
        concepts: filterConceptRankings(marketPayload.concepts),
        summary: marketPayload.summary,
        styleRotation: marketPayload.styleRotation,
        catalysts: marketPayload.catalysts,
        nextDayPlan: marketPayload.nextDayPlan,
        crossMarketNote: marketPayload.crossMarketNote,
      }))
      .filter(hasStructuredMarketData);
  }

  const concepts = filterConceptRankings(payload.concepts);
  if (!hasStructuredMarketData({ ...payload, concepts })) {
    return [];
  }

  return [{
    id: payload.region || 'market',
    title: payload.title,
    breadth: payload.breadth,
    indices: payload.indices || [],
    sectors: payload.sectors,
    concepts,
    summary: payload.summary,
    styleRotation: payload.styleRotation,
    catalysts: payload.catalysts,
    nextDayPlan: payload.nextDayPlan,
    crossMarketNote: payload.crossMarketNote,
  }];
};



export const coerceFiniteNumber = (value: unknown): number | null => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === 'string' && value.trim()) {
    const normalizedValue = value.trim().replace(/,/g, '');
    const numericText = normalizedValue.endsWith('%')
      ? normalizedValue.slice(0, -1).trim()
      : normalizedValue;
    const parsed = Number(numericText);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
};



export const formatMarketNumber = (value: unknown, options?: { zeroAsMissing?: boolean }): string => {
  const numericValue = coerceFiniteNumber(value);
  if (numericValue === null || (options?.zeroAsMissing && numericValue === 0)) {
    return '-';
  }
  return numericValue.toFixed(2);
};



export const formatMarketCount = (value: unknown): string => {
  const numericValue = coerceFiniteNumber(value);
  return numericValue === null ? '-' : numericValue.toFixed(0);
};



export const formatMarketAmount = (value: unknown, unit?: string): string => {
  const formattedValue = formatMarketNumber(value);
  if (formattedValue === '-') {
    return '-';
  }
  return unit ? `${formattedValue} ${unit}` : formattedValue;
};



export const formatMarketPercent = (value: unknown): string => {
  const formattedValue = formatMarketNumber(value);
  return formattedValue === '-' ? '-' : `${formattedValue}%`;
};



export const formatMarketHighLow = (high: unknown, low: unknown): string => {
  const highText = formatMarketNumber(high, { zeroAsMissing: true });
  const lowText = formatMarketNumber(low, { zeroAsMissing: true });
  return highText === '-' && lowText === '-' ? '-' : `${highText} / ${lowText}`;
};



export type MarketReviewCatalystItem = NonNullable<MarketReviewPayload['catalysts']>[number];



export const formatCatalystDirection = (
  direction: MarketReviewCatalystItem['direction'],
  text: { catalystDirection: Record<string, string> },
): string | null => {
  if (!direction || typeof direction !== 'string') {
    return null;
  }
  return text.catalystDirection[direction] || null;
};



export const MARKET_REVIEW_TEXT: Record<ReportLanguage, {
  fullReview: string;
  overview: string;
  reviewSummary: string;
  noReviewSummary: string;
  noSentimentScore: string;
  rotationAndFunds: string;
  noRotationView: string;
  riskAndWatch: string;
  noRiskWatch: string;
  structuredMarketData: string;
  noBreadthData: string;
  advancers: string;
  decliners: string;
  limitUpDown: string;
  turnover: string;
  index: string;
  last: string;
  change: string;
  highLow: string;
  industryBoards: string;
  conceptBoards: string;
  sampledThemes: string;
  leading: string;
  lagging: string;
  /** ---- Issue #1584 optional structured fields ---- */
  temperature: string;
  marketStatus: string;
  positionAdvice: string;
  coreConclusion: string;
  divergenceDiagnosis: string;
  styleRotation: string;
  catalysts: string;
  nextDayPlan: string;
  invalidation: string;
  notes: string;
  crossMarketNote: string;
  catalystDirection: Record<string, string>;
  digestedLabel: string;
  notDigestedLabel: string;
}> = {
  zh: {
    fullReview: '复盘正文',
    overview: '复盘概览',
    reviewSummary: '复盘摘要',
    noReviewSummary: '暂无摘要',
    noSentimentScore: '暂无评分',
    rotationAndFunds: '轮动与资金',
    noRotationView: '暂无轮动观点',
    riskAndWatch: '风险与观察',
    noRiskWatch: '暂无观察重点',
    structuredMarketData: '结构化大盘数据',
    noBreadthData: '暂无数据',
    advancers: '上涨家数',
    decliners: '下跌家数',
    limitUpDown: '涨停/跌停',
    turnover: '成交额',
    index: '指数',
    last: '最新',
    change: '涨跌幅',
    highLow: '高/低',
    industryBoards: '行业板块',
    conceptBoards: '题材',
    sampledThemes: '东方财富板块异动样本，按涨跌幅排序。',
    leading: '领涨',
    lagging: '领跌',
    temperature: '市场温度',
    marketStatus: '市场状态',
    positionAdvice: '建议仓位',
    coreConclusion: '核心结论',
    divergenceDiagnosis: '宽度分化诊断',
    styleRotation: '风格轮动',
    catalysts: '消息催化',
    nextDayPlan: '明日计划',
    invalidation: '失效条件',
    notes: '备注',
    crossMarketNote: '跨市场参考',
    catalystDirection: { bullish: '利好', bearish: '利空', neutral: '中性' },
    digestedLabel: '已消化',
    notDigestedLabel: '未消化',
  },
  en: {
    fullReview: 'Review Body',
    overview: 'Review Overview',
    reviewSummary: 'Review Summary',
    noReviewSummary: 'No review summary yet',
    noSentimentScore: 'No score yet',
    rotationAndFunds: 'Rotation & Funds',
    noRotationView: 'No rotation view yet',
    riskAndWatch: 'Risks & Watchlist',
    noRiskWatch: 'No key observations yet',
    structuredMarketData: 'Structured Market Data',
    noBreadthData: 'No data',
    advancers: 'Advancers',
    decliners: 'Decliners',
    limitUpDown: 'Limit Up/Down',
    turnover: 'Turnover',
    index: 'Index',
    last: 'Last',
    change: 'Change',
    highLow: 'High/Low',
    industryBoards: 'Industry Sectors',
    conceptBoards: 'Themes',
    sampledThemes: 'Eastmoney board-movers sample, ranked by price change.',
    leading: 'Leading',
    lagging: 'Lagging',
    temperature: 'Market Temperature',
    marketStatus: 'Market Status',
    positionAdvice: 'Position Advice',
    coreConclusion: 'Core Conclusion',
    divergenceDiagnosis: 'Breadth Divergence',
    styleRotation: 'Style Rotation',
    catalysts: 'News Catalysts',
    nextDayPlan: 'Next-Day Plan',
    invalidation: 'Invalidation',
    notes: 'Notes',
    crossMarketNote: 'Cross-Market Note',
    catalystDirection: { bullish: 'Bullish', bearish: 'Bearish', neutral: 'Neutral' },
    digestedLabel: 'Digested',
    notDigestedLabel: 'Not digested',
  },
  ko: {
    fullReview: '리뷰 본문',
    overview: '리뷰 개요',
    reviewSummary: '리뷰 요약',
    noReviewSummary: '요약 없음',
    noSentimentScore: '점수 없음',
    rotationAndFunds: '순환과 자금',
    noRotationView: '순환 관점 없음',
    riskAndWatch: '리스크와 관찰',
    noRiskWatch: '관찰 포인트 없음',
    structuredMarketData: '구조화 시장 데이터',
    noBreadthData: '데이터 없음',
    advancers: '상승 종목 수',
    decliners: '하락 종목 수',
    limitUpDown: '상한가/하한가',
    turnover: '거래대금',
    index: '지수',
    last: '현재',
    change: '등락률',
    highLow: '고가/저가',
    industryBoards: '업종 섹터',
    conceptBoards: '테마 섹터',
    sampledThemes: '이스트머니 업종·테마 변동 표본을 등락률순으로 정렬했습니다.',
    leading: '강세',
    lagging: '약세',
    temperature: '시장 온도',
    marketStatus: '시장 상태',
    positionAdvice: '포지션 권고',
    coreConclusion: '핵심 결론',
    divergenceDiagnosis: '지수-개별주 괴리 진단',
    styleRotation: '스타일 로테이션',
    catalysts: '뉴스 촉매',
    nextDayPlan: '익일 계획',
    invalidation: '무효 조건',
    notes: '메모',
    crossMarketNote: '교차 시장 참고',
    catalystDirection: { bullish: '강세', bearish: '약세', neutral: '중립' },
    digestedLabel: '소화됨',
    notDigestedLabel: '미소화',
  },
};



export const formatRankingChange = (value: unknown): string => {
  const numeric = typeof value === 'number' ? value : Number(String(value ?? '').replace(/%$/, ''));
  if (!Number.isFinite(numeric)) {
    return '-';
  }
  const sign = numeric > 0 ? '+' : '';
  return `${sign}${numeric.toFixed(2)}%`;
};

export function buildMarketReviewInsightCards(
  marketReviewText: (typeof MARKET_REVIEW_TEXT)[ReportLanguage],
  marketSentiment: string,
  summary: AnalysisReport['summary'] | undefined,
) {
  return [
    {
      icon: FileText,
      label: marketReviewText.reviewSummary,
      value: summary?.analysisSummary || marketReviewText.noReviewSummary,
    },
    {
      icon: Gauge,
      label: marketSentiment,
      value: summary?.sentimentScore !== undefined
        ? `${summary.sentimentScore} / 100`
        : marketReviewText.noSentimentScore,
    },
    {
      icon: Layers,
      label: marketReviewText.rotationAndFunds,
      value: summary?.operationAdvice || marketReviewText.noRotationView,
    },
    {
      icon: ShieldAlert,
      label: marketReviewText.riskAndWatch,
      value: summary?.trendPrediction || marketReviewText.noRiskWatch,
    },
  ];
}
