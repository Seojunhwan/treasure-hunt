import { test, expect } from 'vitest';
import { createGame as create, join, move, snapshot, start, reset, tick, remainingMs, isAdminToken, openTreasure, answerTreasure, ranking, treasureLayout, inspectOffice, ticketTotals, leaderCards, LEADER_MISSION, personalMissions, DAISY_DESKS } from '../server/game.js';
import * as map from '../shared/map.js';
import { interactionInReach, targetName, INTERACT_REACH } from '../shared/office-interactions.js';
import { resolveCollision } from '../shared/collision.js';
import { PLAYER_RADIUS } from '../shared/constants.js';
import { MIN_QUESTIONS } from '../shared/constants.js';
import { validateQuestions } from '../server/questions.js';

const T0 = 1_000_000;
const MIN15 = 15 * 60 * 1000;
const { SPAWN, TREASURE_SPOTS, PICKUP_TREASURE_SPOTS, NOTE_TREASURE_SPOTS, DESK_INTERACTIONS, ZINGA, OFFICE_OBJECTS } = map;
const QS = (n = MIN_QUESTIONS) => Array.from({ length: n }, (_, i) => ({ id: 'q' + i, q: '문제 ' + i, choices: ['가', '나', '다'], answer: i % 3, explain: '설명 ' + i }));
const createGame = (n) => create(MIN15, QS(n));

test('join validates nickname length', () => {
  const g = createGame();
  expect(join(g, { name: '   ' }, T0).error).toBeTruthy();
  expect(join(g, { name: 'a'.repeat(13) }, T0).error).toBeTruthy();
  expect(join(g, { name: '가나다라마바사아자차카타' }, T0).player.name).toBe('가나다라마바사아자차카타'); // 12 chars
});

test('duplicate names get a number', () => {
  const g = createGame();
  join(g, { name: '산타' }, T0);
  expect(join(g, { name: '산타' }, T0).player.name).toBe('산타2');
  expect(join(g, { name: '산타' }, T0).player.name).toBe('산타3');
});

test('rejoin with token returns the same player with score and position', () => {
  const g = createGame();
  const { player } = join(g, { name: '루돌프' }, T0);
  player.score = 3; player.online = false;
  const again = join(g, { token: player.token, name: '딴이름' }, T0 + 5000).player;
  expect(again).toBe(player);
  expect(again.name).toBe('루돌프');
  expect(again.score).toBe(3);
});

test('same name without token reclaims an offline scoreless player, but not one with points', () => {
  const g = createGame();
  const a = join(g, { name: '눈송이' }, T0).player;
  a.online = false;
  expect(join(g, { name: '눈송이' }, T0).player).toBe(a);
  const b = join(g, { name: '별' }, T0).player;
  b.online = false; b.score = 2;
  expect(join(g, { name: '별' }, T0).player.name).toBe('별2');
});

test('new players spawn inside the plaza', () => {
  const g = createGame();
  for (let i = 0; i < 50; i++) {
    const p = join(g, { name: 'p' + i }, T0).player;
    expect(Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z)).toBeLessThanOrEqual(SPAWN.r);
  }
});

