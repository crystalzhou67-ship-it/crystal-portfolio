export const ROOMS = Object.freeze({
  studio: { name: '设计工作台', side: 'left', z: -13, x: -6.4, yaw: Math.PI / 2, wallTilt: { startDistance: 10.05, fullDistance: 6.6 } },
  life: { name: '生活空间', side: 'right', z: -25, x: 6.4, yaw: -Math.PI / 2, openAngle: 160 * Math.PI / 180, wallTilt: { startDistance: 10.8, fullDistance: 6.6 } },
  about: { name: '关于我', side: 'left', z: -37, x: -6.4, yaw: Math.PI / 2, wallTilt: { startDistance: 10.9, fullDistance: 5.95 } },
});
export const ROUTE = Object.freeze({
  start: 4, end: ROOMS.about.z - 4, eye: 1.6, doorZ: ROOMS.studio.z, avatarZ: -.45, greetingViewZ: -.82, aboutDistance: 41.4,
});
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const smoothstep = (v, a, b) => ease(clamp((v - a) / (b - a), 0, 1));
const defaultOpenAngle = Math.PI * .52;
export function doorWallTilt(viewZ, room) {
  const distance = viewZ - room.z;
  const { startDistance, fullDistance } = room.wallTilt;
  const progress = distance >= 0 ? 1 - smoothstep(distance, fullDistance, startDistance)
    : smoothstep(distance, -7.2, -2.7);
  return Math.PI * 2 / 15 * progress;
}

const corridorPose = (z) => ({ x: 0, y: ROUTE.eye, z, yaw: 0, pitch: 0 });
const roomPose = id => {
  const room = ROOMS[id];
  const pose = { ...corridorPose(room.z), x: room.x, yaw: room.yaw };
  if (id === 'studio') { pose.y = 2.08; pose.pitch = .026; }
  if (id === 'life') { pose.y = 3.01; pose.pitch = -.132; }
  return pose;
};
const portalStep = done => ({ phase: 'portal', to: corridorPose(ROUTE.start), duration: 0, done });

function portalTimeline(frame) {
  return gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut' } })
    .addLabel('openScreen', .02)
    .addLabel('advance', .18)
    .addLabel('settle', 1.17)
    .to(frame, { flatten: 1, duration: .16 }, 0)
    .to(frame, { aperture: 1, duration: .44, ease: 'power2.inOut' }, 'openScreen')
    .to(frame, { travel: 1, duration: 1.64 }, 'advance')
    .to(frame, { settle: 1, duration: .65 }, 'settle');
}

