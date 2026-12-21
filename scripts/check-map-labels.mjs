import assert from 'node:assert/strict';
import fs from 'node:fs';
import { layoutMapLabels, mapMarkerScale, overlaps } from '../dist/features/map/labels.js';
import { nativeMapScale, zoomMapCamera } from '../dist/features/map/camera.js';

const options = { width: 900, height: 600, scale: .4, radius: 10, fontSize: 11, measureText: text => text.length * 7 };
const marker = (id, px, py, type = 0, extra = {}) => ({ pin: { id, name: `Place ${id}`, type }, px, py, ...extra });
const tiered = [marker('city', 150, 100), marker('settlement', 350, 100, 1), marker('material', 550, 100, 7)];
assert.deepEqual(layoutMapLabels(tiered, options).map(label => label.pin.id), ['city']);
assert.equal(layoutMapLabels(tiered, { ...options, scale: 1.5 }).length, 2);
assert.equal(layoutMapLabels(tiered, { ...options, detailed: true }).length, 3);
assert.ok(layoutMapLabels([marker('selected', 200, 100, 7, { active: true })], options).length);
assert.ok(layoutMapLabels([marker('hovered', 200, 100, 7, { hovered: true })], options).length);
assert.ok(layoutMapLabels([marker('tracked', 200, 100, 7, { tracked: true })], options).length);
assert.deepEqual(layoutMapLabels(tiered, { ...options, width: 0 }), []);

const crowded = [marker('normal', 200, 100), marker('selected', 220, 100, 7, { active: true })];
const layout = layoutMapLabels(crowded, options);
assert.equal(layout[0].pin.id, 'selected');
assert.ok(layout.every(label => layout.every(other => label === other || !overlaps(label, other))));
assert.deepEqual(layoutMapLabels([...crowded].reverse(), options), layout);
const obstacle = { left: 150, right: 250, top: 110, bottom: 150 };
const moved = layoutMapLabels([marker('city', 200, 100)], { ...options, obstacles: [obstacle] });
assert.equal(moved.length, 1);
assert.ok(!overlaps(moved[0], obstacle));
assert.ok(moved[0].bottom < 100);
const hovered = layoutMapLabels([marker('city', 200, 100, 0, { hovered: true })], { ...options, previousLabels: moved });
assert.equal(hovered[0].top, moved[0].top);
assert.equal(hovered[0].left, moved[0].left);
for (const scale of [.1, .5, 1, 3, 5]) assert.ok(mapMarkerScale(scale) >= .6 && mapMarkerScale(scale) <= 1.25);
assert.equal(mapMarkerScale(.2), mapMarkerScale(5), 'Map icons keep their screen size when zooming');
assert.equal(nativeMapScale(4608, 3072, 2), .75);
const camera = { x: -500, y: -200, scale: .8 }, anchor = { x: 370, y: 270 };
for (const factor of [.2, 1.3, 100]) {
  const zoomed = zoomMapCamera(camera, factor, anchor, .3, 5);
  assert.ok(zoomed.scale >= .3 && zoomed.scale <= 5);
  assert.ok(Math.abs((anchor.x-zoomed.x)/zoomed.scale-(anchor.x-camera.x)/camera.scale)<1e-9);
  assert.ok(Math.abs((anchor.y-zoomed.y)/zoomed.scale-(anchor.y-camera.y)/camera.scale)<1e-9);
}

const data = JSON.parse(fs.readFileSync(new URL('../dist/map/data.json', import.meta.url), 'utf8'));
let checked = 0;
for (const route of [...data.routes, { id: 'capital', pins: data.city.pins }]) {
  const dimensions = route.id === 'capital' ? data.city : data;
  for (const [width, height] of [[360, 520], [1300, 800], [2400, 1400]]) {
    for (const scale of [.2, .5, .85, 1.5, 3]) {
      const radius = 14 * mapMarkerScale(scale);
      const x = width / 2 - dimensions.width / 2 * scale, y = height / 2 - dimensions.height / 2 * scale;
      const markers = route.pins.map(pin => ({ pin, px: pin.x * scale + x, py: pin.y * scale + y }))
        .filter(pin => pin.px >= -radius && pin.py >= -radius && pin.px <= width + radius && pin.py <= height + radius);
      const labels = layoutMapLabels(markers, { ...options, width, height, radius, scale, detailed: route.id === 'capital' });
      for (const label of labels) {
        assert.ok(label.left >= 6 && label.right <= width - 6 && label.top >= 6 && label.bottom <= height - 6, `${route.id}: label out of bounds`);
        for (const other of labels) if (other !== label) assert.ok(!overlaps(label, other), `${route.id}: overlapping labels`);
        for (const pin of markers) assert.ok(!overlaps(label, { left: pin.px - radius, right: pin.px + radius, top: pin.py - radius, bottom: pin.py + radius }), `${route.id}: label covers a marker`);
      }
      if (scale === .2 && route.id !== 'capital') assert.ok(labels.every(label => label.pin.type === 0));
      checked++;
    }
  }
}
console.log(`Map labels: ${checked} route, viewport and zoom combinations passed; priority, hover stability, icon clearance and overlay avoidance passed.`);
