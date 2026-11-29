// The village. Everything here is shared by server and client: colliders, walkable surfaces and treasures
// are derived from the same structure list the client renders, so they can't drift apart.
export const S = 2.5; // one Kenney kit tile, in metres
export const MAP_HALF = 50; // playable area spans -50..50 on x and z
export const SPAWN = { x: 0, z: 0, r: 8 };
const T = 0.3; // collider wall thickness
const DOOR = 1.4; // door gap width

// rot = quarter turns; the door (local +z) then faces 0: +z, 1: +x, 2: -z, 3: -x.
// open: has a doorway and an interior (room = furniture template).
// loft: a two-floor open house whose upper floor is reached by stairs inside (loft = upstairs furniture template).
export const HOUSES = [
  // west side of the main avenue, doors face east
  { x: -9, z: -40, rot: 1, d: 3, floors: 2, wood: true },
  { x: -9, z: -30, rot: 1, d: 2, floors: 1, open: true, room: 'bedroom' },
  { x: -9, z: -21, rot: 1, d: 3, floors: 2, open: true, room: 'living', loft: 'loft' },
  { x: -9, z: -12, rot: 1, d: 2, floors: 1, wood: true, open: true, room: 'storage' },
  { x: -9, z: 12, rot: 1, d: 2, floors: 1 },
  { x: -9, z: 21, rot: 1, d: 3, floors: 1, open: true, room: 'kitchen' },
  { x: -9, z: 30, rot: 1, d: 2, floors: 2, wood: true },
  { x: -9, z: 40, rot: 1, d: 3, floors: 1 },
  // east side, doors face west
  { x: 9, z: -40, rot: 3, d: 2, floors: 1 },
  { x: 9, z: -31, rot: 3, d: 3, floors: 2, wood: true, open: true, room: 'living', loft: 'loft' },
  { x: 9, z: -21, rot: 3, d: 2, floors: 1, open: true, room: 'storage' },
  { x: 9, z: -12, rot: 3, d: 2, floors: 2 },
  { x: 9, z: 12, rot: 3, d: 3, floors: 1, open: true, room: 'bedroom' },
  { x: 9, z: 22, rot: 3, d: 2, floors: 2, wood: true },
  { x: 9, z: 31, rot: 3, d: 2, floors: 1, open: true, room: 'kitchen' },
  { x: 9, z: 40, rot: 3, d: 3, floors: 2 },
  // north side of the cross street, doors face south
  { x: -40, z: -9, rot: 0, d: 2, floors: 1, wood: true },
  { x: -31, z: -9, rot: 0, d: 3, floors: 2, open: true, room: 'living', loft: 'loft' },
  { x: -21, z: -9, rot: 0, d: 2, floors: 1, open: true, room: 'kitchen' },
  { x: 21, z: -9, rot: 0, d: 2, floors: 2, wood: true },
  { x: 31, z: -9, rot: 0, d: 3, floors: 1 },
  { x: 40, z: -9, rot: 0, d: 2, floors: 1, open: true, room: 'storage' },
  // south side, doors face north
  { x: -40, z: 9, rot: 2, d: 2, floors: 2 },
  { x: -31, z: 9, rot: 2, d: 2, floors: 1, wood: true, open: true, room: 'bedroom' },
  { x: -21, z: 9, rot: 2, d: 3, floors: 2, open: true, room: 'living', loft: 'loft' },
  { x: 21, z: 9, rot: 2, d: 3, floors: 1 },
  { x: 31, z: 9, rot: 2, d: 2, floors: 2, wood: true },
  { x: 40, z: 9, rot: 2, d: 2, floors: 1 },
];

// Lookout towers: a 5 x 5 m deck at 2.5 m, stairs down on the local +z side (left half).
export const TOWERS = [
  { x: -30, z: -30, rot: 0 },
  { x: 30, z: 28, rot: 2 },
  { x: -28, z: 33, rot: 1 },
];

