import type { Vec2 } from './rig';

export type ViewportRect = { left: number; top: number; width: number; height: number };

export function screenToDocument(
  clientX: number, clientY: number, rect: ViewportRect, zoom: number, pan: Vec2
): Vec2 {
  const scale = Math.max(0.01, zoom / 100);
  const offsetX = rect.width / 2 * (1 - scale);
  const offsetY = rect.height / 2 * (1 - scale);
  return {
    x: Math.max(0.01, Math.min(0.99, (clientX - rect.left - pan.x - offsetX) / (rect.width * scale))),
    y: Math.max(0.01, Math.min(0.99, (clientY - rect.top - pan.y - offsetY) / (rect.height * scale)))
  };
}

export function zoomAtPoint(
  rect: ViewportRect, clientX: number, clientY: number, currentZoom: number, nextZoom: number, pan: Vec2
): Vec2 {
  const oldScale = Math.max(0.01, currentZoom / 100), newScale = Math.max(0.01, nextZoom / 100);
  const localX = clientX - rect.left, localY = clientY - rect.top;
  const oldOffsetX = rect.width / 2 * (1 - oldScale), oldOffsetY = rect.height / 2 * (1 - oldScale);
  const documentX = (localX - pan.x - oldOffsetX) / oldScale;
  const documentY = (localY - pan.y - oldOffsetY) / oldScale;
  const newOffsetX = rect.width / 2 * (1 - newScale), newOffsetY = rect.height / 2 * (1 - newScale);
  return {
    x: localX - documentX * newScale - newOffsetX,
    y: localY - documentY * newScale - newOffsetY
  };
}
