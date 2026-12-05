import * as THREE from './vendor/three.module.js';
import gsap from './vendor/gsap-core.js';
import { brushRevealGLSL, createBrushReveal } from './brush-reveal.js';

const imageWidth = 1672;
const imageHeight = 941;
const imageAspect = imageWidth / imageHeight;
const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(25));
const projectionSize = new THREE.Vector2(viewHeight * imageAspect, viewHeight);
const monitor = new THREE.Vector4(645, 247, 1069, 464);
// Center, half-length of the straight section, and radius in storyboard pixels.
const journeyButton = new THREE.Vector4(854.25, 418.5, 63, 21);
const buttonLayerBounds = new THREE.Vector4(755, 390, 973, 456);
const buttonOutline = 'M321 322 H578 C600 322 617 340 617 363 C617 387 600 403 578 403 H321 C298 403 280 386 280 363 C280 340 298 322 321 322 Z';
const cursorOutline = 'M594 359 L655 390 L633 399 L654 420 L643 430 L622 408 L609 425 Z';
const brickColor = '#d28d53';
const monitorDepth = 4.26;

// The storyboard is projected from the opening camera onto a shallow depth mesh.
const furnishings = [
  // Left, top, right, bottom, distance, and depth falloff in the artwork.
  [8, 280, 325, 883, 4.25, 90],      // Cabinet and leaning frames
  [1468, 170, 1654, 792, 4.45, 82],  // Floor lamp and plant
  [365, 470, 1360, 594, 4.12, 74],   // Desk surface
  [388, 545, 495, 899, 3.95, 45],    // Desk legs
  [1220, 545, 1341, 899, 3.95, 45],
  [411, 188, 617, 514, 4.35, 67],    // Desk lamp
  [1043, 351, 1312, 533, 4.18, 55],  // Laptop
  [620, 224, 1090, 511, monitorDepth, 26], // Monitor
];

function storyboardGeometry() {
  const geometry = new THREE.PlaneGeometry(1, 1, 112, 64);
  const positions = geometry.getAttribute('position');
  const uvs = geometry.getAttribute('uv');
  for (let index = 0; index < positions.count; index++) {
    // Extend beyond the drawing so small camera turns still show a paper surface.
    const u = THREE.MathUtils.lerp(-.38, 1.38, uvs.getX(index));
    const v = THREE.MathUtils.lerp(-.38, 1.38, uvs.getY(index));
    const x = u * imageWidth;
    const y = (1 - v) * imageHeight;
    let distance = THREE.MathUtils.lerp(5.6, 4.03, THREE.MathUtils.smoothstep(y, 730, 956));
    for (const [left, top, right, bottom, depth, falloff] of furnishings) {
      const edge = Math.min(x - left, right - x, y - top, bottom - y);
      const weight = THREE.MathUtils.smoothstep(edge, -falloff, falloff);
      distance = THREE.MathUtils.lerp(distance, Math.min(distance, depth), weight);
    }
    positions.setXYZ(index, (u - .5) * projectionSize.x * distance,
      (v - .5) * projectionSize.y * distance, -distance);
  }
  return geometry;
}

