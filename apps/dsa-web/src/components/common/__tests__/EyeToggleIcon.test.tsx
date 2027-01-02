import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EyeToggleIcon } from '../EyeToggleIcon';

describe('EyeToggleIcon', () => {
  it('switches the eye path and forwards the className', () => {
    const { container, rerender } = render(<EyeToggleIcon visible={false} className="custom-eye" />);
    const hiddenSvg = container.querySelector('svg');
    expect(hiddenSvg).toHaveClass('custom-eye');
    expect(hiddenSvg).toHaveAttribute('aria-hidden', 'true');
    expect(hiddenSvg?.querySelectorAll('path')).toHaveLength(2);

    rerender(<EyeToggleIcon visible /> );
    const visibleSvg = container.querySelector('svg');
    expect(visibleSvg?.querySelectorAll('path')).toHaveLength(1);
    expect(visibleSvg?.getAttribute('d')).toBeFalsy();
  });
});
