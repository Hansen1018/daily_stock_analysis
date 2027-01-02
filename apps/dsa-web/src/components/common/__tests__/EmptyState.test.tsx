import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from '../EmptyState';

describe('EmptyState', () => {
  it('renders a framed empty state with optional content', () => {
    const { container } = render(
      <EmptyState
        title="暂无数据"
        description="稍后再试"
        icon={<span data-testid="empty-icon" />}
        action={<button type="button">刷新</button>}
        titleClassName="custom-title"
      />,
    );

    expect(screen.getByRole('heading', { level: 2, name: '暂无数据' })).toHaveClass('custom-title');
    expect(screen.getByText('稍后再试')).toBeInTheDocument();
    expect(screen.getByTestId('empty-icon')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '刷新' })).toBeInTheDocument();
    expect(container.firstChild).toHaveClass('border-dashed');
  });

  it('supports the unframed variant', () => {
    const { container } = render(<EmptyState title="暂无数据" framed={false} />);

    expect(container.firstChild).toHaveClass('w-full', 'text-center');
    expect(container.firstChild).not.toHaveClass('border-dashed');
  });
});
