import type { Pick2 } from './index';
import type { GeneratedModulePayload } from '../types/generatedModule';

export function breakout(t: Pick2): { description: string; module: GeneratedModulePayload } {
  const code = `
var COLORS = ['#ff5f7e', '#ffb03a', '#f8e45c', '#3ddc97', '#4cc3ff', '#9b7bff'];
var pad, balls, bricks, sparks, drops, score = 0, best = 0, lives, level, mode = 'menu', shake = 0, last = 0, audio = null, wide = 0;
function beep(freq, len, vol) {
  try {
    if (!audio) return;
    var o = audio.createOscillator(), g = audio.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.08, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + len);
    o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + len);
  } catch (e) {}
}
function speed() { return 300 + level * 22; }
function newBall() { var a = -Math.PI / 2 + (Math.random() - 0.5) * 0.7; return { x: pad.x, y: HEIGHT - 80, vx: Math.cos(a) * speed(), vy: Math.sin(a) * speed(), trail: [] }; }
function build() {
  bricks = []; drops = []; sparks = []; wide = 0;
  var cols = 7, w = (WIDTH - 24) / cols, rows = Math.min(8, 4 + level);
  for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
    if (level % 3 === 2 && (r + c) % 2) continue;
    if (level % 3 === 0 && Math.abs(c - 3) > r) continue;
    bricks.push({ x: 12 + c * w + 2, y: 78 + r * 24, w: w - 4, h: 19, hp: r === 0 && level > 1 ? 2 : 1, color: COLORS[r % COLORS.length] });
  }
  balls = [newBall()];
}
function start() { score = 0; lives = 3; level = 1; pad = { x: WIDTH / 2, w: 78 }; build(); mode = 'play'; }
function burst(x, y, color, n) { for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, s = 40 + Math.random() * 190; sparks.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6, color: color }); } }
function move(e) { e.preventDefault(); if (pad) pad.x = Math.max(pad.w / 2, Math.min(WIDTH - pad.w / 2, e.touches[0].clientX)); }
canvas.addEventListener('touchstart', function (e) {
  e.preventDefault();
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (x) {} }
  if (mode !== 'play') start(); else move(e);
}, { passive: false });
canvas.addEventListener('touchmove', move, { passive: false });
function step(dt) {
  if (wide > 0) wide -= dt;
  pad.w += ((wide > 0 ? 124 : 78) - pad.w) * Math.min(1, dt * 8);
  balls.forEach(function (b) {
    b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 10) b.trail.shift();
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < 7) { b.x = 7; b.vx = Math.abs(b.vx); beep(300, 0.05, 0.04); }
    if (b.x > WIDTH - 7) { b.x = WIDTH - 7; b.vx = -Math.abs(b.vx); beep(300, 0.05, 0.04); }
    if (b.y < 63) { b.y = 63; b.vy = Math.abs(b.vy); beep(300, 0.05, 0.04); }
    if (b.vy > 0 && b.y > HEIGHT - 67 && b.y < HEIGHT - 42 && Math.abs(b.x - pad.x) < pad.w / 2 + 7) {
      var hit = (b.x - pad.x) / (pad.w / 2 + 7), a = -Math.PI / 2 + hit * 1.05;
      b.y = HEIGHT - 67; b.vx = Math.cos(a) * speed(); b.vy = Math.sin(a) * speed(); beep(200, 0.09);
    }
    for (var i = 0; i < bricks.length; i++) {
      var k = bricks[i], nx = Math.max(k.x, Math.min(b.x, k.x + k.w)), ny = Math.max(k.y, Math.min(b.y, k.y + k.h)), dx = b.x - nx, dy = b.y - ny;
      if (dx * dx + dy * dy > 49) continue;
      if (Math.abs(dx) > Math.abs(dy)) b.vx = (dx >= 0 ? 1 : -1) * Math.abs(b.vx); else b.vy = (dy >= 0 ? 1 : -1) * Math.abs(b.vy);
      k.hp--; beep(420 + (300 - k.y) * 1.6, 0.1);
      if (k.hp <= 0) {
        bricks.splice(i, 1); score += 10 * level; shake = 5; burst(k.x + k.w / 2, k.y + 9, k.color, 14);
        if (Math.random() < 0.13) drops.push({ x: k.x + k.w / 2, y: k.y, kind: Math.random() < 0.5 ? 'multi' : 'wide' });
      }
      break;
    }
  });
  balls = balls.filter(function (b) { return b.y < HEIGHT + 20; });
  drops = drops.filter(function (d) {
    d.y += 130 * dt;
    if (d.y > HEIGHT - 70 && d.y < HEIGHT - 40 && Math.abs(d.x - pad.x) < pad.w / 2 + 12) {
      if (d.kind === 'wide') wide = 9; else if (balls.length) balls = balls.concat([newBall(), newBall()]);
      beep(720, 0.2); burst(d.x, d.y, '#ffffff', 16); return false;
    }
    return d.y < HEIGHT + 20;
  });
  if (!balls.length) {
    lives--; shake = 14; beep(110, 0.4, 0.14); wide = 0;
    if (lives <= 0) { mode = 'over'; best = Math.max(best, score); sendState({ score: score, best: best }); } else balls = [newBall()];
  } else if (!bricks.length) { level++; beep(660, 0.15); beep(880, 0.35); build(); }
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill(); }
function text(s, x, y, size, color, align) { ctx.fillStyle = color; ctx.font = '800 ' + size + 'px sans-serif'; ctx.textAlign = align || 'center'; ctx.fillText(s, x, y); }
function draw(now) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  var g = ctx.createLinearGradient(0, 0, 0, HEIGHT); g.addColorStop(0, '#141033'); g.addColorStop(1, '#05060f'); ctx.fillStyle = g; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (var i = 0; i < 40; i++) ctx.fillRect((i * 97) % WIDTH, (i * 53 + now * (0.006 + (i % 4) * 0.004)) % HEIGHT, 1.5, 1.5);
  if (mode === 'menu') {
    COLORS.forEach(function (c, j) { ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 16; rr(48 + j * 45, 190 + Math.sin(now / 350 + j) * 10, 39, 18, 5); });
    ctx.shadowBlur = 0; text('NEON BREAKOUT', WIDTH / 2, 286, 34, '#ffffff');
    text(${JSON.stringify(t('Trascina il dito per muoverti', 'Drag your finger to move'))}, WIDTH / 2, 320, 16, '#b9b5dd');
    if (Math.sin(now / 280) > -0.4) text(${JSON.stringify(t('Tocca per giocare', 'Tap to play'))}, WIDTH / 2, 410, 21, '#3ddc97');
    return;
  }
  if (shake > 0.3) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.86; }
  bricks.forEach(function (k) { ctx.fillStyle = k.color; ctx.shadowColor = k.color; ctx.shadowBlur = 9; rr(k.x, k.y, k.w, k.h, 5); if (k.hp > 1) { ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.55)'; rr(k.x + 5, k.y + 5, k.w - 10, 4, 2); } });
  ctx.shadowBlur = 0;
  sparks.forEach(function (p) { ctx.globalAlpha = Math.max(0, p.life / 0.6); ctx.fillStyle = p.color; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }); ctx.globalAlpha = 1;
  drops.forEach(function (d) { ctx.fillStyle = d.kind === 'wide' ? '#4cc3ff' : '#ffb03a'; rr(d.x - 14, d.y - 9, 28, 18, 9); text(d.kind === 'wide' ? '↔' : '×3', d.x, d.y + 5, 13, '#10131a'); });
  balls.forEach(function (b) {
    b.trail.forEach(function (q, j) { ctx.globalAlpha = j / 26; ctx.fillStyle = '#9b7bff'; ctx.beginPath(); ctx.arc(q.x, q.y, 6, 0, 6.283); ctx.fill(); });
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#9b7bff'; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
  });
  ctx.fillStyle = '#7c6cff'; ctx.shadowColor = '#7c6cff'; ctx.shadowBlur = 18; rr(pad.x - pad.w / 2, HEIGHT - 60, pad.w, 13, 6); ctx.shadowBlur = 0;
  text(String(score), 16, 38, 26, '#ffffff', 'left'); text(${JSON.stringify(t('Livello', 'Level'))} + ' ' + level, WIDTH / 2, 36, 15, '#b9b5dd');
  for (var l = 0; l < lives; l++) { ctx.fillStyle = '#ff5f7e'; ctx.beginPath(); ctx.arc(WIDTH - 20 - l * 19, 30, 6, 0, 6.283); ctx.fill(); }
  if (mode === 'over') {
    ctx.fillStyle = 'rgba(5,6,15,0.78)'; ctx.fillRect(-20, -20, WIDTH + 40, HEIGHT + 40);
    text(${JSON.stringify(t('Partita finita', 'Game over'))}, WIDTH / 2, 250, 32, '#ffffff'); text(String(score), WIDTH / 2, 312, 50, '#ffb03a');
    text(${JSON.stringify(t('Record', 'Best'))} + ' ' + best, WIDTH / 2, 344, 17, '#b9b5dd'); text(${JSON.stringify(t('Tocca per riprovare', 'Tap to try again'))}, WIDTH / 2, 410, 20, '#3ddc97');
  }
}
function loop(now) {
  var dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (mode === 'play') { step(dt / 2); if (mode === 'play') step(dt / 2); }
  if (sparks) { sparks.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }); sparks = sparks.filter(function (p) { return p.life > 0; }); }
  draw(now); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);`.trim();
  return {
    description: t('Arcade con livelli e potenziamenti', 'Arcade with levels and power-ups'),
    module: {
      manifest: {
        id: 'neon-breakout', name: 'Neon Breakout', icon: 'game-controller', color: '#6b4dff', version: '1.0.0',
        runtime: 'javascript', permissions: [], entry: 'logic.js', ui: 'ui.json',
      },
      ui: {
        type: 'screen', title: 'Neon Breakout', gap: 0, theme: { bg: '#05060f' },
        components: [{ type: 'webGame', id: 'game', width: 360, height: 640 }],
      },
      code,
    },
  };
}
