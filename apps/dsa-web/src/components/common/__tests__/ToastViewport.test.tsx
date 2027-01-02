import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ToastViewport } from '../ToastViewport';

describe('ToastViewport', () => {
  it('renders a polite live region and forwards custom classes', () => {
    render(
      <ToastViewport className="toast-stack">
        <div>已保存</div>
      </ToastViewport>,
    );

    const viewport = screen.getByText('已保存').parentElement;
    expect(viewport).toHaveAttribute('data-slot', 'toast-viewport');
    expect(viewport).toHaveAttribute('aria-live', 'polite');
    expect(viewport).toHaveClass('toast-stack');
    expect(viewport).toHaveClass('pointer-events-none');
  });
});
