import gsap from '../../vendor/gsap-core.js';
import { chapters, dynamicPosters, pageOrder, wideSpreads } from './book-content.js';

const get = id => document.getElementById(id);
const asset = (name, extension = 'webp') => `./media/${name}.${extension}`;
const stage = document.querySelector('.book-stage');
const coverView = get('cover-view');
const bookView = get('book-view');
const openButton = get('open-book');
const spread = get('spread');
const home = get('home-tab');
const previous = get('previous-page');
const next = get('next-page');
const works = get('works-tab');
const internship = get('internship-tab');
const dialog = get('poster-dialog');
const player = get('poster-player');
const narrow = matchMedia('(max-width: 720px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let current;
let transition;
let queuedPage;
let swipe;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function picture(name, alt, className) {
  const img = element('img', className);
  img.alt = alt;
  img.src = asset(name);
  img.decoding = 'async';
  img.loading = 'lazy';
  img.draggable = false;
  return img;
}

function link(id, className, text) {
  const anchor = element('a', className, text);
  anchor.href = `#${id}`;
  return anchor;
}

const tabs = chapters.map(chapter => {
  const tab = link(chapter.id, 'chapter-tab', chapter.title);
  tab.style.setProperty('--tab-color', chapter.color);
  get('chapter-tabs').append(tab);
  return tab;
});

function paper(title, className, ...items) {
  const page = element('section', `paper ${className}`);
  page.dataset.scroll = '';
  page.tabIndex = 0;
  page.setAttribute('aria-label', title);
  const heading = element('h2', 'paper-title', title);
  heading.tabIndex = -1;
  page.append(heading, ...items);
  return page;
}

function renderContents(grid) {
  const intro = element('section', 'intro-paper');
  intro.setAttribute('aria-label', '作品集介绍');
  const greeting = picture('introduction', '你好！这本笔记收录了我在纸面、屏幕和镜头前做过的尝试，以及游戏 UI 设计实习的经历。', 'introduction');
  greeting.loading = 'eager';
  const search = element('input', 'work-search');
  search.type = 'search';
  search.placeholder = '搜索作品……';
  search.setAttribute('aria-label', '搜索作品');
  const internshipLink = link('internship', 'internship-link', '查看实习详情 💖');
  intro.append(greeting, search, internshipLink);
  const cards = chapters.map(chapter => {
    const card = link(chapter.id, 'directory-card');
    card.append(picture(chapter.card, chapter.title));
    return card;
  });
  const empty = element('p', 'empty-search', '没有找到符合条件的作品。');
  empty.hidden = true;
  empty.setAttribute('role', 'status');
  const directory = paper('目录', 'directory-paper', ...cards, empty);
  search.addEventListener('input', () => {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    cards.forEach((card, i) => {
      const chapter = chapters[i];
      card.hidden = !words.every(word => `${chapter.title} ${chapter.keywords}`.toLowerCase().includes(word));
    });
    empty.hidden = cards.some(card => !card.hidden);
    directory.scrollTop = 0;
  });
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter') cards.find(card => !card.hidden)?.focus();
  });
  grid.append(intro, directory);
}

function openPoster(poster) {
  get('poster-title').textContent = `《${poster.title}》`;
  player.src = asset(poster.video, 'mp4');
  player.muted = false;
  dialog.showModal();
  syncPreviews();
  player.play().catch(() => {});
}

function posterCard(poster) {
  const card = element('figure', 'dynamic-card');
  const img = picture(poster.image, `《${poster.title}》动态海报及作品说明`);
  const button = element('button', 'poster-preview');
  button.type = 'button';
  button.setAttribute('aria-label', `打开《${poster.title}》${poster.hasAudio ? '并播放原声' : ''}`);
  button.title = poster.hasAudio ? '打开播放原声' : '打开动态海报';
  const names = ['left', 'top', 'width', 'height'];
  poster.frame.forEach((value, i) => { button.style[names[i]] = `${value}%`; });
  const video = element('video', 'preview-video');
  video.dataset.src = asset(poster.video, 'mp4');
  video.preload = 'none';
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute('aria-hidden', 'true');
  video.addEventListener('playing', () => { video.dataset.ready = ''; }, { once: true });
  button.append(video, element('span', 'preview-play', '▶'));
  button.addEventListener('click', () => openPoster(poster));
  card.append(img, button);
  return card;
}

