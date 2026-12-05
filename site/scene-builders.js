import * as THREE from './vendor/three.module.js';
import { mountDoorTrim } from './door-trim.js';
import { buildLampBody, buildLampLighting, buildLampRoomLights, createLampFinish, lampColors, lampLayout } from './photo-lamp.js';
import { createLifeNight } from './life-night.js';
import { ROOMS, ROUTE } from './journey.js';
import { brushRevealGLSL, createBrushReveal } from './brush-reveal.js';
import { buildCorridorAvatar } from './corridor-avatar.js';

export const mat = color => new THREE.MeshStandardMaterial({ color, roughness: .86 });
const corridorPaper = { ceiling: '#ebebe9', left: '#e5e5e3', right: '#e8e8e6', floor: '#ededea' };
const corridorHalfWidth = 3;
const corridorWallDepth = .16;
const corridorEndZ = ROUTE.end - 3.5;
const doorWallSpan = 4.2;
const hallWallCenterY = 1.72;
const hallWallHeight = 3.55;
export function mesh(parent, name, geometry, color, xyz = [0, 0, 0]) { const o = new THREE.Mesh(geometry, typeof color === 'string' ? mat(color) : color); o.name = name; o.position.set(...xyz); parent.add(o); return o; }
export const box = (p, n, s, c, x) => mesh(p, n, new THREE.BoxGeometry(...s), c, x);
export function text(parent, value, xyz, width = 1.6, height = .28, size = 46, outline = false) { const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = Math.max(96, Math.round(768 * height / width)); const scale = canvas.height / 192, c = canvas.getContext('2d'); c.clearRect(0, 0, canvas.width, canvas.height); c.fillStyle = '#454840'; c.font = '600 ' + Math.max(24, size * scale) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (outline) { c.lineWidth = Math.max(2, scale * 2); c.strokeStyle = '#454840'; c.strokeText(value, canvas.width / 2, canvas.height / 2, canvas.width - 24 * scale); } else c.fillText(value, canvas.width / 2, canvas.height / 2, canvas.width - 24 * scale); const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; return mesh(parent, value, new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide }), xyz); }
export function group(parent, name, xyz = [0, 0, 0], yaw = 0) { const root = new THREE.Group(); root.name = name; root.position.set(...xyz); root.rotation.y = yaw; parent.add(root); return root; }
const cylinder = (p, n, top, bottom, h, c, xyz) => mesh(p, n, new THREE.CylinderGeometry(top, bottom, h, 40), c, xyz);
const sphere = (p, n, r, c, xyz) => mesh(p, n, new THREE.SphereGeometry(r, 20, 14), c, xyz);
const torus = (p, n, radius, tube, c, xyz, rotation = [Math.PI / 2, 0, 0]) => {
  const item = mesh(p, n, new THREE.TorusGeometry(radius, tube, 8, 48), c, xyz);
  item.rotation.set(...rotation);
  return item;
};
const imageTexture = filename => {
  const texture = new THREE.TextureLoader().load(`./assets/${filename}`);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};
const imagePlane = (parent, name, width, height, filename, xyz, transparent = false) => mesh(
  parent,
  name,
  new THREE.PlaneGeometry(width, height),
  new THREE.MeshBasicMaterial({ map: imageTexture(filename), transparent, depthWrite: !transparent, side: THREE.DoubleSide }),
  xyz,
);
export function contactShadowMaterial(color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, color);
  falloff.addColorStop(1, 'transparent');
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}