test('30 players start on open floor, never closer than two bodies, and clear of zinga.k', () => {
  const g = createGame();
  const players = Array.from({ length: 30 }, (_, i) => join(g, { name: 'p' + i }, T0).player);
  const check = () => players.forEach((p, i) => {
    expect(resolveCollision(p.x, p.z, PLAYER_RADIUS)).toEqual({ x: p.x, z: p.z });
    if (ZINGA) expect(Math.hypot(p.x - ZINGA.x, p.z - ZINGA.z)).toBeGreaterThanOrEqual(2 * PLAYER_RADIUS);
    for (const q of players.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(2 * PLAYER_RADIUS);
  });
  check();
  start(g, T0);
  reset(g);
  check();
});

test('the F button names objects, titled seats, owned seats, then plain workstations', () => {
  const desk = (id) => DESK_INTERACTIONS.find((d) => d.id === id);
  expect(targetName(OFFICE_OBJECTS.find(({ id }) => id === 'water-dispenser'))).toBe('정수기');
  expect(targetName(desk('wangmin.j'))).toBe('온기가 있던 자리');
  expect(targetName(desk('nina.ahn'))).toBe('nina.ahn 자리');
  expect(targetName(DESK_INTERACTIONS.find(({ name }) => !name))).toBe('업무석');
});

test('move: normal speed accepted, teleport rejected, garbage rejected', () => {
  const g = createGame();
  g.phase = 'playing';
  const p = join(g, { name: 'a' }, T0).player;
  expect(move(g, p, { x: p.x + 0.5, z: p.z, ry: 0 }, T0 + 100)).toBe(true);
  expect(move(g, p, { x: p.x + 30, z: p.z, ry: 0 }, T0 + 200)).toBe(false);
  expect(move(g, p, { x: NaN, z: 0, ry: 0 }, T0 + 300)).toBe(false);
  expect(move(g, p, null, T0 + 300)).toBe(false);
});

test('move: the office waiting room can be explored beyond spawn', () => {
  const g = createGame();
  const p = join(g, { name: 'a' }, T0).player;
  const z = SPAWN.z - SPAWN.r - 0.3;
  Object.assign(p, { x: SPAWN.x, z: SPAWN.z - SPAWN.r + 0.5 });
  expect(move(g, p, { x: SPAWN.x, z, ry: 0 }, T0 + 1000)).toBe(true);
  expect(p.z).toBeCloseTo(map.MAP_THEME === 'office' ? z : SPAWN.z - SPAWN.r);
  expect(treasureLayout(g)).toEqual([]);
});

test('move: two players moving toward one another cannot cross on the server', () => {
  const g = createGame();
  g.phase = 'playing';
  const a = join(g, { name: 'a' }, T0).player;
  const b = join(g, { name: 'b' }, T0).player;
  Object.assign(a, { x: 0, y: 0, z: 0 });
  Object.assign(b, { x: 1, y: 0, z: 0 });
  expect(move(g, a, { x: 0.5, z: 0, ry: 0 }, T0 + 100)).toBe(true);
  expect(move(g, b, { x: 0.5, z: 0, ry: 0 }, T0 + 100)).toBe(true);
  expect(a.x).toBeCloseTo(0.2);
  expect(b.x).toBeCloseTo(1);
  b.online = false;
  expect(move(g, a, { x: 0.7, z: 0, ry: 0 }, T0 + 200)).toBe(true);
  expect(a.x).toBeCloseTo(0.7);
});

test('snapshot lists online players only and never leaks tokens', () => {
  const g = createGame();
  join(g, { name: 'a' }, T0);
  join(g, { name: 'b' }, T0).player.online = false;
  const s = snapshot(g, T0);
  expect(s.players.map((p) => p.name)).toEqual(['a']);
  expect(JSON.stringify(s)).not.toContain(g.players.keys().next().value);
});

test('start → 15 min countdown → ended, and only from waiting', () => {
  const g = createGame();
  expect(remainingMs(g, T0)).toBe(MIN15);
  expect(start(g, T0).ok).toBe(true);
  expect(start(g, T0 + 10).error).toBeTruthy();
  expect(remainingMs(g, T0 + 60_000)).toBe(MIN15 - 60_000);
  expect(tick(g, T0 + MIN15 - 1)).toBe(false);
  expect(tick(g, T0 + MIN15)).toBe(true);
  expect(g.phase).toBe('ended');
  expect(remainingMs(g, T0 + MIN15 + 5000)).toBe(0);
});

test('ended: movement frozen', () => {
  const g = createGame();
  const p = join(g, { name: 'a' }, T0).player;
  start(g, T0); tick(g, T0 + MIN15);
  expect(move(g, p, { x: p.x + 0.1, z: p.z, ry: 0 }, T0 + MIN15 + 100)).toBe(false);
});

test('opening holds players and treasures until the full round starts', () => {
  const g = create(MIN15, QS(), 6500);
  const p = join(g, { name: 'a' }, T0).player;
  const openingX = map.MAP_THEME === 'office' ? SPAWN.x : SPAWN.x + SPAWN.r;
  const openingZ = map.MAP_THEME === 'office' ? SPAWN.z - SPAWN.r - 3 : SPAWN.z;
  Object.assign(p, { x: openingX, z: openingZ });
  expect(start(g, T0).ok).toBe(true);
  expect(start(g, T0 + 100).error).toBeTruthy();
  expect(snapshot(g, T0 + 1500)).toMatchObject({ phase: 'opening', openingRemainingMs: 5000, remainingMs: MIN15, treasureCount: 0 });
  expect(treasureLayout(g)).toEqual([]);
  expect(move(g, p, { x: p.x + 0.4, z: p.z, ry: 0 }, T0 + 100)).toBe(true);
  expect(p.x).toBeCloseTo(openingX);
  expect(p.z).toBeCloseTo(openingZ);
  expect(openTreasure(g, p, 0, T0 + 100).result).toBe('invalid');
  expect(tick(g, T0 + 6499)).toBe(false);
  expect(tick(g, T0 + 6540)).toBe(true);
  expect(snapshot(g, T0 + 6540)).toMatchObject({ phase: 'playing', openingRemainingMs: 0, remainingMs: MIN15, treasureCount: MIN_QUESTIONS });
  expect(move(g, p, { x: p.x + 0.4, z: p.z, ry: 0 }, T0 + 6550)).toBe(true);
  expect(p.x).toBeCloseTo(openingX + 0.4);
  expect(tick(g, T0 + 6640)).toBe(false);
});

test('reset cancels a pending opening and a new round uses its own deadline', () => {
  const g = create(MIN15, QS(), 6500);
  start(g, T0);
  reset(g);
  expect(tick(g, T0 + 6500)).toBe(false);
  expect(snapshot(g, T0 + 6500)).toMatchObject({ phase: 'waiting', openingRemainingMs: 0, treasureCount: 0 });
  expect(start(g, T0 + 7000).ok).toBe(true);
  expect(tick(g, T0 + 13499)).toBe(false);
  expect(tick(g, T0 + 13500)).toBe(true);
});

test('start: players can leave the plaza right away (no teleport rejection after a long wait)', () => {
  const g = createGame();
  const p = join(g, { name: 'a' }, T0).player;
  start(g, T0 + 600_000);
  expect(move(g, p, { x: p.x + 0.5, z: p.z, ry: 0 }, T0 + 600_100)).toBe(true);
});

test('reset: back to waiting, scores zero, everyone inside the plaza', () => {
  const g = createGame();
  const p = join(g, { name: 'a' }, T0).player;
  start(g, T0);
  Object.assign(p, { x: 40, z: 40, score: 5, scoredAt: T0 + 1 });
  reset(g);
  expect(g.phase).toBe('waiting');
  expect(p.score).toBe(0);
  expect(Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z)).toBeLessThanOrEqual(SPAWN.r);
});

test('admin token check', () => {
  expect(isAdminToken('secret', 'secret')).toBe(true);
  expect(isAdminToken('secreT', 'secret')).toBe(false);
  expect(isAdminToken('', 'secret')).toBe(false);
  expect(isAdminToken(undefined, 'secret')).toBe(false);
});

const playing = (n) => { const g = createGame(n); start(g, T0); return g; };
const standOn = (p, t) => Object.assign(p, { x: t.x, z: t.z, y: t.y });
const right = (g, id) => g.questions.find((q) => q.id === g.treasures[id].qid).answer;
const wrong = (g, id) => (right(g, id) + 1) % 3;

test('start needs at least 25 questions and lays out one gift per question', () => {
  const few = createGame(MIN_QUESTIONS - 1);
  expect(start(few, T0).error).toMatch(/25/);
  expect(few.phase).toBe('waiting');
  const g = createGame(30);
  expect(start(g, T0).ok).toBe(true);
  expect(g.treasures).toHaveLength(30);
  const keys = new Set(g.treasures.map((t) => t.x + ',' + t.z + ',' + t.y));
  expect(keys.size).toBe(30); // all on different spots
  expect(start(createGame(TREASURE_SPOTS.length + 1), T0).error).toBeTruthy();
});

