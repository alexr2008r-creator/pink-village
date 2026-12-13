'use strict';

const notes = [
  {
    x: 65, y: 334, title: 'Как всё началось',
    text: 'Я случайно увидел тот пост в инстаграме и оставил комментарий. Тебе понравилось то, что я написал, и мы разговорились. Иногда думаю, как странно всё совпало. Я ведь мог просто пролистать дальше. Как же хорошо, что я тогда написал.',
    clue: 'Иди на север по тропинке. Найди место, где под звёздами можно посмотреть кино вдвоём.',
  },
  {
    x: 75, y: 109, title: 'Кино под звёздами',
    text: 'Помнишь, как мы вместе слушали песни и смотрели фильмы? Мне до сих пор хочется, когда слышу что-то классное, сказать тебе: «На, послушай». И потом узнать, понравилось ли тебе тоже.',
    clue: 'На берегу пруда горит фонарь. Он прямо у начала деревянного моста.',
  },
  {
    x: 103, y: 221, title: 'До самого утра',
    text: 'Помнишь, как мы каждую ночь засыпали на звонке? Говорили друг другу «спокойной ночи», оставались на линии, а утром снова слышали друг друга. Мне так нравилось, что с тобой можно было даже просто молчать и всё равно чувствовать, что ты рядом.',
    clue: 'Перейди пруд по деревянному мосту. Следующая записка ждёт тебя на другом конце.',
  },
  {
    x: 273, y: 221, title: 'По ту сторону моста',
    text: 'Когда ты была далеко, нам было тяжело. Было время, когда мы расстались. Я рад, что мы смогли снова найти друг друга и пройти через это вместе. Что бы ни случилось, я хочу быть рядом с тобой.',
    clue: 'Поверни на юг. В беседке на столе лежит конверт.',
  },
  {
    x: 313, y: 300, title: 'Для тебя',
    text: `я люблю твои губы
я люблю твои глаза
я люблю тебя всю
я люблю тебя всегда

я люблю твое имя, насть
и ничем не описать
твои губы нежнее шелка
твои глаза яснее моря

ты вся как одна чудесна
ты навсегда и навеки прелестна
я думаю о тебе когда нельзя
не покидай мои сны никогда

я безумно тебя жду
я знаю что ты счастье
и похожую на тебя не найду
настя я очень тебя люблю`,
    poem: true,
    clue: 'Дом с тёплым светом в окне. Жду тебя дома.',
  },
];

