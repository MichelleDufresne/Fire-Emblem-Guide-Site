import { layoutMapLabels, mapMarkerScale, overlaps } from './labels.js';
import { fitMapPoints, nativeMapScale, zoomMapCamera } from './camera.js';

const images = new Map();
const routes = new Map();
function loadImage(url) {
  if (!images.has(url)) {
    const image = new Image();
    image.src = url;
    images.set(url, image.decode().then(() => image));
  }
  return images.get(url);
}

function loadRoads(route) {
  if (!routes.has(route)) routes.set(route, fetch(`./map/${route}-roads.json`).then(response => response.json()).then(shapes => {
    const paths = [new Path2D(), new Path2D()];
    for (const [d, kind] of shapes) paths[kind].addPath(new Path2D(d));
    return paths;
  }));
  return routes.get(route);
}

export function createMapCanvas(stage, types, onSelect, onCamera) {
  const canvas = stage.querySelector('canvas');
  const background = document.createElement('canvas');
  background.className = 'map-terrain';
  background.setAttribute('aria-hidden', 'true');
  stage.prepend(background);
  const baseContext = background.getContext('2d', { alpha: false });
  const context = canvas.getContext('2d');
  const tooltip = stage.querySelector('.map-place-label');
  const scaleLabel = stage.querySelector('[data-map-scale]');
  let width = 0, height = 0, scale = 1, x = 0, y = 0, worldWidth = 3072, worldHeight = 2239;
  let terrain, roads, icons = [], pins = [], selectedId, highlights = new Map(), visited = new Set(), badges = new Map();
  let sourceMode = false;
  const landmarks = new Set(['City', 'Settlement', 'Posthouse', 'Checkpoint', 'Fortress']);
  function visible(pin) {
    // Leave landmarks for orientation at close range without crowding the overview.
    return !sourceMode || highlights.has(pin.id) || selectedId === pin.id ||
      (scale >= .85 && landmarks.has(types[pin.type].name));
  }
  let renderedLabels = [], drawOrder = [], obstacles = [], boundsDirty = true, baseDirty = true, lastBaseCamera;
  const textWidths = new Map();
  const overlays = [...stage.querySelectorAll('.map-details, .map-controls, .map-tracker, .map-compass')];
  let frame = 0, revision = 0, drag, hover, disposed = false;
  const camera = () => ({ x, y, scale });
  const remember = () => onCamera(camera());
  const schedule = () => { if (!frame && !disposed) frame = requestAnimationFrame(draw); };
  const fitScale = () => Math.min(width / worldWidth, height / worldHeight);
  const nativeScale = () => nativeMapScale(terrain?.naturalWidth || worldWidth, worldWidth, devicePixelRatio || 1);
  const markerScale = () => mapMarkerScale(scale);
  const markerRadius = 14;

  function fit() {
    clearHover();
    scale = fitScale() * .96;
    x = (width - worldWidth * scale) / 2;
    y = (height - worldHeight * scale) / 2;
    schedule();
  }
  function resize() {
    const previousWidth = width, previousHeight = height;
    width = stage.clientWidth;
    height = stage.clientHeight;
    const ratio = devicePixelRatio || 1;
    for (const [layer, ctx] of [[canvas, context], [background, baseContext]]) {
      const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
      if (layer.width !== pixelWidth || layer.height !== pixelHeight) {
        layer.width = pixelWidth; layer.height = pixelHeight;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.imageSmoothingQuality = 'high';
    }
    boundsDirty = baseDirty = true;
    if (previousWidth) { x += (width - previousWidth) / 2; y += (height - previousHeight) / 2; }
    else fit();
    schedule();
  }
  function restoreCanvas() {
    // A restored 2D context has default drawing state even when the canvas size is unchanged.
    textWidths.clear();
    renderedLabels = [];
    resize();
  }
  function redrawOnFocus() {
    baseDirty = true;
    schedule();
  }
  function zoom(factor, cx = width / 2, cy = height / 2) {
    clearHover();
    ({ x, y, scale } = zoomMapCamera(camera(), factor, { x: cx, y: cy }, Math.min(fitScale() * .96, nativeScale(), scale), Math.max(5, nativeScale())));
    schedule();
  }
  function pointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    return [(event.clientX - rect.left) * width / rect.width, (event.clientY - rect.top) * height / rect.height];
  }
  function hit(px, py) {
    let closest = null, distance = Infinity;
    const magnification = markerScale();
    for (const pin of pins) {
      if (!visible(pin)) continue;
      const d = Math.hypot(pin.x * scale + x - px, pin.y * scale + y - py);
      if (d <= markerRadius * magnification + 4 && d < distance) { closest = pin; distance = d; }
    }
    return closest || renderedLabels.find(label => px >= label.left && px <= label.right && py >= label.top && py <= label.bottom)?.pin;
  }
  function clearHover() {
    hover = null; tooltip.hidden = true;
  }
  function overlayBounds() {
    if (!boundsDirty) return obstacles;
    boundsDirty = false;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return [];
    obstacles = overlays.filter(element => !element.hidden).map(element => {
      const box = element.getBoundingClientRect();
      return { left: (box.left - rect.left) * width / rect.width, right: (box.right - rect.left) * width / rect.width,
        top: (box.top - rect.top) * height / rect.height, bottom: (box.bottom - rect.top) * height / rect.height };
    });
    return obstacles;
  }
  function unobstructedArea() {
    // A detail panel may just have opened, before its resize observer fires.
    boundsDirty = true;
    let spaces = [{ left: 0, top: 0, right: width, bottom: height }];
    for (const panel of overlayBounds()) {
      spaces = spaces.flatMap(box => {
        if (!overlaps(box, panel)) return [box];
        return [
          { ...box, right: panel.left }, { ...box, left: panel.right },
          { ...box, bottom: panel.top }, { ...box, top: panel.bottom }
        ].filter(area => area.right > area.left && area.bottom > area.top);
      });
    }
    if (!spaces.length) return;
    // Prefer a clear area large enough for the highlighted marker over a long, thin strip.
    const diameter = 2 * (markerRadius * markerScale() + 8);
    const room = box => Math.min(diameter, box.right - box.left, box.bottom - box.top);
    const area = box => (box.right - box.left) * (box.bottom - box.top);
    return spaces.sort((a, b) => room(b) - room(a) || area(b) - area(a))[0];
  }
  function locate(pin) {
    if (!Number.isFinite(pin?.x) || !Number.isFinite(pin?.y) || !width || !height) return;
    const target = unobstructedArea();
    if (!target) return;
    clearHover();
    scale = Math.max(scale, 1.5);
    x = (target.left + target.right) / 2 - pin.x * scale;
    y = (target.top + target.bottom) / 2 - pin.y * scale;
    schedule(); remember();
  }
  function fitSources() {
    const points = pins.filter(pin => highlights.has(pin.id));
    if (points.length === 1) return locate(points[0]);
    const target = unobstructedArea();
    if (!points.length || !target) return;
    const fit = fitMapPoints(points, target.right - target.left, target.bottom - target.top);
    clearHover();
    x = fit.x + target.left;
    y = fit.y + target.top;
    scale = fit.scale;
    schedule(); remember();
  }
  function drawBase() {
    if (!baseDirty && lastBaseCamera?.x === x && lastBaseCamera.y === y && lastBaseCamera.scale === scale) return;
    baseDirty = false;
    lastBaseCamera = camera();
    const ctx = baseContext;
    ctx.fillStyle = '#bdd7dc';
    ctx.fillRect(0, 0, width, height);
    if (terrain) ctx.drawImage(terrain, x, y, worldWidth * scale, worldHeight * scale);
    if (roads) {
      ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 0; i < roads.length; i++) {
        ctx.strokeStyle = '#31474c'; ctx.lineWidth = 3.4 / scale; ctx.stroke(roads[i]);
        ctx.strokeStyle = i ? '#dfb977' : '#f4eedb'; ctx.lineWidth = 1.8 / scale; ctx.stroke(roads[i]);
      }
      ctx.restore();
    }
  }
  function draw() {
    frame = 0;
    drawBase();
    const ctx = context;
    ctx.clearRect(0, 0, width, height);
    const markers = [], badgeBounds = [];
    const magnification = markerScale();
    const radius = markerRadius * magnification;
    for (const pin of drawOrder) {
      if (!visible(pin)) continue;
      const px = pin.x * scale + x, py = pin.y * scale + y;
      const margin = radius + 4;
      if (px < -margin || py < -margin || px > width + margin || py > height + margin) continue;
      const active = pin.id === selectedId, highlight = highlights.get(pin.id), tracked = !!highlight, done = visited.has(pin.id);
      const accent = highlight === 'quest' ? '#eac66c' : '#71e0c5';
      const hovered = pin.id === hover?.id;
      if (active || hovered || tracked) {
        ctx.beginPath(); ctx.arc(px, py, radius + (tracked ? 8 : 4), 0, Math.PI * 2);
        ctx.fillStyle = active ? '#355d834d' : tracked ? (highlight === 'quest' ? '#eac66c55' : '#40d2b355') : '#f4f0df33'; ctx.fill();
        ctx.strokeStyle = active ? '#d8eaff' : tracked ? accent : '#f4f0df'; ctx.lineWidth = tracked ? 3 : 2; ctx.stroke();
      }
      if (icons[pin.type]) ctx.drawImage(icons[pin.type], px - radius, py - radius, radius * 2, radius * 2);
      const pinBadges = badges.get(pin.id) || [];
      if (pinBadges.length) {
        const badgeWidth = 20, badgeHeight = 15, totalWidth = pinBadges.length * badgeWidth;
        const left = Math.max(2, Math.min(width - totalWidth - 2, px - totalWidth / 2));
        const top = Math.max(2, py - radius - badgeHeight - 3);
        ctx.font = 'bold 9px Segoe UI,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        pinBadges.forEach((badge, index) => {
          const bx = left + index * badgeWidth;
          ctx.fillStyle = badge.color; ctx.fillRect(bx, top, badgeWidth - 1, badgeHeight);
          ctx.strokeStyle = '#f4f0df'; ctx.lineWidth = 1; ctx.strokeRect(bx, top, badgeWidth - 1, badgeHeight);
          ctx.fillStyle = '#fff'; ctx.fillText(badge.code, bx + (badgeWidth - 1) / 2, top + badgeHeight / 2);
        });
        badgeBounds.push({ left, right: left + totalWidth, top, bottom: top + badgeHeight });
      }
      if (highlight === 'quest') {
        ctx.beginPath(); ctx.arc(px + radius, py - radius, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#f4d177'; ctx.fill(); ctx.strokeStyle = '#66511d'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.font = 'bold 12px Segoe UI,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#49370d'; ctx.fillText('!', px + radius, py - radius + .5);
      }
      if (done && !tracked) {
        ctx.beginPath();
        ctx.moveTo(px + 7.5 * magnification, py - 11 * magnification);
        ctx.lineTo(px + 10 * magnification, py - 8.5 * magnification);
        ctx.lineTo(px + 14.5 * magnification, py - 13 * magnification);
        ctx.strokeStyle = '#edf5e8'; ctx.lineWidth = 3.4 * magnification; ctx.stroke();
        ctx.strokeStyle = '#29745f'; ctx.lineWidth = 1.6 * magnification; ctx.stroke();
      }
      markers.push({ pin, px, py, active, tracked, hovered });
    }
    const fontSize = Math.max(11, Math.min(13, 12 * magnification));
    ctx.font = `600 ${fontSize}px "Segoe UI",sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
    renderedLabels = layoutMapLabels(markers, { width, height, scale, radius, fontSize,
      measureText: text => {
        const key = `${fontSize}:${text}`;
        if (!textWidths.has(key)) textWidths.set(key, ctx.measureText(text).width);
        return textWidths.get(key);
      }, detailed: pins.length <= 16, obstacles: [...overlayBounds(), ...badgeBounds], previousLabels: renderedLabels });
    for (const { pin, active, tracked, left, right, top, bottom } of renderedLabels) {
      const middle = (top + bottom) / 2;
      ctx.beginPath();
      ctx.moveTo(left + 7, top); ctx.lineTo(right - 7, top); ctx.lineTo(right, middle);
      ctx.lineTo(right - 7, bottom); ctx.lineTo(left + 7, bottom); ctx.lineTo(left, middle); ctx.closePath();
      ctx.fillStyle = active ? '#355d83' : tracked ? (highlights.get(pin.id) === 'quest' ? '#6e603c' : '#246d61') : '#31545b'; ctx.fill();
      ctx.strokeStyle = active ? '#c4d9e7' : tracked ? (highlights.get(pin.id) === 'quest' ? '#eac66c' : '#9de9d7') : '#b7c4b3'; ctx.stroke();
      ctx.fillStyle = '#f4f0df'; ctx.fillText(pin.name, (left + right) / 2, middle + .5, right - left - 18);
    }
    if (hover && !drag) tooltip.hidden = renderedLabels.some(label => label.pin.id === hover.id);
    const percent = Math.round(scale / nativeScale() * 100) + '%';
    if (scaleLabel.textContent !== percent) scaleLabel.textContent = percent;
  }

  async function setMap(route, view, dimensions, savedCamera) {
    const token = ++revision;
    [worldWidth, worldHeight] = dimensions;
    terrain = roads = null; renderedLabels = []; baseDirty = true; clearHover();
    if (savedCamera) ({ x, y, scale } = savedCamera); else fit();
    schedule();
    const [image, paths, typeIcons] = await Promise.all([
      loadImage(view === 'capital' ? './map/capital.webp' : './map/world-hd.png'),
      view === 'capital' ? null : loadRoads(route),
      Promise.all(types.map(type => loadImage(type.icon)))
    ]);
    if (token !== revision) return;
    terrain = image; roads = paths; icons = typeIcons; baseDirty = true; schedule();
  }
  canvas.onpointerdown = event => {
    if (event.button !== 0) return;
    const [px, py] = pointerPosition(event);
    drag = { px, py, x, y, pin: hit(px, py), moved: false };
    canvas.setPointerCapture(event.pointerId); canvas.classList.add('panning'); clearHover(); schedule();
  };
  canvas.onpointermove = event => {
    const [px, py] = pointerPosition(event);
    if (drag) {
      if (Math.hypot(px - drag.px, py - drag.py) > 4) drag.moved = true;
      x = drag.x + px - drag.px; y = drag.y + py - drag.py; schedule(); return;
    }
    const pin = hit(px, py);
    canvas.style.cursor = pin ? 'pointer' : 'grab';
    if (pin !== hover) { hover = pin; tooltip.hidden = !pin; if (pin) tooltip.textContent = pin.name; schedule(); }
    if (pin && !renderedLabels.some(label => label.pin.id === pin.id)) {
      tooltip.hidden = false;
      const offset = markerRadius * markerScale() + 8;
      tooltip.style.left = Math.max(8, Math.min(width - tooltip.offsetWidth - 10, px + offset)) + 'px';
      tooltip.style.top = Math.max(8, py - tooltip.offsetHeight - offset) + 'px';
    } else tooltip.hidden = true;
  };
  canvas.onpointerup = event => {
    if (!drag) return;
    const { moved, pin } = drag; drag = null; canvas.classList.remove('panning');
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (moved) remember(); else if (pin) onSelect(pin);
  };
  canvas.onpointercancel = () => { drag = null; canvas.classList.remove('panning'); };
  canvas.onpointerleave = () => { clearHover(); schedule(); };
  canvas.addEventListener('wheel', event => { event.preventDefault(); zoom(Math.exp(-event.deltaY * .0015), ...pointerPosition(event)); remember(); }, { passive: false });
  canvas.oncontextmenu = event => { event.preventDefault(); const pin = hit(...pointerPosition(event)); if (pin) onSelect(pin); };
  canvas.onkeydown = event => {
    if (event.ctrlKey || event.metaKey) return;
    if (!['+', '=', '-', '0', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    clearHover();
    if (event.key === '0') fit();
    else if (event.key === '+' || event.key === '=') zoom(1.2);
    else if (event.key === '-') zoom(1 / 1.2);
    else { x += event.key === 'ArrowLeft' ? 50 : event.key === 'ArrowRight' ? -50 : 0; y += event.key === 'ArrowUp' ? 50 : event.key === 'ArrowDown' ? -50 : 0; schedule(); }
    remember();
  };
  const observer = new ResizeObserver(resize);
  const overlayObserver = new ResizeObserver(() => { boundsDirty = true; schedule(); });
  overlays.forEach(element => overlayObserver.observe(element));
  observer.observe(stage); resize();
  background.addEventListener('contextrestored', restoreCanvas);
  canvas.addEventListener('contextrestored', restoreCanvas);
  window.addEventListener('focus', redrawOnFocus);
  window.addEventListener('resize', resize);
  return {
    setMap, camera, locate, fitSources,
    restoreCamera(saved) {
      clearHover();
      ({ x, y, scale } = saved);
      schedule();
    },
    zoom: factor => { zoom(factor); remember(); },
    fit: () => { fit(); remember(); },
    native: () => { if (terrain) { zoom(nativeScale() / scale); remember(); } },
    update(nextPins, selected, nextVisited, tracked, nextBadges = new Map(), sourcesOnly = false) {
      sourceMode = sourcesOnly;
      pins = nextPins; selectedId = selected; visited = nextVisited; highlights = tracked; badges = nextBadges;
      drawOrder = [...pins].sort((a, b) => Number(highlights.has(a.id) || a.id === selectedId) - Number(highlights.has(b.id) || b.id === selectedId));
      renderedLabels = []; boundsDirty = true; clearHover(); schedule();
    },
    destroy() {
      disposed = true;
      revision++;
      observer.disconnect();
      overlayObserver.disconnect();
      background.removeEventListener('contextrestored', restoreCanvas);
      canvas.removeEventListener('contextrestored', restoreCanvas);
      window.removeEventListener('focus', redrawOnFocus);
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(frame);
      background.remove();
      remember();
    }
  };
}
