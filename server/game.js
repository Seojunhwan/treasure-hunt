import { randomUUID, timingSafeEqual, createHash } from 'node:crypto';
import {
  MOVE_SPEED, NAME_MAX, SPEED_TOLERANCE, PICKUP_RADIUS, PICKUP_TOLERANCE, PICKUP_HEIGHT, RANKING_SIZE, COUNTDOWN_MS,
  SANTA_GIFTS, OWNER_STAR_MIX, STAR_POINTS, CARD_COUNT, TICKET_MAX, PRIZE_RANKS, LOTTERY_DRAWS, POST_RADIUS, POST_COOLDOWN_SECONDS,
} from '../shared/constants.js';
import { SPAWN, TREASURE_SPOTS, POST_OFFICE } from '../shared/map.js';
import { clampToCircle, lineOfSight } from '../shared/collision.js';

// phase: 'waiting' (stuck in spawn plaza) → 'playing' (3 s countdown, then the hunt) → 'ended'
// Gifts: one per roster name (a colleague's gift, on postcards) plus SANTA_GIFTS easy ones, laid out at start.
export function createGame(durationMs, questions = [], roster = []) {
  return {
    phase: 'waiting', durationMs, startsAt: 0, endsAt: 0,
    players: new Map(), // keyed by secret token
    questions, // post office quiz bank (optional, written by the admin)
    roster, // [{ name, unit, tmi, secret, item }]
    treasures: [],
    winners: [], // lottery draws so far
  };
}

export function setQuestions(state, list) { state.questions = list; }
export function setRoster(state, list) {
  state.roster = list;
  for (const p of state.players.values()) p.rosterName = list.some((r) => r.name === p.name) ? p.name : null;
}

export const giftCount = (state) => state.roster.length + SANTA_GIFTS;
const started = (state, now) => state.phase === 'playing' && now >= state.startsAt;

function shuffle(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

// Santa gifts take easy spots first; colleague gifts follow OWNER_STAR_MIX. A bucket that runs dry borrows from the nearest difficulty.
function layout(state, rand) {
  const buckets = [[], [], [], []];
  for (const s of shuffle([...TREASURE_SPOTS], rand)) buckets[s.stars].push(s);
  const take = (stars) => { for (const d of [0, 1, -1, 2, -2]) if (buckets[stars + d]?.length) return buckets[stars + d].pop(); };
  const n = state.roster.length;
  const q1 = Math.round(n * OWNER_STAR_MIX[0]), q3 = Math.round(n * OWNER_STAR_MIX[2]);
  const ownerStars = [...Array(q1).fill(1), ...Array(q3).fill(3), ...Array(Math.max(0, n - q1 - q3)).fill(2)];
  const santa = Array.from({ length: SANTA_GIFTS }, () => ({ owner: null, spot: take(1) }));
  const owners = shuffle(state.roster.map((r) => r.name), rand).map((owner, i) => ({ owner, spot: take(ownerStars[i]) }));
  return [...santa, ...owners].map(({ owner, spot }, id) => ({ id, x: spot.x, y: spot.y, z: spot.z, stars: spot.stars, owner, foundBy: null }));
}

const freshStats = () => ({
  score: 0, scoredAt: 0, found: 0, tickets: 0,
  cards: [], // [{ id, zoom }] postcards: colleague gifts this player is looking for
  helpers: [], // who found my gift
  postQuiz: null, postReadyAt: 0, postCredit: false, // post office: pending question, cooldown, earned reward
});

// Returns { ok: true } or { error } (shown to the admin).
export function start(state, now, rand = Math.random) {
  if (state.phase !== 'waiting') return { error: '대기 중일 때만 시작할 수 있어요' };
  if (giftCount(state) > TREASURE_SPOTS.length) return { error: `명단은 최대 ${TREASURE_SPOTS.length - SANTA_GIFTS}명까지예요` };
  state.treasures = layout(state, rand);
  state.phase = 'playing';
  state.startsAt = now + COUNTDOWN_MS;
  state.endsAt = state.startsAt + state.durationMs;
  state.winners = [];
  for (const p of state.players.values()) { p.lastMoveAt = now; p.cards = []; } // leaving the plaza is not a teleport
  for (const p of state.players.values()) deal(state, p, rand);
  return { ok: true };
}

export const treasureLayout = (state) => state.treasures.map(({ id, x, y, z, stars }) => ({ id, x, y, z, stars }));

// Back to the plaza with zero scores. Returns the players whose position the server changed.
export function reset(state) {
  Object.assign(state, { phase: 'waiting', startsAt: 0, endsAt: 0, treasures: [], winners: [] });
  for (const p of state.players.values()) Object.assign(p, spawnPoint(), { y: 0 }, freshStats());
  return [...state.players.values()];
}

export function tick(state, now) {
  if (state.phase === 'playing' && now >= state.endsAt) {
    state.phase = 'ended';
    return true;
  }
  return false;
}

export const remainingMs = (state, now) =>
  state.phase === 'playing' ? Math.max(0, Math.min(state.durationMs, state.endsAt - now)) : state.phase === 'waiting' ? state.durationMs : 0;

// Constant-time compare so the admin token can't be guessed byte by byte.
export function isAdminToken(given, expected) {
  if (typeof given !== 'string') return false;
  const h = (s) => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(given), h(expected));
}