export class Journey {
  constructor({ reducedMotion = false } = {}) { this.reducedMotion = reducedMotion; this.reset(); }
  reset() {
    this.motion?.timeline?.kill();
    this.phase = 'bedroom'; this.pose = { x: 0, y: 2.15, z: 10.5, yaw: 0, pitch: -.035 };
    this.targetZ = ROUTE.start; this.doorAngle = 0; this.activeRoom = null; this.roomProgress = 0; this.targetRoomProgress = 0;
    this.queue = []; this.motion = null; this.saved = null;
  }
  get busy() { return this.motion !== null; }
  get inRoom() { return this.phase === 'room'; }
  get walking() { return this.phase === 'corridor' && !this.busy; }
  get portalFrame() { return this.motion?.portal ?? null; }
  get progress() { return this.inRoom ? (this.activeRoom === 'about' ? .83 + this.roomProgress * .14 : .72) : clamp((ROUTE.start - this.pose.z) / (ROUTE.start - ROUTE.end), 0, .72); }
  sequence(steps) { this.queue = steps; this.next(); }
  next() {
    const step = this.queue.shift();
    if (!step) { this.motion = null; return; }
    this.phase = step.phase; this.motion = { ...step, time: 0, from: { ...this.pose }, fromDoor: this.doorAngle };
    if (step.phase === 'portal' && !this.reducedMotion) {
      this.motion.portal = { flatten: 0, aperture: 0, travel: 0, settle: 0 };
      this.motion.timeline = portalTimeline(this.motion.portal);
      this.motion.duration = this.motion.timeline.duration();
    }
  }
  start() {
    if (this.phase !== 'bedroom' || this.busy) return false;
    this.sequence([portalStep('corridor')]); return true;
  }
  passAvatar() {
    if (!this.walking) return false;
    this.targetZ = Math.min(this.targetZ, ROUTE.greetingViewZ);
    return true;
  }
  scroll(delta) {
    if (this.busy) return false;
    if (this.inRoom && this.activeRoom === 'about') { this.targetRoomProgress = clamp(this.targetRoomProgress + delta * .00042, 0, 1); return true; }
    if (!this.walking) return false;
    this.targetZ = clamp(this.targetZ - delta * 0.007, ROUTE.end, ROUTE.start); return true;
  }
  enter(roomId = 'studio', initialDoorAngle = 0) {
    if (this.busy || !['bedroom', 'corridor'].includes(this.phase)) return false;
    const room = ROOMS[roomId]; if (!room) return false;
    const startingInBedroom = this.phase === 'bedroom';
    this.doorAngle = initialDoorAngle;
    this.activeRoom = roomId; this.roomProgress = this.targetRoomProgress = 0;
    this.saved = corridorPose(startingInBedroom ? ROOMS.studio.z + 3.2 : this.pose.z); this.targetZ = this.saved.z;
    const aligned = { ...corridorPose(room.z), x: room.side === 'left' ? -.1 : .1, yaw: room.side === 'left' ? Math.PI / 2 : -Math.PI / 2 };
    const entry = roomPose(roomId);
    // The life room's leaf needs a wider swing to clear the camera beside its tilted wall.
    const openAngle = room.openAngle ?? defaultOpenAngle;
    const steps = [];
    if (startingInBedroom) steps.push(portalStep());
    if (startingInBedroom || Math.abs(this.pose.z - room.z) > 4.5) steps.push({ phase: 'approaching', to: corridorPose(room.z + 3.2), duration: 2.4 });
    steps.push(
      { phase: 'aligning', to: aligned, duration: 1.1 },
      { phase: 'opening', to: aligned, door: openAngle, duration: .72 },
      { phase: 'entering', to: entry, door: openAngle, duration: 1.45, done: 'room' },
    );
    return this.sequence(steps), true;
  }
  restoreStudio(corridorZ) {
    this.reset();
    this.activeRoom = 'studio';
    this.phase = 'room';
    this.pose = roomPose('studio');
    const z = Number.isFinite(corridorZ) ? clamp(corridorZ, ROUTE.end, ROUTE.start) : ROOMS.studio.z + 3.2;
    this.saved = corridorPose(z);
    this.targetZ = z;
    this.doorAngle = defaultOpenAngle;
  }
  exit() {
    if (!this.inRoom || this.busy) return false;
    const room = ROOMS[this.activeRoom];
    const aligned = { ...corridorPose(room.z), x: room.side === 'left' ? -.1 : .1, yaw: room.side === 'left' ? Math.PI / 2 : -Math.PI / 2 };
    const steps = [];
    if (this.activeRoom === 'about') steps.push({ phase: 'returning', to: { ...this.pose, x: room.x, z: room.z, yaw: aligned.yaw, pitch: 0 }, duration: .8 });
    steps.push(
      { phase: 'exiting', to: aligned, door: room.openAngle ?? defaultOpenAngle, duration: 1.35 },
      { phase: 'closing', to: aligned, door: 0, duration: .72 },
      { phase: 'returning', to: { ...this.saved }, duration: 1.1, done: 'corridor' },
    );
    this.targetRoomProgress = this.roomProgress = 0; this.sequence(steps); return true;
  }
  update(delta) {
    if (this.motion) {
      const motion = this.motion;
      const duration = this.reducedMotion ? Math.min(motion.duration, .16) : motion.duration;
      motion.time = Math.min(motion.time + delta, duration);
      const progress = duration === 0 ? 1 : motion.time / duration;
      // Drive the paused GSAP playhead from the same clock as the Three.js render loop.
      motion.timeline?.time(motion.time, true);
      const t = motion.portal?.travel ?? ease(progress);
      for (const key of ['x', 'y', 'z', 'yaw', 'pitch']) this.pose[key] = mix(motion.from[key], motion.to[key], t);
      this.doorAngle = mix(motion.fromDoor, motion.door ?? motion.fromDoor, t);
      if (motion.time >= duration) {
        motion.timeline?.kill();
        this.next();
        if (!this.motion && motion.done) {
          this.phase = motion.done;
          if (motion.done === 'corridor') this.targetZ = this.pose.z;
        }
      }
    } else if (this.walking) {
      this.pose.z = mix(this.pose.z, this.targetZ, 1 - Math.exp(-7 * delta));
      if (Math.abs(this.pose.z - this.targetZ) < .0001) this.pose.z = this.targetZ;
    } else if (this.inRoom && this.activeRoom === 'about') {
      this.roomProgress = mix(this.roomProgress, this.targetRoomProgress, 1 - Math.exp(-6 * delta));
      this.pose.x = ROOMS.about.x - this.roomProgress * ROUTE.aboutDistance;
    }
    return this.pose;
  }
}
import gsap from './vendor/gsap-core.js';

