export interface HeaderScrollState {
  lastY: number;
  anchorY: number;
  direction: -1 | 0 | 1;
  hidden: boolean;
}
export function initialHeaderScroll(y = 0): HeaderScrollState {
  return { lastY: Math.max(0, y), anchorY: Math.max(0, y), direction: 0, hidden: false };
}
// Accumulate 12px in one direction; tiny direction reversals never toggle the UI.
export function nextHeaderScroll(state: HeaderScrollState, position: number, threshold = 12): HeaderScrollState {
  const y = Math.max(0, position);
  if (y <= 4) return initialHeaderScroll(y);
  const delta = y - state.lastY;
  if (delta === 0) return state;
  const direction = delta > 0 ? 1 : -1;
  const anchorY = direction === state.direction ? state.anchorY : state.lastY;
  if (Math.abs(y - anchorY) < threshold) return { ...state, lastY: y, anchorY, direction };
  return { lastY: y, anchorY: y, direction, hidden: direction === 1 };
}
