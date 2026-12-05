import * as THREE from './vendor/three.module.js';
import gsap from './vendor/gsap-core.js';
import { AWARDS, SKILLS } from './content.js';
import { ROOMS, ROUTE } from './journey.js';
import { group, mesh } from './scene-builders.js';

const ink = '#514d49';
const portraitHeading = {
  weight: 900,
  family: '"Arial Rounded MT Bold", "Arial Black", "Trebuchet MS", sans-serif',
  fill: '#fbfaf8',
  outline: { color: '#6e6760', width: 1.7 },
};
const portraitCaption = { weight: 400, fill: '#686158' };
const cloudContours = [
  'M 9 93 Q 2 73 25 69 Q 22 43 52 40 Q 66 38 78 47 Q 79 11 117 10 Q 152 8 164 35 Q 184 15 209 26 Q 230 33 230 55 Q 255 48 267 66 Q 274 74 273 83 Q 297 82 298 101 Q 299 127 267 127 Q 253 142 227 132 Q 209 148 182 135 Q 163 153 137 138 Q 108 153 87 136 Q 62 149 42 132 Q 10 135 9 111 Q 1 102 9 93 Z',
  'M 8 120 Q 5 108 30 107 Q 38 92 64 94 Q 67 76 92 75 Q 89 53 114 52 Q 117 22 146 22 Q 167 21 172 48 Q 190 35 198 60 Q 220 56 228 79 Q 249 80 253 97 Q 278 94 286 108 Q 309 108 311 119 Q 274 132 232 124 Q 205 121 174 128 Q 145 139 122 126 Q 89 120 64 127 Q 35 134 8 120 Z',
  'M 11 105 Q 9 85 34 80 Q 37 55 62 55 Q 77 55 87 61 Q 92 29 123 22 Q 160 14 175 47 Q 198 25 224 37 Q 242 46 243 64 Q 266 60 275 81 Q 300 77 304 100 Q 308 122 277 127 Q 262 141 232 133 Q 220 147 192 137 Q 171 150 147 138 Q 113 151 93 137 Q 63 149 48 132 Q 11 136 11 105 Z',
];

function texture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function illustration(parent, name, map, dimensions, position) {
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  return mesh(parent, name, new THREE.PlaneGeometry(...dimensions), material, position);
}

