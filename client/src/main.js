import * as THREE from 'three';
import { createControls, isDesktop } from './game/controls.js';
import { createFollowCamera } from './game/camera.js';
import { buildWorld } from './game/world.js';
import { createAtmosphere } from './game/atmosphere.js';
import { createPost } from './game/post.js';
import { createRemotePlayers, makeLabel } from './game/players.js';
import { createAvatar, variantFor } from './game/avatar.js';
import { createTreasures } from './game/treasures.js';
import { createHint } from './game/hint.js';
import { createPostcards, CARD_W, CARD_H } from './game/postcard.js';
import { unlockAudio, play, startAmbient, isMuted, setMuted } from './game/audio.js';
import { createFx, createTrail } from './game/fx.js';
import { createProps } from './game/physics.js';
import { connect } from './net.js';
import { showBanner, goFullscreen } from './install.js';
import { mmss } from './format.js';
import { MOVE_SPEED, PLAYER_RADIUS, PICKUP_RADIUS, PICKUP_HEIGHT, HINT_SECONDS, JUMP_SPEED, ZOOM_SECONDS, POST_RADIUS, TICKET_MAX } from '../../shared/constants.js';
import { resolveCollision, clampToCircle, verticalStep, lineOfSight } from '../../shared/collision.js';
import { SPAWN, INTERIORS, POST_OFFICE } from '../../shared/map.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); // full retina res costs too much fps on mid-range phones
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const atmosphere = createAtmosphere(scene);
const worldLoaded = buildWorld(scene); // async: houses pop in as they load

