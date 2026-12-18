'use strict';
// Boss fights: Frostbeak (ice penguin) and Venomtoe (poison dart frog ninja).

class Boss {
  constructor(arena, level) {
    this.arena = arena;
    this.level = level; // how many times you've fought this boss in this run
    this.maxHp = (6 + 2 * Math.min(level - 1, 9)) * 2; // doubled boss health; stops growing after round 10
    this.hp = this.maxHp;
    this.spd = 1 + 0.15 * Math.min(level - 1, 6); // stops speeding up after round 7
    this.state = 'intro'; this.t = 1.5;
    this.flash = 0; this.slow = 0; this.anim = 0;
    this.defeated = false; this.gone = false; this.removeT = 0;
    this.hidden = false; this.facing = -1; this.lastAttack = '';
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  canBeHit() { return !this.defeated && !this.hidden && this.state !== 'intro'; }

  hit(amount, type, game) {
    this.hp = Math.max(0, this.hp - amount);
    this.flash = 0.15;
    if (type === 'freeze') this.slow = 2;
    Sfx.bossHit();
    game.addScore(50);
    game.burst(this.cx, this.cy, 8, ['#fff', C.teal], 180);
    if (this.hp <= 0) this.defeat(game);
  }

  defeat(game) {
    this.defeated = true; this.state = 'defeated'; this.removeT = 2.4; this.hidden = false;
    game.onBossDefeated(this);
  }

  speed() { return this.spd * (this.slow > 0 ? 0.5 : 1); }

  // Shared per-frame logic. Returns true when the subclass should skip its AI.
  baseUpdate(dt, game) {
    this.anim += dt;
    this.flash -= dt;
    this.slow -= dt;
    if (this.defeated) {
      this.removeT -= dt;
      if (this.removeT <= 0) this.gone = true;
      return true;
    }
    const p = game.player;
    if (!this.hidden && this.state !== 'intro' && p.smoke <= 0 && overlap(this, p)) p.hurt(game);
    return false;
  }

  pickAttack(list) {
    let a;
    do { a = pick(list); } while (a === this.lastAttack && list.length > 1);
    this.lastAttack = a;
    return a;
  }

  toIdle(t) { this.state = 'idle'; this.t = t; }

  drawCocoon(ctx) {
    if (!this.defeated) return;
    ctx.save();
    ctx.globalAlpha = clamp(this.removeT / 0.6, 0, 1);
    ctx.fillStyle = 'rgba(240,240,255,0.8)'; ell(ctx, this.cx, this.cy, this.w / 2 + 6, this.h / 2 + 6);
    ctx.strokeStyle = C.teal; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(this.x - 6, this.y + this.h * (0.1 + i * 0.2));
      ctx.lineTo(this.x + this.w + 6, this.y + this.h * (0.2 + i * 0.18));
      ctx.stroke();
    }
    ctx.restore();
  }
}

class Frostbeak extends Boss {
  constructor(arena, level) {
    super(arena, level);
    this.kind = 'frost';
    this.name = 'FROSTBEAK';
    this.title = 'The Ice-Cold Penguin';
    this.color = C.ice;
    this.w = 84; this.h = 88;
    this.x = arena.x + arena.w - 260;
    this.y = arena.roofY - this.h;
    this.vx = 0; this.trail = null; this.dir = -1;
    this.attacks = ['slide', 'shards', 'icicles'];
  }