function label(parent, value, position, width, height, size, {
  weight = 600, family = '"Trebuchet MS", "Microsoft YaHei", sans-serif', fill = ink, outline,
} = {}) {
  const map = texture(720, Math.ceil(720 * height / width), (ctx, w, h) => {
    ctx.font = `${weight} ${Math.round(size * w / width)}px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = fill;
    ctx.fillText(value, w / 2, h * .53, w - 12);
    if (outline) {
      ctx.lineWidth = outline.width;
      ctx.strokeStyle = outline.color;
      ctx.strokeText(value, w / 2, h * .53, w - 12);
    }
  });
  return illustration(parent, value, map, [width, height], position);
}

function splitCaption(caption, firstPhrase) {
  const { width, height } = caption.geometry.parameters;
  const canvas = caption.material.map.image;
  const ctx = canvas.getContext('2d');
  const leftWidth = ctx.measureText(firstPhrase).width;
  const totalWidth = ctx.measureText(caption.name).width;
  const seam = .5 + (leftWidth - totalWidth / 2) / canvas.width;
  const secondPhrase = caption.name.slice(firstPhrase.length);
  const halves = [[firstPhrase, 0, seam], [secondPhrase, seam, 1]].map(([name, start, end]) => {
    const geometry = new THREE.PlaneGeometry(width * (end - start), height);
    // Sample adjacent parts of the original line so the resting layout stays intact.
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, THREE.MathUtils.lerp(start, end, uv.getX(i)));
    return mesh(caption.parent, name, geometry, caption.material.clone(),
      [caption.position.x + width * ((start + end) / 2 - .5), caption.position.y, caption.position.z]);
  });
  caption.removeFromParent();
  caption.geometry.dispose();
  caption.material.dispose();
  return halves;
}

function paperBackground() {
  return texture(768, 512, (ctx, w, h) => {
    const wash = ctx.createRadialGradient(w * .5, h * .43, 50, w * .5, h * .43, w * .65);
    wash.addColorStop(0, '#fcfbf8');
    wash.addColorStop(1, '#f1efec');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);
    let seed = 137;
    for (let i = 0; i < 14500; i++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const x = (seed >>> 3) % w;
      const y = (seed >>> 12) % h;
      ctx.fillStyle = i % 2 ? '#fff6' : '#514d490b';
      ctx.fillRect(x, y, i % 7 === 0 ? 2 : 1, 1);
    }
  });
}

function cloudTexture(contour) {
  return texture(640, 320, ctx => {
    ctx.scale(2, 2);
    const shape = new Path2D(contour);
    const wash = ctx.createLinearGradient(0, 18, 0, 150);
    wash.addColorStop(0, '#f7f6f4');
    wash.addColorStop(.7, '#e7e5e2');
    wash.addColorStop(1, '#dad7d4');
    ctx.fillStyle = wash;
    ctx.fill(shape);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#67615caa';
    ctx.lineWidth = 1.3;
    ctx.stroke(shape);
    ctx.translate(1.2, 1.2);
    ctx.lineWidth = .65;
    ctx.strokeStyle = '#88817b82';
    ctx.stroke(shape);
  });
}

function addClouds(root) {
  const maps = cloudContours.map(cloudTexture);
  const arrangement = [
    [4.8, -.3, -3.1, 3.0, 0, -.10], [5.5, 3.22, -3.6, 2.8, 2, .12],
    [6.1, .21, 3.26, 2.67, 0, -.08], [6.4, 2.43, 2.86, 1.18, 1, .02],
    [7.1, 1.22, -2.74, 1.84, 1, .07], [7.65, 2.67, -2.31, .79, 2, -.06],
    [7.8, .48, -2.92, 1.14, 0, -.04], [8.35, 3.49, 4.43, 2.3, 2, .06],
    [8.65, 1.14, 4.22, 1.54, 1, -.04], [10.3, 2.04, -4.12, 1.51, 2, .03],
    [11.2, -.33, 3.38, 2.6, 1, .07], [12.0, 3.05, 3.26, 1.43, 0, -.07],
  ];
  const clouds = [];
  for (const [section, offset] of [0, 13.8, 28, ROUTE.aboutDistance].entries()) {
    for (const [index, [distance, y, side, width, style, tilt]] of arrangement.entries()) {
      const lane = section % 2 ? -side : side;
      const cloud = illustration(root, '手绘云朵', maps[style], [width, width / 2],
        [ROOMS.about.x - distance - offset, y, ROOMS.about.z - lane]);
      cloud.rotation.set(tilt, Math.PI / 2, 0, 'YXZ');
      cloud.renderOrder = -1;
      clouds.push({
        cloud, lane, y, section, width, opacity: distance < 7 ? .9 : .67,
        phase: index * 1.91 + section * 1.13,
        driftRate: .34 + width * .085,
      });
    }
  }
  return clouds;
}

function addPortrait(station, lineMap, fillMap, hitTest, register) {
  const heading = label(station, "Welcome Crystal's World", [0, 1.21, 0], 4.3, .56, .39, portraitHeading);
  const portrait = illustration(station, 'Crystal 人物插画', lineMap, [3.38, 3.38 * 354 / 648], [0, -.19, 0]);
  const tint = { value: 0 };
  portrait.userData.hitTest = hitTest;
  portrait.material.alphaTest = .04;
  portrait.material.onBeforeCompile = shader => {
    shader.uniforms.portraitTint = tint;
    shader.uniforms.portraitFill = { value: fillMap };
    shader.fragmentShader = 'uniform float portraitTint;\nuniform sampler2D portraitFill;\n' + shader.fragmentShader;
    // The line texture supplies the original silhouette and ink in both states.
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      const float inkLimit = 0.034;
      vec3 pigment = texture2D(portraitFill, vMapUv).rgb;
      vec3 ink = min(diffuseColor.rgb, vec3(inkLimit));
      vec3 paper = diffuseColor.rgb - ink;
      vec3 paint = max((pigment - inkLimit) / (1.0 - inkLimit), vec3(0.0));
      diffuseColor.rgb = ink + paper * mix(vec3(1.0), paint, portraitTint);
    `);
  };
  register(portrait, 'about-portrait', amount => { tint.value = fillMap.image ? amount : 0; });
  return { heading, portrait };
}

