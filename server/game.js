import { randomUUID, timingSafeEqual, createHash } from 'node:crypto';
import { MOVE_SPEED, PLAYER_RADIUS, NAME_MAX, SPEED_TOLERANCE, PICKUP_RADIUS, PICKUP_TOLERANCE, PICKUP_HEIGHT, RANKING_SIZE, MIN_QUESTIONS, QUIZ_SECONDS } from '../shared/constants.js';
import * as map from '../shared/map.js';
import { clampToCircle, firstPlayerContact, treasureInSight, resolveCollision, MIN_GROUND_Y } from '../shared/collision.js';
import { interactionInReach } from '../shared/office-interactions.js';

const { SPAWN, TREASURE_SPOTS, DESK_INTERACTIONS = [], ZINGA, OFFICE_OBJECTS = [], LATTE_CHAIN = [], LATTE_DONE } = map;
const officeLobby = map.MAP_THEME === 'office';
const officeTargets = new Map([...DESK_INTERACTIONS, ...OFFICE_OBJECTS].map((target) => [target.id, target]));

// Leader mission: one letter on each leader's desk. In desk order they spell nothing; rearranged
// they name an object. Inspecting any object of that kind after seeing all three cards pays a ticket.
// The letters live only on the server and reach players once the hunt starts.
export const LEADER_MISSION = { cards: new Map([['scott.an', '기'], ['eddy.growth', '정'], ['dk.jj', '수']]), kind: 'water' };

export const leaderCards = (state) => (state.noteHunt && (state.phase === 'playing' || state.phase === 'ended')
  ? [...state.leaderMission.cards].map(([id, letter]) => ({ id, letter }))
  : []);

const QUIZ_MS = QUIZ_SECONDS * 1000;
const QUIZ_GRACE = 1500; // network slack on the 20 s answer window

// phase: waiting → optional opening → playing → ended
export function createGame(durationMs, questions = [], openingMs = 0, pickupSpots = null, leaderMission = LEADER_MISSION) {
  return {
    phase: 'waiting', durationMs, endsAt: 0, openingMs, openingEndsAt: 0, leaderMission,
    players: new Map(), // keyed by secret token
    questions, pickupSpots,
    noteHunt: pickupSpots?.some(({ kind }) => kind === 'note') ?? false,
    sharedTicketCount: pickupSpots?.filter(({ shared }) => shared).length ?? 0,
    ticketParticipants: new Set(),
    treasures: [],
  };
}

export function setQuestions(state, list) { state.questions = list; }

// Returns { ok: true } or { error } (shown to the admin).
export function start(state, now, rand = Math.random) {
  if (state.phase !== 'waiting') return { error: '대기 중일 때만 시작할 수 있어요' };
  if (!state.pickupSpots) {
    const n = state.questions.length;
    if (n < MIN_QUESTIONS) return { error: `문제가 최소 ${MIN_QUESTIONS}개 필요해요 (지금 ${n}개)` };
    if (n > TREASURE_SPOTS.length) return { error: `문제는 최대 ${TREASURE_SPOTS.length}개까지예요 (지금 ${n}개)` };
  }
  if (state.noteHunt) {
    for (const player of state.players.values()) if (player.online) state.ticketParticipants.add(player.id);
  }
  if (state.openingMs > 0) {
    state.phase = 'opening';
    state.openingEndsAt = now + state.openingMs;
  } else {
    beginHunt(state, now, rand);
  }
  return { ok: true };
}

function beginHunt(state, now, rand) {
  if (state.pickupSpots) {
    state.treasures = state.pickupSpots.map((spot, id) => ({ id, ...spot }));
  } else {
    const spots = TREASURE_SPOTS.map((spot) => [rand(), spot]).sort((a, b) => a[0] - b[0]);
    state.treasures = state.questions.map((q, id) => ({ id, ...spots[id][1], qid: q.id, foundBy: null }));
  }
  state.phase = 'playing';
  state.openingEndsAt = 0;
  state.endsAt = now + state.durationMs;
  for (const p of state.players.values()) { p.lastMoveAt = now; p.attempts = new Map(); p.tried = new Set(); }
}

export const treasureLayout = (state) => state.treasures.map(({ id, x, y, z, kind, cover }) => ({
  id, x, y, z,
  ...(kind ? { kind } : {}),
  ...(cover ? { cover } : {}),
}));

