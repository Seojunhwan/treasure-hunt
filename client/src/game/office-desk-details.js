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
      [null, 'books', 'lampRoundTable', 'laptop'], // huni.combo: the leaf screen takes this corner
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

// Small pot with two or three broad leaves rising to about head height (1.5 layout = 1.8 m in game).
function addLeafScreen(group, { x, z, y, dir, side }) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.16, 10), new THREE.MeshLambertMaterial({ color: 0xb4633e }));
  pot.position.set(x, y + 0.08, z);
  group.add(pot);
  const green = new THREE.MeshLambertMaterial({ color: 0x55a85e });
  const leaf = new THREE.SphereGeometry(0.5, 12, 8);
  // [height, width, lean toward the desk end, offset toward the desk end]; the first leaf covers the monitor
  for (const [h, w, lean, dx] of [[0.6, 1.0, -0.12, -0.54], [0.44, 0.4, 0.35, 0.08], [0.38, 0.36, -0.55, -0.22]]) {
    const mesh = new THREE.Mesh(leaf, green);
    mesh.scale.set(w, h, 0.04); // broad face toward the opposite desk
    mesh.position.set(x + dir * dx, y + 0.16 + h / 2, z + side * 0.02);
    mesh.rotation.z = -dir * lean;
    group.add(mesh);
  }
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
