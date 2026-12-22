/**
 * Tortie Desktop Pet — 60 Hz animation loop, state machine, hover/petting,
 * drag-and-drop, cursor chase, floating particles, and click-through toggling.
 * Mirrors the behavior of petdesktop (April.app) adapted for Windows Taskbar.
 */

const FRAME_NAMES = [
  'idle', 'blink', 'happy', 'blep', 'sit', 'wave',
  'walk_1', 'walk_2', 'walk_3', 'run_1', 'run_2',
  'groom', 'stretch', 'liedown', 'sleep', 'sleep_inhale',
];

// Exact opaque hitboxes (0..1 of 258x150 canvas) computed from assets/frames/*.png
const HITBOXES = {
  idle:         { x1: 0.306, y1: 0.100, x2: 0.674, y2: 0.947 },
  blink:        { x1: 0.306, y1: 0.100, x2: 0.674, y2: 0.947 },
  happy:        { x1: 0.306, y1: 0.100, x2: 0.674, y2: 0.947 },
  blep:         { x1: 0.306, y1: 0.100, x2: 0.674, y2: 0.947 },
  sit:          { x1: 0.298, y1: 0.100, x2: 0.682, y2: 0.947 },
  wave:         { x1: 0.322, y1: 0.093, x2: 0.663, y2: 0.947 },
  groom:        { x1: 0.275, y1: 0.140, x2: 0.709, y2: 0.947 },
  liedown:      { x1: 0.244, y1: 0.453, x2: 0.740, y2: 0.947 },
  walk_1:       { x1: 0.225, y1: 0.180, x2: 0.771, y2: 0.947 },
  walk_2:       { x1: 0.229, y1: 0.180, x2: 0.764, y2: 0.947 },
  walk_3:       { x1: 0.225, y1: 0.180, x2: 0.775, y2: 0.947 },
  run_1:        { x1: 0.171, y1: 0.347, x2: 0.826, y2: 0.920 },
  run_2:        { x1: 0.194, y1: 0.307, x2: 0.810, y2: 0.933 },
  stretch:      { x1: 0.225, y1: 0.193, x2: 0.775, y2: 0.947 },
  sleep:        { x1: 0.256, y1: 0.500, x2: 0.748, y2: 0.947 },
  sleep_inhale: { x1: 0.240, y1: 0.473, x2: 0.760, y2: 0.947 },
};

// Frame sequences modeled on petdesktop's Clips enum
const CLIPS = {
  sitIdle: {
    frames: [
      ...Array(22).fill('idle'), 'blink', 'blink',
      ...Array(16).fill('idle'), 'sit', 'sit', 'sit', 'sit', 'sit',
      ...Array(14).fill('idle'), 'blink', 'blink',
      ...Array(12).fill('idle'), 'blep', 'blep', 'blep', 'blep',
    ],
    fps: 6,
    loop: true,
  },
  content: {
    frames: ['happy', 'happy', 'happy', 'blink', 'happy', 'happy'],
    fps: 2.5,
    loop: true,
  },
  lookAtYou: { frames: ['idle', 'idle', 'blink', 'idle'], fps: 2.2, loop: true },
  walk: { frames: ['walk_1', 'walk_2', 'walk_3', 'walk_2'], fps: 7.5, loop: true },
  run: { frames: ['run_1', 'run_2'], fps: 10, loop: true },
  groom: { frames: ['groom', 'groom', 'blink', 'groom', 'groom', 'idle'], fps: 2.6, loop: false },
  loaf: { frames: ['liedown', 'liedown', 'liedown', 'liedown', 'sleep', 'liedown'], fps: 1.8, loop: true },
  sleep: { frames: ['sleep', 'sleep_inhale'], fps: 0.75, loop: true },
  wakeUp: { frames: ['liedown', 'liedown'], fps: 2.4, loop: false },
  wave: { frames: ['idle', 'wave', 'wave', 'wave', 'happy', 'wave', 'wave', 'idle'], fps: 4.5, loop: false },
  stretch: { frames: ['stretch', 'stretch', 'stretch', 'stretch', 'idle'], fps: 2.4, loop: false },
  sitDown: { frames: ['sit', 'idle'], fps: 4, loop: false },
  standUp: { frames: ['idle', 'sit'], fps: 5, loop: false },
};