test('quiz: opening shows the question but never the answer', () => {
  const g = playing();
  const p = join(g, { name: 'a' }, T0).player;
  standOn(p, g.treasures[0]);
  const r = openTreasure(g, p, 0, T0);
  expect(r.result).toBe('quiz');
  expect(r.choices).toEqual(['가', '나', '다']);
  expect(JSON.stringify(r)).not.toMatch(/answer|설명/);
});

test('quiz: must be near, on the same floor, and not before the start', () => {
  const g = createGame();
  const p = join(g, { name: 'a' }, T0).player;
  expect(openTreasure(g, p, 0, T0).result).toBe('invalid'); // waiting: no gifts yet
  start(g, T0);
  const t = g.treasures[0];
  Object.assign(p, { x: t.x + 5, z: t.z, y: t.y });
  expect(openTreasure(g, p, 0, T0).result).toBe('far');
  Object.assign(p, { x: t.x, z: t.z, y: t.y + 3 });
  expect(openTreasure(g, p, 0, T0).result).toBe('far');
  expect(openTreasure(g, p, 999, T0).result).toBe('invalid');
  expect(openTreasure(g, p, '1', T0).result).toBe('invalid');
});

test('quiz: right answer takes the gift', () => {
  const g = playing();
  const p = join(g, { name: 'a' }, T0).player;
  standOn(p, g.treasures[2]);
  openTreasure(g, p, 2, T0);
  expect(answerTreasure(g, p, 2, right(g, 2), T0 + 3000).result).toBe('ok');
  expect(p.score).toBe(1);
  expect(snapshot(g, T0).found).toEqual([2]);
});

test('quiz: wrong answer = no second chance for that player, but others can still take it', () => {
  const g = playing();
  const a = join(g, { name: 'a' }, T0).player, b = join(g, { name: 'b' }, T0).player;
  standOn(a, g.treasures[1]); standOn(b, g.treasures[1]);
  openTreasure(g, a, 1, T0);
  const r = answerTreasure(g, a, 1, wrong(g, 1), T0 + 1000);
  expect(r).toMatchObject({ result: 'wrong', answer: ['가', '나', '다'][right(g, 1)], explain: '설명 1' });
  expect(openTreasure(g, a, 1, T0 + 2000).result).toBe('tried');
  expect(answerTreasure(g, a, 1, right(g, 1), T0 + 2000).result).toBe('tried');
  openTreasure(g, b, 1, T0 + 2000);
  expect(answerTreasure(g, b, 1, right(g, 1), T0 + 3000).result).toBe('ok');
});

test('quiz: no lock, first correct answer wins, the slower one hears "taken"', () => {
  const g = playing();
  const a = join(g, { name: 'a' }, T0).player, b = join(g, { name: 'b' }, T0).player;
  standOn(a, g.treasures[3]); standOn(b, g.treasures[3]);
  expect(openTreasure(g, a, 3, T0).result).toBe('quiz');
  expect(openTreasure(g, b, 3, T0 + 10).result).toBe('quiz');
  expect(answerTreasure(g, b, 3, right(g, 3), T0 + 2000).result).toBe('ok');
  expect(answerTreasure(g, a, 3, right(g, 3), T0 + 2100).result).toBe('taken');
  expect(a.score + b.score).toBe(1);
});

test('quiz: 20 s limit — late or timed-out answers count as wrong, reopening keeps the clock', () => {
  const g = playing();
  const p = join(g, { name: 'a' }, T0).player;
  standOn(p, g.treasures[4]);
  openTreasure(g, p, 4, T0);
  expect(openTreasure(g, p, 4, T0 + 15000).remainingMs).toBe(5000);
  expect(answerTreasure(g, p, 4, right(g, 4), T0 + 22000)).toMatchObject({ result: 'wrong', timeout: true });
  standOn(p, g.treasures[5]);
  openTreasure(g, p, 5, T0);
  expect(answerTreasure(g, p, 5, null, T0 + 20000)).toMatchObject({ result: 'wrong', timeout: true });
  standOn(p, g.treasures[6]);
  openTreasure(g, p, 6, T0);
  expect(openTreasure(g, p, 6, T0 + 21000).result).toBe('tried'); // closed the app and came back
});

test('quiz: answering without opening is refused', () => {
  const g = playing();
  const p = join(g, { name: 'a' }, T0).player;
  expect(answerTreasure(g, p, 0, 0, T0).result).toBe('invalid');
});

test('personal gifts open after the intro, score once per player, and survive rejoin until reset', () => {
  const spot = { x: SPAWN.x, y: 0, z: SPAWN.z };
  const g = create(MIN15, [], 6500, [spot]);
  const a = join(g, { name: 'a' }, T0).player, b = join(g, { name: 'b' }, T0).player;
  expect(start(g, T0)).toEqual({ ok: true });
  expect(treasureLayout(g)).toEqual([]);
  expect(openTreasure(g, a, 0, T0 + 1000).result).toBe('invalid');
  tick(g, T0 + 6500);
  expect(treasureLayout(g)).toEqual([{ id: 0, ...spot }]);
  Object.assign(a, { x: spot.x + 5, y: spot.y, z: spot.z });
  expect(openTreasure(g, a, 0, T0 + 6600).result).toBe('far');
  standOn(a, spot);
  standOn(b, spot);
  expect(openTreasure(g, a, 0, T0 + 6700)).toEqual({ result: 'ok', score: 1 });
  expect(openTreasure(g, a, 0, T0 + 6800)).toEqual({ result: 'collected', score: 1 });
  expect(openTreasure(g, b, 0, T0 + 6900)).toEqual({ result: 'ok', score: 1 });
  expect(g.phase).toBe('playing');
  expect(snapshot(g, T0 + 6900).found).toEqual([]);
  const rejoined = join(g, { token: a.token }, T0 + 7000).player;
  expect([...rejoined.collected]).toEqual([0]);
  expect(openTreasure(g, a, 0, g.endsAt).result).toBe('invalid');
  reset(g);
  expect(a.collected.size).toBe(0);
  expect(a.score).toBe(0);
});

