'use strict';
// Arctic Wonderland, where Pip was born: Polar Bears, Arctic Foxes and four icy bosses.

// ---------- villains ----------

// Walks the rooftop, throws snowballs, and charges if you land on its roof.
class PolarBear extends Enemy {
  constructor(b) {
    super(b.x + rand(30, Math.max(40, b.w - 80)), b.y - 40, 50, 40);
    this.b = b; this.vx = pick([-50, 50]); this.charge = 0;
  }

  act(dt, game) {
    const p = game.player, dx = p.cx - this.cx, dy = p.cy - this.cy, b = this.b;
    this.x += this.vx * dt;
    if (this.charge > 0) {
      this.charge -= dt;
      if (this.charge <= 0) this.vx = Math.sign(this.vx) * 50;
    } else {
      this.cd -= dt;
      const sameRoof = Math.abs(p.y + p.h - b.y) < 8 && p.cx > b.x && p.cx < b.x + b.w;
      if (this.cd <= 0 && p.smoke <= 0 && sameRoof && Math.abs(dx) < 380) {
        this.charge = 1.1; this.vx = Math.sign(dx) * 300; this.cd = rand(2.5, 3.5);
        game.burst(this.cx, this.y + 10, 8, ['#fff', C.ice], 100);
        Sfx.land();
      } else if (this.cd <= 0 && p.smoke <= 0 && Math.abs(dx) < 560 && Math.abs(dy) < 420) {
        this.cd = rand(2.4, 3.4);
        const T = clamp(Math.abs(dx) / 450, 0.5, 1.2);
        game.projectiles.push(new Projectile(this.cx, this.y + 6, dx / T, (dy - 0.5 * 400 * T * T) / T, 'snowball', 'enemy', 3));
        Sfx.throw();
      }
    }
    if (this.x < b.x + 8) { this.x = b.x + 8; this.vx = Math.abs(this.vx); }
    if (this.x + this.w > b.x + b.w - 8) { this.x = b.x + b.w - 8 - this.w; this.vx = -Math.abs(this.vx); }
    this.facing = Math.sign(this.vx) || 1;
  }

  draw(ctx, game) {
    ctx.save();
    ctx.translate(this.cx, this.y + this.h);
    ctx.scale(this.facing, 1);
    const moving = this.state === 'normal' && this.stun <= 0;
    const step = moving ? Math.sin(this.t * (this.charge > 0 ? 18 : 7)) * 4 : 0;
    const fur = this.state === 'poisoned' ? '#d4f0b0' : '#f2f6fa', shade = '#d6e2ec';
    ctx.fillStyle = shade;
    rr(ctx, -20 + step, -14, 9, 14, 3); ctx.fill(); rr(ctx, 10 - step, -14, 9, 14, 3); ctx.fill();
    ctx.fillStyle = fur;
    rr(ctx, -14 - step, -14, 9, 14, 3); ctx.fill(); rr(ctx, 16 + step, -14, 9, 14, 3); ctx.fill();
    ell(ctx, -2, -22, 25, 15);
    ell(ctx, 20, -27, 12, 10);
    ell(ctx, 15, -36, 4, 4);
    ctx.fillStyle = shade; ell(ctx, 29, -24, 7, 5);
    ctx.fillStyle = '#111'; ell(ctx, 35, -25, 2.6, 2); ell(ctx, 22, -30, 1.7, 1.7);
    if (this.charge > 0) {
      limb(ctx, 18, -34, 26, -31, '#111', 2); // angry brow
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ell(ctx, 40 + Math.sin(this.t * 30) * 2, -28, 4, 3); // huff
    }
    ctx.restore();
    this.drawStatus(ctx, game);
  }
}

// Darts along the rooftop and pounces at you when you get close.
class ArcticFox extends Enemy {
  constructor(b) {
    super(b.x + rand(20, Math.max(30, b.w - 50)), b.y - 22, 32, 22);
    this.b = b; this.vx = pick([-110, 110]); this.air = false; this.cd = rand(1, 2);
  }

