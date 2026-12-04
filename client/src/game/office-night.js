import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOOR, LOUNGE, LOUNGE_PASSAGES, WATER_ALCOVE } from '../../../shared/maps/office.js';

// The office sits on a high floor: the town is this far below the floor.
export const STREET_Y = -60;
const BAY = 3; // one window per 3 x 3.4 m of facade
const STOREY = 3.4;
const floorPlates = [FLOOR, ...LOUNGE_PASSAGES, WATER_ALCOVE, LOUNGE];

function windowSector(x, z) {
  const west = FLOOR.x - FLOOR.w / 2 - x;
  const north = FLOOR.z - FLOOR.d / 2 - z;
  const east = x - (LOUNGE.x + LOUNGE.w / 2);
  if (east > 0 && z >= LOUNGE.z - LOUNGE.d / 2 - east * 0.8 &&
      z <= LOUNGE.z + LOUNGE.d / 2 + east * 0.8) return 'lounge-east';
  if (west > 0 && z <= FLOOR.z + FLOOR.d / 2 + west * 0.8 && west >= north) return 'office-west';
  if (north > 0 && Math.abs(x - FLOOR.x) <= FLOOR.w / 2 + north * 0.9) return 'office-north';
  return null;
}

// 8 x 8 window bays, some lit. The corner pixel is wall colour so roofs (uv 0,0) stay dark.
function windowTexture(rand) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1b2036';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const r = rand();
    g.fillStyle = r < 0.42 ? '#ffd690' : r < 0.5 ? '#fff0c9' : r < 0.56 ? '#a9c8ff' : '#2a3150';
    g.fillRect(i * 32 + 8, j * 32 + 9, 16, 15);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A box whose uvs repeat one window per bay, so tall and short buildings share one texture.
function facade(w, h, d, x, y, z) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const faces = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]]; // +x -x +y -y +z -z
  faces.forEach(([fw, fh], f) => {
    for (let v = f * 4; v < f * 4 + 4; v++) uv.setXY(v, uv.getX(v) * fw / BAY / 8, uv.getY(v) * fh / STOREY / 8);
  });
  return geo.translate(x, y, z);
}

function seeded(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

export function addNightCity(scene) {
  const rand = seeded(20261210);
  const center = new THREE.Vector2(FLOOR.x, (FLOOR.z - FLOOR.d / 2 + LOUNGE.z + LOUNGE.d / 2) / 2);
  const districts = new Map();
  const tower = [];

  function district(x, z) {
    const sector = windowSector(x, z);
    if (!sector) return null;
    if (!districts.has(sector)) districts.set(sector, { blocks: [], roofs: [], lamps: [] });
    return districts.get(sector);
  }

  // our own tower, straight down from each floor plate; its top stays under the sunken lounge floor
  const top = -1.4;
  for (const { x, z, w, d } of floorPlates) tower.push(facade(w, top - STREET_Y, d, x, (STREET_Y + top) / 2, z));

  // low snowy houses on a street grid
  const GRID = 22;
  for (let gx = -11; gx <= 11; gx++) for (let gz = -11; gz <= 11; gz++) {
    const x = center.x + gx * GRID, z = center.y + gz * GRID;
    if (Math.hypot(x - center.x, z - center.y) > 250) continue;
    district(x - GRID / 2, z - GRID / 2)?.lamps.push(x - GRID / 2, STREET_Y + 0.6, z - GRID / 2);
    for (const [dx, dz] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]]) {
      if (rand() < 0.2) continue;
      const w = 5 + rand() * 3.5, d = 5 + rand() * 3.5, h = 4 + rand() * (rand() < 0.15 ? 18 : 7);
      const bx = x + dx, bz = z + dz;
      const zone = district(bx, bz);
      if (!zone) continue;
      zone.blocks.push(facade(w, h, d, bx, STREET_Y + h / 2, bz));
      zone.roofs.push(new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3).translate(bx, STREET_Y + h + 0.17, bz));
    }
  }

  // a ring of towers about as tall as ours on the horizon
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rand() * 0.2;
    const r = 175 + rand() * 60;
    const w = 14 + rand() * 14, d = 14 + rand() * 14, h = -STREET_Y - 22 + rand() * 34;
    const x = center.x + Math.cos(a) * r, z = center.y + Math.sin(a) * r;
    const zone = district(x, z);
    if (!zone) continue;
    zone.blocks.push(facade(w, h, d, x, STREET_Y + h / 2, z));
    zone.roofs.push(new THREE.BoxGeometry(w, 0.5, d).translate(x, STREET_Y + h + 0.25, z));
  }

  const city = new THREE.Group();
  const facadeMaterial = new THREE.MeshBasicMaterial({ map: windowTexture(rand) });
  const roofMaterial = new THREE.MeshBasicMaterial({ color: 0xb9c3dc });
  city.add(new THREE.Mesh(mergeGeometries(tower), facadeMaterial));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x7d87a8 }));
  ground.position.set(center.x, STREET_Y, center.y);
  city.add(ground);
  const glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,200,120,1)');
  grad.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const lampMaterial = new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(glow), size: 3.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  for (const { blocks, roofs, lamps } of districts.values()) {
    if (blocks.length) city.add(new THREE.Mesh(mergeGeometries(blocks), facadeMaterial));
    if (roofs.length) city.add(new THREE.Mesh(mergeGeometries(roofs), roofMaterial));
    if (lamps.length) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3));
      city.add(new THREE.Points(geometry, lampMaterial));
    }
  }
  for (const o of city.children) { o.updateMatrix(); o.matrixAutoUpdate = false; }
  scene.add(city);
  return city;
}

// Snow belongs outside: a flake over any floor plate is hidden.
export function isIndoors(x, z) {
  return floorPlates.some((r) => Math.abs(x - r.x) < r.w / 2 + 0.3 && Math.abs(z - r.z) < r.d / 2 + 0.3);
}
