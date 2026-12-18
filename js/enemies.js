'use strict';
// Projectiles plus the regular enemies: Thugs, Drone Bots, and the Zombie King's Skeletons and Ghost Bats.

// How much boss health each attack removes.
const BOSS_DMG = { web: 1, freeze: 1, dart: 0.5, snowball: 0.25, pdart: 0.25, picicle: 0.5, feather: 0.5, soul: 0.5, abone: 0.25, spark: 0.5,
  psnowball: 0.25, pornament: 0.5, pcannon: 0.25, proll: 1, pcball: 0.5, pslash: 1, plight: 0.5 };
const ICICLES = ['bicicle', 'picicle', 'pcball']; // things that drop from the sky

class Projectile {
  constructor(x, y, vx, vy, type, owner, life = 2) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.type = type; this.owner = owner; this.life = life;
    this.dead = false; this.delay = 0; this.age = 0; this.grav = 0; this.r = 6; this.target = null;
    if (type === 'bottle' || type === 'cubelet') { this.grav = 900; this.r = 7; }
    if (type === 'snowball') { this.grav = 400; this.r = 7; }
    if (type === 'web' || type === 'freeze') this.r = 9;
    if (ICICLES.includes(type)) this.r = 9;
    if (type === 'fireball') { this.grav = 250; this.r = 10; }
    if (type === 'ember') { this.grav = 300; this.r = 7; }
    if (type === 'bone') { this.grav = 900; this.r = 7; }
    if (type === 'boomerang') this.r = 14;
    if (type === 'skull') { this.r = 11; this.orbit = 0; }
    if (type === 'hand') this.r = 20;
    if (type === 'feather') this.r = 8;
    if (type === 'soul') this.r = 9;
    if (type === 'wave') this.r = 14;
    if (type === 'orb') { this.grav = 900; this.r = 12; }
    if (type === 'zapball') this.r = 8;
    if (type === 'abone' || type === 'spark') this.r = 8;
    // Arctic Wonderland
    if (type === 'iceball') { this.grav = 250; this.r = 10; }
    if (type === 'hail') { this.grav = 300; this.r = 7; }
    if (type === 'present') { this.grav = 900; this.r = 13; this.color = pick(['#ff4a5a', '#3ddc6a', '#4a8aff', '#ffd23f']); }
    if (type === 'snowboulder') { this.grav = 900; this.r = 22; }
    if (type === 'frostwave') this.r = 14;
    if (type === 'anchor') this.r = 16;
    if (type === 'cannonball') { this.grav = 900; this.r = 11; }
    // Arctic and secret pets
    if (type === 'psnowball' || type === 'pornament') { this.grav = 300; this.r = 9; }
    if (type === 'pornament') this.color = pick(['#e8283a', '#ffd23f', '#3ddc6a', '#4a8aff']);
    if (type === 'pcannon') { this.grav = 400; this.r = 8; }
    if (type === 'pcball') this.r = 10;
    if (type === 'proll') this.r = 20;
    if (type === 'pslash') this.r = 26;
    if (type === 'plight') this.r = 9;
  }

  update(dt, game) {
    this.age += dt;
    const icicle = ICICLES.includes(this.type);
    if (this.type === 'hand') { this.updateHand(dt, game); return; }
    if (this.type === 'strike') { this.updateStrike(dt, game); return; }
    if (this.type === 'skull' && this.delay > 0) {
      // Circle the Zombie King until it's this skull's turn to fly.
      const B = this.home, p = game.player;
      this.delay -= dt;
      if (!B || B.defeated) { this.dead = true; return; }
      this.orbit += dt * 3;
      this.x = B.cx + Math.cos(this.orbit) * 80; this.y = B.cy - 10 + Math.sin(this.orbit) * 60;
      if (this.delay <= 0) {
        const dx = p.cx - this.x, dy = p.cy - this.y, d = Math.hypot(dx, dy) || 1;
        this.vx = dx / d * 520; this.vy = dy / d * 520;
        Sfx.toss();
      }
      return;
    }
    if ((this.type === 'boomerang' || this.type === 'anchor') && this.age > 0.65) {
      // The bone scepter curves back to its owner.
      const B = this.home;
      if (!B || B.defeated) { this.dead = true; return; }
      const dx = B.cx - this.x, dy = B.y + 40 - this.y, d = Math.hypot(dx, dy) || 1;
      this.vx += (dx / d * 700 - this.vx) * Math.min(1, dt * 4);
      this.vy += (dy / d * 700 - this.vy) * Math.min(1, dt * 4);
      if (d < 40) { this.dead = true; return; }
    }
    if (this.delay > 0) {
      this.delay -= dt;
      if (this.delay <= 0) this.vy = 150;
      return;
    }
    if (icicle) {
      this.vy += 2200 * dt;
      const t = this.target;
      if (t && !t.dead && !t.defeated && (t.state === 'normal' || t instanceof Boss)) {
        this.x += (t.cx - this.x) * Math.min(1, dt * 6);
      }
    }
    this.vy += this.grav * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.type === 'snowboulder' && this.y > this.floorY) {
      // The Yeti's giant snowball lands and rolls along the roof.
      this.y = this.floorY; this.vy = 0; this.grav = 0;
      if (!this.rolling) { this.rolling = true; this.vx = Math.sign(this.vx || 1) * 380; game.shake = Math.max(game.shake, 3); }
    }
    if (this.type === 'present' && this.floorY !== undefined) {
      // Presents land, tick for a moment, then burst into ice shards.
      if (!this.landed && this.y > this.floorY) { this.y = this.floorY; this.vx = 0; this.vy = 0; this.grav = 0; this.landed = true; this.fuse = 0.9; }
      if (this.landed && (this.fuse -= dt) <= 0) { this.explode(game); return; }
    }
    if (this.type === 'orb' && this.y > this.floorY) {
      // Tesla orbs bounce along the roof.
      this.y = this.floorY;
      this.vy = Math.min(-450, -Math.abs(this.vy) * 0.8);
    }
    this.life -= dt;
    if (this.life <= 0 || this.y > STREET_Y + 50) { this.dead = true; return; }
    if (!icicle && (this.x < game.cam.x - 300 || this.x > game.cam.x + VIEW_W + 300)) { this.dead = true; return; }

    if (this.type !== 'boomerang' && this.type !== 'anchor' && this.type !== 'pslash') for (const b of game.level.buildings) {
      if (pointIn(this.x, this.y, b)) { this.dead = true; game.splat(this); return; }
    }

    if (this.owner === 'enemy') {
      const p = game.player;
      if (p.smoke <= 0 && circleRect(this.x, this.y, this.r, p)) {
        this.dead = true;
        game.splat(this);
        if (this.type === 'bdart') p.poisonHit(game); else p.hurt(game);
      }
      return;
    }

    for (const e of game.enemies) {
      if (e.state === 'normal' && circleRect(this.x, this.y, this.r, e)) {
        e.hitBy(this.type, game);
        if (this.pierce) continue; // Yuki's giant snowball keeps rolling
        this.dead = true; game.splat(this);
        return;
      }
    }
    const B = game.boss;
    if (B && B.canBeHit() && !this.hitBoss && circleRect(this.x, this.y, this.r, B)) {
      B.hit(BOSS_DMG[this.type] || 0.25, this.type, game);
      if (this.pierce) { this.hitBoss = true; return; }
      this.dead = true; game.splat(this);
    }
  }


  explode(game) {
    this.dead = true;
    game.burst(this.x, this.y, 20, [this.color, '#fff', C.ice], 220);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + (i / 5) * Math.PI;
      game.projectiles.push(new Projectile(this.x, this.y - 6, Math.cos(a) * 380, Math.sin(a) * 380, 'shard', 'enemy', 1.2));
    }
    Sfx.shatter();
  }

  // Zombie hands: a glowing warning circle, then hands burst out of the roof.
  updateHand(dt, game) {
    if (this.delay > 0) {
      this.delay -= dt;
      if (this.delay <= 0) { Sfx.crack(); game.burst(this.x, this.y + 18, 10, ['#5a4a3a', C.undead], 160); }
      return;
    }
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    const p = game.player;
    if (p.smoke <= 0 && circleRect(this.x, this.y, this.r, p)) p.hurt(game);
  }

  // Lightning strike: a flickering warning line, then a bolt from the sky down to the roof.
  updateStrike(dt, game) {
    if (this.delay > 0) {
      this.delay -= dt; this.age += dt;
      if (this.delay <= 0) { Sfx.zap(); game.shake = Math.max(game.shake, 4); game.burst(this.x, this.y, 14, [C.volt, '#fff'], 220); }
      return;
    }
    this.age += dt;
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    const p = game.player;
    if (p.smoke <= 0 && overlap({ x: this.x - 16, y: this.top, w: 32, h: this.y - this.top }, p)) p.hurt(game);
  }

  draw(ctx) {
    const t = this.type;
    ctx.save();
    ctx.translate(this.x, this.y);
    if (t === 'web' || t === 'freeze') {
      const col = t === 'web' ? '#f2f0ff' : C.ice;
      ctx.fillStyle = col; ell(ctx, 0, 0, 6, 6);
      ctx.strokeStyle = t === 'web' ? C.teal : '#ffffff'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 4 + this.age * 8;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.lineTo(-Math.cos(a) * 10, -Math.sin(a) * 10); ctx.stroke();
      }
      ctx.globalAlpha = 0.4; ctx.strokeStyle = col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-this.vx * 0.03, -this.vy * 0.03); ctx.stroke();
    } else if (t === 'dart' || t === 'pdart' || t === 'bdart') {
      const a = Math.atan2(this.vy, this.vx);
      ctx.rotate(a);
      ctx.strokeStyle = '#d8c48a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(6, 0); ctx.stroke();
      ctx.fillStyle = t === 'dart' ? C.teal : C.poison;
      ctx.beginPath(); ctx.moveTo(6, -3); ctx.lineTo(13, 0); ctx.lineTo(6, 3); ctx.fill();
      ctx.fillStyle = t === 'bdart' ? '#ff3d6e' : C.purpleLight;
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-17, -4); ctx.lineTo(-15, 0); ctx.lineTo(-17, 4); ctx.fill();
    } else if (t === 'snowball' || t === 'psnowball') {
      if (t === 'psnowball') ctx.scale(1.3, 1.3);
      ctx.fillStyle = '#ffffff'; ell(ctx, 0, 0, 7, 7);
      ctx.fillStyle = C.ice; ell(ctx, 2, 2, 3, 3);
    } else if (t === 'plight') {
      // a little orb of holy light
      ctx.fillStyle = 'rgba(255,236,160,0.35)'; ell(ctx, 0, 0, 15, 15);
      ctx.fillStyle = '#ffe9a0'; ell(ctx, 0, 0, 7, 7);
      ctx.fillStyle = '#ffffff'; ell(ctx, 0, 0, 3.5, 3.5);
      ctx.rotate(this.age * 6);
      ctx.fillRect(-11, -0.8, 22, 1.6); ctx.fillRect(-0.8, -11, 1.6, 22);
    } else if (t === 'pslash') {
      // a glowing crescent of katana energy
      ctx.rotate(Math.atan2(this.vy, this.vx));
      ctx.globalAlpha = clamp(this.life * 3, 0, 1);
      ctx.fillStyle = 'rgba(255,90,90,0.35)';
      ctx.beginPath(); ctx.arc(-6, 0, 30, -1.2, 1.2); ctx.arc(-14, 0, 24, 1.2, -1.2, true); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-6, 0, 26, -1.1, 1.1); ctx.arc(-12, 0, 22, 1.1, -1.1, true); ctx.fill();
    } else if (t === 'pornament') {
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ell(ctx, 0, 0, 13, 13);
      ctx.fillStyle = this.color; ell(ctx, 0, 0, 8, 8);
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(-3, -11, 6, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ell(ctx, -3, -3, 2.5, 2);
    } else if (t === 'bolt') {
      ctx.rotate(Math.atan2(this.vy, this.vx));
      ctx.fillStyle = 'rgba(255,60,90,0.35)'; ell(ctx, 0, 0, 14, 7);
      ctx.fillStyle = '#ff6a88'; ell(ctx, 0, 0, 9, 3);
    } else if (t === 'cubelet') {
      // a little black cube thrown by the Secret World's cube villains
      ctx.rotate(this.age * 8);
      ctx.fillStyle = '#000000'; ctx.fillRect(-6, -6, 12, 12);
      ctx.strokeStyle = 'rgba(230,245,255,0.85)'; ctx.lineWidth = 1.2; ctx.strokeRect(-6, -6, 12, 12);
    } else if (t === 'bottle') {
      ctx.rotate(this.age * 12);
      ctx.fillStyle = '#4f7a3a'; rr(ctx, -4, -8, 8, 16, 3); ctx.fill();
      ctx.fillStyle = '#7fae5a'; ctx.fillRect(-2, -12, 4, 5);
    } else if (t === 'shard') {
      ctx.rotate(Math.atan2(this.vy, this.vx));
      ctx.fillStyle = C.ice;
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -6); ctx.lineTo(-4, 0); ctx.lineTo(-8, 6); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
    } else if (t === 'fireball' || t === 'ember' || t === 'iceball' || t === 'hail') {
      const big = t === 'fireball' || t === 'iceball' ? 1 : 0.6, ice = t === 'iceball' || t === 'hail';
      ctx.fillStyle = ice ? 'rgba(160,230,255,0.35)' : 'rgba(255,110,40,0.35)'; ell(ctx, 0, 0, 16 * big, 16 * big);
      ctx.fillStyle = ice ? C.iceDeep : C.fire; ell(ctx, 0, 0, 10 * big, 10 * big);
      ctx.fillStyle = ice ? '#ffffff' : C.ember; ell(ctx, 0, -1, 5 * big, 5 * big);
    } else if (t === 'present') {
      if (this.delay > 0) ctx.globalAlpha = 0.45 + 0.45 * Math.abs(Math.sin(this.age * 18));
      const blink = this.landed && this.fuse < 0.4 && Math.floor(this.fuse * 20) % 2;
      ctx.rotate(this.landed ? 0 : this.age * 4);
      ctx.fillStyle = blink ? '#ffffff' : this.color; ctx.fillRect(-11, -11, 22, 22);
      ctx.fillStyle = '#fff6d0'; ctx.fillRect(-2.5, -11, 5, 22); ctx.fillRect(-11, -2.5, 22, 5);
      ell(ctx, -5, -13, 5, 3.5); ell(ctx, 5, -13, 5, 3.5);
    } else if (t === 'snowboulder' || t === 'proll') {
      ctx.rotate(this.x * 0.04);
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ell(ctx, 0, 0, 27, 27);
      ctx.fillStyle = '#f4faff'; ell(ctx, 0, 0, 22, 22);
      ctx.fillStyle = '#cfe6f5'; ell(ctx, 8, 6, 9, 7); ell(ctx, -9, -4, 5, 5); ell(ctx, 2, -12, 4, 3);
    } else if (t === 'frostwave') {
      ctx.fillStyle = 'rgba(190,240,255,0.35)'; ell(ctx, 0, 0, 18, 16);
      ctx.fillStyle = C.ice;
      ctx.beginPath(); ctx.moveTo(-14, 14);
      for (let i = 1; i <= 6; i++) ctx.lineTo(-14 + i * 4.7, i % 2 ? -16 + rand(-3, 3) : 6);
      ctx.lineTo(14, 14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (t === 'anchor') {
      ctx.rotate(this.age * 12);
      ctx.strokeStyle = '#4a5a6a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, 14); ctx.moveTo(-8, -8); ctx.lineTo(8, -8); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 2, 13, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#4a5a6a'; ell(ctx, 0, -19, 4, 4);
      ctx.fillStyle = 'rgba(190,240,255,0.6)'; ell(ctx, 0, 14, 4, 2);
    } else if (t === 'cannonball' || t === 'pcannon' || t === 'pcball') {
      if (t === 'pcannon') ctx.scale(0.7, 0.7);
      ctx.fillStyle = 'rgba(160,230,255,0.35)'; ell(ctx, 0, 0, 15, 15);
      ctx.fillStyle = '#2c3e54'; ell(ctx, 0, 0, 11, 11);
      ctx.fillStyle = C.ice; ell(ctx, -3, -4, 4, 3);
    } else if (t === 'feather') {
      ctx.rotate(Math.atan2(this.vy, this.vx));
      ctx.fillStyle = 'rgba(255,110,40,0.35)'; ell(ctx, -4, 0, 16, 8);
      ctx.fillStyle = C.fire; ell(ctx, 0, 0, 12, 4.5);
      ctx.strokeStyle = C.ember; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(12, 0); ctx.stroke();
    } else if (t === 'wave') {
      // electric wave racing along the roof
      ctx.strokeStyle = C.volt; ctx.lineWidth = 3;
      ctx.fillStyle = 'rgba(255,233,74,0.3)'; ell(ctx, 0, 0, 18, 16);
      ctx.beginPath(); ctx.moveTo(-14, 14);
      for (let i = 1; i <= 6; i++) ctx.lineTo(-14 + i * 4.7, i % 2 ? -14 + rand(-4, 4) : 10 + rand(-3, 3));
      ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (t === 'strike') {
      const h = this.y - this.top;
      if (this.delay > 0) {
        ctx.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(this.age * 25));
        ctx.fillStyle = C.volt; ctx.fillRect(-1.5, -h, 3, h);
        ctx.fillStyle = 'rgba(120,130,170,0.9)'; ell(ctx, 0, -h, 30, 12); ell(ctx, -16, -h + 4, 18, 9); ell(ctx, 16, -h + 4, 18, 9); // storm cloud
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,233,74,0.5)'; ell(ctx, 0, 0, 22, 5);
      } else {
        ctx.fillStyle = 'rgba(255,233,74,0.3)'; ctx.fillRect(-18, -h, 36, h);
        for (const [col, w] of [[C.volt, 7], ['#fff', 3]]) {
          ctx.strokeStyle = col; ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(0, -h);
          for (let y = -h + 40; y < 0; y += 40) ctx.lineTo(rand(-12, 12), y);
          ctx.lineTo(0, 0); ctx.stroke();
        }
      }
    } else if (t === 'orb' || t === 'zapball' || t === 'spark') {
      const r = t === 'orb' ? 11 : 7;
      ctx.fillStyle = 'rgba(255,233,74,0.3)'; ell(ctx, 0, 0, r + 7, r + 7);
      ctx.fillStyle = t === 'spark' ? '#bdf4ff' : C.volt; ell(ctx, 0, 0, r, r);
      ctx.fillStyle = '#fff'; ell(ctx, 0, 0, r * 0.45, r * 0.45);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = this.age * 9 + i * 2.1;
        ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a + 0.3) * (r + 7), Math.sin(a + 0.3) * (r + 7));
      }
      ctx.stroke();
    } else if (t === 'abone') {
      // a plain shadow bone thrown by your undead allies
      ctx.rotate(this.age * 16);
      limb(ctx, -9, 0, 9, 0, '#2e2838', 3.5);
      ctx.fillStyle = '#2e2838';
      for (const k of [-1, 1]) { ell(ctx, k * 9, -2.5, 2.5, 2.5); ell(ctx, k * 9, 2.5, 2.5, 2.5); }
    } else if (t === 'bone' || t === 'boomerang') {
      const L = t === 'bone' ? 9 : 22, R = t === 'bone' ? 2.5 : 5;
      ctx.rotate(this.age * (t === 'bone' ? 14 : 16));
      limb(ctx, -L, 0, L, 0, C.bone, R * 1.4);
      ctx.fillStyle = C.bone;
      for (const s of [-1, 1]) { ell(ctx, s * L, -R, R, R); ell(ctx, s * L, R, R, R); }
    } else if (t === 'skull') {
      ctx.fillStyle = 'rgba(157,255,138,0.35)'; ell(ctx, 0, -2, 16, 16);
      ctx.fillStyle = C.undead;
      ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(0, -20 - Math.sin(this.age * 20) * 3); ctx.lineTo(8, -4); ctx.fill();
      ctx.fillStyle = C.bone; ell(ctx, 0, 0, 9, 8.5); ctx.fillRect(-5, 5, 10, 5);
      ctx.fillStyle = '#111'; ell(ctx, -3.5, 0, 2.6, 3); ell(ctx, 3.5, 0, 2.6, 3);
      ctx.fillStyle = C.undead; ell(ctx, -3.5, 0, 1, 1); ell(ctx, 3.5, 0, 1, 1);
    } else if (t === 'hand') {
      if (this.delay > 0) {
        ctx.globalAlpha = 0.4 + 0.4 * Math.abs(Math.sin(this.age * 14));
        ctx.fillStyle = C.undead; ell(ctx, 0, 21, 26, 6);
        ctx.strokeStyle = '#2a3a20'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-14, 21); ctx.lineTo(-4, 19); ctx.lineTo(6, 23); ctx.lineTo(14, 20); ctx.stroke();
      } else {
        const k = clamp((0.7 - this.life) / 0.12, 0, 1), top = 22 - 44 * k;
        ctx.fillStyle = '#5a4a3a'; ell(ctx, 0, 21, 22, 5);
        for (const s of [-1, 1]) {
          ctx.save(); ctx.translate(s * 9, 0); ctx.rotate(s * 0.15);
          ctx.fillStyle = '#7fbf6a'; ctx.fillRect(-4, top + 8, 8, Math.max(0, 22 - top - 8));
          ell(ctx, 0, top + 6, 7, 7);
          for (let f = -1; f <= 1; f++) ctx.fillRect(f * 3.5 - 1.2, top - 6, 2.4, 9);
          ctx.restore();
        }
      }
    } else if (t === 'soul') {
      ctx.rotate(Math.atan2(this.vy, this.vx));
      ctx.fillStyle = 'rgba(199,155,255,0.35)'; ell(ctx, -4, 0, 16, 11);
      ctx.fillStyle = C.ghost;
      ctx.beginPath(); ctx.moveTo(-18, 0); ctx.quadraticCurveTo(-4, -10, 4, -7); ctx.arc(4, 0, 7, -Math.PI / 2, Math.PI / 2); ctx.quadraticCurveTo(-4, 10, -18, 0); ctx.fill();
      ctx.fillStyle = '#fff'; ell(ctx, 4, 0, 3, 3);
    } else if (ICICLES.includes(t)) {
      if (this.delay > 0) ctx.globalAlpha = 0.45 + 0.45 * Math.abs(Math.sin(this.age * 22));
      ctx.fillStyle = t === 'picicle' ? '#d6f6ff' : C.iceDeep;
      ctx.beginPath(); ctx.moveTo(-9, -22); ctx.lineTo(9, -22); ctx.lineTo(0, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.moveTo(-4, -20); ctx.lineTo(0, -20); ctx.lineTo(-1, 6); ctx.closePath(); ctx.fill();
      if (this.delay > 0 && t === 'bicicle') {
        ctx.globalAlpha = 0.25; ctx.fillStyle = C.iceDeep;
        ctx.fillRect(-1, 16, 2, 600); // warning line
      }
    }
    ctx.restore();
  }
}

