import * as THREE from './vendor/three.module.js';
import { contactShadowMaterial, mesh, group } from './scene-builders.js';
import { ROOMS } from './journey.js';
import { PROJECTS } from './content.js';

const ink = new THREE.LineBasicMaterial({ color: '#414141', toneMapped: false });
const softInk = new THREE.LineBasicMaterial({ color: '#a8a8a8', toneMapped: false });
const distantInk = new THREE.LineBasicMaterial({ color: '#cecece', toneMapped: false });

function paper(gray, hatch = .023, shade = .10) {
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(gray, gray, gray, THREE.SRGBColorSpace), toneMapped: false });
  material.onBeforeCompile = shader => {
    shader.uniforms.hatch = { value: hatch };
    shader.uniforms.shade = { value: shade };
    shader.vertexShader = 'varying vec3 paperPoint; varying vec3 paperNormal;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec4 surface = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        surface = instanceMatrix * surface;
      #endif
      paperPoint = (modelMatrix * surface).xyz;
      paperNormal = normalize(mat3(modelMatrix) * normal);
    `);
    shader.fragmentShader = 'varying vec3 paperPoint; varying vec3 paperNormal; uniform float hatch; uniform float shade;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 n = normalize(paperNormal);
      float light = max(0.0, dot(n, normalize(vec3(.65, .65, -.4))));
      float pencil = (paperPoint.x + paperPoint.y + paperPoint.z * .7) * 96.0;
      float stroke = smoothstep(.80, 1.0, sin(pencil + .12 * sin(pencil * .11)));
      stroke *= 1.0 - smoothstep(.7, 2.6, fwidth(pencil));
      float grain = fract(sin(dot(floor(paperPoint * 420.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      outgoingLight *= 1.0 - shade * (1.0 - light) - hatch * (stroke + .3 * grain);
      #include <opaque_fragment>
    `);
  };
  return material;
}

const white = paper(.98, .043);
const light = paper(.92, .046);
const gray = paper(.79, .05);
const dark = paper(.37, 0);
const sky = paper(.997, .008, 0);
const far = paper(.94, .007, .02);
const city = paper(.92, .01, .035);
const railing = paper(.95, .018, .085);

function outlined(parent, name, geometry, material, position, edge = ink) {
  const object = mesh(parent, name, geometry, material, position);
  if (edge) object.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 35), edge));
  return object;
}

const box = (parent, name, size, material, position, edge) =>
  outlined(parent, name, new THREE.BoxGeometry(...size), material, position, edge);

function bar(parent, name, from, to, width, depth, material) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const direction = end.clone().sub(start);
  const object = box(parent, name, [width, direction.length(), depth], material, start.lerp(end, .5).toArray());
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
}

function stroke(parent, points, material = ink) {
  const vertices = points.map(point => new THREE.Vector3(...point));
  parent.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(vertices), material));
}

function strokes(parent, paths, material) {
  const positions = [];
  for (const points of paths) {
    for (let i = 1; i < points.length; i++) positions.push(...points[i - 1], ...points[i]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  parent.add(new THREE.LineSegments(geometry, material));
}

function curve(parent, points, material = ink) {
  const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.getPoints(28)), material);
  parent.add(line);
}

function profile(parent, name, shape, depth, material, position, edge) {
  return outlined(parent, name, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }), material, position, edge);
}

function roundRect(width, height, radius) {
  const x = width / 2, y = height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.quadraticCurveTo(x, -y, x, -y + radius);
  shape.lineTo(x, y - radius);
  shape.quadraticCurveTo(x, y, x - radius, y);
  shape.lineTo(-x + radius, y);
  shape.quadraticCurveTo(-x, y, -x, y - radius);
  shape.lineTo(-x, -y + radius);
  shape.quadraticCurveTo(-x, -y, -x + radius, -y);
  return shape;
}

