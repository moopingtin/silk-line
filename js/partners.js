'use strict';
// Permanent pets: Pip, Dart, Shadow, Cinder, Sparky, the Arctic pets Flurry, Yuki and Tusky,
// and the secret ones from admin codes: Jolly Pip, Samurai Dart and the Angel.
// Every pet levels up (up to +50) each time you beat its boss again.

const PET_INFO = {
  pip: { name: 'Pip', w: 24, h: 30 },
  dart: { name: 'Dart', w: 22, h: 18 },
  shadow: { name: 'Shadow', w: 22, h: 22 },
  cinder: { name: 'Cinder', w: 22, h: 20 },
  sparky: { name: 'Sparky', w: 26, h: 16 },
  flurry: { name: 'Flurry', w: 22, h: 20 },
  yuki: { name: 'Yuki', w: 26, h: 30 },
  tusky: { name: 'Tusky', w: 30, h: 22 },
  jolly: { name: 'Jolly Pip', w: 30, h: 34 },
  samurai: { name: 'Samurai Dart', w: 22, h: 18 },
  angel: { name: 'Angel', w: 46, h: 46 },
  ultra: { name: 'Ultra Pip', w: 30, h: 40 }, // switched on with a secret code after 300 Frostbeak wins
};

// Seconds between Ultra Pip's Devastating Extinctions.
const ULTRA_EVERY = 20;

// Where each pet hangs out. Floaters hover next to you; the rest walk beside you and ride along when you swing.
const PET_FLOAT = { shadow: [-34, -28], cinder: [30, -40], flurry: [-6, -66], jolly: [-74, -48], angel: [50, -104], ultra: [-44, -80] };
const PET_WALK = { pip: -36, dart: -64, sparky: 44, yuki: -98, tusky: 82, samurai: 120 };
const PET_RIDE = { pip: [-17, 6], sparky: [6, 16], yuki: [-22, -8], tusky: [20, 20], samurai: [16, -6] };
const PET_SHOT = { pip: 3, dart: 2.5, shadow: 2.5, cinder: 2.5, sparky: 2.5, flurry: 2.5, yuki: 2.5, tusky: 2.5, jolly: 2, samurai: 2, angel: 2 };
const PET_SPECIAL = { pip: 10, dart: 0, shadow: 12, cinder: 10, sparky: 9, flurry: 10, yuki: 10, tusky: 10, jolly: 12, samurai: 8, angel: 9 };