const clipLength = (clip) => clip.frames.length / clip.fps;

// DOM refs
const catWrap = document.getElementById('cat-wrap');
const catImg = document.getElementById('cat-img');
const particlesEl = document.getElementById('particles');

// Preload all RGBA PNG frames cleanly
const frameSrc = {};
for (const name of FRAME_NAMES) {
  const url = `../assets/frames/${name}.png`;
  frameSrc[name] = url;
  const img = new Image();
  img.src = url;
}

// Config & state
let canvasW = 258;
let canvasH = 150;
let winW = window.innerWidth;
let scale = 0.56;
let dpr = window.devicePixelRatio || 1;
let shelfName = 'Taskbar';

let x = winW * 0.65;
let facingRight = true;
let pose = 'sitting';
let energy = 0.85;
let paused = false;

let queue = [];
let current = null;
let stepStart = 0;
let lastTick = performance.now() / 1000;
let shownFrame = '';
let shownFacing = true;

// Pointer / drag / petting state
let mouseX = -999;
let mouseY = -999;
let lastMouseX = -999;
let lastMouseY = -999;
let mouseTravel = 0;
let insideCat = false;
let ignoringMouse = true;
let hoverSince = null;
let petting = false;
let lastHeart = 0;
let lastZ = 0;
let lastChase = -100;
let lastStatusPush = 0;

// Dragging state
let dragging = false;
let dragStartX = 0;
let dragCatStartX = 0;
let dragMoved = false;
let lastClickTime = 0;

const spriteW = () => canvasW * scale;
const spriteH = () => canvasH * scale;
const minX = () => spriteW() * 0.34;
const maxX = () => Math.max(minX() + 10, winW - spriteW() * 0.34);

function applyLayout() {
  catWrap.style.width = `${Math.round(spriteW())}px`;
  catWrap.style.height = `${Math.round(spriteH())}px`;
  x = Math.min(Math.max(x, minX()), maxX());
}

function isNight() {
  const h = new Date().getHours();
  return h >= 23 || h < 6;
}

function randomRange(lo, hi) {
  return lo + Math.random() * (hi - lo);
}

function randomTarget(minDist = 90) {
  const lo = minX();
  const hi = maxX();
  for (let i = 0; i < 8; i++) {
    const t = randomRange(lo, hi);
    if (Math.abs(t - x) >= Math.min(minDist, (hi - lo) / 3)) return t;
  }
  return x < (lo + hi) / 2 ? hi : lo;
}

const sitStep = (dur) => ({ clip: CLIPS.sitIdle, duration: dur, move: null, pose: 'sitting', status: 'Sitting pretty' });
const walkStep = (tx) => ({ clip: CLIPS.walk, duration: null, move: { type: 'walk', to: tx }, pose: 'standing', status: `Strolling along the ${shelfName}` });
const runStep = (tx, status = 'Zoomies!') => ({ clip: CLIPS.run, duration: null, move: { type: 'run', to: tx }, pose: 'standing', status });