// player is the position/rotation anchor; the model is attached once we know our id
const player = new THREE.Group();
player.visible = false;
scene.add(player);
let myAvatar = null;
const fx = createFx(scene);
const others = createRemotePlayers(scene, fx);
const treasures = createTreasures(scene, fx);
const postSign = makeLabel('산타 우체국');
postSign.position.set(POST_OFFICE.x, 3.2, POST_OFFICE.z + 1.8);
postSign.scale.set(2.4, 0.6, 1);
scene.add(postSign);
let stepCount = 0;
const props = createProps(scene, (strength) => play('bump', { volume: 0.25 + strength * 0.5, rate: 0.85 + Math.random() * 0.3 }));
let lastX = 0, lastZ = 0;
const myTrail = createTrail(fx, (speed) => {
  const running = speed > 3.5;
  if (running && stepCount++ % 2) return; // running: every other footprint, or it patters
  play('step' + ((Math.random() * 4) | 0), running ? { volume: 0.32, rate: 0.72 + Math.random() * 0.08 } : { volume: 0.26, rate: 0.92 + Math.random() * 0.1 });
});
let fp = 0; // 0 third person … 1 first person (inside houses)
const indoors = (x, z) => INTERIORS.some((b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2);

const view = createFollowCamera();
const post = createPost(renderer, scene, view.camera);
// postcards hide the gifts and the people: the picture shows the place, not the answer
const postcards = createPostcards(renderer, scene, (hidden) => {
  treasures.setVisible(!hidden); others.setVisible(!hidden); player.visible = !hidden && !!me;
});
let turnWheels = null;
worldLoaded.then((update) => { turnWheels = update; postcards.setReady(); drawCards(); });
// mouse-look only while actually playing; the guide and the post office need the cursor (guideEl/quiz are set up below)
const controls = createControls(renderer.domElement, () => !!me && !quiz && guideEl.hidden);
const freeMouse = () => { if (document.pointerLockElement) document.exitPointerLock(); };
if (isDesktop) document.body.classList.add('desktop'); // shows key hints (F, 1-5), hides phone-only copy
let me = null; // { id, name } once joined
let phase = 'waiting';
let camOverride = null; // dev: fixed camera for screenshots
let remaining = Infinity, countdown = 0;
const hint = createHint(document.getElementById('glow'));
addEventListener('pointerdown', unlockAudio);

// CSS sizes the canvas to the screen; we follow whatever size it ends up with. iOS fires
// resize before the rotation finishes, so watching the canvas itself is the reliable signal.
function resize() {
  const { clientWidth: w, clientHeight: h } = renderer.domElement;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  post.setSize(w, h);
  view.camera.aspect = w / h;
  view.camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(renderer.domElement);
resize();

const debug = new URLSearchParams(location.search).has('debug');
const fpsEl = document.getElementById('fps');
// debug: tap the fps badge to flip post-processing and compare on the phone
fpsEl.addEventListener('pointerdown', () => post.toggle());
let frames = 0, fpsAt = 0;
let prev = 0;
// rAF follows the screen (60/120/144/240Hz); render at most ~120 fps. Due time advances on a grid so a 144Hz
// screen still gets ~120 instead of halving to 72.
const FRAME_MS = 1000 / 120;
let due = 0;
renderer.setAnimationLoop((now) => {
  if (now < due - 1) return;
  due = Math.max(due + FRAME_MS, now);
  if (debug && ++frames && now - fpsAt > 1000) {
    fpsEl.textContent = `${Math.round((frames * 1000) / (now - fpsAt))} fps · ${others.count + (me ? 1 : 0)}명${post.enabled ? ' · FX' : ''}`;
    frames = 0; fpsAt = now;
  }
  const dt = Math.min((now - prev) / 1000, 0.1); // cap avoids a huge jump after the tab was backgrounded
  prev = now;
  const look = controls.takeLook();
  view.rotate(look.dx, look.dy);

  const m = me && phase !== 'ended' && !quiz ? controls.getMove() : { x: 0, y: 0 };
  myAvatar?.setSpeed(Math.hypot(m.x, m.y) * MOVE_SPEED);
  myAvatar?.update(dt);
  if (m.x || m.y) {
    // camera-relative: forward points from camera toward player on the ground plane
    const s = Math.sin(view.yaw), c = Math.cos(view.yaw);
    const vx = (-s * m.y + c * m.x) * MOVE_SPEED;
    const vz = (-c * m.y - s * m.x) * MOVE_SPEED;
    let p = resolveCollision(player.position.x + vx * dt, player.position.z + vz * dt, PLAYER_RADIUS, player.position.y);
    if (phase === 'waiting') p = clampToCircle(p.x, p.z, SPAWN);
    player.position.x = p.x;
    player.position.z = p.z;
    player.rotation.y = Math.atan2(-vx, -vz);
  }
  if (me) {
    if (jumpAsked && grounded && !quiz && phase !== 'ended') { vy = JUMP_SPEED; grounded = false; }
    jumpAsked = false;
    const v = verticalStep(player.position.x, player.position.z, player.position.y, vy, grounded, dt);
    player.position.y = v.y; vy = v.vy; grounded = v.grounded;
    myAvatar?.setAir(grounded ? null : vy > 0 ? 'jump' : 'fall');
  }
  others.update(dt);
  const pushers = others.pushers([]);
  if (me && dt > 0) pushers.push({ x: player.position.x, z: player.position.z, vx: (player.position.x - lastX) / dt, vz: (player.position.z - lastZ) / dt, r: 0.4 });
  lastX = player.position.x; lastZ = player.position.z;
  props.update(dt, pushers, player.position);
  treasures.update(now, dt, player.position.x, player.position.z);
  fx.update(dt);
  if (me) myTrail(player.position.x, player.position.y, player.position.z, player.rotation.y, grounded ? Math.hypot(m.x, m.y) * MOVE_SPEED : 0);
  const pos = player.position;
  const hunting = me && !quiz && (phase === 'playing' ? countdown <= 0 : phase === 'waiting'); // waiting: the practice gift
  const near = hunting ? treasures.nearest(pos.x, pos.z) : null;
  // show at PICKUP_RADIUS, keep showing a little past it (server allows PICKUP_TOLERANCE) so a moving thumb still lands
  const reach = pickBtn.hidden ? PICKUP_RADIUS : PICKUP_RADIUS + 0.4;
  const canPick = !!near && near.dist <= reach && Math.abs(near.y - pos.y) <= PICKUP_HEIGHT &&
    lineOfSight([pos.x, pos.y + 1.2, pos.z], [near.x, near.y + 0.4, near.z]);
  nearId = canPick ? near.id : null;
  atPost = !canPick && hunting && phase === 'playing' && Math.hypot(pos.x - POST_OFFICE.x, pos.z - POST_OFFICE.z) <= POST_RADIUS;
  const label = canPick ? '열기' : atPost ? '우체국' : '';
  if (pickLabel.textContent !== label) { pickLabel.textContent = label; pickBtn.hidden = !label; } // touch the DOM only on change
  // hot/cold: toward the gifts on my postcards
  const target = phase === 'playing' && remaining <= HINT_SECONDS * 1000 && !quiz ? treasures.nearest(pos.x, pos.z, new Set(cards.map((c) => c.id))) : null;
  hint.update(now, target ? target.dist : null);
  if (camOverride) { view.camera.position.set(...camOverride.pos); view.camera.lookAt(...camOverride.look); }
  else {
    fp += ((me && indoors(pos.x, pos.z) ? 1 : 0) - fp) * (1 - Math.exp(-dt * 5));
    const camDist = view.follow(player.position, dt, fp);
    if (myAvatar) myAvatar.root.visible = camDist > 0.9; // don't look at the inside of our own head
  }
  atmosphere.update(dt, view.camera);
  turnWheels?.(dt);
  postcards.flush();
  post.render(now);
});

const status = document.getElementById('status');
const debugNet = new URLSearchParams(location.search).has('debug');
function showStatus(connected) {
  status.classList.toggle('ok', connected);
  status.querySelector('.name').textContent = connected ? (me ? me.name : '연결됨') : '다시 연결하는 중…';
  status.querySelector('.net').textContent = debugNet && connected ? net.socket.io.engine.transport.name : '';
}
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }; // user text only via textContent
const hudTimer = $('timer');
const hudMsg = $('msg');
const countEl = $('countdown');
const PHASE_MSG = { waiting: '관리자가 시작하면 출발해요! 광장의 연습 선물을 F로 열어 보세요', playing: '', ended: '게임 종료!' };
hudMsg.textContent = PHASE_MSG.waiting;
let lastRanking = '';
const net = connect({
  onStatus: () => showStatus(net.socket.connected),
  onState: (state) => {
    if (state.phase !== phase) hudMsg.textContent = PHASE_MSG[state.phase];
    const wasCounting = countdown > 0;
    countdown = state.countdownMs;
    const n = Math.ceil(countdown / 1000);
    countEl.hidden = state.phase !== 'playing' || n <= 0;
    if (!countEl.hidden && countEl.textContent !== String(n)) { countEl.textContent = n; play('click'); }
    if (me && state.phase === 'playing' && countdown <= 0 && (wasCounting || phase === 'waiting')) { toast('출발! 엽서 속 장소를 찾아가요'); play('start'); }
    if (me && phase === 'waiting' && state.phase === 'playing') guide(false);
    if (state.phase === 'playing' && remaining > HINT_SECONDS * 1000 && state.remainingMs <= HINT_SECONDS * 1000) {
      toast('힌트 시작! 내 엽서 선물에 가까울수록 소리가 빨라져요', 'gold');
      play('hint');
    }
    const zoomed = remaining <= ZOOM_SECONDS * 1000;
    if (me && phase === 'playing' && state.phase === 'ended') play('end');
    const phaseChanged = phase !== state.phase;
    phase = state.phase;
    remaining = state.remainingMs;
    if (phase === 'playing' && !zoomed && remaining <= ZOOM_SECONDS * 1000) { toast('엽서가 가까이 확대됐어요!', 'gold'); drawCards(); }
    else if (phaseChanged) drawCards();
    guideBtn.hidden = !me || phase !== 'waiting';
    if (me && phase === 'waiting' && !guideShown) { guideShown = true; guide(true); }
    hudTimer.textContent = mmss(state.remainingMs);
    hudTimer.parentElement.parentElement.classList.toggle('urgent', state.phase === 'playing' && state.remainingMs <= 60_000);
    others.sync(state.players, me?.id);
    treasures.setFound(state.found);
    $('left').textContent = phase === 'playing' && state.treasureCount ? '남은 선물 ' + (state.treasureCount - state.found.length) + '개' : '';
    const key = phase + JSON.stringify(state.ranking);
    if (key !== lastRanking) { lastRanking = key; renderMini(state.ranking); }
    if (phase === 'ended' && me) showResult(state);
    else { resultEl.hidden = true; resultShown = false; }
    if (!rolling) renderWinners(state.winners);
  },
  onCorrect: ({ x, z }) => { player.position.x = x; player.position.z = z; },
  onFound: ({ playerId, treasureId, finder, owner }) => {
    if (playerId !== me?.id) { others.pickUp(playerId); treasures.collect(treasureId); play('pickup', { volume: 0.25, rate: 1.3 }); }
    const who = playerId === me?.id ? '내가' : finder + '님이';
    feed(owner ? (owner === me?.name ? who + ' 내 선물을 찾았어요!' : who + ' ' + owner + '님의 선물을 찾았어요') : who + ' 산타 선물을 찾았어요');
  },
  onTreasures: (list) => { treasures.setLayout(list.length ? list : [PRACTICE]); closeQuiz(); drawCards(); },
  onCards: (list) => { cards = list; drawCards(); },
  onStats: (s) => setStats(s),
  onDelivered: ({ finder }) => { toast(finder + '님이 내 선물을 찾아줬어요! 응모권 +1', 'gold'); play('pickup'); },
  onLottery: (msg) => roll(msg),
});

const pickBtn = $('pickup');
const pickLabel = pickBtn.querySelector('span');
const scoreEl = $('score');
const toastEl = $('toast');
let nearId = null, atPost = false, toastTimer = 0;
let vy = 0, grounded = true, jumpAsked = false; // vertical motion of my player
let myStats = { score: 0, found: 0, tickets: 0, helpers: [] };
function setStats(s) {
  myStats = s;
  scoreEl.querySelector('.pts').textContent = s.score;
  scoreEl.querySelector('.tk').textContent = s.tickets;
}
function toast(text, tone = '') {
  toastEl.textContent = text;
  toastEl.className = tone;
  toastEl.style.animation = 'none'; void toastEl.offsetWidth; toastEl.style.animation = ''; // replay the drop-in
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2000);
}
const noteEl = $('note');
let noteTimer = 0;
function note(title, body) {
  noteEl.querySelector('b').textContent = title;
  noteEl.querySelector('span').textContent = body;
  noteEl.hidden = false;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { noteEl.hidden = true; }, 4500);
}