// Back to the plaza with zero scores. Returns the players whose position the server changed.
export function reset(state) {
  state.phase = 'waiting';
  state.endsAt = 0;
  state.openingEndsAt = 0;
  state.treasures = [];
  state.ticketParticipants.clear();
  const placed = [];
  for (const p of state.players.values()) {
    Object.assign(p, spawnPoint(placed), { y: 0, score: 0, scoredAt: 0, attempts: new Map(), tried: new Set() });
    p.collected.clear();
    p.exploration = null;
    placed.push(p);
  }
  return [...state.players.values()];
}

export function tick(state, now, rand = Math.random) {
  if (state.phase === 'opening' && now >= state.openingEndsAt) {
    beginHunt(state, now, rand);
    return true;
  }
  if (state.phase === 'playing' && now >= state.endsAt) {
    state.phase = 'ended';
    return true;
  }
  return false;
}

export const remainingMs = (state, now) =>
  state.phase === 'playing' ? Math.max(0, state.endsAt - now) : state.phase === 'ended' ? 0 : state.durationMs;

// Constant-time compare so the admin token can't be guessed byte by byte.
export function isAdminToken(given, expected) {
  if (typeof given !== 'string') return false;
  const h = (s) => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(given), h(expected));
}

// Grid slots inside the start circle on open floor, so a crowd never starts stacked on one spot.
const SPAWN_GAP = 1.2;
const spawnSlots = [];
for (let i = -Math.floor(SPAWN.r / SPAWN_GAP); i * SPAWN_GAP <= SPAWN.r; i++) {
  for (let j = -Math.floor(SPAWN.r / SPAWN_GAP); j * SPAWN_GAP <= SPAWN.r; j++) {
    const x = SPAWN.x + i * SPAWN_GAP, z = SPAWN.z + j * SPAWN_GAP;
    const open = resolveCollision(x, z, PLAYER_RADIUS);
    if (Math.hypot(i, j) * SPAWN_GAP > SPAWN.r - PLAYER_RADIUS || open.x !== x || open.z !== z) continue;
    if (ZINGA && Math.hypot(x - ZINGA.x, z - ZINGA.z) < SPAWN_GAP) continue;
    spawnSlots.push({ x, z });
  }
}

// A random slot with nobody within SPAWN_GAP; when the area is full, the one farthest from everyone.
function spawnPoint(taken) {
  let best = [], bestGap = -1;
  for (const slot of spawnSlots) {
    const gap = Math.min(SPAWN_GAP, ...taken.map((p) => Math.hypot(p.x - slot.x, p.z - slot.z)));
    if (gap > bestGap + 1e-9) { best = [slot]; bestGap = gap; } else if (gap > bestGap - 1e-9) best.push(slot);
  }
  return { ...best[Math.floor(Math.random() * best.length)] };
}

const TOKEN_RE = /^[0-9a-f-]{36}$/;

function uniqueName(state, name, token) {
  const taken = new Set([...state.players.values()].filter((p) => p.token !== token).map((p) => p.name));
  if (!taken.has(name)) return name;
  for (let i = 2; ; i++) if (!taken.has(name + i)) return name + i;
}

// Returns { player } or { error }. A known token gets its old player back (name, position, score).
export function join(state, { token, name }, now) {
  const accept = (player) => {
    if (state.noteHunt && (state.phase === 'opening' || state.phase === 'playing')) state.ticketParticipants.add(player.id);
    return { player };
  };
  if (typeof token === 'string' && state.players.has(token)) return accept(state.players.get(token));
  const clean = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  const len = [...clean].length;
  if (len < 1 || len > NAME_MAX) return { error: `닉네임은 1~${NAME_MAX}자로 입력해 주세요` };
  // Home-screen web apps on iOS don't share storage with Safari, so the same person arrives
  // without their token. Let them take back an offline name with no round progress.
  for (const p of state.players.values()) {
    if (p.name === clean && !p.online && p.score === 0 && !p.exploration) return accept(p);
  }
  const t = typeof token === 'string' && TOKEN_RE.test(token) ? token : randomUUID();
  const player = {
    token: t, id: randomUUID().slice(0, 8), name: uniqueName(state, clean, t),
    ...spawnPoint([...state.players.values()].filter((p) => p.online)), y: 0, ry: 0,
    score: 0, scoredAt: 0, lastMoveAt: now, online: true,
    attempts: new Map(), // treasure id -> when its quiz was opened
    tried: new Set(), // treasure ids this player answered wrong (no second chance)
    collected: new Set(),
    exploration: null,
  };
  state.players.set(t, player);
  return accept(player);
}

