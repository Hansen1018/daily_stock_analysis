import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Tooltip } from '../Tooltip';

describe('Tooltip', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens on hover or focus, closes on blur or Escape, and wraps within viewport bounds', async () => {
    render(
      <Tooltip
        content="AlphaSift: multi-market daily screening & public T+N paper track record"
        focusable
      >
        <button type="button">AlphaSift Daily Picks</button>
      </Tooltip>,
    );

    const triggerButton = screen.getByRole('button', { name: 'AlphaSift Daily Picks' });
    const triggerWrapper = triggerButton.parentElement!;

    fireEvent.focus(triggerWrapper);
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('AlphaSift: multi-market daily screening & public T+N paper track record');
    expect(tooltip.className).not.toContain('min-w-max');
    expect(tooltip.className).toContain('w-max');
    expect(tooltip.className).toContain('max-w-[min(18rem,calc(100vw-1rem))]');
    expect(tooltip.className).toContain('whitespace-normal');
    expect(tooltip.className).toContain('break-words');

    fireEvent.keyDown(triggerWrapper, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.mouseEnter(triggerWrapper);
    expect(await screen.findByRole('tooltip')).toBeInTheDocument();

    fireEvent.blur(triggerWrapper);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('opens on the requested side and exposes the shadcn tooltip content state', async () => {
    render(
      <Tooltip content="Long wrapped tooltip content on narrow viewport" side="bottom">
        <a href="https://alphasift.zhulinsen.tech/?lang=en">AlphaSift Daily Picks</a>
      </Tooltip>,
    );

    const link = screen.getByRole('link', { name: 'AlphaSift Daily Picks' });
    fireEvent.focus(link.parentElement!);

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Long wrapped tooltip content on narrow viewport');
    expect(tooltip).toHaveAttribute('data-side', 'bottom');
    expect(tooltip).toHaveAttribute('data-slot', 'tooltip-content');
  });
});