  update(dt, game) {
    if (this.baseUpdate(dt, game)) return;
    const p = game.player, A = this.arena, sm = this.speed();
    const toP = Math.sign(p.cx - this.cx) || 1;
    if (Math.random() < 0.12) game.burst(this.cx + rand(-40, 40), this.y + rand(0, 40), 1, C.ice, 20, 0.8, -40, 2);

    switch (this.state) {
      case 'intro':
        this.facing = toP; this.t -= dt;
        if (this.t <= 0) this.toIdle(1);
        break;
      case 'idle':
        this.facing = toP;
        if (Math.abs(p.cx - this.cx) > 140) this.x += toP * 55 * sm * dt;
        this.t -= dt * sm;
        if (this.t <= 0) {
          const a = this.pickAttack(this.attacks);
          this.state = a + 'Wind';
          this.t = a === 'slide' ? 0.7 : 0.55;
          this.dir = toP; this.facing = toP;
        }
        break;
      case 'slideWind':
        this.t -= dt * sm;
        if (this.t <= 0) {
          this.state = 'slide';
          this.vx = this.dir * 640 * sm;
          this.trail = { x1: this.cx, x2: this.cx, y: A.roofY, life: 7 };
          game.iceTrails.push(this.trail);
          Sfx.slide();
        }
        break;
      case 'slide':
        this.x += this.vx * dt;
        this.trail.x1 = Math.min(this.trail.x1, this.x + 6);
        this.trail.x2 = Math.max(this.trail.x2, this.x + this.w - 6);
        this.trail.life = 7;
        game.burst(this.cx - this.dir * 30, this.y + this.h, 1, ['#fff', C.ice], 90, 0.5, 200);
        if (this.x < A.x + 10 || this.x + this.w > A.x + A.w - 10) {
          this.vx = 0; this.toIdle(1.2); game.shake = 6; Sfx.land();
        }
        break;
      case 'shardsWind':
        this.t -= dt * sm;
        if (this.t <= 0) {
          const oy = this.y + 30, ang = Math.atan2(p.cy - oy, p.cx - this.cx);
          for (const o of [-0.22, 0, 0.22]) {
            game.projectiles.push(new Projectile(this.cx, oy, Math.cos(ang + o) * 520 * sm, Math.sin(ang + o) * 520 * sm, 'shard', 'enemy', 3));
          }
          Sfx.crack();
          this.toIdle(1.3);
        }
        break;
      case 'iciclesWind':
        this.t -= dt * sm;
        if (this.t <= 0) {
          const n = 4 + Math.min(3, this.level - 1);
          for (let i = 0; i < n; i++) {
            const x = clamp(p.cx + (i - (n - 1) / 2) * 150 + rand(-30, 30), A.x + 20, A.x + A.w - 20);
            const ic = new Projectile(x, A.roofY - 575, 0, 0, 'bicicle', 'enemy', 5);
            ic.delay = 0.9;
            game.projectiles.push(ic);
          }
          Sfx.crack();
          this.toIdle(1.6);
        }
        break;
    }
    this.x = clamp(this.x, A.x + 10, A.x + A.w - 10 - this.w);
  }

  draw(ctx, game) {
    ctx.save();
    ctx.translate(this.cx, this.y + this.h);
    ctx.scale(this.facing, 1);
    const sliding = this.state === 'slide';
    if (sliding) { ctx.translate(0, -36); ctx.rotate(Math.PI / 2); }
    else {
      ctx.translate(0, -44);
      if (this.state === 'slideWind') ctx.scale(1.05, 0.88);
      else if (this.state === 'idle') ctx.rotate(Math.sin(this.anim * 6) * 0.05);
    }
    const W = this.flash > 0 ? '#ffffff' : null;
    ctx.fillStyle = '#ff9a2e'; ell(ctx, -14, 42, 12, 5); ell(ctx, 14, 42, 12, 5);
    ctx.fillStyle = W || '#15161f'; ell(ctx, 0, 0, 36, 44);
    ctx.fillStyle = W || '#f4f7ff'; ell(ctx, 6, 8, 24, 32);
    const raised = this.state === 'shardsWind' || this.state === 'iciclesWind';
    const fl = raised ? -1.3 : 0.3 + Math.sin(this.anim * 4) * 0.12;
    ctx.fillStyle = W || '#15161f';
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(s * 30, -6); ctx.rotate(s * -fl); ell(ctx, 0, 16, 8, 20); ctx.restore();
    }
    if (raised) { ctx.fillStyle = 'rgba(190,240,255,0.6)'; ell(ctx, 0, -60, 16 + Math.sin(this.anim * 20) * 3, 10); }
    ctx.fillStyle = '#3fa9ff'; rr(ctx, -31, -19, 62, 10, 5); ctx.fill(); rr(ctx, -26, -13, 11, 24, 4); ctx.fill();
    ctx.fillStyle = '#fff'; ell(ctx, 12, -28, 7, 8);
    ctx.fillStyle = '#111'; ell(ctx, 14, -27, 3.5, 4);
    limb(ctx, 4, -38, 20, -33, '#0a0a10', 3);
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath(); ctx.moveTo(22, -24); ctx.lineTo(42, -18); ctx.lineTo(22, -13); ctx.fill();
    if (this.drawHat) this.drawHat(ctx);
    ctx.restore();
    this.drawCocoon(ctx);
  }
}