class Enemy {
  constructor(x, y, w, h) {
    this.x = x; this.y = y; this.w = w; this.h = h;
    this.vx = 0; this.vy = 0; this.facing = -1;
    this.state = 'normal'; // normal | webbed | frozen | poisoned
    this.stun = 0; this.t = Math.random() * 3; this.cd = rand(1, 2.5);
    this.dead = false; this.frozenT = 0; this.poisonT = 0; this.fadeT = 2.5; this.settled = false;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  hitBy(type, game) {
    if (this.state !== 'normal') return;
    switch (type) {
      case 'web':
        this.state = 'webbed'; this.vy = -150; game.addKill(this, 100); Sfx.hit(); break;
      case 'freeze':
        this.state = 'frozen'; this.frozenT = 4 + Math.min(game.run.frostLevel, 10) * 1.5; game.addKill(this, 120); Sfx.freeze(); break;
      case 'dart': case 'pdart':
        this.state = 'poisoned'; this.poisonT = 1.4; game.addKill(this, 100); Sfx.hit(); break;
      case 'snowball':
        this.stun = 2.2; game.burst(this.cx, this.cy, 10, ['#fff', C.ice], 140); Sfx.hit(); break;
      case 'feather':
        this.dead = true; game.addKill(this, 110); game.burst(this.cx, this.cy, 18, [C.fire, C.ember, '#ff4a2e'], 220); Sfx.pop(); break;
      case 'plight':
        this.dead = true; game.addKill(this, 110); game.burst(this.cx, this.cy, 18, ['#fff', '#ffe9a0', '#ffd23f'], 220); Sfx.hit(); break;
      case 'pslash': case 'psnowball': case 'pornament': case 'pcannon': case 'proll': case 'pcball':
        this.dead = true; game.addKill(this, 110); game.burst(this.cx, this.cy, 16, ['#fff', C.ice, C.teal], 210); Sfx.hit(); break;
      case 'abone':
        this.dead = true; game.addKill(this, 100); game.burst(this.cx, this.cy, 16, ['#2e2838', '#1a1622', '#3a3346'], 200); Sfx.hit(); break;
      case 'spark':
        this.dead = true; game.addKill(this, 110); game.burst(this.cx, this.cy, 18, [C.volt, '#fff', '#7ad0ff'], 230); Sfx.zap(); break;
      case 'soul':
        this.dead = true; game.addKill(this, 100); game.burst(this.cx, this.cy, 18, [C.ghost, '#fff', C.purple], 220); Sfx.pop(); break;
      case 'picicle':
        this.dead = true; game.addKill(this, 100); game.burst(this.cx, this.cy, 18, ['#fff', C.ice, C.iceDeep], 220); Sfx.shatter(); break;
    }
  }

  update(dt, game) {
    this.t += dt;
    if (this.state === 'webbed') {
      if (!this.settled) {
        const prevBottom = this.y + this.h;
        this.vy += GRAVITY * dt;
        this.y += this.vy * dt;
        for (const b of game.level.buildings) {
          if (this.cx > b.x && this.cx < b.x + b.w && this.y + this.h > b.y && prevBottom <= b.y + 2) {
            this.y = b.y - this.h; this.vy = 0; this.settled = true;
          }
        }
      } else {
        this.fadeT -= dt;
        if (this.fadeT <= 0) this.dead = true;
      }
      if (this.y > STREET_Y + 100) this.dead = true;
      return;
    }
    if (this.state === 'frozen') {
      this.frozenT -= dt;
      if (this.frozenT <= 0) {
        this.dead = true;
        game.burst(this.cx, this.cy, 20, ['#fff', C.ice, C.iceDeep], 200);
        Sfx.shatter();
      }
      return;
    }
    if (this.state === 'poisoned') {
      this.poisonT -= dt;
      this.x += this.vx * 0.25 * dt;
      if (Math.random() < 0.3) game.burst(this.cx, this.y, 1, C.poison, 40, 0.5, -80);
      if (this.poisonT <= 0) {
        this.dead = true;
        game.burst(this.cx, this.cy, 22, [C.poison, C.frog, '#eaffb0'], 230);
        Sfx.pop();
      }
      return;
    }
    if (this.stun > 0) { this.stun -= dt; return; }
    this.act(dt, game);
    const p = game.player;
    if (p.smoke <= 0 && !(this.rise > 0) && overlap(this, p)) p.hurt(game);
  }

  act() {}

  // Frozen enemies become ice blocks you can stand on.
  platform() { return this.state === 'frozen' ? { x: this.x - 6, y: this.y - 4, w: this.w + 12, h: 10 } : null; }

  drawStatus(ctx, game) {
    const x = this.x, y = this.y, w = this.w, h = this.h;
    if (this.state === 'webbed') {
      ctx.save();
      ctx.globalAlpha = this.settled ? clamp(this.fadeT / 0.8, 0, 1) : 1;
      ctx.fillStyle = 'rgba(240,240,255,0.85)'; ell(ctx, x + w / 2, y + h / 2, w / 2 + 5, h / 2 + 4);
      ctx.strokeStyle = 'rgba(160,240,230,0.9)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x - 4, y + h * (0.15 + i * 0.22));
        ctx.lineTo(x + w + 4, y + h * (0.3 + i * 0.2));
        ctx.stroke();
      }
      ctx.restore();
    } else if (this.state === 'frozen') {
      ctx.fillStyle = 'rgba(170,225,255,0.6)'; rr(ctx, x - 6, y - 4, w + 12, h + 8, 4); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x - 2, y, 4, h * 0.6);
      if (this.frozenT < 1 && Math.floor(this.frozenT * 10) % 2) { ctx.strokeStyle = C.iceDeep; ctx.stroke(); }
    } else if (this.state === 'poisoned') {
      ctx.fillStyle = 'rgba(140,255,60,0.35)'; ell(ctx, x + w / 2, y + h / 2, w / 2 + 4, h / 2 + 4);
    }
    if (this.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = game.time * 5 + i * 2.1;
        ctx.fillStyle = '#ffffff';
        ell(ctx, x + w / 2 + Math.cos(a) * 14, y - 8 + Math.sin(a) * 4, 3, 3);
      }
    }
  }
}

