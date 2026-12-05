import { lineOfSight } from './collision.js';

// What the F button names: an object's name, a seat's title, the owner's seat, or a plain workstation.
export const targetName = (target) =>
  target.kind ? target.name : target.title ?? (target.name ? `${target.name} 자리` : '업무석');

// Desks and objects answer F from this far (m); 2.4 m felt like having to step right up to them.
export const INTERACT_REACH = 3.0;

export function interactionInReach(player, target, slack = 0) {
  const eyeY = (player.y ?? 0) + 1.2;
  const reach = target.reach ?? INTERACT_REACH;
  return Math.hypot(player.x - target.x, player.z - target.z) <= reach + slack &&
    Math.abs(eyeY - target.y) <= 1.25 &&
    (!target.side || (player.z - target.z) * target.side >= 0.35) &&
    lineOfSight([player.x, eyeY, player.z], [target.x, target.y, target.z]);
}
