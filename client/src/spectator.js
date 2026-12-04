import * as THREE from 'three';
import { io } from 'socket.io-client';
import { FLOOR, LOUNGE, OFFICE_LAYOUT, OFFICE_SCALE, SPAWN } from '../../shared/map.js';
import { mmss } from './format.js';
import { createAtmosphere } from './game/atmosphere.js';
import { createFx } from './game/fx.js';
import { createRemotePlayers } from './game/players.js';
import { createClipRecording } from './game/clip-recording.js';
import { buildWorld } from './game/world.js';

const status = document.getElementById('status');
const hud = document.getElementById('hud');
const controls = document.getElementById('cameras');
const count = document.getElementById('count');
const time = document.getElementById('time');
const token = new URLSearchParams(location.hash.slice(1)).get('token');

function setStatus(message) {
  status.textContent = message;
  status.hidden = !message;
}

async function createView() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const viewport = document.getElementById('view');
  viewport.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(53, 1, 0.1, 350);
  const atmosphere = createAtmosphere(scene);
  const fx = createFx(scene);
  const players = createRemotePlayers(scene, fx);
  const shopWall = OFFICE_LAYOUT.lounge.shopWall;
  const signX = shopWall.x * OFFICE_SCALE;
  const signZ = (shopWall.z - shopWall.d / 2) * OFFICE_SCALE;
  const presets = [
    { position: [SPAWN.x - 3.2, 7.5, SPAWN.z + 7], target: [SPAWN.x - 1, 0.8, SPAWN.z - 4] },
    { position: [FLOOR.x + 8, 14, FLOOR.z + 15], target: [FLOOR.x - 3, 0.7, FLOOR.z - 3] },
    { position: [LOUNGE.x + 11, 12, LOUNGE.z + 11], target: [LOUNGE.x - 3, 0.7, LOUNGE.z - 2] },
    { position: [signX + 4, 10.5, signZ - 32], target: [signX, 0.5, signZ - 11] },
  ];
  const buttons = Array.from(controls.querySelectorAll('button'));

  function selectCamera(index) {
    const preset = presets[index];
    if (!preset) return;
    camera.position.set(...preset.position);
    camera.lookAt(...preset.target);
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = viewport;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  await buildWorld(scene);
  new ResizeObserver(resize).observe(viewport);
  resize();
  selectCamera(0);
  controls.hidden = false;
  buttons.forEach((button, index) => button.addEventListener('click', () => selectCamera(index)));
  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[1-4]$/.test(event.key)) selectCamera(Number(event.key) - 1);
  });
  const recording = createClipRecording(renderer.domElement);
  let previous = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - previous) / 1000, 0.1);
    previous = now;
    players.update(dt);
    fx.update(dt);
    atmosphere.update(dt, camera);
    renderer.render(scene, camera);
    recording.capture(now);
  });
  return players;
}

if (!token) {
  setStatus('어드민의 관전 화면 열기 버튼으로 접속해 주세요.');
} else {
  const socket = io();
  let viewPromise;
  let players;
  let latest;

  function sync(state) {
    latest = state;
    if (!players) return;
    players.sync(state.players);
    const label = `${state.players.length}명 접속 중`;
    if (count.textContent !== label) count.textContent = label;
    const clock = mmss(state.remainingMs);
    if (time.textContent !== clock) time.textContent = clock;
  }
  socket.on('spectator:state', sync);

  socket.on('connect', async () => {
    try {
      const response = await socket.timeout(5000).emitWithAck('spectator:join', token);
      if (response.error) {
        setStatus(response.error);
        socket.disconnect();
        return;
      }
      if (!viewPromise) {
        setStatus('사무실과 라운지를 불러오는 중…');
        viewPromise = createView();
      }
      players = await viewPromise;
      if (latest) sync(latest);
      hud.hidden = false;
      setStatus(socket.connected ? '' : '다시 연결하는 중…');
    } catch (error) {
      console.error(error);
      setStatus('관전 화면을 열지 못했어요. 페이지를 새로고침해 주세요.');
    }
  });
  socket.on('disconnect', (reason) => {
    if (reason !== 'io client disconnect') setStatus('다시 연결하는 중…');
  });
  socket.on('connect_error', () => setStatus('게임 서버에 연결하는 중…'));
}