class Partner {
  constructor(kind, p) {
    this.kind = kind;
    Object.assign(this, PET_INFO[kind]);
    this.x = p.x; this.y = p.y;
    this.cd = 1.5 + Math.random();
    this.specialCd = 6; this.boo = 0;
    this.extCd = 8; this.raise = 0; // Ultra Pip only
    this.anim = Math.random() * 5;
    this.mode = 'ride'; this.flap = 0; this.puff = 0; this.facing = 1; this.moving = false;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  // Pet level lives in the permanent save (pipLevel, dartLevel, shadowLevel, cinderLevel).
  level() { return Save.data[this.kind + 'Level'] || 0; }
  // Seconds between basic shots and between special moves; both shrink as the pet levels up.
  shotEvery() { return lvlScale(PET_SHOT[this.kind], 0.6, this.level()); }
  specialEvery() { return lvlScale(PET_SPECIAL[this.kind], 4, this.level()); }

  update(dt, game) {
    const p = game.player, L = this.level();
    this.anim += dt;
    this.flap = Math.max(0, this.flap - dt);
    this.puff = Math.max(0, this.puff - dt * 3);
    this.boo = Math.max(0, this.boo - dt);
    this.slash = Math.max(0, (this.slash || 0) - dt);
    this.glow = Math.max(0, (this.glow || 0) - dt);
    this.facing = p.facing;

    let tx, ty, k;
    const fl = PET_FLOAT[this.kind];
    if (fl) {
      tx = p.cx + p.facing * fl[0] - this.w / 2;
      ty = p.y + fl[1] + Math.sin(this.anim * 3) * 6;
      this.x += p.vx * dt; this.y += p.vy * dt;
      k = 8; this.mode = 'float';
    } else if (p.onGround && !p.rope && !p.cling) {
      tx = p.cx + p.facing * PET_WALK[this.kind] - this.w / 2;
      ty = p.y + p.h - this.h;
      k = 9; this.mode = 'walk';
    } else {
      const r = PET_RIDE[this.kind];
      if (r) { tx = p.cx + p.facing * r[0] - this.w / 2; ty = p.y + r[1]; }
      else { tx = p.cx + p.facing * 1 - this.w / 2; ty = p.y - this.h + 4; } // Dart rides on your head
      this.x += p.vx * dt; this.y += p.vy * dt;
      k = 22; this.mode = 'ride';
    }
    const f = Math.min(1, dt * k);
    const ox = this.x;
    this.x += (tx - this.x) * f;
    this.y += (ty - this.y) * f;
    if (Math.hypot(tx - this.x, ty - this.y) > 500) { this.x = tx; this.y = ty; }
    this.moving = Math.abs(this.x - ox) > 0.5;

    // Ultra Pip has no normal attacks — only Devastating Extinction.
    if (this.kind === 'ultra') { this.updateUltra(dt, game); return; }

    // Basic attack. Higher levels shoot faster, and Dart/Cinder shoot more at once.
    this.cd -= dt;
    if (this.cd <= 0) {
      const tgt = game.nearestTarget(this.cx, this.cy, 560);
      if (tgt) {
        const base = Math.atan2(tgt.cy - this.cy, tgt.cx - this.cx);
        const fan = (n, spread, fn) => { for (let i = 0; i < n; i++) fn(base + (i - (n - 1) / 2) * spread); };
        const multi = 1 + Math.min(2, Math.floor(L / 10)); // extra shot at +10 and +20
        if (this.kind === 'pip') {
          fan(multi, 0.14, a => game.projectiles.push(new Projectile(this.cx, this.cy - 4, Math.cos(a) * 720, Math.sin(a) * 720 - 80, 'snowball', 'partner', 1.3)));
          Sfx.toss(); this.flap = 0.3;
        } else if (this.kind === 'shadow') {
          fan(multi, 0.14, a => game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(a) * 800, Math.sin(a) * 800, 'soul', 'partner', 1.2)));
          Sfx.zap();
        } else if (this.kind === 'sparky') {
          fan(multi, 0.14, a => game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(a) * 950, Math.sin(a) * 950, 'spark', 'partner', 1)));
          Sfx.zap(); this.flap = 0.3;
        } else if (this.kind === 'flurry') {
          fan(multi, 0.14, a => game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(a) * 950, Math.sin(a) * 950, 'freeze', 'partner', 0.9)));
          Sfx.freeze(); this.flap = 0.3;
        } else if (this.kind === 'yuki' || this.kind === 'jolly') {
          const type = this.kind === 'yuki' ? 'psnowball' : 'pornament';
          fan(multi, 0.14, a => game.projectiles.push(new Projectile(this.cx, this.cy - 6, Math.cos(a) * 760, Math.sin(a) * 760 - 80, type, 'partner', 1.3)));
          Sfx.toss(); this.flap = 0.3;
        } else if (this.kind === 'tusky') {
          fan(multi, 0.14, a => game.projectiles.push(new Projectile(this.cx, this.cy - 4, Math.cos(a) * 820, Math.sin(a) * 820 - 100, 'pcannon', 'partner', 1.3)));
          Sfx.land(); this.flap = 0.3;
        } else if (this.kind === 'angel') {
          fan(multi, 0.12, a => game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(a) * 900, Math.sin(a) * 900, 'plight', 'partner', 1)));
          Sfx.zap(); this.flap = 0.3;
        } else if (this.kind === 'samurai') {
          // two poison darts at a time, one more at +10 and +20
          fan(multi + 1, 0.1, a => game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(a) * 1150, Math.sin(a) * 1150, 'pdart', 'partner', 1)));
          Sfx.dart(); this.puff = 1;
        } else if (this.kind === 'cinder') {
          fan(multi, 0.14, a => game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(a) * 900, Math.sin(a) * 900, 'feather', 'partner', 1)));
          Sfx.shoot(); this.flap = 0.3;
        } else {
          fan(multi, 0.12, a => game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(a) * 1100, Math.sin(a) * 1100, 'pdart', 'partner', 1)));
          Sfx.dart(); this.puff = 1;
        }
        this.cd = this.shotEvery();
      } else this.cd = 0.3;
    }

    // Special moves
    if (this.kind !== 'dart') this.specialCd -= dt;
    if (this.specialCd <= 0) {
      if (this.kind === 'pip') this.icicleStorm(game, L);
      else if (this.kind === 'shadow') this.booScare(game, L);
      else if (this.kind === 'cinder') this.fireRing(game, L);
      else if (this.kind === 'sparky') this.chainLightning(game, L);
      else if (this.kind === 'flurry') this.blizzardRing(game, L);
      else if (this.kind === 'yuki') this.snowballBash(game, L);
      else if (this.kind === 'tusky') this.rainFromAbove(game, L, 'pcball', 'Tusky: BROADSIDE!', C.ice);
      else if (this.kind === 'jolly') this.jingleFreeze(game, L);
      else if (this.kind === 'samurai') this.katanaSlash(game, L);
      else if (this.kind === 'angel') this.heavenlyLight(game, L);
    }

    // Pip grabs nearby tokens for you (and reaches further as he levels up)
    if (this.kind === 'pip') {
      const reach = 130 + 4 * L;
      for (const tk of game.level.tokens) {
        if (!tk.taken && Math.hypot(tk.x - this.cx, tk.y - this.cy) < reach) game.collectToken(tk);
      }
    }
  }

  // Pip: icicles crash down on the villains ahead.
  icicleStorm(game, L) {
    const targets = game.targetsAhead(this.cx, 780 + 10 * L, 4 + Math.floor(L / 5));
    if (!targets.length) { this.specialCd = 1; return; }
    for (const t of targets) {
      const ic = new Projectile(t.cx + rand(-6, 6), t.y - 280, 0, 0, 'picicle', 'partner', 4);
      ic.delay = 0.35; ic.target = t;
      game.projectiles.push(ic);
    }
    this.flap = 0.8;
    Sfx.crack();
    game.showToast('Pip: ICICLE STORM!', C.ice);
    this.specialCd = this.specialEvery();
  }

  // Shadow: BOO! scares every villain on screen stiff for a moment.
  booScare(game, L) {
    const scared = game.enemies.filter(e => e.state === 'normal' && e.x > game.cam.x - 20 && e.x < game.cam.x + VIEW_W + 20);
    const B = game.boss && game.boss.canBeHit() ? game.boss : null;
    if (!scared.length && !B) { this.specialCd = 1; return; }
    const stun = 2.5 + 0.05 * L;
    for (const e of scared) { e.stun = stun; game.burst(e.cx, e.y - 6, 6, [C.ghost, '#fff'], 90); }
    if (B) B.slow = stun;
    this.boo = 0.9;
    Sfx.pop();
    game.showToast('Shadow: BOO!', C.ghost);
    this.specialCd = this.specialEvery();
  }

  // Cinder: bursts into a ring of fire feathers that fly out in every direction.
  fireRing(game, L) {
    if (!game.nearestTarget(this.cx, this.cy, 500)) { this.specialCd = 1; return; }
    const n = 8 + Math.floor(L / 5);
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n;
      game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(a) * 650, Math.sin(a) * 650, 'feather', 'partner', 0.8));
    }
    game.burst(this.cx, this.cy, 24, [C.fire, C.ember, '#fff'], 240);
    this.flap = 0.8;
    Sfx.slide();
    game.showToast('Cinder: FIRE RING!', C.fire);
    this.specialCd = this.specialEvery();
  }

  // Flurry: a ring of freeze webs bursts out in every direction.
  blizzardRing(game, L) {
    if (!game.nearestTarget(this.cx, this.cy, 500)) { this.specialCd = 1; return; }
    const n = 10 + Math.floor(L / 5);
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n;
      game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(a) * 650, Math.sin(a) * 650, 'freeze', 'partner', 0.8));
    }
    game.burst(this.cx, this.cy, 24, [C.ice, '#fff'], 240);
    this.flap = 0.8; Sfx.freeze();
    game.showToast('Flurry: BLIZZARD RING!', C.ice);
    this.specialCd = this.specialEvery();
  }

  // Yuki: rolls a giant snowball that plows through every villain in its path.
  snowballBash(game, L) {
    const t = game.nearestTarget(this.cx, this.cy, 700);
    if (!t) { this.specialCd = 1; return; }
    const dir = Math.sign(t.cx - this.cx) || 1, dy = clamp((t.cy - this.cy) / 700, -0.4, 0.4);
    const ball = new Projectile(this.cx + dir * 20, this.cy, dir * 620, dy * 620, 'proll', 'partner', 1.6 + L * 0.02);
    ball.pierce = true;
    game.projectiles.push(ball);
    this.flap = 0.8; Sfx.slide();
    game.showToast('Yuki: SNOWBALL BASH!', '#e8f4ff');
    this.specialCd = this.specialEvery();
  }

  // Tusky's cannonballs rain down on the villains ahead.
  rainFromAbove(game, L, type, toast, color) {
    const targets = game.targetsAhead(this.cx, 800 + 10 * L, 4 + Math.floor(L / 5));
    if (!targets.length) { this.specialCd = 1; return; }
    for (const t of targets) {
      const pr = new Projectile(t.cx + rand(-6, 6), t.y - 280, 0, 0, type, 'partner', 4);
      pr.delay = 0.35; pr.target = t;
      game.projectiles.push(pr);
    }
    this.flap = 0.8; Sfx.crack();
    game.showToast(toast, color);
    this.specialCd = this.specialEvery();
  }

  // Jolly Pip: jingles his bell and freezes every villain on screen solid.
  jingleFreeze(game, L) {
    const list = game.enemies.filter(e => e.state === 'normal' && e.x > game.cam.x - 20 && e.x < game.cam.x + VIEW_W + 20);
    const B = game.boss && game.boss.canBeHit() ? game.boss : null;
    if (!list.length && !B) { this.specialCd = 1; return; }
    for (const e of list) { e.hitBy('freeze', game); game.burst(e.cx, e.cy, 8, ['#fff', C.ice, '#ff5a6a'], 120); }
    if (B) B.hit(0.5, 'freeze', game);
    this.flap = 0.9; Sfx.freeze();
    game.showToast('Jolly Pip: JINGLE FREEZE!', '#ff5a6a');
    this.specialCd = this.specialEvery();
  }

  // How full Ultra Pip's Extinction charge is (0..1), for the HUD.
  ultraCharge() { return this.raise > 0 ? 1 : 1 - clamp(this.extCd / ULTRA_EVERY, 0, 1); }

  updateUltra(dt, game) {
    if (this.raise > 0) {
      // Flippers up... the world goes dark... then everything is wiped out.
      this.raise -= dt;
      game.dim = clamp(1 - this.raise / 1.4, 0, 1);
      game.burst(this.cx + rand(-60, 60), this.cy + rand(10, 60), 1, ['#ffffff', '#cfefff'], 60, 0.8, -260, 3);
      if (this.raise <= 0) this.extinction(game);
      return;
    }
    this.extCd -= dt;
    if (this.extCd > 0) return;
    const onScreen = game.enemies.some(e => e.state === 'normal' && e.x > game.cam.x - 20 && e.x < game.cam.x + VIEW_W + 20);
    const B = game.boss && game.boss.canBeHit();
    const canTravel = game.level.world !== 'secret' && !game.level.gauntlet && !game.arena && !game.boss;
    if (onScreen || B || canTravel) {
      this.raise = 1.4;
      game.showToast('Ultra Pip: DEVASTATING EXTINCTION...', '#e8f6ff');
      Sfx.boss();
    } else this.extCd = 1;
  }

  // Wipes out every villain on screen, blasts the boss, and opens the way to the secret world.
  extinction(game) {
    game.dim = 0; game.flash = 1; game.shake = 16;
    for (const e of game.enemies) {
      if (e.state !== 'normal' || e.x < game.cam.x - 40 || e.x > game.cam.x + VIEW_W + 40) continue;
      e.dead = true;
      game.addKill(e, 150);
      game.burst(e.cx, e.cy, 16, ['#ffffff', '#cfefff'], 240);
    }
    game.projectiles = game.projectiles.filter(pr => pr.owner !== 'enemy');
    const B = game.boss;
    if (B && B.canBeHit()) B.hit(Math.max(2, B.maxHp * 0.25), 'extinction', game);
    Sfx.shatter();
    this.extCd = ULTRA_EVERY;
    if (game.level.world !== 'secret' && !game.level.gauntlet && !game.arena && !game.boss) game.enterSecretWorld();
  }

  // The Angel: beams of light shoot from its eye to villains all over the screen.
  heavenlyLight(game, L) {
    const n = 4 + Math.floor(L / 4);
    const list = game.enemies.filter(e => e.state === 'normal' && e.x > game.cam.x - 20 && e.x < game.cam.x + VIEW_W + 20)
      .sort((a, b) => Math.hypot(a.cx - this.cx, a.cy - this.cy) - Math.hypot(b.cx - this.cx, b.cy - this.cy)).slice(0, n);
    const B = game.boss && game.boss.canBeHit() ? game.boss : null;
    if (!list.length && !B) { this.specialCd = 1; return; }
    for (const e of list) {
      game.zaps.push({ x1: this.cx, y1: this.cy, x2: e.cx, y2: e.cy, life: 0.45, color: '#ffe9a0', straight: true });
      e.hitBy('plight', game);
    }
    if (B) {
      game.zaps.push({ x1: this.cx, y1: this.cy, x2: B.cx, y2: B.cy, life: 0.45, color: '#ffe9a0', straight: true });
      B.hit(1, 'plight', game);
    }
    game.burst(this.cx, this.cy, 30, ['#fff', '#ffe9a0', '#ffd23f'], 260);
    this.flap = 0.9; this.glow = 0.6; Sfx.powerup();
    game.showToast('Angel: HEAVENLY LIGHT!', '#ffe9a0');
    this.specialCd = this.specialEvery();
  }

  // Samurai Dart: a flying katana slash that cuts through every villain in a line.
  katanaSlash(game, L) {
    const t = game.nearestTarget(this.cx, this.cy, 700);
    if (!t) { this.specialCd = 1; return; }
    const a = Math.atan2(t.cy - this.cy, t.cx - this.cx), n = 1 + Math.min(2, Math.floor(L / 10));
    for (let i = 0; i < n; i++) {
      const b = a + (i - (n - 1) / 2) * 0.25;
      const s = new Projectile(this.cx, this.cy, Math.cos(b) * 900, Math.sin(b) * 900, 'pslash', 'partner', 0.7 + L * 0.01);
      s.pierce = true;
      game.projectiles.push(s);
    }
    this.flap = 0.6; this.slash = 0.3; Sfx.slide();
    game.showToast('Samurai Dart: KATANA SLASH!', '#ff5a5a');
    this.specialCd = this.specialEvery();
  }

  // Sparky: lightning jumps from villain to villain.
  chainLightning(game, L) {
    const n = 3 + Math.floor(L / 5);
    const list = game.enemies.filter(e => e.state === 'normal' && e.x > game.cam.x - 20 && e.x < game.cam.x + VIEW_W + 20);
    const B = game.boss && game.boss.canBeHit() ? game.boss : null;
    if (!list.length && !B) { this.specialCd = 1; return; }
    let from = { x: this.cx, y: this.cy };
    const chain = [];
    while (chain.length < n && list.length) {
      list.sort((a, b) => Math.hypot(a.cx - from.x, a.cy - from.y) - Math.hypot(b.cx - from.x, b.cy - from.y));
      const e = list.shift();
      chain.push(e); from = { x: e.cx, y: e.cy };
    }
    if (B && chain.length < n) chain.push(B);
    from = { x: this.cx, y: this.cy };
    for (const t of chain) {
      game.zaps.push({ x1: from.x, y1: from.y, x2: t.cx, y2: t.cy, life: 0.35 });
      if (t === B) B.hit(BOSS_DMG.spark, 'spark', game); else t.hitBy('spark', game);
      from = { x: t.cx, y: t.cy };
    }
    this.flap = 0.8;
    Sfx.zap();
    game.showToast('Sparky: CHAIN LIGHTNING!', C.volt);
    this.specialCd = this.specialEvery();
  }

  draw(ctx, game) {
    ctx.save();
    ctx.translate(this.cx, this.y + this.h);
    ctx.scale(this.facing, 1);
    if (this.kind === 'pip') this.drawPip(ctx);
    else if (this.kind === 'jolly') this.drawSleigh(ctx);
    else if (this.kind === 'samurai') this.drawDart(ctx, true);
    else if (this.kind === 'angel') this.drawAngel(ctx);
    else if (this.kind === 'ultra') this.drawUltra(ctx);
    else if (this.kind === 'flurry') this.drawCinder(ctx, true);
    else if (this.kind === 'yuki') this.drawYuki(ctx);
    else if (this.kind === 'tusky') this.drawTusky(ctx);
    else if (this.kind === 'shadow') this.drawShadow(ctx);
    else if (this.kind === 'cinder') this.drawCinder(ctx);
    else if (this.kind === 'sparky') this.drawSparky(ctx);
    else this.drawDart(ctx);
    ctx.restore();
  }

  drawSparky(ctx) {
    const step = this.mode === 'walk' && this.moving ? this.anim * 22 : 0;
    // legs
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const lx = s * (4 + i * 4), k = Math.sin(step + i * 2 + s) * 2;
      limb(ctx, lx, -5, lx + s * 5, k, '#2c3e54', 2);
    }
    ctx.fillStyle = C.steel; ell(ctx, 0, -8, 12, 7);
    ctx.fillStyle = '#7a9aba'; ell(ctx, -2, -11, 7, 3);
    ctx.fillStyle = C.volt; ell(ctx, 0, -8, 2.5 + Math.sin(this.anim * 10) * 0.6, 2.5);
    // claws (snap when attacking)
    const snap = this.flap > 0 ? 0.6 : 0.15;
    for (const s of [1, -1]) {
      ctx.save(); ctx.translate(s * 12, -10); ctx.rotate(s > 0 ? -snap : snap);
      ctx.fillStyle = '#4a6a8a'; ell(ctx, s * 4, 0, 5, 4);
      ctx.fillStyle = '#2c3e54'; ctx.beginPath(); ctx.moveTo(s * 6, -1); ctx.lineTo(s * 11, -4); ctx.lineTo(s * 8, 0); ctx.fill();
      ctx.restore();
    }
    // eyes on stalks + antenna
    for (const ex of [3, 8]) {
      limb(ctx, ex, -13, ex, -19, '#2c3e54', 1.5);
      ctx.fillStyle = '#fff'; ell(ctx, ex, -20, 2.6, 2.6);
      ctx.fillStyle = '#111'; ell(ctx, ex + 0.6, -20, 1.2, 1.4);
    }
    limb(ctx, -5, -14, -7, -22, '#2c3e54', 1.2);
    ctx.fillStyle = this.flap > 0 ? '#fff' : C.volt; ell(ctx, -7, -23, 2, 2);
  }

  drawCinder(ctx, ice) {
    ctx.translate(0, -10);
    const P = ice
      ? { tuft: ['#ffffff', C.ice, C.iceDeep], tail: C.iceDeep, glow: 'rgba(160,230,255,0.25)', body: '#8fd8ff', belly: '#f0faff', wing: '#4a9ad0', beak: '#cfe6f5' }
      : { tuft: [C.ember, C.fire, '#ff4a2e'], tail: C.fire, glow: 'rgba(255,140,60,0.25)', body: '#ff9a3e', belly: '#ffe08a', wing: '#e2501e', beak: '#ffd23f' };
    // flickering flame (or frost) tuft
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = P.tuft[i];
      ctx.beginPath(); ctx.moveTo(-4 + i * 3, -7);
      ctx.lineTo(-6 + i * 4 - Math.sin(this.anim * 14 + i) * 2, -18 - (i === 1 ? 4 : 0)); ctx.lineTo(1 + i * 3, -7); ctx.fill();
    }
    // tail flame
    ctx.fillStyle = P.tail;
    ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-18 - Math.sin(this.anim * 12) * 3, 0); ctx.lineTo(-8, 7); ctx.fill();
    ctx.fillStyle = P.glow; ell(ctx, 0, 0, 15, 14);
    ctx.fillStyle = P.body; ell(ctx, 0, 0, 10, 9.5);
    ctx.fillStyle = P.belly; ell(ctx, 2, 3, 6, 5);
    // wings
    const fl = this.flap > 0 ? Math.sin(this.anim * 40) : Math.sin(this.anim * 16) * 0.6;
    ctx.fillStyle = P.wing;
    ctx.beginPath(); ctx.moveTo(-4, -1); ctx.lineTo(-13, -4 - fl * 7); ctx.lineTo(-6, 4); ctx.fill();
    // face
    ctx.fillStyle = '#1a1030'; ell(ctx, 4, -3, 2.6, 3.2);
    ctx.fillStyle = '#fff'; ell(ctx, 4.8, -4.2, 1, 1);
    ctx.fillStyle = 'rgba(255,90,120,0.6)'; ell(ctx, 6, 2, 1.8, 1.1);
    ctx.fillStyle = P.beak;
    ctx.beginPath(); ctx.moveTo(9, -2); ctx.lineTo(14, 0); ctx.lineTo(9, 2); ctx.fill();
  }

  drawYuki(ctx) {
    if (this.mode === 'walk' && this.moving) ctx.translate(0, -Math.abs(Math.sin(this.anim * 10)) * 3);
    const up = this.flap > 0 ? 1 : 0;
    ctx.fillStyle = '#d2e2f0'; rr(ctx, -9, -8, 7, 8, 3); ctx.fill(); rr(ctx, 2, -8, 7, 8, 3); ctx.fill();
    ctx.fillStyle = '#f4f8fc'; ell(ctx, 0, -14, 12, 11);
    limb(ctx, 9, -16, 15, -10 - up * 12, '#f4f8fc', 5);
    ell(ctx, 1, -26, 10, 9);
    limb(ctx, -5, -32, -9, -38, '#c8b890', 2.5); limb(ctx, 6, -33, 10, -39, '#c8b890', 2.5); // tiny horns
    ctx.fillStyle = '#7aa8d0'; ell(ctx, 4, -25, 7, 6);
    ctx.fillStyle = '#111'; ell(ctx, 2, -27, 1.4, 1.6); ell(ctx, 7, -27, 1.4, 1.6);
    ctx.fillStyle = '#1a2a40'; ell(ctx, 4.5, -22, 2.5, 1.5);
    ctx.fillStyle = 'rgba(255,130,170,0.6)'; ell(ctx, 0, -23, 1.8, 1.1); ell(ctx, 9, -23, 1.8, 1.1);
  }

  drawTusky(ctx) {
    if (this.mode === 'walk' && this.moving) ctx.rotate(Math.sin(this.anim * 12) * 0.08);
    ctx.fillStyle = '#6a4a3e'; ell(ctx, -12, -2, 7, 3); ell(ctx, 8, -2, 6, 3);
    ctx.fillStyle = '#8a6a5a'; ell(ctx, 0, -10, 15, 10);
    ctx.fillStyle = '#b0907e'; ell(ctx, 4, -7, 9, 6);
    ctx.fillStyle = '#8a6a5a'; ell(ctx, 10, -16, 9, 8);
    ctx.fillStyle = '#c8a890'; ell(ctx, 15, -13, 5, 4);
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath(); ctx.moveTo(13, -11); ctx.lineTo(14, -4); ctx.lineTo(15, -11); ctx.fill();
    ctx.beginPath(); ctx.moveTo(16, -11); ctx.lineTo(17.5, -4.5); ctx.lineTo(18, -11); ctx.fill();
    ctx.fillStyle = '#111'; ell(ctx, 12, -19, 1.5, 1.7);
    // tiny pirate hat
    ctx.fillStyle = '#1a1a24';
    ctx.beginPath(); ctx.moveTo(3, -22); ctx.quadraticCurveTo(10, -32, 18, -22); ctx.quadraticCurveTo(10, -25, 3, -22); ctx.fill();
    ctx.fillStyle = '#fff'; ell(ctx, 10, -26, 1.5, 1.3);
  }

  // Ultra Pip: floating, glowing, with blank white eyes. Raises his flippers for Devastating Extinction.
  drawUltra(ctx) {
    const t = this.anim, up = this.raise > 0 ? 1 : 0;
    ctx.translate(0, -20 + Math.sin(t * 2) * 3);
    // glowing aura
    const pulse = 1 + Math.sin(t * 4) * 0.08 + up * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; // light adds up, so the aura really glows
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 40 * pulse);
    aura.addColorStop(0, 'rgba(255,255,255,0.55)');
    aura.addColorStop(0.45, 'rgba(170,225,255,0.3)');
    aura.addColorStop(1, 'rgba(120,190,255,0)');
    ctx.fillStyle = aura; ell(ctx, 0, 0, 40 * pulse, 46 * pulse);
    ctx.strokeStyle = `rgba(230,248,255,${0.45 + up * 0.4})`; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = t * 0.8 + i * Math.PI / 5;
      ctx.moveTo(Math.cos(a) * 22 * pulse, Math.sin(a) * 26 * pulse); ctx.lineTo(Math.cos(a) * 34 * pulse, Math.sin(a) * 40 * pulse);
    }
    ctx.stroke();
    ctx.restore();
    ctx.scale(1.3, 1.3);
    // feet dangling (he floats)
    ctx.fillStyle = '#ff9a2e'; ell(ctx, -4, 13, 3.5, 2); ell(ctx, 4, 13, 3.5, 2);
    // body + belly
    ctx.fillStyle = '#15161f'; ell(ctx, 0, 0, 11, 14);
    ctx.fillStyle = '#f4f7ff'; ell(ctx, 2, 3, 7, 10);
    // flippers: by his sides, or raised high for Extinction
    ctx.fillStyle = '#15161f';
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(s * 9, -3);
      ctx.rotate(up ? s * -2.6 : s * -0.25);
      ell(ctx, 0, 6, 3.5, 8);
      ctx.restore();
    }
    // completely white eyes, no pupils, glowing
    ctx.fillStyle = 'rgba(220,245,255,0.5)'; ell(ctx, 1, -6, 4.2, 4.4); ell(ctx, 7, -6, 4.2, 4.4);
    ctx.fillStyle = '#ffffff'; ell(ctx, 1, -6, 2.9, 3.2); ell(ctx, 7, -6, 2.9, 3.2);
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath(); ctx.moveTo(9, -3); ctx.lineTo(15, -1); ctx.lineTo(9, 1); ctx.fill();
  }

  // Secret pet: an angel made of four wings and golden rings, with one eye in the middle.
  drawAngel(ctx) {
    ctx.translate(0, -23);
    ctx.scale(1.4, 1.4);
    const t = this.anim, beat = this.flap > 0 ? Math.sin(t * 30) * 0.35 : Math.sin(t * 4) * 0.18;
    // soft holy glow
    ctx.fillStyle = `rgba(255,236,160,${0.18 + 0.25 * (this.glow || 0)})`; ell(ctx, 0, 0, 30, 30);
    // four wings: two sweeping up, two sweeping down
    // One feather: a rounded vane with a quill down the middle.
    const feather = (ang, len, wid, fill) => {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.ellipse(3 + len / 2, 0, len / 2, wid, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(185,165,115,0.7)'; ctx.lineWidth = 0.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(200,180,130,0.85)'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(1 + len, 0); ctx.stroke();
      ctx.restore();
    };
    // A wing: long flight feathers (longest on the leading edge), then layers of shorter soft feathers.
    const wing = (side, up) => {
      ctx.save();
      ctx.scale(side, up);
      ctx.rotate(-0.7 - beat);
      for (let i = 5; i >= 0; i--) feather(-0.3 + i * 0.13, 32 - i * 3.2, 3.6, i % 2 ? '#f3efff' : '#ffffff');
      for (let i = 3; i >= 0; i--) feather(-0.2 + i * 0.13, 18 - i * 1.6, 3.8, '#fffaf0');
      for (let i = 2; i >= 0; i--) feather(-0.1 + i * 0.13, 10, 3.4, '#fff6e0');
      ctx.restore();
    };
    wing(1, 1); wing(-1, 1); wing(1, -1); wing(-1, -1);
    // three golden rings spinning around the eye
    const rings = [[0, 15], [Math.PI / 3, 13], [-Math.PI / 3, 11]];
    for (let i = 0; i < rings.length; i++) {
      const [rot, r] = rings[i];
      const squash = Math.abs(Math.cos(t * (1.2 + i * 0.5) + i));
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 0, r, Math.max(1.5, r * squash), rot + t * 0.3 * (i % 2 ? -1 : 1), 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.8; ctx.stroke();
    }
    // the one eye in the center
    const blink = (t % 4) > 3.85 ? 0.15 : 1;
    ctx.fillStyle = '#ffffff'; ell(ctx, 0, 0, 7, 5 * blink);
    if (blink > 0.5) {
      ctx.fillStyle = '#3fa9ff'; ell(ctx, 1, 0, 3.4, 3.4);
      ctx.fillStyle = '#0a1030'; ell(ctx, 1, 0, 1.7, 1.7);
      ctx.fillStyle = '#ffffff'; ell(ctx, 2, -1.2, 0.8, 0.8);
    }
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, 7, 5 * blink, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // Secret pet: Jolly Pip in his Christmas hat, flying a little red sleigh.
  drawSleigh(ctx) {
    ctx.translate(0, -6);
    // sleigh
    ctx.fillStyle = '#c81e30'; rr(ctx, -20, -10, 38, 12, 5); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-20, 6); ctx.lineTo(18, 6); ctx.quadraticCurveTo(28, 6, 26, -4); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 3; i++) ell(ctx, -24 - i * 7, 4 + Math.sin(this.anim * 8 + i) * 2, 2.5 - i * 0.6, 2.5 - i * 0.6); // sparkle trail
    // Frostbeak
    ctx.fillStyle = '#15161f'; ell(ctx, -2, -22, 12, 15);
    ctx.fillStyle = '#f4f7ff'; ell(ctx, 1, -19, 8, 11);
    ctx.fillStyle = '#3fa9ff'; rr(ctx, -12, -30, 22, 4, 2); ctx.fill();
    ctx.fillStyle = '#fff'; ell(ctx, 3, -31, 2.8, 3);
    ctx.fillStyle = '#111'; ell(ctx, 4, -31, 1.4, 1.6);
    ctx.fillStyle = '#ff9a2e'; ctx.beginPath(); ctx.moveTo(8, -29); ctx.lineTo(15, -27); ctx.lineTo(8, -25); ctx.fill();
    // Christmas hat
    const flop = Math.sin(this.anim * 5) * 2;
    ctx.fillStyle = '#e8283a';
    ctx.beginPath(); ctx.moveTo(-11, -34); ctx.quadraticCurveTo(-2, -52, -16, -48 + flop); ctx.lineTo(-13, -44 + flop); ctx.quadraticCurveTo(-6, -46, 9, -34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; rr(ctx, -13, -38, 24, 5, 2.5); ctx.fill(); ell(ctx, -16, -48 + flop, 3, 3);
  }

  drawShadow(ctx) {
    ctx.translate(0, -11);
    const grow = this.boo > 0 ? 1 + 0.5 * Math.sin(Math.min(1, this.boo / 0.9) * Math.PI) : 1;
    ctx.scale(grow, grow);
    // wispy ghost tail
    const w = Math.sin(this.anim * 5) * 3;
    ctx.fillStyle = 'rgba(160,110,240,0.45)';
    ctx.beginPath(); ctx.moveTo(-6, 6); ctx.quadraticCurveTo(-16, 12 + w, -26, 4 - w); ctx.quadraticCurveTo(-16, -4, -8, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(199,155,255,0.25)'; ell(ctx, 0, 0, 16, 15);
    // skull
    ctx.fillStyle = C.bone; ell(ctx, 0, -2, 11, 10); rr(ctx, -6, 4, 12, 6, 2); ctx.fill();
    // big cute eyes
    ctx.fillStyle = '#1a1030'; ell(ctx, -4, -2, 3.6, 4.2); ell(ctx, 4.5, -2, 3.6, 4.2);
    ctx.fillStyle = '#fff'; ell(ctx, -3, -3.6, 1.4, 1.4); ell(ctx, 5.5, -3.6, 1.4, 1.4);
    ctx.fillStyle = 'rgba(255,130,170,0.7)'; ell(ctx, -8, 3, 2.2, 1.3); ell(ctx, 8.5, 3, 2.2, 1.3);
    ctx.fillStyle = '#1a1030';
    ctx.beginPath(); ctx.moveTo(0.5, 1); ctx.lineTo(-1, 3.5); ctx.lineTo(2, 3.5); ctx.fill(); // little nose
    if (this.boo > 0) { ell(ctx, 0.5, 7, 3.5, 3); } // "BOO!" mouth
    else {
      ctx.strokeStyle = '#8a7f6a'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (const x of [-2.5, 0.5, 3.5]) { ctx.moveTo(x, 6); ctx.lineTo(x, 9.5); }
      ctx.stroke();
    }
  }

  drawPip(ctx) {
    if (this.mode === 'walk' && this.moving) ctx.rotate(Math.sin(this.anim * 14) * 0.12);
    if (this.mode === 'ride') {
      ctx.strokeStyle = 'rgba(240,240,255,0.9)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, -12, 15, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 6, -12); ctx.lineTo(i * 4, 3); ctx.stroke(); }
    }
    ctx.fillStyle = '#ff9a2e'; ell(ctx, -5, -1, 5, 2.5); ell(ctx, 5, -1, 5, 2.5);
    ctx.fillStyle = '#15161f'; ell(ctx, 0, -14, 11, 14);
    ctx.fillStyle = '#f4f7ff'; ell(ctx, 2, -11, 7, 10);
    const fl = this.flap > 0 ? -1.2 : 0.25;
    ctx.fillStyle = '#15161f';
    for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 9, -16); ctx.rotate(s * -fl); ell(ctx, 0, 6, 3.5, 8); ctx.restore(); }
    ctx.fillStyle = C.teal; rr(ctx, -10, -21, 20, 4, 2); ctx.fill(); rr(ctx, -9, -19, 4, 9, 2); ctx.fill();
    ctx.fillStyle = '#fff'; ell(ctx, 5, -24, 2.8, 3);
    ctx.fillStyle = '#111'; ell(ctx, 6, -24, 1.4, 1.6);
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath(); ctx.moveTo(9, -22); ctx.lineTo(16, -20); ctx.lineTo(9, -18); ctx.fill();
  }

  drawDart(ctx, samurai) {
    if (this.mode === 'walk' && this.moving) ctx.translate(0, -Math.abs(Math.sin(this.anim * 10)) * 6);
    ctx.fillStyle = C.frogDark; ell(ctx, -8, -3, 7, 4);
    ctx.fillStyle = C.frog; ell(ctx, 0, -8, 11, 7.5);
    ctx.fillStyle = '#101010'; ell(ctx, -4, -11, 2, 1.6); ell(ctx, -7, -6, 1.5, 1.5);
    ctx.fillStyle = C.frog; ell(ctx, 4, -15, 4, 4);
    ctx.fillStyle = '#ffd23f'; ell(ctx, 5, -15, 2.4, 2.6);
    ctx.fillStyle = '#111'; ell(ctx, 5.5, -15, 1, 2);
    if (samurai) {
      // red samurai armor, a kabuto helmet with a gold crest, and a katana
      ctx.fillStyle = '#a01a2a'; rr(ctx, -9, -10, 16, 6, 2); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(-9, -7, 16, 1.2);
      ctx.fillStyle = '#7a1020';
      ctx.beginPath(); ctx.arc(3, -16, 6.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(-4, -16, 14, 2.5);
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(3, -21); ctx.lineTo(-2, -28); ctx.moveTo(3, -21); ctx.lineTo(8, -28); ctx.stroke();
      ctx.fillStyle = '#ffd23f'; ell(ctx, 3, -21, 1.6, 1.6);
      if (this.puff > 0) { ctx.fillStyle = 'rgba(235,255,130,0.95)'; ell(ctx, 8, -5, 3 + 4 * this.puff, 2.5 + 3 * this.puff); }
      const swing = (this.slash || 0) > 0 ? -1.2 : 0;
      ctx.save(); ctx.translate(6, -7); ctx.rotate(-0.4 + swing);
      ctx.fillStyle = '#2a1a1a'; ctx.fillRect(0, -1.2, 5, 2.4);
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(4.5, -2.2, 1.5, 4.4);
      ctx.fillStyle = '#e8eef4'; ctx.fillRect(6, -0.9, 14, 1.8);
      ctx.restore();
      return;
    }
    ctx.fillStyle = C.teal; rr(ctx, -5, -14, 14, 3, 1.5); ctx.fill();
    const sway = Math.sin(this.anim * 9) * 2;
    ctx.beginPath(); ctx.moveTo(-5, -13); ctx.lineTo(-13, -17 + sway); ctx.lineTo(-12, -13 + sway); ctx.fill();
    if (this.puff > 0) { ctx.fillStyle = 'rgba(235,255,130,0.95)'; ell(ctx, 8, -5, 3 + 4 * this.puff, 2.5 + 3 * this.puff); }
    limb(ctx, 6, -8, 18, -10, '#c9a55a', 2);
  }
}

