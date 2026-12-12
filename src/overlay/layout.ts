// Factory Piloting preset from app/src/stores/overlayDefaults.ts (3ab4d3c).
// This simulator has no layout editor. All Piloting widgets use their medium
// footprints except the three 3×3 controls, which use the small icon scale.
export const WIDGET_CELL_SIZE = 12;
export const WIDGET_GUTTER = 4;
export const ANCHORS = {
  topLeft: [0, 0], left: [0, 0.5], right: [1, 0.5],
  bottomLeft: [0, 1], bottomRight: [1, 1],
} as const;
type Anchor = keyof typeof ANCHORS;
type DefaultPlacement = [string, string, number, number, number, number, Anchor];

const DEFAULT_PLACEMENTS: readonly DefaultPlacement[] = [
  ['connection-status', 'connectionStatus', 1, 1, 9, 2, 'topLeft'],
  ['recording', 'recording', 10, 1, 8, 2, 'topLeft'],
  ['stabilization', 'autoStabilization', 1, 22, 3, 3, 'left'],
  ['depth-hold', 'depthHold', 1, 25, 3, 3, 'left'],
  ['take-photo', 'takePhoto', 1, 28, 3, 3, 'left'],
  ['attitude', 'attitudeScientific', 1, 35, 14, 14, 'bottomLeft'],
  ['thruster-rpm-1', 'thrusterRpm1', 55, 17, 10, 2, 'bottomRight'],
  ['thruster-rpm-2', 'thrusterRpm2', 55, 19, 10, 2, 'bottomRight'],
  ['thruster-rpm-3', 'thrusterRpm3', 55, 21, 10, 2, 'bottomRight'],
  ['thruster-rpm-4', 'thrusterRpm4', 55, 23, 10, 2, 'bottomRight'],
  ['thruster-rpm-5', 'thrusterRpm5', 55, 25, 10, 2, 'bottomRight'],
  ['thruster-rpm-6', 'thrusterRpm6', 55, 27, 10, 2, 'bottomRight'],
  ['thruster-rpm-7', 'thrusterRpm7', 55, 29, 10, 2, 'bottomRight'],
  ['thruster-rpm-8', 'thrusterRpm8', 55, 31, 10, 2, 'bottomRight'],
  ['depth', 'currentDepth', 41, 47, 10, 2, 'bottomRight'],
  ['target-depth', 'desiredDepth', 41, 45, 10, 2, 'bottomRight'],
  [
    'water-temperature',
    'waterTemperature',
    51,
    45,
    8,
    2,
    'bottomRight',
  ],
  [
    'electronics-temperature',
    'electronicsTemperature',
    51,
    47,
    8,
    2,
    'bottomRight',
  ],
  ['current-draw', 'currentDraw', 59, 45, 6, 2, 'bottomRight'],
  ['battery', 'batteryLevel', 59, 47, 6, 2, 'bottomRight'],
  ['work', 'workIndicator', 1, 33, 8, 2, 'right'],
];

export type OverlayWidget = {
  id: string; type: string; column: number; row: number;
  columnSpan: number; rowSpan: number; anchor: Anchor;
};
export type OverlayLayout = { columns: number; rows: number; widgets: OverlayWidget[] };
const VIEWING_PLACEMENTS: readonly DefaultPlacement[] = [
  ['connection-status', 'connectionStatus', 1, 1, 9, 2, 'topLeft'],
  ['recording', 'recording', 10, 1, 8, 2, 'topLeft'],
  ['depth', 'currentDepth', 49, 47, 10, 2, 'bottomRight'],
  ['battery', 'batteryLevel', 59, 47, 6, 2, 'bottomRight'],
];
const layout = (placements: readonly DefaultPlacement[]): OverlayLayout => ({
  columns: 64, rows: 48,
  widgets: placements.map(([id, type, column, row, columnSpan, rowSpan, anchor]) =>
    ({ id, type, column, row, columnSpan, rowSpan, anchor })),
});
export const piloting = layout(DEFAULT_PLACEMENTS);
export const viewing = layout(VIEWING_PLACEMENTS);

// presentationSize.ts, specialized to the widget sizes in this preset.
export const isDiagram = (widget: OverlayWidget) => widget.type === 'attitudeScientific';
export const isToggle = (widget: OverlayWidget) =>
  widget.type === 'autoStabilization' || widget.type === 'depthHold' || widget.type === 'takePhoto';
export const minimumPresentation = (widget: OverlayWidget): readonly [number, number] =>
  isDiagram(widget) ? [120, 120] : isToggle(widget) ? [34, 34] : [0, 0];
export const presentationSize = (widget: OverlayWidget) => {
  const [minWidth, minHeight] = minimumPresentation(widget);
  return {
    width: Math.max(minWidth, widget.columnSpan * WIDGET_CELL_SIZE - WIDGET_GUTTER),
    height: Math.max(minHeight, widget.rowSpan * WIDGET_CELL_SIZE - WIDGET_GUTTER),
  };
};
