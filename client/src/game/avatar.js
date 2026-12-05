// Kenney Mini Characters (CC0) with idle / walk / sprint / jump / fall / pick-up clips.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { load } from './kit.js';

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

// Returns immediately; the model pops in when loaded. The root faces -z.
export function createAvatar(variant, { scale = 1, hat = false } = {}) {
  const root = new THREE.Group();
  let ghost = false;
  // Own material copies first: clones of one variant share materials with other players.
  const applyGhost = () => root.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.userData.ownMaterial) { o.material = o.material.clone(); o.userData.ownMaterial = true; }
    o.material.transparent = ghost;
    o.material.opacity = ghost ? 0.25 : 1;
    o.material.depthWrite = !ghost;
  });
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
    if (ghost) applyGhost();
    if (hat) {
      // ride the head bone so the hat follows the idle bob
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const head = model.getObjectByName('Head') ?? model.getObjectsByProperty('isBone', true)
        .find((bone) => /head/i.test(bone.name));
      const mount = new THREE.Group();
      const center = box.getCenter(new THREE.Vector3());
      const fitScale = scale / 1.5;
      mount.position.copy(root.worldToLocal(new THREE.Vector3(
        center.x, box.max.y - 0.125 * fitScale, center.z + 0.03 * fitScale,
      )));
      root.add(mount);
      head?.attach(mount);
      load('grab3d', 'santa-hat').then((asset) => {
        const factor = 1.41 / 0.252 * fitScale;
        asset.scale.set(factor, factor * 0.78, factor);
        asset.position.x = 0.03292 * factor;
        mount.add(asset);
      }).catch((error) => console.error('산타 모자를 불러오지 못했습니다.', error));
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
    setGhost(on) {
      if (on === ghost) return;
      ghost = on;
      applyGhost();
    },
  };
}