class Thug extends Enemy {
  constructor(b) {
    super(b.x + rand(30, b.w - 60), b.y - 46, 28, 46);
    this.b = b;
    this.vx = pick([-70, 70]);
  }

  act(dt, game) {
    this.x += this.vx * dt;
    if (this.x < this.b.x + 8) { this.x = this.b.x + 8; this.vx = Math.abs(this.vx); }
    if (this.x + this.w > this.b.x + this.b.w - 8) { this.x = this.b.x + this.b.w - 8 - this.w; this.vx = -Math.abs(this.vx); }
    this.facing = Math.sign(this.vx) || 1;
    const p = game.player, dx = p.cx - this.cx, dy = p.cy - this.cy;
    this.cd -= dt;
    if (this.cd <= 0 && Math.abs(dx) < 560 && Math.abs(dy) < 420 && p.smoke <= 0) {
      this.cd = rand(2.2, 3.2);
      this.facing = Math.sign(dx) || 1;
      const T = clamp(Math.abs(dx) / 450, 0.5, 1.2);
      game.projectiles.push(new Projectile(this.cx, this.y + 8, dx / T, (dy - 0.5 * 900 * T * T) / T, this.shot || 'bottle', 'enemy', 3));
      Sfx.throw();
    }
  }

  draw(ctx, game) {
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.scale(this.facing, 1);
    if (this.state === 'poisoned') ctx.translate(rand(-1.5, 1.5), 0);
    const moving = this.state === 'normal' && this.stun <= 0;
    const walk = moving ? Math.sin(this.t * 9) * 6 : 0;
    const hood = this.state === 'poisoned' ? '#5c8a2a' : '#8a2e3e', pants = '#2b2f4a';
    limb(ctx, 0, 8, -walk, 23, pants, 7);
    limb(ctx, 0, 8, walk, 23, pants, 7);
    ctx.fillStyle = hood; rr(ctx, -10, -10, 20, 21, 6); ctx.fill();
    limb(ctx, 0, -5, 9, 6, hood, 6);
    ctx.fillStyle = '#c98d6a'; ell(ctx, 1, -16, 7.5, 7.5);
    ctx.fillStyle = '#1b1b24'; rr(ctx, -8, -25, 16, 7, 3); ctx.fill();
    ctx.fillStyle = '#111'; ctx.fillRect(3, -17, 2.5, 2.5);
    ctx.fillStyle = '#e1d3c0'; ctx.fillRect(-2, -12, 8, 2); // scowl
    ctx.restore();
    this.drawStatus(ctx, game);
  }
}