// Free-standing props. box = collider [w, d, h] in metres before rotation (omit for walk-through props); bo = the box's
// local centre offset when the model sits off its origin (hedges and walls sit on a tile edge).
// y lifts a prop onto another (stacked crates). The top of a box is something you can jump onto,
// unless stand: false (stall canopies, snowman heads: the model doesn't match a flat top).
export const PROPS = [
  { pack: 'holiday-kit', name: 'tree-decorated-snow', x: 0, z: -14, s: 5, box: [1.6, 1.6, 4] },
  { pack: 'fantasy-town-kit', name: 'fountain-round', x: 28, z: -28, s: 2.4, box: [4.6, 4.6, 0.7] },
  { pack: 'fantasy-town-kit', name: 'stall-red', x: 22, z: -36, rot: 2, s: 2.4, box: [2.4, 1.2, 1.1], stand: false },
  { pack: 'fantasy-town-kit', name: 'stall-green', x: 34, z: -36, rot: 2, s: 2.4, box: [2.4, 1.2, 1.1], stand: false },
  { pack: 'fantasy-town-kit', name: 'stall-red', x: 38, z: -22, rot: 3, s: 2.4, box: [1.2, 2.4, 1.1], stand: false },
  { pack: 'fantasy-town-kit', name: 'cart', x: 19, z: -24, rot: 1, s: 2.4, box: [1.6, 2.6, 1.2] },
  { pack: 'fantasy-town-kit', name: 'cart', x: -24, z: 24, rot: 0, s: 2.4, box: [1.6, 2.6, 1.2] },
  { pack: 'holiday-kit', name: 'snowman-hat', x: 24, z: 22, s: 2, box: [1.4, 1.4, 2.4], stand: false },
  { pack: 'holiday-kit', name: 'snowman', x: -38, z: -24, s: 2, box: [1.4, 1.4, 2], stand: false },
  { pack: 'holiday-kit', name: 'sled-long', x: 36, z: 38, rot: 1, s: 2.4 },
  { pack: 'holiday-kit', name: 'rocks-large', x: -42, z: 42, s: 1.4, box: [4, 3.4, 2.2], stand: false },
  { pack: 'holiday-kit', name: 'rocks-large', x: 42, z: -44, rot: 2, s: 1.4, box: [4, 3.4, 2.2], stand: false },
  { pack: 'holiday-kit', name: 'snow-bunker', x: 20, z: 40, s: 2.4, box: [3.2, 2, 1.0] },
  { pack: 'holiday-kit', name: 'bench', x: -4, z: -20, rot: 1, s: 2.2 },
  { pack: 'holiday-kit', name: 'bench', x: 4, z: 20, rot: 3, s: 2.2 },
  { pack: 'fantasy-town-kit', name: 'cart-high', x: 44, z: 22, rot: 0, s: 2.4, box: [1.6, 2.6, 1.6] },
  // Santa's post office just outside the plaza (see POST_OFFICE)
  { pack: 'fantasy-town-kit', name: 'stall-green', x: 0, z: 9.8, rot: 0, s: 2.4, box: [2.4, 1.2, 1.1], stand: false },

  // --- jump-up spots (2026-11-24). Survival Kit crates are 1.25 m at s 5; a jump clears 1.9 m. ---
  // market crate stairs (NE): 1, 2, 3 crates high
  ...crateColumn(40, -32, 1), ...crateColumn(41.25, -32, 2), ...crateColumn(42.5, -32, 3),
  { pack: 'survival-kit', name: 'box-large', x: 38.4, z: -33.6, rot: 1, s: 5, box: [1.25, 2.5, 1.25] },
  { pack: 'survival-kit', name: 'barrel', x: 39.5, z: -30.4, s: 4, box: [0.9, 0.9, 1.36] },
  // lumber corner (NW): barrel → two crates
  { pack: 'survival-kit', name: 'barrel', x: -40.5, z: -40, s: 4, box: [0.9, 0.9, 1.36] },
  ...crateColumn(-41.7, -40, 2),
  { pack: 'survival-kit', name: 'resource-planks', x: -42, z: -37.6, rot: 1, s: 4, box: [1.5, 2.5, 0.36] },
  // stone ruin (SE): half block → block → block + half
  { pack: 'fantasy-town-kit', name: 'wall-block-half', x: 38.75, z: 34, s: S, box: [S, S, S / 2] },
  { pack: 'fantasy-town-kit', name: 'wall-block', x: 41.25, z: 34, s: S, box: [S, S, S] },
  { pack: 'fantasy-town-kit', name: 'wall-block', x: 43.75, z: 34, s: S, box: [S, S, S] },
  { pack: 'fantasy-town-kit', name: 'wall-block-half', x: 43.75, z: 34, y: S, s: S, box: [S, S, S / 2] },
  { pack: 'fantasy-town-kit', name: 'pillar-stone', x: 37, z: 36.5, s: S, box: [0.4, 0.4, S], stand: false },
  { pack: 'fantasy-town-kit', name: 'pillar-stone', x: 45.5, z: 31.5, s: S, box: [0.4, 0.4, S], stand: false },
  // a crate sitting on the scaffold deck (SW), see SCAFFOLDS
  ...crateColumn(-39.4, 30.6, 1, 2.6),
  ...crateColumn(-40, 32.6, 1), // the step up to the scaffold, south side (the maze is north)
  // the far ends of the avenue (N, S) and the cross street (W), so gifts reach the map edges
  ...crateColumn(6.8, -47.5, 2), { pack: 'survival-kit', name: 'barrel', x: 5.3, z: -47.9, s: 4, box: [0.9, 0.9, 1.36] },
  ...crateColumn(6.5, 47.5, 2), { pack: 'survival-kit', name: 'barrel', x: 5, z: 47.7, s: 4, box: [0.9, 0.9, 1.36] },
  { pack: 'survival-kit', name: 'box-large', x: -46.5, z: -7.5, s: 5, box: [1.25, 2.5, 1.25] },
];
function crateColumn(x, z, n, y0 = 0) {
  return Array.from({ length: n }, (_, i) => ({ pack: 'survival-kit', name: 'box', x, z, y: y0 + i * 1.25, rot: i % 2, s: 5, box: [1.25, 1.25, 1.25] }));
}

// Wooden scaffolds (Survival Kit "structure-floor" at s 5): a 2.5 m deck at 2.6 m on four legs, open underneath.
export const SCAFFOLDS = [{ x: -40, z: 30 }];
export const SCAFFOLD_TOP = 2.6;
// Street lamps along both streets and around the plaza (visual light + a thin post collider).
export const LAMPS = [
  [7, 7], [-7, 7], [7, -7], [-7, -7],
  ...[-44, -34, -24, -16, 16, 24, 34, 44].flatMap((z) => [[-4.7, z], [4.7, z]]),
  ...[-46, -36, -26, -16, 16, 26, 36, 46].flatMap((x) => [[x, -4.7], [x, 4.7]]),
].map(([x, z]) => ({ x, z }));

