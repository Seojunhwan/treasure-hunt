// Kenney Mini Characters (CC0) with idle / walk / sprint / jump / fall / pick-up clips.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export const VARIANTS = [
  'female-a', 'female-b', 'female-c', 'female-d', 'female-e', 'female-f',
  'male-a', 'male-b', 'male-c', 'male-d', 'male-e', 'male-f', 'male-g', 'alien', 'robot', 'worker',
];
const HEIGHT = 1.7;

const loader = new GLTFLoader();
const cache = new Map();
// Loaded on first use, so a phone only downloads the looks it actually sees.
function loadVariant(v) {
  if (!cache.has(v)) cache.set(v, loader.loadAsync(`/assets/mini-characters/character-${v}.glb`));
  return cache.get(v);
}

export const variantFor = (id) => VARIANTS[parseInt(id.slice(0, 6), 16) % VARIANTS.length];

// Returns immediately; the model pops in when loaded. root faces -z at rotation 0 (game convention).
// Santa hat, sized for a head about `r` wide. Built with its brim at y = 0.
function santaHat(r) {
  const hat = new THREE.Group();
  const red = new THREE.MeshLambertMaterial({ color: 0xc8243a });
  const white = new THREE.MeshLambertMaterial({ color: 0xfbf6ee });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 1.2, r * 1.6, 12), red);
  cone.position.set(0, r * 0.75, 0);
  cone.rotation.z = -0.35; // the tip flops to one side
  const brim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.2, r * 0.24, 6, 16), white);
  brim.rotation.x = Math.PI / 2;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(r * 0.24, 8, 6), white);
  pom.position.set(r * 0.55, r * 1.5, 0);
  hat.add(cone, brim, pom);
  return hat;
}

export function createAvatar(variant, { scale = 1, hat = false } = {}) {
  const root = new THREE.Group();
  let mixer = null, actions = {}, current = null, onceAction = null, air = null;
  const play = (name) => {
    if (onceAction || current === name || !actions[name]) return;
    actions[name].reset().fadeIn(0.15).play();
    actions[current]?.fadeOut(0.15);
    current = name;
  };
  loadVariant(variant).then((gltf) => {
    const model = cloneSkinned(gltf.scene);
    const h = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).y;
    model.scale.setScalar((HEIGHT * scale) / h);
    model.rotation.y = Math.PI; // Kenney models face +z
    root.add(model);
    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    const p = actions['pick-up'];
    if (p) { p.setLoop(THREE.LoopOnce); p.clampWhenFinished = false; }
    if (actions.jump) { actions.jump.setLoop(THREE.LoopOnce); actions.jump.clampWhenFinished = true; } // hold the tuck at the top
    mixer.addEventListener('finished', (e) => {
      if (e.action !== onceAction) return; // the jump clip also ends; only the pick-up hands control back
      onceAction = null; const c = current; current = null; play(c ?? 'idle');
    });
    play('idle');
    if (hat) {
      // ride the head bone so the hat follows the idle bob
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      let head = null;
      model.traverse((o) => { if (!head && o.isBone && /head/i.test(o.name)) head = o; });
      const h = santaHat(size.y * 0.19);
      const anchor = head ?? root;
      const top = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y - size.y * 0.03, (box.min.z + box.max.z) / 2);
      root.add(h);
      h.position.copy(root.worldToLocal(top.clone()));
      if (head) anchor.attach(h);
    }
  });
  return {
    root,
    // speed in m/s picks the clip; separate up/down thresholds stop it flickering at the boundary
    setSpeed(v) {
      if (air) return;
      const c = current ?? 'idle';
      const next = c === 'idle' ? (v > 0.5 ? (v > 3.8 ? 'sprint' : 'walk') : 'idle')
        : c === 'walk' ? (v < 0.25 ? 'idle' : v > 3.8 ? 'sprint' : 'walk')
        : (v < 0.25 ? 'idle' : v < 3.0 ? 'walk' : 'sprint');
      play(next);
    },
    // null on the ground, 'jump' going up, 'fall' coming down
    setAir(a) {
      if (a === air) return;
      air = a;
      if (a) play(a);
    },
    pickUp() {
      const p = actions['pick-up'];
      if (!p) return;
      actions[current]?.fadeOut(0.1);
      p.reset().fadeIn(0.1).play();
      onceAction = p;
    },
    update(dt) { mixer?.update(dt); },
  };
}
