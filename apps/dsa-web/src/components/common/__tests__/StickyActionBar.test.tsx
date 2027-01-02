import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StickyActionBar } from '../StickyActionBar';

describe('StickyActionBar', () => {
  it('renders children inside the sticky bar and forwards className', () => {
    const { container } = render(
      <StickyActionBar className="custom-bar">
        <button type="button">保存</button>
      </StickyActionBar>,
    );

    expect(container.firstChild).toHaveClass('sticky', 'custom-bar');
    expect(screen.getByRole('button', { name: '保存' })).toBeInTheDocument();
  });
});