class Drone extends Enemy {
  constructor(x, y) {
    super(x, y, 40, 26);
    this.bx = x; this.by = y;
  }

  act(dt, game) {
    this.x = this.bx + Math.sin(this.t * 0.9) * 110;
    this.y = this.by + Math.sin(this.t * 2.3) * 18;
    const p = game.player, dx = p.cx - this.cx, dy = p.cy - this.cy, d = Math.hypot(dx, dy) || 1;
    this.facing = dx < 0 ? -1 : 1;
    this.cd -= dt;
    if (this.cd <= 0 && d < 620 && p.smoke <= 0) {
      this.cd = rand(1.8, 2.6);
      game.projectiles.push(new Projectile(this.cx, this.cy + 6, dx / d * 430, dy / d * 430, this.shot || 'bolt', 'enemy', 2.2));
      Sfx.zap();
    }
  }

  draw(ctx, game) {
    ctx.save();
    ctx.translate(this.cx, this.cy);
    const spin = this.state === 'normal' && this.stun <= 0 ? Math.abs(Math.sin(game.time * 40)) : 0.3;
    ctx.strokeStyle = '#8c8fa8'; ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 10, -6); ctx.lineTo(s * 16, -12); ctx.stroke();
      ctx.fillStyle = 'rgba(200,200,230,0.5)'; ell(ctx, s * 16, -13, 12 * spin + 2, 2);
    }
    ctx.fillStyle = this.state === 'poisoned' ? '#4f7a3a' : '#3a3f55'; rr(ctx, -18, -8, 36, 18, 8); ctx.fill();
    ctx.fillStyle = '#5a6080'; rr(ctx, -14, -6, 28, 6, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,60,90,0.35)'; ell(ctx, this.facing * 6, 3, 7, 7);
    ctx.fillStyle = '#ff4d6d'; ell(ctx, this.facing * 6, 3, 4, 4);
    ctx.restore();
    this.drawStatus(ctx, game);
  }
}

