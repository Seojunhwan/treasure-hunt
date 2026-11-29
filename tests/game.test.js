import { test, expect } from 'vitest';
import {
  createGame as create, join, move, snapshot, start, reset, tick, remainingMs, isAdminToken, openTreasure, ranking,
  cardView, postQuiz, postAnswer, postReward, draw, initials, setRoster,
} from '../server/game.js';
import { SPAWN, TREASURE_SPOTS, POST_OFFICE } from '../shared/map.js';
import { SANTA_GIFTS, COUNTDOWN_MS, CARD_COUNT, TICKET_MAX, STAR_POINTS, LOTTERY_DRAWS, POST_COOLDOWN_SECONDS } from '../shared/constants.js';
import { validateQuestions } from '../server/questions.js';
import { validateRoster, MAX_ROSTER } from '../server/roster.js';

const T0 = 1_000_000;
const MIN12 = 12 * 60 * 1000;
const GO = T0 + COUNTDOWN_MS; // gifts can be opened from here
const UNITS = ['1파티 A유닛', '1파티 B유닛', '2파티 A유닛', '2파티 B유닛'];
const ROSTER = (n = 12) => Array.from({ length: n }, (_, i) => ({ name: '동료' + i, unit: UNITS[i % 4], tmi: '한 줄 ' + i, secret: i % 2 ? '비밀 ' + i : '', item: '' }));
const QS = (n) => Array.from({ length: n }, (_, i) => ({ id: 'q' + i, q: '문제 ' + i, choices: ['가', '나', '다'], answer: i % 3, explain: '' }));
const createGame = (n = 12, questions = []) => create(MIN12, questions, ROSTER(n));
const playing = (n) => { const g = createGame(n); start(g, T0); return g; };
const standOn = (p, t) => Object.assign(p, { x: t.x, z: t.z, y: t.y });
const at = (g, name) => [...g.players.values()].find((p) => p.name === name);

test('join validates name length', () => {
  const g = createGame();
  expect(join(g, { name: '   ' }, T0).error).toBeTruthy();
  expect(join(g, { name: 'a'.repeat(13) }, T0).error).toBeTruthy();
  expect(join(g, { name: '가나다라마바사아자차카타' }, T0).player.name).toBe('가나다라마바사아자차카타'); // 12 chars
});

test('duplicate names get a number, and only the first one owns the roster gift', () => {
  const g = createGame();
  expect(join(g, { name: '동료1' }, T0).player.rosterName).toBe('동료1');
  const second = join(g, { name: '동료1' }, T0).player;
  expect(second.name).toBe('동료12'); // "동료1" + "2"; not a roster name (the roster is 동료0..동료11)
  expect(second.rosterName).toBe(null);
  expect(join(g, { name: '손님' }, T0).player.rosterName).toBe(null); // not on the roster: a guest
});

