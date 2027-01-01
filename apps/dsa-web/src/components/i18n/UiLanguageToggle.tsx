import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Check, Languages } from 'lucide-react';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { cn } from '../../utils/cn';

type UiLanguageToggleVariant = 'default' | 'nav' | 'rail' | 'topbar';

interface UiLanguageToggleProps {
  variant?: UiLanguageToggleVariant;
  collapsed?: boolean;
  wrapperClassName?: string;
  triggerClassName?: string;
  triggerActiveClassName?: string;
  iconClassName?: string;
  labelClassName?: string;
}

const TOPBAR_LANGUAGES = [
  { value: 'zh', labelKey: 'language.name.zh' },
  { value: 'en', labelKey: 'language.name.en' },
] as const;

export const UiLanguageToggle: React.FC<UiLanguageToggleProps> = ({
  variant = 'default',
  collapsed = false,
  wrapperClassName,
  triggerClassName,
  triggerActiveClassName,
  iconClassName,
  labelClassName,
}) => {
  const { language, setLanguage, t } = useUiLanguage();
  const nextLanguage = language === 'zh' ? 'en' : 'zh';
  const isNavVariant = variant === 'nav';
  const isRailVariant = variant === 'rail';
  const isTopbarVariant = variant === 'topbar';
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const label = language === 'zh' ? t('language.uiLanguage') : t('language.current');

  useEffect(() => {
    if (!isTopbarVariant || !open) {
      return undefined;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isTopbarVariant, open]);

  if (isTopbarVariant) {
    return (
      <div className="relative inline-flex" ref={containerRef}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="topbar-icon-btn h-8 w-8 text-[11px] font-semibold"
          aria-label={t('language.toggle')}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls="topbar-language-menu"
        >
          <span aria-hidden="true">{language === 'zh' ? t('language.short.zh') : t('language.short.en')}</span>
        </button>
        {open ? (
          <div
            id="topbar-language-menu"
            role="menu"
            aria-label={t('language.uiLanguage')}
            className="absolute right-0 top-full z-[100] mt-1.5 min-w-[132px] rounded-[8px] border border-border bg-popover p-1 text-popover-foreground"
          >
            {TOPBAR_LANGUAGES.map(({ value, labelKey }) => {
              const isActive = language === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isActive}
                  onClick={() => {
                    setLanguage(value);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-[4px] px-2.5 py-[7px] text-left text-xs text-foreground transition-colors hover:bg-hover"
                >
                  <span>{t(labelKey)}</span>
                  {isActive ? <Check className="h-3 w-3 text-primary" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={cn('relative', isRailVariant ? 'w-full' : '', wrapperClassName)}>
      <button
        type="button"
        onClick={() => setLanguage(nextLanguage)}
        className={cn(
          triggerClassName
            ? triggerClassName
            : isRailVariant
              ? 'flex h-[var(--nav-item-height)] w-full items-center justify-center gap-2.5 rounded-2xl border border-transparent px-2 text-sm leading-none text-secondary-text transition-all hover:bg-[var(--nav-hover-bg)] hover:text-foreground'
              : isNavVariant
                ? 'group relative flex h-12 w-full select-none items-center gap-3 rounded-[1.35rem] border border-transparent px-4 text-sm text-secondary-text transition-all duration-300 hover:bg-hover hover:text-foreground'
                : 'inline-flex h-10 items-center gap-2 rounded-xl border border-border/70 bg-card/80 px-3 text-sm text-secondary-text shadow-soft-card transition-colors hover:bg-hover hover:text-foreground',
          triggerActiveClassName,
          isNavVariant && collapsed ? 'justify-center px-2' : ''
        )}
        aria-label={t('language.toggle')}
        title={t('language.toggle')}
      >
        <Languages className={iconClassName ?? cn('shrink-0', isRailVariant ? 'h-[18px] w-[18px]' : isNavVariant ? 'h-5 w-5' : 'h-4 w-4')} />
        {isRailVariant ? (
          <span className={labelClassName}>{language === 'zh' ? t('language.short.zh') : t('language.short.en')}</span>
        ) : isNavVariant ? (
          collapsed ? null : <span className="truncate text-[1.02rem] font-medium">{label}</span>
        ) : (
          <span className="hidden sm:inline">{label}</span>
        )}
      </button>
    </div>
  );
};