// The Zombie King's minions. They climb out of the rooftop.
class Skeleton extends Enemy {
  constructor(b, x) {
    super(x, b.y - 44, 26, 44);
    this.b = b; this.minion = true; this.rise = 0.9; this.cd = rand(1.5, 2.5);
  }

  act(dt, game) {
    if (this.rise > 0) {
      this.rise -= dt;
      if (Math.random() < 0.4) game.burst(this.cx, this.b.y, 1, ['#5a4a3a', C.undead], 80, 0.5, 300, 3);
      return;
    }
    const p = game.player, dx = p.cx - this.cx, dy = p.cy - this.cy;
    this.facing = Math.sign(dx) || 1;
    if (Math.abs(dx) > 30) this.x += this.facing * 75 * dt;
    this.x = clamp(this.x, this.b.x + 8, this.b.x + this.b.w - 8 - this.w);
    this.cd -= dt;
    if (this.cd <= 0 && Math.abs(dx) < 520 && Math.abs(dy) < 400 && p.smoke <= 0) {
      this.cd = rand(2.4, 3.4);
      const T = clamp(Math.abs(dx) / 420, 0.45, 1.1);
      game.projectiles.push(new Projectile(this.cx, this.y + 8, dx / T, (dy - 0.5 * 900 * T * T) / T, 'bone', 'enemy', 3));
      Sfx.throw();
    }
  }

