import { useUiLanguage } from '../../contexts/UiLanguageContext';
import type { RunFlowEdge, RunFlowLane, RunFlowNode, RunFlowStatus } from '../../types/runFlow';
import { getNodeDisplayOrder } from './utils';



export type RunFlowT = ReturnType<typeof useUiLanguage>['t'];



export interface RunFlowGraphProps {
  lanes: RunFlowLane[];
  nodes: RunFlowNode[];
  edges: RunFlowEdge[];
  selectedNodeId?: string | null;
  expandedNodeIds?: Set<string>;
  onSelectNode?: (node: RunFlowNode) => void;
  onToggleExpanded?: (nodeId: string) => void;
}



export type PositionedNode = RunFlowNode & {
  x: number;
  y: number;
  width: number;
  height: number;
  row: number;
  laneIndex: number;
  compact?: boolean;
  expandedGroupId?: string;
};



export interface DataSourceBlock {
  id: string;
  nodes: RunFlowNode[];
}



export type EdgePort = 'top' | 'right' | 'bottom' | 'left';


export type EdgeFocusLevel = 'none' | 'direct' | 'internal';



export interface PortPoint {
  x: number;
  y: number;
  side: EdgePort;
}



export interface LaneMetrics {
  laneWidth: number;
  nodeWidth: number;
}



export const DEFAULT_LANE_WIDTH = 260;


export const DEFAULT_NODE_WIDTH = 224;


export const LANE_METRICS: Record<string, LaneMetrics> = {
  entry: { laneWidth: 220, nodeWidth: 188 },
  data_source: { laneWidth: 292, nodeWidth: 244 },
  analysis: { laneWidth: 260, nodeWidth: 224 },
  artifact: { laneWidth: 220, nodeWidth: 188 },
};


export const NODE_HEIGHT = 112;


export const COMPACT_NODE_HEIGHT = 96;


export const HEADER_HEIGHT = 42;


export const ROW_HEIGHT = 140;


export const ENTRY_ROW_HEIGHT = 152;


export const ARTIFACT_ROW_HEIGHT = 152;


export const DATA_SOURCE_ATTEMPT_GAP = 42;


export const DATA_SOURCE_BLOCK_GAP = 40;


export const DATA_SOURCE_GROUP_X_PADDING = 18;


export const DATA_SOURCE_GROUP_TOP_PADDING = 18;


export const DATA_SOURCE_GROUP_BOTTOM_PADDING = 18;


export const LEFT_PADDING = 20;


export const TOP_PADDING = 18;


export const BOTTOM_PADDING = 30;



export const getEdgeStroke = (status: RunFlowStatus): string => {
  if (status === 'failed' || status === 'timeout') return 'hsl(var(--destructive))';
  if (status === 'fallback' || status === 'degraded' || status === 'cancel_requested') return 'hsl(var(--warning))';
  if (status === 'success') return 'hsl(var(--success))';
  if (status === 'running') return 'hsl(var(--primary))';
  return 'hsl(var(--muted-text))';
};



export const getEdgeFocusRank = (level: EdgeFocusLevel): number => {
  if (level === 'internal') return 2;
  if (level === 'direct') return 1;
  return 0;
};



export const getEdgeStrokeWidth = (edge: RunFlowEdge, focusLevel: EdgeFocusLevel): number => {
  const isFallbackPath = edge.kind === 'fallback' || edge.kind === 'retry';
  if (focusLevel === 'internal') {
    return isFallbackPath ? 3.5 : 3;
  }
  if (focusLevel === 'direct') {
    return isFallbackPath ? 3 : 2.4;
  }
  return isFallbackPath ? 2.5 : 1.75;
};



export const getEdgeOpacity = (selectedNodeId: string | null | undefined, focusLevel: EdgeFocusLevel): number => {
  if (!selectedNodeId) return 0.68;
  if (focusLevel === 'internal') return 0.95;
  if (focusLevel === 'direct') return 0.82;
  return 0.18;
};



export const findAvailableRow = (occupiedRows: Set<number>, preferredRow: number): number => {
  const safePreferred = Math.max(0, preferredRow);
  for (let distance = 0; distance < 1000; distance += 1) {
    const lower = safePreferred - distance;
    const upper = safePreferred + distance;
    if (lower >= 0 && !occupiedRows.has(lower)) {
      return lower;
    }
    if (!occupiedRows.has(upper)) {
      return upper;
    }
  }
  return occupiedRows.size;
};