const awardArt = [
  'M 133 113 L 187 113 L 182 148 Q 177 167 160 169 Q 141 167 137 148 Z M 133 122 L 118 122 Q 118 148 137 150 M 187 122 L 202 122 Q 202 148 183 150 M 160 169 L 160 184 M 143 190 L 177 190 L 174 183 L 146 183 Z',
  'M 198 146 A 38 38 0 1 1 122 146 A 38 38 0 1 1 198 146 M 180 146 A 20 20 0 1 1 140 146 A 20 20 0 1 1 180 146 M 137 176 L 130 194 L 144 190 L 152 200 L 160 184 M 183 176 L 190 194 L 176 190 L 168 200 L 160 184',
  'M 133 109 Q 122 109 122 121 L 122 185 L 177 185 M 133 109 L 194 109 Q 184 109 184 121 L 184 152 M 138 128 L 171 128 M 138 140 L 166 140 M 138 152 L 161 152 M 196 168 A 13 13 0 1 1 170 168 A 13 13 0 1 1 196 168 M 177 179 L 171 195 L 182 189 L 187 197 L 192 179',
];

const headingLetters = {
  A: 'M 4 89 Q 7 79 13 65 L 34 12 Q 35 8 40 8 L 63 9 Q 67 9 69 15 L 95 91 Q 96 97 90 96 L 72 96 Q 65 96 64 91 L 60 80 L 36 79 L 31 91 Q 29 96 24 96 L 9 95 Q 3 95 4 89 Z M 42 58 L 55 59 L 49 38 Z',
  W: 'M 6 12 Q 6 8 11 8 L 32 9 Q 36 9 36 14 L 41 58 L 50 32 Q 51 28 56 29 L 67 29 Q 70 29 72 34 L 81 60 L 88 14 Q 89 9 94 9 L 113 11 Q 118 11 117 16 L 102 89 Q 101 96 96 97 L 76 95 Q 71 95 69 89 L 60 66 L 50 90 Q 48 96 43 96 L 23 94 Q 19 94 18 89 Z',
  R: 'M 8 10 Q 8 7 13 8 L 48 8 Q 77 8 89 25 Q 104 49 81 67 L 96 89 Q 100 96 94 97 L 69 96 Q 65 96 63 91 L 50 70 L 40 70 L 39 92 Q 39 96 34 96 L 12 95 Q 7 94 7 90 Z M 40 32 L 40 48 L 48 48 Q 61 48 60 39 Q 60 32 48 32 Z',
  D: 'M 9 11 Q 9 8 14 8 L 48 9 Q 93 11 97 48 Q 102 92 58 96 Q 38 98 12 95 Q 7 95 7 90 Z M 39 31 L 38 72 L 48 71 Q 66 70 66 51 Q 65 33 48 31 Z',
  S: 'M 13 71 L 32 68 Q 36 68 39 73 Q 43 79 55 79 Q 65 79 64 74 Q 62 69 48 68 Q 22 65 13 55 Q 3 43 9 28 Q 15 9 45 8 Q 78 6 90 26 Q 93 32 92 39 Q 91 43 87 43 L 66 42 Q 62 42 60 38 Q 57 31 48 32 Q 38 32 39 37 Q 40 41 55 43 Q 79 46 90 58 Q 102 74 89 88 Q 76 100 51 99 Q 23 98 12 86 Q 5 78 8 73 Z',
  K: 'M 9 10 Q 9 7 14 8 L 37 9 Q 41 9 41 13 L 39 36 L 62 11 Q 65 8 70 9 L 91 10 Q 98 11 94 16 L 66 50 L 92 89 Q 97 97 91 97 L 67 96 Q 63 96 60 92 L 40 65 L 39 92 Q 39 96 34 96 L 12 94 Q 7 94 7 88 Z',
  I: 'M 11 9 L 36 9 Q 41 9 40 15 L 39 60 L 40 91 Q 40 96 35 96 L 10 95 Q 5 94 6 89 L 7 47 L 6 14 Q 6 9 11 9 Z',
  L: 'M 12 9 L 37 10 Q 42 10 41 15 L 39 71 L 73 70 Q 81 70 80 76 L 76 92 Q 75 97 70 97 L 12 96 Q 7 96 7 90 L 8 15 Q 8 9 12 9 Z',
};