function spawnPoint() {
  const a = Math.random() * Math.PI * 2, r = Math.random() * (SPAWN.r - 1);
  return { x: SPAWN.x + Math.cos(a) * r, z: SPAWN.z + Math.sin(a) * r };
}

const TOKEN_RE = /^[0-9a-f-]{36}$/;

function uniqueName(state, name, token) {
  const taken = new Set([...state.players.values()].filter((p) => p.token !== token).map((p) => p.name));
  if (!taken.has(name)) return name;
  for (let i = 2; ; i++) if (!taken.has(name + i)) return name + i;
}

// Returns { player } or { error }. A known token gets its old player back (name, position, score).
// A name on the roster links the player to their own gift; anyone else plays as a guest.
export function join(state, { token, name }, now, rand = Math.random) {
  if (typeof token === 'string' && state.players.has(token)) return { player: state.players.get(token) };
  const clean = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  const len = [...clean].length;
  if (len < 1 || len > NAME_MAX) return { error: `이름은 1~${NAME_MAX}자로 입력해 주세요` };
  // Lost storage (another browser) arrives without the token: let them take back their name while it is offline and has no score.
  for (const p of state.players.values()) {
    if (p.name === clean && !p.online && p.score === 0) return { player: p };
  }
  const t = typeof token === 'string' && TOKEN_RE.test(token) ? token : randomUUID();
  const unique = uniqueName(state, clean, t);
  const player = {
    token: t, id: randomUUID().slice(0, 8), name: unique,
    rosterName: state.roster.some((r) => r.name === unique) ? unique : null,
    ...spawnPoint(), y: 0, ry: 0, lastMoveAt: now, online: true,
    ...freshStats(),
  };
  state.players.set(t, player);
  // came late and someone already found my gift: the owner's ticket still counts
  const mine = state.treasures.find((x) => x.owner && x.owner === player.rosterName && x.foundBy);
  if (mine) Object.assign(player, { tickets: 1, helpers: [mine.finder] });
  if (state.phase === 'playing') deal(state, player, rand);
  return { player };
}

// Returns true if accepted. A rejected move means the client should snap back to the server position.
export function move(state, player, msg, now) {
  if (state.phase === 'ended') return false; // frozen after the whistle
  const { x, z, ry } = msg ?? {};
  const y = msg?.y ?? 0;
  if (![x, z, y, ry].every(Number.isFinite) || y < 0 || y > 10) return false;
  const dt = Math.min((now - player.lastMoveAt) / 1000, 1);
  const allowed = MOVE_SPEED * SPEED_TOLERANCE * dt + 0.5; // +0.5 m absorbs network jitter
  if (Math.hypot(x - player.x, z - player.z) > allowed) return false;
  const p = started(state, now) ? { x, z } : clampToCircle(x, z, SPAWN);
  Object.assign(player, p, { y, ry, air: msg.air === true, lastMoveAt: now });
  return true;
}

// --- postcards ---------------------------------------------------------------
// Fill up to CARD_COUNT with unfound colleague gifts (never your own). Gifts that fewer people hold come first,
// then gifts of people from another unit, so cards spread out and point at colleagues you know less.
function deal(state, player, rand = Math.random, skip = -1) {
  const held = new Map();
  for (const p of state.players.values()) for (const c of p.cards) held.set(c.id, (held.get(c.id) ?? 0) + 1);
  const unitOf = new Map(state.roster.map((r) => [r.name, r.unit]));
  const myUnit = unitOf.get(player.rosterName);
  const ranked = state.treasures
    .filter((t) => t.owner && !t.foundBy && t.owner !== player.rosterName && t.id !== skip && !player.cards.some((c) => c.id === t.id))
    .map((t) => [(held.get(t.id) ?? 0) * 2 + (myUnit && unitOf.get(t.owner) === myUnit ? 1 : 0) + rand(), t])
    .sort((a, b) => a[0] - b[0]);
  for (const [, t] of ranked) {
    if (player.cards.length >= CARD_COUNT) break;
    player.cards.push({ id: t.id, zoom: false });
  }
}

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export const initials = (name) => [...name].map((ch) => {
  const c = ch.charCodeAt(0) - 0xac00;
  return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch;
}).join('');