function transition(target) {
  if (pose === target) return [];
  const key = `${pose}->${target}`;
  switch (key) {
    case 'standing->sitting':
      return [{ clip: CLIPS.sitDown, duration: null, move: null, pose: 'sitting', status: 'Sitting down' }];
    case 'standing->lying':
      return [...transition('sitting'), { clip: CLIPS.loaf, duration: 1.5, move: null, pose: 'lying', status: 'Lying down' }];
    case 'sitting->standing':
      return [{ clip: CLIPS.standUp, duration: null, move: null, pose: 'standing', status: 'Getting up' }];
    case 'sitting->lying':
      return [{ clip: CLIPS.loaf, duration: 1.5, move: null, pose: 'lying', status: 'Lying down' }];
    case 'lying->sitting':
      return [{ clip: CLIPS.sitDown, duration: null, move: null, pose: 'sitting', status: 'Sitting up' }];
    case 'lying->standing':
      return [{ clip: CLIPS.stretch, duration: null, move: null, pose: 'standing', status: 'Big stretch' }];
    case 'sleeping->lying':
      return [{ clip: CLIPS.wakeUp, duration: null, move: null, pose: 'lying', status: 'Waking up' }];
    case 'sleeping->sitting':
      return [{ clip: CLIPS.wakeUp, duration: null, move: null, pose: 'lying', status: 'Waking up' }, sitStep(0.6)];
    case 'sleeping->standing':
      return [
        { clip: CLIPS.wakeUp, duration: null, move: null, pose: 'lying', status: 'Waking up' },
        { clip: CLIPS.stretch, duration: null, move: null, pose: 'standing', status: 'Big stretch' },
      ];
    default:
      if (target === 'sleeping') {
        return [
          ...transition('lying'),
          { clip: CLIPS.sleep, duration: randomRange(28, 75), move: null, pose: 'sleeping', status: 'Napping 💤' },
        ];
      }
      return [];
  }
}

function pickWeighted(options) {
  const total = options.reduce((acc, [w]) => acc + w, 0);
  let r = Math.random() * total;
  for (const [w, fn] of options) {
    if (r < w) return fn();
    r -= w;
  }
  return options[0][1]();
}

function decide() {
  const tired = energy < 0.3 || isNight();
  if (pose === 'standing') {
    return pickWeighted([
      [5, () => [walkStep(randomTarget())]],
      [tired ? 0.3 : 1.2 * energy, () => [runStep(randomTarget(200))]],
      [3, () => [...transition('sitting'), sitStep(randomRange(3.5, 8))]],
    ]);
  }
  if (pose === 'sitting') {
    return pickWeighted([
      [3, () => [sitStep(randomRange(4.5, 10))]],
      [2, () => [{ clip: CLIPS.groom, duration: null, move: null, pose: 'sitting', status: 'Grooming her fur' }]],
      [1.1, () => [{ clip: CLIPS.stretch, duration: null, move: null, pose: 'standing', status: 'Big stretch' }]],
      [1.0, () => [{ clip: CLIPS.lookAtYou, duration: randomRange(2, 4), move: null, pose: 'sitting', status: 'Looking at you' }]],
      [tired ? 1 : 4, () => [...transition('standing'), walkStep(randomTarget())]],
      [tired ? 0.2 : 0.8, () => [...transition('standing'), runStep(randomTarget(200))]],
      [tired ? 4 : 0.9, () => [...transition('lying'), { clip: CLIPS.loaf, duration: randomRange(6, 13), move: null, pose: 'lying', status: 'Loafing' }]],
    ]);
  }
  if (pose === 'lying') {
    return pickWeighted([
      [tired ? 6 : 1.5, () => transition('sleeping')],
      [1.5, () => [{ clip: CLIPS.loaf, duration: randomRange(5, 11), move: null, pose: 'lying', status: 'Loafing' }]],
      [1.4, () => [...transition('sitting'), sitStep(randomRange(3, 6))]],
      [tired ? 0.5 : 2, () => [...transition('standing'), walkStep(randomTarget())]],
    ]);
  }
  // sleeping
  if (energy < 0.6 || (isNight() && Math.random() < 0.7)) {
    return [{ clip: CLIPS.sleep, duration: randomRange(25, 55), move: null, pose: 'sleeping', status: 'Napping 💤' }];
  }
  return [...transition('standing'), walkStep(randomTarget())];
}

function startNext(now) {
  if (queue.length === 0) queue = decide();
  if (queue.length === 0) return;
  const step = queue.shift();
  current = step;
  stepStart = now;
  pose = step.pose;
  if (step.move && Math.abs(step.move.to - x) > 1) {
    facingRight = step.move.to > x;
  }
  if (step.onStart) step.onStart();
  pushStatus(now, true);
}

function interrupt(steps) {
  queue = steps;
  current = null;
  startNext(performance.now() / 1000);
}