export const getAnchorOffset = (total: number, index: number, height: number): number => {
  if (total <= 1) {
    return height / 2;
  }
  const step = height / (total + 1);
  return step * (index + 1);
};



export const getCenteredTrackOffset = (total: number, index: number, step = 12): number => (
  (index - (total - 1) / 2) * step
);



export const getLaneMetrics = (laneId: string): LaneMetrics => (
  LANE_METRICS[laneId] || { laneWidth: DEFAULT_LANE_WIDTH, nodeWidth: DEFAULT_NODE_WIDTH }
);



export const getLaneRowHeight = (laneId: string): number => (
  laneId === 'entry' ? ENTRY_ROW_HEIGHT : (laneId === 'artifact' ? ARTIFACT_ROW_HEIGHT : ROW_HEIGHT)
);



export const isExpandableNode = (node: RunFlowNode): boolean => node.metadata?.topologyGroup === 'provider_attempts';



export const EN_EDGE_LABEL_OVERRIDES: Record<string, string> = {
  '降级': 'Fallback',
  '重试': 'Retry',
  '生成': 'Generate',
  '保存': 'Save',
  '通知': 'Notify',
};



export const getEdgeLabel = (
  label: string | null | undefined,
  t: RunFlowT,
  language: 'zh' | 'en',
): string | null => {
  if (!label) return null;
  if (label === '调用') return t('runFlow.edgeLabel.invoke');
  if (label === '详情') return t('runFlow.edgeLabel.details');
  if (language === 'en' && Object.hasOwn(EN_EDGE_LABEL_OVERRIDES, label)) {
    return EN_EDGE_LABEL_OVERRIDES[label];
  }
  return label;
};