// Returns true if accepted. A rejected move means the client should snap back to the server position.
export function move(state, player, msg, now) {
  if (state.phase === 'ended') return false; // frozen after the whistle
  const { x, z, ry } = msg ?? {};
  const y = msg?.y ?? 0;
  if (![x, z, y, ry].every(Number.isFinite) || y < MIN_GROUND_Y || y > 10) return false;
  const dt = Math.min((now - player.lastMoveAt) / 1000, 1);
  const allowed = MOVE_SPEED * SPEED_TOLERANCE * dt + 0.5; // +0.5 m absorbs network jitter
  if (Math.hypot(x - player.x, z - player.z) > allowed) return false;
  let desired = { x, z };
  if (state.phase !== 'playing') {
    if (!officeLobby) desired = clampToCircle(x, z, SPAWN);
    else if (state.phase === 'opening') desired = { x: player.x, z: player.z };
  }
  const others = [...state.players.values()].filter((other) => other !== player && other.online);
  if (officeLobby) others.push(ZINGA);
  const p = firstPlayerContact({ x: player.x, y, z: player.z }, desired, others) ?? desired;
  Object.assign(player, { x: p.x, y, z: p.z, ry, air: msg.air === true, lastMoveAt: now });
  return true;
}

const treasureOf = (state, id) => (Number.isInteger(id) ? state.treasures[id] : undefined);
const questionOf = (state, t) => state.questions.find((q) => q.id === t.qid);

function addPoint(player, now) {
  player.score += 1;
  player.scoredAt = now;
}

// 순서대로 한 번씩, 마지막 줄은 반복. 응모권 없음. 톤: 자리를 비워 둔 게 아니라 지켜 두고 있다.
const WANGMIN = 'wangmin.j';
const wangminLines = [
  "모니터에 포스트잇이 붙어 있다. '잠깐 굿딜 다녀옴. 생각보다 김.'",
  '키보드에 먼지 한 톨 없다. 누가 몰래 닦고 있는 게 분명하다.',
  '서랍에 간식이 반쯤 남아 있다. 유통기한은 보지 않기로 했다.',
  '의자가 아직 따뜻하다. …아니, 히터 바람이다.',
  '책상 위 화분이 주인 없이도 잘 자라고 있다. 주인 닮았다.',
];
const wangminWelcome = '어? 자리 주인이 왔다. 키보드는 그대로예요.';

const NINA = 'nina.ahn';
const DAISY = 'daisy.dani';
export const DAISY_DESKS = [
  'gregory.en', 'chloe.roh', 'silver.hs', 'flo.in', 'sera.pin',
  'rosa.rosie', 'sena.rita', 'py.lee', 'xia.lala', 'jacob.ey',
];
const daisyVisits = (desks) => DAISY_DESKS.filter((id) => desks.has(id)).length;
// The roster card daisy's desk shows; the mission panel can reopen it once the desk was seen.
const DAISY_CARD = { title: `${DAISY}의 자리`, text: '데이지의 오늘 할 일이 적혀 있다.', task: '동료들 자리를 한 번씩 구경하고 돌아오기', names: DAISY_DESKS };
const LEADER_NEXT = '세 글자를 맞추면 어떤 물건 이름이 될까?';
const ninaSearch = [
  DESK_INTERACTIONS.find(({ id }) => id === NINA)?.line ?? '곰 인형이 모니터 쪽을 보고 앉아 있다.',
  '곰 인형 발밑에 접힌 종이 귀퉁이가 보인다.',
  '종이에는 곰 발바닥이 작게 그려져 있다.',
  '곰 인형 뒤에 조그만 봉투가 반쯤 끼워져 있다.',
  '봉투에서 니나가 남긴 응모권 한 장을 찾았다.',
];