// Snowy pines fill the four outer blocks; each gets a trunk collider.
const PINES = [
  [-22, -44], [-40, -16], [-18, -38], [-46, -46], [-26, -18], [-18, -26],
  [22, -46], [46, -38], [46, -46], [18, -16],
  [-18, 18], [-22, 44], [-36, 46], [-16, 30],
  [18, 30], [44, 16], [38, 20], [16, 41],
];
for (const [i, [x, z]] of PINES.entries()) {
  PROPS.push({ pack: 'holiday-kit', name: ['tree-snow-a', 'tree-snow-b', 'tree-snow-c'][i % 3], x, z, rot: i % 4, s: 2.6 + (i % 3) * 0.4, box: [0.8, 0.8, 4] });
}


// --- Christmas landmarks (2026-11-30): one per district, so a postcard picture says "the market side" at a glance ---
const present = (x, z, i, y = 0, rot = 0) => ({ pack: 'holiday-kit', name: ['present-a-cube', 'present-b-round', 'present-a-rectangle', 'present-b-cube', 'present-a-round', 'present-b-rectangle'][i % 6], x, z, y, rot, s: 0.9 });
// decoy pile: plain presents (no gold bow) that real gifts hide among
const pile = (x, z, n, seed = 0) => Array.from({ length: n }, (_, i) => present(x + Math.cos(i * 2.4 + seed) * (0.25 + 0.22 * i), z + Math.sin(i * 2.4 + seed) * (0.25 + 0.22 * i), i + seed, 0, i % 4));
// a model that sits on its tile's +x edge (Fantasy Town walls, hedges): centred on (x, z), running along z (rot 0/2) or x (rot 1/3)
const edgePiece = (pack, name, x, z, q, s, thick, len, h, edge) => {
  const [ox, oz] = rot(q, edge, 0);
  return { pack, name, x: x - ox, z: z - oz, rot: q, s, box: [thick, len, h], bo: [edge, 0] };
};

// NE: Christmas market round the fountain: stalls, benches, barrels, decoy presents on the counters
PROPS.push(
  { pack: 'fantasy-town-kit', name: 'stall-green', x: 20, z: -28, rot: 1, s: 2.4, box: [2.4, 2.4, 1.1] },
  { pack: 'fantasy-town-kit', name: 'stall-red', x: 36, z: -28, rot: 3, s: 2.4, box: [2.4, 2.4, 1.1] },
  { pack: 'fantasy-town-kit', name: 'stall-red', x: 24, z: -20, rot: 0, s: 2.4, box: [2.4, 2.4, 1.1] },
  { pack: 'fantasy-town-kit', name: 'stall-green', x: 31.5, z: -20, rot: 0, s: 2.4, box: [2.4, 2.4, 1.1] },
  { pack: 'fantasy-town-kit', name: 'stall-bench', x: 24.6, z: -28, rot: 0, s: 2.4 },
  { pack: 'fantasy-town-kit', name: 'stall-bench', x: 31.4, z: -28, rot: 0, s: 2.4 },
  { pack: 'fantasy-town-kit', name: 'stall-stool', x: 28, z: -24.4, s: 2.4 }, { pack: 'fantasy-town-kit', name: 'stall-stool', x: 28, z: -31.6, s: 2.4 },
  { pack: 'survival-kit', name: 'barrel', x: 27.2, z: -36.2, s: 4, box: [0.9, 0.9, 1.36] }, { pack: 'survival-kit', name: 'barrel', x: 28.4, z: -36.6, s: 4, box: [0.9, 0.9, 1.36] },
  { pack: 'survival-kit', name: 'barrel', x: 22.6, z: -23.4, s: 4, box: [0.9, 0.9, 1.36] },
  ...pile(20, -26, 3, 1), ...pile(36.2, -30.4, 3, 2), ...pile(29.2, -17.8, 2, 3),
);