export const metadataString = (node: RunFlowNode, key: string): string | null => {
  const value = node.metadata?.[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
};



export const dataTypeFromNode = (node: RunFlowNode): string | null => metadataString(node, 'data_type');



export const topologyParentIdFromNode = (node: RunFlowNode): string | null => metadataString(node, 'topologyParentId');



export const topologyRoleFromNode = (node: RunFlowNode): string | null => metadataString(node, 'topologyRole');



export const topologyOrderFromNode = (node: RunFlowNode): number | null => {
  const value = node.metadata?.topologyOrder;
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
};



export const isExpandedProviderGroup = (node: RunFlowNode, expandedNodeIds?: Set<string>): boolean => (
  isExpandableNode(node) && (expandedNodeIds?.has(node.id) || node.metadata?.expanded === true)
);



export const portPoint = (node: PositionedNode, side: EdgePort, offset = 0): PortPoint => {
  if (side === 'top') {
    return { x: node.x + node.width / 2 + offset, y: node.y, side };
  }
  if (side === 'bottom') {
    return { x: node.x + node.width / 2 + offset, y: node.y + node.height, side };
  }
  if (side === 'left') {
    return { x: node.x, y: node.y + node.height / 2 + offset, side };
  }
  return { x: node.x + node.width, y: node.y + node.height / 2 + offset, side };
};



export const chooseEdgePorts = (
  edge: RunFlowEdge,
  from: PositionedNode,
  to: PositionedNode,
): { startSide: EdgePort; endSide: EdgePort; vertical: boolean } => {
  const sameLane = from.lane === to.lane;
  const verticalDistance = Math.abs(to.y - from.y);
  const isVerticalRelation = verticalDistance >= ROW_HEIGHT / 2;

  if (sameLane && isVerticalRelation) {
    return to.y >= from.y
      ? { startSide: 'bottom', endSide: 'top', vertical: true }
      : { startSide: 'top', endSide: 'bottom', vertical: true };
  }

  if ((edge.kind === 'fallback' || edge.kind === 'retry') && isVerticalRelation && Math.abs(to.x - from.x) < DEFAULT_LANE_WIDTH * 1.25) {
    return to.y >= from.y
      ? { startSide: 'bottom', endSide: 'top', vertical: true }
      : { startSide: 'top', endSide: 'bottom', vertical: true };
  }

  return to.x >= from.x
    ? { startSide: 'right', endSide: 'left', vertical: false }
    : { startSide: 'left', endSide: 'right', vertical: false };
};



export const orthogonalPath = (start: PortPoint, end: PortPoint): string => {
  if ((start.side === 'top' || start.side === 'bottom') && (end.side === 'top' || end.side === 'bottom')) {
    if (Math.abs(start.x - end.x) < 1) {
      return `M ${start.x} ${start.y} V ${end.y}`;
    }
    const midY = (start.y + end.y) / 2;
    return `M ${start.x} ${start.y} V ${midY} H ${end.x} V ${end.y}`;
  }

  const midX = (start.x + end.x) / 2;
  return `M ${start.x} ${start.y} H ${midX} V ${end.y} H ${end.x}`;
};



export const nodeTimeOrder = (node: RunFlowNode): number | null => {
  const rawTime = node.startedAt || node.endedAt;
  if (!rawTime) {
    return null;
  }
  const parsed = Date.parse(rawTime);
  return Number.isFinite(parsed) ? parsed : null;
};



export const compareLaneNodes = (
  laneId: string,
  left: RunFlowNode,
  right: RunFlowNode,
  originalIndex: Map<string, number>,
): number => {
  const leftOriginal = originalIndex.get(left.id) ?? 0;
  const rightOriginal = originalIndex.get(right.id) ?? 0;
  if (laneId === 'data_source') {
    const leftTime = nodeTimeOrder(left);
    const rightTime = nodeTimeOrder(right);
    if (leftTime !== null || rightTime !== null) {
      return (leftTime ?? Number.MAX_SAFE_INTEGER) - (rightTime ?? Number.MAX_SAFE_INTEGER)
        || getNodeDisplayOrder(left, leftOriginal) - getNodeDisplayOrder(right, rightOriginal);
    }
  }
  return getNodeDisplayOrder(left, leftOriginal) - getNodeDisplayOrder(right, rightOriginal);
};



export const buildDataSourceBlocks = (
  laneNodes: RunFlowNode[],
  originalIndex: Map<string, number>,
  expandedNodeIds?: Set<string>,
): DataSourceBlock[] => {
  const expandedGroupByDataType = new Map<string, RunFlowNode>();
  const expandedGroupById = new Map<string, RunFlowNode>();
  laneNodes.forEach((node) => {
    const dataType = dataTypeFromNode(node);
    if (dataType && isExpandedProviderGroup(node, expandedNodeIds)) {
      expandedGroupByDataType.set(dataType, node);
      expandedGroupById.set(node.id, node);
    }
  });

  const attemptGroupIdByNodeId = new Map<string, string>();
  const attemptsByGroupId = new Map<string, RunFlowNode[]>();
  laneNodes.forEach((node) => {
    if (isExpandableNode(node)) {
      return;
    }
    const explicitParentId = topologyParentIdFromNode(node);
    const providerAttemptLike = topologyRoleFromNode(node) === 'provider_attempt'
      || Boolean(explicitParentId)
      || node.id.startsWith('provider_');
    const dataType = dataTypeFromNode(node);
    const fallbackGroup = dataType ? expandedGroupByDataType.get(dataType) : null;
    const groupId = explicitParentId && expandedGroupById.has(explicitParentId)
      ? explicitParentId
      : (providerAttemptLike ? fallbackGroup?.id : undefined);
    if (!groupId || !expandedGroupById.has(groupId)) {
      return;
    }
    const attempts = attemptsByGroupId.get(groupId) || [];
    attempts.push(node);
    attemptsByGroupId.set(groupId, attempts);
    attemptGroupIdByNodeId.set(node.id, groupId);
  });

  const topLevelNodes = laneNodes
    .filter((node) => !attemptGroupIdByNodeId.has(node.id))
    .sort((left, right) => compareLaneNodes('data_source', left, right, originalIndex));

  return topLevelNodes.map((node) => {
    if (!isExpandedProviderGroup(node, expandedNodeIds)) {
      return { id: node.id, nodes: [node] };
    }
    const attempts = [...(attemptsByGroupId.get(node.id) || [])].sort((left, right) => (
      (topologyOrderFromNode(left) ?? Number.MAX_SAFE_INTEGER) - (topologyOrderFromNode(right) ?? Number.MAX_SAFE_INTEGER)
      || (nodeTimeOrder(left) ?? Number.MAX_SAFE_INTEGER) - (nodeTimeOrder(right) ?? Number.MAX_SAFE_INTEGER)
      || getNodeDisplayOrder(left, originalIndex.get(left.id) ?? 0) - getNodeDisplayOrder(right, originalIndex.get(right.id) ?? 0)
    ));
    return { id: node.id, nodes: [node, ...attempts] };
  });
};
