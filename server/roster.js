import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NAME_MAX, SANTA_GIFTS } from '../shared/constants.js';
import { TREASURE_SPOTS } from '../shared/map.js';

// Participants and their survey answers. Each name gets a gift hidden in the village.
const FILE = fileURLToPath(new URL('../data/roster.json', import.meta.url));
export const MAX_ROSTER = TREASURE_SPOTS.length - SANTA_GIFTS; // one hiding spot per person
const FIELDS = { unit: 30, tmi: 80, secret: 80, item: 40 }; // max length; all optional
const str = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');

// Admin input crosses a trust boundary: check everything, return { list } or { error }.
export function validateRoster(input) {
  if (!Array.isArray(input)) return { error: '명단 형식이 올바르지 않아요' };
  if (input.length > MAX_ROSTER) return { error: `명단은 최대 ${MAX_ROSTER}명까지예요 (숨길 자리 수)` };
  const list = [];
  for (const [i, raw] of input.entries()) {
    const name = str(raw?.name);
    if ([...name].length < 1 || [...name].length > NAME_MAX) return { error: `${i + 1}번: 이름은 1~${NAME_MAX}자로 적어주세요` };
    const entry = { name };
    for (const [k, max] of Object.entries(FIELDS)) {
      entry[k] = str(raw[k] ?? '');
      if (entry[k].length > max) return { error: `${i + 1}번(${name}): ${max}자 이내로 줄여주세요` };
    }
    list.push(entry);
  }
  const seen = new Set();
  for (const { name } of list) {
    if (seen.has(name)) return { error: `이름이 겹쳐요: ${name} (동명이인은 뒤에 숫자나 소속을 붙여주세요)` };
    seen.add(name);
  }
  return { list };
}

export function loadRoster() {
  if (!existsSync(FILE)) return [];
  const res = validateRoster(JSON.parse(readFileSync(FILE, 'utf8')));
  if (res.error) throw new Error(`${FILE}: ${res.error}`);
  return res.list;
}

// write-then-rename so a crash mid-save never leaves a half-written file
export function saveRoster(list) {
  writeFileSync(FILE + '.tmp', JSON.stringify(list, null, 2) + '\n');
  renameSync(FILE + '.tmp', FILE);
}