test('a shared note issues one ticket while personal notes issue one per player; totals include zero and offline', () => {
  const note = { x: SPAWN.x, y: 0, z: SPAWN.z, kind: 'note' };
  const g = create(MIN15, [], 0, [{ ...note, shared: true }, note]);
  const [a, b, c] = ['A', 'B', 'C'].map((name) => join(g, { name }, T0).player);
  join(g, { name: 'Old player' }, T0).player.online = false;
  for (const p of [a, b]) standOn(p, note);
  start(g, T0);
  expect(openTreasure(g, a, 0, T0 + 10)).toEqual({ result: 'ok', score: 1, shared: true });
  expect(openTreasure(g, b, 0, T0 + 10).result).toBe('taken');
  expect(openTreasure(g, a, 0, T0 + 10)).toEqual({ result: 'collected', score: 1 });
  expect(openTreasure(g, a, 1, T0 + 20).result).toBe('ok');
  expect(openTreasure(g, b, 1, T0 + 20).result).toBe('ok');
  a.online = false;
  c.online = false;
  expect(snapshot(g, T0 + 100).found).toEqual([0]);
  expect(ticketTotals(g)).toEqual([
    { id: a.id, name: 'A', tickets: 2 }, { id: b.id, name: 'B', tickets: 1 }, { id: c.id, name: 'C', tickets: 0 },
  ]);
  expect(ranking(g).map(({ name, score, shared }) => [name, score, shared])).toEqual([['A', 2, 1], ['B', 1, 0]]);
  reset(g);
  expect(ticketTotals(g)).toEqual([{ id: b.id, name: 'B', tickets: 0 }]);
});

test('ticket totals sort names with numbers in number order', () => {
  const g = create(MIN15, [], 0, [{ x: SPAWN.x, y: 0, z: SPAWN.z, kind: 'note' }]);
  for (const name of ['bot10', 'bot2', 'bot1']) join(g, { name }, T0);
  expect(ticketTotals(g).map(({ name }) => name)).toEqual(['bot1', 'bot2', 'bot10']);
});

test.skipIf(!NOTE_TREASURE_SPOTS)('office ticket layout has twenty unique shared notes and one personal note', () => {
  expect(PICKUP_TREASURE_SPOTS.filter(({ shared }) => shared)).toHaveLength(20);
  expect(PICKUP_TREASURE_SPOTS.filter(({ shared }) => !shared)).toHaveLength(1);
  expect(new Set(PICKUP_TREASURE_SPOTS.map(({ x, z }) => `${x},${z}`)).size).toBe(21);
});

test.skipIf(!NOTE_TREASURE_SPOTS)('wangmin.j seat: lines in order, last one repeats, no ticket, own nickname is welcomed first', () => {
  const g = create(MIN15, [], 0, NOTE_TREASURE_SPOTS);
  const a = join(g, { name: 'A' }, T0).player;
  const w = join(g, { name: 'wangmin.j' }, T0).player;
  const inspect = (player, id, now = T0 + 1000) => {
    const target = DESK_INTERACTIONS.find((desk) => desk.id === id);
    Object.assign(player, { x: target.x, y: 0, z: target.z + target.side * 2.1 });
    return inspectOffice(g, player, id, now);
  };
  const seat = DESK_INTERACTIONS.find((desk) => desk.id === 'wangmin.j');
  expect(seat).toMatchObject({ name: 'wangmin.j', title: '온기가 있던 자리' });
  expect(DESK_INTERACTIONS).toHaveLength(56);
  const at = (id) => DESK_INTERACTIONS.find((desk) => desk.id === id);
  expect(at('teemo.captain')).toMatchObject({ seatRow: seat.seatRow, seatColumn: seat.seatColumn + 1 });
  expect(at('silver.hs')).toMatchObject({ seatRow: seat.seatRow - 1, seatColumn: seat.seatColumn });
  expect(at('zinga.k')).toMatchObject({ seatRow: seat.seatRow + 1, seatColumn: seat.seatColumn });

  expect(inspect(a, 'wangmin.j').result).toBe('invalid');
  start(g, T0);
  const texts = Array.from({ length: 7 }, () => inspect(a, 'wangmin.j'));
  expect(texts.every(({ result, title }) => result === 'look' && title === '온기가 있던 자리')).toBe(true);
  expect(texts[0].text).toContain('잠깐 굿딜 다녀옴');
  expect(texts.map(({ text }) => text).join(' ')).not.toMatch(/명예|송별/);
  expect(texts[3].text).toContain('히터 바람');
  expect(new Set(texts.slice(0, 5).map(({ text }) => text)).size).toBe(5);
  expect(texts[6].text).toBe(texts[4].text);
  expect(a.score).toBe(0);

  expect(inspect(w, 'wangmin.j').text).toBe('어? 자리 주인이 왔다. 키보드는 그대로예요.');
  expect(inspect(join(g, { token: w.token }, T0 + 2000).player, 'wangmin.j').text).toBe(texts[0].text);
  expect(w.score).toBe(0);

  expect(inspect(a, 'silver.hs').text).toContain('앞자리를 돌아본 흔적');
  expect(inspect(a, 'zinga.k').text).not.toMatch(/왕민|송별/);
  reset(g);
  start(g, T0 + 5000);
  expect(inspect(a, 'wangmin.j', T0 + 6000).text).toBe(texts[0].text);
});