function monitorPigment() {
  const canvas = document.createElement('canvas');
  canvas.width = monitor.z - monitor.x;
  canvas.height = monitor.w - monitor.y;
  const ctx = canvas.getContext('2d');
  // Paths trace a 2× crop of the original line art, starting at image pixel (630, 237).
  ctx.translate(630 - monitor.x, 237 - monitor.y);
  ctx.scale(.5, .5);
  ctx.beginPath();
  ctx.roundRect(50, 39, 807, 390, 8);
  ctx.clip();
  ctx.fillStyle = brickColor;
  ctx.fillRect(50, 39, 807, 390);

  const paint = (color, outline) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(outline));
  };
  paint('#edb673', 'M194 124 L727 123 Q756 126 756 144 Q757 154 749 158 Q757 163 756 185 Q756 194 746 198 Q757 202 756 227 Q755 237 748 241 Q757 247 755 268 Q753 285 728 285 L193 285 Q169 285 169 263 Q167 244 176 235 Q166 230 169 209 Q169 201 175 197 Q166 194 166 177 Q166 161 177 156 Q165 153 172 139 Q178 128 194 124 Z');
  paint('#f6ca3c', buttonOutline);

  const foliage = [
    'M50 39 H165 Q168 53 148 64 Q165 61 169 79 Q171 101 141 105 Q145 117 123 122 Q102 127 95 114 Q102 133 80 145 Q64 154 54 144 L50 149 Z',
    'M769 39 H856 V109 Q837 110 834 99 Q813 103 820 79 Q807 89 795 79 Q787 71 792 63 Q770 63 769 39 Z',
    'M50 314 Q60 306 73 314 Q86 320 86 334 Q100 323 111 330 Q127 337 126 354 Q143 347 152 364 Q160 375 156 385 Q173 371 193 376 Q217 381 215 414 Q231 406 244 428 H50 Z',
    'M857 307 Q829 302 826 331 Q808 330 801 347 Q797 360 804 371 Q784 361 769 369 Q747 379 752 407 Q730 400 719 413 Q712 419 711 428 H857 Z',
  ];
  for (const outline of foliage) paint('#8db640', outline);

  // Keep the illustrated cursor's white interior and its original black outline.
  ctx.globalCompositeOperation = 'destination-out';
  paint('#fff', cursorOutline);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function createButtonLayer(image) {
  const { x: left, y: top, z: right, w: bottom } = buttonLayerBounds;
  const canvas = document.createElement('canvas');
  const width = canvas.width = right - left;
  const height = canvas.height = bottom - top;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, left, top, width, height, 0, 0, width, height);
  const original = ctx.getImageData(0, 0, width, height).data;
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(.5, 0, 0, .5, 630 - left, 237 - top);
  ctx.lineJoin = 'round';
  for (const [outline, strokeWidth] of [[buttonOutline, 9], [cursorOutline, 6]]) {
    const path = new Path2D(outline);
    ctx.lineWidth = strokeWidth;
    ctx.fill(path);
    ctx.stroke(path);
  }

  // Alpha isolates the two drawings. RGB reconstructs the hidden bricks from the same row.
  const matte = ctx.getImageData(0, 0, width, height);
  const { data } = matte;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width;) {
      if (!data[row + x * 4 + 3]) { x++; continue; }
      const start = x;
      while (x < width && data[row + x * 4 + 3]) x++;
      const first = row + Math.max(0, start - 1) * 4;
      const last = row + Math.min(width - 1, x) * 4;
      for (let pixel = start; pixel < x; pixel++) {
        const fraction = (pixel - start + 1) / (x - start + 1);
        for (let channel = 0; channel < 3; channel++) {
          data[row + pixel * 4 + channel] = THREE.MathUtils.lerp(original[first + channel], original[last + channel], fraction);
        }
      }
    }
  }
  ctx.putImageData(matte, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function buildEntrance(world, openingPose, register) {
  const root = new THREE.Group();
  root.name = '01 我的工作室';
  root.position.set(openingPose.x, openingPose.y, openingPose.z);
  root.rotation.set(openingPose.pitch, openingPose.yaw, 0, 'YXZ');
  world.add(root);

  const pigment = monitorPigment();
  const loader = new THREE.TextureLoader();
  const lineReady = { value: false };
  const buttonLayer = { value: null };
  let disposed = false;
  const line = loader.load('./assets/01进入页_线稿.png', ({ image }) => {
    if (disposed) return;
    buttonLayer.value = createButtonLayer(image);
    lineReady.value = true;
  });
  line.colorSpace = THREE.SRGBColorSpace;
  const uniforms = {
    lineMap: { value: line }, pigmentMap: { value: pigment }, lineReady,
    paintProgress: { value: 0 }, aperture: { value: 0 }, projectionSize: { value: projectionSize },
    doorwayDepth: { value: monitorDepth }, flatten: { value: 0 },
    imageSize: { value: new THREE.Vector2(imageWidth, imageHeight) },
    monitor: { value: monitor },
    journeyButton: { value: journeyButton }, buttonScale: { value: 1 },
    buttonLayer, buttonLayerBounds: { value: buttonLayerBounds }, brickColor: { value: new THREE.Color(brickColor) },
  };
  const brush = createBrushReveal(uniforms.paintProgress);
  const buttonPulse = gsap.timeline({ paused: true })
    .to(uniforms.buttonScale, { value: 1.115, duration: .105, ease: 'power2.out' })
    .to(uniforms.buttonScale, { value: 1, duration: .235, ease: 'power2.inOut' });
  let buttonPulsing = false;

  const material = new THREE.ShaderMaterial({
    uniforms,
    toneMapped: false,
    // Draw the foreground after the hall so its walls only show through the screen opening.
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec3 sourcePoint;
      uniform float doorwayDepth, flatten;
      void main() {
        // Collapse depth along the original projection rays before the camera moves.
        sourcePoint = position * mix(1.0, doorwayDepth / -position.z, flatten);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(sourcePoint, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 sourcePoint;
      uniform sampler2D lineMap, pigmentMap, buttonLayer;
      uniform bool lineReady;
      uniform float paintProgress, aperture, buttonScale;
      uniform vec2 projectionSize, imageSize;
      uniform vec4 monitor, journeyButton, buttonLayerBounds;
      uniform vec3 brickColor;

      ${brushRevealGLSL}

      vec4 buttonLayerAt(vec2 pixel) {
        vec2 uv = (pixel - buttonLayerBounds.xy) / (buttonLayerBounds.zw - buttonLayerBounds.xy);
        if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec4(0.0);
        return texture2D(buttonLayer, vec2(uv.x, 1.0 - uv.y));
      }

      vec3 applyPigment(vec3 linework, vec4 pigment, float coverage) {
        // Keep the original ink, applying the pigment only to the paper beneath it.
        vec3 ink = min(linework, vec3(0.034));
        return ink + (linework - ink) * mix(vec3(1.0), pigment.rgb, coverage * pigment.a);
      }

      vec4 pigmentAt(vec2 pixel) {
        vec2 uv = (pixel - monitor.xy) / (monitor.zw - monitor.xy);
        return texture2D(pigmentMap, vec2(uv.x, 1.0 - uv.y));
      }

      void main() {
        vec2 uv = sourcePoint.xy / (-sourcePoint.z * projectionSize) + 0.5;
        vec2 pixel = vec2(uv.x, 1.0 - uv.y) * imageSize;
        if (aperture > 0.0) {
          vec2 center = (monitor.xy + monitor.zw) * 0.5;
          vec2 screenSize = (monitor.zw - monitor.xy) * 0.5 - vec2(11.0);
          screenSize.x *= aperture;
          float radius = min(6.0, screenSize.x);
          vec2 edge = abs(pixel - center) - screenSize + radius;
          if (length(max(edge, vec2(0.0))) + min(max(edge.x, edge.y), 0.0) < radius) discard;
        }
        vec3 paper = vec3(0.98);
        vec3 artwork = lineReady ? texture2D(lineMap, uv).rgb : paper;
        float coverage = 0.0;
        if (lineReady && paintProgress > 0.0 && all(greaterThanEqual(pixel, monitor.xy)) && all(lessThanEqual(pixel, monitor.zw))) {
          coverage = brushCoverage(pixel, monitor.yw, paintProgress);
          artwork = applyPigment(artwork, pigmentAt(pixel), coverage);
        }
        if (lineReady && buttonScale > 1.0 && pixel.y < 451.5) {
          // Sample the background at its fixed coordinates, then draw only the two scaled silhouettes.
          vec4 underlay = buttonLayerAt(pixel);
          artwork = mix(artwork, applyPigment(underlay.rgb, vec4(brickColor, 1.0), coverage), underlay.a);
          vec2 pivot = vec2(journeyButton.x, 451.5);
          vec2 source = pivot + (pixel - pivot) / buttonScale;
          float opacity = buttonLayerAt(source).a;
          if (opacity > 0.0) {
            vec2 sourceUv = vec2(source.x, imageSize.y - source.y) / imageSize;
            vec3 foreground = applyPigment(texture2D(lineMap, sourceUv).rgb, pigmentAt(source), coverage);
            artwork = mix(artwork, foreground, opacity);
          }
        }
        vec2 outside = max(-pixel, pixel - imageSize);
        float edgeFade = smoothstep(0.0, 44.0, max(outside.x, outside.y));
        gl_FragColor = vec4(mix(artwork, paper, edgeFade), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const artwork = new THREE.Mesh(storyboardGeometry(), material);
  artwork.name = '入口手绘分镜';
  artwork.renderOrder = 10;
  artwork.matrixAutoUpdate = false;
  root.add(artwork);
  const pickPixel = point => {
    const local = artwork.worldToLocal(point.clone());
    return {
      x: (.5 + local.x / (-local.z * projectionSize.x)) * imageWidth,
      y: (.5 - local.y / (-local.z * projectionSize.y)) * imageHeight,
    };
  };
  artwork.userData.hitTest = (_, point) => {
    const { x, y } = pickPixel(point);
    return x >= monitor.x && x <= monitor.z && y >= monitor.y && y <= monitor.w;
  };
  register(artwork, 'start');

  return {
    root,
    // Hand off only once the screen is large enough to cover the viewport.
    portalHandoffZ: openingPose.z - Math.cos(openingPose.pitch) * monitorDepth + .2,
    get buttonPulsing() { return buttonPulsing; },
    hitsButton(point) {
      const { x, y } = pickPixel(point);
      return Math.hypot(Math.max(Math.abs(x - journeyButton.x) - journeyButton.z, 0), y - journeyButton.y) <= journeyButton.w;
    },
    pulseButton() {
      if (buttonPulsing) return;
      buttonPulse.time(0, true);
      buttonPulsing = true;
    },
    updateButton(delta) {
      if (!buttonPulsing) return;
      buttonPulse.time(Math.min(buttonPulse.time() + delta, buttonPulse.duration()), true);
      buttonPulsing = buttonPulse.progress() < 1;
    },
    resetButton() {
      buttonPulse.time(0, true);
      buttonPulsing = false;
    },
    updateBrush: brush.update,
    setPortal(frame) {
      uniforms.flatten.value = frame?.flatten ?? 0;
      uniforms.aperture.value = frame?.aperture ?? 0;
    },
    fit(aspect) {
      const cover = Math.max(1, aspect / imageAspect);
      // Keep a little room around the monitor even on the narrowest screens.
      const scale = Math.min(cover, 1.4, aspect / (imageAspect * .31));
      const focusX = (monitor.x + monitor.z) / (2 * imageWidth);
      const focusY = (monitor.y + monitor.w) / (2 * imageHeight);
      artwork.matrix.set(
        scale, 0, scale * projectionSize.x * (focusX - .5), 0,
        0, scale, scale * projectionSize.y * (.5 - focusY), 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      );
      artwork.updateWorldMatrix(true, false);
    },
    dispose() { disposed = true; buttonPulse.kill(); brush.dispose(); line.dispose(); pigment.dispose(); buttonLayer.value?.dispose(); },
  };
}