  act(dt, game) {
    const p = game.player, dx = p.cx - this.cx, b = this.b;
    if (this.air) {
      this.vy += GRAVITY * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.y >= b.y - this.h) { this.y = b.y - this.h; this.air = false; this.vx = (Math.sign(this.vx) || 1) * 110; }
    } else {
      this.x += this.vx * dt;
      this.cd -= dt;
      if (this.cd <= 0 && p.smoke <= 0 && Math.abs(dx) < 300 && p.cy < b.y + 10) {
        this.air = true; this.vy = -620; this.vx = clamp(dx * 1.3, -380, 380); this.cd = rand(1.6, 2.6);
        Sfx.jump();
      }
    }
    if (this.x < b.x + 4) { this.x = b.x + 4; this.vx = Math.abs(this.vx); }
    if (this.x + this.w > b.x + b.w - 4) { this.x = b.x + b.w - 4 - this.w; this.vx = -Math.abs(this.vx); }
    this.facing = Math.sign(this.vx) || 1;
  }

  draw(ctx, game) {
    ctx.save();
    ctx.translate(this.cx, this.y + this.h);
    ctx.scale(this.facing, 1);
    const run = this.state === 'normal' && this.stun <= 0 && !this.air ? Math.sin(this.t * 16) * 3 : 0;
    const fur = this.state === 'poisoned' ? '#d4f0b0' : '#ffffff';
    if (this.air) ctx.rotate(-0.25);
    ctx.fillStyle = '#e2eef8';
    ctx.beginPath(); ctx.moveTo(-10, -12); ctx.quadraticCurveTo(-30, -26 + run, -28, -6); ctx.quadraticCurveTo(-20, -4, -10, -8); ctx.fill(); // fluffy tail
    ctx.fillStyle = fur;
    limb(ctx, -7, -6, -7 - run, 0, fur, 3); limb(ctx, 7, -6, 7 + run, 0, fur, 3);
    ell(ctx, 0, -10, 13, 7);
    ell(ctx, 13, -15, 7, 6);
    ctx.beginPath(); ctx.moveTo(9, -19); ctx.lineTo(10, -28); ctx.lineTo(14, -20); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, -20); ctx.lineTo(17, -28); ctx.lineTo(18, -18); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18, -16); ctx.lineTo(25, -13); ctx.lineTo(18, -11); ctx.fill(); // snout
    ctx.fillStyle = '#111'; ell(ctx, 25, -13, 1.6, 1.4); ell(ctx, 15, -16, 1.5, 1.7);
    ctx.restore();
    this.drawStatus(ctx, game);
  }
}

// ---------- bosses ----------

// An icy cousin of Emberwing. Surprise: a spinning blizzard of hail.
class Frostwing extends Emberwing {
  constructor(arena, level) {
    super(arena, level);
    this.kind = 'frostwing';
    this.name = 'FROSTWING';
    this.title = 'The Blizzard Hawk';
    this.color = '#9fe8ff';
    this.shot = 'iceball'; this.drop = 'hail';
    this.attacks = ['dive', 'fireballs', 'rain', 'blizzard'];
    this.pal = { tail: ['#6cc8ff', C.ice, '#ffffff'], wingBack: '#4a8ab8', wing: '#8fd8ff', body: '#5aa8e0', belly: '#e8f8ff', head: '#8fd8ff', crest: '#ffffff', beak: '#cfe6f5', brow: '#1a3a5a' };
  }

  update(dt, game) {
    if (this.state === 'blizzardWind' || this.state === 'blizzard') {
      if (this.baseUpdate(dt, game)) return;
      const sm = this.speed();
      this.t -= dt * sm;
      this.y += (this.homeY + 40 - this.y) * Math.min(1, dt * 3);
      game.burst(this.cx + rand(-300, 300), this.y - 100, 1, ['#fff', C.ice], 30, 1.2, 120, 3);
      if (this.state === 'blizzardWind') {
        if (this.t <= 0) { this.state = 'blizzard'; this.t = 2.2; this.spin = 0; this.shotT = 0; Sfx.slide(); }
      } else {
        this.spin += dt * 7; this.shotT -= dt;
        if (this.shotT <= 0) {
          this.shotT = 0.1;
          game.projectiles.push(new Projectile(this.cx, this.cy, Math.cos(this.spin) * 360, Math.abs(Math.sin(this.spin)) * 360 + 60, 'hail', 'enemy', 2.5));
        }
        if (this.t <= 0) this.toIdle(1.2);
      }
      return;
    }
    super.update(dt, game);
  }
}

// A huge yeti: rolling snow boulders, a ground pound that shakes icicles loose, and a crushing leap.
class Yeti extends Boss {
  constructor(arena, level) {
    super(arena, level);
    this.kind = 'yeti';
    this.name = 'AVALANCHE';
    this.title = 'The Abominable Yeti';
    this.color = '#e8f4ff';
    this.maxHp += 4; this.hp = this.maxHp;
    this.w = 100; this.h = 120;
    this.x = arena.x + arena.w - 300;
    this.y = arena.roofY - this.h;
    this.rage = false; this.armUp = 0;
  }