function galleryCard(card, gallery, title, imageHeight) {
  const figure = element('figure', 'gallery-card');
  const frame = element('div', 'gallery-frame');
  const viewport = element('div', 'gallery-viewport');
  viewport.tabIndex = 0;
  viewport.dataset.scroll = '';
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', `${title}，向下滚动查看更多图片`);
  viewport.title = '向下滚动查看更多图片';
  const screenshots = picture(gallery, `${title}的全部界面截图`);
  screenshots.width = 1350;
  screenshots.height = imageHeight;
  viewport.append(screenshots);

  const rail = element('div', 'gallery-rail');
  const thumb = element('div', 'gallery-thumb');
  rail.setAttribute('aria-hidden', 'true');
  rail.append(thumb);
  frame.append(viewport, rail);
  figure.append(picture(card, `${title}及作品说明`), frame);

  let grabOffset = 0;
  const scrollToPointer = event => {
    const bounds = rail.getBoundingClientRect();
    const travel = bounds.height - thumb.getBoundingClientRect().height;
    if (travel <= 0) return;
    viewport.scrollTop = (event.clientY - bounds.top - grabOffset) / travel *
      (viewport.scrollHeight - viewport.clientHeight);
  };
  viewport.addEventListener('scroll', () => updateGallery(frame), { passive: true });
  rail.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const bounds = thumb.getBoundingClientRect();
    grabOffset = event.target === thumb ? event.clientY - bounds.top : bounds.height / 2;
    rail.setPointerCapture(event.pointerId);
    scrollToPointer(event);
    event.preventDefault();
  });
  rail.addEventListener('pointermove', event => {
    if (rail.hasPointerCapture(event.pointerId)) scrollToPointer(event);
  });
  return figure;
}

function updateGallery(frame) {
  const viewport = frame.firstElementChild;
  const thumb = frame.lastElementChild.firstElementChild;
  const { scrollHeight, clientHeight, scrollTop } = viewport;
  if (!scrollHeight) return;
  thumb.style.height = `${100 * clientHeight / scrollHeight}%`;
  thumb.style.top = `${100 * scrollTop / scrollHeight}%`;
}

const galleryObserver = new ResizeObserver(entries => {
  for (const { target } of entries) updateGallery(target.closest('.gallery-frame'));
});

function renderChapter(id) {
  const grid = element('div', 'page-grid');
  switch (id) {
    case 'contents':
      renderContents(grid);
      break;
    case 'posters':
      grid.append(
        paper('静态海报', 'poster-paper',
          picture('03-1', '《傩面之下》傩文化海报设计'),
          picture('03-2', '《共生之链》静态海报与设计说明')),
        paper('动态海报', 'poster-paper', ...dynamicPosters.map(posterCard)),
      );
      break;
    case 'icons':
      grid.append(
        paper('中国茶文化与四季系列图标设计', 'icon-paper',
          picture('04-1', '中国茶文化与四季 · 设计说明、色彩搭配与图标展示'),
          picture('04-2', '中国茶文化与四季 · 产品延展')),
        paper('传统制茶工艺步骤图标设计', 'icon-paper',
          picture('04-3', '传统制茶工艺步骤 · 设计说明、色彩搭配与图标展示'),
          picture('04-4', '传统制茶工艺步骤 · 产品延展')),
      );
      break;
    case 'visual-planning':
    case 'book-design': {
      const { title, boards } = wideSpreads[id];
      const rows = boards.map(([name, alt]) => {
        const row = element('div', 'wide-row');
        row.append(picture(name, alt));
        return row;
      });
      grid.append(paper(title, 'wide-paper', ...rows));
      break;
    }
    case 'film':
    case 'handmade':
      grid.append(
        paper('影视翻拍', 'showcase-paper', picture('07-1', '《神秘事物探索部》与《天才枪手》翻拍剧照')),
        paper('手工制作', 'showcase-paper', picture('07-2', '《影灯承韵：非遗灯艺创新设计》作品照片')),
      );
      break;
    case 'internship':
      grid.append(
        paper('实习经历', 'internship-intro-paper', picture('internship-intro', '2026 年 6 月至 8 月，成都光子狐科技有限公司游戏 UI 实习。负责《梦幻魔法屋》活动公告板和弹窗设计，并在 Unity 内搭建和还原《罗曼假日》界面。')),
        paper('Task', 'task-paper',
          galleryCard('08-1', 'magic-gallery', '《梦幻魔法屋》活动公告板与弹窗设计', 2107),
          picture('08-2', '《梦幻魔法屋》Task icon 设计及项目说明'),
          galleryCard('08-3', 'roman-gallery', '《罗曼假日》游戏 UI 搭建与还原', 1795)),
      );
      break;
  }
  return grid;
}