const canvas = document.querySelector('#world');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const { width, height } = canvas;
const byId = (id) => document.getElementById(id);
const dialog = byId('letter');
const objective = byId('objective');
const action = byId('action');
const journal = byId('journal');
const count = byId('count');
const ambience = byId('ambience');
ambience.volume = 0.22;
const song = byId('song');
const music = byId('music');
const musicToggle = byId('music-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const door = { x: 315, y: 124 };
const partner = { x: 238, y: 219 };
const spawn = { x: 65, y: 367 };
const pugStart = { x: 252, y: 237 };
const pug = { ...pugStart, progress: 0 };
const bridge = { x: 119, y: 207, w: 151, h: 31 };
const lake = [
  { x: 147, y: 124, w: 96, h: 165 },
  { x: 127, y: 145, w: 134, h: 125 },
  { x: 134, y: 137, w: 120, h: 141 },
];
const storageKey = 'pink-village-nastya-v1';
const directions = { down: 0, up: 1, right: 2, left: 3 };
const player = { ...spawn, facing: 'down', step: 0, moving: false };
const keys = new Map();
const pointers = new Map();
const touches = new Map();
const objects = {};
let found = 0;
let room = false;
let enteredAt = 0;
let loaded = false;
let lastTime = 0;
let target = null;
let restoreFocus = null;

function fill(color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function shape(color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

function sprite(name, sx, sy, sw, sh, x, y, w = sw, h = sh) {
  const image = objects[name];
  if (image?.naturalWidth) ctx.drawImage(image, sx, sy, sw, sh, Math.round(x), Math.round(y), w, h);
}

function loadImage(name, file) {
  return new Promise((resolve) => {
    const image = new Image();
    objects[name] = image;
    image.onload = image.onerror = resolve;
    image.src = 'assets/' + file;
  });
}

function inside(x, y, box) {
  return x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;
}

function blocked(x, y) {
  if (room) return !inside(x, y, { x: 53, y: 124, w: 279, h: 227 });
  if (!inside(x, y, { x: 19, y: 30, w: 347, h: 365 })) return true;
  if (inside(x, y, { x: 278, y: 67, w: 74, h: 48 })) return true;
  if (inside(x, y, { x: 39, y: 61, w: 74, h: 34 })) return true;
  return lake.some((box) => inside(x, y, box)) &&
    !inside(x, y, { x: bridge.x, y: bridge.y + 4, w: bridge.w, h: bridge.h - 7 });
}

function save() {
  try { localStorage.setItem(storageKey, String(found)); } catch {}
}

function setCheckpoint() {
  const previous = notes[found - 1];
  Object.assign(player, previous ? { x: previous.x, y: previous.y + 13, facing: 'down' } : spawn);
  if (blocked(player.x, player.y)) Object.assign(player, spawn);
}

try {
  const saved = Number(localStorage.getItem(storageKey));
  if (Number.isInteger(saved) && saved >= 0 && saved <= notes.length) found = saved;
} catch {}
setCheckpoint();

function updateObjective() {
  count.textContent = found + ' / ' + notes.length;
  objective.textContent = room
    ? 'Ты дома. Подойди ко мне или позови Мопсика.'
    : found ? notes[found - 1].clue : 'Загляни в почтовый ящик у тропинки.';
}

function nearby(point, radius = 27) {
  return Math.hypot(player.x - point.x, player.y - point.y) < radius;
}

function updateTarget() {
  const next = notes[found] ?? door;
  if (!loaded) target = null;
  else if (!room) target = nearby(next) ? next : null;
  else if (nearby(pug) && (!nearby(partner, 41) ||
    Math.hypot(player.x - pug.x, player.y - pug.y) < Math.hypot(player.x - partner.x, player.y - partner.y))) {
    target = pug;
  } else target = nearby(partner, 41) ? partner : null;
  const label = room
    ? target === pug ? 'Позвать Мопсика' : 'Поговорить'
    : next === door ? 'Войти' : 'Прочитать';
  if (action.textContent !== label) action.textContent = label;
  if (action.disabled === Boolean(target)) action.disabled = !target;
}

function clearInput() {
  keys.clear();
  pointers.clear();
  touches.clear();
  player.moving = false;
}

function paragraph(text, className) {
  const element = document.createElement('p');
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function openDialog(title, mark, elements, closeLabel) {
  clearInput();
  byId('letter-title').textContent = title;
  byId('letter-mark').textContent = mark;
  byId('letter-content').replaceChildren(...elements);
  byId('letter-close').textContent = closeLabel;
  if (!dialog.open) {
    restoreFocus = document.activeElement;
    dialog.showModal();
  }
  dialog.scrollTop = 0;
  const heading = byId('letter-title');
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

function openNote(note, reread = false) {
  openDialog(note.title, '✉', [
    paragraph(note.text, note.poem ? 'poem' : ''),
    paragraph(note.clue, 'clue'),
  ], reread ? 'Закрыть' : 'Дальше');
}

function sayFinale() {
  openDialog('Настя', '♥', [
    paragraph('Я люблю тебя, несмотря ни на что. И всегда буду рядом с тобой.'),
  ], 'Остаться дома');
}

function enterHome() {
  room = true;
  ambience.pause();
  enteredAt = performance.now();
  Object.assign(player, { x: 193, y: 335, facing: 'up', moving: false });
  Object.assign(pug, pugStart, { progress: 0 });
  clearInput();
  updateObjective();
  updateTarget();
  music.hidden = false;
  startMusic();
}

function startAmbience() {
  if (!room && ambience.paused) ambience.play().catch(() => {});
}

function startMusic() {
  song.play().catch(() => {
    if (room) updateMusic();
  });
}

function updateMusic() {
  const playing = !song.paused && !song.ended;
  musicToggle.textContent = playing ? 'Ⅱ' : '▶';
  musicToggle.setAttribute('aria-label', playing ? 'Поставить на паузу' : 'Включить нашу песню');
}

function interact() {
  if (dialog.open || !target) return;
  if (target === pug) {
    openDialog('Мопсик', '♥', [paragraph('Гав-гав!')], 'Закрыть');
  } else if (room) {
    sayFinale();
  } else if (target === door) {
    enterHome();
  } else {
    const note = target;
    found++;
    save();
    updateObjective();
    updateTarget();
    openNote(note);
  }
}

function openJournal() {
  const entries = notes.slice(0, found).map((note) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'journal-entry';
    button.textContent = note.title;
    button.addEventListener('click', () => openNote(note, true));
    return button;
  });
  if (!entries.length) entries.push(paragraph('Здесь будут собранные записки.'));
  if (found) {
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'reset';
    reset.textContent = 'Пройти заново';
    reset.addEventListener('click', () => openDialog('Начать сначала?', '✉', [
      paragraph('Собранные записки снова будут спрятаны.'),
      Object.assign(document.createElement('button'), { type: 'button', textContent: 'Начать заново', onclick: restart }),
    ], 'Отмена'));
    entries.push(reset);
  }
  openDialog('Записки', '✉', entries, 'Закрыть');
}

function restart() {
  found = 0;
  room = false;
  song.pause();
  song.currentTime = 0;
  music.hidden = true;
  save();
  setCheckpoint();
  updateObjective();
  updateTarget();
  dialog.close();
  startAmbience();
}

const keyDirections = new Map([
  ['ArrowUp', 'up'], ['KeyW', 'up'], ['ArrowDown', 'down'], ['KeyS', 'down'],
  ['ArrowLeft', 'left'], ['KeyA', 'left'], ['ArrowRight', 'right'], ['KeyD', 'right'],
]);

for (const event of ['pointerup', 'keydown', 'click']) {
  document.addEventListener(event, startAmbience);
}

window.addEventListener('keydown', (event) => {
  if (dialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
  const controlDirection = ['Enter', 'Space'].includes(event.code) && event.target instanceof HTMLElement
    ? event.target.closest('.dpad [data-dir]')?.dataset.dir
    : undefined;
  const direction = keyDirections.get(event.code) ?? controlDirection;
  if (direction) {
    event.preventDefault();
    keys.set(event.code, direction);
  } else if (event.code === 'KeyE' || (event.code === 'Space' && !(event.target instanceof HTMLButtonElement))) {
    event.preventDefault();
    if (!event.repeat) interact();
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearInput();
});

const dpad = document.querySelector('.dpad');
dpad.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  clearInput();
});
for (const type of ['selectstart', 'dragstart']) {
  dpad.addEventListener(type, (event) => event.preventDefault());
}

const releasePointer = (event) => pointers.delete(event.pointerId);
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, releasePointer, { capture: true });
}

for (const control of dpad.querySelectorAll('[data-dir]')) {
  control.addEventListener('touchstart', (event) => {
    if (dialog.open) return;
    event.preventDefault();
    for (const touch of event.changedTouches) touches.set(touch.identifier, control.dataset.dir);
  }, { passive: false });

  control.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' || event.button !== 0 || dialog.open) return;
    event.preventDefault();
    control.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, control.dataset.dir);
  });
  control.addEventListener('lostpointercapture', releasePointer);
}