export function inspectOffice(state, player, id, now) {
  const target = officeTargets.get(id);
  if (!state.noteHunt || state.phase !== 'playing' || now >= state.endsAt || !target) return { result: 'invalid' };
  if (!interactionInReach(player, target, PICKUP_TOLERANCE)) return { result: 'far' };
  const progress = player.exploration ??= { desks: new Set(), rewards: new Set(), ninaVisits: 0, wangminVisits: 0, cards: new Set(), latte: 0 };
  const title = target.kind ? target.name : target.title ?? (target.name ? `${target.name}의 자리` : '업무석');
  const look = (text) => ({ result: 'look', title, text });
  const reward = (text, key = id) => {
    progress.rewards.add(key);
    addPoint(player, now);
    return { result: 'reward', title, text, score: player.score };
  };

  const daisySeen = id === DAISY && progress.desks.has(DAISY);
  if (!target.kind) progress.desks.add(id);

  // Latte chain: progress.latte = steps done. The next place advances it, places already
  // passed repeat the current hint, places further ahead answer as usual.
  const step = LATTE_CHAIN.findIndex(({ at }) => at === target.kind || at === id);
  if (step >= 0) {
    const last = LATTE_CHAIN.length - 1;
    const latteTitle = (done) => `${title} · 라떼 재료 ${Math.min(Math.max(done - 1, 0), 3)}/3`;
    if (progress.rewards.has('mission:latte')) {
      if (step === last) return look(LATTE_DONE);
    } else if (step === progress.latte) {
      progress.latte++;
      const t = latteTitle(progress.latte);
      if (step === last) return { ...reward(LATTE_CHAIN[step].text, 'mission:latte'), title: t };
      return { result: 'look', title: t, text: LATTE_CHAIN[step].text };
    } else if (step < progress.latte) {
      return { result: 'look', title: latteTitle(progress.latte), text: LATTE_CHAIN[progress.latte - 1].text };
    }
  }

  const { cards } = state.leaderMission;
  // Objects are not desks: they never count toward daisy's tour.
  if (target.kind) {
    if (target.kind === state.leaderMission.kind) {
      if (progress.rewards.has('mission:leader')) return look('리더들의 글자 수수께끼는 이미 풀었다. 응모권도 잘 챙겼다.');
      if (progress.cards.size === cards.size) {
        return reward(`${target.name} 옆에 봉투가 붙어 있다. “글자 세 장을 다 맞췄네요! 리더들이 드리는 응모권이에요.”`, 'mission:leader');
      }
    }
    return look(target.line);
  }

  if (progress.rewards.has(id)) return { result: 'look', title, text: '여기서 찾은 보물은 이미 챙겼다.', score: player.score };
  if (cards.has(id)) {
    progress.cards.add(id);
    const all = progress.cards.size === cards.size;
    const card = `책상 위 글자 카드에는 큼직하게 「${cards.get(id)}」. (리더 카드 ${progress.cards.size}/${cards.size})${all ? ` ${LEADER_NEXT}` : ''}`;
    return look(target.line ? `${target.line} ${card}` : card);
  }

  switch (id) {
    case 'benny.ahn':
      return look('자리를 비운 베니의 모니터가 절전 모드에 들어가 있다.');
    case DAISY:
      return daisySeen && daisyVisits(progress.desks) === DAISY_DESKS.length
        ? reward('데이지가 열 자리를 둘러본 사람을 위해 응모권을 남겨 뒀다.')
        : { ...look(DAISY_CARD.text), task: DAISY_CARD.task, names: DAISY_CARD.names };
    case WANGMIN: {
      const lines = player.name === WANGMIN ? [wangminWelcome, ...wangminLines] : wangminLines;
      return look(lines[Math.min(progress.wangminVisits++, lines.length - 1)]);
    }
    case NINA: {
      const text = ninaSearch[progress.ninaVisits++];
      return progress.ninaVisits === ninaSearch.length ? reward(text) : look(text);
    }
    default:
      return look(target.line ?? '빈 자리다. 책상 위에는 모니터와 자잘한 소품들이 놓여 있다.');
  }
}

// The player's own personal-ticket missions, for their HUD panel. A mission stays hidden (open: false)
// until the player has found its starting point, so the panel doesn't spoil the puzzles.
// Guides (roster, letters, latest hint) only while the mission is open and not done.
const LATTE_RUMOR = '라운지 거울에 뭔가 끼워져 있다는 소문…';
// The quoted note in a latte step, or its last sentence when it has none.
const latteHint = (text) => /'([^']+)'/.exec(text)?.[1] ?? text.split(/(?<=[.!?])\s+/).at(-1);
export function personalMissions(state, player) {
  const p = player.exploration ?? { desks: new Set(), rewards: new Set(), ninaVisits: 0, cards: new Set(), latte: 0 };
  const mission = (id, name, done, open, progress = null, guide = {}) =>
    ({ id, name, done, open: done || open, progress: done ? null : progress, ...(done || !open ? {} : guide) });
  const latteDone = p.rewards.has('mission:latte');
  return [
    mission('nina', '니나 자리', p.rewards.has(NINA), p.ninaVisits >= 2),
    mission('daisy', '데이지 자리', p.rewards.has(DAISY), p.desks.has(DAISY), `${daisyVisits(p.desks)}/${DAISY_DESKS.length}`, { roster: DAISY_CARD }),
    mission('leader', '리더 카드', p.rewards.has('mission:leader'), p.cards.size > 0, `${p.cards.size}/${state.leaderMission?.cards.size ?? 0}`,
      { letters: [...p.cards].map((id) => state.leaderMission.cards.get(id)) }),
    {
      ...mission('latte', '크리스마스 라떼', latteDone, p.latte > 0, `재료 ${Math.min(Math.max(p.latte - 1, 0), 3)}/3`),
      ...(latteDone ? {} : { hint: p.latte > 0 ? latteHint(LATTE_CHAIN[p.latte - 1].text) : LATTE_RUMOR }),
    },
  ];
}