function pushStatus(now, force = false) {
  if (!force && now - lastStatusPush < 1.5) return;
  lastStatusPush = now;
  window.petAPI.sendStatus({
    status: current ? current.status : 'Sitting pretty',
    energy: Math.round(energy * 100),
    paused,
  });
}

function catRectOnViewport(frameName) {
  const hb = HITBOXES[frameName] || HITBOXES.idle;
  const w = spriteW();
  const h = spriteH();
  const x1 = facingRight ? hb.x1 : 1 - hb.x2;
  const x2 = facingRight ? hb.x2 : 1 - hb.x1;
  const left = x - w / 2 + x1 * w;
  const right = x - w / 2 + x2 * w;
  const top = window.innerHeight - h + hb.y1 * h;
  const bottom = window.innerHeight - h + hb.y2 * h;
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

function emitParticle(text, { size = 14, color = '#ff6b9d', bubble = false } = {}) {
  const r = catRectOnViewport(shownFrame || 'idle');
  const headX = facingRight ? r.right - r.width * 0.28 : r.left + r.width * 0.28;
  const headY = r.top - 4;
  const el = document.createElement('div');
  el.className = bubble ? 'particle bubble' : 'particle';
  el.textContent = text;
  el.style.left = `${headX + randomRange(-8, 8)}px`;
  el.style.top = `${headY}px`;
  el.style.fontSize = `${size}px`;
  if (!bubble) {
    el.style.color = color;
    el.style.setProperty('--dx', `${randomRange(-16, 16).toFixed(1)}px`);
  }
  particlesEl.appendChild(el);
  setTimeout(() => el.remove(), 2000);
}

function greet(text = 'Hi!') {
  if (paused) return;
  petting = false;
  interrupt([
    ...transition('sitting'),
    {
      clip: CLIPS.wave,
      duration: null,
      move: null,
      pose: 'sitting',
      status: 'Waving hello 👋',
      onStart: () => {
        emitParticle(text, { size: 13, bubble: true });
        setTimeout(() => emitParticle('♥', { size: 16, color: '#ff5d8f' }), 900);
      },
    },
    { clip: CLIPS.lookAtYou, duration: 2.2, move: null, pose: 'sitting', status: "Happy you're here" },
  ]);
}

function handleClick(isDouble) {
  if (pose === 'sleeping') {
    emitParticle('!', { size: 22, color: '#ff922b' });
    interrupt([
      ...transition('sitting'),
      { clip: CLIPS.lookAtYou, duration: 2.2, move: null, pose: 'sitting', status: 'Rudely awakened' },
    ]);
    return;
  }
  if (isDouble) {
    emitParticle('Mrrrow!', { size: 13, bubble: true });
    interrupt([
      ...transition('standing'),
      runStep(randomTarget(240)),
      runStep(randomTarget(160)),
    ]);
    return;
  }
  const sounds = ['Meow!', 'Mew!', 'Mrrp?', 'Meow~'];
  emitParticle(sounds[Math.floor(Math.random() * sounds.length)], { size: 13, bubble: true });
  if (current && current.move) {
    interrupt([
      ...transition('sitting'),
      { clip: CLIPS.lookAtYou, duration: 2.4, move: null, pose: 'sitting', status: 'Looking at you' },
    ]);
  }
}

function updateClickThrough() {
  const shouldIgnore = paused ? true : !(insideCat || dragging);
  if (shouldIgnore !== ignoringMouse) {
    ignoringMouse = shouldIgnore;
    window.petAPI.setIgnoreMouse(shouldIgnore);
  }
}

// Mouse listeners (forwarded even while click-through is enabled!)
window.addEventListener('mousemove', (e) => {
  mouseX = e.clientX;
  mouseY = e.clientY;
  if (dragging) {
    const dx = e.clientX - dragStartX;
    if (Math.abs(dx) > 4) dragMoved = true;
    x = Math.min(Math.max(dragCatStartX + dx, minX()), maxX());
    if (Math.abs(dx) > 1) facingRight = dx >= 0;
  }
});

window.addEventListener('mouseleave', () => {
  if (!dragging) {
    mouseX = -999;
    mouseY = -999;
    insideCat = false;
    updateClickThrough();
  }
});

window.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || paused || !insideCat) return;
  dragging = true;
  dragMoved = false;
  dragStartX = e.clientX;
  dragCatStartX = x;
  catWrap.classList.add('dragging');
  updateClickThrough();
});