for (const type of ['touchend', 'touchcancel']) {
  window.addEventListener(type, (event) => {
    let released = false;
    for (const touch of event.changedTouches) {
      if (touches.delete(touch.identifier)) released = true;
    }
    if (released && event.type === 'touchend') {
      if (event.cancelable) event.preventDefault();
      startAmbience();
    }
  }, { capture: true, passive: false });
}
action.addEventListener('click', interact);
canvas.addEventListener('click', (event) => {
  if (!target) return;
  const bounds = canvas.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * width / bounds.width;
  const y = (event.clientY - bounds.top) * height / bounds.height;
  if (Math.hypot(x - target.x, y - target.y) < 33) interact();
});
journal.addEventListener('click', openJournal);
dialog.addEventListener('close', () => {
  if (restoreFocus instanceof HTMLElement && !restoreFocus.matches(':disabled')) {
    restoreFocus.focus({ preventScroll: true });
  } else {
    document.activeElement?.blur();
  }
});
musicToggle.addEventListener('click', () => song.paused ? startMusic() : song.pause());
for (const event of ['play', 'pause', 'ended', 'error']) song.addEventListener(event, updateMusic);

function update(delta) {
  if (!loaded || dialog.open) return;
  const held = new Set([...keys.values(), ...pointers.values(), ...touches.values()]);
  const dx = Number(held.has('right')) - Number(held.has('left'));
  const dy = Number(held.has('down')) - Number(held.has('up'));
  const magnitude = Math.hypot(dx, dy);
  player.moving = false;
  if (magnitude) {
    const distance = delta * 99 / magnitude;
    const x = player.x + dx * distance;
    const y = player.y + dy * distance;
    player.facing = dx ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up';
    if (!blocked(x, player.y) && x !== player.x) {
      player.x = x;
      player.moving = true;
    }
    if (!blocked(player.x, y) && y !== player.y) {
      player.y = y;
      player.moving = true;
    }
  }
  player.step = player.moving ? (player.step + delta * 8) % 4 : 0;
  updateTarget();
}