function balcony(root) {
  box(root, '白纸天空', [120, 65, .12], sky, [0, 3, -28], null);
  box(root, '阳台地板', [130, .11, 11.6], paper(.90, .02, .045), [0, -.06, 3.2], null);
  const plankLines = new THREE.LineBasicMaterial({ color: '#cacaca', toneMapped: false });
  const grainLines = new THREE.LineBasicMaterial({ color: '#d4d4d4', toneMapped: false });
  const planks = [], grain = [];
  for (let row = 0; row < 27; row++) {
    const z = -1.5 + row * .39;
    planks.push([[-20, .002, z], [20, .002, z]]);
    for (let column = -7; column <= 7; column++) {
      const x = column * 2.45 + row % 3 * .68;
      planks.push([[x, .003, z], [x, .003, z + .39]]);
      for (let i = 0; i < 3; i++) {
        const offset = Math.sin(row * 3.4 + column * 1.3 + i * 2.3);
        const start = x + .39 + offset * .34;
        const depth = z + .09 + i * .078 + offset * .027;
        grain.push([[start, .004, depth], [start + .61, .004, depth + .007], [start + .96 + offset * .5, .004, depth - .006]]);
      }
    }
  }
  strokes(root, planks, plankLines);
  strokes(root, grain, grainLines);

  for (let i = -21; i <= 21; i++) {
    const x = i * .87;
    const height = .55 + .27 * (1 + Math.sin(i * 5.2));
    const width = .58 + .10 * Math.cos(i * 4.4);
    box(root, '远处建筑', [width, height + 2, .64], i % 3 ? city : far, [x, height / 2 - 1, -5.4 - .3 * Math.cos(i)], distantInk);
    if (i % 3 === 0) {
      const roof = new THREE.Shape();
      roof.moveTo(-width * .62, 0);
      roof.lineTo(-width * .35, .18);
      roof.lineTo(width * .33, .18);
      roof.lineTo(width * .62, 0);
      roof.closePath();
      profile(root, '屋顶', roof, .6, far, [x, height, -5.7], distantInk);
      box(root, '屋顶烟囱', [.08, .24, .12], far, [x + .09, height + .23, -5.35], distantInk);
    }
    if (i % 7 === 2 || i % 7 === -5) {
      stroke(root, [[x, 0, -6], [x, 1.5, -6], [x + .82, 1.35, -6], [x - .43, 1.35, -6], [x, 1.5, -6]], distantInk);
      stroke(root, [[x + .69, 1.35, -6], [x + .69, 1.05, -6]], distantInk);
    }
  }

  const railZ = -1.78;
  box(root, '阳台扶手', [34, .115, .23], railing, [0, 1.01, railZ], softInk);
  box(root, '栏杆底座', [34, .09, .25], railing, [0, .055, railZ], softInk);
  const baluster = new THREE.LatheGeometry([
    [.056, 0], [.056, .04], [.039, .055], [.028, .15], [.039, .26], [.021, .39],
    [.025, .58], [.04, .68], [.04, .75], [.058, .77], [.058, .87],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  const posts = new THREE.InstancedMesh(baluster, railing, 111);
  posts.name = '阳台车木栏杆';
  const transform = new THREE.Matrix4();
  const profiles = [];
  for (let i = 0; i < posts.count; i++) {
    const x = (i - 55) * .30;
    posts.setMatrixAt(i, transform.makeTranslation(x, .09, railZ));
    for (const sign of [-1, 1]) {
      profiles.push(baluster.parameters.points.map(({ x: radius, y }) => [x + sign * radius, y + .09, railZ + .013]));
    }
  }
  root.add(posts);
  strokes(root, profiles, softInk);
}

function buildCloudLayers(root) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 304;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  let disposed = false;
  new THREE.ImageLoader().load('./assets/studio-clouds.png', image => {
    if (disposed) return;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const rgba = pixels.data;
    const tones = new Uint8ClampedArray(canvas.width * canvas.height);
    for (let i = 0; i < rgba.length; i += 4) {
      const red = rgba[i], green = rgba[i + 1], blue = rgba[i + 2];
      // Estimate coverage from excess green, then subtract the sampled screen tone at soft edges.
      const alpha = 1 - THREE.MathUtils.clamp((green - Math.max(red, blue) - 5) / 222, 0, 1);
      const gray = alpha > .025 ? ((red + blue) * .5 - 6 * (1 - alpha)) / alpha : 236;
      tones[i / 4] = gray;
      rgba[i + 3] = alpha > .025 ? alpha * 255 : 0;
    }
    // Extend the light paper tone into the ink by one texel to thin the original stroke.
    const width = canvas.width;
    for (let y = 1; y < canvas.height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const p = y * width + x;
        if (!rgba[p * 4 + 3]) continue;
        const lightest = Math.max(tones[p], tones[p - 1], tones[p + 1], tones[p - width], tones[p + width]);
        const softened = THREE.MathUtils.lerp(tones[p], lightest, .86);
        const paperTone = THREE.MathUtils.lerp(117, 240, softened / 255);
        const i = p * 4;
        rgba[i] = rgba[i + 1] = rgba[i + 2] = paperTone;
      }
    }
    context.putImageData(pixels, 0, 0);
    map.needsUpdate = true;
  });

  // Use the complete cloud silhouettes and leave the source's cropped edge clouds out of the loop.
  const paired = [1504, 65, 312, 113];
  const flat = [646, 159, 127, 57];
  const clustered = [109, 212, 169, 73];
  const scalloped = [1263, 227, 150, 70];
  const wispy = [1840, 190, 174, 70];
  const layers = [
    {
      name: '近处云层', depth: -1.9, speed: .13, period: 17, opacity: 1,
      clouds: [[paired, -5.43, 5.40, 4.38], [flat, .15, 4.99, 1.78], [paired, 4.60, 4.73, 2.42], [wispy, 8.05, 5.27, 1.48]],
    },
    {
      name: '远处云层', depth: -2.85, speed: .073, period: 15, opacity: .42,
      clouds: [[clustered, -6.05, 4.18, 1.34], [scalloped, -3.12, 4.40, .78], [flat, -.84, 4.16, .82],
        [scalloped, 2.44, 4.20, 1.02], [wispy, 6.03, 4.26, 1.27]],
    },
  ].map(({ name, depth, speed, period, opacity, clouds }) => {
    const layer = group(root, name, [0, 0, depth]);
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, opacity });
    for (const [[left, top, width, height], x, y, size] of clouds) {
      const geometry = new THREE.PlaneGeometry(size, size * height / width);
      const uv = geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (left + uv.getX(i) * width) / canvas.width,
          1 - (top + (1 - uv.getY(i)) * height) / canvas.height);
      }
      // Tile beyond the sides of the room so wrapping the band is invisible even at an angle.
      for (let tile = -4; tile <= 4; tile++) {
        mesh(layer, '手绘云朵', geometry, material, [x + tile * period, y, 0]);
      }
    }
    return { layer, speed, period };
  });
  return {
    update(dt) {
      for (const { layer, speed, period } of layers) {
        layer.position.x = -((-layer.position.x + speed * dt) % period);
      }
    },
    dispose() {
      disposed = true;
      map.dispose();
    },
  };
}

