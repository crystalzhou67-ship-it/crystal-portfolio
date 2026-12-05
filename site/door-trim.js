import * as THREE from './vendor/three.module.js';

function inkCanvas(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  draw(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function woodGrain(ctx, x, y, length, width, vertical = false) {
  ctx.save();
  ctx.translate(x, y);
  if (vertical) ctx.rotate(Math.PI / 2);
  for (let i = 0; i < 60; i++) {
    const start = ((i * 67) % 97) * length / 100;
    const end = Math.min(start + ((i * 17) % 30 + 7) * length / 100, length);
    const offset = ((i * 39) % 89 + 5) * width / 100;
    ctx.beginPath();
    ctx.moveTo(start, offset);
    ctx.quadraticCurveTo((start + end) / 2, offset + (i % 7 - 3) * 1.15, end, offset + i % 3 - 1);
    ctx.strokeStyle = i % 5 === 0 ? '#77736f55' : '#9a948d38';
    ctx.lineWidth = i % 5 === 0 ? 1.45 : .85;
    ctx.stroke();
  }
  ctx.restore();
}

function frameMaterial() {
  const map = inkCanvas(580, 735, ctx => {
    ctx.fillStyle = '#e5e4df';
    ctx.fillRect(0, 0, 580, 735);
    ctx.fillStyle = '#f1f0ec';
    ctx.fillRect(3, 3, 32, 730);
    ctx.fillRect(545, 3, 32, 730);
    ctx.fillRect(3, 3, 574, 30);
    woodGrain(ctx, 35, 35, 699, 32, true);
    woodGrain(ctx, 577, 35, 699, 32, true);
    woodGrain(ctx, 12, 2, 555, 33);

    ctx.strokeStyle = '#77736e';
    ctx.lineWidth = 3;
    ctx.stroke(new Path2D('M2 733 Q1 423 2 2 L578 2 Q579 354 578 733 M36 734 Q38 481 37.5 37.5 L542.5 37.5 Q544 318 543 734 M2 2 L37.5 37.5 M578 2 L542.5 37.5'));
    ctx.strokeStyle = '#a59e94';
    ctx.lineWidth = 1.25;
    ctx.stroke(new Path2D('M7 732 Q5 342 8 9 Q262 6 572 8 L573 732 M33 733 L32 41 L548 42 L548 733'));
  });
  return new THREE.MeshBasicMaterial({ map, toneMapped: false });
}

function plaqueMaterial() {
  const map = inkCanvas(768, 164, ctx => {
    const outline = new Path2D('M23 6 Q163 4 360 6 Q550 3 746 6 Q761 8 762 20 L762 30 L756 33 L762 36 L762 58 L755 62 L762 65 L761 90 L754 94 L761 98 L761 123 L755 127 L762 130 L762 144 Q762 158 748 158 Q595 160 370 157 L21 159 Q8 157 7 144 L7 131 L13 127 L7 123 L7 98 L14 94 L7 90 L7 65 L13 62 L7 58 L7 36 L13 33 L7 30 L7 20 Q8 7 23 6Z');
    ctx.fillStyle = '#dedcd5';
    ctx.fill(outline);
    ctx.save();
    ctx.clip(outline);
    ctx.fillStyle = '#efeee9';
    ctx.fillRect(13, 10, 742, 143);
    woodGrain(ctx, 9, 5, 749, 153);
    ctx.strokeStyle = '#a09b91';
    ctx.lineWidth = 2;
    for (const [i, y] of [33, 62, 94, 127].entries()) {
      const nearEdge = 62 + i * 8;
      ctx.stroke(new Path2D(`M7 ${y} Q${nearEdge * .55} ${y + 1} ${nearEdge} ${y - 2} M762 ${y} Q${741 - i * 7} ${y + 2} ${700 - i * 9} ${y - 1}`));
    }
    ctx.restore();
    ctx.strokeStyle = '#55514b';
    ctx.lineWidth = 3;
    ctx.stroke(outline);
    ctx.strokeStyle = '#8f897f';
    ctx.lineWidth = 1.6;
    ctx.stroke(new Path2D('M13 26 L13 20 Q13 12 24 12 Q408 9 745 12 Q755 13 756 25 M13 138 Q13 150 24 152 L746 152 Q756 151 756 140'));

    for (const x of [33, 735]) for (const y of [23, 140]) {
      ctx.beginPath();
      ctx.ellipse(x, y, 9, 8, -.3, 0, Math.PI * 2);
      ctx.fillStyle = '#d1cec5';
      ctx.fill();
      ctx.strokeStyle = '#655f57';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 4, y + 5);
      ctx.lineTo(x + 4, y - 5);
      ctx.stroke();
    }
  });
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
}

export function mountDoorTrim(root) {
  const outer = 1.16, inner = 1.01, height = 2.94, opening = 2.79;
  const frameShape = new THREE.Shape([
    new THREE.Vector2(-outer, 0), new THREE.Vector2(-outer, height),
    new THREE.Vector2(outer, height), new THREE.Vector2(outer, 0),
    new THREE.Vector2(inner, 0), new THREE.Vector2(inner, opening),
    new THREE.Vector2(-inner, opening), new THREE.Vector2(-inner, 0),
  ]);
  const depth = .12;
  const geometry = new THREE.ExtrudeGeometry(frameShape, { depth, bevelEnabled: false });
  const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (position.getX(i) + outer) / (2 * outer), position.getY(i) / height);
  }
  const side = new THREE.MeshBasicMaterial({ color: '#d5d3cb', toneMapped: false });
  const frame = new THREE.Mesh(geometry, [frameMaterial(), side]);
  frame.name = '手绘斜接门框';
  // The door root sits on the corridor wall face. Bias the ink slightly to avoid coplanar flicker.
  frame.position.z = -depth + .001;
  root.add(frame);

  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.16, .46), plaqueMaterial());
  plaque.name = '手绘木板门牌';
  plaque.position.set(0, 3.19, .002);
  root.add(plaque);
}