// --- feed: what everyone finds, on every screen (there is no big screen) ---
const feedEl = $('feed');
function feed(text) {
  const li = el('li', '', text);
  feedEl.prepend(li);
  while (feedEl.children.length > 4) feedEl.lastElementChild.remove();
  setTimeout(() => li.classList.add('old'), 8000);
}
const miniEl = $('mini');
function renderMini(list) {
  miniEl.hidden = phase !== 'playing' || !list.length;
  miniEl.querySelector('ol').replaceChildren(...list.slice(0, 5).map((r) => {
    const li = el('li', r.id === me?.id ? 'me' : '');
    li.append(el('i', '', r.rank), el('span', '', r.name), el('b', '', r.score + '점'));
    return li;
  }));
}

// --- postcards: where the colleague gifts I'm after are hidden ---
let cards = []; // [{ id, stars, clue, zoom }]
const cardsEl = $('cards');
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
function drawCards() {
  cardsEl.hidden = !cards.length || phase !== 'playing';
  const allZoom = remaining <= ZOOM_SECONDS * 1000;
  cardsEl.replaceChildren(...cards.map((c) => {
    const canvas = el('canvas');
    canvas.width = CARD_W * 2; canvas.height = CARD_H * 2; // sharp on retina; drawImage scales to fit
    const spot = treasures.spot(c.id);
    if (spot) postcards.draw(canvas, spot, c.zoom || allZoom);
    const card = el('div', 'postcard');
    const top = el('div', 'top');
    top.append(el('span', 'stars', stars(c.stars)), el('span', 'zoom', c.zoom || allZoom ? '확대' : ''));
    card.append(canvas, top, el('p', 'clue', c.clue));
    return card;
  }));
}