test.skipIf(!NOTE_TREASURE_SPOTS)('office interactions keep desks, repeat, and unique seat progress per player', () => {
  const g = create(MIN15, [], 0, NOTE_TREASURE_SPOTS);
  const a = join(g, { name: 'A' }, T0).player;
  const b = join(g, { name: 'B' }, T0).player;
  const inspect = (player, id, now = T0 + 1000) => {
    const target = DESK_INTERACTIONS.find((desk) => desk.id === id);
    Object.assign(player, { x: target.x, y: 0, z: target.z + (target.side ?? 1) * 2.1 });
    return inspectOffice(g, player, id, now);
  };
  expect(inspect(a, 'benny.ahn').result).toBe('invalid');
  start(g, T0);
  expect(inspectOffice(g, b, 'nina.ahn', T0 + 1000).result).toBe('far');
  expect(inspectOffice(g, b, 'cdragon', T0 + 1000).result).toBe('invalid');
  expect(b.score).toBe(0);
  expect(inspect(a, 'benny.ahn').result).toBe('look');
  expect(inspect(a, 'cdragon.cd')).toMatchObject({ result: 'look', title: 'cdragon.cd의 자리' });

  const steps = Array.from({ length: 4 }, () => inspect(a, 'nina.ahn'));
  expect(steps.every(({ result }) => result === 'look')).toBe(true);
  expect(new Set(steps.map(({ text }) => text)).size).toBe(4);
  expect(inspect(b, 'nina.ahn').text).toBe(steps[0].text);
  expect(inspect(join(g, { token: a.token }, T0 + 2000).player, 'nina.ahn')).toMatchObject({ result: 'reward', score: 1 });
  expect(inspect(a, 'nina.ahn').result).toBe('look');

  expect(inspect(a, 'dion.ho').result).toBe('look');
  expect(inspect(a, DAISY_DESKS[0]).result).toBe('look');
  const daisy = inspect(a, 'daisy.dani');
  expect(daisy).toMatchObject({
    result: 'look',
    title: 'daisy.dani의 자리',
    text: '데이지의 오늘 할 일이 적혀 있다.',
    task: '동료들 자리를 한 번씩 구경하고 돌아오기',
    names: DAISY_DESKS,
  });
  expect(inspect(a, DAISY_DESKS[0]).result).toBe('look');
  expect(inspect(a, 'benny.ahn').result).toBe('look');
  for (const id of DAISY_DESKS.slice(1, -1)) expect(inspect(a, id).result).toBe('look');
  expect(inspect(a, 'daisy.dani').result).toBe('look');
  expect(inspect(a, DAISY_DESKS.at(-1)).result).toBe('look');
  expect(inspect(b, 'daisy.dani').result).toBe('look');
  expect(inspect(a, 'daisy.dani')).toMatchObject({ result: 'reward', score: 2 });
  expect(inspect(a, 'daisy.dani').result).toBe('look');
  expect(inspect(a, 'daisy.dani', g.endsAt).result).toBe('invalid');
  reset(g);
  start(g, T0 + 5000);
  expect(inspect(a, 'benny.ahn', T0 + 6000).result).toBe('look');
  expect(inspect(a, 'nina.ahn', T0 + 6000).text).toBe(steps[0].text);
  expect(inspect(a, 'pebble.stone', T0 + 6000)).toMatchObject({
    title: 'pebble.stone의 자리', text: '청소가 조금 필요해 보인다.',
  });
  expect(a.score).toBe(0);
});

test('ranking: score desc, tie goes to who got there first, zero scores hidden', () => {
  const g = playing();
  const [a, b, c] = ['a', 'b', 'c'].map((n) => join(g, { name: n }, T0).player);
  Object.assign(a, { score: 2, scoredAt: T0 + 500 });
  Object.assign(b, { score: 2, scoredAt: T0 + 300 });
  Object.assign(c, { score: 0 });
  expect(ranking(g).map((r) => [r.rank, r.name])).toEqual([[1, 'b'], [2, 'a']]);
});

test('all gifts found ends the game early', () => {
  const g = playing();
  const p = join(g, { name: 'a' }, T0).player;
  for (const t of g.treasures) {
    standOn(p, t);
    openTreasure(g, p, t.id, T0 + 10);
    expect(answerTreasure(g, p, t.id, right(g, t.id), T0 + 20).result).toBe('ok');
  }
  expect(g.phase).toBe('ended');
  expect(p.score).toBe(MIN_QUESTIONS);
});

test('snapshot: top 10 while playing, everyone once ended', () => {
  const g = playing();
  for (let i = 0; i < 15; i++) Object.assign(join(g, { name: 'p' + i }, T0).player, { score: 1, scoredAt: T0 + i });
  expect(snapshot(g, T0).ranking).toHaveLength(10);
  tick(g, T0 + MIN15);
  expect(snapshot(g, T0 + MIN15).ranking).toHaveLength(15);
});

test('reset clears the gifts and everyone\'s quiz history', () => {
  const g = playing();
  const p = join(g, { name: 'a' }, T0).player;
  standOn(p, g.treasures[0]); openTreasure(g, p, 0, T0); answerTreasure(g, p, 0, wrong(g, 0), T0);
  reset(g);
  expect(g.treasures).toEqual([]);
  expect(p.tried.size).toBe(0);
  start(g, T0 + 1000);
  standOn(p, g.treasures[0]);
  expect(openTreasure(g, p, 0, T0 + 1000).result).toBe('quiz');
});

test('question bank validation (admin input)', () => {
  expect(validateQuestions(QS(3)).list).toHaveLength(3);
  expect(validateQuestions('x').error).toBeTruthy();
  expect(validateQuestions([{ q: '', choices: ['a', 'b'], answer: 0 }]).error).toMatch(/1번/);
  expect(validateQuestions([{ q: 'q', choices: ['a'], answer: 0 }]).error).toMatch(/보기/);
  expect(validateQuestions([{ q: 'q', choices: ['a', 'a'], answer: 0 }]).error).toMatch(/같은 보기/);
  expect(validateQuestions([{ q: 'q', choices: ['a', 'b'], answer: 2 }]).error).toMatch(/정답/);
  expect(validateQuestions([{ q: '  공백   정리 ', choices: [' a ', 'b'], answer: 1 }]).list[0]).toMatchObject({ q: '공백 정리', choices: ['a', 'b'] });
  expect(validateQuestions(QS(TREASURE_SPOTS.length + 1)).error).toMatch(/최대/);
});

// Puts the player on a free spot around the target from which it can be inspected (floor or lounge pit).
function standAt(player, target) {
  for (const r of [1.2, 1.7, 2.2]) for (let i = 0; i < 24; i++) for (const y of [0, map.OFFICE_LAYOUT.lounge.bottom.y * map.OFFICE_SCALE]) {
    const a = (i / 24) * Math.PI * 2;
    Object.assign(player, { x: target.x + Math.sin(a) * r, y, z: target.z + Math.cos(a) * r });
    const free = resolveCollision(player.x, player.z, PLAYER_RADIUS, y);
    if (Math.hypot(free.x - player.x, free.z - player.z) < 1e-6 && interactionInReach(player, target)) return player;
  }
  throw new Error('no place to stand near ' + target.id);
}

