export function nativeMapScale(imageWidth, worldWidth, pixelRatio = 1) {
  return imageWidth / worldWidth / pixelRatio;
}

export function zoomMapCamera(camera, factor, anchor, minimum, maximum) {
  const scale = Math.max(minimum, Math.min(maximum, camera.scale * factor));
  return { x: anchor.x - (anchor.x - camera.x) * scale / camera.scale,
    y: anchor.y - (anchor.y - camera.y) * scale / camera.scale, scale };
}

export function fitMapPoints(points, width, height, panelWidth = 0, maximum = 1.4) {
  if (!points.length) return null;
  const left = Math.min(...points.map(p => p.x)), right = Math.max(...points.map(p => p.x));
  const top = Math.min(...points.map(p => p.y)), bottom = Math.max(...points.map(p => p.y));
  const available = Math.max(120, width - panelWidth);
  const scale = Math.min(maximum, Math.max(40, available - 130) / Math.max(1, right - left), Math.max(40, height - 180) / Math.max(1, bottom - top));
  return { scale, x: available / 2 - (left + right) / 2 * scale, y: height / 2 + 10 - (top + bottom) / 2 * scale };
}