function drawnHeading(station, name, letters, textureWidth, width, y) {
  const map = texture(textureWidth * 2, 244, ctx => {
    ctx.scale(2, 2);
    ctx.lineJoin = 'round';
    for (const [letter, x, top, tilt] of letters) {
      const glyph = new Path2D(headingLetters[letter]);
      ctx.save();
      ctx.translate(x, top);
      ctx.rotate(tilt);
      ctx.fillStyle = '#faf9f7';
      ctx.fill(glyph, 'evenodd');
      ctx.lineWidth = 1.65;
      ctx.strokeStyle = '#5e5955';
      ctx.stroke(glyph);
      ctx.translate(.45, .55);
      ctx.lineWidth = .85;
      ctx.strokeStyle = '#57514d47';
      ctx.stroke(glyph);
      ctx.restore();
    }
  });
  return illustration(station, name, map, [width, .68], [0, y, 0]);
}

const awardPaperEdge = 'M 13 66 C 12 44 25 32 46 26 L 80 25 L 84 30 L 88 25 Q 131 27 179 25 L 229 25 L 233 29 L 239 25 Q 277 27 312 25 C 334 27 350 42 351 62 L 350 101 L 347 105 L 351 110 L 350 168 L 352 191 L 348 194 L 351 199 L 350 217 C 349 237 332 250 313 254 L 275 254 L 273 248 L 269 253 L 196 252 L 191 255 L 109 253 L 105 248 L 101 253 L 48 253 C 29 250 15 237 13 220 L 14 189 L 10 185 L 14 180 L 13 122 L 16 118 L 12 115 Z';
const awardCorner = 'M 2 27 Q 10 19 24 24 Q 22 9 34 2 M 5 35 C 8 24 18 29 14 35 Q 10 37 10 33 M 29 14 C 30 5 43 6 45 10 Q 43 14 39 11 Q 38 8 41 9';

function drawAwardPaper(ctx) {
  const edge = new Path2D(awardPaperEdge);
  const wash = ctx.createLinearGradient(0, 22, 0, 255);
  wash.addColorStop(0, '#eae8e5');
  wash.addColorStop(.65, '#e2e0de');
  wash.addColorStop(1, '#dcdbd8');
  ctx.fillStyle = wash;
  ctx.fill(edge);
  ctx.strokeStyle = '#787570af';
  ctx.lineWidth = 1.2;
  ctx.stroke(edge);

  const corner = new Path2D(awardCorner);
  const fold = new Path2D('M 1 29 Q 7 10 34 2 Q 22 11 24 24 Q 10 20 1 29 Z');
  ctx.save();
  ctx.clip(edge);
  for (const [x, y, flipX, flipY] of [[13, 25, 1, 1], [351, 25, -1, 1], [13, 254, 1, -1], [351, 254, -1, -1]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flipX, flipY);
    ctx.fillStyle = '#f3f1eeae';
    ctx.fill(fold);
    ctx.strokeStyle = '#8c868073';
    ctx.lineWidth = 1.15;
    ctx.stroke(corner);
    ctx.restore();
  }
  ctx.restore();
}

