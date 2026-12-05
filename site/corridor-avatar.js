import * as THREE from './vendor/three.module.js';
import { brushRevealGLSL, createBrushReveal } from './brush-reveal.js';
import { ROUTE } from './journey.js';

export function buildCorridorAvatar(hall, register) {
  const brush = createBrushReveal();
  const loader = new THREE.TextureLoader();
  let silhouette;
  const line = loader.load('./assets/corridor-avatar-line.png', ({ image }) => {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    silhouette = ctx.getImageData(0, 0, canvas.width, canvas.height);
  });
  const color = loader.load('./assets/corridor-avatar-color.png');
  line.colorSpace = color.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.MeshBasicMaterial({ map: line, transparent: true, depthWrite: false, toneMapped: false });
  material.onBeforeCompile = shader => {
    shader.uniforms.avatarPaintProgress = brush.progress;
    shader.uniforms.avatarColorMap = { value: color };
    shader.fragmentShader = `
      uniform float avatarPaintProgress;
      uniform sampler2D avatarColorMap;
      ${brushRevealGLSL}
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      if (avatarPaintProgress > 0.0) {
        vec4 painted = texture2D(avatarColorMap, vMapUv);
        vec2 pixel = vec2(vMapUv.x, 1.0 - vMapUv.y) * vec2(289.0, 790.0);
        float coverage = brushCoverage(pixel, vec2(0.0, 790.0), avatarPaintProgress);
        diffuseColor.rgb = mix(diffuseColor.rgb, painted.rgb, coverage * painted.a);
      }
    `);
  };

  const height = 2.91;
  const root = new THREE.Mesh(new THREE.PlaneGeometry(height * 459 / 1254, height), material);
  root.name = '走廊人物';
  root.position.set(0, height / 2 - .027, ROUTE.avatarZ);
  root.userData.hitTest = uv => {
    if (!uv || !silhouette) return false;
    const { width, height, data } = silhouette;
    const x = Math.min(width - 1, Math.floor(uv.x * width));
    const y = Math.min(height - 1, Math.floor((1 - uv.y) * height));
    return data[(y * width + x) * 4 + 3] > 80;
  };
  hall.add(root);
  register(root, 'avatar');
  return {
    root, brush,
    dispose() {
      brush.dispose();
      line.dispose();
      color.dispose();
    },
  };
}