// --- opening a gift: instant, the first one wins ---
const PRACTICE = { id: -1, x: SPAWN.x + 2.5, y: 0, z: SPAWN.z - 3, stars: 1 }; // waiting room: try F once before it counts
const foundEl = $('found');
let foundTimer = 0;
function showFound(gift, ticketCapped) {
  foundEl.querySelector('.who').textContent = gift.owner ? gift.owner + '님에게 온 선물이에요!' : '산타 선물을 찾았어요!';
  foundEl.querySelector('.tmi').textContent = gift.owner ? (gift.tmi ? '「' + gift.tmi + '」' : gift.owner + '님에게 연말 인사 한마디 건네 보세요!') : '누구나 찾을 수 있게 길가에 둔 선물이에요';
  foundEl.querySelector('.pts').textContent = stars(gift.stars) + '  +' + gift.points + '점 · ' + (ticketCapped ? '응모권은 최대 ' + TICKET_MAX + '장' : '응모권 +1');
  foundEl.hidden = false;
  foundEl.style.animation = 'none'; void foundEl.offsetWidth; foundEl.style.animation = '';
  clearTimeout(foundTimer);
  foundTimer = setTimeout(() => { foundEl.hidden = true; }, 3800);
}
function openGift() {
  if (quiz) return;
  if (atPost) return openPost();
  if (nearId === null) return;
  const id = nearId;
  if (id === PRACTICE.id) {
    treasures.collect(id); myAvatar?.pickUp(); play('pickup');
    toast('이렇게 F로 열면 바로 내 거예요!', 'gold');
    setTimeout(() => { if (phase === 'waiting') treasures.setLayout([PRACTICE]); }, 2500);
    return;
  }
  play('click');
  const before = myStats.tickets;
  net.socket.emit('treasure:open', { id, x: player.position.x, y: player.position.y, z: player.position.z }, (res) => {
    if (res.stats) setStats(res.stats);
    if (res.result === 'ok') { treasures.collect(id); myAvatar?.pickUp(); play('pickup'); showFound(res.gift, before >= TICKET_MAX); }
    else if (res.result === 'taken') { play('taken'); toast('앗, 한발 늦었어요'); }
    else if (res.result === 'mine') toast('내 선물이에요! 다른 사람이 찾아야 해요. 알려줘도 돼요');
    else if (res.result === 'far') toast('조금 더 가까이 가세요');
  });
}