function path(points, size = 14) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.lineWidth = size + 5;
  ctx.strokeStyle = '#b09375';
  ctx.stroke();
  ctx.lineWidth = size;
  ctx.strokeStyle = '#e2bc90';
  ctx.stroke();
}

function shadow(x, y, w = 17) {
  fill('#38313c55', x - w / 2 + 3, y - 2, w - 6, 6);
  fill('#38313c40', x - w / 2, y, w, 2);
}

function envelope(x, y, color = '#ffebd4') {
  fill('#684050', x - 7, y - 6, 14, 10);
  fill(color, x - 6, y - 5, 12, 8);
  shape('#cf8796', [[x - 6, y - 5], [x, y], [x + 6, y - 5], [x + 2, y - 1], [x, y + 1], [x - 2, y - 1]]);
}

function heart(x, y, color = '#f794ad') {
  fill(color, x - 4, y - 3, 3, 3);
  fill(color, x + 1, y - 3, 3, 3);
  fill(color, x - 5, y - 1, 10, 3);
  fill(color, x - 3, y + 2, 6, 2);
  fill(color, x - 1, y + 4, 2, 2);
}

function tree(x, y, kind, scale = 1) {
  const size = Math.round(32 * scale);
  shadow(x, y, size - 4);
  sprite('nature', [0, 49, 25][kind], 0, [18, 30, 21][kind], 32,
    x - size / 2, y - size, size, size);
}

const trees = [
  [24, 53, 0, 1.15], [143, 57, 1, 1.28], [177, 64, 0, 1.13],
  [224, 52, 1, 1.15], [263, 65, 2, 1], [361, 58, 0, 1.12],
  [26, 142, 1, 1.1], [118, 125, 0, .85], [356, 151, 1, 1.15],
  [29, 194, 2, .95], [42, 257, 1, 1.15], [356, 235, 0, 1],
  [23, 315, 0, 1], [117, 317, 2, .94], [160, 323, 1, .95], [242, 324, 2, 1.15],
  [352, 338, 1, 1.13], [22, 400, 1, 1.12], [114, 395, 0, 1.13],
  [179, 408, 1, 1.3], [220, 395, 0, 1.2], [279, 394, 1, 1.18], [369, 400, 0, 1.25],
];

