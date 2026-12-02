import * as THREE from 'three';
import { OFFICE_LAYOUT } from '../../../shared/maps/office.js';
import { load } from './kit.js';
import { placeSizedOfficeModel } from './office-fixtures.js';

// Read from the far end toward the entrance. Within a bank each line is one
// side of the divider, with seats listed from left to right.
const deskProps = [
  {
    left: [
      ['lampRoundTable', 'books', 'laptop', 'plantSmall3'],
      ['plantSmall1', 'radio', 'books', 'bear'],
    ],
    right: [
      ['laptop', 'speakerSmall', 'plantSmall2'],
      ['books', 'lampSquareTable', 'laptop'],
    ],
  },
  {
    left: [
      ['books', 'plantSmall2', 'speakerSmall', 'lampSquareTable'],
      ['laptop', 'plantSmall3', 'bear', 'radio'],
    ],
    right: [
      ['plantSmall1', 'lampRoundTable', 'laptop'],
      ['speakerSmall', 'books', 'plantSmall3'],
    ],
  },
  {
    left: [
      ['radio', 'books', 'lampRoundTable', 'laptop'],
      ['plantSmall2', 'laptop', 'lampSquareTable', 'bear'],
    ],
    right: [
      ['cardboardBoxClosed', 'plantSmall3', 'books'], // wangmin.j: 테이프 붙인 이삿짐 상자
      ['laptop', 'radio', 'plantSmall1'],
    ],
  },
  {
    left: [
      ['plantSmall3', 'laptop', 'books', 'speakerSmall'],
      ['lampSquareTable', 'plantSmall1', 'laptop', 'radio'],
    ],
    right: [
      ['laptop', 'bear', 'lampRoundTable'],
      [null, null, null], // The polygon version already puts a mug, books and a cactus here.
    ],
  },
];

const propScale = {
  laptop: 1.4,
  books: 2,
  plantSmall1: 2,
  plantSmall2: 2,
  plantSmall3: 2,
  lampRoundTable: 1.4,
  lampSquareTable: 1.4,
  speakerSmall: 1,
  bear: 0.72,
  radio: 1.1,
  cardboardBoxClosed: 1.7,
};

export function createDeskHighlight(scene, furniture) {
  const desks = furniture.filter(({ name }) => name === 'desk');
  const border = new THREE.Shape();
  border.moveTo(-0.49, -0.48);
  border.lineTo(0.49, -0.48);
  border.lineTo(0.49, 0.48);
  border.lineTo(-0.49, 0.48);
  border.closePath();
  const opening = new THREE.Path();
  opening.moveTo(-0.465, -0.435);
  opening.lineTo(-0.465, 0.435);
  opening.lineTo(0.465, 0.435);
  opening.lineTo(0.465, -0.435);
  opening.closePath();
  border.holes.push(opening);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(border),
    new THREE.MeshBasicMaterial({ color: 0xf2bc45, transparent: true, opacity: 0.82, depthWrite: false }));
  mesh.name = 'Desk selection';
  mesh.rotation.x = -Math.PI / 2;
  mesh.visible = false;
  scene.add(mesh);
  let selected = null;
  return {
    set(desk) {
      if (desk === selected) return;
      selected = desk;
      const surface = desk && desks.find(({ x, z }) => x === desk.x && Math.abs(z - desk.z) < 0.5);
      mesh.visible = !!surface;
      if (!surface) return;
      mesh.position.set(surface.x, surface.y + surface.h + 0.013, surface.z);
      mesh.scale.set(surface.w, surface.d, 1);
    },
  };
}

