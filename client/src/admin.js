import { io } from 'socket.io-client';
import QRCode from 'qrcode';
import { mmss } from './format.js';

const $ = (id) => document.getElementById(id);
const PHASE = { waiting: '입장 중 · 곧 시작해요', playing: '선물을 찾는 중', ended: '게임 종료' };
const token = new URLSearchParams(location.search).get('token');
const socket = io();

function fail(msg) {
  $('error').textContent = msg;
  $('error').hidden = false;
  $('app').hidden = true;
}

socket.on('connect', () => {
  socket.emit('admin:auth', token, (res) => {
    if (res.error) return fail(res.error + ' (서버 콘솔에 출력된 관리자 주소로 접속하세요)');
    $('error').hidden = true;
    $('app').hidden = false;
    showJoinUrl(res.joinUrl);
    $('qlink').href = '/admin/questions?token=' + encodeURIComponent(token);
    $('rlink').href = '/admin/roster?token=' + encodeURIComponent(token);
    rosterNames = res.roster;
  });
});
socket.on('admin:url', showJoinUrl);
socket.on('admin:roster', (names) => { rosterNames = names; });

let joinUrl = '';
function showJoinUrl(url) {
  joinUrl = url;
  $('url').textContent = url;
  QRCode.toString(url, { type: 'svg', margin: 0, color: { dark: '#2b1d14', light: '#fbf3e2' } }).then((svg) => { $('qr').innerHTML = svg; }); // svg is generated locally, not user input
}

// the laptop sees localhost, players come through the company proxy: let the host fix the address
function editUrl(open) {
  $('url-form').hidden = !open;
  $('url-edit').hidden = open;
  $('url-error').textContent = '';
  if (open) { $('url-input').value = joinUrl; $('url-input').focus(); }
}
$('url-edit').onclick = () => editUrl(true);
$('url-cancel').onclick = () => editUrl(false);
$('url-form').onsubmit = (e) => {
  e.preventDefault();
  socket.emit('admin:url', $('url-input').value, (res) => {
    if (res.error) $('url-error').textContent = res.error;
    else editUrl(false);
  });
};
socket.on('disconnect', () => { $('phase').textContent = '서버 연결이 끊겼어요. 다시 연결하는 중…'; $('phase').className = 'ribbon'; });

let lastRanking = '';
let rosterNames = [];
// names are user input: build with textContent, never innerHTML
function el(tag, cls, text) {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
const row = (r) => {
  const li = el('li', '');
  li.append(el('span', 'r' + (r.rank <= 3 ? ' m' + r.rank : ''), r.rank), el('span', 'n', r.name), el('span', 's', `${r.score}점`));
  return li;
};
function renderRanking(list, ended) {
  $('rank').replaceChildren(...list.map(row));
  $('final').hidden = !ended;
  if (!ended) return;
  // podium order on screen: 2nd, 1st, 3rd
  $('podium').replaceChildren(...[list[1], list[0], list[2]].filter(Boolean).map((r) => {
    const d = el('div', 'place p' + r.rank);
    d.append(el('div', 'r m' + r.rank, r.rank), el('div', 'n', r.name), el('div', 's', `${r.score}점 · 선물 ${r.found}개`));
    return d;
  }));
  $('rest').replaceChildren(...list.slice(3).map(row));
  if (!list.length) $('podium').replaceChildren(el('div', 'n', '아무도 선물을 찾지 못했어요'));
}

socket.on('world:state', (s) => {
  $('timer').textContent = mmss(s.remainingMs);
  $('phase').textContent = PHASE[s.phase];
  $('phase').className = 'ribbon ' + s.phase;
  $('sign').classList.toggle('urgent', s.phase === 'playing' && s.remainingMs <= 60_000);
  $('count').textContent = `${s.players.length}명 접속 중`;
  $('start').disabled = s.phase !== 'waiting';
  $('qcount').textContent = s.rosterCount
    ? `명단 ${s.rosterCount}명 · 선물 ${s.giftCount}개를 숨겨요 (동료 선물 ${s.rosterCount} + 산타 선물 ${s.giftCount - s.rosterCount})`
    : '명단이 비어 있어요. 산타 선물만 숨겨요 (명단 관리에서 붙여 넣기)';
  $('qcount').classList.toggle('warn', !s.rosterCount);
  // who on the roster hasn't joined yet: call them over before pressing start
  const online = new Set(s.players.map((p) => p.name));
  const missing = rosterNames.filter((n) => !online.has(n));
  $('missing').textContent = s.phase !== 'ended' && missing.length ? `아직 안 들어온 사람 ${missing.length}명: ${missing.join(', ')}` : '';
  $('left').textContent = s.treasureCount ? `남은 선물 ${s.treasureCount - s.found.length} / ${s.treasureCount}` : `선물 ${s.giftCount}개가 시작과 함께 숨겨져요`;
  $('empty').hidden = s.ranking.length > 0;
  $('draw').textContent = `추첨하기 (${s.winners.length}/3)`;
  $('draw').disabled = s.winners.length >= 3;
  $('winners').replaceChildren(...s.winners.map((w, i) => el('li', '', `${i + 1}번째 당첨: ${w.name} (응모권 ${w.tickets}장)`)));
  const key = s.phase + JSON.stringify(s.ranking);
  if (key !== lastRanking) { lastRanking = key; renderRanking(s.ranking, s.phase === 'ended'); }
});

$('start').onclick = () => socket.emit('admin:start', (res) => { if (res?.error) alert(res.error); });
// one prize per press; every player's screen runs the roulette at the same moment
$('draw').onclick = () => socket.emit('admin:draw', (res) => { if (res?.error) alert(res.error); });
$('reset').onclick = $('reset2').onclick = () => {
  if (confirm('점수·응모권·추첨 결과와 타이머를 초기화하고 모두 스폰 광장으로 돌려보낼까요?')) socket.emit('admin:reset');
};