  draw(ctx, game) {
    ctx.save();
    if (this.rise > 0) {
      ctx.beginPath(); ctx.rect(this.x - 30, this.b.y - 200, this.w + 60, 200); ctx.clip();
      ctx.translate(0, this.rise / 0.9 * 44);
    }
    ctx.translate(this.cx, this.cy);
    ctx.scale(this.facing, 1);
    const walk = this.state === 'normal' && this.stun <= 0 && this.rise <= 0 ? Math.sin(this.t * 9) * 6 : 0;
    drawBones(ctx, walk, this.state === 'poisoned' ? '#c4e8a0' : C.bone, C.undead);
    ctx.restore();
    this.drawStatus(ctx, game);
  }
}

// A walking skeleton, centred on (0,0) and facing right. Also used for your Undead Staff allies.
function drawBones(ctx, walk, B, eyes) {
  limb(ctx, 0, 8, -walk, 23, B, 3.5);
  limb(ctx, 0, 8, walk, 23, B, 3.5);
  ctx.fillStyle = B; rr(ctx, -6, 5, 12, 5, 2); ctx.fill();
  limb(ctx, 0, -10, 0, 8, B, 3);
  ctx.strokeStyle = B; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-7, -8 + i * 4); ctx.lineTo(7, -8 + i * 4); ctx.stroke(); }
  limb(ctx, 0, -8, 9, 3, B, 2.5);
  limb(ctx, 0, -8, -6, 4, B, 2.5);
  ctx.fillStyle = B; ell(ctx, 1, -18, 8, 8); ctx.fillRect(-3, -13, 9, 4);
  ctx.fillStyle = '#111'; ell(ctx, -1, -19, 2.2, 2.6); ell(ctx, 5, -19, 2.2, 2.6);
  ctx.fillStyle = eyes; ell(ctx, -1, -19, 1, 1); ell(ctx, 5, -19, 1, 1);
}

