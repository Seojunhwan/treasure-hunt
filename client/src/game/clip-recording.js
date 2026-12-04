import { mmss } from '../format.js';

const WIDTH = 1280;
const HEIGHT = 720;
const FPS = 30;
const FORMATS = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'];

export function createClipRecording(source) {
  const button = document.getElementById('record');
  const elapsed = document.getElementById('elapsed');
  const status = document.getElementById('record-status');
  const panel = document.getElementById('clips-panel');
  const clips = document.getElementById('clips');
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ink = canvas.getContext('2d', { alpha: false });
  let active;

  function capture(now) {
    if (!active || active.recorder.state !== 'recording') return;
    if (!source.width || !source.height || now < active.nextFrame - 1) return;

    // Capture after WebGL draws while its drawing buffer is still available.
    const scale = Math.min(WIDTH / source.width, HEIGHT / source.height);
    const width = source.width * scale;
    const height = source.height * scale;
    ink.fillRect(0, 0, WIDTH, HEIGHT);
    ink.drawImage(source, (WIDTH - width) / 2, (HEIGHT - height) / 2, width, height);
    const interval = 1000 / FPS;
    active.nextFrame = Math.max(now, active.nextFrame + interval);
    const clock = mmss(Math.floor((now - active.startedAt) / 1000) * 1000);
    if (elapsed.textContent !== clock) elapsed.textContent = clock;
  }

  function reset() {
    active?.stream.getTracks().forEach((track) => track.stop());
    active = undefined;
    button.disabled = false;
    button.textContent = '녹화 시작';
    button.setAttribute('aria-pressed', 'false');
    elapsed.hidden = true;
  }

  if (!ink || !canvas.captureStream || typeof MediaRecorder !== 'function') {
    button.disabled = true;
    status.textContent = '이 브라우저에서 녹화를 사용할 수 없어요.';
    return { capture };
  }

  button.addEventListener('click', () => {
    button.disabled = true;
    status.textContent = '';
    if (active) {
      button.textContent = '클립 저장 중…';
      active.recorder.stop();
      return;
    }

    let stream;
    try {
      stream = canvas.captureStream(FPS);
      const mimeType = FORMATS.find((format) => MediaRecorder.isTypeSupported(format));
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
      const parts = [];
      recorder.addEventListener('dataavailable', ({ data }) => {
        if (data.size) parts.push(data);
      });
      recorder.addEventListener('error', () => {
        status.textContent = '녹화 중 문제가 생겼어요. 다시 시도해 주세요.';
        reset();
      });
      recorder.addEventListener('stop', () => {
        if (active?.recorder !== recorder) return;
        if (parts.length) {
          const type = parts[0].type || recorder.mimeType || mimeType || 'video/webm';
          const extension = type.startsWith('video/mp4') ? 'mp4' : 'webm';
          const link = document.createElement('a');
          const stamp = new Date().toISOString().replace(/[:.]/g, '-');
          link.href = URL.createObjectURL(new Blob(parts, { type }));
          link.download = `treasure-hunt-${stamp}.${extension}`;
          link.textContent = `클립 ${clips.childElementCount + 1} · ${elapsed.textContent} · 내려받기`;
          const item = document.createElement('li');
          item.append(link);
          clips.append(item);
          panel.hidden = false;
          panel.open = true;
        } else {
          status.textContent = '저장할 영상이 없어요. 다시 녹화해 주세요.';
        }
        reset();
      });
      recorder.start(1000);
      active = { recorder, stream, nextFrame: performance.now(), startedAt: performance.now() };
      elapsed.textContent = '00:00';
      elapsed.hidden = false;
      button.textContent = '녹화 종료';
      button.setAttribute('aria-pressed', 'true');
      button.disabled = false;
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      reset();
      status.textContent = '녹화를 시작하지 못했어요. 다시 시도해 주세요.';
    }
  });

  return { capture };
}