window.addEventListener('mouseup', () => {
  if (!dragging) return;
  dragging = false;
  catWrap.classList.remove('dragging');
  if (!dragMoved) {
    const now = performance.now();
    const isDouble = now - lastClickTime < 320;
    lastClickTime = isDouble ? 0 : now;
    handleClick(isDouble);
  } else {
    emitParticle('Mrrp!', { size: 12, bubble: true });
  }
  updateClickThrough();
});

function handleMouseBehavior(now) {
  if (lastMouseX > -500) {
    mouseTravel = mouseTravel * 0.9 + Math.hypot(mouseX - lastMouseX, mouseY - lastMouseY);
  }
  lastMouseX = mouseX;
  lastMouseY = mouseY;

  const r = catRectOnViewport(shownFrame || 'idle');
  const pad = 6;
  insideCat =
    mouseX >= r.left - pad &&
    mouseX <= r.right + pad &&
    mouseY >= r.top - pad &&
    mouseY <= r.bottom + pad;

  updateClickThrough();

  if (dragging) return;

  // Petting when hovering over her
  if (insideCat) {
    if (hoverSince === null) hoverSince = now;
    if (now - hoverSince > 0.45) {
      if (!petting) {
        petting = true;
        if (pose !== 'sleeping') {
          interrupt([
            ...transition('sitting'),
            { clip: CLIPS.content, duration: 3600, move: null, pose: 'sitting', status: 'Purring ♥' },
          ]);
        }
      }
      if (now - lastHeart > 0.72) {
        lastHeart = now;
        const isHeart = Math.random() < 0.65;
        emitParticle(isHeart ? '♥' : 'prrr', { size: isHeart ? 16 : 11, color: '#ff5d8f' });
      }
    }
  } else {
    hoverSince = null;
    if (petting) {
      petting = false;
      if (pose !== 'sleeping') {
        interrupt([sitStep(1.6)]);
      }
    }
  }

  // Cursor chase when wiggling near the Taskbar
  const nearBar =
    mouseX > minX() &&
    mouseX < maxX() &&
    mouseY > window.innerHeight - spriteH() * 1.45 &&
    Math.abs(mouseX - x) > 130;

  if (
    nearBar &&
    !insideCat &&
    !petting &&
    pose !== 'sleeping' &&
    mouseTravel > 38 &&
    now - lastChase > 24 &&
    energy > 0.25 &&
    Math.random() < 0.045
  ) {
    lastChase = now;
    emitParticle('!', { size: 20, color: '#ff922b' });
    const tx = Math.min(Math.max(mouseX, minX()), maxX());
    interrupt([
      ...transition('standing'),
      runStep(tx, 'Chasing your cursor!'),
      sitStep(1.0),
      { clip: CLIPS.lookAtYou, duration: 2.2, move: null, pose: 'sitting', status: 'Got it!' },
    ]);
  }
}