test.skipIf(!NOTE_TREASURE_SPOTS)('desks and objects answer from 3.1 m but not from 3.8 m, the wrong side, or through a wall', () => {
  expect(INTERACT_REACH).toBe(3.2);
  const g = create(MIN15, [], 0, NOTE_TREASURE_SPOTS);
  const p = join(g, { name: 'A' }, T0).player;
  start(g, T0);
  const nina = DESK_INTERACTIONS.find(({ id }) => id === 'nina.ahn');
  const water = OFFICE_OBJECTS.find(({ id }) => id === 'water-dispenser');
  const at = (target, x, z) => { Object.assign(p, { x, y: 0, z }); return inspectOffice(g, p, target.id, T0 + 1000).result; };
  expect(at(nina, nina.x, nina.z + nina.side * 3.1)).toBe('look');
  expect(at(nina, nina.x, nina.z + nina.side * 3.8)).toBe('far');
  expect(at(nina, nina.x, nina.z - nina.side * 1.5)).toBe('far'); // across the divider
  expect(at(water, water.x - 2.6, water.z + 1.3)).toBe('look'); // the passage mouth, ~2.9 m
  expect(Math.hypot(2.24, 1.87)).toBeLessThan(INTERACT_REACH);
  expect(at(water, water.x - 2.24, water.z - 1.87)).toBe('far'); // in reach, but behind the passage wall
});

test('every object can be inspected from somewhere and has an everyday line', () => {
  expect(OFFICE_OBJECTS.length).toBeGreaterThanOrEqual(10);
  expect(new Set(OFFICE_OBJECTS.map(({ id }) => id)).size).toBe(OFFICE_OBJECTS.length);
  for (const target of OFFICE_OBJECTS) {
    expect(target.line).toBeTruthy();
    standAt({}, target);
  }
});

test.skipIf(!NOTE_TREASURE_SPOTS)('latte chain: mirror → cups → baekseol.gi → lounge tree → coffee machine pays one ticket', () => {
  const g = create(MIN15, [], 0, NOTE_TREASURE_SPOTS);
  const a = join(g, { name: 'A' }, T0).player;
  const b = join(g, { name: 'B' }, T0).player;
  const obj = (id) => OFFICE_OBJECTS.find((o) => o.id === id);
  const inspect = (player, id, now = T0 + 1000) => {
    const target = obj(id) ?? DESK_INTERACTIONS.find((desk) => desk.id === id);
    if (target.kind) standAt(player, target);
    else Object.assign(player, { x: target.x, y: 0, z: target.z + target.side * 2.1 });
    return inspectOffice(g, player, id, now);
  };
  const { LATTE_CHAIN, LATTE_DONE } = map;
  expect(LATTE_CHAIN.map(({ at }) => at)).toEqual(['mirror', 'cups', 'baekseol.gi', 'lounge-tree', 'coffee']);
  // No overlap with the leader mission or desks that already have a role.
  for (const { at } of LATTE_CHAIN) {
    expect([LEADER_MISSION.kind, ...LEADER_MISSION.cards.keys(), 'nina.ahn', 'daisy.dani', 'wangmin.j', 'huni.combo', 'teemo.captain']).not.toContain(at);
  }
  expect(inspect(a, 'lounge-mirror').result).toBe('invalid');
  start(g, T0);

  // Out of order: everyday lines, no progress.
  expect(inspect(a, 'coffee-machine')).toMatchObject({ result: 'look', text: obj('coffee-machine').line });
  expect(inspect(a, 'cup-return-1').text).toBe(obj('cup-return-1').line);
  const desk = inspect(a, 'baekseol.gi');
  expect(desk.text).toBe(DESK_INTERACTIONS.find((d) => d.id === 'baekseol.gi').line);

  expect(inspect(a, 'lounge-mirror')).toMatchObject({ result: 'look', title: '거울 · 라떼 재료 0/3', text: LATTE_CHAIN[0].text });
  expect(inspect(a, 'lounge-tree').text).toBe(obj('lounge-tree').line); // skipping ahead does nothing
  expect(inspect(a, 'cup-return-2')).toMatchObject({ title: '컵 반납대 · 라떼 재료 1/3', text: LATTE_CHAIN[1].text }); // either return counter
  expect(inspect(a, 'cup-return-1').text).toBe(LATTE_CHAIN[1].text); // passed: current hint again
  expect(inspect(a, 'lounge-mirror').text).toBe(LATTE_CHAIN[1].text);
  expect(inspect(a, 'baekseol.gi')).toMatchObject({ title: 'baekseol.gi의 자리 · 라떼 재료 2/3', text: LATTE_CHAIN[2].text });
  expect(inspect(b, 'baekseol.gi').text).toBe(desk.text); // other players are on their own chain

  const back = join(g, { token: a.token }, T0 + 2000).player; // reconnecting keeps the chain
  expect(inspect(back, 'coffee-machine').text).toBe(obj('coffee-machine').line);
  expect(inspect(back, 'lounge-tree')).toMatchObject({ title: '라운지 트리 · 라떼 재료 3/3', text: LATTE_CHAIN[3].text });
  expect(a.score).toBe(0);
  expect(inspect(a, 'coffee-machine')).toMatchObject({ result: 'reward', title: '커피머신 · 라떼 재료 3/3', text: LATTE_CHAIN[4].text, score: 1 });
  expect(inspect(a, 'coffee-machine')).toMatchObject({ result: 'look', text: LATTE_DONE });
  expect(inspect(a, 'lounge-mirror').text).toBe(obj('lounge-mirror').line);
  expect(inspect(a, 'baekseol.gi').text).toBe(desk.text);
  expect(a.score).toBe(1);

  // Objects stay out of daisy's desk count.
  expect(inspect(b, 'daisy.dani').result).toBe('look');
  expect(personalMissions(g, b).find(({ id }) => id === 'daisy').progress).toBe('0/10');
  expect(inspect(a, 'coffee-machine', g.endsAt).result).toBe('invalid');
  reset(g);
  start(g, T0 + 5000);
  expect(inspect(a, 'coffee-machine', T0 + 6000).text).toBe(obj('coffee-machine').line);
  expect(inspect(a, 'lounge-mirror', T0 + 6000).text).toBe(LATTE_CHAIN[0].text);
});

