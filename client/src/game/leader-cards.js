import * as THREE from 'three';

function paperCard(lines, size) {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 240;
  const g = c.getContext('2d');
  g.fillStyle = '#fff6e2';
  g.fillRect(0, 0, 192, 240);
  g.strokeStyle = '#b3343f';
  g.lineWidth = 10;
  g.strokeRect(10, 10, 172, 220);
  g.fillStyle = '#2f3b38';
  g.font = `700 ${size}px Jua, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((line, i) => g.fillText(line, 96, 128 + (i - (lines.length - 1) / 2) * size * 1.15, 160));
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.375), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false }));
}

// wangmin.j의 명예 회원증: 책상 위, 이삿짐 상자 반대편에 비스듬히 세워 둔다.
export function addMemberCard(scene, desk, furniture) {
  const surface = furniture.find(({ name, x, z }) => name === 'desk' && x === desk.x && Math.abs(z - desk.z) < 0.9);
  if (!surface) return;
  const mesh = paperCard(['채널클랜', '명예', '회원증'], 40);
  mesh.position.set(surface.x + desk.side * surface.w * 0.28, surface.y + surface.h + 0.19, desk.z);
  mesh.rotation.set(-0.18 * desk.side, desk.side > 0 ? 0 : Math.PI, 0);
  scene.add(mesh);
}

// Paper letter cards standing on the leaders' desks. The server sends the letters once the hunt starts.
export function createLeaderCards(scene, desks, furniture) {
  const surfaces = furniture.filter(({ name }) => name === 'desk');
  const group = new THREE.Group();
  scene.add(group);
  let shown = '';

  return {
    set(list = []) {
      const key = JSON.stringify(list);
      if (key === shown) return;
      shown = key;
      group.clear();
      for (const { id, letter } of list) {
        const desk = desks.find((d) => d.id === id);
        const surface = desk && surfaces.find(({ x, z }) => x === desk.x && Math.abs(z - desk.z) < 0.9);
        if (!surface) continue;
        const mesh = paperCard([letter], 150);
        mesh.position.set(surface.x + surface.w * 0.3, surface.y + surface.h + 0.19, desk.z);
        mesh.rotation.set(-0.18 * desk.side, desk.side > 0 ? 0 : Math.PI, 0); // faces the chair, leaning back
        group.add(mesh);
      }
    },
  };
}