function addAwards(station, register) {
  const heading = drawnHeading(station, 'AWARDS', [
    ['A', 16, 10, -.036], ['W', 111, 8, .024], ['A', 229, 11, -.014],
    ['R', 326, 8, .026], ['D', 427, 11, -.022], ['S', 529, 8, .018],
  ], 640, 3.56, 1.62);
  const cards = AWARDS.map(({ name }, index) => {
    const map = texture(728, 560, ctx => {
      ctx.scale(2, 2);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      drawAwardPaper(ctx);
      // Keep the existing icon and VIEW art centered at their original scale.
      ctx.translate(22, 0);
      ctx.strokeStyle = '#72665a';
      ctx.lineWidth = 2.2;
      ctx.stroke(new Path2D(awardArt[index]));
      ctx.fillStyle = '#fffdf7';
      ctx.beginPath();
      ctx.roundRect(109, 211, 102, 30, 6);
      ctx.fill();
      ctx.stroke();
    });
    const column = index - 1;
    const card = group(station, name, [column * 1.96, [-.17, .46, -.36][index], [.04, -.07, .01][index]]);
    const sheet = illustration(card, '手绘奖项卡', map, [1.68 * 728 / 640, 1.47], [0, 0, 0]);
    label(card, name, [0, .34, .004], 1.35, .24, .203);
    if (index === 1) label(card, '☆', [0, -.035, .004], .18, .2, .17);
    label(card, 'VIEW', [0, -.456, .004], .5, .14, .12);
    const paper = new THREE.Color('#ffffff');
    const highlighted = new THREE.Color('#eed8bc');
    register(card, 'award:' + index, amount => sheet.material.color.copy(paper).lerp(highlighted, amount));
    return { card, column, departure: [-2.05, 2.02, 2.82][index] };
  });
  return { heading, cards };
}

const skillNameStyle = {
  weight: 900,
  family: '"Arial Rounded MT Bold", "Arial Black", "Trebuchet MS", sans-serif',
  fill: '#faf9f7',
  outline: { color: '#514a43', width: 3.5 },
};

const restingSkill = {
  balloonScale: 1, balloonY: 0, balloonTilt: 0, balloonOpacity: 1,
  nameY: 0, nameOpacity: 0, burstScale: .42, burstOpacity: 0,
};

function renderSkillPop(item, frame, opacity) {
  item.art.visible = frame.balloonOpacity > .01;
  item.art.position.y = frame.balloonY;
  item.art.rotation.z = frame.balloonTilt;
  item.art.scale.setScalar(frame.balloonScale);
  item.shape.material.opacity = item.mark.material.opacity = frame.balloonOpacity * opacity;
  item.name.visible = frame.nameOpacity > .01;
  item.name.position.y = frame.nameY;
  item.name.material.opacity = frame.nameOpacity * opacity;
  item.burst.visible = frame.burstOpacity > .01;
  item.burst.scale.setScalar(frame.burstScale);
  item.burst.material.opacity = frame.burstOpacity * opacity;
}

function finishSkillPop(item, opacity) {
  item.motion.timeline.kill();
  item.motion = null;
  renderSkillPop(item, restingSkill, opacity);
}

function startSkillPop(reducedMotion) {
  const frame = { ...restingSkill };
  const timeline = gsap.timeline({ paused: true });
  if (reducedMotion) {
    frame.balloonOpacity = 0;
    frame.nameOpacity = 1;
    timeline.set(frame, { balloonOpacity: 1, nameOpacity: 0 }, 3.3);
  } else {
    timeline
      .to(frame, { balloonScale: 1.23, duration: .13, ease: 'power2.out' }, 0)
      .set(frame, { balloonOpacity: 0, balloonScale: 1 }, .13)
      .set(frame, { burstOpacity: .90 }, .10)
      .to(frame, { burstScale: 1.30, burstOpacity: 0, duration: .34, ease: 'power2.out' }, .10)
      .to(frame, { nameY: .10, nameOpacity: 1, duration: .24, ease: 'power2.out' }, .14)
      .to(frame, { nameOpacity: 0, nameY: .27, duration: .58, ease: 'sine.in' }, 2.93)
      .set(frame, { balloonY: -7.4, balloonTilt: -.09, balloonOpacity: 1 }, 3.65)
      .to(frame, { balloonY: 0, duration: 1.60, ease: 'power2.out' }, 3.65)
      .to(frame, { balloonTilt: 0, duration: 1.60, ease: 'sine.inOut' }, 3.65);
  }
  return { frame, timeline, elapsed: 0, duration: timeline.duration() };
}

