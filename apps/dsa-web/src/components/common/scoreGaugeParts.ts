export type SentimentKey = 'greed' | 'neutral' | 'fear';

export type ScoreGaugeSize = 'sm' | 'md' | 'lg';

export type GaugeVisualStyle = {
  svgFilter?: string;
  glowBlur: number;
  glowOpacity: number;
  glowStrokeExtra: number;
  valueTextShadow?: string;
};

export interface ScoreGaugeSizeConfig {
  width: number;
  stroke: number;
  fontSize: string;
  labelSize: string;
  gap: number;
}

export const SCORE_GAUGE_SIZE_CONFIG: Record<ScoreGaugeSize, ScoreGaugeSizeConfig> = {
  sm: { width: 100, stroke: 8, fontSize: 'text-2xl', labelSize: 'text-xs', gap: 6 },
  md: { width: 140, stroke: 10, fontSize: 'text-4xl', labelSize: 'text-sm', gap: 8 },
  lg: { width: 180, stroke: 12, fontSize: 'text-5xl', labelSize: 'text-base', gap: 10 },
};

export interface SentimentColorConfig {
  color: string;
  glowFilter: string;
  lightColor: string;
  lightEndColor: string;
}

export const SENTIMENT_COLOR_CONFIG: Record<SentimentKey, SentimentColorConfig> = {
  greed: {
    color: '#00d4ff',       // Cyan
    glowFilter: 'rgba(0, 212, 255, 0.66)',
    lightColor: '#22d3ee',  // Lighter cyan
    lightEndColor: '#0891b2', // Darker cyan
  },
  neutral: {
    color: '#a855f7',       // Purple
    glowFilter: 'rgba(168, 85, 247, 0.66)',
    lightColor: '#c084fc',  // Lighter purple
    lightEndColor: '#9333ea', // Darker purple
  },
  fear: {
    color: '#ff4466',       // Red
    glowFilter: 'rgba(255, 68, 102, 0.66)',
    lightColor: '#fb7185',  // Lighter rose
    lightEndColor: '#e11d48', // Darker rose
  },
};

export function getSentimentKey(score: number): SentimentKey {
  if (score >= 60) return 'greed';
  if (score >= 40) return 'neutral';
  return 'fear';
}

export function resolveGaugeVisualStyle(
  isDark: boolean,
  glowFilter: string,
  gap: number,
): GaugeVisualStyle {
  return isDark
    ? {
        svgFilter: `drop-shadow(0 0 12px ${glowFilter})`,
        glowBlur: 4,
        glowOpacity: 0.3,
        glowStrokeExtra: gap,
        valueTextShadow: `0 0 30px ${glowFilter}`,
      }
    : {
        svgFilter: `drop-shadow(0 0 8px ${glowFilter.replace('0.66', '0.28')})`,
        glowBlur: 3.4,
        glowOpacity: 0.26,
        glowStrokeExtra: Math.max(3, gap * 0.55),
        valueTextShadow: `0 0 16px ${glowFilter.replace('0.66', '0.22')}`,
      };
}
