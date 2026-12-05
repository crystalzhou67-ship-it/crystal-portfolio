import * as THREE from './vendor/three.module.js';

const skyVertex = `
  varying vec3 surfacePosition;
  void main() {
    surfacePosition = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragment = `
  varying vec3 surfacePosition;
  uniform vec3 focus, dusk, haze, warmHaze;
  uniform float lampGlow;

  float grain(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec3 ray = normalize(surfacePosition - cameraPosition);
    vec3 towardLamp = normalize(focus - cameraPosition);
    float center = max(0.0, dot(ray, towardLamp));
    float glow = pow(center, 5.0);
    float horizon = exp(-22.0 * (ray.y + 0.34) * (ray.y + 0.34));
    float mottle = sin(ray.z * 17.0 + 3.0 * sin(ray.y * 13.0)) * cos(ray.y * 21.0 - ray.z * 5.0);
    float blend = 0.60 * glow + (0.15 + 0.065 * mottle) * horizon;
    vec3 color = mix(dusk, haze, clamp(blend, 0.0, 1.0));
    float spill = lampGlow * pow(center, 19.0) * (0.16 + 0.08 * horizon);
    color = mix(color, warmHaze, spill);
    color += (grain(gl_FragCoord.xy) - 0.5) * 0.0035;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const starVertex = `
  attribute vec3 sparkle;
  varying vec3 glint;
  uniform float pixelRatio;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(sparkle.x * 7.2 / max(-view.z, 1.0), 2.0, 34.0) * pixelRatio;
    glint = sparkle;
  }
`;

const starFragment = `
  varying vec3 glint;
  uniform vec3 lilac, blue, gold;
  uniform float time;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float r = dot(p, p);
    float halo = 0.38 * exp(-r * 21.0) * (1.0 - smoothstep(0.08, 0.25, r));
    float core = exp(-r * 170.0);
    float cross = exp(-abs(p.x) * 48.0 - abs(p.y) * 8.5)
                + exp(-abs(p.y) * 48.0 - abs(p.x) * 8.5);
    float bright = smoothstep(9.5, 17.5, glint.x);
    float shimmer = 0.82 + 0.18 * sin(time * (0.7 + glint.y) + glint.y * 28.0);
    float alpha = (halo * (0.42 + 0.58 * bright) + core * 0.74 + cross * 0.19 * bright)
                * shimmer * glint.z;
    vec3 color = glint.y < 0.62 ? mix(lilac, blue, glint.y / 0.62) : gold;
    color = mix(color, vec3(1.0, 0.94, 0.86), 0.55 * core);
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

function starGeometry() {
  const positions = [];
  const sparkles = [];
  let seed = 2219;
  const random = () => {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  };
  const centered = width => (random() - 0.5) * width;
  const star = (x, y, z, brightness, size) => {
    positions.push(x, y, z);
    sparkles.push(size, random(), brightness);
  };

  // The low belt sits around the plinth, with a sparse second layer suspended behind the canopy.
  for (let i = 0; i < 340; i++) {
    const x = -3.95 + random() * 5.52;
    const z = centered(8.5);
    const distance = Math.hypot(x, z);
    if (distance < 1.30) continue;
    const y = 0.055 + Math.pow(random(), 2) * 0.69;
    const size = random() < 0.10 ? 11 + random() * 10 : 3 + random() * 6;
    star(x, y, z, 0.32 + random() * 0.55, size);
  }
  for (let i = 0; i < 88; i++) {
    star(0.55 + random() * 0.98, 0.72 + random() * 3.45, centered(8.6),
      0.23 + random() * 0.44, random() < 0.13 ? 13 + random() * 6 : 3.25 + random() * 5);
  }
  // Fill the other side of the carousel for cameras that orbit past the original doorway view.
  for (let i = 0; i < 220; i++) {
    const x = 1.58 + random() * 3.9;
    const z = centered(11.6);
    const low = i < 167;
    const height = low ? 0.055 + Math.pow(random(), 2) * 0.69 : 0.8 + random() * 3.5;
    const size = random() < 0.10 ? 11 + random() * 9 : 3.5 + random() * 6;
    star(x, height, z, 0.30 + random() * 0.46, size);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('sparkle', new THREE.Float32BufferAttribute(sparkles, 3));
  return geometry;
}

export function createLifeNight(center) {
  const lampGlow = { value: 0 };
  const walls = new THREE.ShaderMaterial({
    uniforms: {
      focus: { value: center.clone().add(new THREE.Vector3(0, 2.04, 0)) },
      dusk: { value: new THREE.Color('#2b213d') },
      haze: { value: new THREE.Color('#5b496b') },
      warmHaze: { value: new THREE.Color('#9c704b') },
      lampGlow,
    },
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    toneMapped: false,
  });
  const dome = walls.clone();
  dome.side = THREE.BackSide;
  dome.uniforms.lampGlow = lampGlow;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(32, 32, 20), dome);
  sky.name = '生活空间环绕夜景';
  sky.position.copy(center);
  sky.visible = false;
  const time = { value: 0 };
  const stars = new THREE.Points(starGeometry(), new THREE.ShaderMaterial({
    uniforms: {
      time,
      pixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.25) },
      lilac: { value: new THREE.Color('#d6a8fa') },
      blue: { value: new THREE.Color('#a5dffc') },
      gold: { value: new THREE.Color('#ffd6a0') },
    },
    vertexShader: starVertex,
    fragmentShader: starFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  stars.name = '生活空间星光';
  stars.position.copy(center);
  return {
    walls, sky, stars,
    setLamp(on) { lampGlow.value = Number(on); },
    update(dt) { time.value += dt; },
  };
}
