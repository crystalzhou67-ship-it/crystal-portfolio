import gsap from './vendor/gsap-core.js';

const brushInSeconds = .48;
const brushOutSeconds = .34;

export function createBrushReveal(progress = { value: 0 }) {
  const brush = gsap.to(progress, {
    value: 1, duration: brushInSeconds, ease: 'sine.inOut', paused: true,
  });

  return {
    progress,
    update(active, delta, instant) {
      const current = brush.progress();
      const step = active ? delta / brushInSeconds : -delta / brushOutSeconds;
      const next = instant ? Number(active) : Math.max(0, Math.min(1, current + step));
      if (next !== current) brush.progress(next, true);
    },
    dispose() { brush.kill(); },
  };
}

export const brushRevealGLSL = `
  float brushGrain(float x) {
    float cell = floor(x);
    vec2 tips = fract(sin(vec2(cell, cell + 1.0) * 127.1 + 31.7) * 43758.5453);
    return mix(tips.x, tips.y, smoothstep(0.0, 1.0, fract(x))) - 0.5;
  }

  float brushCoverage(vec2 pixel, vec2 verticalRange, float progress) {
    if (progress <= 0.0 || progress >= 1.0) return progress;
    // Anchor the bristle pattern to the artwork as the brush moves downward.
    float bristles = brushGrain(pixel.x * 0.067) * 22.0
      + brushGrain(pixel.x * 0.23) * 7.5
      + brushGrain(pixel.x * 0.71) * 3.0;
    float front = mix(verticalRange.x - 20.0, verticalRange.y + 20.0, progress);
    return smoothstep(-1.8, 1.8, front + bristles - pixel.y);
  }
`;