  update(dt, game) {
    if (this.baseUpdate(dt, game)) return;
    const p = game.player, A = this.arena;
    const sm = this.speed() * (this.rage ? 1.25 : 1);
    const toP = Math.sign(p.cx - this.cx) || 1;
    this.armUp = Math.max(0, this.armUp - dt * 2);
    if (!this.rage && this.hp <= this.maxHp / 2) {
      this.rage = true;
      game.banner('AVALANCHE IS FURIOUS!', 'Two boulders at once — watch out!', '#e8f4ff');
      game.shake = 10;
      Sfx.boss();
    }
    switch (this.state) {
      case 'intro':
        this.facing = toP; this.t -= dt;
        if (this.t <= 0) this.toIdle(1);
        break;
      case 'idle':
        this.facing = toP;
        if (Math.abs(p.cx - this.cx) > 200) this.x += toP * 50 * sm * dt;
        this.t -= dt * sm;
        if (this.t <= 0) {
          const a = this.pickAttack(['boulder', 'pound', 'leap']);
          this.state = a + 'Wind'; this.t = 0.7;
        }
        break;
      case 'boulderWind':
        this.armUp = 1; this.t -= dt * sm;
        if (this.t <= 0) {
          const n = this.rage ? 2 : 1;
          for (let i = 0; i < n; i++) {
            const b = new Projectile(this.cx, this.y + 10, toP * (260 + i * 160), -520, 'snowboulder', 'enemy', 5);
            b.floorY = A.roofY - 22;
            game.projectiles.push(b);
          }
          Sfx.throw();
          this.toIdle(1.5);
        }
        break;
      case 'poundWind':
        this.armUp = 1; this.t -= dt * sm;
        if (this.t <= 0) {
          game.shake = 12; Sfx.land();
          game.burst(this.cx, A.roofY, 24, ['#fff', C.ice], 260);
          const n = 5 + (this.rage ? 2 : 0);
          for (let i = 0; i < n; i++) {
            const x = clamp(p.cx + (i - (n - 1) / 2) * 140 + rand(-20, 20), A.x + 20, A.x + A.w - 20);
            const ic = new Projectile(x, A.roofY - 575, 0, 0, 'bicicle', 'enemy', 5);
            ic.delay = 0.9;
            game.projectiles.push(ic);
          }
          this.toIdle(1.6);
        }
        break;
      case 'leapWind':
        this.t -= dt * sm;
        if (this.t <= 0) {
          this.state = 'leap';
          this.sx = this.x; this.sy = this.y;
          this.tx = clamp(p.cx - this.w / 2, A.x + 10, A.x + A.w - 10 - this.w); this.ty = A.roofY - this.h;
          this.lt = 0; this.T = 0.9; this.arc = 230;
          Sfx.jump();
        }
        break;
      case 'leap': {
        this.lt += dt * sm;
        const k = Math.min(1, this.lt / this.T);
        this.x = this.sx + (this.tx - this.sx) * k;
        this.y = this.sy + (this.ty - this.sy) * k - Math.sin(k * Math.PI) * this.arc;
        if (k >= 1) {
          game.shake = 12; Sfx.land();
          for (const s of [-1, 1]) game.projectiles.push(new Projectile(this.cx + s * 50, A.roofY - 14, s * 400 * sm, 0, 'frostwave', 'enemy', 3.5));
          game.burst(this.cx, A.roofY, 20, ['#fff', C.ice], 240);
          this.toIdle(1.2);
        }
        break;
      }
    }
    this.x = clamp(this.x, A.x + 10, A.x + A.w - 10 - this.w);
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.cx, this.y + this.h);
    ctx.scale(this.facing, 1);
    if (this.state === 'leapWind') ctx.scale(1.08, 0.88);
    const W = this.flash > 0 ? '#ffffff' : null;
    const fur = W || '#f4f8fc', shade = W || '#d2e2f0', face = W || '#7aa8d0';
    const up = this.armUp;
    // legs + feet
    ctx.fillStyle = shade; rr(ctx, -30, -30, 22, 30, 8); ctx.fill(); rr(ctx, 8, -30, 22, 30, 8); ctx.fill();
    ctx.fillStyle = face; ell(ctx, -19, -2, 15, 6); ell(ctx, 19, -2, 15, 6);
    // back arm
    limb(ctx, -30, -80, -46, -36 - up * 80, shade, 18);
    // body with fur tufts
    ctx.fillStyle = fur; ell(ctx, 0, -60, 46, 46);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.15 + i * 0.4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 40, -60 + Math.sin(a) * 40); ctx.lineTo(Math.cos(a) * 54, -60 + Math.sin(a) * 52); ctx.lineTo(Math.cos(a + 0.2) * 42, -60 + Math.sin(a + 0.2) * 42); ctx.fill();
    }
    ctx.fillStyle = shade; ell(ctx, 6, -52, 26, 30);
    // head
    ctx.fillStyle = fur; ell(ctx, 10, -100, 28, 24);
    limb(ctx, -6, -116, -20, -132, W || '#c8b890', 6); limb(ctx, 22, -118, 34, -134, W || '#c8b890', 6); // horns
    ctx.fillStyle = face; ell(ctx, 18, -96, 19, 15);
    ctx.fillStyle = '#fff'; ell(ctx, 12, -102, 4.5, 4); ell(ctx, 26, -102, 4.5, 4);
    ctx.fillStyle = '#111'; ell(ctx, 13.5, -102, 2, 2.4); ell(ctx, 27.5, -102, 2, 2.4);
    limb(ctx, 7, -109, 17, -106, '#1a3a5a', 3); limb(ctx, 22, -106, 32, -109, '#1a3a5a', 3);
    ctx.fillStyle = '#1a2a40'; ell(ctx, 20, -88, 10, 5 + (this.rage ? 2 : 0));
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(13, -91); ctx.lineTo(15, -84); ctx.lineTo(17, -91); ctx.fill();
    ctx.beginPath(); ctx.moveTo(23, -91); ctx.lineTo(25, -84); ctx.lineTo(27, -91); ctx.fill();
    // front arm
    limb(ctx, 28, -78, 46, -34 - up * 82, fur, 18);
    ctx.fillStyle = shade; ell(ctx, 46, -30 - up * 82, 12, 11);
    if (up > 0.5 && this.state === 'boulderWind') { ctx.fillStyle = '#f4faff'; ell(ctx, 46, -48 - up * 82, 22, 22); }
    ctx.restore();
    this.drawCocoon(ctx);
  }
}

