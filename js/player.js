'use strict';
// The hero: running, jumping, web-swinging (rope constraint), wall-cling, and shooting.

class Player {
  constructor(x, y) {
    this.x = x; this.y = y; this.w = 26; this.h = 44;
    this.vx = 0; this.vy = 0; this.facing = 1;
    this.onGround = false; this.ground = null; this.coyote = 0; this.onIce = false;
    this.cling = 0;          // -1 / 1 = clinging to a wall on that side
    this.rope = null;        // { x, y, len } while swinging
    this.swingLatch = true;  // must release the swing button before the next web
    this.hearts = 5; this.maxHearts = 5; this.invuln = 0;
    this.poison = 0; this.poisonTick = 0;
    this.smoke = 0;          // seconds of smoke-bomb invisibility left
    this.shotCd = 0; this.anim = 0;
    this.freezeCd = 1.5; this.blowCd = 2; this.smokeCd = 6; this.fireCd = 2.5; this.staffCd = 3; // auto-gadget timers
    this.lastSafe = { x, y };
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  aimDir(game) {
    if (Input.mouse.inside) {
      const ax = Input.mouse.x + game.cam.x - this.cx, ay = Input.mouse.y + game.cam.y - this.cy;
      const d = Math.hypot(ax, ay) || 1;
      return { x: ax / d, y: ay / d };
    }
    return { x: this.facing * 0.997, y: -0.08 };
  }

  update(dt, game) {
    const left = Input.down('KeyA', 'ArrowLeft'), right = Input.down('KeyD', 'ArrowRight');
    const up = Input.down('KeyW', 'ArrowUp'), down = Input.down('KeyS', 'ArrowDown');
    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    const jumpPressed = Input.hit('Space', 'KeyW', 'ArrowUp');
    const swingHeld = Input.mouse.left || Input.down('ShiftLeft', 'ShiftRight');

    this.anim += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.smoke = Math.max(0, this.smoke - dt);
    this.shotCd -= dt;
    this.coyote -= dt;

    if (this.poison > 0) {
      this.poison -= dt;
      this.poisonTick += dt;
      if (Math.random() < 0.15) game.burst(this.cx + rand(-8, 8), this.y + 10, 1, C.poison, 30, 0.6, -60);
      if (this.poisonTick >= 4) { this.poisonTick = 0; this.hurt(game, true); }
      if (this.poison <= 0) { this.poison = 0; this.poisonTick = 0; }
      if (game.state !== 'playing') return;
    }

    // --- web swing ---
    if (!swingHeld) {
      if (this.rope) {
        this.rope = null;
        this.vx *= 1.08;
        this.vy -= 120;
        Sfx.release();
      }
      this.swingLatch = false;
    } else if (!this.rope && !this.swingLatch) {
      this.swingLatch = true;
      this.tryAttach(game, Input.mouse.left);
    }

    let mvx, mvy;
    if (this.rope) {
      const R = this.rope;
      this.vy += GRAVITY * dt;
      this.vx += dir * 700 * dt;                       // pump the swing
      if (up) R.len = Math.max(50, R.len - 340 * dt);  // reel in
      if (down) R.len = Math.min(640, R.len + 340 * dt);
      const nx = this.cx + this.vx * dt, ny = this.cy + this.vy * dt;
      const dx = nx - R.x, dy = ny - R.y, d = Math.hypot(dx, dy) || 1;
      if (d > R.len) {
        const ux = dx / d, uy = dy / d;
        const vr = this.vx * ux + this.vy * uy;
        if (vr > 0) { this.vx -= vr * ux; this.vy -= vr * uy; }
        mvx = (R.x + ux * R.len - this.cx) / dt;
        mvy = (R.y + uy * R.len - this.cy) / dt;
      } else { mvx = this.vx; mvy = this.vy; }
      if (dir) this.facing = dir; else if (Math.abs(this.vx) > 40) this.facing = Math.sign(this.vx);
    } else if (this.cling) {
      this.vx = 0;
      this.vy = up ? -250 : down ? 280 : 0;
      if (Input.hit('Space')) {
        this.vx = -this.cling * 500; this.vy = -660; this.facing = -this.cling; this.cling = 0;
        Sfx.jump();
      } else if (dir === -this.cling) {
        this.vx = dir * 220; this.cling = 0;
      }
      mvx = this.vx; mvy = this.vy;
    } else {
      this.vy += GRAVITY * dt;
      if (this.onGround) {
        const accel = this.onIce ? 420 : 3200, fr = this.onIce ? 90 : 2600;
        if (dir) this.vx += clamp(dir * 380 - this.vx, -accel * dt, accel * dt);
        else this.vx -= clamp(this.vx, -fr * dt, fr * dt);
      } else {
        if (dir && !(Math.abs(this.vx) > 400 && Math.sign(this.vx) === dir)) this.vx += dir * 1000 * dt;
        this.vx *= 1 - 0.25 * dt;
      }
      if (jumpPressed && (this.onGround || this.coyote > 0)) {
        this.vy = -730; this.coyote = 0; this.onGround = false;
        Sfx.jump();
      }
      if (dir) this.facing = dir;
      mvx = this.vx; mvy = this.vy;
    }

    const sp = Math.hypot(this.vx, this.vy);
    if (sp > 1500) { this.vx *= 1500 / sp; this.vy *= 1500 / sp; }

    this.collide(dt, game, mvx, mvy, up);

    if (this.y > STREET_Y - this.h + 20) { game.playerFell(); return; }

    // --- attacks & gadgets ---
    if ((Input.mouse.rightPressed || Input.hit('KeyF')) && this.shotCd <= 0) {
      this.fire(game, 'web', 1050, 0.75);
      Sfx.shoot();
      this.shotCd = 0.28;
    }
    this.autoGadgets(dt, game);
  }

  // Boss gadgets fire on their own every few seconds.
  autoGadgets(dt, game) {
    const R = game.run;
    if (R.freezeWebs) {
      this.freezeCd -= dt;
      if (this.freezeCd <= 0) {
        const t = game.nearestTarget(this.cx, this.cy, 620);
        if (t) { this.fireAt(t, game, 'freeze', 1050, 0.8); Sfx.freeze(); this.freezeCd = this.freezeEvery(R); }
        else this.freezeCd = 0.3;
      }
    }
    if (R.hasBlowgun) {
      this.blowCd -= dt;
      if (this.blowCd <= 0) {
        const t = game.nearestTarget(this.cx, this.cy, 680);
        if (t) { this.fireAt(t, game, 'dart', 1400, 0.9); Sfx.dart(); this.blowCd = this.blowEvery(R); }
        else this.blowCd = 0.3;
      }
    }
    if (R.hasFire) {
      this.fireCd -= dt;
      if (this.fireCd <= 0) {
        const t = game.nearestTarget(this.cx, this.cy, 680);
        if (t) {
          const n = 1 + Math.min(8, R.fireLevel), base = Math.atan2(t.cy - this.cy, t.cx - this.cx);
          for (let i = 0; i < n; i++) {
            const a = base + (i - (n - 1) / 2) * 0.16;
            game.projectiles.push(new Projectile(this.cx + Math.cos(a) * 16, this.cy - 4 + Math.sin(a) * 16, Math.cos(a) * 1000, Math.sin(a) * 1000, 'feather', 'player', 0.9));
          }
          Sfx.shoot();
          this.fireCd = this.fireEvery(R);
        } else this.fireCd = 0.3;
      }
    }
    if (R.hasStaff) {
      // Undead Staff: raises defeated villains as undead allies.
      this.staffCd -= dt;
      if (this.staffCd <= 0) {
        if (game.nearestTarget(this.cx, this.cy, 800)) { game.summonUndead(); this.staffCd = this.staffEvery(R); }
        else this.staffCd = 0.5;
      }
    }
    if (R.hasSmoke) {
      this.smokeCd -= dt;
      if (this.smokeCd <= 0) {
        this.smoke = 3;
        this.smokeCd = this.smokeEvery(R);
        Sfx.smoke();
        game.burst(this.cx, this.cy, 46, [C.purple, C.teal, '#d9d4ff'], 240, 0.9, -80, 9);
      }
    }
  }
  // Every upgrade level makes a power recharge faster (levels go up to +50).
  freezeEvery(R) { return lvlScale(4, 1, R.frostLevel); }
  blowEvery(R) { return lvlScale(3, 0.5, R.ninjaLevel); }
  smokeEvery(R) { return lvlScale(12, 6, R.ninjaLevel); }
  fireEvery(R) { return lvlScale(5, 1.2, R.fireLevel); }
  staffEvery(R) { return lvlScale(10, 3, R.staffLevel); }

  fireAt(t, game, type, speed, life) {
    const dx = t.cx - this.cx, dy = t.cy - this.cy, d = Math.hypot(dx, dy) || 1;
    game.projectiles.push(new Projectile(this.cx + dx / d * 16, this.cy - 4 + dy / d * 16, dx / d * speed, dy / d * speed, type, 'player', life));
  }

  fire(game, type, speed, life) {
    const a = this.aimDir(game);
    game.projectiles.push(new Projectile(this.cx + a.x * 16, this.cy - 4 + a.y * 16, a.x * speed, a.y * speed, type, 'player', life));
    if (Math.abs(a.x) > 0.2) this.facing = Math.sign(a.x);
  }

  tryAttach(game, useMouse) {
    let ang;
    if (useMouse && Input.mouse.inside) {
      ang = Math.atan2(Input.mouse.y + game.cam.y - this.cy, Input.mouse.x + game.cam.x - this.cx);
    } else {
      ang = this.facing > 0 ? -Math.PI * 0.3 : -Math.PI * 0.7;
    }
    const offs = [0, 0.14, -0.14, 0.28, -0.28, 0.42, -0.42, 0.56, -0.56];
    for (const o of offs) {
      const a = ang + o;
      const hit = game.level.raycast(this.cx, this.cy, Math.cos(a), Math.sin(a), 580);
      if (hit && hit.y < this.cy + 10) {
        const len = Math.hypot(hit.x - this.cx, hit.y - this.cy);
        if (len < 50) continue;
        this.rope = { x: hit.x, y: hit.y, len };
        this.cling = 0;
        if (this.onGround) this.vy = Math.min(this.vy, -260);
        Sfx.thwip();
        game.burst(hit.x, hit.y, 6, C.teal, 120);
        return true;
      }
    }
    game.fizz = { x1: this.cx, y1: this.cy, x2: this.cx + Math.cos(ang) * 220, y2: this.cy + Math.sin(ang) * 220, t: 0.15 };
    return false;
  }

  collide(dt, game, mvx, mvy, up) {
    const L = game.level, wasGround = this.onGround;
    this.onGround = false; this.onIce = false;

    this.x += mvx * dt;
    for (const b of L.buildings) {
      if (!overlap(this, b)) continue;
      if (this.y + this.h - b.y <= 18 && mvy >= -60) { this.y = b.y - this.h; continue; } // step up onto ledges
      if (mvx > 0) { this.x = b.x - this.w; this.touchWall(1, wasGround, up); }
      else if (mvx < 0) { this.x = b.x + b.w; this.touchWall(-1, wasGround, up); }
      else this.y = b.y - this.h;
    }
    const A = game.arena;
    if (A) {
      if (this.x < A.x) { this.x = A.x; this.vx = Math.max(0, this.vx); }
      const mx = A.x + A.totalW - this.w;
      if (this.x > mx) { this.x = mx; this.vx = Math.min(0, this.vx); }
    }

    const prevBottom = this.y + this.h;
    this.y += mvy * dt;
    for (const b of L.buildings) {
      if (!overlap(this, b)) continue;
      if (mvy >= 0) { this.y = b.y - this.h; this.vy = Math.min(0, this.vy); this.land(b, true, game, wasGround); }
      else { this.y = b.y + b.h; this.vy = 0; }
    }
    if (mvy >= 0) {
      for (const p of game.platforms()) {
        if (this.x + this.w > p.x && this.x < p.x + p.w && prevBottom <= p.y + 2 && this.y + this.h >= p.y) {
          this.y = p.y - this.h; this.vy = Math.min(0, this.vy);
          this.land(p, false, game, wasGround);
        }
      }
    }

    if (this.cling) {
      const probe = { x: this.cling > 0 ? this.x + this.w : this.x - 3, y: this.y + this.h - 8, w: 3, h: 8 };
      if (!L.buildings.some(b => overlap(probe, b))) {
        const s = this.cling;
        this.cling = 0; this.vy = -420; this.vx = s * 180; // pop up over the top of the wall
      }
    }
    if (this.onGround) this.coyote = 0.1;
  }

  touchWall(side, wasGround, up) {
    this.vx = 0;
    if (this.rope) return;
    if ((!wasGround || up) && !this.cling) {
      this.cling = side; this.facing = side; this.vy = 0;
    }
  }

  land(s, safe, game) {
    this.onGround = true; this.ground = s; this.cling = 0;
    if (safe) {
      this.lastSafe = { x: clamp(this.x, s.x + 8, s.x + s.w - this.w - 8), y: s.y - this.h };
      for (const t of game.iceTrails) if (Math.abs(t.y - s.y) < 2 && this.cx > t.x1 && this.cx < t.x2) this.onIce = true;
    }
  }

  hurt(game, ignoreInvuln = false) {
    if (!ignoreInvuln && this.invuln > 0) return false;
    this.hearts--;
    this.invuln = 1.3;
    Sfx.hurt();
    game.shake = 10;
    game.burst(this.cx, this.cy, 14, ['#ff5a7a', C.purpleLight], 220);
    if (this.hearts <= 0) game.gameOver();
    return true;
  }

  poisonHit(game) {
    if (this.smoke > 0 || this.invuln > 0) return;
    if (this.poison > 0) { this.hurt(game); return; }
    this.poison = 9; this.poisonTick = 0; this.invuln = 0.6;
    Sfx.hurt();
    game.burst(this.cx, this.cy, 16, C.poison, 160);
    game.showToast('POISONED! Grab a token to cure it!', C.poison);
  }

  draw(ctx, game) {
    ctx.save();
    let alpha = 1;
    if (this.smoke > 0) alpha = 0.22;
    else if (this.invuln > 0 && Math.floor(this.invuln * 16) % 2) alpha = 0.45;
    ctx.globalAlpha = alpha;

    const suit = this.poison > 0 ? '#5aa83a' : C.purple;
    const suitDark = this.poison > 0 ? '#3c7a24' : C.purpleDark;
    const cx = this.cx, cy = this.cy, f = this.facing;

    // Pose (end points relative to body center; shoulder at (0,-6), hip at (0,8)).
    let armF, armB, legF, legB, lean = 0;
    if (this.rope) {
      const ax = (this.rope.x - cx) * f, ay = this.rope.y - (cy - 6), d = Math.hypot(ax, ay) || 1;
      armF = [ax / d * 17, -6 + ay / d * 17]; armB = [-9, 2];
      legF = [7, 19]; legB = [-5, 22];
      lean = clamp(this.vx * f / 2500, -0.3, 0.3);
    } else if (this.cling) {
      armF = [11, -18]; armB = [11, -4]; legF = [10, 16]; legB = [5, 22];
    } else if (!this.onGround) {
      armF = [10, -18]; armB = [-10, -14]; legF = [9, 15]; legB = [-6, 20];
    } else if (Math.abs(this.vx) > 30) {
      const s = Math.sin(this.anim * 14);
      armF = [s * 9, 5]; armB = [-s * 9, 5]; legF = [s * 9, 22]; legB = [-s * 9, 22]; lean = 0.12;
    } else {
      armF = [6, 6]; armB = [-6, 6]; legF = [4, 22]; legB = [-4, 22];
    }

    // Web line
    if (this.rope) {
      const hx = cx + armF[0] * f, hy = cy + armF[1];
      ctx.strokeStyle = C.teal; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(this.rope.x, this.rope.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(this.rope.x, this.rope.y); ctx.stroke();
    }

    ctx.translate(cx, cy);
    ctx.scale(f, 1);
    ctx.rotate(lean);
    const dot = (x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };

    limb(ctx, 0, 8, legB[0], legB[1], suitDark, 7); dot(legB[0], legB[1], 4, C.tealDark);
    limb(ctx, 0, -6, armB[0], armB[1], suitDark, 5); dot(armB[0], armB[1], 3.4, C.tealDark);

    ctx.fillStyle = suit; rr(ctx, -8, -11, 16, 21, 5); ctx.fill();
    ctx.fillStyle = C.teal; hexPath(ctx, 0, -2, 4.6); ctx.fill();
    ctx.fillStyle = suitDark; hexPath(ctx, 0, -2, 2); ctx.fill();
    ctx.fillStyle = C.teal; ctx.fillRect(-8, 6, 16, 2.5);

    dot(0, -18, 8.5, suit);
    ctx.fillStyle = C.teal; rr(ctx, -1, -21, 10, 5, 2.5); ctx.fill();          // visor
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(3, -20, 4, 1.5);
    ctx.fillStyle = suitDark; ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(-13, -29); ctx.lineTo(-4, -26); ctx.fill(); // mask fin

    limb(ctx, 0, 8, legF[0], legF[1], suit, 7); dot(legF[0], legF[1], 4, C.teal);
    limb(ctx, 0, -6, armF[0], armF[1], suit, 5); dot(armF[0], armF[1], 3.4, C.teal);
    ctx.restore();

    if (this.smoke > 0) {
      ctx.save();
      ctx.globalAlpha = 0.35 * Math.min(1, this.smoke);
      for (let i = 0; i < 5; i++) {
        const a = game.time * 2 + i * 1.26;
        ctx.fillStyle = i % 2 ? C.purple : C.teal;
        ell(ctx, cx + Math.cos(a) * 18, cy + Math.sin(a) * 14, 14, 12);
      }
      ctx.restore();
    }
  }
}
