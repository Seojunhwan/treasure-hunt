import * as THREE from 'three';
import { postcardView } from '../../../shared/postcard.js';

export const CARD_W = 192, CARD_H = 120; // CSS px of a postcard picture

// Postcard pictures: the hiding spot seen from a fixed camera, with gifts and people hidden.
// Drawn by the main renderer into a corner of the screen and copied out at once, before the
// real frame covers it: no second WebGL context, no extra copy of the textures.
export function createPostcards(renderer, scene, hide) {
  const cam = new THREE.PerspectiveCamera(55, CARD_W / CARD_H, 0.1, 300);
  const jobs = new Map(); // canvas -> view
  const size = new THREE.Vector2(), buf = new THREE.Vector2();
  let ready = false;
  return {
    setReady() { ready = true; }, // the world has finished loading
    draw(canvas, spot, zoom) { jobs.set(canvas, postcardView(spot, zoom)); },
    // once per frame, before the main render
    flush() {
      if (!ready || !jobs.size) return;
      const pr = renderer.getPixelRatio();
      renderer.getSize(size);
      renderer.getDrawingBufferSize(buf);
      hide(true);
      renderer.setScissorTest(true);
      renderer.setViewport(0, 0, CARD_W, CARD_H);
      renderer.setScissor(0, 0, CARD_W, CARD_H);
      for (const [canvas, v] of jobs) {
        cam.position.set(...v.pos);
        cam.lookAt(...v.look);
        renderer.render(scene, cam);
        canvas.getContext('2d').drawImage(renderer.domElement, 0, buf.y - CARD_H * pr, CARD_W * pr, CARD_H * pr, 0, 0, canvas.width, canvas.height);
      }
      jobs.clear();
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, size.x, size.y);
      hide(false);
    },
  };
}