// One curved blade: a ribbon along `points` (offsets from the base; z runs toward the seat), widest in the middle.
function leafBlade(points, width, base, side, material) {
  const curve = new THREE.CatmullRomCurve3(points.map(([dx, dy, dz]) => new THREE.Vector3(base.x + dx, base.y + dy, base.z + side * dz)));
  const steps = 24;
  const position = [];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curve.getPoint(t);
    const half = width / 2 * Math.min(1, (1 - t) / 0.18) * (0.8 + 0.2 * Math.sin(Math.PI * t));
    position.push(p.x - half, p.y, p.z, p.x + half, p.y, p.z);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

// A planter on the divider; the big blade rises from it and arches over the seated head (about 1.3 layout).
function addLeafScreen(group, { x, z, y, dir, side }) {
  const planter = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.16), new THREE.MeshLambertMaterial({ color: 0xb4633e }));
  planter.position.set(x + dir * 0.45, y + 0.06, z); // the blade fans out from here toward the desk center
  group.add(planter);
  const green = new THREE.MeshLambertMaterial({ color: 0x4f9d58, side: THREE.DoubleSide });
  const light = new THREE.MeshLambertMaterial({ color: 0x6cb86f, side: THREE.DoubleSide });
  const base = { x, y: y - 0.02, z };
  // [x, height above the divider, distance toward the seat]
  group.add(leafBlade([[0, 0, 0], [0, 0.4, 0.02], [0, 0.66, 0.3], [0, 0.7, 0.8], [0, 0.5, 1.3]], 1.5, base, side, green));
  group.add(leafBlade([[dir * 0.45, 0.1, 0], [dir * 0.55, 0.4, -0.02], [dir * 0.7, 0.58, 0.25], [dir * 0.8, 0.5, 0.7]], 0.55, base, side, light));
  group.add(leafBlade([[-dir * 0.3, 0, 0], [-dir * 0.45, 0.28, 0], [-dir * 0.6, 0.45, 0.22], [-dir * 0.7, 0.38, 0.6]], 0.45, base, side, light));
}

export async function addDeskDetails(scene, mergeStatic) {
  const { deskPartitions, deskSections, leafScreens } = OFFICE_LAYOUT;
  const details = new THREE.Group();
  const fabric = new THREE.MeshLambertMaterial({ color: 0x8faaa0 });
  const trim = new THREE.MeshLambertMaterial({ color: 0x516861 });
  const capHeight = 0.026;
  for (const { x, z, w, d, y, h } of deskPartitions) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h - capHeight, d), fabric);
    panel.position.set(x, y + (h - capHeight) / 2, z);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w, capHeight, d), trim);
    cap.position.set(x, y + h - capHeight / 2, z);
    details.add(panel, cap);
  }

  for (const screen of leafScreens) addLeafScreen(details, screen);

  const props = [];
  for (const [index, section] of deskSections.entries()) {
    for (const bank of ['left', 'right']) {
      for (const [row, side] of [-1, 1].entries()) {
        const seats = section[bank].filter((desk) => Math.sign(desk.z - section.z) === side);
        for (const [column, seat] of seats.entries()) {
          const name = deskProps[index][bank][row][column];
          if (name) props.push(placeDeskProp(details, name, seat, side));
        }
      }
    }
  }

  for (const { z: rowZ, left, right } of deskSections) {
    for (const desk of [...left, ...right]) {
      const side = Math.sign(desk.z - rowZ);
      props.push(placeSizedOfficeModel(details, 'computerMouse',
        desk.x + side * 0.43, desk.h, desk.z + side * 0.18, 0.12, 0.055, 0.2, desk.q));
    }

    const farLeftSeats = left.filter((desk) => desk.z < rowZ);
    const nearRightSeats = right.filter((desk) => desk.z > rowZ);
    for (const desk of [farLeftSeats[2], nearRightSeats[1]]) {
      const side = Math.sign(desk.z - rowZ);
      props.push(placeSizedOfficeModel(details, 'computerScreen',
        desk.x + side * 0.58, desk.h, desk.z - side * 0.28, 0.41, 0.4, 0.15, desk.q));
    }

    for (const desk of [farLeftSeats[1], nearRightSeats[2]]) {
      const side = Math.sign(desk.z - rowZ);
      props.push(placeSizedOfficeModel(details, 'lampRoundTable',
        desk.x + side * 0.58, desk.h, desk.z - side * 0.27, 0.21, 0.43, 0.22, desk.q));
    }
  }

  await Promise.all(props);
  scene.add(mergeStatic(details));
}

async function placeDeskProp(group, name, desk, side) {
  const model = await load('furniture-kit', name);
  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z));
  const prop = new THREE.Group();
  prop.add(model);
  prop.scale.setScalar(propScale[name]);
  prop.rotation.y = side > 0 ? 0 : Math.PI;
  prop.position.set(desk.x - side * 0.56, desk.h, desk.z);
  group.add(prop);
}
