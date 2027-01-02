import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusDot } from '../StatusDot';

describe('StatusDot', () => {
  it('is aria-hidden without a label and exposes a labeled dot when provided', () => {
    const { rerender } = render(<StatusDot tone="success" />);
    expect(document.querySelector('[data-slot="status-dot"]')).toHaveAttribute('aria-hidden', 'true');

    rerender(<StatusDot tone="warning" aria-label="运行中" pulse />);
    const dot = screen.getByLabelText('运行中');
    expect(dot).not.toHaveAttribute('aria-hidden');
    expect(dot).toHaveClass('bg-warning', 'animate-pulse');
  });
});