function corridorInkMaterial(options, paperStrength = 0) {
  const material = new THREE.MeshBasicMaterial({ ...options, toneMapped: false });
  material.onBeforeCompile = shader => {
    shader.uniforms.paperStrength = { value: paperStrength };
    shader.uniforms.corridorEndZ = { value: corridorEndZ };
    shader.vertexShader = 'varying vec3 hallPosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      hallPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
    `);
    shader.fragmentShader = `
      varying vec3 hallPosition;
      uniform float paperStrength, corridorEndZ;

      float paperHash(vec2 point) {
        return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
      }

      float paperNoise(vec2 point) {
        vec2 cell = floor(point);
        vec2 blend = smoothstep(vec2(0.0), vec2(1.0), fract(point));
        return mix(
          mix(paperHash(cell), paperHash(cell + vec2(1, 0)), blend.x),
          mix(paperHash(cell + vec2(0, 1)), paperHash(cell + vec2(1, 1)), blend.x),
          blend.y
        );
      }
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 p = hallPosition;
      if (paperStrength > 0.0) {
        vec2 paperUV = vec2(p.x + p.y, p.z);
        vec2 fibers = paperUV * vec2(120.0, 58.0);
        float fiberFootprint = max(length(dFdx(fibers)), length(dFdy(fibers)));
        float fine = (paperNoise(fibers) - 0.5) * (1.0 - smoothstep(0.55, 2.2, fiberFootprint));
        float broad = paperNoise(paperUV * vec2(5.0, 3.0)) - 0.5;

        // A soft value change at the floor and ceiling joins keeps the paper shell legible.
        float nearWall = 1.0 - smoothstep(0.0, 0.46, 3.0 - abs(p.x));
        float nearEdge = 1.0 - smoothstep(0.0, 0.38, min(p.y + 0.018, 3.44 - p.y));
        float lightDistance = abs(mod(p.z + 3.05, 5.0) - 2.5);
        float bounce = exp(-lightDistance * lightDistance * 0.6 - p.x * p.x * 0.45)
                     * smoothstep(1.25, 3.44, p.y);
        outgoingLight *= 1.0 + paperStrength * (0.064 * fine + 0.042 * broad - 0.075 * nearWall * nearEdge);
        outgoingLight = mix(outgoingLight, vec3(1.0), paperStrength * bounce * 0.24);
      }
      float distanceToEnd = p.z - corridorEndZ;
      float heightFromLight = p.y - 1.72;
      float centered = exp(-0.18 * p.x * p.x - 0.32 * heightFromLight * heightFromLight);
      float endLight = 0.36 * (1.0 - smoothstep(1.5, 21.5, distanceToEnd));
      endLight += 0.43 * centered * (1.0 - smoothstep(0.0, 13.5, distanceToEnd));
      endLight = max(endLight, 1.0 - smoothstep(0.05, 4.5, distanceToEnd));
      outgoingLight = mix(outgoingLight, vec3(1.0), endLight);
      #include <opaque_fragment>
    `);
  };
  return material;
}

function corridorCeilingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 768;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = corridorPaper.ceiling;
  ctx.fillRect(0, 0, 768, 768);
  for (let row = 0; row < 4; row++) {
    const y = row * 192;
    ctx.fillStyle = '#bcbcbc';
    ctx.fillRect(0, y, 768, 1.5);
    for (let i = 0; i < 12; i++) {
      const x = (i * 83 + row * 49) % 768;
      const offset = ((i * 17) % 42) + 14;
      ctx.strokeStyle = i % 3 === 0 ? '#a8a8a84a' : '#b4b4b428';
      ctx.beginPath();
      ctx.moveTo(x, y + offset);
      ctx.quadraticCurveTo(x + 9, y + offset - 1, x + 19, y + offset + 2);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.y = 5;
  texture.anisotropy = 8;
  return texture;
}

function corridorLampTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#888888';
  ctx.fillRect(0, 0, 512, 144);
  ctx.fillStyle = '#ececec';
  ctx.fillRect(4, 4, 504, 136);
  ctx.strokeStyle = '#a4a4a4';
  ctx.lineWidth = 2;
  ctx.strokeRect(13, 13, 486, 118);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(15, 15, 482, 114);
  ctx.fillStyle = '#cfcfcf';
  for (let i = 1; i < 10; i++) ctx.fillRect(14 + i * 48, 15, 2, 114);
  ctx.fillRect(15, 71, 482, 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function greetingAccents(hall) {
  const texture = imageTexture('corridor-greeting-doodles.png');
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false,
  });
  // Crop the atlas with UVs so smaller screens can bring the outer groups inward.
  const atlasWidth = 1671, atlasHeight = 941;
  const scale = 7.05 / atlasWidth;
  const regions = [
    ['左上星号和圆环', 224, 90, 350, 188, -.17],
    ['左侧涂鸦', 224, 255, 482, 828],
    ['纸飞机', 954, 129, 1110, 229],
    ['右侧涂鸦', 1217, 125, 1520, 616],
    ['铅笔', 1058, 730, 1225, 831],
  ];
  return regions.map(([name, x, y, right, bottom, offsetY = 0]) => {
    const geometry = new THREE.PlaneGeometry((right - x) * scale, (bottom - y) * scale);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (x + uv.getX(i) * (right - x)) / atlasWidth,
        1 - (bottom - uv.getY(i) * (bottom - y)) / atlasHeight);
    }
    const centerX = ((x + right) / 2 - atlasWidth / 2) * scale - .12;
    const centerY = 1.95 + (atlasHeight / 2 - (y + bottom) / 2) * scale + offsetY;
    const element = mesh(hall, name, geometry, material, [centerX, centerY, ROUTE.avatarZ - .25]);
    return { element, centerX };
  });
}

function splitGreetingText(art, seam, rightSeam = seam) {
  const { width, height } = art.geometry.parameters;
  const root = group(art.parent, art.name, art.position.toArray());
  const shapes = [
    [[0, 0], ...seam, [0, 1]],
    [...rightSeam, [1, 1], [1, 0]],
  ];
  const parts = shapes.map((outline, i) => {
    const shape = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2((u - .5) * width, (.5 - v) * height)));
    const geometry = new THREE.ShapeGeometry(shape);
    const positions = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
    for (let index = 0; index < positions.count; index++) {
      uv.setXY(index, positions.getX(index) / width + .5, positions.getY(index) / height + .5);
    }
    return mesh(root, i === 0 ? '左半' : '右半', geometry, art.material);
  });
  art.removeFromParent();
  art.geometry.dispose();
  return { root, width, parts };
}

function subtitleSplit(canvas) {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
  // Locate the nearest space between words in the centered caption.
  for (let offset = 0; offset < width * .16; offset++) {
    for (const x of [width / 2 - offset, width / 2 + offset]) {
      let y = 0;
      while (y < height && data[(y * width + x) * 4 + 3] === 0) y++;
      if (y === height) return x / width;
    }
  }
  return .5;
}

function buildCorridorDoorWall(hall, room, wall, edge) {
  const halfSpan = doorWallSpan / 2;
  const side = room.side === 'left' ? -1 : 1;
  const x = side * corridorHalfWidth;
  const pivotZ = room.z + halfSpan;
  const farZ = room.z - halfSpan;
  const pivot = group(hall, room.name + '墙段转轴', [x, 0, pivotZ], room.yaw);
  const panel = group(pivot, room.name + '墙段', [-side * halfSpan, 0, 0]);
  const bottom = hallWallCenterY - hallWallHeight / 2;
  const top = hallWallCenterY + hallWallHeight / 2;
  const shape = new THREE.Shape([
    [-halfSpan, bottom], [-halfSpan, top], [halfSpan, top], [halfSpan, bottom],
    [1.06, bottom], [1.06, 2.81], [-1.06, 2.81], [-1.06, bottom],
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  mesh(panel, '带门洞的墙面', new THREE.ShapeGeometry(shape), wall);
  const connector = mesh(hall, room.name + '墙段侧边', new THREE.PlaneGeometry(1, hallWallHeight),
    edge, [x, hallWallCenterY, farZ]);
  connector.visible = false;

  let tilt = 0;
  const setTilt = angle => {
    if (angle === tilt) return;
    tilt = angle;
    pivot.rotation.y = room.yaw + side * tilt;
    // Join the free edge to the fixed hallway wall without stretching the doorway.
    const dx = -side * doorWallSpan * Math.sin(tilt);
    const dz = pivotZ - doorWallSpan * Math.cos(tilt) - farZ;
    connector.visible = tilt > 0;
    connector.position.set(x + dx / 2, hallWallCenterY, farZ + dz / 2);
    connector.scale.x = Math.hypot(dx, dz);
    connector.rotation.y = Math.atan2(-dz, dx);
    pivot.updateWorldMatrix(true, true);
  };
  return { panel, setTilt };
}

export function buildHall(world, register) {
  const hall = group(world, '走廊');
  const lo = corridorEndZ, hi = 6, length = hi - lo, center = (hi + lo) / 2;
  // Add repeats as the hallway grows so floorboards and ceiling seams keep their scale.
  const textureScale = length / 41.5;
  const floorTexture = imageTexture('corridor-floor-ink.png');
  floorTexture.wrapT = THREE.MirroredRepeatWrapping;
  floorTexture.repeat.y = 6 * textureScale;
  floorTexture.anisotropy = 8;
  const floor = corridorInkMaterial({ map: floorTexture, color: corridorPaper.floor }, .62);
  const ceilingTexture = corridorCeilingTexture();
  ceilingTexture.repeat.y *= textureScale;
  const ceiling = corridorInkMaterial({ map: ceilingTexture }, .85);
  mesh(hall, '走廊地板线稿', new THREE.PlaneGeometry(6.3, length), floor, [0, -.018, center]).rotation.x = -Math.PI / 2;
  mesh(hall, '走廊天花线稿', new THREE.PlaneGeometry(6.3, length), ceiling, [0, 3.44, center]).rotation.x = Math.PI / 2;

  const doorWalls = {};
  for (const side of ['left', 'right']) {
    const wall = corridorInkMaterial({ color: corridorPaper[side], side: THREE.DoubleSide }, 1);
    const edge = corridorInkMaterial({
      color: new THREE.Color(corridorPaper[side]).multiplyScalar(.92), side: THREE.DoubleSide,
    }, 1);
    const x = (side === 'left' ? -1 : 1) * (corridorHalfWidth + corridorWallDepth / 2);
    const sections = Object.entries(ROOMS).filter(([, room]) => room.side === side)
      .sort(([, a], [, b]) => a.z - b.z);
    let start = lo;
    for (const [id, room] of sections) {
      const end = room.z - doorWallSpan / 2;
      box(hall, side + '墙', [corridorWallDepth, hallWallHeight, end - start], wall, [x, hallWallCenterY, (start + end) / 2]);
      doorWalls[id] = buildCorridorDoorWall(hall, room, wall, edge);
      start = room.z + doorWallSpan / 2;
    }
    box(hall, side + '墙', [corridorWallDepth, hallWallHeight, hi - start], wall, [x, hallWallCenterY, (start + hi) / 2]);
  }

  box(hall, '走廊白光尽头', [6.3, 3.55, .1], corridorInkMaterial({ color: '#ffffff' }), [0, 1.72, lo]);
  const lightFrame = corridorInkMaterial({ color: '#b9b9b9' });
  const lightPanel = corridorInkMaterial({ map: corridorLampTexture() });
  const panelGeometry = new THREE.PlaneGeometry(2.01, .47);
  for (let z = -.55; z > lo + 1; z -= 5) {
    box(hall, '顶灯边框', [2.01, .044, .47], lightFrame, [0, 3.42, z]);
    mesh(hall, '顶灯线稿格栅', panelGeometry, lightPanel, [0, 3.396, z]).rotation.x = Math.PI / 2;
  }
  const sketches = [
    { name: '手绘边桌和小盆栽', file: 'console', x: -2.43, z: ROOMS.life.z + .1, width: 1.31, height: 1.42, yaw: .53, shadow: [1.26, 1.1] },
    { name: '手绘阔叶盆栽', file: 'tree', x: -2.23, z: corridorEndZ + 1.85, width: 1.44, height: 2.08, yaw: .48, shadow: [.77, .57] },
    { name: '手绘高盆栽', file: 'tall-pot', x: 2.58, z: corridorEndZ + 4.75, width: .76, height: 1.41, yaw: -.44, shadow: [.66, .51] },
  ];
  const shadow = contactShadowMaterial('rgba(63, 62, 59, .22)');
  for (const sketch of sketches) {
    const { name, file, x, z, width, height, yaw } = sketch;
    const material = new THREE.MeshBasicMaterial({
      map: imageTexture(`hall-sketch-${file}.png`), transparent: true,
      depthWrite: false, toneMapped: false,
    });
    mesh(hall, name, new THREE.PlaneGeometry(width, height), material, [x, height / 2 - .023, z]).rotation.y = yaw;
    mesh(hall, '走廊道具接触阴影', new THREE.PlaneGeometry(...sketch.shadow), shadow, [x, -.014, z]).rotation.x = -Math.PI / 2;
  }
  const greetingShadow = mesh(hall, '走廊人物接触阴影', new THREE.PlaneGeometry(.98, .56), shadow,
    [.12, -.014, ROUTE.avatarZ + .08]);
  greetingShadow.rotation.x = -Math.PI / 2;
  const avatar = buildCorridorAvatar(hall, register);
  const name = mesh(hall, '英文名线稿', new THREE.PlaneGeometry(4.5, 1.5), new THREE.MeshBasicMaterial({
    map: imageTexture('02英文名_线稿.png'), transparent: true, depthWrite: false, toneMapped: false,
  }), [0, 2.13, ROUTE.avatarZ - 1.1]);
  // The y and s share a strip of ink. Follow each outline through that overlap.
  const titleUV = points => points.map(([x, y]) => [x / 2172, y / 724]);
  const seamBelow = [[1069, 345], [1065, 355], [1055, 385], [1050, 405], [1049, 435], [1033, 465], [1020, 724]];
  const greetingName = splitGreetingText(name,
    titleUV([[1090, 0], [1090, 265], [1087, 295], [1080, 320], [1075, 333], ...seamBelow]),
    titleUV([[1090, 0], [1090, 265], [1085, 276], [1078, 290], [1073, 305], [1069, 320], [1068, 334], ...seamBelow]));
  const subtitle = text(hall, '< creative designer />', [0, 1.25, ROUTE.avatarZ + .3], 3, .23, 110);
  subtitle.material.side = THREE.FrontSide;
  subtitle.material.depthWrite = false;
  const space = subtitleSplit(subtitle.material.map.image);
  const greetingSubtitle = splitGreetingText(subtitle, [[space, 0], [space, 1]]);
  return { hall, doorWalls, avatar, greetingShadow, greetingName, greetingSubtitle, greetingAccents: greetingAccents(hall) };
}
const doorDecorations = {
  studio: {
    file: '04设计工作台正门_填色.png', leaf: [666, 214, 1006, 871],
    outlines: [
      [[691,326],[750,278],[767,296],[914,296],[907,289],[925,277],[976,320],[960,335],[951,328],[951,384],[962,397],[962,526],[882,526],[882,597],[741,597],[741,476],[712,476],[712,334],[704,342]],
      [[713,655],[770,608],[786,623],[780,630],[891,630],[884,622],[903,609],[964,658],[946,673],[938,666],[938,739],[951,727],[969,740],[904,802],[882,789],[888,782],[787,782],[794,791],[775,804],[714,751],[727,735],[741,746],[741,668],[727,672]],
    ],
  },
  about: {
    file: '10关于我走廊正视图_填色.png', leaf: [695, 262, 978, 889],
    outlines: [[[775,388],[891,381],[903,486],[784,496]]],
  },
};

function applyDoorBrush(part, door, fill) {
  const { center, width, height, brush } = door;
  const offset = new THREE.Vector2(part.position.x - center + width / 2, height - part.position.y);
  const scale = new THREE.Vector2(500 / width, 700 / height);
  const fillColor = fill && new THREE.Color(fill);
  part.material.customProgramCacheKey = () => fillColor ? 'door-brush-solid' : 'door-brush-decal';
  part.material.onBeforeCompile = shader => {
    shader.uniforms.doorPaintProgress = brush.progress;
    shader.uniforms.doorPaintOffset = { value: offset };
    shader.uniforms.doorPaintScale = { value: scale };
    shader.vertexShader = `
      varying vec2 doorPaintPixel;
      uniform vec2 doorPaintOffset, doorPaintScale;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      doorPaintPixel = (doorPaintOffset + vec2(position.x, -position.y)) * doorPaintScale;
    `);
    const blend = fillColor
      ? 'diffuseColor.rgb = mix(diffuseColor.rgb, doorFillColor, coverage);'
      : `float ink = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb = mix(vec3(ink), diffuseColor.rgb, coverage);`;
    if (fillColor) shader.uniforms.doorFillColor = { value: fillColor };
    shader.fragmentShader = `
      varying vec2 doorPaintPixel;
      uniform float doorPaintProgress;
      ${fillColor ? 'uniform vec3 doorFillColor;' : ''}
      ${brushRevealGLSL}
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float coverage = brushCoverage(doorPaintPixel, vec2(0.0, 700.0), doorPaintProgress);
      ${blend}
    `);
  };
}

function mountDoorDecal(hinge, door, name, canvas, width, height, x, y) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, alphaTest: .48, toneMapped: false });
  const art = mesh(hinge, name, new THREE.PlaneGeometry(width, height),
    material, [door.center + x, y, .078]);
  applyDoorBrush(art, door);
}

function mountLifeDoorIcons(hinge, door) {
  const loader = new THREE.ImageLoader();
  const icons = [
    { name: '小红书', file: 'xiaohongshu', crop: [388, 103, 424], radius: 110, size: .53, x: -.05, y: 2.26 },
    { name: '抖音', file: 'douyin', crop: [388, 103, 424], radius: 110, size: .50, x: .12, y: 1.70 },
    { name: '微信朋友圈', file: 'moments', crop: [26, 36, 66], size: .56, x: 0, y: .54 },
  ];
  for (const { name, file, crop: [left, top, side], radius, size, x, y } of icons) {
    loader.load(`./assets/life-door-${file}.jpg`, image => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = side;
      const ctx = canvas.getContext('2d');
      if (radius) {
        ctx.beginPath();
        ctx.roundRect(0, 0, side, side, radius);
        ctx.clip();
      }
      ctx.drawImage(image, left, top, side, side, 0, 0, side, side);
      if (!radius) {
        // Clear the white background and remove its tint from the colored stroke edges.
        const pixels = ctx.getImageData(0, 0, side, side);
        const { data } = pixels;
        for (let i = 0; i < data.length; i += 4) {
          const chroma = Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
          const alpha = THREE.MathUtils.smoothstep(chroma, 12, 80);
          const edge = Math.max(alpha, .25);
          data[i] = 255 - (255 - data[i]) / edge;
          data[i + 1] = 255 - (255 - data[i + 1]) / edge;
          data[i + 2] = 255 - (255 - data[i + 2]) / edge;
          data[i + 3] = 255 * alpha;
        }
        ctx.putImageData(pixels, 0, 0);
      }
      mountDoorDecal(hinge, door, name, canvas, size, size, x, y);
    });
  }
}

function mountDoorDecorations(hinge, id, door) {
  if (id === 'life') {
    mountLifeDoorIcons(hinge, door);
    return;
  }
  const { width, height } = door;
  const { file, leaf: [left, top, right, bottom], outlines } = doorDecorations[id];
  new THREE.ImageLoader().load('./assets/' + file, image => {
    for (const outline of outlines) {
      const xs = outline.map(([x]) => x), ys = outline.map(([, y]) => y);
      const x = Math.floor(Math.min(...xs)), y = Math.floor(Math.min(...ys));
      const w = Math.ceil(Math.max(...xs)) - x, h = Math.ceil(Math.max(...ys)) - y;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.beginPath();
      outline.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px - x, py - y);
        else ctx.lineTo(px - x, py - y);
      });
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(image, -x, -y);
      mountDoorDecal(hinge, door, '门面装饰', canvas, width * w / (right - left), height * h / (bottom - top),
        width * ((x + w / 2 - left) / (right - left) - .5), height * (bottom - y - h / 2) / (bottom - top));
    }
  });
}

export function buildDoor(world, id, register) {
  const r = ROOMS[id];
  const wallX = r.side === 'left' ? -corridorHalfWidth : corridorHalfWidth;
  const root = group(world, r.name, [wallX, 0, r.z], r.yaw);
  const ink = new THREE.LineBasicMaterial({ color: '#403b34', transparent: true, opacity: .7 });
  mountDoorTrim(root);

  const hingeOnRight = id === 'life';
  const center = hingeOnRight ? -.99 : .99;
  const pickRoot = group(root, '门扇交互');
  const hinge = group(pickRoot, '门轴', [-center, 0, -.085]);
  const height = 2.78, width = 1.98;
  const brush = createBrushReveal();
  const door = { center, height, width, brush };
  const makePart = (parent, name, size, position, base, fill) => {
    const solid = box(parent, name, size, base, position);
    solid.add(new THREE.LineSegments(new THREE.EdgesGeometry(solid.geometry), ink));
    applyDoorBrush(solid, door, fill);
  };
  makePart(hinge, '木门', [width, height, .1], [center, height / 2, 0], '#dedad2', '#d59d61');
  const upper = id === 'studio' ? [2.02, 1.28] : [1.99, 1.28];
  for (const [i, [y, h]] of [upper, [.54, .72]].entries()) {
    const panelWidth = i === 0 && id === 'studio' ? 1.39 : 1.33;
    makePart(hinge, '嵌板外缘', [panelWidth, h, .026], [center, y, .055], '#aaa59a', '#a97545');
    makePart(hinge, '嵌板斜边', [panelWidth - .075, h - .075, .018], [center, y, .065], '#d5d0c5', '#d9a564');
    makePart(hinge, '嵌板', [panelWidth - .15, h - .15, .009], [center, y, .073], '#e8e3d9', '#e7b77b');
  }
  const handleSide = hingeOnRight ? -1 : 1;
  const handleX = center + handleSide * .815;
  const handleY = id === 'life' ? 1.23 : 1.24;
  const metalFill = id === 'studio' ? '#ae844d' : '#898586';
  makePart(hinge, '门把手底座', [.155, .32, .043], [handleX, handleY, .075], '#77736e', metalFill);
  makePart(hinge, '门把手', [.32, .062, .115], [handleX - handleSide * .12, handleY + .04, .13], '#918c83', metalFill);
  for (const y of [.29, 1.43, 2.46]) cylinder(hinge, '门铰链', .023, .023, .14, '#77736e', [0, y, .063]);

  text(root, r.name, [0, 3.19, .004], 1.83, .34, 94);
  mountDoorDecorations(hinge, id, door);
  // Keep the closed doorway pickable as the leaf swings away from the cursor.
  mesh(pickRoot, '门洞交互区域', new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ visible: false }), [0, height / 2, -.035]);
  register(pickRoot, 'door:' + id);
  return { root, hinge, brush, openingSign: hingeOnRight ? -1 : 1, previewAngle: 0 };
}
function shell(world, id, material) {
  const r = ROOMS[id], sign = r.side === 'left' ? -1 : 1, root = group(world, r.name + '内部');
  const wallBottom = -.05;
  // Leave clearance above the carousel's finial in the doorway view.
  const ceilingY = 5;
  const wallTop = ceilingY - .06;
  const wallHeight = wallTop - wallBottom;
  const wallY = (wallTop + wallBottom) / 2;
  box(root, '房间地面', [11, .12, 9], material, [sign * 8.5, -.08, r.z]);
  box(root, '房间后墙', [.12, wallHeight, 9], material, [sign * 14, wallY, r.z]);
  // The side walls meet the back of the hallway wall when the room is visible from the corridor.
  for (const z of [r.z - 4.5, r.z + 4.5]) {
    box(root, '房间侧墙', [11 - corridorWallDepth, wallHeight, .12], material,
      [sign * (8.5 + corridorWallDepth / 2), wallY, z]);
  }
  box(root, '房间天花', [11, .12, 9], material, [sign * 8.5, ceilingY, r.z]);
  return root;
}
export function buildLife(world, register) {
  const center = new THREE.Vector3(12.3, 0, ROOMS.life.z);
  const night = createLifeNight(center);
  const root = group(world, '生活空间');
  const roomShell = shell(root, 'life', night.walls);
  root.add(night.sky, night.stars);
  const rotor = group(root, '照片灯转子', center.toArray());
  buildLampBody(rotor, contactShadowMaterial('rgba(32, 49, 42, .31)'));
  const photoObstructions = rotor.children.slice();

  const frames = [];
  // Lift the white paper in shadow without changing how uploaded photos render.
  const photoPaper = (color, fill) => new THREE.MeshStandardMaterial({
    color, emissive: '#fffdf8', emissiveIntensity: fill, roughness: .86,
  });
  const paper = photoPaper(lampColors.white, .68);
  const backing = photoPaper('#faf9f5', .54);
  const printInset = photoPaper('#fffdf8', .60);
  const wire = createLampFinish({ color: lampColors.yellow, roughness: .47, metalness: .22 });
  const hangingFinish = color => createLampFinish({ color, roughness: .86 });
  const clipMaterials = [lampColors.mint, lampColors.yellow, lampColors.teal, lampColors.mint].map(hangingFinish);
  const beadMaterials = [lampColors.white, lampColors.mint, lampColors.yellow, lampColors.white].map(hangingFinish);
  const charm = new THREE.Shape();
  for (let point = 0; point < 10; point++) {
    const a = Math.PI / 2 + point * Math.PI / 5;
    const radius = point % 2 ? .028 : .058;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (point === 0) charm.moveTo(x, y); else charm.lineTo(x, y);
  }
  charm.closePath();
  const charmGeometry = new THREE.ExtrudeGeometry(charm, { depth: .012, bevelEnabled: false });

  for (let i = 0; i < 16; i++) {
    const lower = i >= 8;
    const slot = i % 8;
    const angle = slot * Math.PI / 4 + (lower ? .32 : 0);
    const radius = lampLayout.canopyRadius - (lower ? .18 : .12);
    const drop = (lower ? 1.74 : 1.02) + [0, .13, -.105, .21][(slot + Number(lower)) % 4];
    const anchor = group(rotor, '掛鏈錨點' + i,
      [Math.cos(angle) * radius, lampLayout.canopyBottom - .052, Math.sin(angle) * radius], Math.PI / 2 - angle);
    const card = group(anchor, '擺動相片');
    const wireLength = drop - .29;
    const tint = i % clipMaterials.length;
    box(card, '浅黄掛繩', [.013, wireLength, .013], wire, [0, -wireLength / 2, 0]);
    sphere(card, '上掛彩珠', .033, beadMaterials[tint], [0, -.12, 0]);
    sphere(card, '掛繩小珠', .022, beadMaterials[0], [0, -wireLength * .59, 0]);

    const print = group(card, '即影即有相紙', [0, -drop, 0]);
    print.rotation.z = [.035, -.077, .054, -.036][slot % 4];
    box(print, '相片背板', [.52, .628, .025], backing, [0, 0, .004]).castShadow = true;
    box(print, '相紙白邊', [.511, .617, .018], paper, [0, 0, .018]);
    box(print, '相紙底面', [.448, .484, .008], printInset, [0, .033, .029]);
    const face = mesh(print, '照片图像', new THREE.PlaneGeometry(.434, .472),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), [0, .033, .035]);
    face.visible = false;
    const caption = text(print, String(i + 1).padStart(2, '0'), [0, -.248, .028], .16, .055, 26);
    caption.material.color.set('#a1aea8');
    box(print, '彩色相片夾', [.073, .117, .044], clipMaterials[tint], [0, .307, .021]);
    sphere(print, '相片下墜珠', .041, beadMaterials[tint], [0, -.338, .019]);
    if (lower || i % 2 === 0) {
      mesh(print, '星星墜飾', charmGeometry, wire, [0, -.42, .011]);
    }
    register(print, 'memory:' + i);
    frames.push({ anchor, card, face, angle: 0, velocity: 0, crossAngle: 0, crossVelocity: 0, phase: i * 1.713 });
  }

  const lamp = buildLampLighting(rotor);
  const displayLights = buildLampRoomLights(root, rotor);

  return {
    root,
    roomShell,
    rotor,
    night,
    photoObstructions,
    frames,
    lamp,
    displayLights,
    windStrength: 0,
    wind() { this.windStrength = 1; },
    update(dt) {
      this.windStrength = Math.max(0, this.windStrength - dt * .33);
      for (const frame of frames) {
        const gust = Math.sin(performance.now() * .0022 + frame.phase) * this.windStrength;
        const target = gust * .16;
        frame.velocity += (target - frame.angle) * 16 * dt;
        frame.velocity *= Math.exp(-4.4 * dt);
        frame.angle += frame.velocity * dt;
        const crossTarget = Math.cos(performance.now() * .0017 + frame.phase * 1.3) * this.windStrength * .045;
        frame.crossVelocity += (crossTarget - frame.crossAngle) * 11 * dt;
        frame.crossVelocity *= Math.exp(-4.8 * dt);
        frame.crossAngle += frame.crossVelocity * dt;
        frame.card.rotation.z = frame.angle;
        frame.card.rotation.x = frame.crossAngle;
      }
    },
    setPhoto(index, url) {
      const frame = frames[index];
      if (!frame) return;
      if (frame.url) URL.revokeObjectURL(frame.url);
      frame.url = url;
      if (!url) {
        frame.face.visible = false;
        frame.face.material.map?.dispose();
        frame.face.material.map = null;
        frame.face.material.needsUpdate = true;
        return;
      }
      new THREE.TextureLoader().load(url, texture => {
        texture.colorSpace = THREE.SRGBColorSpace;
        if (frame.url !== url) {
          texture.dispose();
          return;
        }
        const { width, height } = frame.face.geometry.parameters;
        const apertureAspect = width / height;
        const imageAspect = texture.image.width / texture.image.height;
        texture.repeat.set(Math.min(1, apertureAspect / imageAspect), Math.min(1, imageAspect / apertureAspect));
        texture.offset.set((1 - texture.repeat.x) / 2, (1 - texture.repeat.y) / 2);
        frame.face.material.map?.dispose();
        frame.face.material.map = texture;
        frame.face.material.needsUpdate = true;
        frame.face.visible = true;
      });
    },
  };
}
function cloud(parent, xyz, scale = 1) {
  const root = group(parent, '手绘云朵', xyz);
  root.scale.setScalar(scale);
  const lobes = [
    [-.72, -.02, .25, .44], [-.42, .12, .12, .56],
    [0, .18, .08, .62], [.43, .1, .14, .54], [.75, -.04, .28, .4],
  ];
  for (const [x, y, z, radius] of lobes) {
    const puff = sphere(root, '云朵团块', radius, '#f4f4f0', [x, y, z]);
    puff.scale.set(1.2, .72, .78);
  }
  const shadow = box(root, '云朵底面', [1.55, .045, .46], '#dddcd6', [0, -.22, .12]);
  shadow.rotation.z = -.025;
  return root;
}
