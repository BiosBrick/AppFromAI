/** Giochi d'azione su canvas. GAME è scritta dal compositore; qui ci sono solo le regole. */
export const ARCADE_KINDS = ['dodge', 'catch', 'shoot', 'flappy', 'runner', 'breakout', 'snake', 'tap', 'maze', 'draw'] as const;

export const ARCADE_SOURCE = String.raw`
let mode = 'start', score = 0, best = 0, lives = 3, level = 1, time = 0, shake = 0, wait = 0;
let hero, things = [], shots = [], sparks = [], cells = [], snake = [], food, dir, nextDir, stepIn = 0, ball, bricks = [], strokes = [], pen = 0, held = null;
const K = GAME.kind;
const HERO = 44;
let audio;
function beep(from, to, len, type) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(from, audio.currentTime); o.frequency.exponentialRampToValueAtTime(to, audio.currentTime + len);
    g.gain.setValueAtTime(0.12, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + len);
    o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + len);
  } catch (e) {}
}
function rnd(a, b) { return a + Math.random() * (b - a); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function emoji(s, x, y, size, angle) { ctx.save(); ctx.translate(x, y); if (angle) ctx.rotate(angle); ctx.font = size + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(s, 0, 0); ctx.restore(); }
function text(s, x, y, size, color, align) { ctx.font = '800 ' + size + 'px sans-serif'; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color || '#fff'; ctx.fillText(s, x, y); }
function wrap(s, x, y, size, color) { const words = String(s).split(' '); let line = ''; ctx.font = '600 ' + size + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = color; for (const w of words) { if (ctx.measureText(line + w).width > WIDTH - 60 && line) { ctx.fillText(line, x, y); y += size * 1.4; line = ''; } line += w + ' '; } ctx.fillText(line, x, y); }
function burst(x, y, color, n) { for (let i = 0; i < n; i++) sparks.push({ x: x, y: y, vx: rnd(-170, 170), vy: rnd(-200, 90), life: rnd(0.3, 0.7), color: color }); }
function gain(n, x, y) { score += n; burst(x, y, '#ffe066', 10); beep(700, 1200, 0.12); if (score > best) best = score; level = 1 + Math.floor(score / GAME.levelEvery); }
function hurt(x, y) { lives--; shake = 0.3; burst(x, y, '#ff5d5d', 18); beep(220, 60, 0.3, 'sawtooth'); if (lives <= 0) over(); }
window.__onBest = function (n) { if (n > best) best = n; };
function over() { mode = 'over'; if (typeof sendState === 'function') sendState({ _best: Math.max(score, best) }); wait = 0.6; beep(300, 50, 0.6, 'sawtooth'); if (score > best) best = score; }
function speed() { return GAME.speed * (1 + (level - 1) * 0.13); }

const MAZE_W = 9, MAZE_H = 13, CELL = 36, OX = (WIDTH - MAZE_W * CELL) / 2, OY = 76;
function makeMaze() {
  const wall = []; for (let y = 0; y < MAZE_H; y++) wall.push(Array(MAZE_W).fill(1));
  const stack = [[1, 1]]; wall[1][1] = 0;
  while (stack.length) {
    const p = stack[stack.length - 1];
    const ways = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(function (d) { const x = p[0] + d[0], y = p[1] + d[1]; return x > 0 && y > 0 && x < MAZE_W - 1 && y < MAZE_H - 1 && wall[y][x]; });
    if (!ways.length) { stack.pop(); continue; }
    const d = pick(ways); wall[p[1] + d[1] / 2][p[0] + d[0] / 2] = 0; wall[p[1] + d[1]][p[0] + d[0]] = 0; stack.push([p[0] + d[0], p[1] + d[1]]);
  }
  cells = wall; hero = { x: 1, y: 1 }; food = { x: MAZE_W - 2, y: MAZE_H - 2 }; time = 0;
}
const GRID = 20, GW = 17, GH = 25, GX = 10, GY = 70;
function placeFood() { do { food = { x: Math.floor(rnd(0, GW)), y: Math.floor(rnd(0, GH)), e: pick(GAME.good) }; } while (snake.some(function (s) { return s.x === food.x && s.y === food.y; })); }
function wallOfBricks() { bricks = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) bricks.push({ x: 12 + c * 57, y: 80 + r * 28, color: ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7'][r] }); }
// Pedine: due file, prima metà in basso e seconda in alto, da trascinare col dito
function pieces() { const all = GAME.pieces || [], half = Math.ceil(all.length / 2); held = null; things = all.map(function (e, i) { const top = i >= half, n = top ? all.length - half : half, j = top ? i - half : i; return { e: e, x: WIDTH * (j % 6 + 0.5) / Math.min(6, n), y: top ? 90 + Math.floor(j / 6) * 50 : HEIGHT - 110 - Math.floor(j / 6) * 50 }; }); }
function begin() {
  rest = null; mode = 'play'; score = 0; level = 1; lives = GAME.lives; time = 0; things = []; shots = []; sparks = []; wait = 0;
  hero = { x: WIDTH / 2, y: HEIGHT - 80, vy: 0, ground: true };
  if (K === 'flappy') { hero.x = 90; hero.y = HEIGHT / 2; }
  if (K === 'runner') { hero.x = 80; hero.y = HEIGHT - 122; }
  if (K === 'snake') { snake = [{ x: 8, y: 12 }, { x: 7, y: 12 }, { x: 6, y: 12 }]; dir = nextDir = { x: 1, y: 0 }; stepIn = 0; placeFood(); }
  if (K === 'breakout') { wallOfBricks(); ball = null; }
  if (K === 'maze') makeMaze();
  if (K === 'draw') { strokes = []; pieces(); }
  beep(400, 800, 0.15);
}

let touch = null, from = null;
function at(e) { const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e; return { x: t.clientX, y: t.clientY }; }
const COLORS = ['#ffffff', '#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#da77f2', '#000000'];
canvas.addEventListener('touchstart', function (e) {
  e.preventDefault(); const p = at(e); touch = p; from = p;
  if (mode !== 'play') { if (wait <= 0) begin(); return; }
  if (K === 'flappy') { hero.vy = -330; beep(300, 520, 0.08); }
  if (K === 'runner' && hero.ground) { hero.vy = -620; hero.ground = false; beep(280, 700, 0.15); }
  if (K === 'breakout' && !ball) ball = { x: hero.x, y: hero.y - 20, vx: rnd(-90, 90), vy: -260 * GAME.speed };
  if (K === 'tap') {
    const hit = things.filter(function (t) { return Math.hypot(t.x - p.x, t.y - p.y) < 38; })[0];
    if (hit) { things.splice(things.indexOf(hit), 1); if (hit.bad) hurt(hit.x, hit.y); else gain(1, hit.x, hit.y); }
  }
  if (K === 'draw') {
    if (p.y > HEIGHT - 52) { const i = Math.floor(p.x / (WIDTH / 8)); if (i >= 7) { strokes = []; pieces(); } else pen = i; return; }
    held = things.filter(function (t) { return Math.hypot(t.x - p.x, t.y - p.y) < 28; }).pop() || null; if (held) return;
    strokes.push({ color: COLORS[pen], pts: [p] });
  }
}, { passive: false });
canvas.addEventListener('touchmove', function (e) {
  e.preventDefault(); const p = at(e);
  if (mode === 'play') {
    if (K === 'draw' && held) { held.x = Math.max(16, Math.min(WIDTH - 16, p.x)); held.y = Math.max(16, Math.min(HEIGHT - 70, p.y)); }
    else if (K === 'draw') { const s = strokes[strokes.length - 1]; if (s && p.y < HEIGHT - 52 && touch && touch.y < HEIGHT - 52) s.pts.push(p); }
    else if ((K === 'snake' || K === 'maze') && from) {
      const dx = p.x - from.x, dy = p.y - from.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 22) { const d = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) }; from = p; if (K === 'snake') { if (d.x !== -dir.x || d.y !== -dir.y) nextDir = d; } else walk(d); }
    } else if (touch && hero && K !== 'flappy' && K !== 'runner') { hero.x = Math.max(24, Math.min(WIDTH - 24, hero.x + p.x - touch.x)); if (K === 'dodge') hero.y = Math.max(90, Math.min(HEIGHT - 30, hero.y + p.y - touch.y)); }
  }
  touch = p;
}, { passive: false });
canvas.addEventListener('touchend', function (e) { e.preventDefault(); touch = null; from = null; }, { passive: false });
function walk(d) {
  let moved = false;
  while (!cells[hero.y + d.y][hero.x + d.x]) {
    hero.x += d.x; hero.y += d.y; moved = true;
    if (hero.x === food.x && hero.y === food.y) { score++; level++; if (score > best) best = score; beep(500, 1300, 0.3); burst(OX + (food.x + 0.5) * CELL, OY + (food.y + 0.5) * CELL, '#ffe066', 24); makeMaze(); return; }
    const side = d.x ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
    if (side.some(function (s) { return !cells[hero.y + s[1]][hero.x + s[0]]; })) break;
  }
  if (moved) beep(300, 360, 0.05);
}

// Inclinazione inviata dal telefono: x a destra, y verso chi guarda. La posizione iniziale della mano fa da zero.
let lean = null, rest = null, leanWait = 0;
window.__onTilt = function (x, y) { if (rest === null) rest = Math.max(-0.7, Math.min(0.7, y)); lean = { x: x, y: y - rest }; };
function tilted(dt) {
  if (!GAME.tilt || !lean || !hero && K !== 'snake') return;
  const ax = Math.abs(lean.x), ay = Math.abs(lean.y); leanWait -= dt;
  if (K === 'snake' || K === 'maze') {
    if (Math.max(ax, ay) < 0.13 || leanWait > 0) return;
    const d = ax > ay ? { x: Math.sign(lean.x), y: 0 } : { x: 0, y: Math.sign(lean.y) };
    if (K === 'snake') { if (d.x !== -dir.x || d.y !== -dir.y) nextDir = d; } else { leanWait = 0.2; walk(d); }
  } else if (K === 'dodge' || K === 'catch' || K === 'shoot' || K === 'breakout') {
    if (ax > 0.04) hero.x = Math.max(24, Math.min(WIDTH - 24, hero.x + lean.x * 900 * dt));
    if (K === 'dodge' && ay > 0.06) hero.y = Math.max(90, Math.min(HEIGHT - 30, hero.y + lean.y * 700 * dt));
  }
}
let spawnIn = 0, shotIn = 0;
function update(dt) {
  time += dt; tilted(dt);
  const v = speed();
  if (K === 'dodge' || K === 'catch' || K === 'shoot') {
    spawnIn -= dt;
    if (spawnIn <= 0) {
      spawnIn = rnd(0.55, 1) / v;
      const bad = K === 'dodge' ? Math.random() < 0.78 : K === 'shoot' ? true : GAME.bad.length > 0 && Math.random() < 0.25;
      things.push({ x: rnd(26, WIDTH - 26), y: -30, vy: rnd(110, 170) * v, vx: K === 'shoot' ? rnd(-40, 40) : 0, a: 0, bad: bad, e: pick(bad && GAME.bad.length ? GAME.bad : GAME.good) });
    }
    if (K === 'shoot') { shotIn -= dt; if (shotIn <= 0) { shotIn = 0.32; shots.push({ x: hero.x, y: hero.y - 30 }); beep(900, 300, 0.06); } }
    shots.forEach(function (s) { s.y -= 520 * dt; });
    for (const t of things.slice()) {
      t.y += t.vy * dt; t.x += t.vx * dt; if (t.x < 20 || t.x > WIDTH - 20) t.vx = -t.vx; t.a += K === 'dodge' && t.bad ? dt : 0;
      const shot = shots.filter(function (s) { return Math.hypot(s.x - t.x, s.y - t.y) < 28; })[0];
      let gone = false;
      if (shot) { shots.splice(shots.indexOf(shot), 1); gain(1, t.x, t.y); gone = true; }
      else if (Math.hypot(t.x - hero.x, t.y - hero.y) < 32) { if (t.bad) hurt(t.x, t.y); else gain(1, t.x, t.y); gone = true; }
      else if (t.y > HEIGHT + 30) { gone = true; if (K === 'dodge' && t.bad) { score++; if (score > best) best = score; level = 1 + Math.floor(score / GAME.levelEvery); } if ((K === 'catch' && !t.bad) || K === 'shoot') hurt(t.x, HEIGHT - 10); }
      if (gone) things.splice(things.indexOf(t), 1);
      if (mode !== 'play') return;
    }
    shots = shots.filter(function (s) { return s.y > -20; });
  }
  if (K === 'flappy') {
    hero.vy += 950 * dt; hero.y += hero.vy * dt; spawnIn -= dt * v;
    if (spawnIn <= 0) { spawnIn = 1.75; things.push({ x: WIDTH + 40, gap: rnd(170, HEIGHT - 170) }); }
    for (const t of things) { t.x -= 145 * v * dt; if (Math.abs(t.x - hero.x) < 42 && Math.abs(hero.y - t.gap) > 66) { lives = 0; hurt(hero.x, hero.y); return; } if (!t.ok && t.x < hero.x - 42) { t.ok = true; gain(1, hero.x, hero.y); } }
    things = things.filter(function (t) { return t.x > -60; });
    if (hero.y > HEIGHT - 20 || hero.y < 0) { lives = 0; hurt(hero.x, hero.y); }
  }
  if (K === 'runner') {
    const floor = HEIGHT - 122;
    hero.vy += 1700 * dt; hero.y += hero.vy * dt; if (hero.y >= floor) { hero.y = floor; hero.vy = 0; hero.ground = true; }
    spawnIn -= dt;
    if (spawnIn <= 0) { spawnIn = rnd(1, 1.7) / Math.sqrt(v); const good = Math.random() < 0.3; things.push({ x: WIDTH + 30, y: good ? floor - 95 : floor, bad: !good, e: pick(good || !GAME.bad.length ? GAME.good : GAME.bad) }); }
    for (const t of things.slice()) {
      t.x -= 215 * v * dt; let gone = t.x < -40;
      if (Math.hypot(t.x - hero.x, t.y - hero.y) < 34) { gone = true; if (t.bad) hurt(t.x, t.y); else gain(2, t.x, t.y); } else if (gone && t.bad) { score++; if (score > best) best = score; level = 1 + Math.floor(score / GAME.levelEvery); }
      if (gone) things.splice(things.indexOf(t), 1);
      if (mode !== 'play') return;
    }
  }
  if (K === 'tap') {
    spawnIn -= dt;
    if (spawnIn <= 0) { spawnIn = 0.85 / v; const bad = GAME.bad.length > 0 && Math.random() < 0.25; things.push({ x: rnd(45, WIDTH - 45), y: rnd(110, HEIGHT - 60), life: 1.7 / Math.sqrt(v), bad: bad, e: pick(bad ? GAME.bad : GAME.good) }); }
    for (const t of things.slice()) { t.life -= dt; if (t.life <= 0) { things.splice(things.indexOf(t), 1); if (!t.bad) hurt(t.x, t.y); if (mode !== 'play') return; } }
  }
  if (K === 'breakout' && ball) {
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    if (ball.x < 8 || ball.x > WIDTH - 8) { ball.vx = -ball.vx; ball.x = Math.max(8, Math.min(WIDTH - 8, ball.x)); }
    if (ball.y < 70) { ball.vy = Math.abs(ball.vy); }
    if (ball.vy > 0 && Math.abs(ball.y - hero.y) < 14 && Math.abs(ball.x - hero.x) < 50) { ball.vy = -Math.abs(ball.vy) * 1.015; ball.vx = (ball.x - hero.x) * 6; beep(400, 500, 0.05); }
    const b = bricks.filter(function (k) { return ball.x > k.x - 6 && ball.x < k.x + 58 && ball.y > k.y - 6 && ball.y < k.y + 26; })[0];
    if (b) { bricks.splice(bricks.indexOf(b), 1); ball.vy = -ball.vy; gain(1, b.x + 26, b.y + 10); if (!bricks.length) { wallOfBricks(); ball = null; level++; } }
    else if (ball.y > HEIGHT + 10) { ball = null; hurt(hero.x, hero.y); }
  }
  if (K === 'snake') {
    stepIn -= dt;
    if (stepIn <= 0) {
      stepIn = 0.17 / v; dir = nextDir;
      const h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (h.x < 0 || h.y < 0 || h.x >= GW || h.y >= GH || snake.some(function (s) { return s.x === h.x && s.y === h.y; })) { lives = 0; hurt(GX + h.x * GRID, GY + h.y * GRID); return; }
      snake.unshift(h);
      if (h.x === food.x && h.y === food.y) { gain(1, GX + (h.x + 0.5) * GRID, GY + (h.y + 0.5) * GRID); placeFood(); } else snake.pop();
    }
  }
}

function draw() {
  ctx.save();
  if (shake > 0) ctx.translate(rnd(-6, 6), rnd(-6, 6));
  const g = ctx.createLinearGradient(0, 0, 0, HEIGHT); g.addColorStop(0, GAME.sky); g.addColorStop(1, GAME.ground);
  ctx.fillStyle = g; ctx.fillRect(-10, -10, WIDTH + 20, HEIGHT + 20);
  if (K !== 'draw') { ctx.fillStyle = 'rgba(255,255,255,0.25)'; for (let i = 0; i < 40; i++) { const y = (i * 97 + time * (12 + i % 5 * 9)) % HEIGHT; ctx.fillRect((i * 53) % WIDTH, y, 1 + i % 2, 1 + i % 2); } }
  if (mode === 'play' || mode === 'over') {
    if (K === 'flappy') for (const t of things) { ctx.fillStyle = GAME.color; ctx.fillRect(t.x - 26, 0, 52, t.gap - 82); ctx.fillRect(t.x - 26, t.gap + 82, 52, HEIGHT); }
    else if (K === 'runner') { ctx.fillStyle = GAME.color; ctx.fillRect(0, HEIGHT - 98, WIDTH, 98); }
    if (K === 'draw' && GAME.pitch) { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; const m = (HEIGHT - 60) / 2; ctx.strokeRect(10, 10, WIDTH - 20, HEIGHT - 80); ctx.strokeRect(WIDTH / 2 - 60, 10, 120, 56); ctx.strokeRect(WIDTH / 2 - 60, HEIGHT - 126, 120, 56); ctx.beginPath(); ctx.moveTo(10, m); ctx.lineTo(WIDTH - 10, m); ctx.stroke(); ctx.beginPath(); ctx.arc(WIDTH / 2, m, 46, 0, 7); ctx.stroke(); }
    if (K !== 'flappy' && K !== 'draw') for (const t of things) emoji(t.e, t.x, t.y, 38, t.a);
    ctx.fillStyle = '#fff36b'; for (const s of shots) ctx.fillRect(s.x - 2, s.y, 4, 14);
    if (K === 'breakout') { for (const b of bricks) { ctx.fillStyle = b.color; ctx.fillRect(b.x, b.y, 52, 20); } ctx.fillStyle = GAME.color; ctx.fillRect(hero.x - 45, hero.y - 6, 90, 14); emoji(GAME.hero, ball ? ball.x : hero.x, ball ? ball.y : hero.y - 20, 20); }
    else if (K === 'snake') {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2; ctx.strokeRect(GX, GY, GW * GRID, GH * GRID);
      ctx.fillStyle = GAME.color; snake.forEach(function (s, i) { if (i) ctx.fillRect(GX + s.x * GRID + 1, GY + s.y * GRID + 1, GRID - 2, GRID - 2); });
      emoji(GAME.hero, GX + (snake[0].x + 0.5) * GRID, GY + (snake[0].y + 0.5) * GRID, 22); emoji(food.e, GX + (food.x + 0.5) * GRID, GY + (food.y + 0.5) * GRID, 20);
    } else if (K === 'maze') {
      ctx.fillStyle = GAME.color; cells.forEach(function (row, y) { row.forEach(function (w, x) { if (w) ctx.fillRect(OX + x * CELL, OY + y * CELL, CELL - 1, CELL - 1); }); });
      emoji(GAME.good[0], OX + (food.x + 0.5) * CELL, OY + (food.y + 0.5) * CELL, 26); emoji(GAME.hero, OX + (hero.x + 0.5) * CELL, OY + (hero.y + 0.5) * CELL, 26);
    } else if (K === 'draw') {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 6;
      for (const s of strokes) { ctx.strokeStyle = ctx.fillStyle = s.color; ctx.beginPath(); ctx.moveTo(s.pts[0].x, s.pts[0].y); for (const p of s.pts) ctx.lineTo(p.x, p.y); ctx.stroke(); if (s.pts.length === 1) { ctx.beginPath(); ctx.arc(s.pts[0].x, s.pts[0].y, 3, 0, 7); ctx.fill(); } }
      COLORS.forEach(function (c, i) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(22 + i * 45, HEIGHT - 26, i === pen ? 19 : 13, 0, 7); ctx.fill(); ctx.strokeStyle = '#888'; ctx.lineWidth = 2; ctx.stroke(); }); emoji('🗑️', WIDTH - 22, HEIGHT - 26, 26);
      for (const t of things) emoji(t.e, t.x, t.y, 34);
    } else if (K !== 'tap') emoji(GAME.hero, hero.x, hero.y, HERO);
  }
  for (const s of sparks) { ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 2)); ctx.fillStyle = s.color; ctx.fillRect(s.x - 2, s.y - 2, 5, 5); } ctx.globalAlpha = 1;
  if (mode === 'play' && K !== 'draw') { text(String(score), WIDTH / 2, 36, 32); if (GAME.lives > 1 && K !== 'flappy' && K !== 'snake' && K !== 'maze') text('❤️'.repeat(Math.max(0, lives)), 14, 34, 15, '#fff', 'left'); text(GAME.t.level + ' ' + level, WIDTH - 14, 34, 14, '#fff', 'right'); }
  if (mode !== 'play') {
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-10, -10, WIDTH + 20, HEIGHT + 20);
    emoji(GAME.hero, WIDTH / 2, 150, 76); text(mode === 'over' ? GAME.t.over : GAME.name, WIDTH / 2, 235, mode === 'over' ? 32 : Math.min(32, 560 / GAME.name.length));
    if (mode === 'over') { text(String(score), WIDTH / 2, 300, 60, '#ffe066'); text(GAME.t.best + ' ' + best, WIDTH / 2, 350, 18); } else wrap(GAME.t.how, WIDTH / 2, 290, 17, '#dfe6ff');
    if (wait <= 0) text('▶ ' + (mode === 'over' ? GAME.t.again : GAME.t.start), WIDTH / 2, 450, 24, GAME.color);
  }
  ctx.restore();
}
let last = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  if (mode === 'play') update(dt); if (wait > 0) wait -= dt; if (shake > 0) shake -= dt;
  sparks.forEach(function (s) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 400 * dt; s.life -= dt; }); sparks = sparks.filter(function (s) { return s.life > 0; });
  draw(); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
`;
