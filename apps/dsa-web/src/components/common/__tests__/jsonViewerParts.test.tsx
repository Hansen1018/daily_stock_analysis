import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderHighlightedLine } from '../jsonViewerParts';

describe('jsonViewerParts', () => {
  it('keeps the original line text while wrapping JSON tokens', () => {
    const { container } = render(<div>{renderHighlightedLine('{"name": true, "count": 12}')}</div>);

    expect(container.textContent).toBe('{"name": true, "count": 12}');
    expect(container.querySelectorAll('span').length).toBeGreaterThan(0);
  });

  it('renders plain text without token spans when there are no JSON tokens', () => {
    const { container } = render(<div>{renderHighlightedLine('plain text')}</div>);

    expect(container.textContent).toBe('plain text');
    expect(container.querySelectorAll('span').length).toBe(0);
  });
});