function drawCoverDetail(context, image, [x, y, w, h], [left, top, width]) {
  const detail = document.createElement('canvas');
  detail.width = w;
  detail.height = h;
  const ink = detail.getContext('2d');
  ink.drawImage(image, x, y, w, h, 0, 0, w, h);
  ink.globalCompositeOperation = 'destination-in';
  ink.filter = 'blur(9px)';
  ink.fillRect(12, 12, w - 24, h - 24);
  context.drawImage(detail, left, top, width, width * h / w);
}

function drawFiveCover(context, image) {
  const { width, height } = context.canvas;
  const background = context.createLinearGradient(0, 0, 0, height);
  background.addColorStop(0, '#f9f1e8');
  background.addColorStop(.45, '#fcf7ef');
  background.addColorStop(1, '#f1ddc0');
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  // Keep the five characters and organ diagram together. Continue the sky and
  // landscape from the illustration's edges to the sides of the taller print.
  const scene = document.createElement('canvas');
  scene.width = width;
  scene.height = height;
  const sky = scene.getContext('2d');
  const left = 725, right = image.width, top = 172, scale = .723;
  const sceneWidth = (right - left) * scale;
  const inset = (width - sceneWidth) / 2;
  const visibleHeight = (height - top) / scale;
  sky.drawImage(image, left, 0, right - left, visibleHeight, inset, top, sceneWidth, height - top);
  const skyHeight = 600;
  sky.drawImage(image, left, 0, 1, skyHeight, 0, top, inset, skyHeight * scale);
  sky.drawImage(image, left - 100, skyHeight, 100, visibleHeight - skyHeight,
    0, top + skyHeight * scale, inset, (visibleHeight - skyHeight) * scale);
  sky.save();
  sky.translate(width, 0);
  sky.scale(-1, 1);
  sky.drawImage(image, right - 32, 0, 32, visibleHeight, 0, top, inset, height - top);
  sky.restore();
  // The old title and leaf extend into the upper left of the illustration crop.
  // Recover the clean sky next to them without affecting the kidney or characters.
  const cleanX = 808, cleanHeight = 446;
  sky.drawImage(image, cleanX, 0, 1, cleanHeight, 0, top,
    inset + (cleanX - left) * scale, cleanHeight * scale);
  const fade = sky.createLinearGradient(0, top, 0, top + 26);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(1, 'white');
  sky.globalCompositeOperation = 'destination-in';
  sky.fillStyle = fade;
  sky.fillRect(0, 0, width, height);
  context.drawImage(scene, 0, 0);

  // Reuse the cover's lettering and color legend, with feathered paper edges.
  drawCoverDetail(context, image, [55, 187, 745, 264], [(width - 460) / 2, 4, 460]);
  drawCoverDetail(context, image, [61, 465, 664, 124], [(width - 324) / 2, 147, 324]);
}

function drawNuoaiCover(context, image) {
  const { width, height } = context.canvas;
  const centerX = width / 2;
  const background = context.createLinearGradient(0, 0, 0, height);
  background.addColorStop(0, '#fff3dc');
  background.addColorStop(.55, '#fffbf1');
  background.addColorStop(1, '#ffe5b3');
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  const iconSize = 328;
  const iconLeft = centerX - iconSize / 2;
  const iconTop = 78;
  context.save();
  context.beginPath();
  context.roundRect(iconLeft, iconTop, iconSize, iconSize, 82);
  context.clip();
  context.drawImage(image, 56, 118, 126, 126, iconLeft, iconTop, iconSize, iconSize);
  context.restore();

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#1d1812';
  context.font = '700 100px "Microsoft YaHei", "PingFang SC", sans-serif';
  context.fillText('诺爱 APP', centerX, 505);
  context.fillStyle = '#554630';
  context.font = '600 38px "Microsoft YaHei", "PingFang SC", sans-serif';
  context.fillText('孕产期情绪陪伴', centerX, 603);
}

function drawOtherCover(context, image) {
  const { width, height } = context.canvas;
  const fit = Math.max(width / image.width, height / image.height);
  const fittedWidth = image.width * fit, fittedHeight = image.height * fit;
  context.drawImage(image, (width - fittedWidth) / 2, (height - fittedHeight) / 2, fittedWidth, fittedHeight);
}

const projectCovers = {
  five: { file: 'studio-five-cover.png', draw: drawFiveCover },
  nuoai: { file: 'studio-nuoai-cover.png', draw: drawNuoaiCover },
  other: { file: 'studio-other-cover.png', draw: drawOtherCover },
};

