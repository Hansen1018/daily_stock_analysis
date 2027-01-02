import type { ReportLanguage } from '../../types/analysis';



export interface ReportNewsProps {
  recordId?: number;  // 分析历史记录主键 ID
  limit?: number;
  language?: ReportLanguage;
}



export const NEWS_SOURCE_TEXT = {
  zh: {
    sourceLabel: '参考阅读',
    sourceHint: '这里也可能包含分析后补查或历史匹配的资讯。本次分析收到了哪些数据，请看下方运行状态。',
  },
  en: {
    sourceLabel: 'Further reading',
    sourceHint: 'This list may include later searches or historical matches. See Run Status for analysis inputs.',
  },
  ko: {
    sourceLabel: '참고 자료',
    sourceHint: '분석 후 검색 결과나 과거 뉴스가 포함될 수 있습니다. 분석 입력은 실행 상태에서 확인하세요.',
  },
} as const;
