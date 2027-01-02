import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from '../Badge';

describe('Badge', () => {
  it('renders variant, size and glow styles', () => {
    render(<Badge variant="success" size="md" glow>成功</Badge>);

    const badge = screen.getByText('成功');
    expect(badge).toHaveClass('text-success', 'text-sm', 'shadow-lg');
  });

  it('forwards arbitrary span attributes', () => {
    render(<Badge aria-label="状态">默认</Badge>);

    expect(screen.getByLabelText('状态')).toHaveTextContent('默认');
  });
});
