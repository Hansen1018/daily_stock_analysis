import type React from 'react';
import { useUiLanguage } from '../../contexts/UiLanguageContext';
import { cn } from '../../utils/cn';
import {
  Pagination as UiPagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '../ui/pagination';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

const pageButtonClassName = (isActive: boolean, disabled: boolean) => cn(
  'h-10 min-w-[2.5rem] rounded-xl border px-3 text-sm font-medium transition-all duration-200',
  isActive
    ? 'border-cyan/30 bg-cyan text-slate-950 shadow-lg shadow-cyan/20 hover:bg-cyan hover:text-slate-950'
    : 'border-border/60 bg-elevated text-secondary-text hover:bg-hover hover:text-foreground',
  disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
);

/**
 * Pagination component backed by the shadcn Pagination primitive.
 */
export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  className = '',
}) => {
  const { t } = useUiLanguage();

  if (totalPages <= 1) return null;

  // Build the page list with ellipsis placeholders.
  const getPageNumbers = (): (number | string)[] => {
    const pages: (number | string)[] = [];
    const delta = 2;

    for (let i = 1; i <= totalPages; i++) {
      if (
        i === 1 ||
        i === totalPages ||
        (i >= currentPage - delta && i <= currentPage + delta)
      ) {
        pages.push(i);
      } else if (pages[pages.length - 1] !== '...') {
        pages.push('...');
      }
    }

    return pages;
  };

  const isFirstPage = currentPage === 1;
  const isLastPage = currentPage === totalPages;

  return (
    <UiPagination className={className} aria-label={t('common.pagination')}>
      <PaginationContent className="gap-2">
        <PaginationItem>
          <PaginationPrevious
            aria-label={t('common.previousPage')}
            size="default"
            disabled={isFirstPage}
            className={pageButtonClassName(false, isFirstPage)}
            onClick={() => onPageChange(currentPage - 1)}
          />
        </PaginationItem>

        {getPageNumbers().map((page, index) => (
          <PaginationItem key={`${page}-${index}`}>
            {typeof page === 'number' ? (
              <PaginationLink
                isActive={page === currentPage}
                size="default"
                className={pageButtonClassName(page === currentPage, false)}
                onClick={() => onPageChange(page)}
              >
                {page}
              </PaginationLink>
            ) : (
              <PaginationEllipsis className="h-10 min-w-[2.5rem] px-3 text-muted-text" />
            )}
          </PaginationItem>
        ))}

        <PaginationItem>
          <PaginationNext
            aria-label={t('common.nextPage')}
            size="default"
            disabled={isLastPage}
            className={pageButtonClassName(false, isLastPage)}
            onClick={() => onPageChange(currentPage + 1)}
          />
        </PaginationItem>
      </PaginationContent>
    </UiPagination>
  );
};
