import type { ComponentType } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  Database,
  Gauge,
  Home,
  ListFilter,
  MessageSquareQuote,
  Settings2,
} from 'lucide-react';
import type { UiTextKey } from './i18n/uiText';

export type NavGroupKey = 'research' | 'portfolio' | 'system';

export type AppRouteId =
  | 'home'
  | 'chat'
  | 'screening'
  | 'portfolio'
  | 'decision-signals'
  | 'backtest'
  | 'alerts'
  | 'data'
  | 'usage'
  | 'settings';

export type AppRouteMeta = {
  key: AppRouteId;
  to: string;
  labelKey: UiTextKey;
  titleKey: UiTextKey;
  descriptionKey: UiTextKey;
  group: NavGroupKey;
  icon: ComponentType<{ className?: string }>;
  exact?: boolean;
  badge?: 'completion';
  /** Step number in the 选股 -> 个股分析 -> 问股 analysis flow. */
  flowStep?: number;
};

/**
 * Single source of truth for the app's navigation and route metadata.
 * Keep the analysis-flow trio adjacent and in flow order.
 */
export const APP_ROUTES: AppRouteMeta[] = [
  {
    key: 'screening',
    to: '/screening',
    labelKey: 'layout.nav.screening',
    titleKey: 'layout.route.screening.title',
    descriptionKey: 'layout.route.screening.description',
    group: 'research',
    icon: ListFilter,
    flowStep: 1,
  },
  {
    key: 'home',
    to: '/',
    labelKey: 'layout.nav.home',
    titleKey: 'layout.route.home.title',
    descriptionKey: 'layout.route.home.description',
    group: 'research',
    icon: Home,
    exact: true,
    flowStep: 2,
  },
  {
    key: 'chat',
    to: '/chat',
    labelKey: 'layout.nav.chat',
    titleKey: 'layout.route.chat.title',
    descriptionKey: 'layout.route.chat.description',
    group: 'research',
    icon: MessageSquareQuote,
    badge: 'completion',
    flowStep: 3,
  },
  {
    key: 'portfolio',
    to: '/portfolio',
    labelKey: 'layout.nav.portfolio',
    titleKey: 'layout.route.portfolio.title',
    descriptionKey: 'layout.route.portfolio.description',
    group: 'portfolio',
    icon: BriefcaseBusiness,
  },
  {
    key: 'decision-signals',
    to: '/decision-signals',
    labelKey: 'layout.nav.decisionSignals',
    titleKey: 'layout.route.decisionSignals.title',
    descriptionKey: 'layout.route.decisionSignals.description',
    group: 'portfolio',
    icon: Activity,
  },
  {
    key: 'backtest',
    to: '/backtest',
    labelKey: 'layout.nav.backtest',
    titleKey: 'layout.route.backtest.title',
    descriptionKey: 'layout.route.backtest.description',
    group: 'portfolio',
    icon: BarChart3,
  },
  {
    key: 'alerts',
    to: '/alerts',
    labelKey: 'layout.nav.alerts',
    titleKey: 'layout.route.alerts.title',
    descriptionKey: 'layout.route.alerts.description',
    group: 'portfolio',
    icon: Bell,
  },
  {
    key: 'data',
    to: '/data',
    labelKey: 'layout.nav.dataCenter',
    titleKey: 'layout.route.dataCenter.title',
    descriptionKey: 'layout.route.dataCenter.description',
    group: 'system',
    icon: Database,
  },
  {
    key: 'usage',
    to: '/usage',
    labelKey: 'layout.nav.usage',
    titleKey: 'layout.route.usage.title',
    descriptionKey: 'layout.route.usage.description',
    group: 'system',
    icon: Gauge,
  },
  {
    key: 'settings',
    to: '/settings',
    labelKey: 'layout.nav.settings',
    titleKey: 'layout.route.settings.title',
    descriptionKey: 'layout.route.settings.description',
    group: 'system',
    icon: Settings2,
  },
];

export type NavGroup = {
  key: NavGroupKey;
  labelKey: UiTextKey;
  items: AppRouteMeta[];
};

export const NAV_GROUPS: NavGroup[] = (
  ['research', 'portfolio', 'system'] as const
).map((group) => ({
  key: group,
  labelKey: `layout.navGroup.${group}` as UiTextKey,
  items: APP_ROUTES.filter((route) => route.group === group),
}));

export const ANALYSIS_FLOW = APP_ROUTES
  .filter((route) => route.flowStep !== undefined)
  .sort((left, right) => (left.flowStep ?? 0) - (right.flowStep ?? 0));