// --- Santa's post office: a colleague quiz that upgrades one postcard ---
const quizEl = $('quiz');
const quizQ = quizEl.querySelector('.q');
const quizChoices = quizEl.querySelector('.choices');
let quiz = null; // { mode: 'quiz' | 'reward', answered }
function showQuizCard(text, buttons, cls) {
  quizQ.textContent = text;
  quizChoices.replaceChildren(...buttons);
  quizChoices.className = 'choices ' + cls;
  quizEl.hidden = false;
  pickBtn.hidden = true; pickLabel.textContent = '';
  freeMouse(); // answers are clicked as well as keyed
}
function openPost() {
  play('click');
  net.socket.emit('post:open', (res) => {
    if (res.result === 'quiz') {
      quiz = { mode: 'quiz', answered: false };
      showQuizCard(res.question, res.choices.map((c, i) => {
        const b = el('button');
        b.type = 'button';
        b.append(el('kbd', '', i + 1), c);
        b.addEventListener('click', () => answer(i, b));
        return b;
      }), 'n' + res.choices.length);
    } else if (res.result === 'reward') showReward();
    else if (res.result === 'cooldown') toast('우체국은 ' + Math.ceil(res.waitMs / 1000) + '초 뒤에 다시 열려요');
    else if (res.result === 'empty') toast('아직 준비된 퀴즈가 없어요');
    else if (res.result === 'far') toast('우체국 앞으로 조금 더 가세요');
  });
}
function answer(choice, btn) {
  if (!quiz || quiz.mode !== 'quiz' || quiz.answered) return;
  quiz.answered = true;
  btn?.classList.add('picked');
  net.socket.emit('post:answer', { choice }, (res) => {
    if (res.result === 'ok') { play('pickup'); showReward(); return; }
    closeQuiz();
    if (res.result === 'wrong') { play('taken'); note('아쉽게 틀렸어요', '정답은 「' + res.answer + '」 · 30초 뒤에 다시 도전할 수 있어요'); }
  });
}
function showReward() {
  quiz = { mode: 'reward' };
  const allZoom = remaining <= ZOOM_SECONDS * 1000;
  showQuizCard('정답! 엽서 한 장을 골라 주세요', cards.map((c) => {
    const row = el('div', 'reward');
    row.append(el('span', 'stars', stars(c.stars)), el('span', 'clue', c.clue));
    for (const [action, text] of [['zoom', '확대해서 보기'], ['swap', '새 엽서로 바꾸기']]) {
      const b = el('button', action, text);
      b.type = 'button';
      b.disabled = action === 'zoom' && (c.zoom || allZoom);
      b.addEventListener('click', () => net.socket.emit('post:reward', { id: c.id, action }, (res) => {
        closeQuiz();
        if (res.result === 'ok') toast(action === 'zoom' ? '엽서를 확대했어요' : '새 엽서를 받았어요', 'gold');
      }));
      row.append(b);
    }
    return row;
  }), 'rewards');
}
function closeQuiz() {
  quiz = null;
  quizEl.hidden = true;
}
quizEl.querySelector('.close').addEventListener('click', closeQuiz);

