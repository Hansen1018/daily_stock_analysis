import { fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLanguageProvider } from '../../../contexts/UiLanguageContext';
import { Drawer } from '../Drawer';

function renderDrawer(overrides: Partial<React.ComponentProps<typeof Drawer>> = {}) {
  const onClose = vi.fn();
  const result = render(
    <UiLanguageProvider>
      <Drawer isOpen onClose={onClose} title="详情" {...overrides}>
        <div>drawer content</div>
      </Drawer>
    </UiLanguageProvider>,
  );
  return { onClose, ...result };
}

describe('Drawer', () => {
  beforeEach(() => {
    window.localStorage.setItem('dsa.uiLanguage', 'zh');
  });

  it('does not render anything when closed', () => {
    renderDrawer({ isOpen: false });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders an accessible modal dialog with title and content', () => {
    renderDrawer();

    const dialog = screen.getByRole('dialog', { name: '详情' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('drawer content')).toBeInTheDocument();
  });

  it('closes on Escape and on the close button', () => {
    const { onClose } = renderDrawer();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: '关闭抽屉' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('applies side, width and z-index props', () => {
    renderDrawer({ side: 'left', width: 'max-w-xs', zIndex: 90 });

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('data-side', 'left');
    expect(dialog.className).toContain('max-w-xs');
    expect(dialog).toHaveStyle({ zIndex: '90' });
  });
});
