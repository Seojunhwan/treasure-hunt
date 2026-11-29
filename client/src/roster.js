// Admin page for the roster: paste rows from a spreadsheet (tab separated), check the preview, save.
// The server validates everything again.
const token = new URLSearchParams(location.search).get('token') ?? '';
const $ = (id) => document.getElementById(id);
const COLS = ['name', 'unit', 'tmi', 'secret', 'item'];
let max = 72, dirty = false;

const api = (method, body) => fetch('/api/roster', {
  method, headers: { 'x-admin-token': token, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body),
}).then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }));

function message(text, kind = '') { $('msg').textContent = text; $('msg').className = kind; }

// one person per line; tabs from a spreadsheet copy, or commas if there are no tabs
function parse(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines[0]?.split(/\t|,/)[0].trim() === '이름') lines.shift();
  return lines.map((l) => {
    const cells = l.includes('\t') ? l.split('\t') : l.split(',');
    return Object.fromEntries(COLS.map((k, i) => [k, (cells[i] ?? '').trim()]));
  });
}
const toText = (list) => list.map((r) => COLS.map((k) => r[k] ?? '').join('\t')).join('\n');

function preview() {
  const list = parse($('paste').value);
  $('count').textContent = list.length + '명 · 최대 ' + max + '명';
  $('rows').replaceChildren(...list.map((r, i) => {
    const tr = document.createElement('tr');
    const cells = [String(i + 1), ...COLS.map((k) => r[k])];
    for (const [j, v] of cells.entries()) {
      const td = document.createElement('td');
      td.textContent = v || (j === 4 ? '(소속 + 초성으로 대신)' : '');
      if (!v && j === 4) td.className = 'fallback';
      tr.append(td);
    }
    return tr;
  }));
  return list;
}
$('paste').addEventListener('input', () => { dirty = true; preview(); message('저장하지 않은 변경이 있어요'); });

$('save').onclick = async () => {
  $('save').disabled = true;
  message('저장하는 중…');
  const { ok, data } = await api('PUT', { roster: preview() });
  $('save').disabled = false;
  if (!ok) return message(data.error ?? '저장하지 못했어요', 'err');
  $('paste').value = toText(data.roster);
  preview();
  dirty = false;
  message('저장했어요. ' + data.roster.length + '명의 선물이 시작과 함께 숨겨져요', 'ok');
};

addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
$('back').href = '/admin?token=' + encodeURIComponent(token);

const { ok, data } = await api('GET');
if (!ok) {
  $('error').textContent = (data.error ?? '불러오지 못했어요') + ' (서버 콘솔에 나온 관리자 주소에서 들어와 주세요)';
  $('error').hidden = false;
} else {
  max = data.max;
  $('paste').value = toText(data.roster);
  $('app').hidden = false;
  preview();
  if (data.phase === 'playing') message('게임 중에는 저장할 수 없어요. 끝난 뒤나 리셋한 뒤에 저장해 주세요', 'err');
}