const visiblePreviews = new Set();
const previewObserver = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) visiblePreviews.add(target);
    else visiblePreviews.delete(target);
    updatePreview(target);
  }
}, { threshold: .15 });

function updatePreview(video) {
  if (!video.isConnected || !visiblePreviews.has(video) || dialog.open || reducedMotion.matches || document.hidden) {
    video.pause();
    return;
  }
  if (!video.hasAttribute('src')) video.src = video.dataset.src;
  video.play().catch(() => {});
}

function syncPreviews() {
  for (const video of visiblePreviews) updatePreview(video);
}

function stopPreviews() {
  previewObserver.disconnect();
  for (const video of spread.querySelectorAll('.preview-video')) video.pause();
  visiblePreviews.clear();
}

get('close-poster').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => {
  player.pause();
  player.removeAttribute('src');
  player.load();
  syncPreviews();
});
reducedMotion.addEventListener('change', syncPreviews);
document.addEventListener('visibilitychange', syncPreviews);

function pageIndex(id) {
  return pageOrder.indexOf(id === 'handmade' ? 'film' : id);
}

function playTransition(timeline, cleanup) {
  const finish = (animateNext = true) => {
    timeline.kill();
    transition = null;
    cleanup();
    const nextPage = queuedPage;
    queuedPage = undefined;
    if (nextPage !== undefined) show(nextPage, animateNext);
  };
  transition = () => finish(false);
  timeline.eventCallback('onComplete', finish);
  timeline.play();
}

function pageFace(grid, side, offsets = new Map()) {
  const face = element('div', 'page-face face-' + side);
  const copy = grid.cloneNode(false);
  const restoreScroll = [];
  for (const [index, source] of Array.from(grid.children).entries()) {
    if (grid.children.length === 2 && (index === 0) !== (side === 'left')) {
      copy.append(element('div'));
      continue;
    }
    const page = source.cloneNode(true);
    const scrollAreas = page.querySelectorAll('[data-scroll]');
    const originals = source.querySelectorAll('[data-scroll]');
    restoreScroll.push(() => {
      page.scrollTop = offsets.get(source) || 0;
      scrollAreas.forEach((area, i) => { area.scrollTop = offsets.get(originals[i]) || 0; });
    });
    const videos = source.querySelectorAll('video');
    page.querySelectorAll('video').forEach((video, i) => {
      const original = videos[i];
      if (original.readyState < 2) { video.remove(); return; }
      const frame = element('canvas', 'preview-video');
      frame.width = Math.min(480, original.videoWidth);
      frame.height = Math.round(frame.width * original.videoHeight / original.videoWidth);
      frame.dataset.ready = '';
      frame.getContext('2d').drawImage(original, 0, 0, frame.width, frame.height);
      video.replaceWith(frame);
    });
    copy.append(page);
  }
  face.append(copy);
  return [face, () => restoreScroll.forEach(restore => restore())];
}

function turnLayer() {
  const layer = element('div', 'turn-layer');
  layer.inert = true;
  layer.setAttribute('aria-hidden', 'true');
  return layer;
}

function hinge(side, front, back) {
  const leaf = element('div', 'turn-leaf turn-' + side);
  front.append(element('div', 'leaf-shade'));
  back.append(element('div', 'leaf-shade'));
  back.classList.add('leaf-back');
  leaf.append(front, back);
  return leaf;
}

function turnLeaf(timeline, leaf, direction, duration, at = 0) {
  const pose = { rotation: 0 };
  const shades = leaf.querySelectorAll('.leaf-shade');
  timeline.to(pose, {
    rotation: direction * 180,
    duration,
    ease: 'sine.inOut',
    onUpdate() {
      const bend = Math.sin(Math.abs(pose.rotation) * Math.PI / 180);
      leaf.style.transform = 'rotateY(' + pose.rotation + 'deg)';
      for (const shade of shades) shade.style.opacity = bend * .75;
    },
  }, at);
}

function turnPage(oldGrid, newGrid, offsets, forward) {
  const side = forward ? 'right' : 'left';
  const opposite = forward ? 'left' : 'right';
  const layer = turnLayer();
  const [front, scrollFront] = pageFace(oldGrid, side, offsets);
  const [back] = pageFace(newGrid, opposite);
  const [underlay, scrollUnderlay] = pageFace(oldGrid, opposite, offsets);
  const leaf = hinge(side, front, back);
  layer.append(underlay, leaf);
  spread.append(layer);
  scrollFront();
  scrollUnderlay();
  const timeline = gsap.timeline({ paused: true });
  turnLeaf(timeline, leaf, forward ? -1 : 1, .68);
  playTransition(timeline, () => layer.remove());
}

