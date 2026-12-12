import { createPortfolioScene } from './scene.js';
import { PROJECTS, AWARDS, SKILLS } from './content.js';
import { readMemories, getMemory, patchMemory } from './memory-store.js';
import { PUBLIC_MEMORIES } from './public-memories.js';

const $ = selector => document.querySelector(selector);
const publicEdition = document.documentElement.hasAttribute('data-public-edition');
const publishedMemories = document.documentElement.hasAttribute('data-published-memories') ? PUBLIC_MEMORIES : {};
const awardImageLabel = document.documentElement.hasAttribute('data-redacted-awards') ? '查看大图' : '查看原图';
const stage = $('#scene-stage'), hint = $('#interaction-hint'), roomModal = $('#room-modal'), roomDialog = roomModal.querySelector('.project-dialog');
const sceneStart = $('#scene-start'), sceneExit = $('#scene-exit'), sceneRestart = $('#scene-restart'), roomShortcuts = $('#scene-room-shortcuts');
const photoFocus = $('#life-photo-focus'), photoFocusIndex = $('#life-focus-index'), photoFocusEdit = $('#life-focus-edit');
if (Object.keys(publishedMemories).length) {
  photoFocusEdit.textContent = '查看记录';
  $('#upload-photos').textContent = '查看记录';
  $('#upload-photos').title = '查看生活空间的照片与文字';
}
const lampButton = $('#lamp-button'), lampIcon = lampButton.querySelector('[aria-hidden]'), lampLabel = $('#lamp-label');
let focusedPhoto = null;
const projectLinks = $('#studio-project-links'), projectDetail = $('#studio-project-detail');
const projectClose = $('#studio-project-close'), projectLink = $('#studio-project-link'), projectRole = $('#studio-project-role');
const otherWorksReturnKey = 'crystal-other-works-view';
const otherWorksReturnHash = '#other-works';
const awardModal = $('#award-modal');
const resumeModal = $('#resume-modal'), resumeButton = $('#resume-trigger');
const resumeBook = $('#resume-book'), resumeSpread = $('#resume-spread'), resumeLeaf = $('#resume-leaf');
const resumePrevious = $('#resume-prev'), resumeNext = $('#resume-next');
resumeButton.disabled = publicEdition;
if (publicEdition) {
  $('#award-scroll').setAttribute('aria-label', '奖项列表');
} else {
  resumeModal.style.setProperty('--resume-contact', 'url("./assets/resume/contact.png")');
  resumeModal.style.setProperty('--resume-profile', 'url("./assets/resume/profile-spread-preview.jpg")');
}
const resumePages = [
  { id: 'profile', file: 'profile.jpg', description: '个人简历跨页，含教育背景、项目与实习经历、荣誉和技能' },
  { id: 'contact', file: 'contact.png', description: '作品集封面与联系方式' },
];
const modals = [roomModal, awardModal, resumeModal];
let resumePage = 0, resumeTurn = null, resumeSwipe = null;
let scene, lastState = null, returnFocus = null, activePhoto = 0, objectUrl = null, memorySaveTimer = 0;
let memoryFramesLoaded = false;
const memoryReady = readMemories().catch(() => showToast('照片存储暂不可用'));
const roomNames = { studio: '设计工作台', life: '生活空间', about: '关于我' };
const roomHints = {
  studio: '滚动、左右拖动或使用方向键浏览相框。点击相框后，它会移到中央并翻面。',
  life: matchMedia('(pointer: coarse)').matches ? '拖动环绕，轻点相片查看。' : '滚轮缩放，拖动环绕，点击相片查看。',
  about: '滚动或滑动，跟随纸飞机穿过云层。',
};
const hints = { bedroom: '点击电脑开启旅程', portal: '进入走廊', corridor: '滚动或上滑前进，点击房门进入', approaching: '正在走近房间入口', aligning: '正在转向房门', opening: '房门正在打开', entering: '进入房间', exiting: '离开房间', closing: '关上房门', returning: '返回原走廊位置' };
const focusedPhotoHint = '再点当前相片，打开记录。';
const sceneHint = state => {
  if (!state?.inRoom) return hints[state?.phase] || '探索空间';
  if (state.activeRoom === 'life' && focusedPhoto !== null && !photoFocusEdit.disabled) return focusedPhotoHint;
  return roomHints[state.activeRoom];
};
const setSceneData = state => {
  if (!state) return;
  lastState = state;
  if (state.activeRoom === 'life' && scene && !memoryFramesLoaded) {
    memoryFramesLoaded = true;
    void memoryReady.then(() => {
      for (let id = 0; id < 16; id++) setMemoryFrame(id);
    });
  }
  stage.dataset.scene = state.inRoom ? state.activeRoom : state.phase;
  hint.textContent = sceneHint(state);
  projectLinks.hidden = !state.inRoom || state.activeRoom !== 'studio'; $('#life-controls').hidden = !state.inRoom || state.activeRoom !== 'life'; $('#about-controls').hidden = !state.inRoom || state.activeRoom !== 'about';
  sceneStart.hidden = state.phase !== 'bedroom';
  sceneExit.hidden = !state.inRoom;
  sceneRestart.hidden = state.phase === 'bedroom' || state.busy;
  roomShortcuts.hidden = state.phase !== 'corridor';
  $('#about-section').textContent = state.roomChapter === 'awards' ? 'AWARDS' : state.roomChapter === 'skills' ? 'SKILLS' : 'Crystal';
};
function showModal(modal, content, focus = modal.querySelector('.project-dialog')) {
  returnFocus = document.activeElement; content(); modal.hidden = false; scene.setPaused(true);
  document.querySelectorAll('.experience > :not(.modal-backdrop)').forEach(el => { el.inert = true; }); focus.focus();
}
function hideModal(modal) { if (modal.hidden) return; if (modal === roomModal && $('#memory-note')) { const id = activePhoto, note = $('#memory-note').value; clearTimeout(memorySaveTimer); void persistMemoryNote(id, note).catch(() => {}); } if (modal === resumeModal) setResumePage(0); modal.hidden = true; scene?.setPaused(false); document.querySelectorAll('.experience > :not(.modal-backdrop)').forEach(el => { el.inert = false; }); returnFocus?.focus?.(); }
const closeModals = () => modals.forEach(hideModal);
const projectButtons = new Map(PROJECTS.map(project => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = project.name;
  button.setAttribute('aria-controls', projectDetail.id);
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => scene?.openProject(project.id));
  projectLinks.append(button);
  return [project.id, button];
}));
function showProject(view) {
  const current = projectDetail.dataset.project;
  const wasReady = !projectDetail.hidden && !projectDetail.inert;
  if (wasReady && !view?.ready) {
    const button = projectButtons.get(current);
    button.setAttribute('aria-expanded', 'false');
    if (projectDetail.contains(document.activeElement)) button.focus({ preventScroll: true });
  }
  if (!view) {
    projectDetail.hidden = true;
    delete projectDetail.dataset.project;
    return;
  }
  projectDetail.style.width = `${view.width}px`;
  projectDetail.style.height = `${view.height}px`;
  projectDetail.style.transform = view.transform;
  if (view.id !== current) {
    const project = PROJECTS.find(item => item.id === view.id);
    $('#studio-project-title').textContent = project.name;
    projectRole.textContent = project.role ?? '';
    projectRole.hidden = !project.role;
    $('#studio-project-summary').textContent = project.summary;
    projectLink.hidden = !project.href;
    if (project.href) {
      projectLink.href = project.href;
      const isBook = project.id === 'other';
      projectLink.target = isBook ? '_self' : '_blank';
      projectLink.setAttribute('aria-label', isBook ? `打开${project.name}` : `打开${project.name}演示（新标签页）`);
    } else {
      projectLink.removeAttribute('href');
      projectLink.removeAttribute('aria-label');
    }
    projectDetail.dataset.project = project.id;
  }
  projectDetail.inert = !view.ready;
  projectDetail.hidden = false;
  if (view.ready && !wasReady) {
    projectButtons.get(view.id).setAttribute('aria-expanded', 'true');
    projectClose.focus({ preventScroll: true });
  }
}
function updateMemoryPhoto(url) { const image = $('#memory-image'); image.hidden = !url; image.src = url || ''; $('#memory-placeholder').hidden = Boolean(url); }
function revokePhotoUrl() { if (objectUrl) URL.revokeObjectURL(objectUrl); objectUrl = null; }
const memoryFor = id => getMemory(id, publishedMemories[id]);
function setMemoryFrame(id) {
  const { photo } = memoryFor(id);
  scene.setPhoto(id, photo instanceof Blob ? URL.createObjectURL(photo) : photo);
}
function updateMemoryDialog() {
  const record = memoryFor(activePhoto); $('#room-title').textContent = `生活记录 ${String(activePhoto + 1).padStart(2, '0')}`;
  $('#room-index').textContent = `${String(activePhoto + 1).padStart(2, '0')} / 16`; $('#memory-note').value = record.note || ''; $('#memory-status').textContent = '编辑仅保存在此浏览器';
  revokePhotoUrl();
  const photo = record.photo;
  if (photo instanceof Blob) objectUrl = URL.createObjectURL(photo);
  updateMemoryPhoto(objectUrl || photo);
  $('#remove-memory-photo').disabled = !photo;
}
async function persistMemoryNote(id, note) {
  if (memoryFor(id).note !== note) await patchMemory(id, { note });
}
function pendingMemoryNote(id) {
  const note = $('#memory-note')?.value;
  clearTimeout(memorySaveTimer);
  return note !== undefined && note !== memoryFor(id).note ? { note } : {};
}
async function openMemory(index) {
  await memoryReady;
  activePhoto = Math.max(0, Math.min(15, index));
  showModal(roomModal, () => { $('#room-eyebrow').textContent = 'LIFE SPACE · MEMORY'; $('#room-content').innerHTML = '<div class="memory-layout"><div class="memory-image-wrap"><img id="memory-image" alt="生活相片" hidden><div id="memory-placeholder" class="memory-placeholder">待放入照片</div></div><div class="memory-edit"><div class="memory-nav"><button id="memory-prev" type="button" aria-label="上一张">←</button><span id="room-index"></span><button id="memory-next" type="button" aria-label="下一张">→</button></div><label class="field-label" for="memory-note">心情、感悟</label><textarea id="memory-note" rows="4" maxlength="320" placeholder="在这里写下这段生活记录……"></textarea><p id="memory-status" class="storage-note"></p><div class="memory-actions"><button id="memory-upload" type="button">上传照片</button><button id="remove-memory-photo" type="button">移除照片</button></div></div></div>'; updateMemoryDialog();
    const changePhoto = async delta => { const id = activePhoto, note = $('#memory-note').value; clearTimeout(memorySaveTimer); try { await persistMemoryNote(id, note); activePhoto = (id + delta + 16) % 16; updateMemoryDialog(); } catch { $('#memory-status').textContent = '保存失败'; } };
    $('#memory-prev').addEventListener('click', () => void changePhoto(-1)); $('#memory-next').addEventListener('click', () => void changePhoto(1)); $('#memory-upload').addEventListener('click', () => $('#memory-file').click());
    $('#memory-note').addEventListener('input', () => { const id = activePhoto, note = $('#memory-note').value; $('#memory-status').textContent = '正在保存…'; clearTimeout(memorySaveTimer); memorySaveTimer = setTimeout(async () => { try { await persistMemoryNote(id, note); if (activePhoto === id && !roomModal.hidden) $('#memory-status').textContent = '已保存在此浏览器'; } catch { if (activePhoto === id) $('#memory-status').textContent = '保存失败'; } }, 350); });
    $('#remove-memory-photo').addEventListener('click', async () => {
      const id = activePhoto;
      try {
        await patchMemory(id, { photo: null, ...pendingMemoryNote(id) });
        setMemoryFrame(id);
        if (!roomModal.hidden && activePhoto === id) updateMemoryDialog();
      } catch { showToast('照片移除失败'); }
    });
  }, roomDialog);
}
function openAward(index) {
  const category = AWARDS[index];
  if (!category) return;
  const folder = `./assets/awards/${category.folder}`;
  showModal(awardModal, () => {
    $('#award-title').textContent = category.name;
    const certificates = category.files.map((file, i) => {
      const stem = file.slice(0, file.lastIndexOf('.'));
      const title = stem.replace(/_01$/, '');
      const card = document.createElement('li');
      card.className = 'award-certificate';
      const caption = document.createElement('p');
      caption.textContent = title;
      if (publicEdition) {
        card.append(caption);
        return card;
      }
      const link = document.createElement('a');
      link.className = 'award-original';
      link.href = `${folder}/${encodeURIComponent(file)}`;
      link.target = '_blank';
      link.rel = 'noopener';
      link.setAttribute('aria-label', `在新标签页${awardImageLabel}：${title}`);
      link.title = awardImageLabel;
      const image = document.createElement('img');
      image.src = `${folder}/preview/${encodeURIComponent(stem)}.webp`;
      image.alt = title;
      image.loading = i < 3 ? 'eager' : 'lazy';
      image.decoding = 'async';
      link.append(image);
      card.append(link, caption);
      return card;
    });
    $('#award-gallery').replaceChildren(...certificates);
  }, $('#award-close'));
  $('#award-scroll').scrollTop = 0;
}
function setResumePage(index) {
  resumeTurn?.cancel();
  resumeTurn = null;
  resumeSwipe = null;
  resumeBook.classList.remove('is-turning');
  resumePage = index;
  const { id, file, description } = resumePages[index];
  resumeSpread.dataset.page = id;
  resumeSpread.setAttribute('aria-label', description);
  const pageStatus = $('#resume-page');
  pageStatus.textContent = `${index + 1} / ${resumePages.length}`;
  pageStatus.setAttribute('aria-label', `第 ${index + 1} 页，共 ${resumePages.length} 页`);
  resumePrevious.setAttribute('aria-disabled', String(index === 0));
  resumeNext.setAttribute('aria-disabled', String(index === resumePages.length - 1));
  $('#resume-original').href = `./assets/resume/${file}`;
}
function turnResumePage(direction) {
  const target = resumePage + direction;
  if (resumeTurn || !resumePages[target]) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setResumePage(target);
    return;
  }
  resumeBook.classList.add('is-turning');
  const poses = [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }];
  resumeTurn = resumeLeaf.animate(direction > 0 ? poses : poses.reverse(), {
    duration: 780,
    easing: 'cubic-bezier(.45, .08, .24, 1)',
    fill: 'both',
  });
  resumeTurn.onfinish = () => setResumePage(target);
}
function showToast(text) { const toast = $('#toast'); toast.textContent = text; toast.hidden = false; clearTimeout(showToast.timer); showToast.timer = setTimeout(() => { toast.hidden = true; }, 2300); }
const toggleLamp = () => scene.setLamp(lampButton.getAttribute('aria-pressed') !== 'true');
try {
  scene = createPortfolioScene({ canvas: $('#scene-canvas'), stage, resumeButton, onInteraction: (type, payload) => {
    if (type === 'state') setSceneData(payload);
    if (type === 'project') showProject(payload);
    if (type === 'memory-edit') openMemory(payload);
    if (type === 'memory-focus') {
      focusedPhoto = payload?.index ?? null;
      photoFocus.hidden = focusedPhoto === null;
      if (payload) {
        photoFocusIndex.textContent = `${String(focusedPhoto + 1).padStart(2, '0')} / 16`;
        photoFocusEdit.disabled = !payload.ready;
      }
      hint.textContent = sceneHint(lastState);
    }
    if (type === 'award') openAward(payload);
    if (type === 'lamp') toggleLamp();
    if (type === 'lamp-state') {
      lampButton.setAttribute('aria-pressed', String(payload));
      lampIcon.textContent = payload ? '☼' : '○';
      lampLabel.textContent = payload ? '灯光开启' : '灯光关闭';
    }
    if (type === 'skill') $('#skill-status').textContent = `已查看：${SKILLS[payload].name}`;
    if (type === 'hover' && payload?.startsWith('memory:')) {
      hint.textContent = payload === 'memory:' + focusedPhoto && !photoFocusEdit.disabled ? focusedPhotoHint : '点击相片查看近景';
    }
    else if (type === 'hover' && payload) {
      if (payload.startsWith('door:')) hint.textContent = `点击进入${roomNames[payload.slice(5)]}`;
      else if (payload.startsWith('project:')) {
        const project = PROJECTS.find(item => item.id === payload.slice(8));
        hint.textContent = `点击翻看${project?.name || '项目'}`;
      } else if (payload.startsWith('award:')) hint.textContent = '点击查看奖项资料';
      else if (payload.startsWith('skill:')) hint.textContent = '点击气球查看技能名称';
      else if (payload === 'start') hint.textContent = '点击电脑开启旅程';
      else if (payload === 'avatar') hint.textContent = '点击继续探索走廊';
      else hint.textContent = sceneHint(lastState);
    }
    else if (type === 'hover') hint.textContent = sceneHint(lastState);
    if (type === 'error') { $('#scene-error').textContent = payload; $('#scene-error').hidden = false; }
  } });
} catch (error) { const detail = error instanceof Error ? error.message : String(error); $('#scene-error').textContent = `三维场景初始化失败：${detail}。请使用支持 WebGL 2 的新版浏览器，并检查显卡驱动。`; $('#scene-error').hidden = false; sceneStart.disabled = true; console.error('Portfolio scene initialization failed:', error); }
if (scene) {
  if (location.hash === otherWorksReturnHash) {
    let savedView;
    try {
      savedView = JSON.parse(sessionStorage.getItem(otherWorksReturnKey));
      sessionStorage.removeItem(otherWorksReturnKey);
    } catch { /* Fall back to the centered studio view when storage is unavailable. */ }
    scene.restoreStudioProject('other', savedView);
    history.replaceState(history.state, '', location.pathname + location.search);
  } else setSceneData(scene.inspect());
}

