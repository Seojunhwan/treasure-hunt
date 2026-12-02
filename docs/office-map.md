# 채널클랜 사무실 맵

업무석과 오른쪽 복도를 배치한 현재 맵이다. 기존 Kenney Furniture Kit(CC0)의 책상, 의자, 모니터, 키보드와 화분을 사용한다.

- 위에서 내려다보면 왼쪽 2×4석과 오른쪽 2×3석이 한 세트이며, 세로로 네 세트가 있다. 전체 56석이다.
- [좌석 배정](../shared/maps/office-seats.js)은 사무실 안쪽에서 입구 방향으로 읽는다. 한 줄은 왼쪽 4석과 오른쪽 3석으로 구성한다. 배정된 39석 중 wangmin.j 자리를 뺀 38석은 모니터 위에 닉네임이 표시된다. 좌석 데이터에 세 번째 값(대화창 제목)이 있는 wangmin.j 자리는 이름표 없이 이삿짐 상자만 둔다.
- 사무실 남쪽 벽에서 정수기 쪽으로 치우친 반투명 미닫이문을 통과하면 길이 5m, 폭 6.6m의 통로가 라운지 입구 중앙으로 이어진다. 웜화이트 벽·천장과 밝은 베이지 바닥을 연한 민트빛 LED 띠 3줄이 감싼다. 띠는 진행 방향에 직각으로 1.25m 간격을 두고 놓여 있다.
- 라운지의 바닥 면적은 사무실의 1.5배다. 게임 좌표 기준 사무실은 약 41 × 53m, 라운지는 약 50 × 65m다. 통로 정면에 거울 기둥, 왼쪽에 8인용 식탁, 오른쪽에 카페(간판 KAFE)가 있다. 중앙으로는 사방에서 계단을 내려갈 수 있고 안쪽 매점(간판 K-MART)은 현수막 벽 양옆으로 이어진다. [라운지 구상](../라운지.md)
- 오른쪽 벽의 반투명 화장실 문은 닫혀 있다.
- 사무실 북쪽·서쪽 벽과 라운지 동쪽 긴 벽은 허리 높이 벽 위에 통유리를 끼웠다. 보이는 모습만 바뀌고 충돌 박스는 원래 벽 그대로다. 창밖은 약 60m 아래 눈 덮인 동네와 수평선의 빌딩이 보이는 밤 풍경이고, 눈은 건물 밖에만 내린다(`client/src/game/office-night.js`, `atmosphere.js`).
- 크리스마스 장식(입구·라운지 큰 트리, 책상열 끝 작은 트리, 리스, 전구 줄, 선물, 양말, 눈사람)은 `XMAS_DECOR`에 모여 있다. 모두 충돌이 없고, 쪽지 자리에서 0.6m 이상 떨어져 있는지 맵 테스트가 확인한다. 라운지 큰 트리(`lounge.xmasTree`)에는 사탕 지팡이가 걸려 있다.
- 현재 회차에는 사무실과 라운지에 공유 쪽지 20장과 라운지 식탁의 개인 쪽지 1장이 등장한다. [응모권 배치와 획득 조건](../보물찾기.md)

## 리더 NPC 위치

**zinga.k**는 입장 대기 구역에서 보이는 오른쪽 복도에 있다. Kenney 모델의 원래 비율을 유지하고 플레이어의 1.5배로 표시한다. [참가자 코드](../client/src/main.js)의 `leader`에서 위치와 대사를, `LEADER_SCALE`에서 크기를 조정한다. 대화와 상호작용 거리는 개발 서버의 실제 게임 `/`에서 확인한다.

**cdragon.cd**는 본인 책상 뒤에 통로를 바라보고 서 있다. 게임 중 처음 말을 건 참가자에게 개인 응모권 1장을 준다. 위치는 `shared/maps/office.js`에서 좌석 배정에 맞춰 계산한다.

## 살펴볼 수 있는 사물

