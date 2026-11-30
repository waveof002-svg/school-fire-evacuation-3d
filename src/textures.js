import * as THREE from 'three';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

export function createWoodFloorTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b98958';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? '#b48250' : '#be8f5f';
    ctx.fillRect(0, y, 256, 31);
    ctx.strokeStyle = 'rgba(72, 42, 18, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();

    const offset = ((y / 32) % 2) * 64;
    for (let x = offset; x < 256; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 32);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTileFloorTexture(repeatX = 12, repeatY = 2) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  // Subtle terrazzo speckles
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(100,116,139,0.25)' : 'rgba(255,255,255,0.4)';
    ctx.fillRect((i * 73) % 256, (i * 41) % 256, 3, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGrassTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b8c47';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#469e52' : '#327b3d';
    ctx.fillRect((i * 53) % 256, (i * 97) % 256, 4, 6);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTrackTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c45b41';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 4;
  for (let y = 32; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBrickTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d6c7b2';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(120, 100, 80, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const off = ((y / 32) % 2) * 32;
    for (let x = off; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 32);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChalkboardTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d4d35';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#926239';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 500, 244);

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 28px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🔥 화재 대피 안전 수칙', 256, 62);

  ctx.font = '20px "Malgun Gothic", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fef08a';
  ctx.fillText('1. 코와 입을 젖은 손수건으로 가리기 (M)', 54, 112);
  ctx.fillText('2. 연기 속에서는 자세 낮추기 (C / Ctrl)', 54, 150);
  ctx.fillText('3. 엘리베이터 금지! 비상계단 이용하기', 54, 188);
  ctx.fillText('4. 운동장 집결지로 침착하게 이동하기', 54, 224);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(text, {
  bg = '#15803d',
  fg = '#ffffff',
  border = '#bbf7d0',
  fontSize = 44,
  subtext = '',
  width = 512,
  height = 160,
} = {}) {
  const c = makeCanvas(width, height);
  const ctx = c.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, width - 12, height - 12);
  }

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${fontSize}px "Malgun Gothic", sans-serif`;

  if (subtext) {
    ctx.fillText(text, width / 2, height * 0.38);
    ctx.font = `bold ${Math.round(fontSize * 0.56)}px "Malgun Gothic", sans-serif`;
    ctx.fillText(subtext, width / 2, height * 0.72);
  } else {
    ctx.fillText(text, width / 2, height / 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