function addSkills(station, register) {
  const heading = drawnHeading(station, 'SKILLS', [
    ['S', 14, 7, -.036], ['K', 112, 10, .024], ['I', 210, 9, -.012],
    ['L', 252, 10, .018], ['L', 335, 8, .030], ['S', 421, 9, -.019],
  ], 528, 3.05, 1.72);
  const body = new Path2D('M 66 12 C 97 11 115 35 108 61 C 103 84 79 104 64 111 C 48 102 24 84 20 60 C 15 33 35 12 66 12 Z');
  const map = texture(256, 368, ctx => {
    ctx.scale(2, 2);
    const wash = ctx.createRadialGradient(79, 35, 6, 66, 56, 62);
    wash.addColorStop(0, '#faf9f7');
    wash.addColorStop(.50, '#e9e8e5');
    wash.addColorStop(1, '#cecbc6');
    ctx.fillStyle = wash;
    ctx.fill(body);
    ctx.strokeStyle = '#5e5852b8';
    ctx.lineWidth = 1.38;
    ctx.stroke(body);
    ctx.strokeStyle = '#90867d';
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D('M 32 50 Q 35 32 48 28 M 65 111 L 58 119 L 70 120 Z M 64 120 C 91 137 45 145 65 157 Q 79 169 62 176'));
  });
  const hitRegion = map.image.getContext('2d');
  const burstMap = texture(320, 320, ctx => {
    ctx.scale(2, 2);
    ctx.strokeStyle = '#7b6e61';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.55;
    ctx.stroke(new Path2D(
      'M 75 42 Q 71 29 72 20 M 100 44 L 113 33 M 115 66 Q 129 61 140 62 M 115 92 L 128 97 ' +
      'M 100 112 Q 103 123 111 133 M 74 118 L 70 139 M 47 108 Q 36 116 31 118 M 43 82 L 23 80 M 50 56 L 37 45',
    ));
  });
  const positions = [
    [-1.75, 1.03, -.34, .77], [-2.75, .30, .18, 1.13], [-3.78, -.55, -.24, .84],
    [-1.38, -.53, -.06, .90], [-3.89, .60, -.55, .74], [2.93, 1.04, -.57, .79],
    [-.53, .52, .42, 1.23], [1.15, .59, .34, 1.10], [2.80, .18, .29, 1.20],
    [2.13, -.73, .14, .85], [4.11, .32, -.38, .72], [-2.54, -.99, -.33, .74],
    [3.71, -.63, -.29, .86], [.50, -.57, -.19, .82],
  ];
  const loader = new THREE.TextureLoader();
  const paper = new THREE.Color('#fff');
  const balloons = SKILLS.map((skill, index) => {
    const [x, y, z, size] = positions[index];
    const balloon = group(station, skill.name, [x, y, z]);
    const art = group(balloon, '气球内容');
    const shape = illustration(art, '手绘技能气球', map, [.78, 1.1], [0, -.18, 0]);
    const icon = loader.load(`./assets/skills/${skill.icon}.png`);
    icon.colorSpace = THREE.SRGBColorSpace;
    const mark = illustration(art, '手绘图标', icon, [.42, .42], [0, .018, .008]);
    const name = label(balloon, skill.name, [0, 0, .021], 1.86, .47, .34, skillNameStyle);
    const burst = illustration(balloon, '爆开笔触', burstMap, [1.32, 1.32], [0, .018, .024]);
    name.visible = false;
    burst.visible = false;
    const item = { balloon, art, position: [x, y, z], homeX: x, size, shape, mark, name, burst, motion: null };
    shape.userData.hitTest = uv => !item.motion && hitRegion.isPointInPath(body, uv.x * map.image.width, (1 - uv.y) * map.image.height);
    const color = new THREE.Color(skill.color);
    register(shape, 'skill:' + index, amount => shape.material.color.copy(paper).lerp(color, .92 * amount));
    return item;
  });
  return { heading, balloons };
}

function paperPlane(root) {
  const map = texture(512, 172, ctx => {
    ctx.scale(2, 2);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#6c655f';
    for (const [path, color] of [
      ['M 128 8 L 245 59 L 244 66 L 164 78 L 128 72 L 93 78 L 12 67 L 11 60 Z', '#d6d0c8'],
      ['M 128 8 L 11 60 L 93 74 L 128 67 Z', '#eeeae6'],
      ['M 128 8 L 245 59 L 164 74 L 128 67 Z', '#f8f6f1'],
    ]) {
      const fold = new Path2D(path);
      ctx.fillStyle = color;
      ctx.fill(fold);
      ctx.stroke(fold);
    }
  });
  const plane = illustration(root, '跟随纸飞机', map, [1.10, .37], [0, 0, 0]);
  plane.renderOrder = 1;
  return plane;
}