class GhostBat extends Enemy {
  constructor(x, y) {
    super(x, y, 34, 22);
    this.minion = true;
  }

  act(dt, game) {
    const p = game.player, dx = p.cx - this.cx, dy = p.cy - 20 - this.cy, d = Math.hypot(dx, dy) || 1;
    const s = p.smoke > 0 ? 30 : 150;
    this.vx += (dx / d * s - this.vx) * Math.min(1, dt * 1.5);
    this.vy += (dy / d * s - this.vy) * Math.min(1, dt * 1.5);
    this.x += this.vx * dt;
    this.y += (this.vy + Math.sin(this.t * 6) * 60) * dt;
    this.facing = dx < 0 ? -1 : 1;
  }

  draw(ctx, game) {
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.scale(this.facing, 1);
    const flap = this.state === 'normal' && this.stun <= 0 ? Math.sin(this.t * 18) : 0.3;
    ctx.fillStyle = this.state === 'poisoned' ? 'rgba(140,200,90,0.85)' : 'rgba(140,90,210,0.85)';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 4, -2); ctx.lineTo(s * 22, -10 - flap * 8); ctx.lineTo(s * 17, 2); ctx.lineTo(s * 10, 0); ctx.closePath(); ctx.fill();
    }
    ell(ctx, 0, 0, 9, 8);
    ctx.beginPath(); ctx.moveTo(-6, -5); ctx.lineTo(-4, -13); ctx.lineTo(-1, -6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -5); ctx.lineTo(4, -13); ctx.lineTo(1, -6); ctx.fill();
    ctx.fillStyle = C.undead; ell(ctx, -3, -1, 1.8, 1.8); ell(ctx, 3, -1, 1.8, 1.8);
    ctx.restore();
    this.drawStatus(ctx, game);
  }
}