// A pirate walrus: ice cannonballs, a tusk charge, a belly flop and a boomerang anchor.
class Walrus extends Boss {
  constructor(arena, level) {
    super(arena, level);
    this.kind = 'walrus';
    this.name = 'BLUBBERBEARD';
    this.title = 'The Pirate Walrus';
    this.color = '#8ac4e0';
    this.maxHp += 4; this.hp = this.maxHp;
    this.w = 110; this.h = 80;
    this.x = arena.x + arena.w - 300;
    this.y = arena.roofY - this.h;
    this.vx = 0; this.vy = 0; this.dir = -1; this.anchor = null; this.rage = false;
  }

  update(dt, game) {
    if (this.baseUpdate(dt, game)) return;
    const p = game.player, A = this.arena;
    const sm = this.speed() * (this.rage ? 1.2 : 1);
    const toP = Math.sign(p.cx - this.cx) || 1;
    if (!this.rage && this.hp <= this.maxHp / 2) {
      this.rage = true;
      game.banner('ALL HANDS ON DECK!', 'Blubberbeard fires twice as many cannonballs!', this.color);
      Sfx.boss();
    }
    switch (this.state) {
      case 'intro':
        this.facing = toP; this.t -= dt;
        if (this.t <= 0) this.toIdle(1);
        break;
      case 'idle':
        this.facing = toP;
        if (Math.abs(p.cx - this.cx) > 220) this.x += toP * 45 * sm * dt;
        this.t -= dt * sm;
        if (this.t <= 0) {
          const a = this.pickAttack(['cannon', 'charge', 'flop', 'anchor']);
          this.state = a + 'Wind'; this.t = a === 'charge' ? 0.7 : 0.55; this.dir = toP;
        }
        break;
      case 'cannonWind':
        this.t -= dt * sm;
        if (this.t <= 0) {
          const offs = this.rage ? [-260, -130, 0, 130, 260] : [-150, 0, 150];
          const ox = this.cx + this.facing * 30, oy = this.y + 6, T = 1;
          for (const o of offs) {
            const tx = clamp(p.cx + o, A.x + 20, A.x + A.w - 20), ty = A.roofY - 10;
            game.projectiles.push(new Projectile(ox, oy, (tx - ox) / T, (ty - oy - 0.5 * 900 * T * T) / T, 'cannonball', 'enemy', 3));
          }
          game.burst(ox, oy, 12, ['#fff', '#aaa'], 120, 0.6, -80, 6);
          game.shake = 4; Sfx.land();
          this.toIdle(1.4);
        }
        break;
      case 'chargeWind':
        this.t -= dt * sm;
        if (this.t <= 0) { this.state = 'charge'; this.vx = this.dir * 520 * sm; this.facing = this.dir; Sfx.slide(); }
        break;
      case 'charge':
        this.x += this.vx * dt;
        game.burst(this.cx - this.dir * 50, this.y + this.h, 1, ['#fff', C.ice], 90, 0.4, 200);
        if (this.x < A.x + 10 || this.x + this.w > A.x + A.w - 10) { this.vx = 0; this.toIdle(1.2); game.shake = 6; Sfx.land(); }
        break;
      case 'flopWind':
        this.t -= dt * sm;
        if (this.t <= 0) { this.state = 'flop'; this.vy = -760; Sfx.jump(); }
        break;
      case 'flop':
        this.vy += 1800 * dt; this.y += this.vy * dt;
        if (this.vy > 0 && this.y >= A.roofY - this.h) {
          this.y = A.roofY - this.h;
          const spd = [420];
          if (this.rage) spd.push(260);
          for (const v of spd) for (const s of [-1, 1]) {
            game.projectiles.push(new Projectile(this.cx + s * 50, A.roofY - 14, s * v * sm, 0, 'frostwave', 'enemy', 3.5));
          }
          game.shake = 12; Sfx.land();
          game.burst(this.cx, A.roofY, 24, ['#fff', C.ice], 260);
          this.toIdle(1.3);
        }
        break;
      case 'anchorWind':
        this.t -= dt * sm;
        if (this.t <= 0) {
          const ox = this.cx, oy = this.y + 20, dx = p.cx - ox, dy = p.cy - oy, d = Math.hypot(dx, dy) || 1, s = 620 * sm;
          this.anchor = new Projectile(ox, oy, dx / d * s, dy / d * s, 'anchor', 'enemy', 4);
          this.anchor.home = this;
          game.projectiles.push(this.anchor);
          Sfx.throw();
          this.toIdle(1.8);
        }
        break;
    }
    this.x = clamp(this.x, A.x + 10, A.x + A.w - 10 - this.w);
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.cx, this.y + this.h);
    ctx.scale(this.facing, 1);
    const W = this.flash > 0 ? '#ffffff' : null;
    if (this.state === 'flopWind') ctx.scale(1.1, 0.85);
    if (this.state === 'charge') ctx.rotate(0.12);
    const skin = W || '#8a6a5a', belly = W || '#b0907e';
    // flippers + body
    ctx.fillStyle = W || '#6a4a3e'; ell(ctx, -44, -6, 18, 7); ell(ctx, 30, -8, 14, 7);
    ctx.fillStyle = skin; ell(ctx, -4, -34, 52, 34);
    ctx.fillStyle = belly; ell(ctx, 10, -24, 34, 20);
    // ice cannon strapped to his back
    if (!this.anchor || this.anchor.dead) {
      ctx.save(); ctx.translate(-20, -64); ctx.rotate(-0.5);
      ctx.fillStyle = W || '#2c3e54'; rr(ctx, -6, -8, 40, 16, 6); ctx.fill();
      ctx.fillStyle = C.ice; ell(ctx, 34, 0, 5, 8);
      ctx.restore();
    }
    // head
    ctx.fillStyle = skin; ell(ctx, 38, -52, 26, 22);
    ctx.fillStyle = W || '#c8a890'; ell(ctx, 54, -42, 14, 10); ell(ctx, 42, -40, 12, 9);
    ctx.fillStyle = '#5a3a2a';
    for (const [wx, wy] of [[50, -44], [56, -40], [46, -42], [52, -38]]) ell(ctx, wx, wy, 1.2, 1.2);
    // tusks
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath(); ctx.moveTo(44, -36); ctx.lineTo(48, -6); ctx.lineTo(51, -36); ctx.fill();
    ctx.beginPath(); ctx.moveTo(54, -36); ctx.lineTo(60, -8); ctx.lineTo(61, -36); ctx.fill();
    // eye + eyepatch
    ctx.fillStyle = '#111'; ell(ctx, 48, -58, 2.5, 2.8);
    ctx.fillStyle = '#111'; ell(ctx, 34, -58, 6, 5);
    limb(ctx, 14, -66, 56, -52, '#111', 2);
    // pirate hat with skull and crossbones
    ctx.fillStyle = W || '#1a1a24';
    ctx.beginPath(); ctx.moveTo(12, -68); ctx.quadraticCurveTo(38, -104, 64, -68); ctx.quadraticCurveTo(38, -78, 12, -68); ctx.fill();
    ctx.fillStyle = '#fff'; ell(ctx, 38, -82, 4, 3.5);
    limb(ctx, 33, -76, 43, -72, '#fff', 1.5); limb(ctx, 43, -76, 33, -72, '#fff', 1.5);
    if (this.rage) { ctx.fillStyle = 'rgba(255,80,80,0.5)'; ell(ctx, 48, -58, 5, 5); }
    ctx.restore();
    this.drawCocoon(ctx);
  }
}

