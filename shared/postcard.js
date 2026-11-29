import { COLLIDERS, MAP_HALF } from './map.js';
import { lineOfSight, ceilingAt } from './collision.js';

// Where the postcard "photo" of a hiding spot is taken from. Shared so a test can prove every
// spot gets a clear view. Wide shots back off as far as walls allow; the close-up stays near.
const WIDE = [10, 8, 6.5, 5, 4, 3];
const CLOSE = [3, 2.4, 1.8];
const DIRS = 16;
const solidAt = (x, y, z) => COLLIDERS.some((b) =>
  Math.abs(x - b.x) < b.w / 2 + 0.25 && Math.abs(z - b.z) < b.d / 2 + 0.25 && y > (b.y ?? 0) - 0.25 && y < (b.y ?? 0) + b.h + 0.25);

// Returns { pos: [x, y, z], look: [x, y, z] }.
export function postcardView(spot, zoom = false) {
  const look = [spot.x, spot.y + 0.3, spot.z];
  const lift = zoom ? 1.1 : 2.2;
  // first try standing on the far side, looking back toward the town centre (houses behind the spot), then fan out
  const a0 = Math.atan2(spot.z, spot.x);
  const angles = Array.from({ length: DIRS }, (_, k) => a0 + (Math.ceil(k / 2) * (k % 2 ? 1 : -1) * 2 * Math.PI) / DIRS);
  for (const d of zoom ? CLOSE : WIDE) {
    for (const a of angles) {
      const x = spot.x + Math.cos(a) * d, z = spot.z + Math.sin(a) * d;
      if (Math.abs(x) > MAP_HALF - 0.5 || Math.abs(z) > MAP_HALF - 0.5) continue;
      const y = Math.min(spot.y + lift, ceilingAt(x, z, spot.y) - 0.35);
      if (y < spot.y + 0.6 || solidAt(x, y, z) || !lineOfSight([x, y, z], look)) continue;
      return { pos: [x, y, z], look };
    }
  }
  return { pos: [spot.x + 0.01, spot.y + 3, spot.z], look }; // straight down: never expected, but never empty
}