// The "who is it for" line: a survey answer if there is one, otherwise unit + initials from the roster.
function clueFor(state, owner) {
  const r = state.roster.find((x) => x.name === owner);
  if (r?.secret) return `받는 사람 힌트: 「${r.secret}」`;
  return `받는 사람: ${r?.unit ? r.unit + '의 ' : ''}${initials(owner)}`;
}

export const cardView = (state, player) => player.cards.map((c) => {
  const t = state.treasures[c.id];
  return { id: c.id, stars: t.stars, clue: clueFor(state, t.owner), zoom: c.zoom };
});

export const stats = (p) => ({ score: p.score, found: p.found, tickets: p.tickets, helpers: p.helpers });

const treasureOf = (state, id) => (Number.isInteger(id) ? state.treasures[id] : undefined);

// Opening a gift takes it at once: no quiz, no lock, the first open that reaches the server wins.
// Returns { result: 'ok', gift, owner, redealt } or { result: 'taken' | 'mine' | 'far' | 'invalid' }.
// owner: the player whose gift it was (gets a ticket); redealt: players whose postcards changed.
export function openTreasure(state, player, id, now, rand = Math.random) {
  const t = treasureOf(state, id);
  if (!started(state, now) || !t) return { result: 'invalid' };
  if (t.foundBy) return { result: 'taken' };
  if (t.owner && t.owner === player.rosterName) return { result: 'mine' };
  if (Math.hypot(player.x - t.x, player.z - t.z) > PICKUP_RADIUS + PICKUP_TOLERANCE) return { result: 'far' };
  if (Math.abs((player.y ?? 0) - t.y) > PICKUP_HEIGHT) return { result: 'far' };
  if (!lineOfSight([player.x, (player.y ?? 0) + 1.2, player.z], [t.x, t.y + 0.4, t.z])) return { result: 'far' }; // no grabbing through walls
  t.foundBy = player.id;
  t.finder = player.name;
  const points = STAR_POINTS[t.stars];
  player.score += points;
  player.found += 1;
  player.scoredAt = now; // earlier wins a tie
  player.tickets = Math.min(TICKET_MAX, player.tickets + 1);
  const owner = t.owner ? [...state.players.values()].find((p) => p.rosterName === t.owner) ?? null : null;
  if (owner) { owner.tickets = Math.min(TICKET_MAX, owner.tickets + 1); owner.helpers.push(player.name); }
  const redealt = [];
  for (const p of state.players.values()) {
    const i = p.cards.findIndex((c) => c.id === id);
    if (i < 0) continue;
    p.cards.splice(i, 1);
    deal(state, p, rand);
    redealt.push(p);
  }
  if (state.treasures.every((x) => x.foundBy)) state.phase = 'ended';
  const tmi = state.roster.find((r) => r.name === t.owner)?.tmi ?? '';
  return { result: 'ok', gift: { id, stars: t.stars, points, owner: t.owner, tmi }, owner, redealt };
}

// --- Santa's post office ---------------------------------------------------------
// A quiz that only helps the hunt: a right answer earns one postcard upgrade (close-up or a new card).
// Questions come from the admin's bank and from the roster ("whose line is this?"), never about yourself.
function postQuestion(state, player, rand) {
  const names = state.roster.map((r) => r.name);
  const people = names.length < 2 ? [] : state.roster.filter((r) => r.name !== player.rosterName && (r.tmi || r.secret || r.item));
  const pool = [...state.questions.map((q) => ({ q })), ...people.map((r) => ({ r }))];
  if (!pool.length) return null;
  const { q, r } = pool[Math.floor(rand() * pool.length)];
  if (q) return { question: q.q, choices: q.choices, answer: q.answer };
  const facts = [r.tmi && `「${r.tmi}」\n누구의 한 줄일까요?`, r.secret && `「${r.secret}」\n누구 이야기일까요?`, r.item && `올해 가장 잘 산 물건이 「${r.item}」인 사람은?`].filter(Boolean);
  const choices = shuffle([r.name, ...shuffle(names.filter((n) => n !== r.name), rand).slice(0, 3)], rand);
  return { question: facts[Math.floor(rand() * facts.length)], choices, answer: choices.indexOf(r.name) };
}

