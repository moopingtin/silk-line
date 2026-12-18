'use strict';
// Clawbolt, the electric robot crab — plus the table of every boss.

class Clawbolt extends Boss {
  constructor(arena, level) {
    super(arena, level);
    this.kind = 'crab';
    this.name = 'CLAWBOLT';
    this.title = 'The Shocking Robo-Crab';
    this.color = C.volt;
    this.maxHp += 4; this.hp = this.maxHp;
    this.w = 120; this.h = 70;
    this.x = arena.x + arena.w - 300;
    this.y = arena.roofY - this.h;
    this.vx = 0; this.dir = -1; this.over = false; this.clawUp = 0;
  }

  // Can't be hurt while curled up in his electric shell.
  canBeHit() { return super.canBeHit() && this.state !== 'shield'; }

  update(dt, game) {
    if (this.baseUpdate(dt, game)) return;
    const p = game.player, A = this.arena;
    const sm = this.speed() * (this.over ? 1.25 : 1);
    const toP = Math.sign(p.cx - this.cx) || 1;
    this.clawUp = Math.max(0, this.clawUp - dt * 3);

    // Surprise! At half health he OVERCHARGES.
    if (!this.over && this.hp <= this.maxHp / 2) {
      this.over = true;
      game.banner('CLAWBOLT OVERCHARGED!', 'Sparks everywhere — and he got faster!', C.volt);
      game.burst(this.cx, this.cy, 40, [C.volt, '#fff', '#7ad0ff'], 280);
      game.shake = 8;
      Sfx.boss();
    }
    if (Math.random() < (this.over ? 0.4 : 0.15)) game.burst(this.cx + rand(-50, 50), this.y + rand(0, 30), 1, [C.volt, '#fff'], 120, 0.25, 0, 2);

    switch (this.state) {
      case 'intro':
        this.facing = toP; this.t -= dt;
        if (this.t <= 0) this.toIdle(1);
        break;
      case 'idle':
        this.facing = toP;
        if (Math.abs(p.cx - this.cx) > 160) this.x += toP * 60 * sm * dt;
        this.t -= dt * sm;
        if (this.t <= 0) {
          const a = this.pickAttack(['scuttle', 'shockwave', 'lightning', 'tesla', 'shield']);
          this.state = a + 'Wind';
          this.t = a === 'shield' ? 0.3 : 0.6;
          this.dir = toP;
        }
        break;
      case 'scuttleWind':
        this.t -= dt * sm; this.clawUp = 1;
        if (this.t <= 0) { this.state = 'scuttle'; this.vx = this.dir * 600 * sm; Sfx.slide(); }
        break;
      case 'scuttle':
        // Charges sideways across the roof, crackling.
        this.x += this.vx * dt;
        game.burst(this.cx - this.dir * 50, this.y + this.h, 1, [C.volt, '#fff'], 120, 0.3, 200, 3);
        if (this.x < A.x + 10 || this.x + this.w > A.x + A.w - 10) {
          this.vx = 0; this.toIdle(1.1); game.shake = 6; Sfx.land();
        }
        break;
      case 'shockwaveWind':
        // Slams his claws: electric waves race along the roof both ways. Jump over them!
        this.t -= dt * sm; this.clawUp = 1;
        if (this.t <= 0) {
          for (const s of [-1, 1]) game.projectiles.push(new Projectile(this.cx + s * 60, A.roofY - 14, s * 420 * sm, 0, 'wave', 'enemy', 3.5));
          game.shake = 8;
          Sfx.zap();
          this.toIdle(1.4);
        }
        break;
      case 'lightningWind':
        // Lightning strikes where yellow lines flicker.
        this.t -= dt * sm; this.clawUp = 1;
        if (this.t <= 0) {
          const n = 3 + (this.over ? 2 : 0) + Math.min(2, this.level - 1);
          for (let i = 0; i < n; i++) {
            const x = clamp(p.cx + (i - (n - 1) / 2) * 150 + rand(-20, 20), A.x + 20, A.x + A.w - 20);
            const s = new Projectile(x, A.roofY, 0, 0, 'strike', 'enemy', 0.25);
            s.delay = 1; s.top = A.roofY - 620;
            game.projectiles.push(s);
          }
          Sfx.zap();
          this.toIdle(1.8);
        }
        break;
      case 'teslaWind':
        // Lobs bouncing balls of electricity.
        this.t -= dt * sm; this.clawUp = 1;
        if (this.t <= 0) {
          for (let i = 0; i < 3; i++) {
            const orb = new Projectile(this.cx, this.y, toP * (160 + i * 120) * sm, -500, 'orb', 'enemy', 4);
            orb.floorY = A.roofY - 12;
            game.projectiles.push(orb);
          }
          Sfx.zap();
          this.toIdle(1.5);
        }
        break;
      case 'shieldWind':
        this.t -= dt;
        if (this.t <= 0) { this.state = 'shield'; this.t = 1.6; Sfx.zap(); }
        break;
      case 'shield':
        // Curled up in a crackling shell, then — ZAP! — sparks burst out in a ring.
        this.t -= dt;
        if (Math.random() < 0.6) game.burst(this.cx + rand(-60, 60), this.cy + rand(-30, 30), 1, [C.volt, '#fff'], 160, 0.2, 0, 2);
        if (this.t <= 0) {
          const n = this.over ? 12 : 8;
          for (let i = 0; i < n; i++) {
            const a = Math.PI + (i / (n - 1)) * Math.PI; // upward half-ring
            game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(a) * 380, Math.sin(a) * 380, 'zapball', 'enemy', 1.6));
          }
          Sfx.zap(); game.shake = 5;
          this.toIdle(1);
        }
        break;
    }
    this.x = clamp(this.x, A.x + 10, A.x + A.w - 10 - this.w);
  }

  draw(ctx, game) {
    ctx.save();
    ctx.translate(this.cx, this.y + this.h);
    ctx.scale(this.facing, 1);
    const W = this.flash > 0 ? '#ffffff' : null;
    const shell = W || '#4a6a8a', body = W || C.steel, dark = W || '#2c3e54';
    const eye = this.over ? '#ff4a4a' : C.volt;
    const curled = this.state === 'shield';
    const walk = this.state === 'scuttle' ? this.anim * 30 : (this.state === 'idle' ? this.anim * 10 : 0);
    // legs
    for (let i = 0; i < 3; i++) {
      for (const s of [-1, 1]) {
        const lx = s * (22 + i * 14), k = Math.sin(walk + i * 2 + (s > 0 ? 1 : 0)) * 4;
        limb(ctx, lx, -24, lx + s * 16, -12 + k, dark, 5);
        limb(ctx, lx + s * 16, -12 + k, lx + s * 20, 0, dark, 4);
      }
    }
    if (curled) ctx.translate(0, 8);
    // body + shell
    ctx.fillStyle = body; ell(ctx, 0, -34, 54, 26);
    ctx.fillStyle = shell; ell(ctx, 0, -42, 50, 20);
    ctx.fillStyle = W || '#7a9aba'; ell(ctx, -10, -50, 26, 7);
    ctx.fillStyle = dark;
    for (const rx of [-36, -12, 12, 36]) ell(ctx, rx, -34, 2.5, 2.5); // rivets
    // glowing power core
    ctx.fillStyle = 'rgba(255,233,74,0.35)'; ell(ctx, 0, -40, 14 + Math.sin(this.anim * 12) * 2, 10);
    ctx.fillStyle = C.volt; ell(ctx, 0, -40, 7, 5);
    if (!curled) {
      // eye stalks
      for (const ex of [14, 30]) {
        limb(ctx, ex, -54, ex + 2, -74, dark, 4);
        ctx.fillStyle = '#111'; ell(ctx, ex + 2, -78, 7, 7);
        ctx.fillStyle = eye; ell(ctx, ex + 3, -78, 3.5, 3.5);
      }
      // antenna
      limb(ctx, -20, -58, -26, -86, dark, 3);
      ctx.fillStyle = C.volt; ell(ctx, -26, -88, 4 + Math.sin(this.anim * 10), 4 + Math.sin(this.anim * 10));
    }
    // claws: raised when attacking, folded over the face in the shell
    const up = curled ? 0 : this.clawUp;
    for (const s of [1, -1]) {
      ctx.save();
      ctx.translate(s * 50, -40);
      ctx.rotate(s > 0 ? -0.4 - up * 0.9 : 0.3 + up * 0.5);
      limb(ctx, 0, 0, 22, 0, body, 9);
      ctx.translate(26, 0);
      ctx.fillStyle = shell; ell(ctx, 6, 0, 16, 12);
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(28, -8 - up * 6); ctx.lineTo(18, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(26, 8 + up * 6); ctx.lineTo(18, 0); ctx.fill();
      if (up > 0.3) { ctx.fillStyle = 'rgba(255,233,74,0.6)'; ell(ctx, 26, 0, 6 + Math.sin(this.anim * 30) * 2, 6); }
      ctx.restore();
    }
    // crackling electric shell
    if (curled || this.over) {
      ctx.strokeStyle = curled ? C.volt : 'rgba(255,233,74,0.5)'; ctx.lineWidth = curled ? 2.5 : 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const a = Math.PI + i / 16 * Math.PI, r = (curled ? 70 : 64) + rand(-5, 5);
        const x = Math.cos(a) * r, y = -36 + Math.sin(a) * r * 0.75;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    this.drawCocoon(ctx);
  }
}

const BOSS_TYPES = { frost: Frostbeak, frog: Venomtoe, fire: Emberwing, zombie: ZombieKing, crab: Clawbolt };
