'use strict';
// Game state, main loop, boss/loot/unlock logic, menus.

const $ = id => document.getElementById(id);

const game = {
  state: 'title', world: 'city', scale: 1, time: 0, titleScroll: 0,
  cam: { x: 0, y: 0 }, shake: 0,
  level: null, player: null, boss: null, arena: null, loot: null, fizz: null, toast: null,
  enemies: [], projectiles: [], particles: [], partners: [], popups: [], iceTrails: [], banners: [], zaps: [], allies: [], graves: [],
  run: { freezeWebs: false, frostLevel: 0, hasBlowgun: false, hasSmoke: false, ninjaLevel: 0 },

  init() {
    this.canvas = $('game');
    this.ctx = this.canvas.getContext('2d');
    Save.load();
    Input.init(this.canvas);
    window.addEventListener('resize', () => this.resize());
    this.secretBuf = '';
    window.addEventListener('keydown', e => { if (!isTyping(e)) this.typeSecret(e.key); });
    // The secret code box on the title screen
    const redeem = () => { Sfx.init(); this.showCodeResult(this.redeemCode($('codeInput').value)); $('codeInput').value = ''; };
    $('codeBtn').addEventListener('click', redeem);
    $('codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); redeem(); } });
    this.resize();
    this.world = WORLDS[Save.data.lastWorld] ? Save.data.lastWorld : 'city';
    $('startBtn').addEventListener('click', () => { Sfx.init(); this.gauntlet = null; this.newRun('city'); });
    $('arcticBtn').addEventListener('click', () => { Sfx.init(); this.gauntlet = null; this.newRun('arctic'); });
    $('gauntletBtn').addEventListener('click', () => { Sfx.init(); this.openGauntlet(); });
    $('creditsBtn').addEventListener('click', () => { Sfx.init(); this.showCredits(); });
    $('gauntletBack').addEventListener('click', () => this.closeGauntlet());
    $('againBtn').addEventListener('click', () => { Sfx.init(); this.newRun(); });
    $('pause').addEventListener('click', () => this.resume());
    $('intro').addEventListener('click', () => this.endIntro());
    $('credits').addEventListener('click', () => this.endCredits());
    $('creditsRoll').addEventListener('animationend', () => this.endCredits(true));
    this.playIntro();

    let last = performance.now(), acc = 0;
    const loop = now => {
      let el = (now - last) / 1000;
      last = now;
      if (el > 0.25) el = 0.25;
      this.time += el;
      if (this.state === 'playing') {
        acc += el;
        while (acc >= STEP && this.state === 'playing') {
          this.update(STEP);
          Input.endFrame();
          acc -= STEP;
        }
      } else {
        acc = 0;
        this.menuInput(el);
        Input.endFrame();
      }
      render(this);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  },

  resize() {
    const wrap = $('wrap');
    const w = Math.min(window.innerWidth, window.innerHeight * 16 / 9), h = w * 9 / 16;
    wrap.style.width = w + 'px';
    wrap.style.height = h + 'px';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.scale = this.canvas.width / VIEW_W;
  },

  // ---------- menus ----------
  showTitle() {
    const d = Save.data;
    const lv = n => n ? ` +${n}` : '';
    const pet = (key, full, boss, wins, need) => d[key]
      ? `<b class="ok">${full}${lv(d[key + 'Level'])} ✔</b>`
      : `<span class="lock">${full} — beat ${boss} ${need > 1 ? `twice (${Math.min(wins, need)}/${need})` : 'once'}</span>`;
    const pets = [
      pet('pip', 'Pip the Penguin', 'Frostbeak', d.frostWins, 2),
      pet('dart', 'Dart the Frog Ninja', 'Venomtoe', d.frogWins, 2),
      pet('cinder', 'Cinder the Fire Chick', 'Emberwing', d.fireWins, 2),
      pet('shadow', 'Shadow the Skull', 'the Zombie King', d.zombieWins, 2),
      pet('sparky', 'Sparky the Robo-Crab', 'Clawbolt', d.crabWins, 1),
      pet('flurry', 'Flurry the Ice Chick', 'Frostwing', d.frostwingWins, 1),
      pet('yuki', 'Yuki the Baby Yeti', 'Avalanche', d.yetiWins, 1),
      pet('tusky', 'Tusky the Pirate Walrus', 'Blubberbeard', d.walrusWins, 1),
      ...['jolly', 'samurai', 'angel'].filter(k => d[k]).map(k => pet(k, { jolly: 'Jolly Pip', samurai: 'Samurai Dart', angel: 'The Angel' }[k] + ' (secret!)', '', 0, 1)),
      d.frostWins >= ULTRA_WINS
        ? `<b class="ok">Ultra Pip — ${d.ultraOn ? 'AWAKE' : 'sleeping'} (a secret code wakes him)</b>`
        : `<span class="lock">??? — beat Frostbeak ${ULTRA_WINS} times (${Math.min(d.frostWins, ULTRA_WINS)}/${ULTRA_WINS})</span>`,
    ].map(line => `<div>${line}</div>`).join('');
    const powers = [d.freezeWebs && 'Freeze Webs' + lv(d.frostLevel), d.hasBlowgun && 'Blowgun' + lv(d.ninjaLevel), d.hasSmoke && 'Smoke Bombs',
      d.hasFire && 'Fire Feathers' + lv(d.fireLevel), d.hasStaff && 'Undead Staff' + lv(d.staffLevel)].filter(Boolean);
    const powerLine = powers.length ? `<b class="ok">${powers.join(' · ')}</b>` : '<span class="lock">Beat bosses to win powers</span>';
    $('partnersInfo').innerHTML = `<div class="ptitle">Pets</div><div class="petgrid">${pets}</div><div class="ptitle">Powers</div>${powerLine}`;
    $('titleHigh').textContent = d.highScore ? `High score: ${d.highScore}` : '';
    $('title').classList.remove('hidden');
  },

  // ---------- Opening: "Radioactive Ink presents" → SILKLINE → title screen ----------
  playIntro() {
    this.state = 'intro';
    const studio = $('introStudio'), logo = $('introLogo');
    const at = (ms, fn) => this.introTimers.push(setTimeout(fn, ms));
    this.introTimers = [];
    at(300, () => studio.classList.add('show'));
    at(3300, () => studio.classList.remove('show'));
    at(4500, () => logo.classList.add('show'));
    at(7200, () => logo.classList.remove('show'));
    at(8400, () => this.endIntro());
  },

  endIntro() {
    if (this.state !== 'intro') return;
    this.introTimers.forEach(clearTimeout);
    $('intro').classList.add('hidden');
    this.state = 'title';
    this.showTitle();
  },

  // ---------- End credits: after beating Festive Frostbeak (not in the Gauntlet) ----------
  showCredits() {
    this.creditsReturn = this.state; // back to the title screen, or back into the run
    this.state = 'credits';
    this.creditsT = 0;
    const roll = $('creditsRoll');
    roll.style.animation = 'none'; void roll.offsetWidth; roll.style.animation = ''; // restart the scroll
    $('crLead').classList.remove('scratched');
    $('credits').classList.remove('hidden');
  },

  // Skipping needs a short grace period so a key you were already mashing doesn't close them instantly.
  endCredits(finished = false) {
    if (this.state !== 'credits' || (!finished && this.creditsT < 1.5)) return;
    $('credits').classList.add('hidden');
    this.state = this.creditsReturn || 'playing';
  },

  menuInput(el) {
    this.titleScroll += el * 60;
    if (this.state === 'intro') { if (Input.pressed.size) this.endIntro(); return; }
    if (this.state === 'credits') {
      // "Lead Coder: Claude" gets scratched out and corrected to Luca once it scrolls halfway up the screen.
      const lead = $('crLead'), box = $('credits').getBoundingClientRect(), r = lead.getBoundingClientRect();
      if (!lead.classList.contains('scratched') && r.top + r.height / 2 <= box.top + box.height / 2) { lead.classList.add('scratched'); Sfx.noise(0.3, 0.2, 1800); Sfx.noise(0.3, 0.2, 1500, 0.3); }
      this.creditsT += el; if (Input.pressed.size) this.endCredits(); return; }
    if ((this.state === 'title' || this.state === 'gameover') && Input.hit('Enter', 'NumpadEnter')) { Sfx.init(); this.newRun(); }
    else if (this.state === 'title' && Input.hit('Digit1', 'Numpad1')) { Sfx.init(); this.newRun('city'); }
    else if (this.state === 'title' && Input.hit('Digit2', 'Numpad2')) { Sfx.init(); this.newRun('arctic'); }
    else if (this.state === 'gauntletMenu' && Input.hit('Escape')) this.closeGauntlet();
    else if (this.state === 'gameover' && Input.hit('Escape')) { this.gauntlet = null; this.state = 'title'; $('over').classList.add('hidden'); this.showTitle(); }
    else if (this.state === 'paused' && Input.hit('Escape', 'KeyP', 'Enter')) this.resume();
  },

  pause() { this.state = 'paused'; $('pause').classList.remove('hidden'); },
  resume() { if (this.state !== 'paused') return; this.state = 'playing'; $('pause').classList.add('hidden'); },

  newRun(world = this.world) {
    if (this.gauntlet) world = this.gauntletWorld(this.gauntlet);
    else { this.world = world; Save.data.lastWorld = world; }
    this.enemies = []; this.projectiles = []; this.particles = []; this.iceTrails = [];
    this.partners = []; this.popups = []; this.banners = []; this.zaps = []; this.allies = []; this.graves = [];
    this.dim = 0; this.flash = 0; // Ultra Pip's Extinction darkness / flash
    this.boss = null; this.arena = null; this.loot = null; this.fizz = null; this.toast = null;
    const d = Save.data; // boss rewards are permanent, so every run starts with them
    this.run = {
      freezeWebs: d.freezeWebs, frostLevel: d.frostLevel, hasBlowgun: d.hasBlowgun, hasSmoke: d.hasSmoke, ninjaLevel: d.ninjaLevel, hasFire: d.hasFire, fireLevel: d.fireLevel, hasStaff: d.hasStaff, staffLevel: d.staffLevel,
      fights: {}, bossesBeaten: 0,
    };
    this.bonus = 0; this.tokenCount = 0; this.kills = 0; this.maxX = 0; this.arenaTokenT = 0;
    this.level = new Level(world, this.gauntlet);
    this.nextRoundT = 1.2;
    this.player = new Player(0, 700 - 44);
    this.addPets();
    this.cam.x = this.player.cx - VIEW_W * 0.4;
    this.cam.y = Math.min(this.player.cy - VIEW_H * 0.55, STREET_Y + 40 - VIEW_H);
    this.level.generate(this.cam.x + VIEW_W + 1600);
    if (this.gauntlet) {
      // Start right inside the arena; the first round begins in a moment.
      const a = this.level.arenas[0], p = this.player;
      p.x = a.x + 120; p.y = a.roofY - p.h; p.lastSafe = { x: p.x, y: p.y };
      for (const pt of this.partners) { pt.x = p.x; pt.y = p.y; }
      this.cam.x = a.x - 40;
    }
    $('gauntlet').classList.add('hidden');
    $('title').classList.add('hidden');
    $('over').classList.add('hidden');
    $('pause').classList.add('hidden');
    this.state = 'playing';
    const team = this.partners.map(p => p.name);
    if (this.gauntlet) {
      this.banner('GAUNTLET', `${BOSS_INFO[this.gauntlet].name} — again and again! Press Esc to leave.`, '#ff8a6a');
    } else if (world === 'arctic') {
      this.banner('ARCTIC WONDERLAND', Save.data.pip ? 'Where Pip was born — he is so happy to be home!' : 'Where Pip the penguin was born', C.ice);
    }
    if (team.length) this.showToast(`${team.join(' & ')} ${team.length > 1 ? 'are' : 'is'} with you!`, C.teal);
  },

  gameOver() {
    if (this.state === 'gameover') return;
    this.state = 'gameover';
    Sfx.gameover();
    const score = this.score();
    const best = score > Save.data.highScore;
    if (best) Save.data.highScore = score;
    Save.write();
    $('finalScore').textContent = `Score: ${score}${best ? '  — NEW HIGH SCORE!' : ''}`;
    $('finalDetail').textContent = `${this.distance()} m swung · ${this.tokenCount} tokens · ${this.kills} villains stopped · ${this.run.bossesBeaten} bosses beaten`;
    $('over').classList.remove('hidden');
  },

  // ---------- scoring ----------
  distance() { return Math.max(0, Math.floor(this.maxX / PX_PER_M)); },
  score() { return this.distance() + this.bonus; },
  addScore(n) { this.bonus += n; },
  addKill(e, pts) {
    this.kills++;
    this.bonus += pts;
    this.popups.push({ x: e.cx, y: e.y - 10, text: '+' + pts, t: 1, color: C.teal });
    // Remember where villains fell, so the Undead Staff can raise them.
    if (!e.minion) { this.graves.push({ x: e.cx, y: e.cy }); if (this.graves.length > 12) this.graves.shift(); }
    // Any villain has a 1 in 3 chance of giving you a heart straight away.
    if (Math.random() < 1 / 3) this.giveHeart(e.cx, e.y - 30);
  },
  // Undead Staff: defeated villains rise as ghostly skeletons that fight for you.
  summonUndead() {
    const p = this.player, L = this.run.staffLevel;
    // Every staff level raises one more undead and makes them last longer.
    const n = 2 + L, life = 8 + 0.5 * L;
    const onScreen = this.graves.filter(g => g.x > this.cam.x && g.x < this.cam.x + VIEW_W && g.y > this.cam.y && g.y < this.cam.y + VIEW_H);
    for (let i = 0; i < n; i++) {
      const g = onScreen.pop();
      if (g) this.graves.splice(this.graves.indexOf(g), 1);
      const spot = g || { x: p.cx + rand(-90, 90), y: p.cy - rand(10, 60) };
      this.allies.push(new UndeadAlly(spot.x, spot.y, life));
      this.burst(spot.x, spot.y + 16, 16, ['#1a1622', '#2e2838', '#3a3346'], 150, 0.7, -60, 4); // a puff of shadow
    }
    // Keep the crowd from getting so big the game slows down: the oldest crumble first.
    while (this.allies.length > MAX_ALLIES) this.allies.shift();
    Sfx.smoke();
    this.showToast('Undead Staff: RISE AND FIGHT!', C.undead);
  },
  giveHeart(x, y) {
    const p = this.player;
    Sfx.collect();
    this.burst(p.cx, p.cy, 12, ['#ff6a9a', C.purpleLight], 160);
    if (p.hearts < p.maxHearts) {
      p.hearts++;
      this.popups.push({ x, y, text: '+1 HEART', t: 1.2, color: '#ff8ab0' });
    } else {
      this.bonus += 100;
      this.popups.push({ x, y, text: 'FULL! +100', t: 1.2, color: '#ff8ab0' });
    }
  },
  collectToken(tk) {
    if (tk.taken) return;
    tk.taken = true;
    this.tokenCount++;
    this.bonus += 25;
    Sfx.collect();
    this.burst(tk.x, tk.y, 8, [C.teal, C.purpleLight], 140);
    if (this.player.poison > 0) {
      this.player.poison = 0; this.player.poisonTick = 0;
      this.showToast('Cured!', C.teal);
    }
  },

  // ---------- effects ----------
  burst(x, y, n, colors, speed = 150, life = 0.6, grav = 400, size = 3) {
    const cols = Array.isArray(colors) ? colors : [colors];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = Math.random() * speed;
      const l = life * rand(0.6, 1.2);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l, color: pick(cols), size: size * rand(0.7, 1.3), g: grav });
    }
  },
  splat(pr) {
    const cols = {
      web: ['#fff', C.teal], freeze: ['#fff', C.ice], dart: [C.teal], pdart: [C.poison], bdart: [C.poison],
      snowball: ['#fff', C.ice], bolt: ['#ff6a88'], bottle: ['#7fae5a', '#cfe8b0'], shard: [C.ice, '#fff'],
      bicicle: [C.ice, '#fff', C.iceDeep], picicle: [C.ice, '#fff'],
      fireball: [C.fire, C.ember], ember: [C.fire, C.ember], feather: [C.fire, C.ember], bone: [C.bone], boomerang: [C.bone],
      skull: [C.undead, C.bone], hand: [C.undead], soul: [C.ghost, '#fff'],
      iceball: [C.ice, '#fff'], hail: [C.ice, '#fff'], present: ['#ff4a5a', '#fff'], snowboulder: ['#fff', C.ice], frostwave: [C.ice, '#fff'], anchor: ['#4a5a6a'], cannonball: ['#2c3e54', C.ice],
      psnowball: ['#fff', C.ice], pornament: ['#ff5a6a', '#ffd23f'], pcannon: ['#2c3e54', C.ice], proll: ['#fff', C.ice], pcball: ['#2c3e54', C.ice], pslash: ['#fff', '#ff5a5a'], cubelet: ['#000', '#e6f5ff'], plight: ['#fff', '#ffe9a0'],
      wave: [C.volt, '#fff'], orb: [C.volt, '#fff'], zapball: [C.volt, '#fff'], spark: [C.volt, '#bdf4ff'], abone: ['#2e2838', '#1a1622'],
    }[pr.type] || ['#fff'];
    this.burst(pr.x, pr.y, 7, cols, 130);
    if (pr.type === 'bicicle' || pr.type === 'picicle') Sfx.shatter();
  },
  showToast(text, color) { this.toast = { text, color, t: 2.2 }; },
  banner(text, sub, color) { this.banners.push({ text, sub, color, t: 2.8 }); },

  // ---------- targeting helpers for partners ----------
  nearestTarget(x, y, range) {
    let best = null, bd = range;
    for (const e of this.enemies) {
      if (e.state !== 'normal' || e.x < this.cam.x - 40 || e.x > this.cam.x + VIEW_W + 40) continue;
      const d = Math.hypot(e.cx - x, e.cy - y);
      if (d < bd) { bd = d; best = e; }
    }
    const B = this.boss;
    if (B && B.canBeHit()) {
      const d = Math.hypot(B.cx - x, B.cy - y);
      if (d < range + 250 && (!best || d < bd)) best = B;
    }
    return best;
  },
  targetsAhead(x, range, n) {
    const list = this.enemies.filter(e => e.state === 'normal' && e.cx > x - 120 && e.cx < x + range &&
      e.x > this.cam.x - 20 && e.x < this.cam.x + VIEW_W + 20);
    list.sort((a, b) => Math.abs(a.cx - x) - Math.abs(b.cx - x));
    const out = list.slice(0, n);
    if (this.boss && this.boss.canBeHit()) out.push(this.boss);
    return out;
  },

  platforms() {
    const out = this.level.beams.slice();
    for (const e of this.enemies) { const p = e.platform(); if (p) out.push(p); }
    return out;
  },

  nextBossInfo() {
    if (!this.level) return null;
    const a = this.level.arenas.find(a => !a.started);
    const x = a ? a.x : this.level.nextBossX;
    const kind = a ? a.kind : this.level.order[this.level.bossCount % this.level.order.length];
    const dist = Math.max(0, Math.round((x - this.player.x) / PX_PER_M));
    return { dist, kind, name: BOSS_INFO[kind].name, color: BOSS_INFO[kind].color };
  },

  // ---------- falling / bosses / loot ----------
  playerFell() {
    const p = this.player;
    p.hurt(this, true);
    if (this.state !== 'playing') return;
    const A = this.arena;
    if (A) { p.x = A.x + 120; p.y = A.roofY - p.h; }
    else { p.x = p.lastSafe.x; p.y = p.lastSafe.y - 4; }
    p.vx = 0; p.vy = 0; p.rope = null; p.cling = 0; p.invuln = 1.6; p.swingLatch = true;
    for (const pt of this.partners) { pt.x = p.x; pt.y = p.y; }
    this.showToast('Ouch! Back to the rooftop.', '#ffb3c4');
  },

  startBoss(a) {
    a.started = true;
    this.arena = a;
    const round = this.run.fights[a.kind] = (this.run.fights[a.kind] || 0) + 1;
    this.boss = new BOSS_TYPES[a.kind](a, round);
    this.enemies = this.enemies.filter(e => e.cx < a.x - 50 || e.cx > a.x + a.totalW + 50);
    this.player.lastSafe = { x: a.x + 120, y: a.roofY - this.player.h };
    this.banner(this.boss.name, this.boss.title + (round > 1 ? `  (Round ${round})` : ''), this.boss.color);
    this.arenaTokenT = 2;
    Sfx.boss();
  },

  onBossDefeated(boss) {
    Save.data[boss.kind + 'Wins']++;
    Save.write();
    // The Zombie King's minions crumble when he goes down.
    for (const e of this.enemies) {
      if (e.minion && e.state === 'normal') { e.dead = true; this.burst(e.cx, e.cy, 14, [C.bone, C.undead], 180); }
    }
    this.run.bossesBeaten++;
    if (this.gauntlet) {
      const best = Save.data.gauntletBest || (Save.data.gauntletBest = {});
      best[this.gauntlet] = Math.max(best[this.gauntlet] || 0, this.run.bossesBeaten);
      Save.write();
    }
    this.bonus += 1000;
    // Beating a boss restores you to full health.
    const p = this.player;
    p.hearts = p.maxHearts; p.poison = 0; p.poisonTick = 0;
    this.burst(p.cx, p.cy, 24, ['#ff6a9a', C.purpleLight, '#fff'], 200);
    this.popups.push({ x: p.cx, y: p.y - 24, text: 'FULL HEALTH!', t: 1.8, color: '#ff8ab0' });
    this.popups.push({ x: boss.cx, y: boss.y - 20, text: '+1000', t: 1.5, color: '#ffd23f' });
    this.loot = { x: boss.cx, y: boss.y - 40, kind: boss.kind, t: 0 };
    if (this.arena) this.arena.done = true;
    this.arena = null;
    this.projectiles = this.projectiles.filter(p => p.owner !== 'enemy');
    this.banner(`${boss.name} DEFEATED!`, `He dropped ${BOSS_INFO[boss.kind].loot} — grab it!`, '#ffd23f');
    Sfx.victory();
  },

  collectLoot(kind) {
    const d = Save.data, run = this.run;
    Sfx.powerup();
    // Every reward is saved permanently and copied into this run right away. Upgrades go up to +50.
    const up = key => { d[key] = Math.min(MAX_LEVEL, d[key] + 1); return d[key]; };
    if (kind === 'frost') {
      if (!d.freezeWebs) { d.freezeWebs = true; this.banner('NEW POWER: FREEZE WEBS!', 'Fires a freeze web at villains every 4 seconds — yours forever', C.ice); }
      else this.banner(`FREEZE WEBS +${up('frostLevel')}!`, 'Freeze webs fire faster and your ice lasts longer — forever', C.ice);
      if (d.frostWins === ULTRA_WINS) this.banner('SOMETHING STIRS...', 'Ultra Pip can now be woken with a secret code', '#e8f6ff');
      this.petReward('pip', d.frostWins, 2, 'NEW PET: PIP THE PENGUIN!', 'Snowballs, Icicle Storms, token grabbing — and he joins every run from now on', C.ice);
    } else if (kind === 'frog') {
      if (!d.hasBlowgun) { d.hasBlowgun = true; this.banner('NEW POWER: BLOWGUN!', 'Shoots a poison dart at villains every 3 seconds — yours forever', C.poison); }
      else if (!d.hasSmoke) { d.hasSmoke = true; this.banner('NEW POWER: SMOKE BOMBS!', 'Every 12 seconds you vanish in smoke for 3 seconds — yours forever', C.purpleLight); }
      else this.banner(`NINJA GEAR +${up('ninjaLevel')}!`, 'Blowgun darts and smoke bombs come faster — forever', C.poison);
      if (d.samurai) this.petReward('samurai', 0, Infinity, '', '', '#ff5a5a'); // the secret samurai levels up with Venomtoe wins
      this.petReward('dart', d.frogWins, 2, 'NEW PET: DART THE FROG NINJA!', 'He shoots blow darts at villains — and joins every run from now on', C.poison);
    } else if (kind === 'fire') {
      if (!d.hasFire) { d.hasFire = true; this.banner('NEW POWER: FIRE FEATHERS!', 'Flings a flaming feather at villains every 5 seconds — yours forever', C.fire); }
      else this.banner(`FIRE FEATHERS +${up('fireLevel')}!`, 'More feathers, thrown faster — forever', C.fire);
      this.petReward('cinder', d.fireWins, 2, 'NEW PET: CINDER THE FIRE CHICK!', 'Shoots fire feathers and bursts into a Fire Ring — and joins every run', C.fire);
    } else if (kind === 'zombie') {
      // First win: the Undead Staff. Second win: Shadow. After that, both level up.
      if (!d.hasStaff) { d.hasStaff = true; this.banner('NEW POWER: UNDEAD STAFF!', 'Every 10 seconds, defeated villains rise to fight for you — yours forever', C.undead); }
      else this.banner(`UNDEAD STAFF +${up('staffLevel')}!`, 'The dead rise more often — and more of them — forever', C.undead);
      if (d.angel) this.petReward('angel', 0, Infinity, '', '', '#ffe9a0'); // the secret Angel levels up by beating the undead king
      this.petReward('shadow', d.zombieWins, 2, 'NEW PET: SHADOW THE SKULL!', 'Shoots ghost flames, yells BOO! to scare villains — and joins every run', C.ghost);
    } else if (WORLDS.arctic.bosses.includes(kind)) {
      // Arctic bosses: a Frost Star (+1) or, from the final boss, a Giant Present (+3) for everything you own.
      const n = kind === 'santa' ? 3 : 1, any = this.boostAll(n);
      // The first three Arctic bosses each drop a pet; Jolly Pip levels up from Festive Frostbeak wins.
      const pets = {
        frostwing: ['flurry', 'NEW PET: FLURRY THE ICE CHICK!', 'Freeze webs and a Blizzard Ring — joins every run', C.ice],
        yeti: ['yuki', 'NEW PET: YUKI THE BABY YETI!', 'Snowballs and a giant Snowball Bash — joins every run', '#e8f4ff'],
        walrus: ['tusky', 'NEW PET: TUSKY THE PIRATE WALRUS!', 'Tiny cannonballs and a Broadside volley — joins every run', '#8ac4e0'],
      };
      if (pets[kind]) this.petReward(pets[kind][0], 1, 1, pets[kind][1], pets[kind][2], pets[kind][3]);
      else if (d.jolly) this.petReward('jolly', 0, Infinity, '', '', '#ff5a6a');
      if (kind === 'santa') this.banner('YOU SAVED THE ARCTIC WONDERLAND!', 'Festive Frostbeak is beaten — but the Arctic bosses will be back, tougher!', '#ff5a6a');
      this.banner(kind === 'santa' ? 'GIANT PRESENT!' : 'FROST STAR!', any ? `Every power and pet you have got +${n} — forever` : 'You got Freeze Webs — yours forever', C.ice);
    } else if (kind === 'crab') {
      this.petReward('sparky', d.crabWins, 1, 'NEW PET: SPARKY THE ROBO-CRAB!', 'Zaps villains and fires Chain Lightning — and joins every run', C.volt);
    }
    Save.write();
    if (kind === 'santa' && !this.gauntlet) this.showCredits();
    Object.assign(run, { freezeWebs: d.freezeWebs, frostLevel: d.frostLevel, hasBlowgun: d.hasBlowgun, hasSmoke: d.hasSmoke, ninjaLevel: d.ninjaLevel, hasFire: d.hasFire, fireLevel: d.fireLevel, hasStaff: d.hasStaff, staffLevel: d.staffLevel });
  },

  // ---------- Gauntlet: one boss, round after round ----------
  gauntletWorld(kind) { return WORLDS.arctic.bosses.includes(kind) ? 'arctic' : 'city'; },

  openGauntlet() {
    const best = Save.data.gauntletBest || {};
    const btn = k => `<button class="gbtn" data-kind="${k}" style="--c:${BOSS_INFO[k].color}">${BOSS_INFO[k].name}<small>Best: ${best[k] || 0} in a row</small></button>`;
    $('gauntletList').innerHTML =
      `<div class="gtitle">THE CITY</div>${WORLDS.city.bosses.map(btn).join('')}` +
      `<div class="gtitle">ARCTIC WONDERLAND</div>${WORLDS.arctic.bosses.map(btn).join('')}`;
    for (const b of $('gauntletList').querySelectorAll('.gbtn')) b.addEventListener('click', () => this.startGauntlet(b.dataset.kind));
    $('title').classList.add('hidden');
    $('gauntlet').classList.remove('hidden');
    this.state = 'gauntletMenu';
  },

  closeGauntlet() {
    $('gauntlet').classList.add('hidden');
    this.state = 'title';
    this.showTitle();
  },

  startGauntlet(kind) {
    Sfx.init();
    this.gauntlet = kind;
    this.newRun();
  },

  // Esc during a gauntlet: keep everything you won and go back to the title screen.
  exitGauntlet() {
    const kind = this.gauntlet, n = this.run.bossesBeaten, score = this.score();
    if (score > Save.data.highScore) Save.data.highScore = score;
    Save.write();
    this.gauntlet = null;
    this.state = 'title';
    this.showTitle();
    $('titleHigh').textContent += `${$('titleHigh').textContent ? ' · ' : ''}Gauntlet: beat ${BOSS_INFO[kind].name} ${n} time${n === 1 ? '' : 's'} in a row!`;
  },

  // ---------- Ultra Pip ----------
  ultraActive() { return Save.data.ultraOn && Save.data.frostWins >= ULTRA_WINS; },

  // Your pets for this run. While Ultra Pip is out, he's the only one — the others hide.
  addPets() {
    if (this.ultraActive()) { this.partners.push(new Partner('ultra', this.player)); return; }
    for (const pet of Object.keys(PET_INFO)) if (Save.data[pet]) this.partners.push(new Partner(pet, this.player));
  },

  // The EXPERIMENT0 code: does nothing until 300 Frostbeak wins, then switches Ultra Pip on and off.
  toggleUltra() {
    const d = Save.data;
    if (d.frostWins < ULTRA_WINS) {
      return { ok: false, msg: `Nothing happens... yet. (Frostbeak wins: ${d.frostWins}/${ULTRA_WINS})` };
    }
    d.ultraOn = !d.ultraOn;
    Save.write();
    Sfx.powerup();
    if (this.state === 'playing' || this.state === 'paused') {
      this.partners = [];
      this.addPets();
      const p = this.player;
      for (const pt of this.partners) { pt.x = p.x; pt.y = p.y - 60; }
      if (d.ultraOn) this.banner('ULTRA PIP AWAKENS', 'Your other pets are hiding...', '#e8f6ff');
      else this.banner('ULTRA PIP RESTS', 'Your pets are back!', C.teal);
    } else if (this.state === 'title') this.showTitle();
    return { ok: true, msg: d.ultraOn ? 'Ultra Pip is ON. Your other pets are hiding.' : 'Ultra Pip is OFF. Your pets are back.' };
  },

  // Devastating Extinction sends you from the City or the Arctic into the secret world.
  enterSecretWorld() {
    this.bonus += this.distance();
    this.maxX = 0;
    this.enemies = []; this.projectiles = []; this.iceTrails = []; this.allies = []; this.graves = []; this.zaps = [];
    this.boss = null; this.arena = null; this.loot = null;
    this.level = new Level('secret');
    const p = this.player;
    p.x = 0; p.y = 700 - p.h; p.vx = 0; p.vy = 0; p.rope = null; p.cling = 0; p.lastSafe = { x: p.x, y: p.y };
    for (const pt of this.partners) { pt.x = p.x; pt.y = p.y - 60; }
    this.cam.x = p.cx - VIEW_W * 0.4;
    this.cam.y = Math.min(p.cy - VIEW_H * 0.55, STREET_Y + 40 - VIEW_H);
    this.level.generate(this.cam.x + VIEW_W + 1600);
    this.banner('THE SECRET WORLD', 'Experiment 0 has begun... in 3D!', '#e8f6ff');
  },

  // Admin-only codes: type one into the box on the title screen (or just type it anywhere).
  findCode(text) {
    const t = (text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return SECRET_CODES.find(c => c.len === t.length && codeHash(t) === c.hash) || null;
  },

  // Returns { ok, title, fresh } — fresh is false if you already had every pet from that code.
  redeemCode(text) {
    const code = this.findCode(text);
    return code ? this.unlockCode(code) : { ok: false };
  },

  unlockCode(code) {
    if (code.special === 'ultra') return this.toggleUltra();
    if (code.special === 'maxall') return this.maxEverything();
    const d = Save.data, fresh = code.pets.some(pet => !d[pet]);
    for (const pet of code.pets) d[pet] = true;
    Save.write();
    Sfx.powerup();
    if (this.state === 'playing' || this.state === 'paused') {
      if (!this.ultraActive()) for (const pet of code.pets) if (!this.partners.some(pt => pt.kind === pet)) this.partners.push(new Partner(pet, this.player));
      this.banner(fresh ? 'SECRET CODE!' : 'SECRET CODE (again)!', `${code.title} — your pet${code.pets.length > 1 ? 's' : ''} forever`, '#ff5a6a');
    } else if (this.state === 'title') this.showTitle();
    return { ok: true, title: code.title, fresh };
  },

  showCodeResult(r) {
    const msg = $('codeMsg');
    msg.className = r.ok ? 'ok' : 'bad';
    msg.textContent = r.msg ? r.msg : !r.ok ? "That code doesn't work." : r.fresh ? `Unlocked ${r.title}!` : `You already have ${r.title}.`;
  },

  typeSecret(key) {
    if (!key || key.length !== 1) return;
    this.secretBuf = (this.secretBuf + key.toUpperCase()).slice(-12);
    for (const c of SECRET_CODES) {
      if (this.secretBuf.length >= c.len && this.findCode(this.secretBuf.slice(-c.len)) === c) {
        this.secretBuf = '';
        Sfx.init();
        return this.unlockCode(c);
      }
    }
  },

  // The RINKGAMEZ code: every power and every pet, all at max level. Also lets Ultra Pip be woken.
  maxEverything() {
    const d = Save.data;
    Object.assign(d, { freezeWebs: true, hasBlowgun: true, hasSmoke: true, hasFire: true, hasStaff: true,
      frostLevel: MAX_LEVEL, ninjaLevel: MAX_LEVEL, fireLevel: MAX_LEVEL, staffLevel: MAX_LEVEL });
    for (const pet of Object.keys(PET_INFO)) if (pet !== 'ultra') { d[pet] = true; d[pet + 'Level'] = MAX_LEVEL; }
    // Boss wins high enough that every unlock counts as earned (300 Frostbeak wins = Ultra Pip can wake).
    d.frostWins = Math.max(d.frostWins, ULTRA_WINS);
    for (const k of ['frogWins', 'fireWins', 'zombieWins', 'crabWins', 'frostwingWins', 'yetiWins', 'walrusWins', 'santaWins']) d[k] = Math.max(d[k] || 0, 2);
    Save.write();
    Sfx.powerup();
    if (this.state === 'playing' || this.state === 'paused') {
      Object.assign(this.run, { freezeWebs: true, hasBlowgun: true, hasSmoke: true, hasFire: true, hasStaff: true,
        frostLevel: MAX_LEVEL, ninjaLevel: MAX_LEVEL, fireLevel: MAX_LEVEL, staffLevel: MAX_LEVEL });
      this.partners = []; this.addPets();
      this.banner('R INK GAMEZ!', `Every power and every pet — all at +${MAX_LEVEL}, forever`, '#b6ff3a');
    } else if (this.state === 'title') this.showTitle();
    return { ok: true, msg: `R INK GAMEZ! Every power and pet unlocked at +${MAX_LEVEL}.` };
  },

  // Arctic rewards: +n to every power and pet you own (or Freeze Webs if you have nothing yet).
  boostAll(n) {
    const d = Save.data;
    let any = false;
    const bump = k => { d[k] = Math.min(MAX_LEVEL, (d[k] || 0) + n); any = true; };
    if (d.freezeWebs) bump('frostLevel');
    if (d.hasBlowgun) bump('ninjaLevel');
    if (d.hasFire) bump('fireLevel');
    if (d.hasStaff) bump('staffLevel');
    for (const pet of Object.keys(PET_INFO)) if (d[pet]) bump(pet + 'Level');
    if (!any) d.freezeWebs = true;
    return any;
  },

  // Unlocks a pet after enough wins against its boss; every win after that levels the pet up (max +50).
  petReward(pet, wins, needed, title, sub, color) {
    const d = Save.data, key = pet + 'Level';
    if (d[pet]) {
      d[key] = Math.min(MAX_LEVEL, (d[key] || 0) + 1);
      const name = PET_INFO[pet].name.toUpperCase();
      this.banner(`${name} LEVELED UP TO +${d[key]}!`, `${PET_INFO[pet].name} attacks faster and hits harder — forever`, color);
    } else if (wins >= needed) {
      d[pet] = true;
      if (!this.ultraActive()) this.partners.push(new Partner(pet, this.player));
      this.banner(title, sub, color);
    }
  },

  // ---------- main update ----------
  update(dt) {
    if (this.gauntlet && Input.hit('Escape')) { this.exitGauntlet(); return; }
    if (Input.hit('Escape', 'KeyP')) { this.pause(); return; }
    if (Input.hit('KeyM')) { Sfx.muted = !Sfx.muted; this.showToast(Sfx.muted ? 'Sound off' : 'Sound on'); }

    const p = this.player;
    p.update(dt, this);
    if (this.state !== 'playing') return;

    for (const pt of this.partners) pt.update(dt, this);
    for (const e of this.enemies) e.update(dt, this);
    if (this.boss) {
      this.boss.update(dt, this);
      if (this.boss.gone) {
        this.burst(this.boss.cx, this.boss.cy, 30, ['#fff', C.teal, C.purpleLight], 260);
        this.boss = null;
      }
    }
    for (const pr of this.projectiles) pr.update(dt, this);
    if (this.state !== 'playing') return;

    for (const pa of this.particles) { pa.vy += pa.g * dt; pa.x += pa.vx * dt; pa.y += pa.vy * dt; pa.life -= dt; }
    for (const pu of this.popups) { pu.y -= 40 * dt; pu.t -= dt; }
    for (const t of this.iceTrails) t.life -= dt;
    for (const z of this.zaps) z.life -= dt;
    this.zaps = this.zaps.filter(z => z.life > 0);
    for (const a of this.allies) a.update(dt, this);
    this.allies = this.allies.filter(a => a.life > 0);
    if (this.fizz && (this.fizz.t -= dt) <= 0) this.fizz = null;
    if (this.toast && (this.toast.t -= dt) <= 0) this.toast = null;
    if (this.banners.length && (this.banners[0].t -= dt) <= 0) this.banners.shift();
    this.flash = Math.max(0, (this.flash || 0) - dt * 1.2);
    this.shake = Math.max(0, this.shake - dt * 30);

    for (const tk of this.level.tokens) {
      if (!tk.taken && circleRect(tk.x, tk.y, tk.r, p)) this.collectToken(tk);
    }

    if (this.loot) {
      const l = this.loot;
      l.t += dt;
      if (l.t > 1.2) {
        const dx = p.cx - l.x, dy = p.cy - l.y, d = Math.hypot(dx, dy) || 1;
        const s = Math.min(d, (300 + l.t * 500) * dt);
        l.x += dx / d * s; l.y += dy / d * s;
      }
      if (Math.hypot(p.cx - l.x, p.cy - l.y) < 34) { this.loot = null; this.collectLoot(l.kind); }
    }

    for (const a of this.level.arenas) {
      if (!a.started && p.x > a.x + 180 && p.x < a.x + a.w) this.startBoss(a);
    }
    if (this.gauntlet && !this.boss && !this.loot && !this.arena) {
      this.nextRoundT -= dt;
      if (this.nextRoundT <= 0) {
        const A = this.level.arenas[0];
        A.done = false;
        if (p.x < A.x + 40 || p.x > A.x + A.w - 40) { p.x = A.x + 120; p.y = A.roofY - p.h; p.vx = p.vy = 0; p.rope = null; p.cling = 0; }
        this.startBoss(A);
        this.nextRoundT = 0.8;
      }
    }
    // During the Venomtoe fight there's always a cure token somewhere in the arena.
    if (this.arena && this.boss && this.boss.kind === 'frog' && !this.boss.defeated) {
      this.arenaTokenT -= dt;
      if (this.arenaTokenT <= 0 && !this.level.tokens.some(t => !t.taken && t.arena)) {
        const A = this.arena;
        const spot = Math.random() < 0.5
          ? { x: A.x + rand(80, A.w - 80), y: A.roofY - 40 }
          : (b => ({ x: b.x + b.w / 2, y: b.y - 30 }))(pick(A.beams));
        this.level.addToken(spot.x, spot.y, { arena: true });
        this.arenaTokenT = 4;
      }
    }

    this.maxX = Math.max(this.maxX, p.x);

    // camera
    let tx = p.cx - VIEW_W * 0.4 + clamp(p.vx * 0.3, -200, 260);
    let ty = p.cy - VIEW_H * 0.55;
    if (this.arena) {
      tx = clamp(tx, this.arena.x - 40, this.arena.x + this.arena.totalW - VIEW_W + 40);
      ty = this.arena.roofY - 600;
    }
    ty = Math.min(ty, STREET_Y + 40 - VIEW_H);
    this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 5);
    this.cam.y += (ty - this.cam.y) * Math.min(1, dt * 4);

    this.level.generate(this.cam.x + VIEW_W + 1600);
    const minX = this.cam.x - 1400;
    this.level.cull(minX);

    this.enemies = this.enemies.filter(e => !e.dead && e.x + e.w > minX);
    this.projectiles = this.projectiles.filter(pr => !pr.dead);
    this.particles = this.particles.filter(pa => pa.life > 0);
    this.popups = this.popups.filter(pu => pu.t > 0);
    this.iceTrails = this.iceTrails.filter(t => t.life > 0);
    if (this.particles.length > 900) this.particles.splice(0, this.particles.length - 900);
  },
};

if (typeof window !== 'undefined' && !window.__SILKLINE_TEST__) window.addEventListener('load', () => game.init());