// NW: Santa's workshop: a three-sided wooden hall with a plank roof, workbenches and heaps of presents
export const WORKSHOP = { x: -26, z: -39, w: 7.5, d: 5 }; // open side faces +z (south)
{
  const { x, z, w, d } = WORKSHOP, x0 = x - w / 2, z0 = z - d / 2;
  const wall = (cx, cz, q) => edgePiece('fantasy-town-kit', 'wall-wood', cx, cz, q, S, 0.25, S, S, S / 2 - 0.125);
  for (let i = 0; i < 3; i++) PROPS.push(wall(x0 + S * (i + 0.5), z0, 1)); // back
  for (let j = 0; j < 2; j++) PROPS.push(wall(x0, z0 + S * (j + 0.5), 2), wall(x0 + w, z0 + S * (j + 0.5), 0)); // sides
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) PROPS.push({ pack: 'fantasy-town-kit', name: 'planks', x: x0 + S * (i + 0.5), z: z0 + S * (j + 0.5), y: S - 0.15, s: S });
  PROPS.push(
    { pack: 'furniture-kit', name: 'table', x: x - 2.2, z: z0 + 1.1, rot: 0, s: 2.2, box: [1.85, 1, 0.75] },
    { pack: 'furniture-kit', name: 'table', x: x + 2.0, z: z0 + 1.1, rot: 0, s: 2.2, box: [1.85, 1, 0.75] },
    { pack: 'holiday-kit', name: 'nutcracker', x: x0 + 0.6, z: z0 + 0.6, rot: 1, s: 1.6, box: [0.8, 0.6, 1.7] },
    { pack: 'holiday-kit', name: 'gingerbread-man', x: x - 2.4, z: z0 + 1.0, y: 0.78, s: 1.6 },
    { pack: 'holiday-kit', name: 'gingerbread-woman', x: x + 2.2, z: z0 + 1.0, y: 0.78, s: 1.6 },
    { pack: 'holiday-kit', name: 'sled', x: x + 2.6, z: z + 1.3, rot: 1, s: 2.4, box: [1.5, 2.4, 0.9] },
    ...[0, 1, 2].map((i) => ({ pack: 'holiday-kit', name: 'lights-colored', x: x0 + S * (i + 0.5), z: z0 + d + 0.05, y: S - 0.45, s: S })), // string lights along the open front
    { pack: 'holiday-kit', name: 'wreath-decorated', x: x - 0.25, z: z0 + d + 0.1, y: S - 0.9, s: 1.6 },
    ...pile(x0 + 1.2, z + 1.6, 5, 0), ...pile(x - 0.6, z - 0.2, 6, 2), ...pile(x0 + w - 0.9, z0 + 2.2, 3, 4),
  );
}

// SW: snowy hedge maze, 4 x 3 cells of 4 m. 1 = hedge on that cell edge. Entrances north (col 1) and east (row 1)
export const MAZE = { x: -47, z: 15.5, cell: 4 };
{
  const { x: mx, z: mz, cell } = MAZE, H = 4; // hedge-large at s 4: 1.6 m thick, 2.4 m tall, 4 m long
  const hRows = [[1, 0, 1, 1], [0, 0, 1, 0], [1, 0, 1, 0], [1, 1, 1, 1]]; // edges along x, top to bottom
  const vCols = [[1, 1, 1], [1, 0, 0], [0, 0, 0], [1, 0, 1], [1, 0, 1]]; // edges along z, west to east (per row)
  const hedge = (cx, cz, q) => edgePiece('fantasy-town-kit', 'hedge-large', cx, cz, q, H, 1.6, cell, 2.4, 1.2);
  hRows.forEach((row, r) => row.forEach((on, c) => on && PROPS.push(hedge(mx + cell * (c + 0.5), mz + cell * r, 1))));
  vCols.forEach((col, c) => col.forEach((on, r) => on && PROPS.push(hedge(mx + cell * c, mz + cell * (r + 0.5), 0))));
  PROPS.push({ pack: 'holiday-kit', name: 'tree-decorated-snow', x: mx + cell * 1.5, z: mz + cell * 1.5, s: 1.6, box: [0.8, 0.8, 3] }); // the hub
}

// SE: toy-train station: a giant Holiday Kit train on rails along the south edge, a flat wagon loaded with presents
export const TRAIN = { z: 45 };
{
  const z = TRAIN.z, T = 6;
  for (let x = 15; x <= 45; x += 3) PROPS.push({ pack: 'holiday-kit', name: 'trainset-rail-straight', x, z, s: T });
  PROPS.push(
    { pack: 'holiday-kit', name: 'train-locomotive', x: 41, z, s: T, box: [3.96, 1.56, 2.58] },
    { pack: 'holiday-kit', name: 'train-tender', x: 36.8, z, s: T, box: [2.04, 1.2, 1.08] },
    { pack: 'holiday-kit', name: 'train-wagon', x: 32, z, s: T, box: [4.32, 1.2, 1.86] },
    { pack: 'holiday-kit', name: 'train-wagon-flat', x: 25.8, z, s: T, box: [4.2, 1.2, 0.9] },
    { pack: 'holiday-kit', name: 'train-wagon-logs', x: 19.6, z, s: T, box: [4.2, 1.2, 1.32] },
    ...pile(25.2, z, 3, 5).map((p) => ({ ...p, y: 0.9 })),
    { pack: 'holiday-kit', name: 'bench', x: 30, z: z - 3, rot: 2, s: 2.2 },
    { pack: 'fantasy-town-kit', name: 'lantern', x: 34, z: z - 3, s: 2.2, box: [0.4, 0.4, 3] },
  );
}

// by the plaza: Santa's sleigh stop: the big sleigh, two reindeer, a ring of fence
PROPS.push(
  { pack: 'holiday-kit', name: 'sled-long', x: 15, z: 17.5, rot: 1, s: 3.2, box: [2, 3.2, 1.2] },
  { pack: 'holiday-kit', name: 'reindeer', x: 18.8, z: 16.6, rot: 1, s: 1.8, box: [1.2, 1.9, 2] },
  { pack: 'holiday-kit', name: 'reindeer', x: 18.8, z: 18.6, rot: 1, s: 1.8, box: [1.2, 1.9, 2] },
  ...pile(14.4, 17.2, 3, 6).map((p) => ({ ...p, y: 1.2 })),
  ...[[13, 15], [17, 15], [13, 20], [17, 20]].map(([x, z]) => ({ pack: 'fantasy-town-kit', name: 'fence-curved', x, z, s: 2, rot: x < 15 ? (z < 17 ? 2 : 1) : z < 17 ? 3 : 0 })),
);