function projectCoverTextures({ file, draw }) {
  const canvas = document.createElement('canvas');
  canvas.width = 836;
  canvas.height = 750;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.fillStyle = '#fafafa';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const line = new THREE.CanvasTexture(canvas);
  const cover = canvas.cloneNode();
  const color = new THREE.CanvasTexture(cover);
  const paint = image => {
    const { width, height } = canvas;
    draw(cover.getContext('2d'), image);
    color.needsUpdate = true;
    context.drawImage(cover, 0, 0);
    const pixels = context.getImageData(0, 0, width, height);
    context.clearRect(0, 0, width, height);
    context.filter = 'blur(3px)';
    context.drawImage(cover, 0, 0);
    const blurred = context.getImageData(0, 0, width, height).data;
    context.filter = 'none';

    const source = pixels.data;
    for (let i = 0; i < source.length; i += 4) {
      const gray = .213 * source[i] + .715 * source[i + 1] + .072 * source[i + 2];
      const nearby = .213 * blurred[i] + .715 * blurred[i + 1] + .072 * blurred[i + 2];
      // A soft high-pass isolates the contours. Retain just enough tone for text and eyes.
      const contour = Math.max(nearby - gray, .48 * (gray - nearby));
      const ink = 2.2 * contour + .12 * (255 - gray) + .26 * Math.max(0, 160 - gray);
      source[i] = source[i + 1] = source[i + 2] = 251 - ink;
    }
    context.putImageData(pixels, 0, 0);
    line.needsUpdate = true;
  };
  new THREE.ImageLoader().load(`./assets/${file}`, paint);
  return [line, color];
}

function frameClipGeometry(width) {
  // Side profile, drawn in depth and height, with two jaws surrounding the rim.
  const clip = new THREE.Shape();
  clip.moveTo(-.045, -.152);
  clip.quadraticCurveTo(-.071, -.158, -.071, -.135);
  clip.lineTo(-.071, .006);
  clip.quadraticCurveTo(-.071, .056, -.012, .058);
  clip.quadraticCurveTo(.092, .067, .095, .016);
  clip.lineTo(.095, -.143);
  clip.quadraticCurveTo(.095, -.164, .071, -.159);
  clip.lineTo(.071, -.055);
  clip.quadraticCurveTo(.071, -.025, .04, -.025);
  clip.lineTo(-.019, -.025);
  clip.quadraticCurveTo(-.045, -.025, -.045, -.056);
  clip.closePath();
  const eyelet = new THREE.Path();
  eyelet.absarc(0, 0, .017, 0, Math.PI * 2, true);
  clip.holes.push(eyelet);
  return new THREE.ExtrudeGeometry(clip, { depth: width, bevelEnabled: false, curveSegments: 8 });
}

function hangingFrames(root, register) {
  const frameWidth = 1.62;
  const frameHeight = 1.48;
  const spacing = 2.56;
  const openingWidth = 1.36;
  const openingHeight = 1.22;
  const cableDepth = .08;
  const span = 28;
  const cableY = x => 3.42 + .0046 * x * x;
  const cable = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-span, cableY(-span), cableDepth),
    new THREE.Vector3(0, 2 * cableY(0) - cableY(span), cableDepth),
    new THREE.Vector3(span, cableY(span), cableDepth),
  );
  mesh(root, '弧形作品挂绳', new THREE.TubeGeometry(cable, 160, .012, 8, false), dark);

  const rim = roundRect(frameWidth - .028, frameHeight - .028, .024);
  rim.holes.push(roundRect(openingWidth, openingHeight, .014));
  const bevel = new THREE.ExtrudeGeometry(rim, {
    depth: .017, bevelThickness: .011, bevelSize: .014, bevelSegments: 1, curveSegments: 5,
  });
  const clipWidth = .16;
  const clip = frameClipGeometry(clipWidth);
  // Corners of the artwork inside the painted frames, in source image pixels.
  const wayveCorners = [[57, 49], [468, 57], [48, 417], [461, 422]];
  const loader = new THREE.TextureLoader();
  const frames = new Map();
  const hangers = [];
  const back = roundRect(frameWidth - .06, frameHeight - .06, .029);
  const cardstock = new THREE.MeshBasicMaterial({ color: '#eee6d2', toneMapped: false });
  PROJECTS.forEach((project, index) => {
    const x = (index - (PROJECTS.length - 1) / 2) * spacing;
    const hanger = group(root, '相框挂点');
    outlined(hanger, '夹住框顶的挂夹', clip, light, [clipWidth / 2, 0, 0]).rotation.y = -Math.PI / 2;

    const centerY = -frameHeight / 2;
    const rest = new THREE.Vector3(0, centerY - .068, 0);
    const pivot = group(hanger, '翻转画卡', rest.toArray());
    // Size changes use the clamped top edge. The flip uses the frame's center.
    const frameSize = group(pivot, '相框缩放支点', [0, -centerY, 0]);
    const card = group(frameSize, project.name);
    box(card, '画框背板', [frameWidth - .025, frameHeight - .025, .081], gray, [0, centerY, 0]);
    outlined(card, '画框斜边', bevel, white, [0, centerY, .041]);
    profile(card, '画卡背面', back, .003, cardstock, [0, centerY, -.046], softInk);
    const cover = projectCovers[project.id];
    const artwork = new THREE.PlaneGeometry(openingWidth + .005, openingHeight + .005, 8, 8);
    if (project.id === 'wayve') {
      const uv = artwork.attributes.uv;
      const [topLeft, topRight, bottomLeft, bottomRight] = wayveCorners;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);
        const px = THREE.MathUtils.lerp(THREE.MathUtils.lerp(bottomLeft[0], bottomRight[0], u),
          THREE.MathUtils.lerp(topLeft[0], topRight[0], u), v);
        const py = THREE.MathUtils.lerp(THREE.MathUtils.lerp(bottomLeft[1], bottomRight[1], u),
          THREE.MathUtils.lerp(topLeft[1], topRight[1], u), v);
        uv.setXY(i, px / 512, 1 - py / 470);
      }
    }
    const [line, color] = cover ? projectCoverTextures(cover) :
      ['线稿', '填色'].map(suffix => loader.load(`./assets/05工作台作品1_${suffix}.png`));
    for (const [suffix, artState, z, map] of [['线稿', 'line', .045, line], ['填色', 'fill', .047, color]]) {
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      const art = mesh(card, '作品' + suffix, artwork,
        new THREE.MeshBasicMaterial({ map, toneMapped: false }), [0, centerY, z]);
      art.userData.artState = artState;
      art.visible = artState === 'line';
    }
    // Reuse the artwork and geometry on either side of the initial row. Only the
    // color layer needs its own material so a hovered copy can fade independently.
    const repeat = PROJECTS.length * spacing;
    const variants = [0, -1, 1, -2, 2].map((cycle, copy) => {
      const hook = copy ? hanger.clone(true) : hanger;
      const hinge = hook.getObjectByName(pivot.name);
      const size = hinge.getObjectByName(frameSize.name);
      const artworkCard = hinge.getObjectByName(card.name);
      if (copy) {
        root.add(hook);
        const fill = artworkCard.children.find(child => child.userData.artState === 'fill');
        fill.material = fill.material.clone();
      }
      const key = `${project.id}:${copy}`;
      register(artworkCard, `project:${key}`);
      hangers.push({ hook, size, origin: x + cycle * repeat });
      return { id: project.id, key, pivot: hinge, rest };
    });
    frames.set(project.id, variants);
  });
  const track = createFrameTrack(hangers, spacing, cable);
  return {
    projects: createProjectFlip(frames, frameWidth, frameHeight, track),
    track,
  };
}