// Returns { result: 'quiz', question, choices } | 'reward' (pick a card first) | 'cooldown' (+ waitMs) | 'empty' | 'far' | 'invalid'.
export function postQuiz(state, player, now, rand = Math.random) {
  if (!started(state, now)) return { result: 'invalid' };
  if (Math.hypot(player.x - POST_OFFICE.x, player.z - POST_OFFICE.z) > POST_RADIUS + PICKUP_TOLERANCE) return { result: 'far' };
  if (player.postCredit) return { result: 'reward' };
  if (now < player.postReadyAt) return { result: 'cooldown', waitMs: player.postReadyAt - now };
  player.postQuiz ??= postQuestion(state, player, rand); // reopening shows the same question: no rerolling for an easy one
  if (!player.postQuiz) return { result: 'empty' };
  return { result: 'quiz', question: player.postQuiz.question, choices: player.postQuiz.choices };
}

// Returns { result: 'ok' } | { result: 'wrong', answer } | { result: 'invalid' }. Either way the next quiz waits.
export function postAnswer(state, player, choice, now) {
  const q = player.postQuiz;
  if (state.phase !== 'playing' || !q) return { result: 'invalid' };
  player.postQuiz = null;
  player.postReadyAt = now + POST_COOLDOWN_SECONDS * 1000;
  if (choice === q.answer) { player.postCredit = true; return { result: 'ok' }; }
  return { result: 'wrong', answer: q.choices[q.answer] };
}

// action 'zoom': that card shows its close-up now; 'swap': trade it for another gift.
export function postReward(state, player, id, action, rand = Math.random) {
  const card = player.cards.find((c) => c.id === id);
  if (state.phase !== 'playing' || !player.postCredit || !card || !['zoom', 'swap'].includes(action)) return { result: 'invalid' };
  if (action === 'zoom') card.zoom = true;
  else { player.cards = player.cards.filter((c) => c !== card); deal(state, player, rand, id); }
  player.postCredit = false;
  return { result: 'ok' };
}

// --- results -------------------------------------------------------------------
// Points high → low; on a tie whoever reached that score first ranks higher.
export function ranking(state) {
  return [...state.players.values()]
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || a.scoredAt - b.scoredAt)
    .map((p, i) => ({ rank: i + 1, id: p.id, name: p.name, score: p.score, found: p.found }));
}

// One lottery draw: weighted by tickets, the top PRIZE_RANKS and earlier winners left out.
// Returns { winner, entrants } or { error }.
export function draw(state, rand = Math.random) {
  if (state.phase !== 'ended') return { error: '게임이 끝난 뒤에 추첨할 수 있어요' };
  if (state.winners.length >= LOTTERY_DRAWS) return { error: `추첨은 ${LOTTERY_DRAWS}번까지예요` };
  const out = new Set([...ranking(state).slice(0, PRIZE_RANKS), ...state.winners].map((p) => p.id));
  const pool = [...state.players.values()].filter((p) => p.tickets > 0 && !out.has(p.id));
  if (!pool.length) return { error: '추첨할 사람이 없어요 (응모권을 가진 사람이 없음)' };
  let x = rand() * pool.reduce((s, p) => s + p.tickets, 0);
  const w = pool.find((p) => (x -= p.tickets) < 0) ?? pool.at(-1);
  const winner = { id: w.id, name: w.name, tickets: w.tickets };
  state.winners.push(winner);
  return { winner, entrants: pool.map((p) => p.name) };
}

export function snapshot(state, now) {
  const players = [];
  for (const p of state.players.values()) if (p.online) players.push({ id: p.id, name: p.name, x: p.x, y: p.y ?? 0, z: p.z, ry: p.ry, air: !!p.air });
  return {
    phase: state.phase,
    remainingMs: remainingMs(state, now),
    countdownMs: state.phase === 'playing' ? Math.max(0, state.startsAt - now) : 0,
    players,
    found: state.treasures.filter((t) => t.foundBy).map((t) => t.id),
    treasureCount: state.treasures.length,
    rosterCount: state.roster.length,
    giftCount: giftCount(state),
    // full list once it's over so everyone finds their own rank
    ranking: state.phase === 'ended' ? ranking(state) : ranking(state).slice(0, RANKING_SIZE),
    winners: state.winners,
  };
}
