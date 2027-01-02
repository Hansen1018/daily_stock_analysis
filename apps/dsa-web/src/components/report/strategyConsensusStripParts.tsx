import type { ReportLanguage, StrategyConsensusLevel, StrategyConsensusSummary } from '../../types/analysis';
import { Badge } from '../common';
import type React from 'react';



export interface StrategyConsensusStripProps {
  /** Compact multi-strategy consensus projection from the report API (issue #2071). */
  consensus?: StrategyConsensusSummary | null;
  language?: ReportLanguage;
}



export type BadgeVariant = NonNullable<React.ComponentProps<typeof Badge>['variant']>;



export const CONSENSUS_LEVEL_BADGE: Record<StrategyConsensusLevel, BadgeVariant> = {
  high: 'success',
  medium: 'info',
  low: 'warning',
  insufficient: 'default',
  unknown: 'default',
};