function createFrameTrack(hangers, spacing, cable) {
  const length = hangers.length * spacing;
  const half = length / 2;
  let offset = 0, remaining = 0;
  const place = value => {
    offset = value >= 0 && value < length ? value : THREE.MathUtils.euclideanModulo(value, length);
    for (const { hook, size, origin } of hangers) {
      // The two ends of the wrap interval lie beyond the visible part of the rope.
      const x = THREE.MathUtils.euclideanModulo(origin + offset + half, length) - half;
      const t = (x - cable.v0.x) / (cable.v2.x - cable.v0.x);
      cable.getPoint(t, hook.position);
      const scale = 1 - .24 * THREE.MathUtils.smoothstep(Math.abs(x), 0, 6);
      // Keep the front face level and its width-to-height ratio fixed, with the
      // original depth so the rim stays between the jaws of the clip.
      size.scale.set(scale, scale, 1);
      hook.updateWorldMatrix(false, true);
    }
  };
  place(0);
  return {
    spacing,
    get offset() { return offset; },
    stop() { remaining = 0; },
    restore(value) {
      remaining = 0;
      place(Number.isFinite(value) ? value : 0);
    },
    move(distance, immediate) {
      if (immediate) {
        remaining = 0;
        place(offset + distance);
      } else remaining += distance;
    },
    update(dt) {
      if (!remaining) return;
      const step = Math.abs(remaining) < .001 ? remaining : THREE.MathUtils.damp(0, remaining, 12, dt);
      remaining -= step;
      place(offset + step);
    },
  };
}