// landmarks seen from afar: a stone windmill (west edge) and a watermill wheel on the house by the east road
PROPS.push(
  ...[0, 1, 2].map((i) => ({ pack: 'fantasy-town-kit', name: 'wall-block', x: -46, z: -30, y: i * S, s: S, box: [S, S, S] })),
  { pack: 'fantasy-town-kit', name: 'roof-high-point', x: -46, z: -30, y: 3 * S, s: S },
);
// spinning wheels: drawn on their own (not merged) and turned by the client; axis = the local x axis after rot
export const SPINNERS = [
  { pack: 'fantasy-town-kit', name: 'windmill', x: -44.4, z: -30, y: 6.2, rot: 0, s: 3, speed: 0.35 },
  { pack: 'fantasy-town-kit', name: 'watermill', x: 43, z: 9, y: 2.1, rot: 0, s: 2.4, speed: -0.6 },
];

// Furniture (Kenney Furniture Kit at scale 2.2). lx/lz are house-local; box as for PROPS.
const F = 2.2;
export const ROOMS = {
  bedroom: [
    { name: 'bedDouble', lx: -1.05, lz: -1.1, rot: 0, box: [2.1, 2.5, 0.85] },
    { name: 'bookcaseOpen', lx: 1.75, lz: -1.6, rot: 3, box: [0.6, 0.9, 1.95] },
    { name: 'rugRound', lx: 0.2, lz: 1, rot: 0 },
    { name: 'cardboardBoxOpen', lx: 1.5, lz: 0.6, rot: 1, box: [0.5, 0.85, 0.65] },
    { name: 'lampRoundFloor', lx: -1.8, lz: 1.6, rot: 0 },
  ],
  kitchen: [
    { name: 'kitchenCabinet', lx: -1.2, lz: -2.4, rot: 0, box: [1, 1, 1] },
    { name: 'kitchenCabinet', lx: -0.2, lz: -2.4, rot: 0, box: [1, 1, 1] },
    { name: 'table', lx: -0.6, lz: 0.2, rot: 1, box: [1, 1.85, 0.75] },
    { name: 'chair', lx: -1.6, lz: 0.2, rot: 1, box: [0.45, 0.45, 1] },
    { name: 'chair', lx: 0.4, lz: 0.2, rot: 3, box: [0.45, 0.45, 1] },
    { name: 'pottedPlant', lx: 1.8, lz: -2.6, rot: 0, box: [0.5, 0.5, 1.4] },
  ],
  storage: [
    { name: 'cardboardBoxClosed', lx: -1.6, lz: -1.6, rot: 0, box: [0.5, 0.5, 0.62] },
    { name: 'cardboardBoxOpen', lx: -0.9, lz: -1.7, rot: 0, box: [0.85, 0.5, 0.62] },
    { name: 'cardboardBoxClosed', lx: -1.6, lz: -0.9, rot: 1, box: [0.5, 0.5, 0.62] },
    { name: 'bookcaseOpen', lx: 1.75, lz: -1.2, rot: 3, box: [0.6, 0.9, 1.95] },
    { name: 'coatRack', lx: -1.85, lz: 1.2, rot: 1 },
  ],
};
// Two-floor houses with stairs inside (c: model centred on lx/lz; pack/s override the furniture kit and scale).
// The stairs run up the left wall (local x -2.2..-1.0), so the ground floor keeps its furniture to the right.
ROOMS.living = [
  { name: 'loungeSofa', lx: 0.9, lz: -2.95, rot: 0, c: true, box: [2.16, 0.9, 1.0] },
  { name: 'tableCoffee', lx: 0.9, lz: -1.6, rot: 0, c: true, box: [1.45, 0.88, 0.5] },
  { name: 'bookcaseOpen', lx: 1.9, lz: 0.2, rot: 3, c: true, box: [0.88, 0.55, 1.94] },
  { name: 'lampRoundFloor', lx: -0.5, lz: -3.1, rot: 0, c: true },
  { pack: 'holiday-kit', name: 'present-b-round', s: 0.9, lx: 0.2, lz: 0.9, rot: 0, c: true },
  { pack: 'holiday-kit', name: 'tree-decorated', s: 1.2, lx: 1.8, lz: 1.9, rot: 0, c: true, box: [0.8, 0.8, 2.6] },
  { pack: 'holiday-kit', name: 'present-a-cube', s: 0.9, lx: 1.2, lz: 2.5, rot: 1, c: true },
  { pack: 'holiday-kit', name: 'present-b-rectangle', s: 0.9, lx: 2.0, lz: 2.7, rot: 0, c: true },
];
ROOMS.loft = [
  { name: 'bedSingle', s: 1.2, lx: 1.4, lz: -2.2, rot: 0, c: true, box: [1.16, 2.09, 0.45] },
  { name: 'bookcaseOpen', lx: 1.9, lz: 0.0, rot: 3, c: true, box: [0.88, 0.55, 1.94] },
  { name: 'cardboardBoxClosed', lx: 1.8, lz: 1.6, rot: 0, c: true, box: [0.46, 0.46, 0.62] },
  { name: 'cardboardBoxClosed', lx: 1.75, lz: 2.2, rot: 1, c: true, box: [0.46, 0.46, 0.62] },
  { name: 'rugRound', lx: 0.6, lz: 0.6, rot: 0, c: true },
  { pack: 'holiday-kit', name: 'present-a-cube', s: 0.9, lx: 0.1, lz: -3.0, rot: 0, c: true },
];
export const FURNITURE_SCALE = F;