책상 말고도 정수기, 냉장고 두 대, 라운지 거울, 컵 반납대 두 곳, 커피머신, 블렌더, 라운지 트리, 입구 트리, 통로 가운데로 밀려난 raiz.kim의 의자를 살펴볼 수 있다. 위치와 평소 문구, 크리스마스 라떼 힌트 사슬(`LATTE_CHAIN`)은 `shared/maps/office-objects.js` 한 곳에 있다. 리더 미션의 글자 카드(zinga.k·eddy.growth·scott.an 책상)와 정답 사물은 서버의 `LEADER_MISSION`(`server/game.js`)에서 정하고, 글자는 출발한 뒤 서버가 보내 책상 위에 그린다.

### 크리스마스 장식

- 트리·리스·양말·선물 더미는 `shared/maps/office.js`와 `lounge.js`의 `xmasItem` 배치다.
- 통유리 벽 위 전구 줄(두 묶음이 번갈아 반짝임), 복도 위를 가로지르는 가랜드와 오너먼트, 파티션 윗선 가랜드는 `client/src/game/xmas-extras.js`에서 그린다. 충돌은 없다.
- 리더 NPC(zinga.k, cdragon.cd)는 산타 모자를 쓴다(`createAvatar`의 `hat` 옵션).

### 책상 디테일

- raiz.kim 의자는 책상 중심에서 3.9(맵 좌표) 떨어진 뒤 통로 가운데에 있다(`office.js`의 `PUSHED_CHAIR_SEAT`). 이동은 계속 막고 양옆으로 지나갈 수 있다.
- huni.combo·teemo.captain 책상의 파티션 위에서 큰 잎이 자라 앉은 자리 머리 위까지 아치처럼 넘어온다(`LEAF_SCREENS`, 충돌 없음). 맞은편·대각선 자리 시선은 `/office.html?view=leaf-teemo`, `leaf-huni`, `leaf-huni-xia`로 확인한다.

## 배치 바꾸기

- `shared/map.js`는 기본 게임 맵으로 `shared/maps/office.js`를 사용한다.
- `shared/maps/office.js`에서 업무석, 벽과 문, 바닥 소품, 라운지, 보물 위치를 정한다. `OFFICE_LAYOUT`은 모델을 그릴 때 쓰는 배치다. 게임에서 쓰는 위치와 충돌에는 같은 1.2 배율을 적용한다. NPC 위치와 상호작용 거리는 확대 후 게임 좌표를 기준으로 정한다.
- `client/src/game/office-world.js`가 기본 사무실을 그린다. 카펫과 사인, 책상 소품, 바닥 가구와 가전은 같은 디렉터리의 `office-decor.js`, `office-desk-details.js`, `office-fixtures.js`에 있다.
- 라운지의 계단·가구·보물 위치는 `shared/maps/lounge.js`, 거울·현수막·사인은 `client/src/game/lounge-decor.js`에 있다.
- 겨울 마을을 게임의 활성 맵으로 선택하려면 `shared/map.js`의 export를 `./maps/winter.js`로 바꾼다.
- `npm run dev`로 실행하면 맵이나 서버 파일을 수정할 때 서버가 다시 시작되고 진행 중인 개발용 회차가 초기화된다.

## 둘러보기

개발 서버의 `/office.html`에서 현재 사무실을 본다. `?view=passage`로 LED 통로 안쪽을 보고, `?view=mirror`로 기둥 거울의 반사를 확인할 수 있다. `?view=lounge`, `?view=desks`, `?view=entry`, `?view=window`(창가)로 다른 구역을 바로 열 수 있다. **보물 위치 보기**에는 초기 배치 후보 80곳이 표시된다. 응모권 쪽지 배치는 실제 게임에서 회차를 시작해 확인한다.

별도로 사무실 화면만 실행하려면 프로젝트 루트에서 `python3 scripts/preview-office.py`를 실행하고 `http://127.0.0.1:8766/office.html`을 연다. 이 경우 Three.js를 CDN에서 불러오므로 인터넷 연결이 필요하다.

`office-floorplan.svg`는 초기 콘셉트의 배치도다.
