import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScoreGauge } from '../ScoreGauge';
import {
  getSentimentKey,
  resolveGaugeVisualStyle,
  SCORE_GAUGE_SIZE_CONFIG,
} from '../scoreGaugeParts';

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'dark' }),
}));

describe('scoreGaugeParts', () => {
  it('maps scores to the three sentiment buckets', () => {
    expect(getSentimentKey(60)).toBe('greed');
    expect(getSentimentKey(59)).toBe('neutral');
    expect(getSentimentKey(40)).toBe('neutral');
    expect(getSentimentKey(39)).toBe('fear');
  });

  it('keeps the expected size presets and dark/light glow styles', () => {
    expect(SCORE_GAUGE_SIZE_CONFIG.sm.width).toBe(100);
    expect(SCORE_GAUGE_SIZE_CONFIG.md.width).toBe(140);
    expect(SCORE_GAUGE_SIZE_CONFIG.lg.width).toBe(180);

    expect(resolveGaugeVisualStyle(true, 'rgba(0, 212, 255, 0.66)', 8).glowBlur).toBe(4);
    expect(resolveGaugeVisualStyle(false, 'rgba(0, 212, 255, 0.66)', 8).glowBlur).toBe(3.4);
  });
});

describe('ScoreGauge', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      callback(performance.now() + 1000);
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the animated score, sentiment label and accessible gauge label', () => {
    render(<ScoreGauge score={88} size="sm" />);

    expect(screen.getByText('88')).toBeInTheDocument();
    expect(screen.getByText('极度乐观')).toBeInTheDocument();
    expect(screen.getByText('恐惧贪婪指数')).toBeInTheDocument();
  });

  it('can hide the labels while keeping the value', () => {
    render(<ScoreGauge score={10} size="lg" showLabel={false} language="en" />);

    expect(screen.getByText('10')).toBeInTheDocument();
    expect(screen.queryByText('Fear & Greed Index')).not.toBeInTheDocument();
    expect(screen.queryByText('VERY BEARISH')).not.toBeInTheDocument();
  });
});