test.skipIf(!NOTE_TREASURE_SPOTS)('leader mission: three desk cards, then any object of that kind pays one ticket', () => {
  const g = create(MIN15, [], 0, NOTE_TREASURE_SPOTS);
  const [a, b] = ['A', 'B'].map((name) => join(g, { name }, T0).player);
  const targetOf = (id) => [...DESK_INTERACTIONS, ...OFFICE_OBJECTS].find((t) => t.id === id);
  const inspect = (player, id, now = T0 + 1000) => {
    const t = targetOf(id);
    const z = id === 'water-dispenser' ? map.WATER_ALCOVE.z : t.z + (t.side ? t.side * 2.1 : 0);
    Object.assign(player, { x: t.x, y: 0, z });
    return inspectOffice(g, player, id, now);
  };
  const leaders = ['dk.jj', 'eddy.growth', 'scott.an'];
  expect(leaderCards(g)).toEqual([]);
  expect(inspect(a, 'water-dispenser').result).toBe('invalid');
  start(g, T0);
  const letters = leaderCards(g);
  expect(letters.map(({ id }) => id).sort()).toEqual([...leaders].sort());
  expect(letters.map(({ letter }) => letter).sort().join('')).toBe([...'정수기'].sort().join(''));
  expect(leaders.map((id) => letters.find((c) => c.id === id).letter).join('')).not.toBe('정수기');
  expect(snapshot(g, T0).cards).toEqual(letters);

  Object.assign(a, { x: 0, z: 0 });
  expect(inspectOffice(g, a, 'water-dispenser', T0 + 1000).result).toBe('far');
  expect(inspect(a, 'water-dispenser')).toMatchObject({ result: 'look', title: '정수기' });
  for (const id of ['eddy.growth', 'scott.an']) expect(inspect(a, id).text).toContain('리더 카드');
  expect(inspect(a, 'water-dispenser').result).toBe('look');
  expect(inspect(a, 'zinga.k').text).not.toContain('리더 카드');
  expect(inspect(a, 'dk.jj').text).toContain('(리더 카드 3/3)');
  expect(a.exploration.desks.has('water-dispenser')).toBe(false); // objects stay out of daisy's tour
  const back = join(g, { token: a.token }, T0 + 1500).player; // reconnect keeps the cards
  expect(inspect(back, 'water-dispenser', T0 + 1500)).toMatchObject({ result: 'reward', score: 1 });
  expect(inspect(back, 'water-dispenser', T0 + 1600)).toMatchObject({ result: 'look' });
  expect(a.score).toBe(1);
  expect(b.score).toBe(0);
  reset(g);
  expect(leaderCards(g)).toEqual([]);
});

test.skipIf(!NOTE_TREASURE_SPOTS)('leader mission object: every object with that name works, once', () => {
  const fridges = OFFICE_OBJECTS.filter(({ kind }) => kind === 'fridge');
  expect(fridges).toHaveLength(2);
  const g = create(MIN15, [], 0, NOTE_TREASURE_SPOTS, { cards: LEADER_MISSION.cards, kind: 'fridge' });
  const players = fridges.map((_, i) => join(g, { name: 'P' + i }, T0).player);
  start(g, T0);
  const stand = (p, t) => Object.assign(p, { x: t.x, y: 0, z: t.z + (t.side ? t.side * 2.1 : 0) });
  fridges.forEach((fridge, i) => {
    const p = players[i];
    for (const id of LEADER_MISSION.cards.keys()) { stand(p, DESK_INTERACTIONS.find((d) => d.id === id)); inspectOffice(g, p, id, T0 + 10); }
    stand(p, fridge);
    expect(inspectOffice(g, p, fridge.id, T0 + 20)).toMatchObject({ result: 'reward', title: '냉장고', score: 1 });
    for (const other of fridges) { stand(p, other); expect(inspectOffice(g, p, other.id, T0 + 30).result).toBe('look'); }
    expect(p.score).toBe(1);
  });
  stand(players[0], OFFICE_OBJECTS.find(({ kind }) => kind === 'water'));
  expect(inspectOffice(g, players[0], 'water-dispenser', T0 + 40).result).toBe('look');
});

test('desk quirks: raiz.kim chair sits mid-aisle with room to pass; leaf desks talk about the leaf only', () => {
  const g = create(MIN15, [], 0, NOTE_TREASURE_SPOTS);
  const a = join(g, { name: 'A' }, T0).player;
  start(g, T0);
  const chair = map.OFFICE_LAYOUT.furniture.find((item) => item.pushed);
  const desk = DESK_INTERACTIONS.find(({ id }) => id === 'raiz.kim');
  expect(chair.x * map.OFFICE_SCALE).toBeCloseTo(desk.x);
  const deskTop = map.OFFICE_LAYOUT.furniture.find((item) => item.name === 'desk' && item.x === chair.x && Math.abs(item.z - chair.z) < 4.5);
  expect(Math.abs(chair.z - deskTop.z)).toBeCloseTo(3.9);
  // walkable on both sides of the chair
  for (const side of [-1, 1]) {
    const x = (chair.x + side * (chair.w / 2 + 0.05)) * map.OFFICE_SCALE + side * (PLAYER_RADIUS + 0.1), z = chair.z * map.OFFICE_SCALE;
    expect(resolveCollision(x, z, PLAYER_RADIUS, 0)).toMatchObject({ x, z });
  }
  const target = OFFICE_OBJECTS.find(({ id }) => id === 'raiz-chair');
  const res = inspectOffice(g, standAt(a, target), target.id, T0 + 1000);
  expect(res).toMatchObject({ result: 'look', text: target.line });
  expect(a.score).toBe(0);

  expect(map.LEAF_SCREENS.map(({ name, dir }) => [name, dir])).toEqual([['huni.combo', 1], ['teemo.captain', -1]]);
  for (const id of ['huni.combo', 'teemo.captain']) {
    const { line } = DESK_INTERACTIONS.find((d) => d.id === id);
    expect(line).toContain(id === 'huni.combo' ? '커다란 잎' : '광합성 담당');
    expect(line).not.toMatch(/yves|xia|zinga|가린|막/);
  }
});