// --- geometry helpers --------------------------------------------------------
// Rotate a local point by q quarter turns (same sense as three.js rotation.y = q * PI / 2).
export function rot(q, lx, lz) {
  switch (((q % 4) + 4) % 4) {
    case 0: return [lx, lz];
    case 1: return [lz, -lx];
    case 2: return [-lx, -lz];
    default: return [-lz, lx];
  }
}
const box = (o, q, lx, lz, w, d, h, y = 0) => {
  const [dx, dz] = rot(q, lx, lz);
  const odd = q % 2 === 1;
  return { x: o.x + dx, z: o.z + dz, w: odd ? d : w, d: odd ? w : d, h, y };
};

export const houseSize = (h) => ({ w: 2 * S, d: h.d * S, H: h.floors * S });

// --- derived: colliders, walkable surfaces ------------------------------------
export const COLLIDERS = []; // { x, z, w, d, h, y } axis-aligned, y = base height
export const PLATFORMS = []; // { x, z, w, d, y } flat walkable tops
export const RAMPS = []; // { x, z, w, d, axis: 'x' | 'z', y0, y1 } height goes y0 → y1 from min to max edge

export const INTERIORS = []; // { x, z, w, d } inside of each open house, for the first-person camera
export const LOFT_FLOORS = []; // { x, z, w, d, y } upstairs floor pieces, to draw
export const HOUSE_STAIRS = []; // same shape as RAMPS, to draw
for (const h of HOUSES) {
  const { w, d, H } = houseSize(h);
  if (h.open) INTERIORS.push(box(h, h.rot, 0, 0, w - 2 * T, d - 2 * T, H));
  const q = h.rot;
  if (h.open) {
    const seg = (a, b) => box(h, q, (a + b) / 2, d / 2 - T / 2, b - a, T, H);
    COLLIDERS.push(
      box(h, q, 0, -d / 2 + T / 2, w, T, H), // back
      box(h, q, -w / 2 + T / 2, 0, T, d, H), // left
      box(h, q, w / 2 - T / 2, 0, T, d, H), // right
      seg(-w / 2, S / 2 - DOOR / 2), seg(S / 2 + DOOR / 2, w / 2), // front, door gap on the right tile
    );
    for (const [list, y] of [[ROOMS[h.room], 0], [ROOMS[h.loft] ?? [], S]]) for (const f of list) {
      if (!f.box) continue;
      const b = box(h, q, f.lx, f.lz, ...rotSize(f.rot, f.box), y);
      COLLIDERS.push(b);
      PLATFORMS.push({ x: b.x, z: b.z, w: b.w, d: b.d, y: y + b.h }); // hop onto the bed or a box
    }
    if (h.loft) {
      // stairs up the left wall, climbing toward the back (local -z); the hole they leave in the upper floor
      const SX0 = -w / 2 + T, SX1 = -1.0, SZ0 = -1.6, SZ1 = 2.4, IZ = d / 2 - T, IX = w / 2 - T;
      const r = box(h, q, (SX0 + SX1) / 2, (SZ0 + SZ1) / 2, SX1 - SX0, SZ1 - SZ0, 0);
      const highAtMin = q === 0 || q === 1; // after rotation, is the top on the ramp's min-coordinate side?
      const ramp = { x: r.x, z: r.z, w: r.w, d: r.d, axis: q % 2 ? 'x' : 'z', y0: highAtMin ? S : 0, y1: highAtMin ? 0 : S };
      RAMPS.push(ramp); HOUSE_STAIRS.push(ramp);
      for (const [x0, x1, z0, z1] of [[SX1, IX, -IZ, IZ], [SX0, SX1 + 0.05, -IZ, SZ0], [SX0, SX1 + 0.05, SZ1, IZ]]) { // pieces overlap: no seam
        const p = box(h, q, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 0.15, S - 0.15);
        COLLIDERS.push(p); // the upstairs floor, seen from below: stops the camera and jumps
        PLATFORMS.push({ x: p.x, z: p.z, w: p.w, d: p.d, y: S });
        LOFT_FLOORS.push({ x: p.x, z: p.z, w: p.w, d: p.d, y: S });
      }
      COLLIDERS.push(
        box(h, q, SX1, (SZ0 + SZ1) / 2, 0.15, SZ1 - SZ0, S + 1, 0), // wall along the stairs, a rail upstairs
        box(h, q, (SX0 + SX1) / 2, SZ0 - 0.1, SX1 - SX0, 0.2, S - 0.7, 0), // under the top step: no walking beneath
        box(h, q, (SX0 + SX1) / 2, SZ1 + 0.05, SX1 - SX0, 0.1, 1, S), // rail at the foot of the hole, upstairs
      );
    }
  } else {
    COLLIDERS.push(box(h, q, 0, 0, w, d, H));
  }
  COLLIDERS.push(box(h, q, 0, 0, w + 0.6, d + 0.6, S * 1.1, H)); // roof: stops the camera, never the walker
}
function rotSize(q, [w, d, h]) { return q % 2 ? [d, w, h] : [w, d, h]; }