function animateTabs(timeline, group, axis, direction, at, stagger) {
  for (const [index, tab] of group.entries()) {
    const start = direction * 1.04 * (axis === 'x' ? tab.offsetWidth : tab.offsetHeight);
    const position = { value: start };
    tab.style.visibility = 'hidden';
    timeline.to(position, {
      value: 0,
      duration: .29,
      ease: 'back.out(1.55)',
      onStart() { tab.style.visibility = 'visible'; },
      onUpdate() {
        const distance = position.value.toFixed(2) + 'px';
        tab.style.translate = axis === 'x' ? distance + ' 0' : '0 ' + distance;
      },
    }, at + index * stagger);
  }
}

function clearTabMotion() {
  for (const tab of [home, previous, works, internship, next, ...tabs]) {
    tab.style.removeProperty('visibility');
    tab.style.removeProperty('translate');
  }
}

function unfold(grid, coverBounds, focusTarget) {
  const timeline = gsap.timeline({ paused: true });
  const top = [home, previous, works, internship, next];
  if (narrow.matches) {
    focusTarget?.focus({ preventScroll: true });
    const reveal = { strength: .1 };
    spread.style.opacity = reveal.strength;
    timeline.to(reveal, {
      strength: 1, duration: .35, ease: 'power2.out',
      onUpdate() { spread.style.opacity = reveal.strength; },
    });
    animateTabs(timeline, top, 'y', 1, .21, .042);
    animateTabs(timeline, tabs, 'y', -1, .34, .055);
    playTransition(timeline, () => {
      spread.style.removeProperty('opacity');
      clearTabMotion();
    });
    return;
  }

  const bounds = spread.getBoundingClientRect();
  const size = bounds.width / 2;
  const layer = turnLayer();
  layer.classList.add('opening-layer');
  const [stack] = pageFace(grid, 'right');
  stack.classList.add('opening-stack');
  const front = element('div', 'page-face cover-face');
  front.append(openButton.firstElementChild.cloneNode());
  const [back] = pageFace(grid, 'left');
  const leaf = hinge('right', front, back);
  layer.append(stack, leaf);
  const pose = {
    x: coverBounds.left - bounds.left - size,
    y: coverBounds.top - bounds.top,
    scaleX: coverBounds.width / size,
    scaleY: coverBounds.height / bounds.height,
  };
  const positionBook = () => {
    layer.style.transform = 'translate3d(' + pose.x + 'px,' + pose.y + 'px,0) scale(' + pose.scaleX + ',' + pose.scaleY + ')';
  };
  positionBook();
  spread.append(layer);
  bookView.classList.add('is-opening');
  timeline.to(pose, {
    x: 0, y: 0, scaleX: 1, scaleY: 1, duration: .74, ease: 'power2.inOut',
    onUpdate: positionBook,
  });
  turnLeaf(timeline, leaf, -1, .72, .07);
  const finishUnfold = () => {
    if (!layer.isConnected) return;
    layer.remove();
    bookView.classList.remove('is-opening');
    if (!bookView.contains(document.activeElement)) focusTarget?.focus({ preventScroll: true });
  };
  timeline.call(finishUnfold, [], .79);
  animateTabs(timeline, top, 'y', 1, .72, .045);
  animateTabs(timeline, tabs, 'x', -1, .85, .06);
  playTransition(timeline, () => {
    finishUnfold();
    clearTabMotion();
  });
}

function turnSinglePage(forward) {
  const page = spread.firstElementChild;
  const pose = { distance: forward ? 22 : -22, opacity: .64 };
  const update = () => {
    page.style.translate = pose.distance + 'px 0';
    page.style.opacity = pose.opacity;
  };
  update();
  const timeline = gsap.timeline({ paused: true }).to(pose, {
    distance: 0, opacity: 1, duration: .28, ease: 'power2.out', onUpdate: update,
  });
  playTransition(timeline, () => {
    page.style.removeProperty('translate');
    page.style.removeProperty('opacity');
  });
}

function setArrow(anchor, id) {
  if (id) anchor.href = `#${id}`;
  else anchor.removeAttribute('href');
  anchor.setAttribute('aria-disabled', String(!id));
}