test('rejoin with token returns the same player with score and position', () => {
  const g = createGame();
  const { player } = join(g, { name: '루돌프' }, T0);
  player.score = 3; player.online = false;
  const again = join(g, { token: player.token, name: '딴이름' }, T0 + 5000).player;
  expect(again).toBe(player);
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

test('move: normal speed accepted, teleport rejected, garbage rejected', () => {
  const g = playing();
  const p = join(g, { name: 'a' }, T0).player;
  expect(move(g, p, { x: p.x + 0.5, z: p.z, ry: 0 }, GO + 100)).toBe(true);
  expect(move(g, p, { x: p.x + 30, z: p.z, ry: 0 }, GO + 200)).toBe(false);
  expect(move(g, p, { x: NaN, z: 0, ry: 0 }, GO + 300)).toBe(false);
  expect(move(g, p, null, GO + 300)).toBe(false);
});

test('move: clamped to the plaza while waiting and during the countdown', () => {
  const g = createGame();
  const p = join(g, { name: 'a' }, T0).player;
  const edge = () => Object.assign(p, { x: SPAWN.x + SPAWN.r - 0.5, z: SPAWN.z });
  edge();
  move(g, p, { x: SPAWN.x + SPAWN.r + 0.3, z: SPAWN.z, ry: 0 }, T0 + 1000);
  expect(p.x).toBeCloseTo(SPAWN.x + SPAWN.r);
  start(g, T0 + 2000); edge();
  move(g, p, { x: SPAWN.x + SPAWN.r + 0.3, z: SPAWN.z, ry: 0 }, T0 + 2500);
  expect(p.x).toBeCloseTo(SPAWN.x + SPAWN.r);
  move(g, p, { x: SPAWN.x + SPAWN.r + 0.6, z: SPAWN.z, ry: 0 }, T0 + 2000 + COUNTDOWN_MS + 100);
  expect(p.x).toBeCloseTo(SPAWN.x + SPAWN.r + 0.6);
});

test('snapshot lists online players only and never leaks tokens', () => {
  const g = createGame();
  join(g, { name: 'a' }, T0);
  join(g, { name: 'b' }, T0).player.online = false;
  const s = snapshot(g, T0);
  expect(s.players.map((p) => p.name)).toEqual(['a']);
  expect(JSON.stringify(s)).not.toContain(g.players.keys().next().value);
});

test('start → 3 s countdown → 12 min → ended, and only from waiting', () => {
  const g = createGame();
  expect(remainingMs(g, T0)).toBe(MIN12);
  expect(start(g, T0).ok).toBe(true);
  expect(snapshot(g, T0 + 1000).countdownMs).toBe(COUNTDOWN_MS - 1000);
  expect(remainingMs(g, T0 + 1000)).toBe(MIN12); // the clock waits for the countdown
  expect(start(g, T0 + 10).error).toBeTruthy();
  expect(remainingMs(g, GO + 60_000)).toBe(MIN12 - 60_000);
  expect(tick(g, GO + MIN12 - 1)).toBe(false);
  expect(tick(g, GO + MIN12)).toBe(true);
  expect(g.phase).toBe('ended');
  expect(remainingMs(g, GO + MIN12 + 5000)).toBe(0);
});

test('ended: movement frozen', () => {
  const g = playing();
  const p = join(g, { name: 'a' }, T0).player;
  tick(g, GO + MIN12);
  expect(move(g, p, { x: p.x + 0.1, z: p.z, ry: 0 }, GO + MIN12 + 100)).toBe(false);
});

test('reset: back to waiting, scores, tickets and cards cleared, everyone inside the plaza', () => {
  const g = playing();
  const p = join(g, { name: '동료0' }, T0).player;
  Object.assign(p, { x: 40, z: 40, score: 5, tickets: 3 });
  reset(g);
  expect(g.phase).toBe('waiting');
  expect(g.treasures).toEqual([]);
  expect(p).toMatchObject({ score: 0, tickets: 0, found: 0, cards: [] });
  expect(Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z)).toBeLessThanOrEqual(SPAWN.r);
});

test('admin token check', () => {
  expect(isAdminToken('secret', 'secret')).toBe(true);
  expect(isAdminToken('secreT', 'secret')).toBe(false);
  expect(isAdminToken('', 'secret')).toBe(false);
  expect(isAdminToken(undefined, 'secret')).toBe(false);
});

test('layout: one gift per roster name plus Santa gifts, on different spots, Santa on easy spots, colleague mix by difficulty', () => {
  const g = playing(40);
  expect(g.treasures).toHaveLength(40 + SANTA_GIFTS);
  expect(new Set(g.treasures.map((t) => t.x + ',' + t.z + ',' + t.y)).size).toBe(g.treasures.length);
  const santa = g.treasures.filter((t) => !t.owner);
  expect(santa).toHaveLength(SANTA_GIFTS);
  expect(santa.every((t) => t.stars === 1)).toBe(true);
  expect(new Set(g.treasures.filter((t) => t.owner).map((t) => t.owner)).size).toBe(40);
  const mix = [1, 2, 3].map((s) => g.treasures.filter((t) => t.owner && t.stars === s).length);
  expect(mix).toEqual([4, 24, 12]);
});

test('layout: an empty roster still plays with Santa gifts; a roster too big for the map is refused', () => {
  const g = create(MIN12, [], []);
  expect(start(g, T0).ok).toBe(true);
  expect(g.treasures).toHaveLength(SANTA_GIFTS);
  expect(start(create(MIN12, [], ROSTER(TREASURE_SPOTS.length)), T0).error).toBeTruthy();
});

test('postcards: three each, never your own gift, never Santa gifts, spread across players', () => {
  const g = createGame(12);
  for (const r of g.roster) join(g, { name: r.name }, T0);
  start(g, T0);
  const held = new Map();
  for (const p of g.players.values()) {
    expect(p.cards).toHaveLength(CARD_COUNT);
    for (const c of p.cards) {
      const t = g.treasures[c.id];
      expect(t.owner).toBeTruthy();
      expect(t.owner).not.toBe(p.rosterName);
      held.set(c.id, (held.get(c.id) ?? 0) + 1);
    }
  }
  expect(held.size).toBe(12); // 36 cards over 12 gifts: every gift is on someone's card
  expect(Math.max(...held.values())).toBeLessThanOrEqual(4); // greedy dealing: near even, the last players may tip one gift to 4
});

test('postcards: a late joiner gets cards; the clue uses the survey answer or unit + initials', () => {
  const g = playing(4);
  const p = join(g, { name: '손님' }, GO).player;
  expect(p.cards).toHaveLength(CARD_COUNT);
  const clues = cardView(g, p).map((c) => c.clue);
  expect(clues.every((c) => /^받는 사람/.test(c))).toBe(true);
  expect(clues.some((c) => c.includes('비밀') || /ㄷㄹ/.test(c))).toBe(true);
  expect(initials('김철수')).toBe('ㄱㅊㅅ');
  expect(initials('Kim 수')).toBe('Kim ㅅ');
});

test('open: before the countdown ends, too far, through walls or another floor is refused', () => {
  const g = createGame();
  const p = join(g, { name: 'a' }, T0).player;
  expect(openTreasure(g, p, 0, T0).result).toBe('invalid'); // waiting: no gifts yet
  start(g, T0);
  const t = g.treasures[0];
  standOn(p, t);
  expect(openTreasure(g, p, 0, T0 + 1000).result).toBe('invalid'); // countdown
  Object.assign(p, { x: t.x + 5, z: t.z, y: t.y });
  expect(openTreasure(g, p, 0, GO).result).toBe('far');
  Object.assign(p, { x: t.x, z: t.z, y: t.y + 3 });
  expect(openTreasure(g, p, 0, GO).result).toBe('far');
  expect(openTreasure(g, p, 999, GO).result).toBe('invalid');
  expect(openTreasure(g, p, '1', GO).result).toBe('invalid');
});

test('open: takes the gift at once, points by difficulty, a ticket, and the second opener hears "taken"', () => {
  const g = playing();
  const a = join(g, { name: 'a' }, T0).player, b = join(g, { name: 'b' }, T0).player;
  const t = g.treasures.find((x) => x.owner);
  standOn(a, t); standOn(b, t);
  const r = openTreasure(g, a, t.id, GO);
  expect(r.result).toBe('ok');
  expect(r.gift).toMatchObject({ id: t.id, owner: t.owner, stars: t.stars, points: STAR_POINTS[t.stars] });
  expect(r.gift.tmi).toMatch(/한 줄/);
  expect(a).toMatchObject({ score: STAR_POINTS[t.stars], found: 1, tickets: 1 });
  expect(openTreasure(g, b, t.id, GO + 10).result).toBe('taken');
  expect(snapshot(g, GO).found).toEqual([t.id]);
});

test('open: your own gift cannot be opened; when someone else finds it you get a ticket and their name', () => {
  const g = playing();
  const owner = join(g, { name: '동료3' }, T0).player, finder = join(g, { name: '손님' }, T0).player;
  const t = g.treasures.find((x) => x.owner === '동료3');
  standOn(owner, t); standOn(finder, t);
  expect(openTreasure(g, owner, t.id, GO).result).toBe('mine');
  const r = openTreasure(g, finder, t.id, GO + 10);
  expect(r.owner).toBe(owner);
  expect(owner).toMatchObject({ tickets: 1, helpers: ['손님'], score: 0 });
});

test('open: an owner who joins after their gift was found still gets the ticket', () => {
  const g = playing();
  const finder = join(g, { name: '손님' }, T0).player;
  const t = g.treasures.find((x) => x.owner === '동료5');
  standOn(finder, t);
  openTreasure(g, finder, t.id, GO);
  expect(join(g, { name: '동료5' }, GO + 1000).player).toMatchObject({ tickets: 1, helpers: ['손님'] });
});

test('open: tickets stop at the cap', () => {
  const g = playing(12);
  const p = join(g, { name: '손님' }, T0).player;
  for (const t of g.treasures.slice(0, TICKET_MAX + 3)) { standOn(p, t); openTreasure(g, p, t.id, GO); }
  expect(p.found).toBe(TICKET_MAX + 3);
  expect(p.tickets).toBe(TICKET_MAX);
});

test('open: everyone holding that postcard gets a new one', () => {
  const g = createGame(12);
  for (const r of g.roster) join(g, { name: r.name }, T0);
  start(g, T0);
  const someone = at(g, '동료0');
  const id = someone.cards[0].id;
  const holders = [...g.players.values()].filter((p) => p.cards.some((c) => c.id === id));
  const finder = join(g, { name: '손님' }, GO).player;
  standOn(finder, g.treasures[id]);
  const r = openTreasure(g, finder, id, GO);
  expect(r.redealt).toEqual(expect.arrayContaining(holders));
  for (const p of holders) {
    expect(p.cards.some((c) => c.id === id)).toBe(false);
    expect(p.cards).toHaveLength(CARD_COUNT);
  }
});

test('all gifts found ends the game early', () => {
  const g = playing(4);
  const p = join(g, { name: '손님' }, T0).player;
  for (const t of g.treasures) { standOn(p, t); expect(openTreasure(g, p, t.id, GO).result).toBe('ok'); }
  expect(g.phase).toBe('ended');
});

test('post office: near only, a roster question never about yourself, same question on reopen, cooldown after answering', () => {
  const g = playing(6);
  const p = join(g, { name: '동료0' }, T0).player;
  expect(postQuiz(g, p, GO).result).toBe('far');
  Object.assign(p, { x: POST_OFFICE.x, z: POST_OFFICE.z });
  const q = postQuiz(g, p, GO);
  expect(q.result).toBe('quiz');
  expect(q.choices[p.postQuiz.answer]).not.toBe('동료0');
  expect(q.choices.length).toBe(4);
  expect(JSON.stringify(q)).not.toMatch(/answer/);
  expect(postQuiz(g, p, GO + 100)).toEqual(q);
  const right = p.postQuiz.answer;
  expect(postAnswer(g, p, (right + 1) % 4, GO + 200)).toMatchObject({ result: 'wrong', answer: q.choices[right] });
  expect(postQuiz(g, p, GO + 300).result).toBe('cooldown');
  expect(postQuiz(g, p, GO + 200 + POST_COOLDOWN_SECONDS * 1000).result).toBe('quiz');
});

test('post office: a right answer earns one upgrade — zoom a card or swap it for another', () => {
  const g = playing(8);
  const p = join(g, { name: '손님' }, T0).player;
  Object.assign(p, { x: POST_OFFICE.x, z: POST_OFFICE.z });
  postQuiz(g, p, GO);
  expect(postAnswer(g, p, p.postQuiz.answer, GO + 100).result).toBe('ok');
  expect(postQuiz(g, p, GO + 200).result).toBe('reward');
  const [a, b] = p.cards.map((c) => c.id);
  expect(postReward(g, p, a, 'zoom').result).toBe('ok');
  expect(p.cards.find((c) => c.id === a).zoom).toBe(true);
  expect(postReward(g, p, b, 'swap').result).toBe('invalid'); // reward used up
  p.postCredit = true;
  expect(postReward(g, p, b, 'swap').result).toBe('ok');
  expect(p.cards.some((c) => c.id === b)).toBe(false);
  expect(p.cards).toHaveLength(CARD_COUNT);
  expect(postReward(g, p, 9999, 'zoom').result).toBe('invalid');
});

test('post office: uses the admin question bank too, and says so when there is nothing to ask', () => {
  const g = create(MIN12, QS(2), []);
  start(g, T0);
  const p = join(g, { name: 'a' }, T0).player;
  Object.assign(p, { x: POST_OFFICE.x, z: POST_OFFICE.z });
  expect(postQuiz(g, p, GO).question).toMatch(/문제/);
  const empty = create(MIN12, [], []);
  start(empty, T0);
  const q = join(empty, { name: 'a' }, T0).player;
  Object.assign(q, { x: POST_OFFICE.x, z: POST_OFFICE.z });
  expect(postQuiz(empty, q, GO).result).toBe('empty');
});

test('ranking: points desc, tie goes to who got there first, zero scores hidden', () => {
  const g = playing();
  const [a, b, c] = ['a', 'b', 'c'].map((n) => join(g, { name: n }, T0).player);
  Object.assign(a, { score: 2, scoredAt: T0 + 500 });
  Object.assign(b, { score: 2, scoredAt: T0 + 300 });
  Object.assign(c, { score: 0 });
  expect(ranking(g).map((r) => [r.rank, r.name])).toEqual([[1, 'b'], [2, 'a']]);
});

test('snapshot: top 5 while playing, everyone once ended', () => {
  const g = playing();
  for (let i = 0; i < 15; i++) Object.assign(join(g, { name: 'p' + i }, T0).player, { score: 1, scoredAt: T0 + i });
  expect(snapshot(g, GO).ranking).toHaveLength(5);
  tick(g, GO + MIN12);
  expect(snapshot(g, GO + MIN12).ranking).toHaveLength(15);
});

test('lottery: only after the end, top 2 left out, weighted by tickets, no one wins twice, 3 draws max', () => {
  const g = playing();
  const ps = ['a', 'b', 'c', 'd', 'e'].map((n, i) => Object.assign(join(g, { name: n }, T0).player, { score: 10 - i, scoredAt: T0, tickets: 1 }));
  expect(draw(g).error).toBeTruthy();
  tick(g, GO + MIN12);
  ps[4].tickets = 0; // no ticket, no chance
  const winners = [];
  for (let i = 0; i < LOTTERY_DRAWS - 1; i++) winners.push(draw(g, () => 0).winner.name);
  expect(winners).toEqual(['c', 'd']);
  expect(draw(g).error).toBeTruthy(); // only e is left, without a ticket
  // weighting: with tickets 1 and 4, a roll of 0.5 lands on the 4
  const h = playing();
  const hs = ['a', 'b', 'c', 'd'].map((n, i) => Object.assign(join(h, { name: n }, T0).player, { score: 10 - i, scoredAt: T0, tickets: 1 }));
  hs[3].tickets = 4;
  tick(h, GO + MIN12);
  expect(draw(h, () => 0.5)).toMatchObject({ winner: { name: 'd' }, entrants: ['c', 'd'] });
  expect(draw(h, () => 0)).toMatchObject({ winner: { name: 'c' } });
  expect(draw(h).error).toBeTruthy();
});

test('roster change relinks players by name', () => {
  const g = create(MIN12, [], []);
  const p = join(g, { name: '동료2' }, T0).player;
  expect(p.rosterName).toBe(null);
  setRoster(g, ROSTER(4));
  expect(p.rosterName).toBe('동료2');
});

test('roster validation (admin input)', () => {
  expect(validateRoster(ROSTER(3)).list).toHaveLength(3);
  expect(validateRoster('x').error).toBeTruthy();
  expect(validateRoster([{ name: '' }]).error).toMatch(/1번/);
  expect(validateRoster([{ name: '가' }, { name: '가' }]).error).toMatch(/겹쳐요/);
  expect(validateRoster([{ name: '가', tmi: 'x'.repeat(81) }]).error).toMatch(/80자/);
  expect(validateRoster([{ name: ' 김  철수 ', unit: ' 1파티 ' }]).list[0]).toEqual({ name: '김 철수', unit: '1파티', tmi: '', secret: '', item: '' });
  expect(validateRoster(ROSTER(MAX_ROSTER + 1)).error).toMatch(/최대/);
});

test('question bank validation (admin input)', () => {
  expect(validateQuestions(QS(3)).list).toHaveLength(3);
  expect(validateQuestions('x').error).toBeTruthy();
  expect(validateQuestions([{ q: '', choices: ['a', 'b'], answer: 0 }]).error).toMatch(/1번/);
  expect(validateQuestions([{ q: 'q', choices: ['a'], answer: 0 }]).error).toMatch(/보기/);
  expect(validateQuestions([{ q: 'q', choices: ['a', 'a'], answer: 0 }]).error).toMatch(/같은 보기/);
  expect(validateQuestions([{ q: 'q', choices: ['a', 'b'], answer: 2 }]).error).toMatch(/정답/);
  expect(validateQuestions([{ q: '  공백   정리 ', choices: [' a ', 'b'], answer: 1 }]).list[0]).toMatchObject({ q: '공백 정리', choices: ['a', 'b'] });
});