export function buildFlight(world, register) {
  const root = group(world, '云端路线');
  const background = paperBackground();
  const clouds = addClouds(root);
  const plane = paperPlane(root);
  const stations = [[-13.2, 6.5], [-27.5, 6.1], [-42.4, 6.8], [-54.5, 6.5]].map(([x, comfortableDistance], index) => {
    const station = group(root, '云端章节' + index, [x, ROUTE.eye, ROOMS.about.z], Math.PI / 2);
    return { station, comfortableDistance, materials: [] };
  });
  const loader = new THREE.TextureLoader();
  let portraitPixels;
  const lineMap = loader.load('./assets/about-avatar-line.png', ({ image }) => {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    portraitPixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  });
  const fillMap = loader.load('./assets/about-avatar-fill.png');
  lineMap.colorSpace = fillMap.colorSpace = THREE.SRGBColorSpace;
  const hitTest = uv => {
    if (!portraitPixels || !uv) return false;
    const { width, height, data } = portraitPixels;
    const x = Math.min(width - 1, Math.floor(uv.x * width));
    const y = Math.min(height - 1, Math.floor((1 - uv.y) * height));
    return data[4 * (y * width + x) + 3] > 96;
  };
  const opening = addPortrait(stations[0].station, lineMap, fillMap, hitTest, register);
  const caption = label(stations[0].station, '一位审美在线、好奇心驱动的设计师',
    [0, -1.30, 0], 3.65, .30, .183, portraitCaption);
  const [leftCaption, rightCaption] = splitCaption(caption, '一位审美在线、');
  const departingText = [
    [opening.heading, -2.55, .55, -.14],
    [leftCaption, -1.90, -.09, -.11],
    [rightCaption, 2.25, -.19, -.14],
  ].map(([layer, slide, lift, tilt]) => ({ layer, rest: layer.position.clone(), slide, lift, tilt }));
  const awardsStation = stations[1].station;
  const { heading: awardsHeading, cards } = addAwards(awardsStation, register);
  const { heading: skillsHeading, balloons } = addSkills(stations[2].station, register);
  const finale = stations[3].station;
  addPortrait(finale, lineMap, fillMap, hitTest, register);
  const resumeAnchor = new THREE.Object3D();
  resumeAnchor.position.set(0, -1.46, 0);
  finale.add(resumeAnchor);
  for (const { station, materials } of stations) {
    station.traverse(object => { if (object.isMesh) materials.push(object.material); });
  }

  let compact = 0;
  let narrowFit = 1;
  let awardFit = 1;
  let elapsed = 0;
  const ease = THREE.MathUtils.smoothstep;
  return {
    root, background, resumeAnchor,
    fit(aspect) {
      compact = 1 - ease(aspect, .52, 1.23);
      narrowFit = Math.min(1, aspect / .55);
      awardFit = Math.min(1, aspect / .64);
      const skillsCompact = 1 - ease(aspect, .62, 1.55);
      for (const [index, item] of balloons.entries()) {
        const { balloon, position, size, name } = item;
        const row = Math.floor(index / 4);
        const column = index % 4;
        const columns = Math.min(4, balloons.length - row * 4);
        const narrowX = (column - (columns - 1) / 2) * 1.01;
        const narrowY = 1.01 - row * .70 + (column % 2 ? -.044 : .025);
        item.homeX = THREE.MathUtils.lerp(position[0], narrowX, skillsCompact);
        balloon.position.set(
          item.homeX,
          THREE.MathUtils.lerp(position[1], narrowY, skillsCompact),
          THREE.MathUtils.lerp(position[2], 0, skillsCompact),
        );
        balloon.scale.setScalar(THREE.MathUtils.lerp(size, .79, skillsCompact));
        name.scale.setScalar(THREE.MathUtils.lerp(1, .74, skillsCompact));
      }
      plane.scale.setScalar((1 - compact * .23) * narrowFit);
    },
    update(progress, cameraX, dt, reducedMotion) {
      if (!reducedMotion) elapsed += dt;
      const opacities = [
        1 - ease(progress, .105, .164),
        ease(progress, .155, .255) * (1 - ease(progress, .427, .487)),
        ease(progress, .473, .57) * (1 - ease(progress, .787, .852)),
        ease(progress, .847, .944),
      ];
      // The departures follow room progress so reversing the flight restores each composition.
      const spread = reducedMotion ? [0, 0, 0, 0] : [
        ease(progress, .009, .147),
        ease(progress, .36, .466),
        ease(progress, .70, .825),
        0,
      ];
      const spreadFit = 1 - compact * .36;
      opening.portrait.position.x = spreadFit * 3.45 * (reducedMotion ? 0 : ease(progress, .054, .145));
      awardsHeading.position.x = -1.95 * spread[1] * spreadFit;
      skillsHeading.position.x = 2.05 * spread[2] * spreadFit;
      for (const { card, column, departure } of cards) {
        card.position.x = column * (1.96 - compact * .18) + departure * spread[1] * spreadFit;
      }
      for (const { balloon, homeX } of balloons) {
        const side = THREE.MathUtils.clamp(homeX / .38, -1, 1);
        balloon.position.x = homeX + side * (2.08 + Math.abs(homeX) * .20) * spread[2] * spreadFit;
      }
      for (const [index, { station, comfortableDistance, materials }] of stations.entries()) {
        const opacity = opacities[index];
        station.visible = opacity > .025;
        if (!station.visible) continue;
        const distance = cameraX - station.position.x;
        const approachFit = Math.min(1, distance / comfortableDistance);
        const layoutScale = 1 - compact * (index === 1 ? .43 : .24);
        const viewportFit = index === 1 ? awardFit : narrowFit;
        station.scale.setScalar(layoutScale * viewportFit * THREE.MathUtils.lerp(1, approachFit, compact));
        for (const material of materials) material.opacity = opacity;
      }
      if (stations[0].station.visible) {
        const travel = reducedMotion ? 0 : ease(progress, .009, .126);
        const bank = reducedMotion ? 0 : ease(progress, .012, .07);
        const opacity = opacities[0] * (reducedMotion ? 1 : 1 - ease(progress, .088, .144));
        for (const { layer, rest, slide, lift, tilt } of departingText) {
          layer.position.set(rest.x + slide * travel, rest.y + lift * travel, rest.z);
          layer.rotation.z = tilt * bank;
          layer.material.opacity = opacity;
        }
      }
      for (const { cloud, lane, y, section, width, phase, driftRate, opacity } of clouds) {
        const distance = cameraX - cloud.position.x;
        cloud.visible = distance > .1 && distance < 17.5;
        if (!cloud.visible) continue;
        const drift = reducedMotion ? 0 : Math.sin(elapsed * driftRate + phase) * (.20 + width * .12);
        const rise = reducedMotion ? 0 : Math.sin(elapsed * .39 + phase) * (.025 + width * .024);
        const outward = Math.sign(lane) * spread[section] * (1 + width * .24) * spreadFit;
        cloud.position.z = ROOMS.about.z - lane * (1 - compact * .48) - drift - outward;
        cloud.position.y = y + rise;
        cloud.material.opacity = opacity * (1 - ease(distance, 10, 17.5));
      }
      const sway = reducedMotion ? 0 : Math.sin(progress * Math.PI * 4);
      plane.position.set(Math.min(cameraX, ROOMS.about.x) - 3.55,
        .51 + Math.sin(elapsed * 1.6) * .033, ROOMS.about.z - sway * .17);
      plane.rotation.set(.018 * sway, Math.PI / 2, .10 * sway, 'YXZ');
      awardsStation.rotation.z = plane.rotation.z;
      for (const item of balloons) {
        const motion = item.motion;
        if (!motion) continue;
        motion.elapsed += dt;
        if (motion.elapsed >= motion.duration) {
          finishSkillPop(item, opacities[2]);
        } else {
          motion.timeline.time(motion.elapsed, true);
          renderSkillPop(item, motion.frame, opacities[2]);
        }
      }
    },
    popSkill(index, reducedMotion) {
      const item = balloons[index];
      if (!item || item.motion) return false;
      item.motion = startSkillPop(reducedMotion);
      return true;
    },
    resetSkillPops() {
      for (const item of balloons) {
        if (item.motion) finishSkillPop(item, 1);
      }
    },
  };
}