function createProjectFlip(frames, frameWidth, frameHeight, track) {
  let requested = null, active = null, centering = null, progress = 0;
  const forward = new THREE.Vector3();
  const target = new THREE.Vector3();
  const facing = new THREE.Quaternion();
  const rotation = new THREE.Quaternion();
  const xAxis = new THREE.Vector3(1, 0, 0);
  const projection = new THREE.Matrix4();
  const face = new THREE.Matrix4();
  const screen = new THREE.Vector3();
  const findFrame = (id, key, camera) => {
    const variants = frames.get(id);
    if (!variants) return null;
    const exact = variants.find(frame => frame.key === key);
    if (exact || !camera) return exact ?? variants[0];
    let nearest = variants[0], distance = Infinity;
    for (const frame of variants) {
      frame.pivot.parent.getWorldPosition(screen).project(camera);
      if (Math.abs(screen.x) >= distance) continue;
      nearest = frame;
      distance = Math.abs(screen.x);
    }
    return nearest;
  };
  const restore = () => {
    if (active) {
      active.pivot.position.copy(active.rest);
      active.pivot.quaternion.identity();
    }
    active = null;
    centering = null;
    progress = 0;
  };
  return {
    get activeId() { return active?.id ?? requested?.id ?? null; },
    get activeKey() { return (progress === 0 ? requested : active)?.key ?? null; },
    select(key, camera) {
      const [id] = key.split(':');
      const frame = key === requested?.id ? requested : findFrame(id, key, camera);
      if (frame) requested = requested === frame ? null : frame;
    },
    restoreSelection(id, key) {
      restore();
      requested = active = findFrame(id, key);
      if (!active) return;
      const x = active.pivot.parent.position.x;
      if (Math.abs(x) > .00001) track.restore(track.offset - x);
      progress = 1;
    },
    close() {
      if (!active && !requested) return false;
      requested = null;
      return true;
    },
    reset() {
      requested = null;
      restore();
    },
    update(camera, width, height, dt, reducedMotion) {
      if (active && active !== requested && progress === 0) restore();
      if (!active && requested) {
        active = requested;
        const distance = -active.pivot.parent.position.x;
        centering = {
          start: track.offset, distance, elapsed: 0,
          duration: THREE.MathUtils.clamp(.22 + Math.abs(distance) * .075, .28, .7),
        };
      }
      if (!active) return null;
      if (centering) {
        centering.elapsed += dt;
        const aligned = reducedMotion || Math.abs(centering.distance) < .00001 || centering.elapsed >= centering.duration;
        const slide = aligned ? 1 : THREE.MathUtils.smootherstep(centering.elapsed, 0, centering.duration);
        track.restore(centering.start + centering.distance * slide);
        if (aligned) centering = null;
        // Render the centered artwork before beginning the release and flip.
        if (!reducedMotion) return null;
      }
      const opening = active === requested;
      const goal = Number(opening);
      progress = reducedMotion ? goal : THREE.MathUtils.clamp(progress + (opening ? dt / .86 : -dt / .64), 0, 1);
      if (progress === 0 && !opening) {
        restore();
        return null;
      }
      const outerWidth = Math.min(480, width * .87, height * .76 * frameWidth / frameHeight);
      const pixelsPerUnit = outerWidth / frameWidth;
      const distance = height * camera.zoom / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * pixelsPerUnit);
      const { pivot, rest } = active;
      camera.getWorldDirection(forward);
      target.copy(camera.position).addScaledVector(forward, distance + .046);
      pivot.parent.worldToLocal(target);
      const move = THREE.MathUtils.smootherstep(progress, .16, 1);
      // Drop the frame clear of the jaws before sending it toward the viewer.
      const release = THREE.MathUtils.smoothstep(progress, 0, .14) * (1 - THREE.MathUtils.smoothstep(progress, .23, .48));
      pivot.position.lerpVectors(rest, target, move);
      pivot.position.y += Math.sin(Math.PI * move) * .34 - release * .17;
      pivot.position.z += THREE.MathUtils.smoothstep(progress, .105, .25) * (1 - move) * .26;
      const flip = THREE.MathUtils.smoothstep(progress, .21, .94);
      pivot.parent.getWorldQuaternion(facing).invert().multiply(camera.quaternion);
      rotation.setFromAxisAngle(xAxis, flip * Math.PI);
      pivot.quaternion.identity().slerp(facing, move).multiply(rotation);
      pivot.rotateZ(Math.sin(Math.PI * flip) * .10);

      if (flip < .62) return null;
      const faceWidth = frameWidth - .09, faceHeight = frameHeight - .09;
      const panelWidth = Math.round(faceWidth * pixelsPerUnit);
      const panelHeight = Math.round(faceHeight * pixelsPerUnit);
      // Project the printable back face from its top-left corner in CSS pixels.
      face.set(
        faceWidth / panelWidth, 0, 0, -faceWidth / 2,
        0, faceHeight / panelHeight, 0, -faceHeight / 2,
        0, 0, 1, -.047,
        0, 0, 0, 1,
      );
      pivot.updateWorldMatrix(true, false);
      projection.set(
        width / 2, 0, 0, width / 2,
        0, -height / 2, 0, height / 2,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(pivot.matrixWorld).multiply(face);
      return {
        id: active.id,
        width: panelWidth,
        height: panelHeight,
        transform: `matrix3d(${projection.elements.map(value => value.toFixed(8)).join(',')})`,
        ready: opening && progress === 1,
      };
    },
  };
}

function trestleDesk(root) {
  box(root, '工作桌桌面', [5.18, .105, 1.24], white, [0, 1.11, 1.00]);
  for (const x of [-1.84, 1.84]) {
    for (const z of [.59, 1.37]) {
      for (const direction of [-1, 1]) {
        bar(root, '外撇桌腿', [x + .40 * direction, .04, z], [x + .12 * direction, 1.05, z], .085, .11, light);
      }
      box(root, '梯架横档', [.64, .078, .10], light, [x, .29, z]);
    }
    box(root, '梯架纵撑', [.13, .08, .90], gray, [x, .29, .98]);
  }
}