// FINAL BOSS: Frostbeak in a Christmas hat, flinging exploding presents.
class FestiveFrostbeak extends Frostbeak {
  constructor(arena, level) {
    super(arena, level);
    this.kind = 'santa';
    this.name = 'FESTIVE FROSTBEAK';
    this.title = 'Final Boss of the Arctic Wonderland';
    this.color = '#ff5a6a';
    this.maxHp += 12; this.hp = this.maxHp;
    this.attacks = ['slide', 'shards', 'icicles', 'presents', 'giftRain'];
    this.jolly = false;
  }

  update(dt, game) {
    if (!this.defeated && !this.jolly && this.hp <= this.maxHp / 2) {
      this.jolly = true; this.spd *= 1.2;
      game.banner('HO HO HOLD ON!', 'Frostbeak is in a jolly rage — presents everywhere!', this.color);
      game.shake = 8;
      Sfx.boss();
    }
    if (this.state === 'presentsWind' || this.state === 'giftRainWind') {
      if (this.baseUpdate(dt, game)) return;
      const p = game.player, A = this.arena;
      this.facing = Math.sign(p.cx - this.cx) || 1;
      this.t -= dt * this.speed();
      if (this.t > 0) return;
      if (this.state === 'presentsWind') {
        // Lob presents that land, tick... and burst into ice shards.
        const n = 3 + Math.min(2, this.level - 1) + (this.jolly ? 2 : 0), T = 0.9;
        for (let i = 0; i < n; i++) {
          const tx = clamp(p.cx + (i - (n - 1) / 2) * 130, A.x + 20, A.x + A.w - 20), ox = this.cx, oy = this.y + 10;
          const pr = new Projectile(ox, oy, (tx - ox) / T, (A.roofY - 13 - oy - 0.5 * 900 * T * T) / T, 'present', 'enemy', 5);
          pr.floorY = A.roofY - 13;
          game.projectiles.push(pr);
        }
        Sfx.toss();
        this.toIdle(1.6);
      } else {
        // Presents rain from the sky — watch for the blinking ones up top.
        const n = this.jolly ? 8 : 6;
        for (let i = 0; i < n; i++) {
          const x = clamp(p.cx + (i - (n - 1) / 2) * 120 + rand(-20, 20), A.x + 20, A.x + A.w - 20);
          const pr = new Projectile(x, A.roofY - 575, 0, 0, 'present', 'enemy', 6);
          pr.delay = 1; pr.floorY = A.roofY - 13;
          game.projectiles.push(pr);
        }
        Sfx.crack();
        this.toIdle(2);
      }
      return;
    }
    super.update(dt, game);
  }

  // Drawn inside Frostbeak's own transform, so it tilts and slides with him.
  drawHat(ctx) {
    const flop = Math.sin(this.anim * 5) * 4;
    ctx.fillStyle = '#e8283a';
    ctx.beginPath(); ctx.moveTo(-26, -36); ctx.quadraticCurveTo(-4, -96, -40, -84 + flop); ctx.lineTo(-34, -76 + flop); ctx.quadraticCurveTo(-14, -80, 28, -36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; rr(ctx, -30, -46, 62, 12, 6); ctx.fill();
    ell(ctx, -40, -84 + flop, 8, 8);
  }
}

Object.assign(BOSS_TYPES, { frostwing: Frostwing, yeti: Yeti, walrus: Walrus, santa: FestiveFrostbeak });
