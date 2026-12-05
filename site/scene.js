import * as THREE from './vendor/three.module.js';
import gsap from './vendor/gsap-core.js';
import { Journey, ROOMS, ROUTE, doorWallTilt } from './journey.js';
import { buildHall, buildDoor, buildLife } from './scene-builders.js';
import { buildStudio } from './studio-room.js';
import { buildFlight } from './about-room.js';
import { buildEntrance } from './entrance-room.js';
import { createLifeCamera } from './life-camera.js';

const doorPreviewAngle = THREE.MathUtils.degToRad(17);
// Scene X just past the inside edge of the life room doorway.
const lifeDoorThreshold = 3.2;
const isMonitorAction = action => action === 'start' || action === 'start-button';
const greetingEase = gsap.parseEase('sine.inOut');

export function createPortfolioScene({ canvas, stage, resumeButton, onInteraction = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene(), corridorBackground = new THREE.Color('#efeee9');
  const entranceBackground = new THREE.Color().setRGB(.98, .98, .98);
  scene.background = corridorBackground;
  const hemisphere = new THREE.HemisphereLight('#fff6e7', '#a8afb3', 1.45);
  const sun = new THREE.DirectionalLight('#fff0db', 2.2);
  sun.position.set(-6, 10, 7);
  const ambient = new THREE.AmbientLight('#e0e8ff', .27);
  scene.add(hemisphere, sun, ambient);
  const pickables = [], feedback = [];
  const register = (root, action, setTint) => {
    const fills = [];
    root.traverse(object => {
      if (!object.isMesh) return;
      object.userData.action = action;
      pickables.push(object);
      if (object.userData.artState === 'fill') {
        object.material.transparent = true;
        object.material.depthWrite = false;
        object.material.opacity = 0;
        object.renderOrder = 2;
        fills.push(object);
      }
    });
    if (fills.length || setTint || action.startsWith('project:')) feedback.push({ root, action, fills, setTint, amount: 0 });
  };
  const journey = new Journey({ reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches });
  const openingPose = { ...journey.pose };
  const entrance = buildEntrance(scene, openingPose, register);
  const hall = buildHall(scene, register);
  const doors = Object.fromEntries(Object.keys(ROOMS).map(id => {
    const door = buildDoor(scene, id, register);
    hall.doorWalls[id].panel.attach(door.root);
    return [id, door];
  }));
  const studio = buildStudio(scene, register), life = buildLife(scene, register), flight = buildFlight(scene, register);
  const lifeCamera = createLifeCamera(life.rotor.position, journey.reducedMotion);
  const inStudio = () => journey.inRoom && journey.activeRoom === 'studio';
  const inLife = () => journey.inRoom && journey.activeRoom === 'life';
  const setLamp = on => {
    life.lamp(on);
    life.night.setLamp(on);
    onInteraction('lamp-state', on);
  };
  studio.root.visible = life.root.visible = flight.root.visible = false;
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 130);
  scene.add(camera);
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), clock = new THREE.Clock(); let width = 1, height = 1, paused = false, disposed = false, lookYaw = 0, lookPitch = 0, drag = null, hovered = null, previousState = '';
  const glanceTarget = new THREE.Vector2(), glance = new THREE.Vector2();
  const resumePoint = new THREE.Vector3();
  let lastPointer = null, nextPick = 0, pendingClick = null, projectViewKey = '';
  let focusedMemory = null;
  const clearMemoryFocus = () => {
    if (focusedMemory === null) return false;
    focusedMemory = null;
    onInteraction('memory-focus', null);
    return true;
  };
  const focusMemory = index => {
    const frame = life.frames[index];
    if (!inLife() || !frame || paused || lifeCamera.leaving || focusedMemory === index) return;
    focusedMemory = index;
    onInteraction('memory-focus', { index, ready: false });
    lifeCamera.focus(frame.face, camera.aspect, () => {
      if (inLife() && focusedMemory === index) onInteraction('memory-focus', { index, ready: true });
    });
  };
  const restoreMemoryView = () => {
    if (!inLife() || !clearMemoryFocus()) return false;
    lifeCamera.restore();
    return true;
  };
  const publishProjectView = view => {
    const key = view ? `${view.id}:${view.width}:${view.height}:${view.ready}:${view.transform}` : '';
    if (projectViewKey === key) return;
    projectViewKey = key;
    onInteraction('project', view);
  };
  const resetProjectView = () => {
    studio.track.stop();
    studio.projects.reset();
    publishProjectView(null);
  };
  const resize = () => {
    const rect = stage.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    // Use the display's resolution when possible, while bounding GPU fill cost on large displays.
    const pixelBudget = 6_000_000;
    const displayRatio = Math.max(window.devicePixelRatio || 1, 1.5);
    const pixelRatio = Math.min(displayRatio, 2.5, Math.max(1, Math.sqrt(pixelBudget / (width * height))));
    renderer.setDrawingBufferSize(width, height, pixelRatio);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    entrance.fit(camera.aspect);
    flight.fit(camera.aspect);
    // Fit the opening composition to the viewport independently of camera travel.
    const openingWidthPerUnit = 2 * Math.tan(THREE.MathUtils.degToRad(25)) * camera.aspect;
    for (const layer of [hall.greetingName, hall.greetingSubtitle]) {
      const openingDistance = ROUTE.start - layer.root.position.z;
      layer.root.scale.setScalar(Math.min(1, openingWidthPerUnit * openingDistance * .96 / layer.width));
    }
    const doodleFit = THREE.MathUtils.smoothstep(camera.aspect, .56, 1.68);
    for (const accent of hall.greetingAccents) {
      const { element, centerX } = accent;
      accent.baseX = centerX * THREE.MathUtils.lerp(.4, 1, doodleFit);
      if (element.name === '纸飞机') accent.baseX -= .17 * (1 - doodleFit);
      element.scale.setScalar(THREE.MathUtils.lerp(.62, 1, doodleFit));
    }
  };
  const observer = new ResizeObserver(resize); observer.observe(stage); resize();
  // Also pick up browser zoom and moves between displays with different pixel densities.
  window.addEventListener('resize', resize);
  const phaseInfo = () => { const inRoom = journey.inRoom, chapter = inRoom ? ['04', ROOMS[journey.activeRoom].name] : journey.phase === 'bedroom' || journey.phase === 'portal' ? ['01', '我的工作室'] : journey.pose.z > -.6 ? ['02', '你好，欢迎来访'] : ['03', '空间走廊']; return { phase: journey.phase, chapter, progress: journey.progress, busy: journey.busy, inRoom, activeRoom: journey.activeRoom, roomProgress: journey.roomProgress, roomChapter: inRoom && journey.activeRoom === 'about' ? (journey.roomProgress < .22 || journey.roomProgress > .91 ? 'intro' : journey.roomProgress < .53 ? 'awards' : 'skills') : null, pose: { ...journey.pose }, doorAngle: journey.doorAngle }; };
  const setHovered = action => {
    if (action === hovered) return;
    hovered = action;
    canvas.style.cursor = action === 'about-portrait' ? 'default' : action ? 'pointer' : '';
    if (action === 'start-button' && !journey.reducedMotion) entrance.pulseButton();
    const hintAction = action?.startsWith('project:') ? action.split(':', 2).join(':') : action;
    onInteraction('hover', hintAction === 'start-button' ? 'start' : hintAction === 'about-portrait' ? null : hintAction);
  };
  const updateFeedback = dt => {
    const instant = journey.reducedMotion;
    entrance.updateBrush(isMonitorAction(hovered) || journey.phase === 'portal', dt, instant);
    entrance.updateButton(dt);
    hall.avatar.brush.update(hovered === 'avatar', dt, instant);
    for (const [id, door] of Object.entries(doors)) {
      const selected = journey.activeRoom === id && (journey.busy || journey.inRoom);
      const previewing = journey.walking && hovered === 'door:' + id;
      const target = previewing ? doorPreviewAngle : 0;
      door.previewAngle = selected || instant ? target : THREE.MathUtils.damp(door.previewAngle, target, 14, dt);
      if (Math.abs(door.previewAngle - target) < .001) door.previewAngle = target;
      door.hinge.rotation.y = door.openingSign * (selected ? journey.doorAngle : door.previewAngle);
      door.brush.update(selected || previewing, dt, selected || instant);
    }
    const activeProject = studio.projects.activeKey;
    for (const item of feedback) {
      const isProject = item.action.startsWith('project:');
      const selected = isProject && item.action === 'project:' + activeProject;
      const canHover = !isProject || !activeProject;
      const target = Number(selected || (canHover && hovered === item.action));
      item.amount = instant || selected ? target : THREE.MathUtils.damp(item.amount, target, 15, dt);
      item.setTint?.(item.amount);
      for (const fill of item.fills) {
        fill.visible = item.amount > .01;
        fill.material.opacity = item.amount;
      }
      if (isProject && !instant) {
        const size = selected ? 1 : 1 + .055 * item.amount;
        item.root.scale.setScalar(THREE.MathUtils.damp(item.root.scale.x, size, 24, dt));
      }
    }
  };
  const hitAction = event => {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    let lampDepth;
    const hit = raycaster.intersectObjects(pickables, false).find(({ object, uv, point, distance }) => {
      if (object.userData.action.startsWith('door:') && !journey.walking) return false;
      for (let node = object; node; node = node.parent) {
        if (!node.visible) return false;
        // Interior objects can show through an ajar door while their interactions stay inside the room.
        if (!journey.inRoom && (node === studio.root || node === life.root || node === flight.root)) return false;
      }
      if (object.userData.action.startsWith('memory:')) {
        lampDepth ??= raycaster.intersectObjects(life.photoObstructions, true)[0]?.distance ?? Infinity;
        if (distance > lampDepth) return false;
      }
      return object.userData.hitTest?.(uv, point) ?? true;
    });
    const action = hit?.object.userData.action ?? null;
    return action === 'start' && entrance.hitsButton(hit.point) ? 'start-button' : action;
  };
  const interact = action => {
    if (paused || journey.busy || lifeCamera.leaving || !action) return;
    if (isMonitorAction(action)) {
      if (journey.start()) entrance.resetButton();
    }
    else if (action === 'avatar') journey.passAvatar();
    else if (action.startsWith('door:')) {
      const id = action.slice(5);
      if (journey.enter(id, doors[id]?.previewAngle) && id === 'life') setLamp(true);
    }
    else if (action.startsWith('project:') && inStudio()) {
      studio.track.stop();
      studio.projects.select(action.slice(8), camera);
    }
    else if (action.startsWith('memory:') && inLife()) {
      const index = Number(action.slice(7));
      if (index === focusedMemory && !lifeCamera.focusing) onInteraction('memory-edit', index);
      else focusMemory(index);
    }
    else if (action === 'lamp' && journey.activeRoom === 'life') onInteraction('lamp');
    else if (action.startsWith('award:') && journey.activeRoom === 'about') onInteraction('award', Number(action.slice(6)));
    else if (action.startsWith('skill:') && journey.activeRoom === 'about') {
      const index = Number(action.slice(6));
      if (flight.popSkill(index, journey.reducedMotion)) onInteraction('skill', index);
    }
    journey.update(0);
    onInteraction('state', phaseInfo());
  };
  const changeLook = (yaw, pitch = 0) => {
    if (inLife()) {
      clearMemoryFocus();
      lifeCamera.orbit(yaw, pitch);
      return;
    }
    const opening = journey.phase === 'bedroom';
    const yawLimit = opening ? .15 : .62;
    const pitchLimit = opening ? .10 : .22;
    lookYaw = THREE.MathUtils.clamp(lookYaw + yaw, -yawLimit, yawLimit);
    lookPitch = THREE.MathUtils.clamp(lookPitch + pitch, -pitchLimit, pitchLimit);
  };
  const studioDragScale = () => {
    const depth = Math.abs(camera.position.x - studio.root.position.x);
    return 2 * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / (height * camera.zoom);
  };
  const pointerMove = event => {
    if (drag?.id === event.pointerId) {
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      const previousAxis = drag.axis;
      drag.distance += Math.hypot(dx, dy);
      if (!drag.axis && drag.distance >= 7) {
        setHovered(null);
        const vertical = Math.abs(event.clientY - drag.startY) > Math.abs(event.clientX - drag.startX);
        drag.axis = vertical ? (drag.canSwipe ? 'travel' : 'look') : (drag.studio ? 'projects' : 'look');
      }
      if (drag.axis === 'travel') journey.scroll(-dy * 3.5);
      if (drag.axis === 'projects' && inStudio() && !studio.projects.activeId) {
        const distance = (event.clientX - (previousAxis ? drag.x : drag.startX)) * drag.scale;
        const speed = distance / Math.max(8, event.timeStamp - drag.time);
        drag.speed = THREE.MathUtils.lerp(drag.speed, speed, .6);
        studio.track.move(distance, true);
      }
      if (drag.axis === 'look') {
        if (inLife()) changeLook(-dx * .006, dy * .0045);
        else changeLook(drag.studio ? 0 : -dx * .003, drag.canSwipe ? 0 : -dy * .002);
      }
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.time = event.timeStamp;
      return;
    }
    if (event.pointerType === 'touch' || paused || journey.busy) return;
    const rect = canvas.getBoundingClientRect();
    glanceTarget.set((event.clientX - rect.left) / rect.width * 2 - 1, (event.clientY - rect.top) / rect.height * 2 - 1);
    lastPointer = { clientX: event.clientX, clientY: event.clientY };
  };
  const pointerLeave = () => {
    lastPointer = null;
    glanceTarget.set(0, 0);
    setHovered(null);
  };
  const pointerDown = event => {
    if (event.button !== 0 || drag || paused || journey.busy || lifeCamera.leaving) return;
    pendingClick = null;
    const canSwipe = event.pointerType === 'touch' && (journey.walking || (journey.inRoom && journey.activeRoom === 'about'));
    const studioDrag = inStudio();
    if (studioDrag) studio.track.stop();
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY,
      distance: 0, canSwipe, studio: studioDrag, scale: studioDrag ? studioDragScale() : 0, speed: 0, time: event.timeStamp,
    };
    lastPointer = null;
    glanceTarget.set(0, 0);
    canvas.setPointerCapture(event.pointerId);
  };
  const pointerUp = event => {
    if (drag?.id !== event.pointerId) return;
    const { axis, distance, speed, time } = drag;
    drag = null;
    if (axis === 'projects' && inStudio() && !studio.projects.activeId && !journey.reducedMotion && event.timeStamp - time < 90) {
      const limit = studio.track.spacing * .65;
      studio.track.move(THREE.MathUtils.clamp(speed * 115, -limit, limit), false);
    }
    if (distance < 7) {
      const action = hitAction(event);
      // Finish the tap on the canvas before exposing HTML over the same coordinates.
      if (action?.startsWith('award:') || action?.startsWith('project:') || action?.startsWith('memory:')) pendingClick = action;
      else if (action) interact(action);
      else studio.projects.close();
    }
    pointerMove(event);
  };
  const pointerCancel = event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    pointerLeave();
  };
  const click = () => {
    const action = pendingClick;
    pendingClick = null;
    if (action) interact(action);
  };
  const wheel = event => {
    if (paused) return;
    event.preventDefault();
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
    if (inStudio()) {
      if (drag || studio.projects.activeId) return;
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      studio.track.move(-delta * units * studioDragScale(), journey.reducedMotion);
    }
    else if (inLife()) {
      if (event.deltaY) {
        clearMemoryFocus();
        lifeCamera.zoom(event.deltaY * units);
      }
    }
    else journey.scroll(event.deltaY * units);
  };
  const listeners = { pointermove: pointerMove, pointerleave: pointerLeave, pointerdown: pointerDown,
    pointerup: pointerUp, pointercancel: pointerCancel, lostpointercapture: pointerCancel, click, wheel };
  for (const [type, listener] of Object.entries(listeners)) canvas.addEventListener(type, listener, { passive: type !== 'wheel' });
  resumeButton.addEventListener('wheel', wheel, { passive: false });
  const positionResumeButton = () => {
    if (resumeButton.disabled || !journey.inRoom || journey.activeRoom !== 'about' || journey.roomProgress < .935) {
      if (!resumeButton.hidden) resumeButton.hidden = true;
      return;
    }
    flight.resumeAnchor.getWorldPosition(resumePoint).project(camera);
    const x = (resumePoint.x + 1) * width / 2;
    const y = (1 - resumePoint.y) * height / 2;
    resumeButton.hidden = resumePoint.z < -1 || resumePoint.z > 1
      || x < 60 || x > width - 60 || y < 22 || y > height - 22;
    if (!resumeButton.hidden) {
      resumeButton.style.left = `${x}px`;
      resumeButton.style.top = `${y}px`;
    }
  };
  const updateGreeting = () => {
    const z = journey.pose.z;
    const progress = (start, end) => journey.reducedMotion ? Number(z <= .25)
      : greetingEase(THREE.MathUtils.clamp((start - z) / (start - end), 0, 1));
    const decorationTravel = 3.4 + camera.aspect * 1.25;
    const halfWidthPerUnit = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const screenEdge = depth => Math.max(0, depth) * halfWidthPerUnit;
    const decorations = progress(2.75, .58);
    for (const { element, baseX, centerX } of hall.greetingAccents) {
      const side = element.name === '纸飞机' ? 1 : Math.sign(centerX);
      element.position.x = baseX + side * decorationTravel * decorations;
      element.visible = decorations < 1;
    }
    for (const [layer, amount] of [
      [hall.greetingName, progress(2.08, -.25)],
      [hall.greetingSubtitle, progress(2.48, 1.05)],
    ]) {
      const split = (screenEdge(z - layer.root.position.z) + .18) * amount / layer.root.scale.x;
      layer.parts[0].position.x = -split;
      layer.parts[1].position.x = split;
      layer.root.visible = amount < 1;
    }
    const person = progress(1.67, -.24);
    const x = -(screenEdge(z - ROUTE.avatarZ) + .98) * person;
    hall.avatar.root.visible = hall.greetingShadow.visible = person < 1;
    hall.greetingShadow.position.x = x + .12;
    hall.avatar.root.position.x = x;
    if (hall.avatar.root.visible) hall.avatar.root.updateWorldMatrix(true, false);
  };
  const pose = dt => {
    const cameraPose = journey.pose;
    const portal = journey.portalFrame;
    const studioView = inStudio();
    const carouselView = inLife();
    entrance.root.visible = journey.phase === 'bedroom' || (portal !== null && cameraPose.z > entrance.portalHandoffZ);
    hall.hall.visible = !journey.inRoom && journey.phase !== 'bedroom';
    updateGreeting();
    // The camera already eases along Z. Apply the wall angle at that same position each frame.
    for (const [id, wall] of Object.entries(hall.doorWalls)) {
      wall.setTilt(journey.reducedMotion ? 0 : doorWallTilt(cameraPose.z, ROOMS[id]));
    }
    entrance.setPortal(portal);
    const roomVisible = ['opening', 'entering', 'room', 'exiting', 'closing'].includes(journey.phase)
      || journey.doorAngle > .01;
    const showRoom = id => (roomVisible && journey.activeRoom === id) || doors[id].previewAngle > .01;
    studio.root.visible = showRoom('studio');
    life.root.visible = showRoom('life');
    const lifeInterior = carouselView || (journey.activeRoom === 'life' && cameraPose.x > lifeDoorThreshold);
    life.roomShell.visible = !lifeInterior;
    life.night.sky.visible = lifeInterior;
    const returningFromFlight = journey.activeRoom === 'about' && journey.phase === 'returning'
      && cameraPose.x <= ROOMS.about.x;
    const flightVisible = showRoom('about') || returningFromFlight;
    if (flight.root.visible && !flightVisible) flight.resetSkillPops();
    flight.root.visible = flightVisible;
    scene.background = entrance.root.visible ? entranceBackground : corridorBackground;
    const studioApproach = studio.root.visible ? 1 - THREE.MathUtils.smoothstep(cameraPose.x, ROOMS.studio.x, -3.2) : 0;
    const studioZoom = THREE.MathUtils.lerp(1, Math.min(1, camera.aspect / 1.57), studioApproach);
    const lifeApproach = life.root.visible ? THREE.MathUtils.smoothstep(cameraPose.x, lifeDoorThreshold, ROOMS.life.x) : 0;
    hemisphere.intensity = THREE.MathUtils.lerp(1.45, .72, lifeApproach);
    sun.intensity = THREE.MathUtils.lerp(2.2, .14, lifeApproach);
    ambient.intensity = THREE.MathUtils.lerp(.27, .065, lifeApproach);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1, .9, lifeApproach);
    renderer.shadowMap.enabled = lifeApproach > 0;
    life.displayLights.update(lifeApproach);
    const lifeZoom = THREE.MathUtils.lerp(1, Math.min(1, camera.aspect / .68), lifeApproach);
    const roomZoom = studioZoom * lifeZoom;
    if (camera.zoom !== roomZoom) {
      camera.zoom = roomZoom;
      camera.updateProjectionMatrix();
    }
    if (carouselView) {
      lifeCamera.apply(camera);
      return;
    }
    if (studio.root.visible && cameraPose.x < -3.2) scene.background = entranceBackground;
    if (flight.root.visible && cameraPose.x < -2.65) scene.background = flight.background;
    if (flight.root.visible) {
      const progress = returningFromFlight ? (ROOMS.about.x - cameraPose.x) / ROUTE.aboutDistance : journey.roomProgress;
      flight.update(progress, cameraPose.x, dt, journey.reducedMotion);
    }
    if (journey.busy) {
      lookYaw = THREE.MathUtils.damp(lookYaw, 0, 8, dt);
      lookPitch = THREE.MathUtils.damp(lookPitch, 0, 8, dt);
    }
    // Keep the rope's midpoint on the screen centerline after any corridor look.
    if (studioView) lookYaw = 0;
    const glanceWeight = journey.busy || journey.reducedMotion || paused || drag || studioView ? 0 : 1;
    if (!isMonitorAction(hovered) && !entrance.buttonPulsing) {
      glance.x = THREE.MathUtils.damp(glance.x, glanceTarget.x * glanceWeight, 8, dt);
      glance.y = THREE.MathUtils.damp(glance.y, glanceTarget.y * glanceWeight, 8, dt);
    }
    // Match the opening storyboard framing, then return to walking eye level.
    const greetingRise = .33;
    const greetingFrame = hall.hall.visible ? THREE.MathUtils.smoothstep(cameraPose.z, -2.2, -1.1) : 0;
    // Keep the screen centered on approach, then settle into the corridor framing.
    const screenEye = openingPose.y + (openingPose.z - cameraPose.z) * Math.tan(openingPose.pitch);
    const cameraY = portal ? THREE.MathUtils.lerp(screenEye, ROUTE.eye + greetingRise, portal.settle)
      : cameraPose.y + greetingRise * greetingFrame;
    const cameraPitch = portal ? THREE.MathUtils.lerp(openingPose.pitch, 0, portal.settle) : cameraPose.pitch;
    const horizontalGlance = studioView ? 0 : glance.x;
    camera.position.set(cameraPose.x + horizontalGlance * .11 * Math.cos(cameraPose.yaw),
      cameraY - glance.y * .06, cameraPose.z - horizontalGlance * .11 * Math.sin(cameraPose.yaw));
    camera.rotation.order = 'YXZ';
    const flightSway = journey.inRoom && flight.root.visible && !journey.reducedMotion ? Math.sin(journey.roomProgress * Math.PI * 4) * .035 : 0;
    camera.rotation.y = cameraPose.yaw + lookYaw + flightSway - horizontalGlance * .045;
    camera.rotation.x = cameraPitch + lookPitch - glance.y * .027;
  };
  let last = 0;
  const animate = () => {
    if (disposed) return;
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), .15);
    if (!paused) journey.update(dt);
    if (inLife()) {
      if (!lifeCamera.active) lifeCamera.enter(journey.pose);
      if (!paused) {
        if (focusedMemory === null && !lifeCamera.leaving) {
          life.rotor.rotation.y += dt * .18;
          life.update(dt);
        }
        lifeCamera.update(dt);
      }
    } else if (lifeCamera.active) lifeCamera.clear();
    pose(dt);
    if (life.root.visible && !paused && !journey.reducedMotion) life.night.update(dt);
    if (studio.root.visible && !paused && !journey.reducedMotion) studio.update(dt);
    if (inStudio() && !paused) studio.track.update(dt);
    if (journey.busy || paused || lifeCamera.focusing || lifeCamera.leaving) setHovered(null);
    else if (lastPointer && !drag && performance.now() >= nextPick) {
      camera.updateMatrixWorld();
      if (life.root.visible) life.rotor.updateWorldMatrix(true, true);
      if (flight.root.visible) flight.root.updateWorldMatrix(true, true);
      setHovered(hitAction(lastPointer));
      nextPick = performance.now() + 45;
    }
    updateFeedback(dt);
    if (studio.projects.activeId) {
      publishProjectView(studio.projects.update(camera, width, height, dt, journey.reducedMotion));
    }
    renderer.render(scene, camera);
    positionResumeButton();
    if (performance.now() - last > 110) { last = performance.now(); const s = phaseInfo(), key = [s.phase, s.activeRoom, Math.floor(s.roomProgress * 20), Math.floor(s.pose.z * 2)].join(':'); if (key !== previousState) { previousState = key; onInteraction('state', s); } }
  }; animate();
  return {
    journey, start: () => interact('start'), enter: id => interact('door:' + (id || 'studio')),
    openProject: id => interact('project:' + id),
    closeProject: () => studio.projects.close(),
    captureStudioView: () => ({
      corridorZ: journey.saved?.z, lookYaw, lookPitch,
      studioOffset: studio.track.offset, projectKey: studio.projects.activeKey,
    }),
    restoreStudioProject: (id, view) => {
      journey.restoreStudio(view?.corridorZ);
      lookYaw = lookPitch = 0;
      changeLook(Number.isFinite(view?.lookYaw) ? view.lookYaw : 0, Number.isFinite(view?.lookPitch) ? view.lookPitch : 0);
      studio.track.restore(view?.studioOffset);
      studio.projects.restoreSelection(id, view?.projectKey);
      onInteraction('state', phaseInfo());
    },
    stepMemory: direction => {
      if (focusedMemory !== null) {
        const count = life.frames.length;
        focusMemory((focusedMemory + direction + count) % count);
      }
    },
    restoreMemoryView,
    exit: () => {
      if (inLife()) {
        clearMemoryFocus();
        lifeCamera.exit(() => journey.exit());
      }
      else if (journey.exit()) resetProjectView();
    },
    reset: () => {
      journey.reset();
      resetProjectView();
      studio.track.restore(0);
      clearMemoryFocus();
      lifeCamera.clear();
      entrance.resetButton();
      entrance.updateBrush(false, 0, true);
      hall.avatar.brush.update(false, 0, true);
      for (const [id, door] of Object.entries(doors)) {
        hall.doorWalls[id].setTilt(0);
        door.previewAngle = door.hinge.rotation.y = 0;
        door.brush.update(false, 0, true);
      }
      setLamp(false);
      pointerLeave();
      lookYaw = lookPitch = 0;
      onInteraction('state', phaseInfo());
    },
    turn: d => {
      if (!inStudio()) changeLook(-d * .22);
      else if (!drag && !studio.projects.activeId) studio.track.move(-d * studio.track.spacing, journey.reducedMotion);
    },
    lookReset: () => {
      if (inLife()) {
        clearMemoryFocus();
        lifeCamera.restore();
      }
      else lookYaw = lookPitch = 0;
    },
    setPaused: value => {
      paused = value;
      if (paused && lifeCamera.focusing) {
        lifeCamera.cancelFocus();
        clearMemoryFocus();
      }
    },
    inspect: phaseInfo,
    setLamp, wind: () => life.wind(),
    setPhoto: (index, texture) => life.setPhoto(index, texture), popSkill: index => flight.popSkill(index, journey.reducedMotion),
    dispose: () => { disposed = true; journey.reset(); lifeCamera.clear(); observer.disconnect(); window.removeEventListener('resize', resize); entrance.dispose(); hall.avatar.dispose(); for (const door of Object.values(doors)) door.brush.dispose(); studio.dispose(); flight.resetSkillPops(); life.displayLights.dispose(); life.frames.forEach((_, index) => life.setPhoto(index, null)); for (const [type, listener] of Object.entries(listeners)) canvas.removeEventListener(type, listener); resumeButton.removeEventListener('wheel', wheel); renderer.dispose(); scene.traverse(o => { o.geometry?.dispose(); if (Array.isArray(o.material)) o.material.forEach(m => m.dispose()); else o.material?.dispose(); }); },
  };
}