// Raised by the Undead Staff: a friendly shadow skeleton that fights for you for a while.
class UndeadAlly {
  constructor(x, y, life) {
    this.x = x - 13; this.y = y - 22; this.w = 26; this.h = 44;
    this.life = life; this.rise = 0.6; this.cd = 0.4; this.t = Math.random() * 5; this.facing = 1;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  update(dt, game) {
    this.t += dt;
    this.life -= dt;
    if (this.rise > 0) { this.rise -= dt; return; }
    const p = game.player, tgt = game.nearestTarget(this.cx, this.cy, 700);
    let tx, ty;
    if (tgt) { tx = tgt.cx + (this.cx < tgt.cx ? -150 : 150); ty = tgt.cy - 30; }
    else { tx = p.cx - p.facing * 80; ty = p.y - 40; }
    const dx = tx - this.cx, dy = ty - this.cy, d = Math.hypot(dx, dy);
    if (d > 2) { const s = Math.min(d, 280 * dt); this.x += dx / d * s; this.y += dy / d * s; }
    this.y += Math.sin(this.t * 4) * 20 * dt;
    this.facing = tgt ? (Math.sign(tgt.cx - this.cx) || 1) : p.facing;
    this.cd -= dt;
    if (tgt && this.cd <= 0) {
      const ax = tgt.cx - this.cx, ay = tgt.cy - this.cy, ad = Math.hypot(ax, ay) || 1;
      game.projectiles.push(new Projectile(this.cx, this.cy - 6, ax / ad * 900, ay / ad * 900, 'abone', 'player', 0.9));
      Sfx.toss();
      this.cd = 1;
    }
  }

  draw(ctx, game) {
    ctx.save();
    ctx.globalAlpha = clamp(this.life, 0, 1) * (this.rise > 0 ? 1 - this.rise / 0.6 : 1);
    ctx.translate(this.cx, this.cy);
    const grow = this.rise > 0 ? 1 - this.rise / 0.6 * 0.6 : 1;
    ctx.scale(this.facing * grow, grow);
    // A plain shadow skeleton: dark all over, pitch-black eyes, no glow.
    drawBones(ctx, Math.sin(this.t * 3) * 3, '#2e2838', '#000000');
    ctx.restore();
  }
}
