import * as THREE from 'three';
import { OFFICE_LAYOUT } from '../../../shared/maps/office.js';
import { softDot } from './fx.js';

// More Christmas: twinkling bulbs along the glass walls, swags with baubles across the corridor,
// and beaded garlands on the desk partitions. Decoration only: nothing here collides.
const BULB_COLORS = [0xff5a5a, 0xffd36b, 0x6fe08a, 0x7fb8ff];

export function addXmasExtras(scene, mergeStatic) {
  const { walls, corridor, deskPartitions } = OFFICE_LAYOUT;
  const statics = new THREE.Group();
  const lambert = (color) => new THREE.MeshLambertMaterial({ color });
  const green = lambert(0x2f6b3c);
  const beads = [lambert(0xc8243a), lambert(0xe9b638)];

  // A sagging rope from a to b, `sag` below the straight line in the middle.
  function rope(a, b, sag, radius, material) {
    const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -sag, 0));
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    statics.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, radius, 5), material));
    return curve;
  }

  // 1. Twinkling bulbs under the top trim of every glass wall. Two sets blink out of phase.
  const glow = [[], []];
  const wire = lambert(0x1d2b25);
  for (const wall of walls.filter((w) => w.glass)) {
    const alongX = wall.w > wall.d;
    const length = alongX ? wall.w : wall.d;
    const inward = alongX ? new THREE.Vector3(0, 0, wall.z < 0 ? 1 : -1) : new THREE.Vector3(wall.x < 0 ? 1 : -1, 0, 0);
    const y = wall.h - 0.22;
    const spans = Math.round(length / 1.7);
    for (let s = 0; s < spans; s++) {
      const at = (t) => new THREE.Vector3(wall.x + (alongX ? t : 0), y, wall.z + (alongX ? 0 : t)).addScaledVector(inward, 0.1);
      const from = -length / 2 + s * length / spans;
      const curve = rope(at(from), at(from + length / spans), 0.18, 0.012, wire);
      for (let k = 1; k < 6; k++) glow[(s + k) % 2].push(curve.getPoint(k / 6), BULB_COLORS[(s * 5 + k) % BULB_COLORS.length]);
    }
  }
  for (const [phase, list] of glow.entries()) {
    const positions = [], colors = [];
    for (let i = 0; i < list.length; i += 2) {
      positions.push(list[i].x, list[i].y, list[i].z);
      const c = new THREE.Color(list[i + 1]);
      colors.push(c.r, c.g, c.b);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({ map: softDot(), size: 0.42, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    const points = new THREE.Points(geometry, material);
    points.onBeforeRender = () => { material.opacity = 0.55 + 0.45 * Math.sin(performance.now() / 520 + phase * Math.PI); };
    scene.add(points);
  }

  // 2. Swags across the corridor with baubles hanging from them.
  const left = corridor.x - corridor.w / 2 + 0.15;
  const right = corridor.x + corridor.w / 2 - 0.15;
  const top = 4.5; // well above the usual follow camera, so the swags frame the corridor instead of cutting through it
  const bauble = new THREE.SphereGeometry(0.09, 10, 8);
  const string = lambert(0xe9d9b0);
  for (let z = corridor.z - corridor.d / 2 + 4; z < corridor.z + corridor.d / 2 - 2; z += 8) {
    const curve = rope(new THREE.Vector3(left, top, z), new THREE.Vector3(right, top, z), 0.35, 0.06, green);
    for (let k = 1; k < 6; k++) {
      const p = curve.getPoint(k / 6);
      const drop = 0.18 + (k % 2) * 0.16;
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, drop, 3), string);
      line.position.set(p.x, p.y - drop / 2, p.z);
      const ball = new THREE.Mesh(bauble, beads[k % 2]);
      ball.position.set(p.x, p.y - drop - 0.08, p.z);
      statics.add(line, ball);
    }
  }

  // 3. Garlands along the long partition panels (the short returns are skipped).
  const bead = new THREE.SphereGeometry(0.035, 6, 4);
  for (const panel of deskPartitions.filter((p) => p.w > p.d)) {
    const y = panel.y + panel.h + 0.02;
    const a = new THREE.Vector3(panel.x - panel.w / 2 + 0.1, y, panel.z);
    const b = new THREE.Vector3(panel.x + panel.w / 2 - 0.1, y, panel.z);
    const loops = Math.max(2, Math.round(panel.w / 1.8));
    for (let i = 0; i < loops; i++) {
      const curve = rope(a.clone().lerp(b, i / loops), a.clone().lerp(b, (i + 1) / loops), -0.06, 0.03, green);
      for (let k = 1; k < 8; k++) {
        const ball = new THREE.Mesh(bead, beads[k % 2]);
        ball.position.copy(curve.getPoint(k / 8));
        statics.add(ball);
      }
    }
  }

  scene.add(mergeStatic(statics));
}