function updateNavigation(index) {
  home.href = current === 'contents' ? '#' : '#contents';
  home.setAttribute('aria-label', current === 'contents' ? '合上作品集' : '返回目录');
  works.href = `#${index > 0 && current !== 'internship' ? current : 'posters'}`;
  works.toggleAttribute('data-active', index > 0 && current !== 'internship');
  if (current === 'internship') internship.setAttribute('aria-current', 'page');
  else internship.removeAttribute('aria-current');
  setArrow(previous, pageOrder[index - 1]);
  setArrow(next, pageOrder[index + 1]);
  tabs.forEach((tab, i) => {
    if (chapters[i].id === current) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
}

function show(id, withMotion = true) {
  if (transition) {
    queuedPage = id === current ? undefined : id;
    return;
  }
  if (current === id) return;
  if (dialog.open) dialog.close();
  const old = current;
  const oldGrid = spread.firstElementChild;
  const oldIndex = pageIndex(old);
  const index = pageIndex(id);
  const moveFocus = !old || spread.contains(document.activeElement);
  const motion = withMotion && !reducedMotion.matches;
  const turn = motion && id && !narrow.matches && oldGrid && oldIndex !== index;
  const offsets = turn && new Map(Array.from(oldGrid.querySelectorAll('[data-scroll]'), area => [area, area.scrollTop]));
  const coverBounds = motion && !old && id ? openButton.getBoundingClientRect() : null;
  stopPreviews();
  galleryObserver.disconnect();
  current = id;
  coverView.hidden = Boolean(id);
  bookView.hidden = !id;

  if (!id) {
    spread.replaceChildren();
    get('book-status').textContent = '作品集已合上';
    if (withMotion) openButton.focus({ preventScroll: true });
    return;
  }

  const sameSpread = oldIndex === index;
  const grid = sameSpread ? oldGrid : renderChapter(id);
  if (!sameSpread) spread.replaceChildren(grid);
  updateNavigation(index);
  get('book-status').textContent = chapters.find(chapter => chapter.id === id)?.title ||
    (id === 'internship' ? '实习' : '目录');

  const heading = (id === 'handmade' || id === 'contents')
    ? grid.querySelector('.paper:last-child h2') : grid.querySelector('h2');
  if (narrow.matches) spread.scrollTop = id === 'handmade' ? heading.parentElement.offsetTop : 0;
  if (moveFocus && withMotion && !coverBounds) heading.focus({ preventScroll: true });

  if (turn) turnPage(oldGrid, grid, offsets, index > oldIndex);
  else if (coverBounds) unfold(grid, coverBounds, moveFocus ? heading : null);
  else if (motion && !sameSpread) turnSinglePage(index > oldIndex);

  for (const video of grid.querySelectorAll('.preview-video')) previewObserver.observe(video);
  for (const target of grid.querySelectorAll('.gallery-viewport, .gallery-viewport img')) galleryObserver.observe(target);
}

function idFromHash(hash) {
  const id = hash.slice(1);
  return pageIndex(id) >= 0 ? id : '';
}

function navigate(id) {
  if (id === idFromHash(location.hash)) return;
  history.pushState(null, '', id ? `#${id}` : location.pathname + location.search);
  show(id);
}

function pageBy(delta) {
  const target = pageOrder[pageIndex(idFromHash(location.hash)) + delta];
  if (target) navigate(target);
}

openButton.addEventListener('click', () => navigate('contents'));
bookView.addEventListener('click', event => {
  const anchor = event.target.closest('a[href^="#"]');
  if (!anchor || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate(idFromHash(anchor.hash));
});
window.addEventListener('hashchange', () => show(idFromHash(location.hash)));
window.addEventListener('popstate', () => show(idFromHash(location.hash)));
narrow.addEventListener('change', () => transition?.());
reducedMotion.addEventListener('change', () => transition?.());
document.addEventListener('keydown', event => {
  if (!current || dialog.open || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
      event.target.closest('input, textarea, select, video, .gallery-viewport')) return;
  if (event.key === 'Escape') navigate('');
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    pageBy(event.key === 'ArrowRight' ? 1 : -1);
  }
});

spread.addEventListener('touchstart', event => {
  swipe = event.touches.length === 1 && !event.target.closest('a, button, video, .gallery-viewport, .wide-row')
    ? event.touches[0] : null;
}, { passive: true });
spread.addEventListener('touchend', event => {
  const end = Array.from(event.changedTouches).find(touch => touch.identifier === swipe?.identifier);
  if (!end) return;
  const dx = end.clientX - swipe.clientX;
  const dy = end.clientY - swipe.clientY;
  swipe = null;
  if (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(dy) * 1.5) pageBy(dx < 0 ? 1 : -1);
}, { passive: true });
spread.addEventListener('touchcancel', () => { swipe = null; }, { passive: true });

show(idFromHash(location.hash), false);
