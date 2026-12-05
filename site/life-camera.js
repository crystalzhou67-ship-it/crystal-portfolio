import * as THREE from './vendor/three.module.js';
import gsap from './vendor/gsap-core.js';

const { clamp, damp } = THREE.MathUtils;
const minDistance = 2.65;
const maxDistance = 10.2;
const fullTurn = Math.PI * 2;
const nearestAngle = (angle, from) => from + Math.atan2(Math.sin(angle - from), Math.cos(angle - from));

export function createLifeCamera(center, reducedMotion) {
  const view = { yaw: 0, elevation: 0, distance: 0, x: 0, y: 0, z: 0 };
  const target = new THREE.Vector3();
  let home = null;
  let zoomTarget = 0;
  let recenter = false;
  let motion = null;

  function cancel() {
    motion?.tween.kill();
    motion = null;
    zoomTarget = view.distance;
  }

  function moveTo(destination, kind, duration, onComplete) {
    cancel();
    recenter = false;
    const { yaw, ...rest } = destination;
    const values = { ...rest, yaw: nearestAngle(yaw, view.yaw) };
    const settled = () => {
      cancel();
      onComplete?.();
    };
    if (reducedMotion) {
      Object.assign(view, values);
      settled();
    } else {
      const tween = gsap.to(view, { ...values, duration, ease: 'power2.inOut', paused: true });
      motion = { kind, tween, elapsed: 0, hold: kind === 'photo' ? .18 : 0, settled };
    }
  }

  function restore(kind, onComplete) {
    if (motion?.kind === 'exit') return;
    const distance = Math.abs(view.distance - home.distance);
    const offset = Math.hypot(view.x - home.x, view.y - home.y, view.z - home.z);
    const rotation = Math.abs(nearestAngle(home.yaw, view.yaw) - view.yaw) + Math.abs(view.elevation - home.elevation);
    if (distance + offset + rotation < .005) {
      cancel();
      onComplete?.();
      return;
    }
    moveTo(home, kind, .58, onComplete);
  }

  return {
    get active() { return home !== null; },
    get focusing() { return motion?.kind === 'photo'; },
    get leaving() { return motion?.kind === 'exit'; },
    enter(pose) {
      const depth = center.x - pose.x;
      const rise = -Math.tan(pose.pitch) * depth;
      home = {
        yaw: 0, elevation: Math.atan2(rise, depth), distance: Math.hypot(depth, rise),
        x: center.x, y: pose.y - rise, z: center.z,
      };
      Object.assign(view, home);
      zoomTarget = view.distance;
    },
    clear() {
      cancel();
      home = null;
      recenter = false;
    },
    focus(face, aspect, onComplete) {
      face.getWorldPosition(target);
      const dx = target.x - center.x;
      const dz = target.z - center.z;
      const yaw = Math.atan2(dz, -dx);
      const side = Math.sign(nearestAngle(view.yaw, yaw) - yaw) || 1;
      const nearBase = target.y - center.y < 1.9;
      const gap = nearBase ? 1.82 : (aspect < .68 ? 1.65 : 1.51);
      const distance = Math.hypot(dx, dz) + gap;
      moveTo({
        yaw: yaw + side * .12, elevation: nearBase ? .21 : .15, distance,
        x: target.x, y: target.y - (nearBase ? .27 : .11), z: target.z,
      }, 'photo', .86, onComplete);
    },
    cancelFocus() {
      if (motion?.kind === 'photo') cancel();
    },
    orbit(yaw, elevation) {
      if (motion?.kind === 'exit') return;
      if (motion) cancel();
      view.yaw = (view.yaw + yaw) % fullTurn;
      view.elevation = clamp(view.elevation + elevation, -.18, 1.18);
      recenter = !reducedMotion;
      if (reducedMotion) {
        view.x = home.x;
        view.y = home.y;
        view.z = home.z;
      }
    },
    zoom(wheelDelta) {
      if (motion?.kind === 'exit') return;
      if (motion) cancel();
      zoomTarget = clamp(zoomTarget * Math.exp(clamp(wheelDelta, -480, 480) * .00145), minDistance, maxDistance);
      if (reducedMotion) view.distance = zoomTarget;
    },
    restore: () => restore('reset'),
    exit: onComplete => restore('exit', onComplete),
    update(dt) {
      if (motion) {
        const { tween, hold, settled } = motion;
        motion.elapsed += dt;
        tween.time(Math.min(tween.duration(), motion.elapsed));
        if (motion.elapsed >= tween.duration() + hold) settled();
        return;
      }
      view.distance = damp(view.distance, zoomTarget, 12, dt);
      if (recenter) {
        view.x = damp(view.x, home.x, 9, dt);
        view.y = damp(view.y, home.y, 9, dt);
        view.z = damp(view.z, home.z, 9, dt);
      }
    },
    apply(camera) {
      const radius = Math.max(2.26, Math.cos(view.elevation) * view.distance);
      camera.position.set(
        center.x - Math.cos(view.yaw) * radius,
        view.y + Math.sin(view.elevation) * view.distance,
        center.z + Math.sin(view.yaw) * radius,
      );
      camera.lookAt(target.set(view.x, view.y, view.z));
    },
  };
}
