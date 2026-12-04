import { OFFICE_LAYOUT, OFFICE_SCALE } from './office.js';

// Things besides desks that players can 살펴보기. `line` is the everyday text; missions on the
// server may answer differently. The point sits just in front of the object so line of sight reaches it.
const { waterDispenser, furniture, lounge } = OFFICE_LAYOUT;
const at = (x, y, z) => ({ x: x * OFFICE_SCALE, y: y * OFFICE_SCALE, z: z * OFFICE_SCALE });
const model = (name) => furniture.find((item) => item.name === name);
const cafeFridge = model('kitchenFridge');
const shopFridge = model('kitchenFridgeLarge');
const coffee = model('kitchenCoffeeMachine');
const blender = furniture.filter((item) => item.name === 'kitchenBlender').at(-1);
const pushedChair = furniture.find((item) => item.pushed);
const entranceTree = furniture.find((item) => item.name === 'tree-decorated' && item.pack === 'holiday-kit' && item.h < 3);
const { mirrorPillar: pillar, xmasTree, cafeService } = lounge;

export const OFFICE_OBJECTS = [
  {
    id: 'water-dispenser', kind: 'water', name: '정수기', reach: 2.4,
    ...at(waterDispenser.x, 1.05, waterDispenser.z + waterDispenser.d / 2 + 0.08),
    line: '물통 안에서 기포가 보글보글 올라온다. 종이컵이 딱 한 개 남아 있다.',
  },
  {
    id: 'cafe-fridge', kind: 'fridge', name: '냉장고', reach: 2.4,
    ...at(cafeFridge.x + cafeFridge.w / 2 + 0.08, 1.05, cafeFridge.z),
    line: '맨 위 칸에 이름을 써 붙인 푸딩이 있다. 건드리지 않기로 했다.',
  },
  {
    id: 'shop-fridge', kind: 'fridge', name: '냉장고', reach: 2.4,
    ...at(shopFridge.x, 1.05, shopFridge.z - shopFridge.d / 2 - 0.08),
    line: '음료가 종류별로 줄 맞춰 서 있다. 오늘은 탄산수가 인기다.',
  },
  {
    id: 'lounge-mirror', kind: 'mirror', name: '거울', reach: 2.6,
    ...at(pillar.x, 1.5, pillar.z - pillar.d / 2 - 0.08),
    line: '거울 속 내가 오늘따라 피곤해 보인다. 그래도 머리는 괜찮다.',
  },
  ...cafeService.map(({ cups }, i) => ({
    id: `cup-return-${i + 1}`, kind: 'cups', name: '컵 반납대', reach: 2.4,
    ...at(cups.x + cups.w / 2 + 0.08, cups.h + 0.15, cups.z),
    line: '다 마신 컵은 여기로. 오늘도 누군가 컵을 반만 비우고 갔다.',
  })),
  {
    id: 'cafe-blender', kind: 'blender', name: '블렌더', reach: 2.4,
    ...at(blender.x + blender.w / 2 + 0.1, blender.y + 0.25, blender.z),
    line: '블렌더 안에 얼음이 반쯤 남아 있다. 누군가 스무디를 만들다 말았다.',
  },
  {
    id: 'coffee-machine', kind: 'coffee', name: '커피머신', reach: 2.4,
    ...at(coffee.x + coffee.w / 2 + 0.1, coffee.y + 0.25, coffee.z),
    line: '원두 향이 좋다. 레시피 없이 누르기엔 버튼이 너무 많다.',
  },
  {
    id: 'raiz-chair', kind: 'chair', name: '의자', reach: 2.4,
    ...at(pushedChair.x, pushedChair.h + 0.1, pushedChair.z),
    line: '의자가 통로 한가운데까지 밀려나 있다. 라이즈가 급하게 회의에 갔나 보다.',
  },
  {
    id: 'lounge-tree', kind: 'lounge-tree', name: '라운지 트리', reach: 3.4,
    ...at(xmasTree.x, xmasTree.y + 1.3, xmasTree.z),
    line: '사탕 지팡이가 주렁주렁 걸려 있다. 꼭대기 별은 누가 달았을까.',
  },
  {
    id: 'entrance-tree', kind: 'tree', name: '입구 트리', reach: 2.6,
    ...at(entranceTree.x, 1.0, entranceTree.z),
    line: '꼭대기 별이 살짝 기울어 있다. 아무도 고칠 생각이 없어 보인다.',
  },
];

// 크리스마스 라떼 힌트 사슬. 차례대로 살펴보면 다음 단계로 가고, 마지막(커피머신)에서 개인 응모권 1장.
// `at`은 사물의 kind나 책상 id. 리더 미션 사물과 역할이 있는 책상은 쓰지 않는다.
export const LATTE_CHAIN = [
  { at: 'mirror', text: "거울 속 내가 오늘따라 피곤해 보인다. 거울 모서리에 쪽지가 끼워져 있다. '크리스마스 라떼 레시피 — 첫 재료, 컵은 다 마신 컵이 모이는 곳에.'" },
  { at: 'cups', text: "반납된 컵 사이에 깨끗한 머그컵 하나가 숨어 있다. 컵 바닥에 글씨가 있다. '원두는 baekseol.gi가 스피커 뒤에 숨겨 뒀어요.'" },
  { at: 'baekseol.gi', text: "스피커 뒤에서 원두 봉지를 찾았다. 봉지에 메모가 붙어 있다. '달콤한 건 라운지 트리에 걸려 있어요.'" },
  { at: 'lounge-tree', text: '트리에 걸린 사탕 지팡이 하나를 슬쩍 뺐다. 컵, 원두, 사탕까지 다 모았다. 이제 KAFE로!' },
  { at: 'coffee', text: '위이잉— 크리스마스 라떼 완성! 컵 홀더에 응모권이 끼워져 있다.' },
];
export const LATTE_DONE = '라떼는 한 잔이면 충분하다. 오늘 밤 잠은 자야 하니까.';