// ---------- The Secret World's villains: black cubes with one eye ----------
// A cube drawn in 3D (same perspective as the Secret World's buildings) with a single eye that watches you.
function drawEyeCube(ctx, e, game) {
  const cam = game.cam, vp = { x: cam.x + VIEW_W / 2, y: cam.y + VIEW_H * 0.42 };
  const x = e.x, y = e.y, s = e.w;
  const edge = e.state === 'poisoned' ? 'rgba(160,255,90,0.9)' : 'rgba(230,245,255,0.8)';
  box3D(ctx, vp, x, y, s, y + s, s * 0.8, edge);
  ctx.fillStyle = '#000000'; ctx.fillRect(x, y, s, s);
  ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
  // the one eye, looking at the hero
  const p = game.player, cx = x + s / 2, cy = y + s / 2;
  const dx = p.cx - cx, dy = p.cy - cy, d = Math.hypot(dx, dy) || 1, look = Math.min(1, d / 200) * s * 0.12;
  const blink = (e.t % 3.3) > 3.15 ? 0.15 : 1;
  ctx.fillStyle = '#ffffff'; ell(ctx, cx, cy, s * 0.3, s * 0.24 * blink);
  if (blink > 0.5) {
    ctx.fillStyle = '#000000'; ell(ctx, cx + dx / d * look, cy + dy / d * look, s * 0.12, s * 0.12);
  }
}

// Walks along the rooftop and lobs little black cubes.
class CubeWalker extends Thug {
  constructor(b) {
    super(b);
    this.w = 42; this.h = 42; this.y = b.y - this.h;
    this.shot = 'cubelet';
  }
  draw(ctx, game) {
    const hop = this.state === 'normal' && this.stun <= 0 ? Math.abs(Math.sin(this.t * 7)) * 3 : 0;
    this.y -= hop;
    drawEyeCube(ctx, this, game);
    this.y += hop;
    this.drawStatus(ctx, game);
  }
}

// Floats through the air and fires little black cubes.
class CubeFloater extends Drone {
  constructor(x, y) {
    super(x, y);
    this.w = 36; this.h = 36;
    this.shot = 'cubelet';
  }
  draw(ctx, game) {
    drawEyeCube(ctx, this, game);
    this.drawStatus(ctx, game);
  }
}
