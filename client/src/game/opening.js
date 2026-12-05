import * as THREE from 'three';
import { OPENING_MS } from '../../../shared/constants.js';
import { rayCast } from '../../../shared/collision.js';
import { addFoldedNote } from './treasures.js';

const GREETING_MS = 600;
const TICKETS_MS = 3500;
const RETURN_MS = 750;
const TICKET_SCALE = 2.6; // the in-game note is palm-sized; this reads from the opening camera
const WALL_GAP = 0.3; // same lens clearance as the follow camera
const PIVOT_Y = 1.4;
const smooth = (n) => {
  const t = THREE.MathUtils.clamp(n, 0, 1);
  return t * t * (3 - 2 * t);
};

export function createOpening(scene, leader, card) {
  // Shot offsets in zinga.k's own frame: right hand, up, and the way he faces (leader.ry, default toward +z).
  const ry = leader.ry ?? Math.PI;
  const fx = -Math.sin(ry), fz = -Math.cos(ry);
  const local = (right, up, ahead) =>
    new THREE.Vector3(leader.x - right * fz + ahead * fx, up, leader.z + right * fx + ahead * fz);
  const camera = new THREE.PerspectiveCamera();
  camera.position.copy(local(2.4, 2.9, 4.7));
  camera.lookAt(local(0.55, 1.3, 0.45));
  const line = card.querySelector('p');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // Decorative ticket notes that zinga.k hands out; the same folded paper as the notes in the game.
  const tickets = new THREE.Group();
  tickets.visible = false;
  scene.add(tickets);
  for (let i = 0; i < 6; i++) {
    const ticket = new THREE.Group();
    addFoldedNote(ticket);
    tickets.add(ticket);
  }

  let deadline = 0;
  let elapsed = 0;
  return {
    sync(remainingMs) {
      deadline = performance.now() + remainingMs;
    },
    clear() {
      elapsed = 0;
      card.hidden = true;
      tickets.visible = false;
    },
    update(now) {
      elapsed = Math.min(OPENING_MS, Math.max(elapsed, OPENING_MS - (deadline - now)));
      const message = elapsed >= TICKETS_MS
        ? '응모권을 나눠 드릴게요! 사무실과 라운지 곳곳에도 숨겨 뒀어요.'
        : '채널클랜 여러분, 송년회 축하해요! 올 한 해도 고생 많았어요.';
      if (line.textContent !== message) line.textContent = message;
      card.hidden = elapsed < GREETING_MS || elapsed >= OPENING_MS - RETURN_MS;
      tickets.visible = elapsed >= TICKETS_MS && elapsed < OPENING_MS - RETURN_MS;
      if (tickets.visible) {
        tickets.children.forEach((ticket, i) => {
          const age = elapsed - TICKETS_MS - i * 85;
          ticket.visible = age >= 0;
          if (!ticket.visible) return;
          const t = reducedMotion.matches ? 1 : Math.min(1, age / 950);
          const side = (i - 2.5) * 0.7;
          const spread = t * (2 - t);
          ticket.position.copy(local(0.55 - side * spread, 1.5 - 1.2 * t + 5.4 * t * (1 - t),
            0.35 + (i % 2 === 0 ? 1.35 : 1) * t));
          ticket.rotation.set(0.9 * Math.sin(Math.PI * t), i + 5 * t, 0.5 * Math.sin(Math.PI * t));
          ticket.scale.setScalar(TICKET_SCALE * (1 - 0.75 * smooth((age - 1400) / 450)));
        });
      }

      if (reducedMotion.matches) return 1;
      return smooth(elapsed / GREETING_MS) * smooth((OPENING_MS - elapsed) / RETURN_MS);
    },
    blendCamera(view, amount, player) {
      view.position.lerp(camera.position, amount);
      view.quaternion.slerp(camera.quaternion, amount);
      // The straight path between the two shots can cross a wall. Like the follow camera, stop in
      // front of it, seen from the end the blend is closer to: the player's head or the opening shot.
      const from = amount < 0.5 ? new THREE.Vector3(player.x, player.y + PIVOT_Y, player.z) : camera.position;
      const dir = view.position.clone().sub(from);
      const length = dir.length();
      if (length < 1e-6) return;
      dir.divideScalar(length);
      const hit = rayCast(from.toArray(), dir.toArray(), length);
      if (hit < length) view.position.copy(from).addScaledVector(dir, Math.max(0, hit - WALL_GAP));
    },
  };
}