export function openTreasure(state, player, id, now) {
  const t = treasureOf(state, id);
  if (state.phase !== 'playing' || !t || (state.pickupSpots && now >= state.endsAt)) return { result: 'invalid' };
  if (player.collected.has(id)) return { result: 'collected', score: player.score };
  if (t.foundBy) return { result: 'taken' };
  if (player.tried.has(id)) return { result: 'tried' };
  if (Math.hypot(player.x - t.x, player.z - t.z) > PICKUP_RADIUS + PICKUP_TOLERANCE) return { result: 'far' };
  if (Math.abs((player.y ?? 0) - t.y) > PICKUP_HEIGHT) return { result: 'far' };
  if (!treasureInSight([player.x, (player.y ?? 0) + 1.2, player.z], t)) return { result: 'far' };
  if (state.pickupSpots) {
    if (t.shared) t.foundBy = player.id;
    player.collected.add(id);
    addPoint(player, now);
    return { result: 'ok', score: player.score, ...(t.shared ? { shared: true } : {}) };
  }
  if (!player.attempts.has(id)) player.attempts.set(id, now); // reopening keeps the original clock
  const left = QUIZ_MS - (now - player.attempts.get(id));
  if (left <= 0) { player.tried.add(id); return { result: 'tried' }; } // closed the app to dodge the timer
  const q = questionOf(state, t);
  return { result: 'quiz', question: q.q, choices: q.choices, remainingMs: left };
}

// Returns { result: 'ok' } | { result: 'wrong', answer, explain } | { result: 'taken' | 'tried' | 'invalid' }.
// choice = null means the timer ran out.
export function answerTreasure(state, player, id, choice, now) {
  const t = treasureOf(state, id);
  if (state.phase !== 'playing' || !t || !player.attempts.has(id)) return { result: 'invalid' };
  if (player.tried.has(id)) return { result: 'tried' };
  if (t.foundBy) return { result: 'taken' };
  const q = questionOf(state, t);
  const late = now - player.attempts.get(id) > QUIZ_MS + QUIZ_GRACE;
  if (!late && choice === q.answer) {
    t.foundBy = player.id;
    addPoint(player, now);
    if (state.treasures.every((x) => x.foundBy)) state.phase = 'ended';
    return { result: 'ok' };
  }
  player.tried.add(id); // one shot per gift; others can still take it
  return { result: 'wrong', answer: q.choices[q.answer], explain: q.explain, timeout: late || choice === null };
}

// Score high → low; on a tie whoever reached that score first ranks higher.
export function ranking(state) {
  return [...state.players.values()]
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || a.scoredAt - b.scoredAt)
    .map((p, i) => ({ rank: i + 1, id: p.id, name: p.name, score: p.score, shared: state.treasures.filter((t) => t.shared && t.foundBy === p.id).length }));
}

export function ticketTotals(state) {
  return [...state.players.values()]
    .filter((player) => state.phase === 'waiting' ? player.online : state.ticketParticipants.has(player.id))
    .map(({ id, name, score }) => ({ id, name, tickets: score }))
    .sort((a, b) => b.tickets - a.tickets || a.name.localeCompare(b.name, 'ko', { numeric: true }));
}

export function snapshot(state, now) {
  const players = [];
  for (const p of state.players.values()) if (p.online) players.push({ id: p.id, name: p.name, x: p.x, y: p.y ?? 0, z: p.z, ry: p.ry, air: !!p.air });
  return {
    phase: state.phase,
    remainingMs: remainingMs(state, now),
    openingRemainingMs: state.phase === 'opening' ? Math.max(0, state.openingEndsAt - now) : 0,
    players,
    found: state.treasures.filter((t) => t.foundBy).map((t) => t.id),
    treasureCount: state.treasures.length,
    pickupCount: state.pickupSpots?.length ?? 0,
    noteHunt: state.noteHunt,
    cards: leaderCards(state),
    sharedTicketCount: state.sharedTicketCount,
    questionCount: state.questions.length,
    // full list once it's over so every phone can find its own rank
    ranking: state.phase === 'ended' ? ranking(state) : ranking(state).slice(0, RANKING_SIZE),
  };
}