function house() {
  shadow(315, 117, 87);
  fill('#624453', 280, 67, 70, 49);
  fill('#b87f65', 283, 69, 64, 44);
  for (let y = 81; y < 112; y += 6) fill('#9a6359', 283, y, 64, 1);
  shape('#6e4358', [[273, 76], [273, 69], [282, 69], [282, 61], [293, 61], [293, 53],
    [335, 53], [335, 60], [347, 60], [347, 69], [357, 69], [357, 76]]);
  shape('#d1829b', [[276, 70], [284, 70], [284, 64], [296, 64], [296, 56], [332, 56],
    [332, 63], [344, 63], [344, 70], [354, 70], [354, 72], [276, 72]]);
  fill('#a65e7e', 286, 68, 57, 2);
  fill('#f0a3b4', 299, 57, 24, 3);
  fill('#69434b', 309, 88, 13, 26);
  fill('#9c5e65', 311, 90, 9, 23);
  fill('#ffdb97', 317, 101, 2, 2);
  for (const x of [289, 328]) {
    fill('#684854', x, 87, 12, 14);
    fill('#ffdd99', x + 2, 89, 8, 10);
    fill('#c78c66', x + 5, 89, 2, 10);
    fill('#c78c66', x + 2, 93, 8, 2);
  }
}

function cinema() {
  shadow(75, 96, 78);
  fill('#704f55', 40, 62, 70, 32);
  fill('#be8b79', 42, 63, 66, 26);
  fill('#ffe5c7', 45, 65, 60, 21);
  fill('#88728e', 47, 67, 56, 17);
  fill('#b597a9', 47, 75, 56, 9);
  fill('#f9d59b', 88, 69, 5, 5);
  shape('#686683', [[47, 83], [62, 72], [74, 80], [82, 75], [96, 83]]);
  fill('#77515c', 46, 87, 3, 12);
  fill('#77515c', 101, 87, 3, 12);
  for (const x of [55, 80]) {
    fill('#784c5d', x, 96, 16, 5);
    fill('#d693a4', x + 1, 96, 14, 2);
  }
}

function mailbox() {
  shadow(65, 334);
  fill('#76544d', 63, 323, 4, 12);
  fill('#694859', 56, 314, 18, 12);
  fill('#ea9cb2', 58, 316, 14, 8);
  fill('#aa637b', 60, 318, 8, 2);
  fill('#ffe6cc', 61, 321, 7, 2);
}

function lamp() {
  shadow(103, 221);
  fill('#65515a', 101, 200, 4, 20);
  fill('#fad59430', 93, 190, 20, 15);
  fill('#8a6758', 97, 191, 12, 10);
  fill('#ffdc94', 99, 193, 8, 6);
  fill('#fff2c4', 101, 194, 4, 4);
  fill('#6d5260', 96, 190, 14, 2);
}

function gazebo() {
  shadow(313, 307, 74);
  fill('#a27968', 281, 282, 64, 24);
  fill('#e0b58a', 283, 283, 60, 21);
  for (let x = 285; x < 340; x += 7) fill('#bc936f', x, 283, 1, 21);
  for (const x of [286, 336]) fill('#906151', x, 272, 4, 29);
  shape('#a7647c', [[278, 274], [289, 263], [301, 257], [326, 257], [338, 263], [348, 274]]);
  fill('#eb9daf', 289, 268, 48, 3);
  fill('#ca8497', 296, 263, 35, 3);
  fill('#855971', 278, 274, 70, 3);
  fill('#79545b', 305, 286, 17, 10);
  fill('#c58f75', 305, 285, 17, 6);
  envelope(313, 287);
}

function drawPond(time) {
  for (const box of lake) fill('#758c82', box.x - 3, box.y - 3, box.w + 6, box.h + 6);
  for (const box of lake) fill('#779f9d', box.x, box.y, box.w, box.h);
  for (let i = 0; i < 50; i++) {
    const x = 128 + (i * 43) % 129;
    const y = 127 + (i * 37) % 160;
    if (lake.some((box) => inside(x + 7, y, box) && inside(x, y, box))) {
      const shimmer = reducedMotion ? 0 : (time * .001 + i) % 3 < 1 ? 2 : 0;
      fill(i % 3 ? '#8db7ab' : '#67948f', x + shimmer, y, 3 + i % 5, 1);
    }
  }
  for (const [x, y] of [[153, 170], [208, 192], [189, 248], [232, 262], [229, 154]]) {
    fill('#5d8a76', x, y, 11, 4);
    fill('#8aab79', x + 3, y - 1, 6, 3);
    fill('#d994a9', x + 6, y - 3, 3, 2);
  }
}