// keyboard: F opens the gift in reach (or the post office), 1-4 picks an answer, Esc closes cards
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.repeat) return;
  if (!guideEl.hidden) { if (e.code === 'Escape' || e.code === 'Enter') guide(false); return; }
  if (quiz) {
    if (e.code === 'Escape') return closeQuiz();
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    const btn = quiz.mode === 'quiz' && n && quizChoices.children[n - 1];
    if (btn) answer(n - 1, btn);
  } else if (e.code === 'KeyF') openGift();
  else if (e.code === 'Space') { e.preventDefault(); jumpAsked = true; }
});
// phones: the jump button (pointerdown so it works while the other thumb steers)
const jumpBtn = $('jump');
jumpBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); jumpAsked = true; });
// pointerdown, not click: iOS drops clicks while another finger is on the joystick
pickBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  openGift();
});

// how-to-play card: opens once on joining before the start, reopens from the button while waiting
const guideEl = $('guide');
const guideBtn = $('guide-btn');
let guideShown = false;
function guide(open) {
  guideEl.hidden = !open;
  if (open) freeMouse();
  if (!open) document.activeElement?.blur(); // so Enter doesn't re-press the button that opened it
}
guideEl.querySelector('.close').addEventListener('click', () => {
  guide(false);
  if (isDesktop && me) renderer.domElement.requestPointerLock()?.catch?.(() => {}); // the click that closes the card starts mouse-look
});
guideBtn.addEventListener('click', () => guide(true));

