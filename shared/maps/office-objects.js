import { OFFICE_LAYOUT, OFFICE_SCALE } from './office.js';

// Things besides desks that players can 살펴보기. `line` is the everyday text; missions on the
// server may answer differently. The point sits just in front of the object so line of sight reaches it.
const { waterDispenser, furniture } = OFFICE_LAYOUT;
const at = (x, y, z) => ({ x: x * OFFICE_SCALE, y: y * OFFICE_SCALE, z: z * OFFICE_SCALE });
const model = (name) => furniture.find((item) => item.name === name);
const cafeFridge = model('kitchenFridge');
const shopFridge = model('kitchenFridgeLarge');

export const OFFICE_OBJECTS = [
  {
    id: 'water-dispenser', kind: 'water', name: '정수기', reach: 2.4,
    ...at(waterDispenser.x - waterDispenser.w / 2 - 0.08, 1.05, waterDispenser.z),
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
];
