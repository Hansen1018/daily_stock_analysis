import type { UiLanguage } from '../../i18n/uiText';



export interface StrategyOptionItem {
  id: string;
  name: string;
  description: string;
  category?: string | null;
}



export interface StrategyPickerMenuProps {
  options: StrategyOptionItem[];
  selectedId: string;
  language: UiLanguage;
  onSelect: (id: string) => void;
  onClose?: () => void;
  onTabClose?: () => void;
  initialFocusTarget?: 'selected' | 'first' | 'last' | 'search' | null;
  menuId?: string;
  labelledBy?: string;
  className?: string;
}



export const PICKER_UI_TEXT: Record<
  UiLanguage,
  {
    searchPlaceholder: string;
    searchAriaLabel: string;
    clearSearchAriaLabel: string;
    emptyTitle: string;
    resetFilters: string;
  }
> = {
  zh: {
    searchPlaceholder: '搜索策略或因子（如 VCP、布林带、海龟）',
    searchAriaLabel: '搜索分析策略',
    clearSearchAriaLabel: '清空策略搜索',
    emptyTitle: '未找到匹配的策略',
    resetFilters: '重置筛选',
  },
  en: {
    searchPlaceholder: 'Search strategies or factors (e.g. VCP, Bollinger, Turtle)',
    searchAriaLabel: 'Search analysis strategies',
    clearSearchAriaLabel: 'Clear strategy search',
    emptyTitle: 'No matching strategies found',
    resetFilters: 'Reset filters',
  },
};