// --- results on every screen: my record, podium, full ranking, the lottery ---
const resultEl = $('result');
let resultShown = false;
function showResult(state) {
  const list = state.ranking;
  const mine = list.find((r) => r.id === me.id);
  resultEl.querySelector('.rank').textContent = mine ? mine.rank + '위' : '';
  resultEl.querySelector('.line').textContent = (mine ? mine.score + '점 · ' : '') + '선물 ' + myStats.found + '개 · 응모권 ' + myStats.tickets + '장';
  resultEl.querySelector('.helpers').textContent = myStats.helpers.length ? '내 선물을 찾아준 사람: ' + myStats.helpers.join(', ') : '';
  const podium = resultEl.querySelector('.podium');
  podium.replaceChildren(...[list[1], list[0], list[2]].filter(Boolean).map((r) => {
    const d = el('div', 'place p' + r.rank);
    d.append(el('div', 'r', r.rank), el('div', 'n', r.name), el('div', 's', r.score + '점'));
    return d;
  }));
  if (!list.length) podium.replaceChildren(el('p', 'none', '이번엔 아무도 선물을 찾지 못했어요'));
  resultEl.querySelector('.rest').replaceChildren(...list.slice(3).map((r) => {
    const li = el('li', r.id === me.id ? 'me' : '');
    li.append(el('i', '', r.rank), el('span', '', r.name), el('b', '', r.score + '점'));
    return li;
  }));
  if (!resultShown) { resultShown = true; resultEl.hidden = false; freeMouse(); }
}
const wheelEl = resultEl.querySelector('.wheel');
const winnersEl = resultEl.querySelector('.winners');
let rolling = false;
function renderWinners(list) {
  winnersEl.replaceChildren(...list.map((w, i) => el('li', w.id === me?.id ? 'me' : '', (i + 1) + '번째 당첨: ' + w.name)));
}
// the same roulette runs on every laptop at once: names flick by, slow down, land on the winner
function roll({ winner, entrants }) {
  rolling = true;
  wheelEl.classList.remove('win');
  let i = 0, delay = 50;
  const step = () => {
    wheelEl.textContent = entrants[i++ % entrants.length];
    play('click', { volume: 0.4 });
    delay *= 1.12;
    if (delay < 420) return setTimeout(step, delay);
    wheelEl.textContent = winner.name;
    wheelEl.classList.add('win');
    play('pickup');
    if (winner.id === me?.id) toast('축하해요! 경품 당첨!', 'gold');
    rolling = false;
  };
  step();
}

const muteBtn = $('mute');
const showMute = () => { muteBtn.classList.toggle('muted', isMuted()); muteBtn.setAttribute('aria-label', isMuted() ? '소리 켜기' : '소리 끄기'); };
muteBtn.addEventListener('click', () => { unlockAudio(); setMuted(!isMuted()); showMute(); });
showMute();
// returning players skip the join form, so the first click anywhere starts the music
addEventListener('pointerdown', () => { if (me) startAmbient(); });

function enter(res) {
  me = { id: res.id, name: res.name };
  treasures.setLayout(res.treasures?.length ? res.treasures : [PRACTICE]);
  cards = res.cards ?? [];
  drawCards();
  if (!myAvatar) { myAvatar = createAvatar(variantFor(res.id)); player.add(myAvatar.root); }
  setStats(res.stats);
  scoreEl.hidden = false;
  if (res.guest) note('명단에 없는 이름이에요', '손님으로 참가해요. 내 선물은 없지만 선물을 찾고 추첨도 받을 수 있어요');
  player.position.set(res.x, res.y ?? 0, res.z);
  player.visible = true;
  joinForm.hidden = true;
  document.body.classList.remove('lobby');
  showStatus(net.socket.connected);
  net.startSending(() => ({ x: player.position.x, y: player.position.y, z: player.position.z, ry: player.rotation.y, air: !grounded }));
}

const joinForm = $('join');
const nameInput = $('name');
const joinError = $('join-error');
// roster names as suggestions, so people type the exact name their gift is under
fetch('/api/names').then((r) => r.json()).then((names) => {
  $('names').replaceChildren(...names.map((n) => Object.assign(document.createElement('option'), { value: n })));
}).catch(() => {});
nameInput.addEventListener('blur', () => scrollTo(0, 0)); // iOS keyboard can leave the page shifted
joinForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  // desktop stays windowed: Esc (which frees the mouse-look cursor) would also drop the browser out of fullscreen
  if (!isDesktop) goFullscreen(); // needs the tap, so before any await
  unlockAudio();
  startAmbient();
  nameInput.blur();
  joinError.textContent = '';
  const res = await net.join(nameInput.value);
  if (res.error) joinError.textContent = res.error;
  else enter(res);
});

// Returning player (refresh): skip the form.
const saved = net.savedName();
if (saved) net.join(saved).then((res) => (res.error ? (joinForm.hidden = false) : enter(res)));
else joinForm.hidden = false;
showBanner();

if (import.meta.env.DEV) window.__game = { props, renderer, scene, player, view, others, treasures, postcards, get cards() { return cards; }, setRemaining: (ms) => { remaining = ms; }, setCam: (c) => { camOverride = c; } }; // lets browser automation read state
