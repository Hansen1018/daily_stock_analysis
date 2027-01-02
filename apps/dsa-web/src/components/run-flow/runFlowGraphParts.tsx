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


export function buildRunFlowGraphLayout({
  laneList,
  nodes,
  edges,
  expandedNodeIds,
}: {
  laneList: RunFlowLane[];
  nodes: RunFlowNode[];
  edges: RunFlowEdge[];
  expandedNodeIds?: Set<string>;
}) {
  const grouped = new Map<string, RunFlowNode[]>();
  const originalIndex = new Map<string, number>();
  const nodeById = new Map<string, RunFlowNode>();
  const laneIndexById = new Map<string, number>();
  const laneOffsets = new Map<string, number>();
  let nextLaneOffset = LEFT_PADDING;
  laneList.forEach((lane, index) => {
    laneIndexById.set(lane.id, index);
    laneOffsets.set(lane.id, nextLaneOffset);
    nextLaneOffset += getLaneMetrics(lane.id).laneWidth;
  });
  nodes.forEach((node, index) => {
    const items = grouped.get(node.lane) || [];
    items.push(node);
    grouped.set(node.lane, items);
    originalIndex.set(node.id, index);
    nodeById.set(node.id, node);
  });

  const dataSourceBlocks = buildDataSourceBlocks(grouped.get('data_source') || [], originalIndex, expandedNodeIds);
  const dataSourceNodeSequence = dataSourceBlocks.flatMap((block) => block.nodes);
  const expandedGroupIdByAttemptId = new Map<string, string>();
  dataSourceBlocks.forEach((block) => {
    if (block.nodes.length <= 1 || !isExpandedProviderGroup(block.nodes[0], expandedNodeIds)) {
      return;
    }
    block.nodes.slice(1).forEach((node) => {
      expandedGroupIdByAttemptId.set(node.id, block.nodes[0].id);
    });
  });

  const validEdges = edges.filter((edge) => nodeById.has(edge.from) && nodeById.has(edge.to));
  const incomingByNode = new Map<string, RunFlowEdge[]>();
  const outgoingByNode = new Map<string, RunFlowEdge[]>();
  validEdges.forEach((edge) => {
    incomingByNode.set(edge.to, [...(incomingByNode.get(edge.to) || []), edge]);
    outgoingByNode.set(edge.from, [...(outgoingByNode.get(edge.from) || []), edge]);
  });

  const laneOrderByNode = new Map<string, number>();
  laneList.forEach((lane) => {
    const laneNodes = lane.id === 'data_source'
      ? dataSourceNodeSequence
      : [...(grouped.get(lane.id) || [])].sort((left, right) => (
        compareLaneNodes(lane.id, left, right, originalIndex)
      ));
    laneNodes.forEach((node, index) => {
      laneOrderByNode.set(node.id, index);
    });
  });

  const preferredRows = new Map<string, number>();
  const visiting = new Set<string>();
  const resolvePreferredRow = (nodeId: string): number => {
    if (preferredRows.has(nodeId)) {
      return preferredRows.get(nodeId) || 0;
    }
    if (visiting.has(nodeId)) {
      return laneOrderByNode.get(nodeId) || 0;
    }
    visiting.add(nodeId);
    const node = nodeById.get(nodeId);
    const baseRow = laneOrderByNode.get(nodeId) || 0;
    if (!node) {
      visiting.delete(nodeId);
      return baseRow;
    }
    const nodeLaneIndex = laneIndexById.get(node.lane) || 0;
    const parentRows = (incomingByNode.get(nodeId) || [])
      .map((edge) => nodeById.get(edge.from))
      .filter((parent): parent is RunFlowNode => Boolean(parent))
      .filter((parent) => (laneIndexById.get(parent.lane) || 0) <= nodeLaneIndex)
      .map((parent) => {
        const parentRow = resolvePreferredRow(parent.id);
        return parent.lane === node.lane ? parentRow + 1 : parentRow;
      });
    const preferredRow = parentRows.length > 0
      ? Math.max(0, Math.round(parentRows.reduce((sum, row) => sum + row, 0) / parentRows.length))
      : baseRow;
    const resolvedRow = Math.max(0, Math.max(baseRow - 1, preferredRow));
    preferredRows.set(nodeId, resolvedRow);
    visiting.delete(nodeId);
    return resolvedRow;
  };

  const positioned = new Map<string, PositionedNode>();
  let maxY = HEADER_HEIGHT + TOP_PADDING;
  laneList.forEach((lane, lanePosition) => {
    const metrics = getLaneMetrics(lane.id);
    if (lane.id === 'data_source') {
      let yCursor = HEADER_HEIGHT + TOP_PADDING;
      let row = 0;
      dataSourceBlocks.forEach((block, blockIndex) => {
        block.nodes.forEach((node, nodeIndex) => {
          const compact = nodeIndex > 0 && expandedGroupIdByAttemptId.has(node.id);
          const height = compact ? COMPACT_NODE_HEIGHT : NODE_HEIGHT;
          positioned.set(node.id, {
            ...node,
            x: laneOffsets.get(lane.id) ?? LEFT_PADDING,
            y: yCursor,
            width: metrics.nodeWidth,
            height,
            row,
            laneIndex: lanePosition,
            compact,
            expandedGroupId: expandedGroupIdByAttemptId.get(node.id),
          });
          maxY = Math.max(maxY, yCursor + height);
          yCursor += height;
          yCursor += nodeIndex < block.nodes.length - 1
            ? DATA_SOURCE_ATTEMPT_GAP
            : (blockIndex < dataSourceBlocks.length - 1 ? DATA_SOURCE_BLOCK_GAP : 0);
          row += 1;
        });
      });
      maxY = Math.max(maxY, yCursor);
      return;
    }

    const laneNodes = [...(grouped.get(lane.id) || [])].sort((left, right) => (
      resolvePreferredRow(left.id) - resolvePreferredRow(right.id)
      || compareLaneNodes(lane.id, left, right, originalIndex)
    ));
    const occupiedRows = new Set<number>();
    const rowHeight = getLaneRowHeight(lane.id);
    laneNodes.forEach((node) => {
      const row = findAvailableRow(occupiedRows, resolvePreferredRow(node.id));
      const y = HEADER_HEIGHT + TOP_PADDING + row * rowHeight;
      occupiedRows.add(row);
      positioned.set(node.id, {
        ...node,
        x: laneOffsets.get(lane.id) ?? LEFT_PADDING,
        y,
        width: metrics.nodeWidth,
        height: NODE_HEIGHT,
        row,
        laneIndex: lanePosition,
      });
      maxY = Math.max(maxY, y + NODE_HEIGHT);
    });
  });

  const expandedGroups = dataSourceBlocks
    .map((block) => {
      if (block.nodes.length <= 1 || !isExpandedProviderGroup(block.nodes[0], expandedNodeIds)) {
        return null;
      }
      const groupNode = positioned.get(block.nodes[0].id);
      const lastNode = positioned.get(block.nodes[block.nodes.length - 1].id);
      if (!groupNode || !lastNode) return null;
      return {
        id: groupNode.id,
        x: groupNode.x - DATA_SOURCE_GROUP_X_PADDING,
        y: groupNode.y - DATA_SOURCE_GROUP_TOP_PADDING,
        width: groupNode.width + DATA_SOURCE_GROUP_X_PADDING * 2,
        height: lastNode.y + lastNode.height - groupNode.y + DATA_SOURCE_GROUP_TOP_PADDING + DATA_SOURCE_GROUP_BOTTOM_PADDING,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const expandedGroupBottom = expandedGroups.reduce((bottom, group) => (
    Math.max(bottom, group.y + group.height)
  ), 0);

  const sortEdgesForAnchors = (edgeItems: RunFlowEdge[], fromNodeId: string) => [...edgeItems].sort((left, right) => {
    const leftTarget = nodeById.get(left.to);
    const rightTarget = nodeById.get(right.to);
    const leftSource = nodeById.get(left.from);
    const rightSource = nodeById.get(right.from);
    const leftOther = left.from === fromNodeId ? leftTarget : leftSource;
    const rightOther = right.from === fromNodeId ? rightTarget : rightSource;
    const leftPosition = leftOther ? positioned.get(leftOther.id) : null;
    const rightPosition = rightOther ? positioned.get(rightOther.id) : null;
    return (leftPosition?.laneIndex ?? 0) - (rightPosition?.laneIndex ?? 0)
      || (leftPosition?.row ?? 0) - (rightPosition?.row ?? 0)
      || left.id.localeCompare(right.id);
  });

  const outgoingAnchors = new Map<string, number>();
  outgoingByNode.forEach((nodeEdges, nodeId) => {
    const node = positioned.get(nodeId);
    if (!node) return;
    const sortedEdges = sortEdgesForAnchors(nodeEdges, nodeId);
    sortedEdges.forEach((edge, index) => {
      outgoingAnchors.set(edge.id, node.y + getAnchorOffset(sortedEdges.length, index, node.height));
    });
  });

  const incomingAnchors = new Map<string, number>();
  incomingByNode.forEach((nodeEdges, nodeId) => {
    const node = positioned.get(nodeId);
    if (!node) return;
    const sortedEdges = sortEdgesForAnchors(nodeEdges, nodeId);
    sortedEdges.forEach((edge, index) => {
      incomingAnchors.set(edge.id, node.y + getAnchorOffset(sortedEdges.length, index, node.height));
    });
  });

  return {
    positioned,
    incomingAnchors,
    outgoingAnchors,
    laneOffsets,
    expandedGroups,
    width: Math.max(nextLaneOffset + LEFT_PADDING, DEFAULT_LANE_WIDTH),
    height: Math.max(maxY, expandedGroupBottom) + BOTTOM_PADDING,
  };
}
