const tiers = [0, .65, 1.1, .85, 1.1, 1.5, 1.5, Infinity, Infinity, Infinity, 1.5, Infinity, Infinity, Infinity, Infinity, Infinity, 1.5, .85];
const priorities = [100, 80, 55, 70, 65, 35, 30, 10, 10, 10, 25, 15, 15, 15, 15, 10, 20, 50];

export const mapMarkerScale = () => 1;

export function overlaps(a, b, gap = 0) {
  return a.left < b.right + gap && a.right + gap > b.left && a.top < b.bottom + gap && a.bottom + gap > b.top;
}

export function layoutMapLabels(markers, { width, height, scale, radius, fontSize, measureText, detailed = false, obstacles = [], previousLabels = [] }) {
  const inset = 6, labelHeight = Math.ceil(fontSize + 8), gap = scale < 1 ? 12 : 8;
  const bounds = { left: inset, top: inset, right: width - inset, bottom: height - inset };
  if (width <= inset * 2 || height <= labelHeight + inset * 2) return [];
  const markerBounds = markers.map(marker => ({
    id: marker.pin.id, left: marker.px - radius - 2, right: marker.px + radius + 2,
    top: marker.py - radius - 2, bottom: marker.py + radius + 2
  }));
  const priority = marker => (marker.active ? 1000 : marker.hovered ? 900 : marker.tracked ? 800 : 0) + (priorities[marker.pin.type] || 0);
  const candidates = markers.filter(marker => marker.active || marker.hovered || marker.tracked || detailed || scale >= (tiers[marker.pin.type] ?? 1.5));
  candidates.sort((a, b) => priority(b) - priority(a) || a.pin.id.localeCompare(b.pin.id, 'en'));
  const placed = [];
  const previous = new Map(previousLabels.map(label => [label.pin.id, label]));
  for (const marker of candidates) {
    const { px, py } = marker;
    const labelWidth = Math.min(measureText(marker.pin.name) + 18, width - inset * 2);
    const centered = Math.max(bounds.left, Math.min(bounds.right - labelWidth, px - labelWidth / 2));
    const positions = [
      [centered, py + radius + 5],
      [centered, py - radius - 5 - labelHeight],
      [px + radius + 6, py - labelHeight / 2],
      [px - radius - 6 - labelWidth, py - labelHeight / 2]
    ];
    const old = previous.get(marker.pin.id);
    if (old && (marker.active || marker.hovered)) positions.unshift([px + old.left - old.px, py + old.top - old.py]);
    for (const [left, top] of positions) {
      const rect = { left, top, right: left + labelWidth, bottom: top + labelHeight };
      if (rect.left < bounds.left || rect.right > bounds.right || rect.top < bounds.top || rect.bottom > bounds.bottom) continue;
      if (obstacles.some(block => overlaps(rect, block, 4))) continue;
      if (placed.some(label => overlaps(rect, label, gap))) continue;
      if (markerBounds.some(block => overlaps(rect, block, 2))) continue;
      placed.push({ ...marker, ...rect });
      break;
    }
  }
  return placed;
}
