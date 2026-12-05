import * as THREE from './vendor/three.module.js';

export const lampColors = {
  mint: '#92F6E0',
  yellow: '#F6EF92',
  white: '#FFFFFF',
  teal: '#56AA9A',
  ink: '#3A776B',
  yellowShade: '#A79B52',
};
export const lampLayout = { canopyRadius: 1.46, canopyBottom: 3.42 };

export function createLampFinish(parameters) {
  const material = new THREE.MeshStandardMaterial(parameters);
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float pigmentLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb = clamp(mix(vec3(pigmentLuma), diffuseColor.rgb, 1.20), 0.0, 1.0);
      `)
      .replace('#include <opaque_fragment>', `
        // Lift shaded paint while protecting the already-bright parts of the lamp.
        float surfaceLuma = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
        float shadowLift = 0.13 * (1.0 - smoothstep(0.10, 0.95, surfaceLuma));
        outgoingLight += diffuseColor.rgb * shadowLift;
        #include <opaque_fragment>
      `);
  };
  return material;
}

const finishes = {
  trim: createLampFinish({ color: lampColors.yellow, roughness: .29, metalness: .26 }),
  mint: createLampFinish({ color: lampColors.mint, roughness: .33, metalness: .06 }),
  yellow: createLampFinish({ color: lampColors.yellow, roughness: .41 }),
  porcelain: createLampFinish({ color: lampColors.white, roughness: .37 }),
  detail: createLampFinish({ color: lampColors.ink, roughness: .63 }),
  teal: createLampFinish({ color: lampColors.teal, roughness: .49 }),
  collar: createLampFinish({ color: '#c5b46a', roughness: .3, metalness: .33 }),
};

function piece(parent, name, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.name = name;
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function disk(parent, name, top, bottom, height, y, material) {
  return piece(parent, name, new THREE.CylinderGeometry(top, bottom, height, 64), material, 0, y);
}

function ring(parent, name, radius, thickness, y, material = finishes.trim) {
  const trim = piece(parent, name, new THREE.TorusGeometry(radius, thickness, 8, 64), material, 0, y);
  trim.rotation.x = Math.PI / 2;
}

const sphere = new THREE.SphereGeometry(1, 16, 12);

function oval(parent, name, [x, y, z], [width, height, depth], material, tilt = 0) {
  const part = piece(parent, name, sphere, material, x, y, z);
  part.scale.set(width, height, depth);
  part.rotation.z = tilt;
  return part;
}

function curve(parent, name, points, thickness, material) {
  const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  return piece(parent, name, new THREE.TubeGeometry(path, points.length * 3, thickness, 6, false), material);
}

function plant(ctx, flower, stem, width) {
  const scale = Math.min(1.38, width / 128);
  const at = x => width / 2 + (x - 64) * scale;
  ctx.strokeStyle = stem;
  ctx.lineWidth = 1.95;
  ctx.beginPath();
  ctx.moveTo(at(63), 142);
  ctx.quadraticCurveTo(at(67), 104, at(63), 70);
  ctx.moveTo(at(65), 117);
  ctx.quadraticCurveTo(at(47), 101, at(39), 90);
  ctx.moveTo(at(65), 107);
  ctx.quadraticCurveTo(at(77), 94, at(87), 88);
  ctx.stroke();
  for (const [x, y, angle, size] of [
    [54, 129, .5, 11], [76, 121, -.53, 13], [51, 113, .62, 12],
    [75, 106, -.74, 11], [47, 97, .69, 8], [82, 96, -.7, 9],
  ]) {
    ctx.fillStyle = stem;
    ctx.beginPath();
    ctx.ellipse(at(x), y, size * scale, 2.7 * scale, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [x, y, radius, petals] of [[63, 64, 12, 7], [38, 88, 4.5, 5], [88, 85, 4.2, 5]]) {
    const size = radius * scale;
    for (let i = 0; i < petals; i++) {
      const a = i * Math.PI * 2 / petals;
      ctx.fillStyle = flower;
      ctx.beginPath();
      ctx.ellipse(at(x) + Math.cos(a) * size, y + Math.sin(a) * size * .65, size * .73, size * .46, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = lampColors.yellow;
    ctx.beginPath();
    ctx.ellipse(at(x), y, size * .61, size * .28, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function archFoliage(ctx, edge, flower) {
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(64, 33);
    ctx.bezierCurveTo(64 + side * 14, 17, 64 + side * 24, 32, 64 + side * 36, 40);
    ctx.quadraticCurveTo(64 + side * 43, 44, 64 + side * 46, 56);
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? flower : edge;
      ctx.beginPath();
      ctx.ellipse(64 + side * (11 + i * 7), 28 + i * i * .9, 4.8, 1.35, side * (i * .19 - .38), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(64 + side * 46, 132);
    ctx.quadraticCurveTo(64 + side * 31, 125, 64 + side * 21, 143);
    ctx.stroke();
  }
}

function crestBorder(ctx, width, rise, edge, flower) {
  const roofline = x => rise * 160 * (1 - Math.sin(Math.PI * x / width));
  for (const [inset, color, weight] of [[5, edge, 2], [9, lampColors.yellow, 1.6], [13, edge, 1]]) {
    ctx.beginPath();
    ctx.moveTo(inset, 155);
    for (let i = 0; i <= 28; i++) {
      const x = inset + (width - 2 * inset) * i / 28;
      ctx.lineTo(x, roofline(x) + inset);
    }
    ctx.lineTo(width - inset, 155);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  for (let i = 1; i < 18; i++) {
    const x = width * i / 18;
    const angle = Math.atan2(roofline(x + 2) - roofline(x - 2), 4);
    ctx.fillStyle = i % 3 ? edge : flower;
    ctx.beginPath();
    ctx.ellipse(x, roofline(x) + 19 + i % 2 * 4, 4.8, 1.65, angle + (i % 2 ? .34 : -.34), 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintedPanels(tiles, { aspect, rise = 0, roughness = .5, framed = false }) {
  const width = Math.max(24, Math.round(aspect * 160));
  const canvas = document.createElement('canvas');
  const atlasWidth = tiles.length * width;
  const scale = Math.min(2, 4096 / atlasWidth);
  canvas.width = Math.round(atlasWidth * scale);
  canvas.height = Math.round(160 * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / atlasWidth, canvas.height / 160);
  for (const [index, [ground, flower, edge]] of tiles.entries()) {
    ctx.save();
    ctx.translate(index * width, 0);
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, 160);
    const patina = ctx.createLinearGradient(0, 0, width, 150);
    patina.addColorStop(0, '#ffffff28');
    patina.addColorStop(.38, '#ffffff00');
    patina.addColorStop(1, '#285e5340');
    ctx.fillStyle = patina;
    ctx.fillRect(0, 0, width, 160);

    const darkGround = ground === lampColors.ink || ground === lampColors.teal;
    if (rise) {
      crestBorder(ctx, width, rise, edge, flower);
    } else {
      ctx.save();
      ctx.scale(width / 128, 1);
      for (const [inset, color, weight] of [[4, '#43584c75', 3], [6, lampColors.yellow, 2.2], [10, edge, 1.8], [14, edge, .85]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = weight;
        ctx.beginPath();
        ctx.moveTo(inset, 155 - inset / 2);
        ctx.lineTo(inset, 55 + inset / 3);
        ctx.quadraticCurveTo(inset + 5, 29 + inset / 3, 64, 21 + inset / 2);
        ctx.quadraticCurveTo(123 - inset, 27 + inset / 3, 128 - inset, 55 + inset / 3);
        ctx.lineTo(128 - inset, 155 - inset / 2);
        ctx.closePath();
        ctx.stroke();
      }
      archFoliage(ctx, edge, flower);
      if (framed) {
        ctx.beginPath();
        ctx.moveTo(64, 47);
        ctx.bezierCurveTo(84, 48, 90, 74, 98, 91);
        ctx.bezierCurveTo(91, 109, 84, 132, 64, 146);
        ctx.bezierCurveTo(44, 132, 37, 109, 30, 91);
        ctx.bezierCurveTo(38, 74, 44, 48, 64, 47);
        ctx.fillStyle = darkGround ? '#f6ef9249' : '#fffbe94b';
        ctx.strokeStyle = darkGround ? lampColors.yellow : edge;
        ctx.lineWidth = 1.5;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    plant(ctx, flower, darkGround ? lampColors.mint : lampColors.ink, width);
    for (let fleck = 0; fleck < 420; fleck++) {
      const x = ((fleck * 7919 + index * 131) % 997) / 997 * width;
      const y = ((fleck * fleck * 137 + index * 71) % 991) / 991 * 160;
      ctx.fillStyle = fleck % 3 ? '#ffffff32' : '#285e5320';
      ctx.fillRect(x, y, 1.25, .75);
    }
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return createLampFinish({ map, roughness });
}

function canopy(parent) {
  const arches = 12;
  const { canopyRadius: radius, canopyBottom: bottom } = lampLayout;
  const colorsByPanel = [lampColors.teal, lampColors.ink, lampColors.yellowShade, lampColors.teal, lampColors.ink];
  const tiles = Array.from({ length: arches }, (_, i) => [lampColors.white, colorsByPanel[i % colorsByPanel.length], lampColors.teal]);
  const top = bottom + .28;
  const archRise = .18;
  const heightRange = top + archRise - bottom;
  const fascia = paintedPanels(tiles, { aspect: Math.PI * 2 * radius / (arches * heightRange), rise: archRise / heightRange });
  const positions = [];
  const uv = [];
  const indices = [];
  const segments = arches * 12;
  for (let i = 0; i <= segments; i++) {
    const angle = i * Math.PI * 2 / segments;
    const height = top + Math.sin(Math.PI * (i % 12) / 12) * archRise;
    const x = radius * Math.sin(angle);
    const z = radius * Math.cos(angle);
    positions.push(x, bottom, z, x, height, z);
    uv.push(i / segments, 0, i / segments, (height - bottom) / heightRange);
    if (i < segments) indices.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  fascia.side = THREE.DoubleSide;
  piece(parent, '彩绘花卉拱顶围板', geometry, fascia);
  for (let i = 0; i < arches; i++) {
    const arc = Array.from({ length: 7 }, (_, j) => {
      const t = j / 6;
      const angle = (i + t) * Math.PI * 2 / arches;
      return [radius * Math.sin(angle), top + Math.sin(Math.PI * t) * archRise, radius * Math.cos(angle)];
    });
    curve(parent, '拱顶包边', arc, .014, finishes.mint);
    oval(parent, '顶棚彩釉珠', arc[0], [.049, .049, .049], [finishes.mint, finishes.yellow, finishes.porcelain][i % 3]);
  }
  const pieces = arches * 2;
  const stripes = [finishes.mint, finishes.porcelain, finishes.mint, finishes.yellow];
  for (let i = 0; i < pieces; i++) {
    const span = Math.PI * 2 / pieces;
    const geometry = new THREE.CylinderGeometry(.08, radius - .02, .63, 3, 1, true, i * span, span);
    piece(parent, '青黄白条纹伞面', geometry, stripes[i % stripes.length], 0, 3.95);
  }
  disk(parent, '伞顶托座', .16, .18, .052, 4.267, finishes.trim);
  oval(parent, '青釉顶珠', [0, 4.36, 0], [.095, .102, .095], finishes.mint);
  disk(parent, '底部灯盖', radius - .01, radius - .02, .08, bottom - .005, finishes.porcelain);
  ring(parent, '伞沿青釉环', radius, .026, bottom - .005, finishes.mint);
  ring(parent, '伞沿浅黄细线', radius, .011, bottom - .036);
}

function carouselHorse(parent, angle, saddle, contactShadow) {
  const horse = new THREE.Group();
  horse.name = '手工彩漆木马';
  horse.position.set(.71 * Math.cos(angle), .35, .71 * Math.sin(angle));
  horse.rotation.y = -Math.PI / 2 - angle;
  parent.add(horse);
  const contact = piece(horse, '木马脚下柔影', new THREE.PlaneGeometry(.63, .44), contactShadow, 0, .02);
  contact.rotation.x = -Math.PI / 2;
  const white = finishes.porcelain;
  oval(horse, '马身', [0, .255, 0], [.245, .131, .114], white, -.06);
  oval(horse, '马胸', [.17, .26, 0], [.111, .165, .109], white, -.1);
  oval(horse, '马颈', [.201, .396, 0], [.073, .19, .068], white, -.31);
  oval(horse, '马头', [.295, .547, 0], [.102, .063, .054], white, -.28);
  oval(horse, '吻部', [.368, .51, 0], [.059, .042, .044], white, -.27);
  for (const side of [-1, 1]) {
    oval(horse, '马耳', [.263, .608, side * .033], [.021, .061, .018], white, -.13);
    oval(horse, '眼睛', [.312, .565, side * .049], [.013, .012, .006], finishes.detail);
    const z = side * .072;
    const front = side === 1 ? [[.17, .25, z], [.18, .116, z], [.29, .11, z]] : [[.166, .25, z], [.15, .133, z], [.206, .032, z]];
    const back = side === 1 ? [[-.176, .238, z], [-.22, .137, z], [-.178, .032, z]] : [[-.166, .245, z], [-.14, .12, z], [-.25, .082, z]];
    for (const leg of [front, back]) {
      curve(horse, '马腿', leg, .033, white);
      oval(horse, '描色马蹄', leg.at(-1), [.035, .023, .033], finishes.teal);
    }
    curve(horse, '浅黄缰绳', [[.366, .511, side * .047], [.26, .294, side * .085], [.045, .312, side * .117]], .007, finishes.trim);
    oval(horse, '马鞍侧饰', [-.046, .276, side * .102], [.101, .074, .018], saddle, -.06);
    oval(horse, '马鞍侧饰扣', [-.07, .279, side * .12], [.018, .023, .008], finishes.trim);
  }
  const mane = [[.236, .582, 0], [.17, .512, 0], [.126, .408, 0], [.12, .338, 0]];
  curve(horse, '鬃毛', mane, .027, finishes.yellow);
  for (const z of [-.015, .015]) {
    curve(horse, '鬃毛细纹', mane.map(([x, y]) => [x - .014, y, z]), .011, finishes.trim);
  }
  curve(horse, '卷尾', [[-.221, .301, 0], [-.315, .296, .018], [-.356, .206, .045], [-.318, .115, .068]], .028, finishes.yellow);
  oval(horse, '浅黄马鞍边', [-.048, .345, 0], [.145, .037, .124], finishes.trim, -.04);
  oval(horse, '彩釉马鞍', [-.045, .363, 0], [.127, .041, .106], saddle, -.045);
  piece(horse, '木马挂杆', new THREE.CylinderGeometry(.011, .011, 2.74, 8), finishes.trim, -.022, 1.55);
}

function baseFlowers(parent) {
  const count = 10;
  const leaves = new THREE.InstancedMesh(sphere, finishes.mint, count * 2);
  const blooms = new THREE.InstancedMesh(sphere, finishes.porcelain, count * 5);
  const hearts = new THREE.InstancedMesh(sphere, finishes.teal, count);
  const petalColors = [lampColors.white, lampColors.mint, lampColors.yellow].map(color => new THREE.Color(color));
  leaves.name = '底座花丛叶片';
  blooms.name = '底座瓷花花瓣';
  hearts.name = '底座瓷花花蕊';
  const transform = new THREE.Object3D();
  function place(mesh, index, x, y, z, sx, sy, sz, angle) {
    transform.position.set(x, y, z);
    transform.scale.set(sx, sy, sz);
    transform.rotation.set(0, angle, .21);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
  }
  for (let plant = 0; plant < count; plant++) {
    const angle = (plant + .23) * Math.PI * 2 / count;
    const radius = plant % 3 === 0 ? .982 : .927;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const height = plant % 2 ? .449 : .479;
    for (let leaf = 0; leaf < 2; leaf++) {
      const a = angle + leaf * 2.3;
      place(leaves, plant * 2 + leaf, x + Math.sin(a) * .048, .404, z + Math.cos(a) * .048, .026, .02, .072, a);
    }
    for (let petal = 0; petal < 5; petal++) {
      const a = angle + petal * Math.PI * 2 / 5;
      const index = plant * 5 + petal;
      place(blooms, index, x + Math.sin(a) * .028, height, z + Math.cos(a) * .028, .021, .013, .032, a);
      blooms.setColorAt(index, petalColors[plant % petalColors.length]);
    }
    place(hearts, plant, x, height + .011, z, .017, .013, .017, 0);
  }
  parent.add(leaves, blooms, hearts);
}

export function buildLampBody(parent, contactShadow) {
  const { mint, yellow, white, teal, ink } = lampColors;
  const baseTiles = [[ink, yellow, mint], [yellow, ink, teal], [teal, yellow, mint], ['#b8b16e', ink, yellow], [ink, white, mint]];
  const band = (name, top, bottom, height, y, tiles, finish, options) => {
    const aspect = Math.PI * (top + bottom) / (tiles.length * height);
    const paint = paintedPanels(tiles, { aspect, ...options });
    return disk(parent, name, top, bottom, height, y, [paint, finish, finish]);
  };
  disk(parent, '青釉底托', 1.15, 1.08, .095, .057, finishes.mint);
  band('底座彩绘环带', 1.13, 1.13, .24, .187, [...baseTiles, ...baseTiles, ...baseTiles], finishes.yellow, { roughness: .43, framed: true });
  disk(parent, '浅黄色转盘', 1.08, 1.16, .078, .328, finishes.yellow);
  for (const [radius, thickness, height] of [[1.128, .021, .074], [1.141, .025, .304], [1.087, .015, .366], [1.02, .009, .367]]) {
    ring(parent, '底座浅黄镶边', radius, thickness, height);
  }

  const floralMint = Array.from({ length: 6 }, () => [ink, yellow, mint]);
  const floralYellow = Array.from({ length: 7 }, (_, i) => [yellow, i % 2 ? ink : lampColors.yellowShade, teal]);
  const floralBand = Array.from({ length: 7 }, () => ['#c8bb70', lampColors.yellowShade, yellow]);
  band('中柱青色花纹台座', .31, .42, .42, .56, floralMint, finishes.teal, { roughness: .43, framed: true });
  band('中柱下段彩绘瓷面', .238, .32, 1.02, 1.26, floralYellow, finishes.yellow, { roughness: .42 });
  band('中柱中段浅黄花纹', .221, .238, .72, 2.13, floralBand, finishes.trim, { roughness: .38, framed: true });
  band('中柱上段彩绘瓷面', .315, .221, .64, 2.81, floralYellow, finishes.yellow, { roughness: .42 });
  disk(parent, '中柱浅黄灯托', .39, .309, .26, 3.258, finishes.collar);
  ring(parent, '中柱青釉束带', .319, .024, .760, finishes.mint);
  ring(parent, '中柱收边', .415, .021, .362, finishes.mint);
  for (const [radius, height] of [[.239, 1.77], [.227, 2.49], [.317, 3.13], [.39, 3.384]]) {
    ring(parent, '中柱浅黄束带', radius, .018, height);
  }

  const saddles = [finishes.mint, finishes.yellow, finishes.teal, finishes.mint];
  for (let i = 0; i < 4; i++) carouselHorse(parent, (i + .27) * Math.PI / 2, saddles[i], contactShadow);
  baseFlowers(parent);
  canopy(parent);
}

export function buildLampRoomLights(room, rotor) {
  const key = new THREE.DirectionalLight('#fff0d1', 0);
  key.position.copy(rotor.position).add(new THREE.Vector3(-3.4, 5.5, 2.6));
  key.target.position.copy(rotor.position).add(new THREE.Vector3(0, 1.60, 0));
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .25, far: 12 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .025;
  key.shadow.bias = -.0001;
  key.shadow.intensity = .82;
  key.shadow.radius = 2.25;

  const rim = new THREE.DirectionalLight('#d6e6fc', 0);
  rim.position.copy(rotor.position).add(new THREE.Vector3(3.3, 3.7, -2.5));
  rim.target.position.copy(key.target.position);
  room.add(key, key.target, rim, rim.target);

  // Give the pieces under the roof local shadows while keeping the upper fill soft.
  const shadowCasters = new Set([
    '马身', '马胸', '马颈', '马头', '马腿', '彩釉马鞍',
    '中柱下段彩绘瓷面', '中柱中段浅黄花纹', '中柱上段彩绘瓷面',
    '中柱青色花纹台座', '底座花丛叶片', '底座瓷花花瓣',
  ]);
  rotor.traverse(object => {
    if (!object.isMesh) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    if (!materials.some(material => material.isMeshStandardMaterial)) return;
    object.receiveShadow = true;
    if (shadowCasters.has(object.name)) object.castShadow = true;
  });

  return {
    update(amount) {
      key.intensity = amount * 1.38;
      rim.intensity = amount * .44;
    },
    dispose() { key.shadow.dispose(); },
  };
}

function buildLightShafts(parent, top, bottom) {
  const height = top - bottom;
  const halfSize = new THREE.Vector3(1.36, height / 2, 1.36);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      halfSize: { value: halfSize },
      amber: { value: new THREE.Color('#ffc66f') },
      ivory: { value: new THREE.Color('#ffe9ad') },
    },
    vertexShader: `
      varying vec3 surfacePosition, eyePosition;
      void main() {
        vec3 eyeOffset = cameraPosition - modelMatrix[3].xyz;
        eyePosition = vec3(dot(eyeOffset, modelMatrix[0].xyz),
                           dot(eyeOffset, modelMatrix[1].xyz),
                           dot(eyeOffset, modelMatrix[2].xyz));
        surfacePosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 surfacePosition, eyePosition;
      uniform vec3 halfSize, amber, ivory;

      float scattering(vec3 p) {
        float drop = (halfSize.y - p.y) / (2.0 * halfSize.y);
        float radius = length(p.xz);
        float bandRadius = mix(0.53, 0.92, drop);
        float spread = mix(0.105, 0.26, drop);
        float band = (radius - bandRadius) / spread;
        float radial = exp(-0.5 * band * band);
        float angle = atan(p.z, p.x);
        float ribs = pow(0.5 + 0.5 * cos(angle * 7.0 + 0.4), 3.0);
        float falloff = smoothstep(0.0, 0.055, drop) * (1.0 - smoothstep(0.33, 1.0, drop));
        return radial * (0.20 + 0.80 * ribs) * falloff;
      }

      void main() {
        vec3 view = surfacePosition - eyePosition;
        vec3 ray = normalize(view);
        vec3 safeRay = mix(vec3(0.00001), ray, step(vec3(0.00001), abs(ray)));
        vec3 nearPlane = min((-halfSize - eyePosition) / safeRay, (halfSize - eyePosition) / safeRay);
        float entry = max(0.0, max(nearPlane.x, max(nearPlane.y, nearPlane.z)));
        float stride = max(0.0, length(view) - entry) / 20.0;
        float density = 0.0;
        float heightWeight = 0.0;
        // Integrate the lit air in front of this back face. Opaque lamp parts occlude it normally.
        for (int i = 0; i < 20; i++) {
          vec3 samplePoint = eyePosition + ray * (entry + (float(i) + 0.5) * stride);
          float scatter = scattering(samplePoint);
          density += scatter;
          heightWeight += scatter * smoothstep(-halfSize.y, halfSize.y, samplePoint.y);
        }
        float alpha = 1.0 - exp(-density * stride * 1.12);
        vec3 color = mix(amber, ivory, heightWeight / max(0.001, density));
        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const volume = piece(parent, '中央暖光光束',
    new THREE.BoxGeometry(halfSize.x * 2, height, halfSize.z * 2),
    material, 0, (top + bottom) / 2);
  volume.visible = false;
  return volume;
}

export function buildLampLighting(parent) {
  const { canopyRadius, canopyBottom } = lampLayout;
  const sourceY = canopyBottom - .11;
  const spotlight = new THREE.SpotLight('#ffd38b', 0, 5.7, .62, .84, 1.65);
  spotlight.position.y = sourceY;
  spotlight.target.position.y = .31;
  parent.add(spotlight, spotlight.target);

  const shade = new THREE.MeshStandardMaterial({
    color: lampColors.white, emissive: '#ffd58b', emissiveIntensity: 0, roughness: .77,
  });
  disk(parent, '伞下灯罩', canopyRadius - .23, canopyRadius - .19, .045, canopyBottom - .065, shade);
  const emitter = new THREE.MeshStandardMaterial({
    color: lampColors.yellow, emissive: '#ffda96', emissiveIntensity: 0, roughness: .5,
  });
  ring(parent, '中央暖色灯环', .53, .035, sourceY, emitter);

  const bulbs = new THREE.MeshStandardMaterial({
    color: lampColors.white, emissive: '#ffdca1', emissiveIntensity: 0, roughness: .32,
  });
  const bulbPositions = [];
  for (let i = 0; i < 20; i++) {
    const angle = (i + .5) * Math.PI / 10;
    const radius = canopyRadius - .11;
    const position = [Math.cos(angle) * radius, canopyBottom - .056, Math.sin(angle) * radius];
    bulbPositions.push(...position);
    oval(parent, '伞沿暖光小灯', position, [.029, .029, .029], bulbs);
  }
  const haloGeometry = new THREE.BufferGeometry();
  haloGeometry.setAttribute('position', new THREE.Float32BufferAttribute(bulbPositions, 3));
  const haloMaterial = new THREE.PointsMaterial({
    color: '#ffd18a', size: .25, opacity: .53, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  });
  haloMaterial.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_particle_fragment>', `
      vec2 offset = gl_PointCoord - 0.5;
      float radiusSquared = dot(offset, offset);
      diffuseColor.a *= exp(-radiusSquared * 18.0) * (1.0 - smoothstep(0.07, 0.25, radiusSquared));
    `);
  };
  const halos = new THREE.Points(haloGeometry, haloMaterial);
  halos.name = '伞沿暖光晕';
  halos.visible = false;
  parent.add(halos);

  const shafts = buildLightShafts(parent, sourceY, .25);
  return on => {
    spotlight.intensity = on ? 49 : 0;
    emitter.emissiveIntensity = on ? 1.65 : 0;
    shade.emissiveIntensity = on ? .29 : 0;
    bulbs.emissiveIntensity = on ? 1.14 : 0;
    halos.visible = on;
    shafts.visible = on;
  };
}