function chair(root) {
  const seat = group(root, '带外套的工作椅', [0, 0, -.31]);
  const cushion = profile(seat, '椅座软垫', roundRect(1.13, .23, .10), .60, light, [0, .64, -.13]);
  cushion.rotation.x = -.09;
  const support = new THREE.CylinderGeometry(.055, .065, .45, 16);
  outlined(seat, '气压椅柱', support, gray, [0, .36, .14]);
  for (let i = 0; i < 5; i++) {
    const arm = group(seat, '脚轮支架', [0, 0, .14], Math.PI * 2 * i / 5);
    bar(arm, '椅脚辐条', [0, .24, 0], [.53, .115, 0], .067, .071, gray);
    const wheel = outlined(arm, '脚轮', new THREE.CylinderGeometry(.086, .086, .048, 16), gray, [.55, .088, 0]);
    wheel.rotation.x = Math.PI / 2;
  }

  profile(seat, '椅背', roundRect(.84, 1.19, .19), .14, gray, [0, 1.40, -.14]);
  const jacket = new THREE.Shape();
  jacket.moveTo(-.57, -.55);
  jacket.bezierCurveTo(-.54, -.31, -.49, .20, -.37, .42);
  jacket.bezierCurveTo(-.30, .52, -.13, .53, -.077, .64);
  jacket.quadraticCurveTo(0, .74, .077, .64);
  jacket.bezierCurveTo(.13, .53, .30, .52, .37, .42);
  jacket.bezierCurveTo(.51, .20, .56, -.28, .59, -.55);
  jacket.quadraticCurveTo(.56, -.67, .42, -.69);
  jacket.quadraticCurveTo(.30, -.64, .25, -.53);
  jacket.quadraticCurveTo(0, -.62, -.24, -.54);
  jacket.quadraticCurveTo(-.38, -.69, -.51, -.65);
  jacket.quadraticCurveTo(-.59, -.63, -.57, -.55);
  const coat = profile(seat, '椅背外套', jacket, .11, white, [0, 1.40, .025]);
  const seamZ = .114;
  curve(coat, [[-.025, .665, seamZ], [-.073, .46, seamZ], [-.018, .34, seamZ], [.042, .445, seamZ], [.078, .58, seamZ]]);
  curve(coat, [[.028, .57, seamZ], [.022, .34, seamZ], [.045, -.20, seamZ], [.082, -.548, seamZ]]);
  curve(coat, [[-.37, .42, seamZ], [-.27, .15, seamZ], [-.249, -.21, seamZ], [-.24, -.54, seamZ]], softInk);
  curve(coat, [[.37, .42, seamZ], [.27, .15, seamZ], [.255, -.21, seamZ], [.25, -.53, seamZ]], softInk);
  for (const y of [-.04, -.127]) {
    curve(coat, [[-.473, y - .10, seamZ], [-.273, y, seamZ], [-.065, y - .055, seamZ]], softInk);
    curve(coat, [[.044, y - .055, seamZ], [.272, y, seamZ], [.489, y - .09, seamZ]], softInk);
  }
}

function note(parent, x, y, z, rotation, size = .23) {
  const square = box(parent, '手写便签', [size, size * .9, .018], white, [x, y, z]);
  square.rotation.z = rotation;
  for (let row = 0; row < 3; row++) {
    const sy = size * (.17 - row * .14);
    stroke(square, [[-size * .3, sy, .011], [size * (.24 - row * .06), sy, .011]], softInk);
  }
}

function book(parent, name, size, position, yaw) {
  const [width, height, depth] = size;
  const root = group(parent, name, position, yaw);
  box(root, '书页', [width - .025, height * .8, depth - .025], white, [0, 0, 0]);
  for (const sign of [-1, 1]) {
    box(root, '封面', [width, .018, depth], light, [0, sign * height * .44, 0]);
  }
  for (const y of [-.21, 0, .21]) {
    stroke(root, [[-width * .44, y * height, depth / 2], [width * .43, y * height, depth / 2]], softInk);
  }
}

function deskObjects(root) {
  const monitor = group(root, '朝向椅子的显示器', [-1.40, 1.82, .90], -.13);
  monitor.rotation.z = .048;
  profile(monitor, '显示器圆角后壳', roundRect(1.32, .91, .07), .10, light, [0, 0, 0]);
  note(monitor, .42, .23, .109, .42);
  box(monitor, '显示器接缝', [.35, .029, .014], gray, [0, -.365, .101], null);
  bar(root, '显示器支架', [-1.43, 1.20, 1.09], [-1.38, 1.56, .98], .17, .08, gray);
  box(root, '显示器底座', [.48, .035, .29], light, [-1.43, 1.18, 1.08]);
  const penCup = group(root, '笔筒', [-2.02, 1.29, 1.29], -.08);
  box(penCup, '笔筒外壳', [.25, .26, .25], gray, [0, 0, 0]);
  box(penCup, '笔筒开口', [.20, .009, .20], dark, [0, .131, 0], null);
  note(penCup, -.02, .01, .135, .16, .17);
  for (let i = 0; i < 5; i++) {
    const x = -.078 + .038 * i;
    bar(penCup, '绘图铅笔', [x, .08, -.05 + .021 * i], [x * 1.45, .30 + .035 * (i % 3), -.03 + .021 * i], .016, .016, i % 2 ? dark : light);
  }
  for (let i = 0; i < 4; i++) {
    book(root, '叠放书本', [.73 - .044 * i, .125, .51], [1.80 - i * .045, 1.225 + i * .116, .98], -.12 + i * .095);
  }
  book(root, '平放文件夹', [.82, .085, .49], [.90, 1.21, 1.32], .25);
  bar(root, '桌面铅笔', [-.83, 1.183, 1.40], [-.50, 1.183, 1.34], .027, .023, gray);
  const glasses = group(root, '桌面眼镜', [-.24, 1.188, 1.38], -.12);
  for (const sign of [-1, 1]) {
    mesh(glasses, '镜框', new THREE.TorusGeometry(.064, .008, 6, 24), dark, [sign * .082, 0, 0]).rotation.x = Math.PI / 2;
    stroke(glasses, [[sign * .145, .002, 0], [sign * .18, .01, -.098], [sign * .16, .012, -.13]]);
  }
  stroke(glasses, [[-.022, .001, 0], [0, .006, -.014], [.022, .001, 0]]);
}

