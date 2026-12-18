'use strict';
// Everything that draws: sky, parallax skyline, world, HUD.

function render(g) {
  const ctx = g.ctx;
  ctx.setTransform(g.scale, 0, 0, g.scale, 0, 0);
  const cam = g.level ? g.cam : { x: g.titleScroll, y: STREET_Y + 40 - VIEW_H - 140 };
  // The world being drawn: the one you're in (the secret world counts), or your pick on the title screen.
  const world = g.level ? g.level.world : g.world, arctic = world === 'arctic', secret = world === 'secret';
  if (secret) { drawSecretSky(ctx, cam, g.time); drawSpinningCubes(ctx, cam, g.time); }
  else if (arctic) { drawArcticSky(ctx, cam, g.time); drawArcticParallax(ctx, cam); }
  else { drawSky(ctx, cam, g.time); drawParallax(ctx, cam); }
  if (!g.level) { if (arctic) drawSnowfall(ctx, cam, g.time); return; }

  ctx.save();
  const sx = g.shake > 0 ? rand(-g.shake, g.shake) : 0, sy = g.shake > 0 ? rand(-g.shake, g.shake) : 0;
  ctx.translate(Math.round(-cam.x + sx), Math.round(-cam.y + sy));
  drawWorld(ctx, g);
  ctx.restore();
  if (arctic) drawSnowfall(ctx, cam, g.time);
  if (secret) drawMotes(ctx, cam, g.time);
  // Devastating Extinction: the world goes dark... then a blinding white flash.
  if (g.dim > 0) { ctx.fillStyle = `rgba(0,0,0,${0.65 * g.dim})`; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  if (g.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, g.flash)})`; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  drawHUD(ctx, g);
}

function drawSky(ctx, cam, time) {
  const gr = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  gr.addColorStop(0, '#0b0924');
  gr.addColorStop(0.45, '#241450');
  gr.addColorStop(0.8, '#5a2470');
  gr.addColorStop(1, '#b8467a');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 70; i++) {
    const x = ((hash(i) * VIEW_W * 2 - cam.x * 0.03) % VIEW_W + VIEW_W) % VIEW_W;
    const y = hash(i + 100) * VIEW_H * 0.55;
    ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(time * (0.5 + hash(i + 7)) + i));
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  const mx = VIEW_W * 0.78 - (cam.x * 0.02) % 200, my = 110;
  ctx.fillStyle = 'rgba(190,250,240,0.12)'; ell(ctx, mx, my, 80, 80);
  ctx.fillStyle = '#d8fff6'; ell(ctx, mx, my, 46, 46);
  ctx.fillStyle = 'rgba(31,224,200,0.25)'; ell(ctx, mx - 12, my - 8, 10, 10); ell(ctx, mx + 14, my + 12, 7, 7);
}

function drawParallax(ctx, cam) {
  const layers = [
    { par: 0.12, color: '#2a1a52', minH: 160, maxH: 340, wb: 90, seed: 3, win: 'rgba(31,224,200,0.25)' },
    { par: 0.3, color: '#1c1340', minH: 120, maxH: 280, wb: 120, seed: 9, win: 'rgba(255,210,122,0.35)' },
  ];
  for (const L of layers) {
    const off = cam.x * L.par;
    const base = VIEW_H + 30 + (STREET_Y + 40 - VIEW_H - cam.y) * L.par;
    const i0 = Math.floor(off / L.wb) - 1, i1 = i0 + Math.ceil(VIEW_W / L.wb) + 3;
    for (let i = i0; i <= i1; i++) {
      const h = L.minH + hash(i * 7.3 + L.seed) * (L.maxH - L.minH);
      const w = L.wb * (0.7 + 0.3 * hash(i + L.seed * 3));
      const x = i * L.wb - off, top = base - h;
      ctx.fillStyle = L.color;
      ctx.fillRect(x, top, w, h + 400);
      ctx.fillStyle = L.win;
      for (let wy = top + 14; wy < Math.min(VIEW_H, top + h); wy += 22) {
        for (let wx = x + 8; wx < x + w - 10; wx += 16) {
          if (hash(i * 13 + wx * 0.7 + wy * 0.31) > 0.72) ctx.fillRect(wx, wy, 5, 8);
        }
      }
    }
  }
}

function drawWorld(ctx, g) {
  const cam = g.cam, L = g.level, x0 = cam.x - 80, x1 = cam.x + VIEW_W + 80;

  const arctic = L.world === 'arctic', secret = L.world === 'secret';
  // street
  ctx.fillStyle = arctic ? '#cfe2f0' : secret ? '#020104' : '#100b1f';
  ctx.fillRect(cam.x - 20, STREET_Y, VIEW_W + 40, 500);
  if (secret) {
    ctx.strokeStyle = 'rgba(230,245,255,0.18)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.floor(cam.x / 60) * 60; x < cam.x + VIEW_W + 60; x += 60) { ctx.moveTo(x, STREET_Y); ctx.lineTo(x, STREET_Y + 400); }
    for (let y = STREET_Y; y < STREET_Y + 400; y += 30) { ctx.moveTo(cam.x - 20, y); ctx.lineTo(cam.x + VIEW_W + 20, y); }
    ctx.stroke();
  } else if (arctic) {
    ctx.fillStyle = '#f4faff'; ctx.fillRect(cam.x - 20, STREET_Y, VIEW_W + 40, 10);
  } else {
  ctx.fillStyle = 'rgba(232,197,71,0.45)';
  for (let x = Math.floor(cam.x / 90) * 90; x < cam.x + VIEW_W + 90; x += 90) ctx.fillRect(x, STREET_Y + 34, 44, 4);
  for (let i = 0; i < 8; i++) {
    const span = VIEW_W + 400;
    const x = cam.x - 200 + (((i * 397 + g.time * (i % 2 ? 260 : -220)) % span) + span) % span;
    ctx.fillStyle = i % 2 ? 'rgba(255,90,110,0.8)' : 'rgba(255,240,190,0.9)';
    ctx.fillRect(x, STREET_Y + (i % 2 ? 18 : 52), 8, 4);
  }
  }

  if (secret) draw3DWorld(ctx, g);
  else {
    for (const b of L.beams) if (b.x + b.w > x0 && b.x < x1) drawBeam(ctx, b, cam, arctic);
    for (const b of L.buildings) if (b.x + b.w > x0 && b.x < x1) (arctic ? drawIceBuilding : drawBuilding)(ctx, b, cam, g.time);
  }

  // street fog
  const fog = ctx.createLinearGradient(0, STREET_Y - 220, 0, STREET_Y + 20);
  fog.addColorStop(0, arctic ? 'rgba(220,240,255,0)' : secret ? 'rgba(0,0,0,0)' : 'rgba(120,60,170,0)');
  fog.addColorStop(1, arctic ? 'rgba(220,240,255,0.55)' : secret ? 'rgba(0,0,0,0.7)' : 'rgba(120,60,170,0.45)');
  ctx.fillStyle = fog;
  ctx.fillRect(cam.x - 20, STREET_Y - 220, VIEW_W + 40, 240);

  if (g.arena) {
    const A = g.arena;
    ctx.fillStyle = `rgba(31,224,200,${0.25 + 0.15 * Math.sin(g.time * 6)})`;
    ctx.fillRect(A.x - 4, cam.y, 6, VIEW_H);
  }

  for (const t of g.iceTrails) {
    ctx.fillStyle = `rgba(200,245,255,${clamp(t.life / 2, 0, 1) * 0.75})`;
    ctx.fillRect(t.x1, t.y - 3, t.x2 - t.x1, 5);
    ctx.fillStyle = `rgba(255,255,255,${clamp(t.life / 2, 0, 1) * 0.8})`;
    for (let x = t.x1 + 10; x < t.x2; x += 37) ctx.fillRect(x, t.y - 3, 8, 1.5);
  }

  for (const tk of L.tokens) {
    if (tk.taken || tk.x < x0 || tk.x > x1) continue;
    const sx = Math.cos(g.time * 3 + tk.t);
    ctx.fillStyle = 'rgba(31,224,200,0.22)'; ell(ctx, tk.x, tk.y, 18, 18);
    ctx.fillStyle = C.teal; hexPath(ctx, tk.x, tk.y, 11, Math.max(0.15, Math.abs(sx))); ctx.fill();
    ctx.fillStyle = C.purple; hexPath(ctx, tk.x, tk.y, 5, Math.max(0.15, Math.abs(sx))); ctx.fill();
  }

  if (g.loot) drawLoot(ctx, g.loot, g.time);


  for (const e of g.enemies) if (e.x + e.w > x0 && e.x < x1) e.draw(ctx, g);
  if (g.boss) g.boss.draw(ctx, g);
  for (const a of g.allies) a.draw(ctx, g);

  for (const p of g.partners) if (p.kind === 'pip') p.draw(ctx, g);
  g.player.draw(ctx, g);
  for (const p of g.partners) if (p.kind !== 'pip') p.draw(ctx, g);

  for (const pr of g.projectiles) pr.draw(ctx);

  // Sparky's chain lightning
  for (const z of g.zaps) {
    ctx.globalAlpha = clamp(z.life / 0.2, 0, 1);
    for (const [col, w] of [[z.color || C.volt, z.straight ? 9 : 5], ['#fff', z.straight ? 3 : 2]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(z.x1, z.y1);
      if (!z.straight) for (let k = 1; k < 6; k++) ctx.lineTo(z.x1 + (z.x2 - z.x1) * k / 6 + rand(-10, 10), z.y1 + (z.y2 - z.y1) * k / 6 + rand(-10, 10));
      ctx.lineTo(z.x2, z.y2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  for (const pa of g.particles) {
    ctx.globalAlpha = clamp(pa.life / pa.max, 0, 1);
    ctx.fillStyle = pa.color;
    ctx.fillRect(pa.x - pa.size / 2, pa.y - pa.size / 2, pa.size, pa.size);
  }
  ctx.globalAlpha = 1;

  for (const pu of g.popups) {
    ctx.globalAlpha = clamp(pu.t, 0, 1);
    txt(ctx, pu.text, pu.x, pu.y, 18, pu.color || '#fff', 'center');
  }
  ctx.globalAlpha = 1;

  if (g.fizz) {
    ctx.strokeStyle = 'rgba(31,224,200,0.5)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(g.fizz.x1, g.fizz.y1); ctx.lineTo(g.fizz.x2, g.fizz.y2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawBuilding(ctx, b, cam, time) {
  const top = b.y, bottom = Math.min(b.y + b.h, cam.y + VIEW_H + 10);
  ctx.fillStyle = C.building;
  ctx.fillRect(b.x, top, b.w, bottom - top);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(b.x + b.w - 10, top, 10, bottom - top);
  ctx.fillStyle = C.buildingEdge;
  ctx.fillRect(b.x, top, 4, bottom - top);

  const cols = Math.floor((b.w - 24) / 26), sx = b.x + (b.w - cols * 26) / 2 + 6;
  const r0 = Math.max(0, Math.floor((cam.y - top - 30) / 34));
  for (let r = r0; ; r++) {
    const wy = top + 30 + r * 34;
    if (wy > bottom) break;
    for (let c = 0; c < cols; c++) {
      const v = hash(b.seed * 31 + r * 7 + c * 13);
      ctx.fillStyle = v > 0.7 ? 'rgba(255,210,122,0.85)' : v > 0.62 ? 'rgba(95,242,224,0.7)' : '#171229';
      ctx.fillRect(sx + c * 26, wy, 14, 18);
    }
  }

  ctx.fillStyle = b.arena ? '#5a4a8a' : C.roof;
  ctx.fillRect(b.x - 4, top - 6, b.w + 8, 10);
  if (b.arena) {
    ctx.strokeStyle = 'rgba(31,224,200,0.35)'; ctx.lineWidth = 3;
    for (let x = b.x + 60; x < b.x + b.w - 40; x += 120) {
      ctx.beginPath(); ctx.moveTo(x, top - 1); ctx.lineTo(x + 50, top - 1); ctx.stroke();
    }
  }

  if (b.deco === 'tank') {
    const x = b.x + b.w * 0.65;
    limb(ctx, x - 14, top - 6, x - 10, top - 36, '#3b3150', 3);
    limb(ctx, x + 14, top - 6, x + 10, top - 36, '#3b3150', 3);
    ctx.fillStyle = '#4d3a5a'; rr(ctx, x - 20, top - 70, 40, 36, 6); ctx.fill();
    ctx.fillStyle = '#3b2c48'; ctx.beginPath(); ctx.moveTo(x - 22, top - 70); ctx.lineTo(x, top - 86); ctx.lineTo(x + 22, top - 70); ctx.fill();
  } else if (b.deco === 'antenna') {
    const x = b.x + b.w * 0.4;
    limb(ctx, x, top - 6, x, top - 80, '#4a4060', 3);
    limb(ctx, x - 10, top - 50, x + 10, top - 50, '#4a4060', 2);
    ctx.fillStyle = Math.sin(time * 4 + b.seed) > 0 ? '#ff4d6d' : '#5a2030';
    ell(ctx, x, top - 82, 4, 4);
  } else if (b.deco === 'vents') {
    ctx.fillStyle = '#3a3050';
    ctx.fillRect(b.x + 24, top - 22, 30, 16);
    ctx.fillRect(b.x + 64, top - 16, 20, 10);
  }
}

function drawBeam(ctx, b, cam, arctic) {
  if (arctic) {
    ctx.strokeStyle = 'rgba(200,230,250,0.45)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(b.x + 8, b.y); ctx.lineTo(b.x + 30, cam.y - 10);
    ctx.moveTo(b.x + b.w - 8, b.y); ctx.lineTo(b.x + b.w - 30, cam.y - 10);
    ctx.stroke();
    ctx.fillStyle = '#7ab8dc'; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(b.x + 4, b.y + 5, b.w - 8, 2);
    ctx.fillStyle = '#ffffff'; rr(ctx, b.x - 3, b.y - 5, b.w + 6, 8, 4); ctx.fill(); // snow on top
    ctx.fillStyle = '#d6f2ff';
    for (let x = b.x + 10; x < b.x + b.w - 6; x += 22) {
      ctx.beginPath(); ctx.moveTo(x, b.y + b.h); ctx.lineTo(x + 3, b.y + b.h + 8 + hash(x) * 8); ctx.lineTo(x + 6, b.y + b.h); ctx.fill();
    }
    return;
  }
  ctx.strokeStyle = 'rgba(170,160,200,0.45)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(b.x + 8, b.y); ctx.lineTo(b.x + 30, cam.y - 10);
  ctx.moveTo(b.x + b.w - 8, b.y); ctx.lineTo(b.x + b.w - 30, cam.y - 10);
  ctx.stroke();
  ctx.fillStyle = '#5b5276';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = '#7a6f9a';
  ctx.fillRect(b.x, b.y, b.w, 3);
  ctx.strokeStyle = '#3e3656'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = b.x; x < b.x + b.w - 10; x += 16) { ctx.moveTo(x, b.y + 3); ctx.lineTo(x + 16, b.y + b.h); }
  ctx.stroke();
}

function drawLoot(ctx, l, time) {
  const y = l.y + Math.sin(time * 4) * 5;
  ctx.save();
  ctx.translate(l.x, y);
  ctx.fillStyle = { frost: 'rgba(190,240,255,0.3)', frog: 'rgba(140,255,60,0.3)', fire: 'rgba(255,120,40,0.35)', zombie: 'rgba(199,155,255,0.35)', crab: 'rgba(255,233,74,0.35)' }[l.kind] || 'rgba(190,240,255,0.35)';
  ell(ctx, 0, 0, 30 + Math.sin(time * 8) * 4, 30 + Math.sin(time * 8) * 4);
  if (l.kind === 'fire') {
    ctx.rotate(-0.6 + Math.sin(time * 3) * 0.2);
    ctx.scale(1.6, 1.6);
    drawIcon(ctx, 'fire');
  } else if (l.kind === 'zombie') {
    ctx.scale(1.5, 1.5);
    drawIcon(ctx, Save.data.hasStaff ? 'shadow' : 'staff');
  } else if (WORLDS.arctic.bosses.includes(l.kind)) {
    ctx.scale(1.6, 1.6);
    drawIcon(ctx, l.kind === 'santa' ? 'present' : 'star');
  } else if (l.kind === 'crab') {
    ctx.scale(1.6, 1.6);
    drawIcon(ctx, 'sparky');
  } else if (l.kind === 'frost') {
    ctx.rotate(time * 1.5);
    ctx.fillStyle = C.ice;
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(12, 0); ctx.lineTo(0, 22); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  } else {
    ctx.fillStyle = '#efe0b0'; rr(ctx, -16, -10, 32, 20, 4); ctx.fill();
    ctx.fillStyle = '#7a3c1a'; ctx.fillRect(-20, -12, 6, 24); ctx.fillRect(14, -12, 6, 24);
    ctx.fillStyle = C.frogDark; ctx.fillRect(-8, -5, 16, 3); ctx.fillRect(-8, 1, 12, 3);
  }
  ctx.restore();
}

// ---------- HUD ----------
function drawHUD(ctx, g) {
  const p = g.player;
  ctx.save();

  for (let i = 0; i < p.maxHearts; i++) {
    heartPath(ctx, 36 + i * 40, 18, 30);
    ctx.fillStyle = i < p.hearts ? (p.poison > 0 ? C.poison : C.purpleLight) : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke();
  }
  if (p.poison > 0) txt(ctx, 'POISONED — grab a token!', 18, 74, 16, C.poison);

  txt(ctx, String(g.score()), VIEW_W - 20, 42, 30, '#ffffff', 'right', 900);
  txt(ctx, `${g.distance()} m   ·   Best ${Save.data.highScore}`, VIEW_W - 20, 66, 15, C.teal, 'right', 700);

  if (g.boss) {
    const B = g.boss, w = 460, x = VIEW_W / 2 - w / 2, y = 24;
    txt(ctx, B.name, VIEW_W / 2, y, 20, B.color, 'center', 900);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x, y + 8, w, 14, 7); ctx.fill();
    ctx.fillStyle = B.color; rr(ctx, x, y + 8, Math.max(0.01, w * B.hp / B.maxHp), 14, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5; rr(ctx, x, y + 8, w, 14, 7); ctx.stroke();
  } else {
    const nb = g.gauntlet ? null : g.nextBossInfo();
    if (g.gauntlet) txt(ctx, `GAUNTLET · ${BOSS_INFO[g.gauntlet].name} · beaten ${g.run.bossesBeaten} · next round coming...`, VIEW_W / 2, 30, 15, BOSS_INFO[g.gauntlet].color, 'center', 700);
    if (nb) txt(ctx, `${nb.name} in ${nb.dist} m`, VIEW_W / 2, 30, 15, nb.color, 'center', 700);
  }

  drawGadgets(ctx, g);
  if (g.gauntlet) txt(ctx, 'Esc: leave the gauntlet', VIEW_W - 20, VIEW_H - 20, 14, 'rgba(255,255,255,0.7)', 'right', 700);

  const bn = g.banners[0];
  if (bn) {
    const a = clamp(Math.min(bn.t, 2.8 - bn.t) * 4, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(12,6,32,0.55)'; ctx.fillRect(0, 170, VIEW_W, 110);
    txt(ctx, bn.text, VIEW_W / 2, 230, 52, bn.color || C.teal, 'center', 900);
    if (bn.sub) txt(ctx, bn.sub, VIEW_W / 2, 264, 20, '#ffffff', 'center', 700);
    ctx.globalAlpha = 1;
  }
  if (g.toast) {
    ctx.globalAlpha = clamp(g.toast.t * 2, 0, 1);
    txt(ctx, g.toast.text, VIEW_W / 2, VIEW_H - 96, 20, g.toast.color || '#fff', 'center', 800);
    ctx.globalAlpha = 1;
  }

  if (Input.mouse.inside) {
    const mx = Input.mouse.x, my = Input.mouse.y;
    ctx.strokeStyle = C.teal; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx, my, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx - 15, my); ctx.lineTo(mx - 5, my); ctx.moveTo(mx + 5, my); ctx.lineTo(mx + 15, my);
    ctx.moveTo(mx, my - 15); ctx.lineTo(mx, my - 5); ctx.moveTo(mx, my + 5); ctx.lineTo(mx, my + 15); ctx.stroke();
  }
  ctx.restore();
}

function drawGadgets(ctx, g) {
  const R = g.run, p = g.player, items = [];
  // `ready` = 0..1 fill of the recharge bar for automatic powers.
  if (R.freezeWebs) items.push({ label: 'Freeze' + (R.frostLevel ? ' +' + R.frostLevel : ''), icon: 'freeze', ready: 1 - clamp(p.freezeCd / p.freezeEvery(R), 0, 1) });
  if (R.hasBlowgun) items.push({ label: 'Blowgun' + (R.ninjaLevel ? ' +' + R.ninjaLevel : ''), icon: 'blowgun', ready: 1 - clamp(p.blowCd / p.blowEvery(R), 0, 1) });
  if (R.hasSmoke) items.push({ label: p.smoke > 0 ? 'Hidden!' : 'Smoke', icon: 'smoke', ready: p.smoke > 0 ? 1 : 1 - clamp(p.smokeCd / p.smokeEvery(R), 0, 1) });
  if (R.hasStaff) items.push({ label: 'Staff' + (R.staffLevel ? ' +' + R.staffLevel : ''), icon: 'staff', ready: 1 - clamp(p.staffCd / p.staffEvery(R), 0, 1) });
  if (R.hasFire) items.push({ label: 'Fire' + (R.fireLevel ? ' +' + R.fireLevel : ''), icon: 'fire', ready: 1 - clamp(p.fireCd / p.fireEvery(R), 0, 1) });
  for (const pt of g.partners) items.push({ label: pt.name + (pt.level() ? ' +' + pt.level() : ''), icon: pt.kind, ready: pt.kind === 'ultra' ? pt.ultraCharge() : undefined });
  let x = 18;
  const y = VIEW_H - 74;
  for (const it of items) {
    ctx.fillStyle = 'rgba(20,10,50,0.75)'; rr(ctx, x, y, 60, 60, 10); ctx.fill();
    ctx.strokeStyle = C.purple; ctx.lineWidth = 2; ctx.stroke();
    if (it.ready !== undefined) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x + 6, y + 4, 48, 4);
      ctx.fillStyle = it.ready >= 1 ? C.teal : C.purpleLight; ctx.fillRect(x + 6, y + 4, 48 * it.ready, 4);
    }
    ctx.save(); ctx.translate(x + 30, y + 28); drawIcon(ctx, it.icon); ctx.restore();
    txt(ctx, it.label, x + 30, y + 54, 11, '#fff', 'center', 700);
    x += 68;
  }
}

function drawIcon(ctx, icon) {
  // Newer pets draw their icon with the pet's own drawing code.
  const own = { flurry: ['drawCinder', true], yuki: ['drawYuki'], tusky: ['drawTusky'], jolly: ['drawSleigh'], samurai: ['drawDart', true], angel: ['drawAngel'], ultra: ['drawUltra'] }[icon];
  if (own) {
    const stub = { anim: Date.now() / 1000, flap: 0, puff: 0, boo: 0, mode: 'float', moving: false };
    ctx.save();
    const sc = icon === 'jolly' ? 0.75 : icon === 'angel' ? 0.62 : icon === 'ultra' ? 0.6 : 1;
    ctx.scale(sc, sc);
    ctx.translate(0, icon === 'jolly' ? 24 : icon === 'samurai' ? 16 : icon === 'angel' ? 23 : icon === 'ultra' ? 20 : 14);
    Partner.prototype[own[0]].call(stub, ctx, own[1]);
    ctx.restore();
    return;
  }
  if (icon === 'freeze') {
    ctx.strokeStyle = C.ice; ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.lineTo(-Math.cos(a) * 14, -Math.sin(a) * 14); ctx.stroke();
    }
  } else if (icon === 'blowgun') {
    limb(ctx, -16, 10, 16, -10, '#c9a55a', 5);
    ctx.fillStyle = '#8a6a2a'; ctx.fillRect(-5, -2, 3, 6); ctx.fillRect(6, -8, 3, 6);
  } else if (icon === 'smoke') {
    ctx.fillStyle = C.purpleLight; ell(ctx, -6, 2, 10, 8);
    ctx.fillStyle = C.teal; ell(ctx, 6, -2, 9, 8);
    ctx.fillStyle = '#ddd'; ell(ctx, 0, -8, 7, 6);
  } else if (icon === 'pip') {
    ctx.fillStyle = '#15161f'; ell(ctx, 0, 0, 12, 14);
    ctx.fillStyle = '#f4f7ff'; ell(ctx, 1, 3, 8, 9);
    ctx.fillStyle = C.teal; ctx.fillRect(-11, -6, 22, 4);
    ctx.fillStyle = '#ff9a2e'; ctx.beginPath(); ctx.moveTo(6, -10); ctx.lineTo(15, -8); ctx.lineTo(6, -6); ctx.fill();
    ctx.fillStyle = '#fff'; ell(ctx, 3, -11, 2.5, 2.5);
  } else if (icon === 'fire') {
    ctx.fillStyle = 'rgba(255,110,40,0.35)'; ell(ctx, 0, 0, 16, 9);
    ctx.fillStyle = C.fire; ell(ctx, 0, 0, 14, 5);
    ctx.fillStyle = C.ember; ell(ctx, 4, 0, 6, 2.5);
    ctx.strokeStyle = C.ember; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(14, 0); ctx.stroke();
  } else if (icon === 'shadow') {
    ctx.fillStyle = 'rgba(199,155,255,0.35)'; ell(ctx, 0, 0, 15, 14);
    ctx.fillStyle = C.bone; ell(ctx, 0, -2, 11, 10); rr(ctx, -6, 4, 12, 6, 2); ctx.fill();
    ctx.fillStyle = '#1a1030'; ell(ctx, -4, -2, 3.6, 4.2); ell(ctx, 4.5, -2, 3.6, 4.2);
    ctx.fillStyle = '#fff'; ell(ctx, -3, -3.6, 1.4, 1.4); ell(ctx, 5.5, -3.6, 1.4, 1.4);
    ctx.fillStyle = 'rgba(255,130,170,0.7)'; ell(ctx, -8, 3, 2.2, 1.3); ell(ctx, 8.5, 3, 2.2, 1.3);
  } else if (icon === 'star') {
    ctx.rotate(Math.sin(Date.now() / 300) * 0.2);
    ctx.fillStyle = C.ice; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 15, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  } else if (icon === 'present') {
    ctx.fillStyle = '#e8283a'; ctx.fillRect(-13, -9, 26, 22);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-3, -9, 6, 22); ctx.fillRect(-13, -1, 26, 5);
    ell(ctx, -6, -12, 6, 4); ell(ctx, 6, -12, 6, 4);
  } else if (icon === 'staff') {
    ctx.fillStyle = 'rgba(157,255,138,0.35)'; ell(ctx, 8, -12, 10, 10);
    limb(ctx, -10, 16, 8, -8, '#8a6a4a', 4);
    ctx.fillStyle = C.bone; ell(ctx, 8, -12, 7, 6.5); ctx.fillRect(4, -8, 8, 4);
    ctx.fillStyle = '#111'; ell(ctx, 5.5, -12, 1.8, 2.2); ell(ctx, 10.5, -12, 1.8, 2.2);
    ctx.fillStyle = C.undead; ell(ctx, 5.5, -12, 0.8, 0.8); ell(ctx, 10.5, -12, 0.8, 0.8);
  } else if (icon === 'sparky') {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) limb(ctx, s * (4 + i * 4), 2, s * (9 + i * 4), 10, '#2c3e54', 2);
    ctx.fillStyle = C.steel; ell(ctx, 0, 0, 13, 8);
    ctx.fillStyle = C.volt; ell(ctx, 0, 0, 3, 3);
    ctx.fillStyle = '#4a6a8a'; ell(ctx, -15, -4, 5, 4); ell(ctx, 15, -4, 5, 4);
    for (const ex of [-4, 4]) { limb(ctx, ex, -6, ex, -12, '#2c3e54', 1.5); ctx.fillStyle = '#fff'; ell(ctx, ex, -13, 2.6, 2.6); ctx.fillStyle = '#111'; ell(ctx, ex, -13, 1.2, 1.4); }
  } else if (icon === 'cinder') {
    ctx.fillStyle = C.fire;
    ctx.beginPath(); ctx.moveTo(-3, -9); ctx.lineTo(0, -19); ctx.lineTo(4, -9); ctx.fill();
    ctx.fillStyle = '#ff9a3e'; ell(ctx, 0, 0, 12, 11);
    ctx.fillStyle = '#ffe08a'; ell(ctx, 2, 4, 7, 5);
    ctx.fillStyle = '#1a1030'; ell(ctx, 4, -3, 2.8, 3.4);
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(16, 0); ctx.lineTo(10, 2); ctx.fill();
  } else if (icon === 'dart') {
    ctx.fillStyle = C.frog; ell(ctx, 0, 2, 14, 9);
    ctx.fillStyle = C.frog; ell(ctx, -6, -8, 5, 5); ell(ctx, 6, -8, 5, 5);
    ctx.fillStyle = '#111'; ell(ctx, -6, -8, 2, 2.5); ell(ctx, 6, -8, 2, 2.5);
    ctx.fillStyle = C.teal; ctx.fillRect(-13, -4, 26, 3);
  }
}

// ---------- Arctic Wonderland ----------
function drawArcticSky(ctx, cam, time) {
  const gr = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  gr.addColorStop(0, '#04122a');
  gr.addColorStop(0.5, '#0c3456');
  gr.addColorStop(0.85, '#2a6f93');
  gr.addColorStop(1, '#8fd0e8');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 80; i++) {
    const x = ((hash(i) * VIEW_W * 2 - cam.x * 0.03) % VIEW_W + VIEW_W) % VIEW_W;
    const y = hash(i + 100) * VIEW_H * 0.5;
    ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(time * (0.5 + hash(i + 7)) + i));
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y, 2, 2);
  }
  // northern lights
  const bands = [['rgba(80,255,170,0.16)', 120, 0], ['rgba(60,220,255,0.13)', 170, 1.7], ['rgba(190,120,255,0.11)', 220, 3.1]];
  for (const [col, y0, ph] of bands) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    for (let x = 0; x <= VIEW_W; x += 40) ctx.lineTo(x, y0 + Math.sin(x * 0.006 + time * 0.4 + ph - cam.x * 0.0004) * 40);
    for (let x = VIEW_W; x >= 0; x -= 40) ctx.lineTo(x, y0 + 70 + Math.sin(x * 0.008 + time * 0.3 + ph) * 30);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const mx = VIEW_W * 0.8 - (cam.x * 0.02) % 200, my = 100;
  ctx.fillStyle = 'rgba(220,240,255,0.12)'; ell(ctx, mx, my, 70, 70);
  ctx.fillStyle = '#eef8ff'; ell(ctx, mx, my, 40, 40);
}

function drawArcticParallax(ctx, cam) {
  // far snowy mountains
  const off = cam.x * 0.08, base = VIEW_H + 40 + (STREET_Y + 40 - VIEW_H - cam.y) * 0.08;
  const wb = 260, i0 = Math.floor(off / wb) - 1;
  for (let i = i0; i <= i0 + Math.ceil(VIEW_W / wb) + 3; i++) {
    const h = 260 + hash(i * 3.7 + 1) * 220, x = i * wb - off + hash(i) * 60;
    ctx.fillStyle = '#26557a';
    ctx.beginPath(); ctx.moveTo(x - 200, base); ctx.lineTo(x, base - h); ctx.lineTo(x + 200, base); ctx.fill();
    ctx.fillStyle = '#e8f6ff';
    ctx.beginPath(); ctx.moveTo(x - 56, base - h + 78); ctx.lineTo(x, base - h); ctx.lineTo(x + 56, base - h + 78);
    ctx.lineTo(x + 26, base - h + 64); ctx.lineTo(x + 6, base - h + 84); ctx.lineTo(x - 20, base - h + 62); ctx.fill();
  }
  // nearer: a little snowy town with warm windows
  const L = { par: 0.3, wb: 120, seed: 9 };
  const o2 = cam.x * L.par, b2 = VIEW_H + 30 + (STREET_Y + 40 - VIEW_H - cam.y) * L.par;
  const j0 = Math.floor(o2 / L.wb) - 1;
  for (let i = j0; i <= j0 + Math.ceil(VIEW_W / L.wb) + 3; i++) {
    const h = 110 + hash(i * 7.3 + L.seed) * 150, w = L.wb * (0.7 + 0.3 * hash(i + 27));
    const x = i * L.wb - o2, top = b2 - h;
    ctx.fillStyle = '#163a58';
    ctx.fillRect(x, top, w, h + 400);
    ctx.beginPath(); ctx.moveTo(x - 6, top); ctx.lineTo(x + w / 2, top - 30); ctx.lineTo(x + w + 6, top); ctx.fill(); // peaked roof
    ctx.fillStyle = 'rgba(240,250,255,0.85)';
    ctx.beginPath(); ctx.moveTo(x - 6, top); ctx.lineTo(x + w / 2, top - 30); ctx.lineTo(x + w + 6, top); ctx.lineTo(x + w / 2, top - 20); ctx.fill();
    ctx.fillStyle = 'rgba(255,200,110,0.55)';
    for (let wy = top + 16; wy < Math.min(VIEW_H, top + h); wy += 26) {
      for (let wx = x + 10; wx < x + w - 12; wx += 20) if (hash(i * 13 + wx * 0.7 + wy * 0.31) > 0.6) ctx.fillRect(wx, wy, 7, 9);
    }
  }
}

function drawSnowfall(ctx, cam, time) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 90; i++) {
    const sp = 30 + hash(i + 5) * 50, sz = 1.5 + hash(i + 9) * 2.5;
    const x = ((hash(i) * VIEW_W + Math.sin(time * 0.8 + i) * 20 - cam.x * (0.3 + hash(i + 3) * 0.5)) % VIEW_W + VIEW_W) % VIEW_W;
    const y = ((hash(i + 50) * VIEW_H + time * sp - cam.y * 0.4) % VIEW_H + VIEW_H) % VIEW_H;
    ctx.fillRect(x, y, sz, sz);
  }
}

function drawIceBuilding(ctx, b, cam, time) {
  const top = b.y, bottom = Math.min(b.y + b.h, cam.y + VIEW_H + 10);
  ctx.fillStyle = '#3a6e96';
  ctx.fillRect(b.x, top, b.w, bottom - top);
  // ice-block rows
  ctx.strokeStyle = 'rgba(170,220,250,0.35)'; ctx.lineWidth = 2;
  const r0 = Math.max(0, Math.floor((cam.y - top) / 28));
  ctx.beginPath();
  for (let r = r0; ; r++) {
    const y = top + r * 28;
    if (y > bottom) break;
    ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y);
    for (let x = b.x + (r % 2 ? 20 : 44); x < b.x + b.w; x += 48) { ctx.moveTo(x, y); ctx.lineTo(x, y + 28); }
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,20,50,0.25)'; ctx.fillRect(b.x + b.w - 10, top, 10, bottom - top);
  ctx.fillStyle = 'rgba(220,245,255,0.5)'; ctx.fillRect(b.x, top, 4, bottom - top);
  // warm round windows
  const cols = Math.floor((b.w - 24) / 40), sx = b.x + (b.w - cols * 40) / 2 + 13;
  const w0 = Math.max(0, Math.floor((cam.y - top - 40) / 56));
  for (let r = w0; ; r++) {
    const wy = top + 46 + r * 56;
    if (wy > bottom) break;
    for (let c = 0; c < cols; c++) {
      const v = hash(b.seed * 31 + r * 7 + c * 13);
      ctx.fillStyle = v > 0.55 ? 'rgba(255,200,110,0.9)' : '#1d3f5e';
      ell(ctx, sx + c * 40, wy, 7, 9);
    }
  }
  // snowy roof with drips and icicles
  ctx.fillStyle = b.arena ? '#e0f4ff' : '#ffffff';
  rr(ctx, b.x - 6, top - 10, b.w + 12, 16, 8); ctx.fill();
  for (let x = b.x + 8; x < b.x + b.w - 8; x += 30) ell(ctx, x + hash(x + b.seed) * 10, top + 5, 7, 5 + hash(x) * 4);
  ctx.fillStyle = '#d6f2ff';
  for (let x = b.x + 6; x < b.x + b.w - 6; x += 18) {
    const len = 6 + hash(x * 1.3 + b.seed) * 16;
    ctx.beginPath(); ctx.moveTo(x, top + 4); ctx.lineTo(x + 3, top + 4 + len); ctx.lineTo(x + 6, top + 4); ctx.fill();
  }
  if (b.arena) {
    ctx.strokeStyle = `rgba(160,230,255,${0.35 + 0.15 * Math.sin(time * 4)})`; ctx.lineWidth = 3;
    for (let x = b.x + 60; x < b.x + b.w - 40; x += 120) { ctx.beginPath(); ctx.moveTo(x, top - 10); ctx.lineTo(x + 50, top - 10); ctx.stroke(); }
  }

  const deco = { tank: 'igloo', antenna: 'pine', vents: 'snowman', home: 'home' }[b.deco];
  const gy = top - 10;
  if (deco === 'igloo' || deco === 'home') {
    const x = b.x + b.w * (deco === 'home' ? 0.55 : 0.62);
    ctx.fillStyle = '#f4faff'; ctx.beginPath(); ctx.arc(x, gy, 40, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#b8d8ec'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const r of [14, 27]) { ctx.moveTo(x - Math.sqrt(1600 - r * r), gy - r); ctx.lineTo(x + Math.sqrt(1600 - r * r), gy - r); }
    ctx.stroke();
    ctx.fillStyle = '#1d3f5e'; ctx.beginPath(); ctx.arc(x + 16, gy, 13, Math.PI, 0); ctx.fill();
    if (deco === 'home') {
      // Pip's birthplace
      ctx.fillStyle = 'rgba(255,200,110,0.9)'; ctx.beginPath(); ctx.arc(x + 16, gy, 8, Math.PI, 0); ctx.fill();
      limb(ctx, x - 70, gy, x - 70, gy - 52, '#7a5a3a', 4);
      ctx.fillStyle = '#9a7a52'; rr(ctx, x - 118, gy - 74, 96, 30, 5); ctx.fill();
      txt(ctx, "Pip's Home", x - 70, gy - 54, 15, '#fff6d8', 'center', 800);
      ctx.fillStyle = C.teal; rr(ctx, x - 6, gy - 46, 22, 5, 2); ctx.fill(); // a little teal scarf on the igloo
    }
  } else if (deco === 'pine') {
    const x = b.x + b.w * 0.4;
    ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x - 4, gy - 14, 8, 14);
    for (let i = 0; i < 3; i++) {
      const w = 34 - i * 9, y = gy - 12 - i * 22;
      ctx.fillStyle = '#1f5a46'; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x, y - 34); ctx.lineTo(x + w, y); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - w * 0.5, y - 17); ctx.lineTo(x, y - 34); ctx.lineTo(x + w * 0.5, y - 17); ctx.fill();
    }
    ctx.fillStyle = Math.sin(time * 3 + b.seed) > 0 ? '#ffd23f' : '#ff5a6a'; ell(ctx, x, gy - 80, 4, 4);
  } else if (deco === 'snowman') {
    const x = b.x + 40;
    ctx.fillStyle = '#ffffff'; ell(ctx, x, gy - 14, 16, 14); ell(ctx, x, gy - 38, 11, 10);
    ctx.fillStyle = '#111'; ell(ctx, x + 3, gy - 41, 1.5, 1.5); ell(ctx, x + 8, gy - 41, 1.5, 1.5);
    ctx.fillStyle = '#ff9a2e'; ctx.beginPath(); ctx.moveTo(x + 6, gy - 38); ctx.lineTo(x + 18, gy - 37); ctx.lineTo(x + 6, gy - 35); ctx.fill();
    ctx.fillStyle = '#e8283a'; ctx.fillRect(x - 10, gy - 30, 20, 4);
    limb(ctx, x - 14, gy - 20, x - 28, gy - 30, '#5a3a2a', 2); limb(ctx, x + 14, gy - 20, x + 28, gy - 30, '#5a3a2a', 2);
  }
}

// ---------- The Secret World (Experiment 0) ----------
function drawSecretSky(ctx, cam, time) {
  const gr = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  gr.addColorStop(0, '#000000');
  gr.addColorStop(1, '#0a0714');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 60; i++) {
    const x = ((hash(i + 300) * VIEW_W * 2 - cam.x * 0.02) % VIEW_W + VIEW_W) % VIEW_W;
    const y = hash(i + 400) * VIEW_H * 0.7;
    ctx.globalAlpha = 0.2 + 0.6 * Math.abs(Math.sin(time * (0.3 + hash(i + 9)) + i));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
  // a huge, faint ring hanging in the dark
  const cx = VIEW_W * 0.72 - (cam.x * 0.015) % 300, cy = 170;
  ctx.strokeStyle = 'rgba(230,245,255,0.18)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, 90, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([14, 22]); ctx.lineDashOffset = -time * 20;
  ctx.strokeStyle = 'rgba(230,245,255,0.3)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, 112, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
  ctx.fillStyle = 'rgba(230,245,255,0.08)'; ell(ctx, cx, cy, 70, 70);
}


function drawMotes(ctx, cam, time) {
  // little specks of white drifting upward
  ctx.fillStyle = 'rgba(230,245,255,0.6)';
  for (let i = 0; i < 50; i++) {
    const x = ((hash(i + 70) * VIEW_W + Math.sin(time * 0.5 + i) * 15 - cam.x * 0.4) % VIEW_W + VIEW_W) % VIEW_W;
    const y = ((hash(i + 90) * VIEW_H - time * (15 + hash(i) * 25) - cam.y * 0.4) % VIEW_H + VIEW_H) % VIEW_H;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
}

function drawVoidBuilding(ctx, b, cam, time) {
  const top = b.y, bottom = Math.min(b.y + b.h, cam.y + VIEW_H + 10);
  ctx.fillStyle = '#050409';
  ctx.fillRect(b.x, top, b.w, bottom - top);
  // glowing white edges
  ctx.strokeStyle = b.arena ? `rgba(230,245,255,${0.6 + 0.3 * Math.sin(time * 4)})` : 'rgba(230,245,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b.x, bottom); ctx.lineTo(b.x, top); ctx.lineTo(b.x + b.w, top); ctx.lineTo(b.x + b.w, bottom);
  ctx.stroke();
  // thin white slit windows, mostly dark
  const cols = Math.floor((b.w - 24) / 30), sx = b.x + (b.w - cols * 30) / 2 + 8;
  const r0 = Math.max(0, Math.floor((cam.y - top - 30) / 40));
  for (let r = r0; ; r++) {
    const wy = top + 34 + r * 40;
    if (wy > bottom) break;
    for (let c = 0; c < cols; c++) {
      const v = hash(b.seed * 17 + r * 11 + c * 5);
      if (v > 0.8) { ctx.fillStyle = `rgba(230,245,255,${0.4 + 0.4 * Math.abs(Math.sin(time + v * 10))})`; ctx.fillRect(sx + c * 30, wy, 12, 2); }
    }
  }
}


// ---------- 3D mode (the Secret World) ----------
// Gameplay still happens on the flat front plane; buildings and beams get real depth,
// drawn in perspective toward a vanishing point in the middle of the screen.
const DEPTH_F = 900; // camera distance: smaller = stronger perspective

function proj(vp, x, y, z) {
  const k = DEPTH_F / (DEPTH_F + z);
  return [vp.x + (x - vp.x) * k, vp.y + (y - vp.y) * k];
}

function face(ctx, vp, pts, fill, edge) {
  ctx.beginPath();
  pts.forEach((p, i) => { const q = proj(vp, p[0], p[1], p[2]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.stroke();
}

// A solid block from (x, y) to (x + w, yb), D deep. Only the faces you can see get drawn.
function box3D(ctx, vp, x, y, w, yb, D, edge) {
  if (y > vp.y) face(ctx, vp, [[x, y, 0], [x + w, y, 0], [x + w, y, D], [x, y, D]], '#15121f', edge);          // top
  if (yb < vp.y) face(ctx, vp, [[x, yb, 0], [x + w, yb, 0], [x + w, yb, D], [x, yb, D]], '#0b0912', edge);       // bottom
  if (x > vp.x) face(ctx, vp, [[x, y, 0], [x, y, D], [x, yb, D], [x, yb, 0]], '#0d0b16', edge);                  // left side
  if (x + w < vp.x) face(ctx, vp, [[x + w, y, 0], [x + w, y, D], [x + w, yb, D], [x + w, yb, 0]], '#0d0b16', edge); // right side
}

function draw3DWorld(ctx, g) {
  const cam = g.cam, L = g.level, t = g.time;
  const vp = { x: cam.x + VIEW_W / 2, y: cam.y + VIEW_H * 0.42 };
  const bottom = cam.y + VIEW_H + 40;

  // a glowing grid floor that runs off into the distance
  if (STREET_Y < bottom) {
    ctx.strokeStyle = 'rgba(230,245,255,0.16)'; ctx.lineWidth = 1;
    ctx.beginPath();
    const far = 2600;
    for (let x = Math.floor((cam.x - 600) / 80) * 80; x < cam.x + VIEW_W + 600; x += 80) {
      const a = proj(vp, x, STREET_Y, 0), b = proj(vp, x, STREET_Y, far);
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    }
    for (let z = 0; z < far; z += 120) {
      const a = proj(vp, cam.x - 900, STREET_Y, z), b = proj(vp, cam.x + VIEW_W + 900, STREET_Y, z);
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    }
    ctx.stroke();
  }

  // Every block, drawn from the outside in so nearer ones cover the sides of farther ones.
  const blocks = [];
  for (const b of L.buildings) if (b.x + b.w > cam.x - 500 && b.x < cam.x + VIEW_W + 500) blocks.push({ b, D: 260, beam: false });
  for (const b of L.beams) if (b.x + b.w > cam.x - 500 && b.x < cam.x + VIEW_W + 500) blocks.push({ b, D: 110, beam: true });
  blocks.sort((p, q) => Math.abs(q.b.x + q.b.w / 2 - vp.x) - Math.abs(p.b.x + p.b.w / 2 - vp.x));
  for (const { b, D, beam } of blocks) {
    if (beam) {
      // hanging cables, front and back
      ctx.strokeStyle = 'rgba(230,245,255,0.2)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (const z of [0, D]) for (const cx of [b.x + 8, b.x + b.w - 8]) {
        const a = proj(vp, cx, b.y, z), top = proj(vp, cx + (cx < b.x + b.w / 2 ? 22 : -22), cam.y - 40, z);
        ctx.moveTo(a[0], a[1]); ctx.lineTo(top[0], top[1]);
      }
      ctx.stroke();
      box3D(ctx, vp, b.x, b.y, b.w, b.y + b.h, D, 'rgba(230,245,255,0.55)');
      drawVoidBeamFront(ctx, b);
    } else {
      const yb = Math.min(b.y + b.h, bottom);
      box3D(ctx, vp, b.x, b.y, b.w, yb, D, b.arena ? `rgba(230,245,255,${0.6 + 0.3 * Math.sin(t * 4)})` : 'rgba(230,245,255,0.45)');
      drawVoidBuilding(ctx, b, cam, t);
    }
  }
}

function drawVoidBeamFront(ctx, b) {
  ctx.fillStyle = '#000000'; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = 'rgba(230,245,255,0.7)'; ctx.lineWidth = 1.5; ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
}

// Wireframe cubes turning slowly in the dark sky.
function drawSpinningCubes(ctx, cam, time) {
  const corners = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) corners.push([x, y, z]);
  const edges = [];
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
    const d = corners[i].reduce((n, v, k) => n + (v !== corners[j][k] ? 1 : 0), 0);
    if (d === 1) edges.push([i, j]);
  }
  for (let n = 0; n < 7; n++) {
    const par = 0.05 + hash(n + 40) * 0.12;
    const cx = ((hash(n + 50) * VIEW_W * 1.6 - cam.x * par) % (VIEW_W + 300) + VIEW_W + 300) % (VIEW_W + 300) - 150;
    const cy = 80 + hash(n + 60) * 300 + Math.sin(time * 0.7 + n) * 12;
    const size = 18 + hash(n + 70) * 34, ay = time * (0.3 + hash(n) * 0.5) + n, ax = time * 0.25 + n * 2;
    const pts = corners.map(([x, y, z]) => {
      const x1 = x * Math.cos(ay) + z * Math.sin(ay), z1 = -x * Math.sin(ay) + z * Math.cos(ay);
      const y1 = y * Math.cos(ax) - z1 * Math.sin(ax), z2 = y * Math.sin(ax) + z1 * Math.cos(ax);
      const k = 4 / (4 + z2);
      return [cx + x1 * size * k, cy + y1 * size * k];
    });
    ctx.strokeStyle = `rgba(230,245,255,${0.15 + 0.2 * hash(n + 80)})`; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const [i, j] of edges) { ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[j][0], pts[j][1]); }
    ctx.stroke();
  }
}