// 60 Hz animation loop
function tick(perfNow) {
  const now = perfNow / 1000;
  const dt = Math.min(now - lastTick, 0.1);
  lastTick = now;

  if (!paused) {
    if (!current) startNext(now);
    if (current) {
      let arrived = false;
      if (current.move && !dragging) {
        const speed = (current.move.type === 'run' ? 340 : 122) * scale;
        const d = current.move.to - x;
        const stepLen = speed * dt;
        if (Math.abs(d) <= stepLen) {
          x = current.move.to;
          arrived = true;
        } else {
          x += d > 0 ? stepLen : -stepLen;
          facingRight = d > 0;
        }
      }

      // Energy simulation
      if (current.move?.type === 'run') energy -= 0.02 * dt;
      else if (current.move?.type === 'walk') energy -= 0.006 * dt;
      else if (pose === 'sleeping') energy += 0.015 * dt;
      else if (pose === 'lying') energy += 0.004 * dt;
      else energy -= 0.001 * dt;
      energy = Math.max(0, Math.min(1, energy));

      // Frame selection
      const elapsed = now - stepStart;
      const clip = current.clip;
      const rawIdx = Math.floor(elapsed * clip.fps);
      const frameIdx = clip.loop
        ? rawIdx % clip.frames.length
        : Math.min(rawIdx, clip.frames.length - 1);
      const frameName = clip.frames[frameIdx];

      if (frameName !== shownFrame || facingRight !== shownFacing) {
        shownFrame = frameName;
        shownFacing = facingRight;
        catImg.src = frameSrc[frameName];
      }

      // Snap position to device pixels for crisp HiDPI rendering on Lenovo displays
      const liftY = dragging ? -10 : 0;
      const snappedX = Math.round((x - spriteW() / 2) * dpr) / dpr;
      catWrap.style.transform = `translate3d(${snappedX}px, ${liftY}px, 0) scaleX(${facingRight ? 1 : -1})`;

      // Sleepy Z's
      if (pose === 'sleeping' && !dragging && now - lastZ > 1.7) {
        lastZ = now;
        const z = Math.random() < 0.5 ? 'z' : 'Z';
        emitParticle(z, { size: randomRange(12, 18), color: '#8ab4f8' });
      }

      handleMouseBehavior(now);
      pushStatus(now);

      // Step completion
      let done = false;
      if (!dragging) {
        if (current.move) done = arrived;
        else if (current.duration !== null) done = elapsed >= current.duration;
        else done = !clip.loop && elapsed >= clipLength(clip) + 0.08;
      }
      if (done) {
        current = null;
        startNext(now);
      }
    }
  }

  requestAnimationFrame(tick);
}

// IPC listeners
window.petAPI.onDisplayMetrics((cfg) => {
  winW = cfg.width || window.innerWidth;
  scale = cfg.spriteScale || scale;
  dpr = cfg.scaleFactor || window.devicePixelRatio || 1;
  applyLayout();
});

window.petAPI.onCommand(({ cmd, payload }) => {
  if (cmd === 'set-paused') {
    paused = Boolean(payload);
    catWrap.style.opacity = paused ? '0' : '1';
    particlesEl.style.opacity = paused ? '0' : '1';
    updateClickThrough();
    pushStatus(performance.now() / 1000, true);
    return;
  }
  if (cmd === 'set-scale') {
    scale = Number(payload) || scale;
    applyLayout();
    return;
  }
  paused = false;
  catWrap.style.opacity = '1';
  particlesEl.style.opacity = '1';
  switch (cmd) {
    case 'greet': greet(payload || 'Hi!'); break;
    case 'walk': interrupt([...transition('standing'), walkStep(randomTarget())]); break;
    case 'run': interrupt([...transition('standing'), runStep(randomTarget(240)), runStep(randomTarget(160))]); break;
    case 'sit': interrupt([...transition('sitting'), sitStep(8)]); break;
    case 'groom': interrupt([...transition('sitting'), { clip: CLIPS.groom, duration: null, move: null, pose: 'sitting', status: 'Grooming her fur' }]); break;
    case 'stretch': interrupt([{ clip: CLIPS.stretch, duration: null, move: null, pose: 'standing', status: 'Big stretch' }]); break;
    case 'nap': interrupt(transition('sleeping')); break;
    case 'wake': interrupt([...transition('standing'), walkStep(randomTarget())]); break;
  }
});

// Boot
window.petAPI.getInitialConfig().then((cfg) => {
  canvasW = cfg.canvasW || 258;
  canvasH = cfg.canvasH || 150;
  winW = cfg.width || window.innerWidth;
  scale = cfg.spriteScale || 0.56;
  dpr = cfg.scaleFactor || window.devicePixelRatio || 1;
  shelfName = cfg.platform === 'darwin' ? 'Dock' : 'Taskbar';
  x = winW * 0.68;
  applyLayout();
  queue = [sitStep(3.5)];
  greet('Meow!');
  requestAnimationFrame(tick);
});