test.skipIf(!NOTE_TREASURE_SPOTS)('personal missions panel: hidden until started, then progress, then done', () => {
  const g = create(MIN15, [], 0, NOTE_TREASURE_SPOTS);
  const a = join(g, { name: 'A' }, T0).player;
  start(g, T0);
  const m = () => Object.fromEntries(personalMissions(g, a).map((x) => [x.id, x]));
  expect(personalMissions(g, a)).toHaveLength(4);
  expect(Object.values(m()).every(({ open, done }) => !open && !done)).toBe(true);
  expect(m().latte.hint).toContain('라운지 거울');

  const inspect = (id) => { const t = [...DESK_INTERACTIONS, ...OFFICE_OBJECTS].find((x) => x.id === id); standAt(a, t); return inspectOffice(g, a, id, T0 + 1000); };
  inspect('nina.ahn');
  expect(m().nina.open).toBe(false); // one look could be anything
  inspect('nina.ahn');
  expect(m().nina).toMatchObject({ open: true, done: false, progress: null });
  inspect('nina.ahn'); inspect('nina.ahn'); inspect('nina.ahn');
  expect(m().nina).toMatchObject({ open: true, done: true, progress: null });

  inspect('daisy.dani');
  expect(m().daisy).toMatchObject({ open: true, name: '데이지 자리' });
  expect(m().daisy.progress).toMatch(/^\d+\/10$/);

  const [firstCard] = [...g.leaderMission.cards.keys()];
  inspect(firstCard);
  expect(m().leader).toMatchObject({ open: true, progress: '1/3' });

  inspect(OFFICE_OBJECTS.find(({ kind }) => kind === 'mirror').id);
  expect(m().latte).toMatchObject({ open: true, progress: '재료 0/3' });

  const personal = g.treasures.find((t) => !t.shared);
  const completed = Object.values(m()).filter(({ done }) => done).length;
  const score = a.score;
  standOn(a, personal);
  expect(openTreasure(g, a, personal.id, T0 + 1000)).toMatchObject({ result: 'ok', score: score + 1 });
  expect(m()['lounge-note']).toBeUndefined();
  expect(Object.values(m()).filter(({ done }) => done).length).toBe(completed);
});

test.skipIf(!NOTE_TREASURE_SPOTS)('mission panel guides: daisy roster after her desk, latest latte hint, leader letters in order', () => {
  const g = create(MIN15, [], 0, NOTE_TREASURE_SPOTS);
  const [a, b] = ['A', 'B'].map((name) => join(g, { name }, T0).player);
  start(g, T0);
  const m = (p) => Object.fromEntries(personalMissions(g, p).map((x) => [x.id, x]));
  const inspect = (p, id) => { standAt(p, [...DESK_INTERACTIONS, ...OFFICE_OBJECTS].find((x) => x.id === id)); return inspectOffice(g, p, id, T0 + 1000); };

  expect(m(a).daisy.roster).toBeUndefined();
  inspect(a, 'daisy.dani');
  expect(m(a).daisy.roster).toMatchObject({ title: 'daisy.dani의 자리', names: DAISY_DESKS });
  expect(m(b).daisy.roster).toBeUndefined();

  expect(m(a).latte.hint).toContain('라운지 거울');
  const chain = map.LATTE_CHAIN;
  const steps = [OFFICE_OBJECTS.find(({ kind }) => kind === 'mirror').id, 'cup-return-1', 'baekseol.gi', 'lounge-tree'];
  steps.forEach((id, i) => {
    inspect(a, id);
    const hint = m(a).latte.hint;
    expect(chain[i].text).toContain(hint);
    expect(hint).not.toMatch(/'/);
  });
  expect(m(a).latte.hint).toBe('이제 KAFE로!'); // no quote in the last step: its last sentence
  expect(m(b).latte.hint).toContain('라운지 거울');
  inspect(a, 'coffee-machine');
  expect(m(a).latte).toMatchObject({ done: true });
  expect(m(a).latte.hint).toBeUndefined();

  const order = ['dk.jj', 'scott.an', 'eddy.growth'];
  const texts = order.map((id) => inspect(a, id).text);
  expect(m(a).leader.letters).toEqual(order.map((id) => g.leaderMission.cards.get(id)));
  expect(texts[1]).not.toContain('세 글자를 맞추면');
  expect(texts[2]).toMatch(/\(리더 카드 3\/3\) 세 글자를 맞추면 어떤 물건 이름이 될까\?$/);
  expect(m(b).leader.letters).toBeUndefined();
  inspect(b, 'eddy.growth');
  expect(m(b).leader.letters).toEqual([g.leaderMission.cards.get('eddy.growth')]);
});

test('players stop at the shared leader position and can approach around the side', () => {
  const g = createGame();
  const p = join(g, { name: 'walker' }, T0).player;
  Object.assign(p, { x: ZINGA.x, z: ZINGA.z + 1, y: 0 });
  expect(move(g, p, { x: ZINGA.x, z: ZINGA.z - 1, ry: 0 }, T0 + 1000)).toBe(true);
  expect(p.z).toBeCloseTo(ZINGA.z + 2 * PLAYER_RADIUS);
  expect(move(g, p, { x: ZINGA.x - 1, z: p.z, ry: 0 }, T0 + 2000)).toBe(true);
  expect(p.x).toBeCloseTo(ZINGA.x - 1);
  expect(move(g, p, { x: p.x, z: ZINGA.z - 1, ry: 0 }, T0 + 3000)).toBe(true);
  expect(p.z).toBeCloseTo(ZINGA.z - 1);
});
