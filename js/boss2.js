'use strict';
// More bosses: Emberwing (fire hawk) and the Zombie King (raises the undead).

class Emberwing extends Boss {
  constructor(arena, level) {
    super(arena, level);
    this.kind = 'fire';
    this.name = 'EMBERWING';
    this.title = 'The Blazing Hawk';
    this.color = C.fire;
    this.maxHp += 4; this.hp = this.maxHp;
    this.w = 96; this.h = 60;
    this.homeY = arena.roofY - 480;
    this.x = arena.x + arena.w - 300; this.y = this.homeY;
    this.vx = 0; this.vy = 0; this.dropT = 0; this.dir = -1; this.tilt = 0; this.diveT = 0;
    // Colors and shots (the Arctic's Frostwing swaps these for ice).
    this.shot = 'fireball'; this.drop = 'ember'; this.attacks = ['dive', 'fireballs', 'rain'];
    this.pal = { tail: ['#ff4a2e', C.fire, C.ember], wingBack: '#b8341a', wing: C.fire, body: '#e2501e', belly: C.ember, head: C.fire, crest: C.ember, beak: '#ffe14a', brow: '#3a1208' };
  }

  update(dt, game) {
    if (this.baseUpdate(dt, game)) return;
    const p = game.player, A = this.arena, sm = this.speed();
    const toP = Math.sign(p.cx - this.cx) || 1;
    if (Math.random() < 0.35) game.burst(this.cx - this.facing * 40, this.cy + rand(-8, 8), 1, this.pal.tail, 40, 0.5, -120, 4);

    switch (this.state) {
      case 'intro':
        this.facing = toP; this.t -= dt;
        this.y = this.homeY + Math.sin(this.anim * 3) * 10;
        if (this.t <= 0) this.toIdle(1);
        break;
      case 'idle': {
        this.facing = toP; this.tilt = 0;
        // Hover off to one side of the player, out of easy reach.
        const tx = clamp(p.cx + (this.cx < p.cx ? -260 : 260), A.x + 60, A.x + A.w - 60) - this.w / 2;
        const step = Math.min(Math.abs(tx - this.x), 170 * sm * dt);
        this.x += Math.sign(tx - this.x) * step;
        this.y += (this.homeY + Math.sin(this.anim * 3) * 14 - this.y) * Math.min(1, dt * 3);
        this.t -= dt * sm;
        if (this.t <= 0) {
          const a = this.pickAttack(this.attacks);
          this.state = a + 'Wind';
          this.t = a === 'dive' ? 0.8 : 0.5;
        }
        break;
      }
      case 'diveWind':
        this.facing = toP; this.t -= dt * sm; this.y -= 40 * dt;
        if (this.t <= 0) {
          const tx = p.cx, ty = Math.min(p.cy, A.roofY - this.h / 2);
          const dx = tx - this.cx, dy = ty - this.cy, d = Math.hypot(dx, dy) || 1, s = 820 * sm;
          this.vx = dx / d * s; this.vy = dy / d * s; this.diveT = d / s;
          this.state = 'dive';
          Sfx.slide();
        }
        break;
      case 'dive':
        this.x += this.vx * dt; this.y += this.vy * dt; this.diveT -= dt;
        this.tilt = Math.atan2(this.vy, Math.abs(this.vx));
        if (this.diveT <= 0 || this.y + this.h >= A.roofY) {
          this.y = Math.min(this.y, A.roofY - this.h);
          this.state = 'rise';
          game.shake = 5;
          game.burst(this.cx, this.y + this.h, 16, this.pal.tail, 200);
        }
        break;
      case 'rise':
        this.tilt = -0.3; this.y -= 260 * sm * dt;
        if (this.y <= this.homeY) { this.y = this.homeY; this.toIdle(1); }
        break;
      case 'fireballsWind':
        this.t -= dt * sm;
        if (this.t <= 0) {
          const ang = Math.atan2(p.cy - this.cy, p.cx - this.cx), n = 3 + Math.min(2, this.level - 1);
          for (let i = 0; i < n; i++) {
            const o = (i - (n - 1) / 2) * 0.2;
            game.projectiles.push(new Projectile(this.cx + this.facing * 40, this.cy, Math.cos(ang + o) * 460 * sm, Math.sin(ang + o) * 460 * sm, this.shot, 'enemy', 3));
          }
          Sfx.throw();
          this.toIdle(1.3);
        }
        break;
      case 'rainWind':
        this.t -= dt * sm; this.y -= 60 * dt;
        if (this.t <= 0) {
          this.state = 'rain';
          this.dir = this.cx < A.x + A.w / 2 ? 1 : -1;
          this.facing = this.dir; this.dropT = 0;
        }
        break;
      case 'rain':
        // Fly across the arena raining down embers.
        this.x += this.dir * 380 * sm * dt; this.dropT -= dt;
        if (this.dropT <= 0) {
          this.dropT = 0.2;
          game.projectiles.push(new Projectile(this.cx, this.y + this.h, rand(-40, 40), 120, this.drop, 'enemy', 3));
        }
        if ((this.dir > 0 && this.x + this.w > A.x + A.w - 40) || (this.dir < 0 && this.x < A.x + 40)) this.toIdle(1.2);
        break;
    }
    this.x = clamp(this.x, A.x + 20, A.x + A.w - 20 - this.w);
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.scale(this.facing, 1);
    ctx.rotate(this.tilt);
    const W = this.flash > 0 ? '#ffffff' : null;
    const fa = this.state === 'dive' ? -0.6 : Math.sin(this.anim * (this.state === 'rain' ? 16 : 9));
    const wing = (col, s) => {
      ctx.fillStyle = W || col;
      ctx.beginPath();
      ctx.moveTo(-16, -6); ctx.lineTo(-34, -8 - 46 * fa * s); ctx.lineTo(4, -10 - 34 * fa * s); ctx.lineTo(14, -4);
      ctx.closePath(); ctx.fill();
    };
    // flame tail
    const P = this.pal, tails = P.tail;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = W || tails[i];
      ctx.beginPath(); ctx.moveTo(-28, -6 + i * 4);
      ctx.lineTo(-64 - Math.sin(this.anim * 12 + i) * 7, -14 + i * 12); ctx.lineTo(-28, 8); ctx.fill();
    }
    wing(P.wingBack, 0.8);
    ctx.fillStyle = W || P.body; ell(ctx, 0, 0, 34, 20);
    ctx.fillStyle = W || P.belly; ell(ctx, 6, 7, 22, 11);
    limb(ctx, -4, 16, -8, 28, '#5a2a10', 3); limb(ctx, 8, 16, 6, 28, '#5a2a10', 3); // talons
    // flame crest
    ctx.fillStyle = W || P.crest;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(22 + i * 6, -22);
      ctx.lineTo(16 + i * 5 - Math.sin(this.anim * 14 + i) * 3, -40 - i * 3); ctx.lineTo(30 + i * 5, -24); ctx.fill();
    }
    ctx.fillStyle = W || P.head; ell(ctx, 30, -12, 16, 15);
    ctx.fillStyle = '#fff'; ell(ctx, 34, -15, 5, 5);
    ctx.fillStyle = '#111'; ell(ctx, 35.5, -15, 2.5, 3);
    limb(ctx, 28, -22, 40, -18, P.brow, 3); // angry brow
    ctx.fillStyle = P.beak;
    ctx.beginPath(); ctx.moveTo(42, -16); ctx.lineTo(58, -10); ctx.lineTo(50, -2); ctx.lineTo(42, -6); ctx.fill();
    wing(P.wing, 1);
    ctx.restore();
    this.drawCocoon(ctx);
  }
}