function storage(root) {
  const boxes = group(root, '叠放收纳箱', [-3.15, 0, 1.05], .13);
  box(boxes, '收纳箱体', [.86, .49, .68], light, [0, .26, 0]);
  box(boxes, '收纳箱盖', [.94, .087, .75], white, [0, .54, 0]);
  box(boxes, '小纸盒', [.55, .22, .40], light, [.04, .69, -.07]);
  note(boxes, .10, .65, .14, .25, .18);
  const cloth = new THREE.Shape();
  cloth.moveTo(-.19, .23);
  cloth.lineTo(.19, .23);
  cloth.quadraticCurveTo(.15, .01, -.04, -.23);
  cloth.quadraticCurveTo(-.12, -.24, -.19, .23);
  profile(boxes, '垂下的格纹布', cloth, .012, gray, [.18, .30, .348]);
  for (let i = 0; i < 4; i++) {
    stroke(boxes, [[.03 + .068 * i, .51, .364], [.086 + .027 * i, .16 + .044 * i, .364]], softInk);
    stroke(boxes, [[.042 + .017 * i, .45 - i * .076, .364], [.343 - i * .039, .45 - i * .076, .364]], softInk);
  }

  const cabinet = group(root, '桌侧活动柜', [3.14, 0, .96], -.055);
  box(cabinet, '活动柜箱体', [.85, .84, .65], light, [0, .49, 0]);
  for (const y of [.31, .65]) {
    box(cabinet, '活动柜抽屉', [.77, .30, .035], white, [0, y, .336]);
    box(cabinet, '活动柜拉手', [.22, .037, .032], gray, [0, y + .075, .37]);
  }
  note(cabinet, -.17, .57, .367, .48);
  for (const x of [-.30, .30]) {
    const wheel = outlined(cabinet, '活动柜脚轮', new THREE.CylinderGeometry(.076, .076, .044, 16), gray, [x, .078, .24]);
    wheel.rotation.z = Math.PI / 2;
  }
  book(cabinet, '柜顶资料夹', [.79, .105, .48], [.03, .962, .03], -.19);
  const pot = group(cabinet, '绿植与花盆', [.045, 1.01, -.087]);
  outlined(pot, '花盆', new THREE.CylinderGeometry(.165, .125, .28, 24), white, [0, .14, 0]);
  mesh(pot, '盆土', new THREE.CircleGeometry(.148, 24), gray, [0, .281, 0]).rotation.x = -Math.PI / 2;
  curve(pot, [[0, .28, .016], [.018, .58, .02], [-.025, .91, .018], [.045, 1.25, .01]]);
  for (let i = 0; i < 7; i++) {
    const side = i % 2 ? -1 : 1;
    const y = .36 + i * .133;
    const length = .41 - i * .024;
    const leaf = new THREE.Shape();
    leaf.moveTo(0, 0);
    leaf.quadraticCurveTo(length * .58, .25, length, .08);
    leaf.quadraticCurveTo(length * .56, .092, length * .30, .044);
    leaf.quadraticCurveTo(length * .12, .011, 0, 0);
    const blade = profile(pot, '植物叶片', leaf, .013, light, [0, y, .017]);
    blade.rotation.y = side > 0 ? -.27 : Math.PI + .22;
    blade.rotation.z = side * (.07 + .05 * i);
    curve(blade, [[0, 0, .014], [length * .50, .096, .014], [length, .08, .014]], softInk);
  }
}

export function buildStudio(world, register) {
  const root = group(world, '设计工作台内部', [-12.35, 0, ROOMS.studio.z], Math.PI / 2);
  balcony(root);
  const clouds = buildCloudLayers(root);
  const { projects, track } = hangingFrames(root, register);
  const furniture = group(root, '工作桌和收纳', [0, 0, -.84]);
  furniture.scale.y = .78;
  const shadow = contactShadowMaterial('rgba(45, 45, 45, .18)');
  for (const [x, z, width, depth] of [[0, 1, 5.95, 1.97], [0, -.17, 1.48, 1.18], [-3.15, 1.05, 1.2, 1.1], [3.14, .96, 1.2, 1.1]]) {
    mesh(furniture, '家具落地阴影', new THREE.PlaneGeometry(width, depth), shadow, [x, .006, z]).rotation.x = -Math.PI / 2;
  }
  chair(furniture);
  trestleDesk(furniture);
  deskObjects(furniture);
  storage(furniture);
  return { root, projects, track, update: clouds.update, dispose: clouds.dispose };
}