class Venomtoe extends Boss {
  constructor(arena, level) {
    super(arena, level);
    this.kind = 'frog';
    this.name = 'VENOMTOE';
    this.title = 'The Poison Frog Ninja';
    this.color = C.poison;
    this.w = 64; this.h = 52;
    this.x = arena.x + arena.w - 240;
    this.y = arena.roofY - this.h;
    this.perch = 'roof'; this.puff = 0; this.burstN = 0;
  }

  spots() {
    const A = this.arena, s = [];
    for (let i = 0; i < 3; i++) s.push({ x: A.x + 120 + Math.random() * (A.w - 240) - this.w / 2, y: A.roofY - this.h, perch: 'roof' });
    for (const b of A.beams) s.push({ x: b.x + b.w / 2 - this.w / 2, y: b.y - this.h, perch: 'beam' });
    s.push({ x: A.towerX - this.w, y: A.towerTop + rand(60, 250), perch: 'wall' });
    return s;
  }

  pickSpot(game) {
    const p = game.player;
    let s;
    for (let i = 0; i < 8; i++) {
      s = pick(this.spots());
      if (Math.hypot(s.x - p.x, s.y - p.y) > 220) return s;
    }
    return s;
  }

  update(dt, game) {
    if (this.baseUpdate(dt, game)) return;
    const p = game.player, sm = this.speed();
    this.facing = Math.sign(p.cx - this.cx) || 1;
    switch (this.state) {
      case 'intro':
        this.t -= dt;
        if (this.t <= 0) this.toIdle(0.8);
        break;
      case 'idle':
        this.t -= dt * sm;
        if (this.t <= 0) {
          const a = this.pickAttack(['darts', 'leap', 'smoke', 'darts2']);
          if (a === 'darts' || a === 'darts2') {
            this.state = 'aim'; this.t = 0.65;
            this.burstN = Math.random() < 0.5 ? 1 : 3;
          } else if (a === 'leap') {
            this.startLeap(game);
          } else {
            this.state = 'smoke'; this.t = 0.7; this.hidden = true;
            game.burst(this.cx, this.cy, 34, ['#555', '#8a8a9a', C.frog], 220, 0.8, -60, 8);
            Sfx.smoke();
          }
        }
        break;
      case 'aim':
        this.t -= dt * sm;
        this.puff = clamp(1 - this.t / 0.65, 0, 1);
        if (this.t <= 0) {
          this.fireDart(game);
          this.burstN--;
          if (this.burstN > 0) this.t = 0.18;
          else { this.puff = 0; this.toIdle(1.1); }
        }
        break;
      case 'leap': {
        this.lt += dt * sm;
        const k = Math.min(1, this.lt / this.T);
        this.x = this.sx + (this.tx - this.sx) * k;
        this.y = this.sy + (this.ty - this.sy) * k - Math.sin(k * Math.PI) * this.arc;
        if (k >= 1) { this.perch = this.tp; this.toIdle(0.6); Sfx.land(); }
        break;
      }
      case 'smoke':
        this.t -= dt * sm;
        if (this.t <= 0) {
          const s = this.pickSpot(game);
          this.x = s.x; this.y = s.y; this.perch = s.perch; this.hidden = false;
          game.burst(this.cx, this.cy, 30, ['#555', '#8a8a9a', C.frog], 200, 0.7, -60, 8);
          Sfx.smoke();
          this.toIdle(0.5);
        }
        break;
    }
  }