for (const t of TOWERS) {
  const q = t.rot, P = S;
  const stairs = box(t, q, -S / 2, 1.5 * S, S, S, 0);
  // stairs climb toward the deck (local -z)
  const along = q % 2 ? 'x' : 'z';
  const highAtMin = q === 0 || q === 1; // after rotation, is the deck on the ramp's min-coordinate side?
  RAMPS.push({ x: stairs.x, z: stairs.z, w: stairs.w, d: stairs.d, axis: along, y0: highAtMin ? P : 0, y1: highAtMin ? 0 : P });
  PLATFORMS.push({ ...box(t, q, 0, 0, 2 * S, 2 * S, 0), y: P });
  COLLIDERS.push(box(t, q, 0, 0, 2 * S, 2 * S, 0.15, P - 0.15)); // deck slab (camera)
  for (const [px, pz] of [[-S + 0.15, -S + 0.15], [S - 0.15, -S + 0.15], [-S + 0.15, S - 0.15], [S - 0.15, S - 0.15]]) {
    COLLIDERS.push(box(t, q, px, pz, 0.3, 0.3, P)); // posts
  }
  const rail = (lx, lz, w, d) => COLLIDERS.push(box(t, q, lx, lz, w, d, 1.1, P));
  rail(0, -S + 0.1, 2 * S, 0.2); rail(-S + 0.1, 0, 0.2, 2 * S); rail(S - 0.1, 0, 0.2, 2 * S); rail(S / 2, S - 0.1, S, 0.2);
  COLLIDERS.push(box(t, q, -S + 0.1, 1.5 * S, 0.2, S, P), box(t, q, -0.1, 1.5 * S, 0.2, S, P)); // stair side rails
}

const STAND_MAX = 2.5; // taller boxes (tree trunks, the plaza tree) are never landing spots
for (const p of PROPS) {
  if (!p.box) continue;
  const b = box(p, p.rot ?? 0, ...(p.bo ?? [0, 0]), ...p.box, p.y ?? 0);
  COLLIDERS.push(b);
  if (p.stand !== false && p.box[2] <= STAND_MAX) PLATFORMS.push({ x: b.x, z: b.z, w: b.w, d: b.d, y: b.y + b.h });
}
{ // the workshop's plank roof stops the camera (nobody can land up there: 2.5 m)
  const { x, z, w, d } = WORKSHOP;
  COLLIDERS.push({ x, z, w, d, h: 0.15, y: S - 0.15 });
}
for (const s of SCAFFOLDS) {
  const L = 1.1; // legs sit just inside the 2.5 m deck
  PLATFORMS.push({ x: s.x, z: s.z, w: 2.5, d: 2.5, y: SCAFFOLD_TOP });
  COLLIDERS.push({ x: s.x, z: s.z, w: 2.5, d: 2.5, h: 0.15, y: SCAFFOLD_TOP - 0.15 }); // deck (camera + head bumps)
  for (const [dx, dz] of [[-L, -L], [L, -L], [-L, L], [L, L]]) COLLIDERS.push({ x: s.x + dx, z: s.z + dz, w: 0.25, d: 0.25, h: SCAFFOLD_TOP - 0.15 });
}
for (const l of LAMPS) COLLIDERS.push(box(l, 0, 0, 0, 0.35, 0.35, 3));

// --- treasure spots ----------------------------------------------------------------
// Hiding spots, written relative to the structures so they follow if a house moves. Each one is hidden a way:
// behind, between, beside or among (decoy presents), and its difficulty is set by hand: ★ near the streets,
// ★★ out of sight of the streets, ★★★ up high, in the far dead ends or camouflaged among decoys.
// The map test checks that ★★ and ★★★ cannot be seen from the streets.
const inHouse = (i, lx, lz, y = 0) => { const h = HOUSES[i]; const [dx, dz] = rot(h.rot, lx, lz); return { x: h.x + dx, z: h.z + dz, y }; };
const behindHouse = (i, lx = 0) => { const h = HOUSES[i]; return inHouse(i, lx, -houseSize(h).d / 2 - 1.2); };
const onTower = (i, lx = 1, lz = -1) => { const t = TOWERS[i]; const [dx, dz] = rot(t.rot, lx, lz); return { x: t.x + dx, z: t.z + dz, y: S }; };
const underTower = (i) => { const t = TOWERS[i]; const [dx, dz] = rot(t.rot, 0.8, -0.8); return { x: t.x + dx, z: t.z + dz, y: 0 }; };
const at = (x, z, y = 0) => ({ x, z, y });
const byDoor = (i) => inHouse(i, S / 2 + 1.6, houseSize(HOUSES[i]).d / 2 + 0.5); // beside the candy canes at the front door
const stars = (n, ...ps) => ps.map((p) => ({ ...p, stars: n }));
const mazeCell = (c, r) => at(MAZE.x + MAZE.cell * (c + 0.5), MAZE.z + MAZE.cell * (r + 0.5));
const { x: WX, z: WZ, w: WW, d: WD } = WORKSHOP;

