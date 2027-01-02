import { fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLanguageProvider } from '../../../contexts/UiLanguageContext';
import { Pagination } from '../Pagination';

function renderPagination(overrides: Partial<React.ComponentProps<typeof Pagination>> = {}) {
  const onPageChange = vi.fn();
  const result = render(
    <UiLanguageProvider>
      <Pagination currentPage={1} totalPages={5} onPageChange={onPageChange} {...overrides} />
    </UiLanguageProvider>,
  );
  return { onPageChange, ...result };
}

describe('Pagination', () => {
  beforeEach(() => {
    window.localStorage.setItem('dsa.uiLanguage', 'zh');
  });

  it('renders nothing when there is at most one page', () => {
    const { container } = renderPagination({ totalPages: 1 });

    expect(container).toBeEmptyDOMElement();
  });

  it('renders page numbers with ellipsis and marks the active page', () => {
    const { container, onPageChange } = renderPagination();

    expect(screen.getByRole('navigation', { name: '分页' })).toBeInTheDocument();
    expect(container.querySelector('[data-slot="pagination-ellipsis"]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('button', { name: '4' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('disables previous on the first page and next on the last page', () => {
    const { rerender } = renderPagination();

    expect(screen.getByRole('button', { name: '上一页' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '下一页' })).toBeEnabled();

    rerender(
      <UiLanguageProvider>
        <Pagination currentPage={5} totalPages={5} onPageChange={vi.fn()} />
      </UiLanguageProvider>,
    );

    expect(screen.getByRole('button', { name: '上一页' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '下一页' })).toBeDisabled();
  });
});
