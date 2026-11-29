import * as THREE from 'three';
import { load } from './kit.js';
import { softDot } from './fx.js';
import { TREASURE_SPOTS } from '../../../shared/map.js';
import { GIFT_SCALE, GLOW_RANGE, PICKUP_RADIUS } from '../../../shared/constants.js';

const LOOKS = ['present-a-cube', 'present-b-cube', 'present-a-round', 'present-b-round', 'present-a-rectangle', 'present-b-rectangle'];
const MAX = TREASURE_SPOTS.length; // one gift per hiding spot at most

// Gift boxes from the Holiday Kit, small enough to tuck away. Real gifts wear a gold bow (the village is full of
// plain decoy presents), glow only when you are within GLOW_RANGE, and bob once you can reach them.
// The server decides where they are each game, so the set is rebuilt on start.
export function createTreasures(scene, fx) {
  let items = [];
  const root = new THREE.Group(); // everything here hides while a postcard is drawn
  scene.add(root);
  const haloPos = new Float32Array(MAX * 3).fill(-999);
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3));
  const haloMat = new THREE.PointsMaterial({ map: softDot('rgba(255,215,120,0.85)'), size: 1.5, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const halos = new THREE.Points(haloGeo, haloMat);
  halos.frustumCulled = false;
  root.add(halos);
  const setHalo = (it, on) => { haloPos.set(on ? [it.t.x, it.t.y + 0.75, it.t.z] : [0, -999, 0], it.slot * 3); haloGeo.attributes.position.needsUpdate = true; };
  const hide = (it) => { it.g.visible = false; it.pop = 0; setHalo(it, false); };
  const byId = (id) => items.find((it) => it.t.id === id);

  return {
    // list: [{ id, x, y, z }] for this game; [] before the start
    setLayout(list) {
      for (const it of items) root.remove(it.g);
      haloPos.fill(-999);
      items = list.slice(0, MAX).map((t, slot) => {
        const g = new THREE.Group();
        g.position.set(t.x, t.y, t.z);
        root.add(g);
        load('holiday-kit', LOOKS[Math.abs(t.id) % LOOKS.length]).then((o) => {
          o.scale.setScalar(GIFT_SCALE);
          const b = bow();
          b.position.y = new THREE.Box3().setFromObject(o).max.y; // measured before it joins the group: local height
          g.add(o, b);
        });
        g.rotation.y = (t.id * 2.4) % (Math.PI * 2); // fixed, varied facing: no spinning to give it away
        const it = { t, g, slot, pop: 0, glow: false };
        return it;
      });
    },
    setFound(ids) {
      const found = new Set(ids);
      for (const it of items) if (found.has(it.t.id) && it.g.visible && !it.pop) hide(it);
    },
    setVisible(v) { root.visible = v; },
    spot: (id) => byId(id)?.t,
    collect(id) {
      const it = byId(id);
      if (!it || !it.g.visible || it.pop) return;
      it.pop = 0.001;
      fx.burst(it.t.x, it.t.y + 0.6, it.t.z);
    },
    // only: optional Set of ids to consider (the hint looks for my postcards' gifts)
    nearest(x, z, only) {
      let best = null;
      for (const { t, g, pop } of items) {
        if (!g.visible || pop || (only && !only.has(t.id))) continue;
        const dist = Math.hypot(t.x - x, t.z - z);
        if (!best || dist < best.dist) best = { id: t.id, dist, x: t.x, y: t.y, z: t.z };
      }
      return best;
    },
    // px, pz: my position (glow and bob are about what *I* am near)
    update(now, dt, px = 0, pz = 0) {
      haloMat.size = 1.0 + Math.sin(now * 0.004) * 0.15;
      for (const it of items) {
        if (!it.g.visible) continue;
        if (it.pop) {
          it.pop += dt;
          it.g.scale.setScalar(1 + it.pop * 4);
          if (it.pop > 0.18) hide(it);
          continue;
        }
        const d = Math.hypot(it.t.x - px, it.t.z - pz);
        if ((d <= GLOW_RANGE) !== it.glow) { it.glow = d <= GLOW_RANGE; setHalo(it, it.glow); }
        it.g.position.y = it.t.y + (d <= PICKUP_RADIUS ? Math.abs(Math.sin(now * 0.006)) * 0.08 : 0); // within reach: a little hop
      }
    },
  };
}

// the gold bow that tells a real gift from the decoys: two loops and a knot
const gold = new THREE.MeshLambertMaterial({ color: 0xf2c14e, emissive: 0x6a4300 });
function bow() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 6, 12), gold);
    loop.position.set(s * 0.07, 0.05, 0);
    loop.rotation.set(0, 0, s * 0.5);
    g.add(loop);
  }
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), gold));
  return g;
}