const SPOTS = [
  // ★: by the streets and the plaza, for everyone's first find
  ...stars(1,
    at(-9, -35), at(9, 26.5), at(-26, -9), at(35.5, 9), at(-9, 35), // alleys between neighbouring houses
    at(28, -24.6), at(31, -28), at(-24, 22.4), at(0, -16.6), at(20, 37.8), at(-4, -22.2), at(32, 42),
    at(20.4, 17.6), at(12.6, 20.6), // sleigh stop: behind the reindeer, by the fence
    ...[0, 4, 6, 7, 8, 11, 13, 15].map(byDoor),
    // easy indoor ones: you can see them through the front door
    inHouse(5, 1.8, 1.6), inHouse(10, 1.75, 0.2), inHouse(18, 1.8, 1.5), inHouse(21, 1.75, 0.3), inHouse(3, 1.75, 0.2), inHouse(14, 1.8, 1.6),
    behindHouse(3, 1.5), behindHouse(11), at(-48.2, -7.2), at(-46.5, -14.5), at(44.6, 12), // open lanes, seen from the street
  ),
  // ★★ indoors: tucked beside the furniture
  ...stars(2,
    inHouse(1, -1.9, 1.6), inHouse(1, 1.75, -0.4), inHouse(1, 1.43, -0.77),
    inHouse(5, -0.09, -1.61), inHouse(5, -1.9, 2.8),
    inHouse(10, -1.9, 0.8), inHouse(10, 1.75, -1.9),
    inHouse(12, -1.9, 2.6), inHouse(12, 1.75, -2.6), inHouse(12, -0.69, 3.09),
    inHouse(18, -1.9, -1.5), inHouse(18, -1.9, 1.5),
    inHouse(21, -1.8, 1.2), inHouse(21, -0.35, 1.83),
    inHouse(3, -1.9, 1.6), // opened 2026-11-30: storage, kitchen, bedroom
    inHouse(14, -0.02, -1.52),
    inHouse(23, -1.9, 0.8), inHouse(23, 1.43, -0.77),
    ...[2, 9, 17, 24].map((i) => inHouse(i, 1.8, -0.7)), // two-floor houses, downstairs: beside the bookcase, out of the door's line
  ),
  // ★★ outdoors: behind houses, props and stalls, out of sight of the streets
  ...stars(2,
    behindHouse(0), behindHouse(7, -1.5), behindHouse(9), behindHouse(14), behindHouse(17), behindHouse(22), behindHouse(24, 1), behindHouse(27),
    behindHouse(2, 1.2), behindHouse(5, -1.2), behindHouse(15, -1.2), behindHouse(19), behindHouse(26, 1.2),
    ...[0, 1, 2].map(underTower),
    at(22, -38.4), at(41.6, -24.5), at(-24, 26.8), at(26, 22), at(-39.5, -26), at(-44.5, 44.5), at(22, 42.2),
    at(18.43, -22.87), at(-36, -44.4), at(46, -44), at(-40.6, 29.4),
    at(-26, -47.6), at(32, -47.6), at(34, -38.4), at(-28, 47.6), at(36, 47.6),
    // market: behind the stalls, between the barrels
    at(18.36, -29.11), at(38.1, -28.8), at(27.8, -37.5), at(23.69, -18.54), at(31.5, -17.8),
    // maze: the dead ends near the entrances, and under the hub tree
    mazeCell(0, 0), mazeCell(2, 0), mazeCell(3, 2), at(MAZE.x + MAZE.cell * 1.5 + 0.9, MAZE.z + MAZE.cell * 1.5 + 0.9),
    // train: the gaps between the cars, the far end of the engine
    at(35, TRAIN.z), at(28.9, TRAIN.z), at(22.7, TRAIN.z), at(43.8, TRAIN.z),
    at(WX, WZ - WD / 2 - 1.1), // behind the workshop
    at(-48.3, -30), // behind the windmill
  ),
  // ★★★: up high (stairs or a jump), the far dead ends, and camouflaged among decoy presents
  ...stars(3,
    ...[2, 9, 17, 24].flatMap((i) => [inHouse(i, 1.4, -0.7, S), inHouse(i, -1.7, -3.0, S)]), // lofts
    onTower(0), onTower(1), onTower(2),
    at(42.5, -32, 3.75), at(-41.7, -40, 2.5), at(43.75, 34, 3.75), at(-39.4, 30.6, 2.6 + 1.25), at(44, 22, 1.6), at(6.8, -47.5, 2.5), at(6.5, 47.5, 2.5),
    mazeCell(0, 2), mazeCell(2, 2), mazeCell(3, 0),
    at(WX - 0.3, WZ - 0.3), at(WX - WW / 2 + 1.5, WZ + 2.1), at(WX + WW / 2 - 0.6, WZ - WD / 2 + 2.6), at(WX - 0.1, WZ - WD / 2 + 0.55), // workshop heaps
    at(26.3, TRAIN.z + 0.25, 0.9), // on the flat wagon with its load of presents
    at(15.4, 18.2, 1.2), // in Santa's sleigh
    at(20.6, -25.8), // in the heap by the market stall
  ),
];
export const TREASURE_SPOTS = SPOTS.map((p) => ({ x: +p.x.toFixed(2), z: +p.z.toFixed(2), y: p.y, stars: p.stars }));

// Santa's post office: a stall just south of the plaza; its quiz improves a postcard. This is where you stand to use it.
export const POST_OFFICE = { x: 0, z: 8 };