$('#memory-file').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file?.type.startsWith('image/')) return;
  const id = activePhoto;
  try {
    await patchMemory(id, { photo: file, ...pendingMemoryNote(id) });
    setMemoryFrame(id);
    if (!roomModal.hidden && activePhoto === id) updateMemoryDialog();
  } catch { showToast('照片保存失败，请尝试较小的图片'); }
});
sceneStart.addEventListener('click', () => scene?.start());
sceneExit.addEventListener('click', () => scene?.exit());
sceneRestart.addEventListener('click', () => scene?.reset());
roomShortcuts.querySelectorAll('[data-room]').forEach(button => button.addEventListener('click', () => scene?.enter(button.dataset.room)));
projectClose.addEventListener('click', () => scene?.closeProject());
projectLink.addEventListener('click', event => {
  if (projectDetail.dataset.project !== 'other' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  try {
    sessionStorage.setItem(otherWorksReturnKey, JSON.stringify(scene.captureStudioView()));
  } catch { /* The return link works with the default view even without session storage. */ }
});
$('#room-close').addEventListener('click', () => hideModal(roomModal));
$('#award-close').addEventListener('click', () => hideModal(awardModal));
resumeButton.addEventListener('click', () => showModal(resumeModal, () => setResumePage(0), $('#resume-close')));
$('#resume-close').addEventListener('click', () => hideModal(resumeModal));
resumePrevious.addEventListener('click', () => turnResumePage(-1));
resumeNext.addEventListener('click', () => turnResumePage(1));
resumeModal.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  turnResumePage(event.key === 'ArrowRight' ? 1 : -1);
});
resumeBook.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch' || !event.isPrimary) return;
  resumeSwipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
  resumeBook.setPointerCapture(event.pointerId);
});
resumeBook.addEventListener('pointerup', event => {
  if (resumeSwipe?.id !== event.pointerId) return;
  const dx = event.clientX - resumeSwipe.x;
  const dy = event.clientY - resumeSwipe.y;
  resumeSwipe = null;
  if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.4) turnResumePage(dx < 0 ? 1 : -1);
});
resumeBook.addEventListener('lostpointercapture', () => { resumeSwipe = null; });
lampButton.addEventListener('click', toggleLamp);
$('#wind-button').addEventListener('click', () => { scene.wind(); showToast('微风吹过，相框轻轻摆动'); }); $('#upload-photos').addEventListener('click', () => openMemory(0));
$('#life-focus-prev').addEventListener('click', () => scene.stepMemory(-1));
$('#life-focus-next').addEventListener('click', () => scene.stepMemory(1));
photoFocusEdit.addEventListener('click', () => {
  if (focusedPhoto !== null) openMemory(focusedPhoto);
});
$('#life-focus-back').addEventListener('click', () => scene.restoreMemoryView());
$('#about-awards').addEventListener('click', () => { scene.journey.targetRoomProgress = .36; }); $('#about-skills').addEventListener('click', () => { scene.journey.targetRoomProgress = .7; });
for (const modal of modals) modal.addEventListener('click', e => { if (e.target === modal) hideModal(modal); });
document.addEventListener('keydown', event => {
  if (!scene) return;
  const modal = modals.find(item => !item.hidden);
  if (modal) {
    if (event.key === 'Escape') {
      event.preventDefault();
      hideModal(modal);
    }
    if (event.key === 'Tab') {
      const items = [...modal.querySelectorAll('button:not(:disabled),a[href],textarea,[tabindex="0"]')].filter(el => !el.hidden);
      const first = items[0], last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    return;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    if (scene.restoreMemoryView() || scene.closeProject()) return;
    if (lastState?.inRoom) scene.exit();
    else scene.lookReset();
    return;
  }
  const studioArrow = event.target.closest('#studio-project-links') && ['ArrowLeft', 'ArrowRight'].includes(event.key);
  if (!studioArrow && event.target.closest('input, textarea, select, button, a')) return;
  if (event.key === 'Enter' && lastState?.phase === 'bedroom') scene.start();
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    scene.turn(event.key === 'ArrowLeft' ? -1 : 1);
  }
  if (['ArrowUp', 'ArrowDown', 'w', 's', 'W', 'S'].includes(event.key)) {
    event.preventDefault();
    scene.journey.scroll(['ArrowUp', 'w', 'W'].includes(event.key) ? 120 : -120);
  }
});
window.addEventListener('beforeunload', () => { clearTimeout(memorySaveTimer); closeModals(); revokePhotoUrl(); scene?.dispose(); }, { once: true });