class ZombieKing extends Boss {
  constructor(arena, level) {
    super(arena, level);
    this.kind = 'zombie';
    this.name = 'THE ZOMBIE KING';
    this.title = 'Ruler of the Undead';
    this.color = C.undead;
    this.maxHp += 4; this.hp = this.maxHp;
    this.w = 70; this.h = 112;
    this.x = arena.x + arena.w - 280;
    this.y = arena.roofY - this.h;
    this.rage = false; this.bone = null; this.raise = 0;
  }

  minionCount(game) { return game.enemies.filter(e => e.minion && e.state === 'normal' && !e.dead).length; }

  update(dt, game) {
    if (this.baseUpdate(dt, game)) return;
    const p = game.player, A = this.arena;
    const sm = this.speed() * (this.rage ? 1.25 : 1);
    const toP = Math.sign(p.cx - this.cx) || 1;

    // Surprise! At half health he flies into an undead rage.
    if (!this.rage && this.hp <= this.maxHp / 2) {
      this.rage = true;
      game.banner('THE ZOMBIE KING IS ENRAGED!', 'His eyes glow red and the dead rise faster!', '#ff5a5a');
      game.burst(this.cx, this.cy, 40, [C.undead, '#ff5a5a', '#2a1a3a'], 260);
      game.shake = 8;
      Sfx.boss();
    }
    if (Math.random() < 0.15) game.burst(this.cx + rand(-30, 30), this.y + rand(0, 30), 1, C.undead, 20, 0.8, -50, 3);

    switch (this.state) {
      case 'intro':
        this.facing = toP; this.t -= dt;
        if (this.t <= 0) this.toIdle(1);
        break;
      case 'idle': {
        this.facing = toP; this.raise = 0;
        if (Math.abs(p.cx - this.cx) > 220) this.x += toP * 45 * sm * dt;
        this.t -= dt * sm;
        if (this.t <= 0) {
          const list = ['hands', 'boomerang', 'skulls'];
          if (this.minionCount(game) < 3) list.push('summon', 'summon');
          const a = this.pickAttack(list);
          this.state = a + 'Wind';
          this.t = a === 'summon' ? 1 : 0.6;
        }
        break;
      }
      case 'summonWind':
        // Raise skeletons (and a ghost bat) out of the rooftop.
        this.raise = 1; this.t -= dt * sm;
        game.burst(A.x + rand(60, A.w - 60), A.roofY, 1, [C.undead, '#5a4a3a'], 60, 0.6, -120, 4);
        if (this.t <= 0) {
          const n = Math.min(2 + (this.rage ? 1 : 0), 5 - this.minionCount(game));
          for (let i = 0; i < n; i++) {
            const x = clamp(p.cx + rand(-360, 360), A.x + 40, A.x + A.w - 70);
            game.enemies.push(new Skeleton(A.roof, x));
          }
          if (this.level > 1 || this.rage) game.enemies.push(new GhostBat(this.cx + rand(-100, 100), this.y - 80));
          game.showToast('"Rise, my minions!"', C.undead);
          Sfx.smoke();
          this.toIdle(1.5);
        }
        break;
      case 'handsWind':
        // Zombie hands burst out of the roof where green circles glow.
        this.raise = 0.5; this.t -= dt * sm;
        if (this.t <= 0) {
          const offs = this.rage ? [0, -140, 140, -280, 280] : [0, -140, 140];
          for (const o of offs) {
            const h = new Projectile(clamp(p.cx + o, A.x + 30, A.x + A.w - 30), A.roofY - 22, 0, 0, 'hand', 'enemy', 0.7);
            h.delay = 1;
            game.projectiles.push(h);
          }
          Sfx.crack();
          this.toIdle(1.7);
        }
        break;
      case 'boomerangWind':
        // Throws his bone scepter, which flies back to him.
        this.raise = 0.3; this.t -= dt * sm;
        if (this.t <= 0) {
          const ox = this.cx + this.facing * 30, oy = this.y + 40;
          const dx = p.cx - ox, dy = p.cy - oy, d = Math.hypot(dx, dy) || 1, s = 600 * sm;
          this.bone = new Projectile(ox, oy, dx / d * s, dy / d * s, 'boomerang', 'enemy', 4);
          this.bone.home = this;
          game.projectiles.push(this.bone);
          Sfx.throw();
          this.toIdle(1.8);
        }
        break;
      case 'skullsWind':
        // Green flaming skulls circle him, then launch one at a time.
        this.raise = 1; this.t -= dt * sm;
        if (this.t <= 0) {
          const n = 4 + (this.rage ? 2 : 0);
          for (let i = 0; i < n; i++) {
            const s = new Projectile(this.cx, this.cy, 0, 0, 'skull', 'enemy', 3);
            s.delay = 0.7 + i * 0.3; s.orbit = i * Math.PI * 2 / n; s.home = this;
            game.projectiles.push(s);
          }
          Sfx.smoke();
          this.toIdle(1 + n * 0.3);
        }
        break;
    }
    this.x = clamp(this.x, A.x + 10, A.x + A.w - 10 - this.w);
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.cx, this.y + this.h);
    ctx.scale(this.facing, 1);
    ctx.rotate(Math.sin(this.anim * 3) * 0.04); // zombie shamble
    const W = this.flash > 0 ? '#ffffff' : null;
    const skin = W || '#7fbf6a', robe = W || '#4b2a6a';
    const eye = this.rage ? '#ff4a4a' : '#e8ff5a';
    // robe
    ctx.fillStyle = robe;
    ctx.beginPath(); ctx.moveTo(-24, -82); ctx.lineTo(24, -82); ctx.lineTo(40, 0); ctx.lineTo(-40, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = W || '#d4a52a'; ctx.fillRect(-40, -6, 80, 6); ctx.fillRect(-3, -80, 6, 74);
    ctx.fillStyle = W || '#2e1a44';
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 11 - 5, 0); ctx.lineTo(i * 11, 8); ctx.lineTo(i * 11 + 5, 0); ctx.fill(); }
    ctx.fillStyle = W || '#8a2a3a'; rr(ctx, -30, -86, 60, 12, 6); ctx.fill(); // collar
    // arms, raised while casting
    const up = this.raise, handY = -50 - up * 55, handX = 30 - up * 4, hand2X = -28 + up * 2;
    limb(ctx, 18, -76, handX, handY, robe, 11);
    limb(ctx, -18, -76, hand2X, handY, robe, 11);
    ctx.fillStyle = skin; ell(ctx, handX, handY, 7, 7); ell(ctx, hand2X, handY, 7, 7);
    if (up > 0.5) {
      ctx.fillStyle = 'rgba(157,255,138,0.45)';
      ell(ctx, handX, handY, 14 + Math.sin(this.anim * 20) * 3, 14); ell(ctx, hand2X, handY, 14, 14 + Math.sin(this.anim * 20) * 3);
    }
    // bone scepter (missing while it's thrown)
    if (!this.bone || this.bone.dead) {
      limb(ctx, handX, handY + 20, handX + 4, handY - 40, C.bone, 6);
      ctx.fillStyle = W || C.bone; ell(ctx, handX + 4, handY - 46, 9, 8);
      ctx.fillStyle = '#111'; ell(ctx, handX + 1, handY - 47, 2, 2.2); ell(ctx, handX + 7, handY - 47, 2, 2.2);
    }
    // head
    ctx.fillStyle = skin; ell(ctx, 2, -98, 19, 20);
    ctx.strokeStyle = '#3a5a30'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-10, -108); ctx.lineTo(-4, -100); ctx.moveTo(-9, -103); ctx.lineTo(-5, -106); ctx.stroke(); // stitches
    ctx.fillStyle = '#1a1a1a'; ell(ctx, 0, -100, 5, 5); ell(ctx, 13, -100, 5, 5);
    ctx.fillStyle = eye; ell(ctx, 1, -100, 2.5, 2.5); ell(ctx, 14, -100, 2.5, 2.5);
    ctx.fillStyle = '#2a1a1a'; rr(ctx, -2, -90, 18, 6, 2); ctx.fill();
    ctx.fillStyle = C.bone;
    for (let i = 0; i < 4; i++) ctx.fillRect(-1 + i * 4.5, -90, 2.5, 3); // teeth
    // crown
    ctx.fillStyle = W || '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(-16, -112); ctx.lineTo(-18, -132); ctx.lineTo(-8, -120); ctx.lineTo(2, -138); ctx.lineTo(12, -120);
    ctx.lineTo(22, -132); ctx.lineTo(20, -112); ctx.closePath(); ctx.fill();
    ctx.fillStyle = this.rage ? '#ff4a4a' : C.undead;
    ell(ctx, 2, -120, 3.5, 3.5); ell(ctx, -12, -117, 2.5, 2.5); ell(ctx, 16, -117, 2.5, 2.5);
    ctx.restore();
    this.drawCocoon(ctx);
  }
}


