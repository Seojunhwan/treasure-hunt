import { test, expect } from 'vitest';
import { TREASURE_SPOTS } from '../shared/map.js';
import { postcardView } from '../shared/postcard.js';
import { lineOfSight } from '../shared/collision.js';

test('every hiding spot gets a wide shot and a closer close-up, both with a clear view of the spot', () => {
  const bad = [];
  for (const [i, s] of TREASURE_SPOTS.entries()) {
    const wide = postcardView(s), close = postcardView(s, true);
    const dist = (v) => Math.hypot(v.pos[0] - s.x, v.pos[2] - s.z);
    const ok = [wide, close].every((v) => lineOfSight(v.pos, v.look) && v.pos[1] > s.y) && dist(close) <= dist(wide) && dist(close) > 1;
    if (!ok) bad.push(i);
  }
  expect(bad).toEqual([]);
});
