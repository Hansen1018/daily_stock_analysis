/* eslint-disable react-refresh/only-export-components -- shared helper module is co-located with its rendering components */
import type { AnalysisContextPackOverview, ReportLanguage, RunDiagnosticComponent, RunDiagnosticComponentStatus, RunDiagnosticStatus, RunDiagnosticSummary } from '../../types/analysis';
import { Badge, StatusDot } from '../common';
import type React from 'react';



export interface ReportDiagnosticsProps {
  recordId?: number;
  summary?: RunDiagnosticSummary;
  overview?: AnalysisContextPackOverview | null;
  language?: ReportLanguage;
  onOpenRunFlow?: (recordId: number) => void;
}



export type BadgeVariant = NonNullable<React.ComponentProps<typeof Badge>['variant']>;


export type StatusTone = NonNullable<React.ComponentProps<typeof StatusDot>['tone']>;



export const COMPONENT_ORDER = [
  'realtime_quote',
  'daily_data',
  'news',
  'chip',
  'llm',
  'notification',
  'history',
];



export const TEXT = {
  zh: {
    eyebrow: '运行诊断',
    title: '运行状态',
    loading: '诊断加载中...',
    unavailable: '运行诊断暂不可用',
    noComponents: '暂无组件诊断',
    issues: '异常',
    gaps: '缺少记录',
    incomplete: '记录不完整',
    chip: { estimated: '本地估算', recovered: '已获取', unavailable: '未获取', later: '初始输入无筹码' },
    missingNews: '（初始输入没有新闻，后续是否补充未记录）',
    input: { available: '已进入分析', missing: '未进入分析', not_supported: '不支持此项', fetch_failed: '获取失败，未进入分析', partial: '部分输入', fallback: '备用数据', stale: '数据过期', estimated: '估算数据', unknown: '未记录输入情况' },
    advanced: '高级字段',
    copy: '复制排障信息',
    copied: '已复制',
    copyFailed: '复制失败',
    scope: '抓取 / LLM / 保存 / 通知链路',
    overall: {
      normal: '正常',
      degraded: '部分降级',
      failed: '失败',
      unknown: '未知',
    },
    component: {
      ok: '正常',
      degraded: '已降级',
      failed: '失败',
      unknown: '未知',
      not_configured: '未配置',
      skipped: '已跳过',
    },
  },
  en: {
    eyebrow: 'RUN DIAGNOSTICS',
    title: 'Run Status',
    loading: 'Loading diagnostics...',
    unavailable: 'Diagnostics unavailable',
    noComponents: 'No component diagnostics',
    issues: 'Issues',
    gaps: 'Missing records',
    incomplete: 'Incomplete records',
    chip: { estimated: 'Local estimate', recovered: 'Retrieved', unavailable: 'Unavailable', later: 'Absent from initial inputs' },
    missingNews: 'The initial input had no news. Later additions were not tracked.',
    input: { available: 'Included', missing: 'Not included', not_supported: 'Unsupported', fetch_failed: 'Fetch failed, not included', partial: 'Partial input', fallback: 'Fallback data', stale: 'Stale data', estimated: 'Estimated data', unknown: 'Input not recorded' },
    advanced: 'Advanced Fields',
    copy: 'Copy diagnostics',
    copied: 'Copied',
    copyFailed: 'Copy failed',
    scope: 'Fetch / LLM / save / notification path',
    overall: {
      normal: 'Normal',
      degraded: 'Degraded',
      failed: 'Failed',
      unknown: 'Unknown',
    },
    component: {
      ok: 'Normal',
      degraded: 'Reduced coverage',
      failed: 'Failed',
      unknown: 'Unknown',
      not_configured: 'Not configured',
      skipped: 'Skipped',
    },
  },
  ko: {
    eyebrow: '실행 진단',
    title: '실행 상태',
    loading: '진단 불러오는 중...',
    unavailable: '실행 진단을 사용할 수 없음',
    noComponents: '컴포넌트 진단 없음',
    issues: '이상',
    gaps: '기록 누락',
    incomplete: '기록 불완전',
    chip: { estimated: '로컬 추정치', recovered: '수집 완료', unavailable: '수집 불가', later: '초기 입력에 없음' },
    missingNews: '초기 입력에 뉴스가 없었으며 이후 추가 여부는 기록되지 않았습니다.',
    input: { available: '분석에 포함', missing: '분석에 미포함', not_supported: '지원 안 됨', fetch_failed: '수집 실패로 미포함', partial: '일부 입력', fallback: '대체 데이터', stale: '오래된 데이터', estimated: '추정 데이터', unknown: '입력 기록 없음' },
    advanced: '고급 필드',
    copy: '진단 정보 복사',
    copied: '복사됨',
    copyFailed: '복사 실패',
    scope: '수집 / LLM / 저장 / 알림 경로',
    overall: {
      normal: '정상',
      degraded: '부분 강등',
      failed: '실패',
      unknown: '알 수 없음',
    },
    component: {
      ok: '정상',
      degraded: '일부 제한',
      failed: '실패',
      unknown: '알 수 없음',
      not_configured: '미설정',
      skipped: '건너뜀',
    },
  },
} as const;



export const OVERALL_STATUS_STYLE: Record<RunDiagnosticStatus, { variant: BadgeVariant; tone: StatusTone }> = {
  normal: { variant: 'success', tone: 'success' },
  degraded: { variant: 'warning', tone: 'warning' },
  failed: { variant: 'danger', tone: 'danger' },
  unknown: { variant: 'default', tone: 'neutral' },
};



export const COMPONENT_STATUS_STYLE: Record<RunDiagnosticComponentStatus, { variant: BadgeVariant; tone: StatusTone }> = {
  ok: { variant: 'success', tone: 'success' },
  degraded: { variant: 'warning', tone: 'warning' },
  failed: { variant: 'danger', tone: 'danger' },
  unknown: { variant: 'default', tone: 'neutral' },
  not_configured: { variant: 'default', tone: 'neutral' },
  skipped: { variant: 'default', tone: 'neutral' },
};



export const INPUT_KEYS: Record<string, string> = {
  realtime_quote: 'quote',
  daily_data: 'daily_bars',
  chip: 'chip',
};



export const getOrderedComponents = (
  components?: Record<string, RunDiagnosticComponent>,
): RunDiagnosticComponent[] => {
  const items = Object.values(components || {});
  const ordered = COMPONENT_ORDER
    .map((key) => items.find((component) => component.key === key))
    .filter((component): component is RunDiagnosticComponent => Boolean(component));
  const remaining = items.filter((component) => !COMPONENT_ORDER.includes(component.key));
  return [...ordered, ...remaining];
};
