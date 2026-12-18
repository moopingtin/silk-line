'use strict';
// Shared constants and small helpers used by every other script.

const VIEW_W = 1280;
const VIEW_H = 720;
const STREET_Y = 1000;          // world y of the street (falling here costs a heart)
const GRAVITY = 1800;
const PX_PER_M = 10;            // 10 world pixels = 1 meter
const BOSS_INTERVAL = 15000;    // a boss every 1500 m
const STEP = 1 / 60;            // fixed physics timestep

const C = {
  purple: '#7a3cf0', purpleDark: '#4b22a8', purpleLight: '#b08cff',
  teal: '#1fe0c8', tealDark: '#0f9e8e',
  ice: '#bfefff', iceDeep: '#6cc8ff',
  frog: '#3ddc4a', frogDark: '#1f8f2a', poison: '#8dff3a',
  fire: '#ff7a2e', ember: '#ffd23f', undead: '#9dff8a', bone: '#efe8d4', ghost: '#c79bff', volt: '#ffe94a', steel: '#5a7a9a',
  building: '#221b38', buildingEdge: '#3a2f5c', roof: '#4a3d72',
};

// Bosses take turns in this order, one every BOSS_INTERVAL.
const BOSS_ORDER = ['frost', 'frog', 'fire', 'zombie', 'crab'];
const BOSS_INFO = {
  frost: { name: 'Frostbeak', color: '#bfefff', loot: 'an ice crystal' },
  frog: { name: 'Venomtoe', color: '#8dff3a', loot: 'a ninja scroll' },
  fire: { name: 'Emberwing', color: '#ff7a2e', loot: 'a fire feather' },
  zombie: { name: 'The Zombie King', color: '#9dff8a', loot: 'something spooky' },
  crab: { name: 'Clawbolt', color: '#ffe94a', loot: 'a tiny robot' },
  // Arctic Wonderland bosses
  frostwing: { name: 'Frostwing', color: '#9fe8ff', loot: 'a frost star' },
  yeti: { name: 'Avalanche', color: '#e8f4ff', loot: 'a frost star' },
  walrus: { name: 'Blubberbeard', color: '#8ac4e0', loot: 'a frost star' },
  santa: { name: 'Festive Frostbeak', color: '#ff5a6a', loot: 'a giant present' },
};

// The two places you can swing through. Each has its own villains and bosses.
const WORLDS = {
  city: { name: 'The City', bosses: BOSS_ORDER },
  arctic: { name: 'Arctic Wonderland', bosses: ['frostwing', 'yeti', 'walrus', 'santa'] },
  // Reached only through Ultra Pip's Devastating Extinction. Its villains and bosses are a remix of both worlds for now.
  secret: { name: 'The Secret World', bosses: ['frost', 'frostwing', 'crab', 'yeti', 'zombie', 'walrus', 'fire', 'frog', 'santa'] },
};

// Upgrades go up to +50.
const MAX_LEVEL = 50;
// Most Undead Staff allies on screen at once (keeps the game smooth).
const MAX_ALLIES = 40;
// Smoothly shrinks a recharge time from `base` (level 0) toward `min` as the level climbs.
function lvlScale(base, min, lvl) { return min + (base - min) / (1 + 0.2 * lvl); }

// Admin-only secret codes (stored scrambled so they can't just be read here) and the pets each one unlocks.
const SECRET_CODES = [
  { len: 8, hash: 2255512635, pets: ['jolly'], title: 'Jolly Pip' },
  { len: 7, hash: 180798525, pets: ['samurai'], title: 'Samurai Dart' },
  { len: 7, hash: 388204429, pets: ['angel'], title: 'the Angel' },
  { len: 11, hash: 3875824436, special: 'ultra' }, // switches Ultra Pip on/off (after 300 Frostbeak wins)
  { len: 9, hash: 3866700079, special: 'maxall' }, // every power and pet, all at max level
];
// Lifetime Frostbeak wins needed before Ultra Pip can be woken up.
const ULTRA_WINS = 300;
function codeHash(str) { let h = 5381; for (const c of str) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h; }

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rand(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function pointIn(px, py, r) { return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h; }
function circleRect(cx, cy, r, b) {
  const nx = clamp(cx, b.x, b.x + b.w), ny = clamp(cy, b.y, b.y + b.h);
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

// --- drawing helpers ---
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
function ell(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill(); }
function limb(ctx, x1, y1, x2, y2, col, w) {
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function hexPath(ctx, x, y, r, sx = 1) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 3 * i + Math.PI / 6;
    ctx.lineTo(x + Math.cos(a) * r * sx, y + Math.sin(a) * r);
  }
  ctx.closePath();
}
function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  ctx.closePath();
}
function txt(ctx, s, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.strokeStyle = 'rgba(12,6,32,0.9)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