  startLeap(game) {
    const s = this.pickSpot(game);
    this.state = 'leap';
    this.sx = this.x; this.sy = this.y; this.tx = s.x; this.ty = s.y; this.tp = s.perch;
    this.lt = 0; this.T = 0.8; this.arc = 120 + Math.abs(this.tx - this.sx) * 0.15;
    this.perch = 'air';
    Sfx.jump();
  }

  fireDart(game) {
    const p = game.player, ox = this.cx + this.facing * 30, oy = this.cy;
    const dx = p.cx - ox, dy = p.cy - oy, d = Math.hypot(dx, dy) || 1, s = 720 * this.spd;
    game.projectiles.push(new Projectile(ox, oy, dx / d * s, dy / d * s, 'bdart', 'enemy', 2.5));
    Sfx.dart();
  }

  draw(ctx, game) {
    if (this.hidden) return;
    ctx.save();
    ctx.translate(this.cx, this.y + this.h);
    ctx.scale(this.facing, 1);
    if (this.perch === 'wall') ctx.rotate(-0.3);
    if (this.state === 'leap') { ctx.translate(0, -26); ctx.scale(0.9, 1.15); ctx.translate(0, 26); }
    const G = this.flash > 0 ? '#ffffff' : C.frog;
    ctx.fillStyle = C.frogDark; ell(ctx, -20, -8, 16, 9); ell(ctx, 18, -6, 10, 7);
    ctx.fillStyle = G; ell(ctx, 0, -22, 30, 20);
    ctx.fillStyle = '#101010';
    ell(ctx, -12, -30, 5, 4); ell(ctx, -2, -14, 4, 3); ell(ctx, -20, -18, 3, 3); ell(ctx, 6, -33, 4, 3);
    ctx.fillStyle = '#c4ff7a'; ell(ctx, 10, -12, 16, 8);
    ctx.fillStyle = G; ell(ctx, 8, -40, 9, 9); ell(ctx, 22, -38, 8, 8);
    ctx.fillStyle = '#ffd23f'; ell(ctx, 10, -41, 5, 5.5); ell(ctx, 24, -39, 4.5, 5);
    ctx.fillStyle = '#111'; ell(ctx, 11, -41, 2, 4); ell(ctx, 25, -39, 2, 3.5);
    ctx.fillStyle = '#111'; rr(ctx, -8, -38, 40, 6, 3); ctx.fill();
    const sway = Math.sin(this.anim * 8) * 3;
    ctx.beginPath(); ctx.moveTo(-6, -36); ctx.lineTo(-24, -44 + sway); ctx.lineTo(-22, -38 + sway); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(-22, -30 + sway); ctx.lineTo(-20, -26 + sway); ctx.fill();
    if (this.puff > 0) { ctx.fillStyle = 'rgba(235,255,130,0.95)'; ell(ctx, 22, -14, 6 + 8 * this.puff, 5 + 6 * this.puff); }
    limb(ctx, 20, -22, 50, -26, '#c9a55a', 4);
    ctx.fillStyle = '#8a6a2a'; ctx.fillRect(32, -27, 2, 6); ctx.fillRect(42, -28, 2, 6);
    limb(ctx, 8, -10, 26, -20, C.frogDark, 5);
    ctx.restore();
    this.drawCocoon(ctx);
  }
}
