import { test, expect } from 'vitest';
import { sentenceLines } from '../client/src/game/linebreak.js';

test('sentenceLines breaks between sentences, never inside quotes, leaves short lines alone', () => {
  expect(sentenceLines('짧은 문장. 둘.')).toBe('짧은 문장. 둘.');
  expect(sentenceLines('송년회에 와줘서 고마워요. 제 선물로 응모권 한 장 받아 가요!')).toBe('송년회에 와줘서 고마워요.\n제 선물로 응모권 한 장 받아 가요!');
  expect(sentenceLines("모니터에 포스트잇이 붙어 있다. '잠깐 굿딜 다녀옴. 생각보다 김.' 그리고 하나 더.", 10))
    .toBe("모니터에 포스트잇이 붙어 있다.\n'잠깐 굿딜 다녀옴. 생각보다 김.'\n그리고 하나 더.");
  expect(sentenceLines('메모가 있다. “사무실의 모든 자리를 둘러보고 다시 와요.” (3/56)', 10))
    .toBe('메모가 있다.\n“사무실의 모든 자리를 둘러보고 다시 와요.”\n(3/56)');
  expect(sentenceLines('위이잉— 크리스마스 라떼 완성! 컵 홀더에 응모권이 끼워져 있다.', 10))
    .toBe('위이잉— 크리스마스 라떼 완성!\n컵 홀더에 응모권이 끼워져 있다.');
});