function drawBridge() {
  const { x, y, w, h } = bridge;
  fill('#495b58', x, y + 5, w, h);
  fill('#a9765c', x, y + 3, w, h - 4);
  for (let offset = 0; offset < w - 2; offset += 7) {
    fill(offset % 2 ? '#c59170' : '#d8a67f', x + offset, y + 5, 6, h - 10);
  }
  fill('#76534c', x - 1, y, w + 2, 3);
  fill('#76534c', x - 1, y + h - 4, w + 2, 3);
  for (let offset = 1; offset < w; offset += 17) {
    fill('#edb88b', x + offset, y - 2, 3, 6);
    fill('#edb88b', x + offset, y + h - 7, 3, 6);
  }
}

function drawPlayer() {
  const { x, y, facing, moving, step } = player;
  const baseline = { down: 43, up: 41, right: 38, left: 38 }[facing];
  shadow(x, y, 19);
  sprite('nastya', (moving ? Math.floor(step) : 0) * 48, 48 * directions[facing], 48, 48,
    x - 24, y - baseline);
}

function drawVillage(time) {
  fill('#82936f', 0, 0, width, height);
  fill('#687e62', 0, 0, width, 16);
  fill('#6f8567', 0, 403, width, 13);
  for (let i = 0; i < 630; i++) {
    const x = (i * 97 + Math.floor(i / 11) * 31) % width;
    const y = (i * 71 + Math.floor(i / 17) * 19) % height;
    fill(['#90a078', '#778966', '#a2a780', '#849770'][i % 4], x, y, 2 + i % 4, i % 4 === 0 ? 2 : 1);
  }
  path([[65, 401], [65, 339], [84, 279], [81, 238], [100, 220], [79, 162], [75, 111]]);
  path([[100, 221], [124, 222]]);
  path([[260, 222], [284, 222], [307, 195], [317, 153], [315, 117]]);
  path([[284, 222], [302, 252], [313, 302], [328, 365]], 11);
  drawPond(time);
  drawBridge();
  for (const [x, y] of [[18, 115], [106, 170], [56, 199], [122, 287], [93, 351], [127, 71],
    [192, 106], [243, 98], [265, 142], [348, 197], [280, 267], [346, 285], [292, 343], [194, 368], [37, 376]]) {
    for (let i = 0; i < 6; i++) {
      const px = x + (i * 11) % 20;
      const py = y + (i * 7) % 11;
      fill('#6b835f', px, py + 1, 1, 3);
      fill(i % 2 ? '#f5afb7' : '#ffe3a3', px - 1, py, 3, 2);
    }
  }
  cinema();
  house();
  lamp();
  gazebo();
  mailbox();
  fill('#825c5c', 271, 214, 3, 9);
  fill('#bb8e78', 268, 213, 9, 4);
  const actors = trees.map(([x, y, kind, scale]) => ({ y, draw: () => tree(x, y, kind, scale) }));
  actors.push({ y: player.y, draw: drawPlayer });
  actors.sort((first, second) => first.y - second.y);
  for (const actor of actors) actor.draw();
  if (found < notes.length) {
    const next = notes[found];
    const lift = reducedMotion ? 0 : Math.round(Math.sin(time * .005) * 2);
    envelope(next.x, next.y - 31 + lift, target ? '#ffebad' : '#ffebd4');
  } else {
    heart(door.x, door.y - 42);
  }
}

function drawPartner() {
  const { x, y } = partner;
  shadow(x, y);
  sprite('partner', 0, 0, 32, 48, x - 16, y - 46);
}

function updatePug(time) {
  const progress = reducedMotion ? 1 : Math.min(Math.max((time - enteredAt - 100) / 1180, 0), 1);
  pug.x = pugStart.x - 54 * progress;
  pug.y = pugStart.y + 66 * progress;
  pug.progress = progress;
}

function drawPug() {
  const { x, y, progress } = pug;
  const bounce = progress > 0 && progress < 1 ? Math.round(Math.abs(Math.sin(progress * 19)) * 3) : 0;
  shadow(x, y, 21);
  fill('#6d4f4d', x - 9, y - 15 - bounce, 18, 13);
  fill('#d7aa83', x - 7, y - 15 - bounce, 14, 12);
  fill('#805e56', x + 6, y - 16 - bounce, 4, 5);
  fill('#ad775f', x - 7, y - 3 - bounce, 4, 3);
  fill('#ad775f', x + 3, y - 3 - bounce, 4, 3);
  fill('#e9c09a', x - 6, y - 13 - bounce, 12, 10);
  fill('#5c4244', x - 8, y - 13 - bounce, 3, 5);
  fill('#5c4244', x + 5, y - 13 - bounce, 3, 5);
  fill('#49363c', x - 4, y - 7 - bounce, 8, 4);
  fill('#3d2c32', x - 4, y - 10 - bounce, 2, 2);
  fill('#3d2c32', x + 2, y - 10 - bounce, 2, 2);
  fill('#f4a8ae', x - 1, y - 4 - bounce, 2, 1);
  if (progress === 1) heart(x, y - 23);
}

function drawRoom() {
  fill('#564050', 0, 0, width, height);
  fill('#3d303f', 15, 44, 354, 335);
  fill('#845867', 23, 52, 338, 319);
  fill('#c9898b', 31, 60, 322, 92);
  for (let x = 34; x < 351; x += 9) fill('#d69b98', x, 60, 2, 88);
  fill('#9c665f', 31, 146, 322, 211);
  for (let y = 148; y < 356; y += 10) {
    fill('#c99172', 32, y, 320, 8);
    for (let x = 35 + y % 27; x < 348; x += 27) fill('#af795f', x, y, 1, 8);
  }
  fill('#673e50', 146, 79, 87, 53);
  fill('#6f738f', 151, 84, 77, 43);
  fill('#9b8ba5', 151, 112, 77, 15);
  fill('#ffe3a7', 192, 90, 13, 13);
  fill('#6f738f', 197, 88, 10, 9);
  for (const [x, y] of [[157, 91], [171, 106], [214, 96], [221, 110]]) fill('#ffefc3', x, y, 2, 2);
  fill('#885964', 188, 81, 3, 47);
  fill('#885964', 148, 105, 82, 3);
  fill('#f6b6b9', 141, 78, 8, 54);
  fill('#f6b6b9', 230, 78, 8, 54);
  fill('#935666', 142, 124, 97, 5);
  fill('#7e4c57', 108, 217, 168, 96);
  fill('#c77987', 111, 220, 162, 89);
  fill('#e7a5a4', 116, 225, 152, 79);
  fill('#d88d95', 121, 230, 142, 69);
  for (let x = 128; x < 260; x += 15) {
    fill('#f1b3ad', x, 233, 7, 2);
    fill('#f1b3ad', x, 294, 7, 2);
  }
  fill('#684655', 47, 152, 47, 53);
  fill('#be8972', 50, 154, 41, 47);
  fill('#fae1c2', 53, 157, 35, 11);
  fill('#af7089', 53, 171, 35, 27);
  fill('#d595a4', 56, 174, 29, 18);
  fill('#855851', 290, 157, 42, 28);
  fill('#aa735d', 288, 153, 46, 14);
  fill('#d59b76', 289, 152, 44, 11);
  fill('#8d5268', 304, 145, 15, 9);
  fill('#f7bbbf', 305, 139, 13, 8);
  sprite('furniture', 48, 32, 16, 16, 69, 236, 24, 24);
  fill('#704a55', 172, 348, 41, 15);
  fill('#dfab91', 176, 347, 33, 11);
  drawPartner();
  drawPlayer();
  drawPug();
}

function loop(time) {
  const delta = Math.min((time - (lastTime || time)) / 1000, .04);
  lastTime = time;
  if (room) updatePug(time);
  update(delta);
  if (room) drawRoom();
  else drawVillage(time);
  requestAnimationFrame(loop);
}

updateObjective();
updateMusic();
Promise.all([
  loadImage('nastya', 'nastya.png'),
  loadImage('partner', 'partner.png'),
  loadImage('nature', 'nature.png'),
  loadImage('furniture', 'furniture.png'),
]).then(() => {
  loaded = true;
  requestAnimationFrame(loop);
});
