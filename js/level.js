'use strict';
// Procedural, endless skyline: buildings, swing beams, tokens, enemy spawns, boss arenas.

class Level {
  constructor(world = 'city', gauntlet = null) {
    this.world = world;
    // In a gauntlet there is just one arena, and only the chosen boss.
    this.gauntlet = gauntlet;
    this.order = gauntlet ? [gauntlet] : WORLDS[world].bosses;
    this.buildings = [];
    this.beams = [];
    this.tokens = [];
    this.arenas = [];
    this.seed = 1;
    this.lastTop = 700;
    // The rooftop you start on: a water tank in the City, Pip's Home in the Arctic, bare in the secret world.
    this.addBuilding(-600, 1000, 700, { deco: { city: 'tank', arctic: 'home', secret: null }[world] });
    this.genX = 400;
    // ?quickboss in the URL puts the first boss right at the start (handy for testing)
    const quick = typeof location !== 'undefined' && /quickboss/.test(location.search);
    this.nextBossX = gauntlet ? 400 : quick ? 2500 : BOSS_INTERVAL;
    this.bossCount = 0;
    // ?boss=fire (or frost / frog / fire / zombie / crab) picks which boss comes first
    const m = typeof location !== 'undefined' && /boss=(\w+)/.exec(location.search);
    if (m && this.order.includes(m[1])) this.bossCount = this.order.indexOf(m[1]);
  }

  addBuilding(x, w, top, opts = {}) {
    const b = {
      x, y: top, w, h: STREET_Y + 400 - top, seed: this.seed++,
      deco: opts.deco !== undefined ? opts.deco : (Math.random() < 0.35 ? pick(['tank', 'antenna', 'vents']) : null),
      arena: !!opts.arena,
    };
    this.buildings.push(b);
    return b;
  }

  addBeam(x, y, w) {
    const b = { x, y, w, h: 14 };
    this.beams.push(b);
    return b;
  }

  addToken(x, y, extra = {}) {
    const t = Object.assign({ x, y, r: 14, t: Math.random() * 6, taken: false }, extra);
    this.tokens.push(t);
    return t;
  }

  difficulty() { return clamp(this.genX / 40000, 0, 1); }

  generate(untilX) {
    while (this.genX < untilX) {
      if (this.gauntlet && this.arenas.length) return; // nothing beyond the gauntlet arena
      if (this.genX + 500 >= this.nextBossX) this.makeArena();
      else this.makeChunk();
    }
  }

  makeChunk() {
    const d = this.difficulty();
    const gap = rand(90, 170 + 190 * d);
    const w = rand(200, 440);
    let top = clamp(this.lastTop + rand(-200, 200), 380, 820);
    if (Math.random() < 0.12) top = rand(250, 330); // the occasional tall tower
    const x = this.genX + gap;
    const prevTop = this.lastTop;

    // A girder hanging over every gap so there is always something to swing from.
    const beamY = clamp(Math.min(prevTop, top) - rand(210, 320), 60, 620);
    this.addBeam(this.genX + gap / 2 - rand(60, 100), beamY, rand(130, 200));

    const b = this.addBuilding(x, w, top);
    if (w > 320 && Math.random() < 0.5) this.addBeam(x + w * rand(0.3, 0.6), top - rand(240, 330), rand(110, 170));

    // Tokens: an arc over the gap, or a line along the roof.
    if (Math.random() < 0.65) {
      const n = randInt(3, 5);
      for (let i = 0; i < n; i++) {
        const f = (i + 1) / (n + 1);
        this.addToken(this.genX - 40 + (gap + 80) * f, Math.min(prevTop, top) - 90 - Math.sin(f * Math.PI) * 90);
      }
    } else if (w > 240) {
      for (let i = 0; i < 3; i++) this.addToken(x + w * (0.3 + i * 0.2), top - 40);
    }

    // Enemies (none right at the start).
    if (this.genX > 1500 && typeof game !== 'undefined') {
      const arctic = this.world === 'arctic', secret = this.world === 'secret';
      // The Secret World's villains are black cubes with one eye.
      if (w > 240 && Math.random() < 0.35 + 0.35 * d) game.enemies.push(secret ? new CubeWalker(b) : arctic ? new PolarBear(b) : new Thug(b));
      if (Math.random() < 0.18 + 0.4 * d) {
        const fy = top - rand(150, 250);
        game.enemies.push(secret ? new CubeFloater(x + w / 2 - 15, fy) : arctic ? new ArcticFox(b) : new Drone(x + w / 2 - 20, fy));
      }
    }

    this.genX = x + w;
    this.lastTop = top;
  }

  makeArena() {
    const gap = 160;
    const x = this.genX + gap;
    const roofY = 720, w = 1300, towerW = 260, towerTop = 300;
    this.addBeam(this.genX + gap / 2 - 80, Math.min(this.lastTop, roofY) - 260, 170);
    const roof = this.addBuilding(x, w, roofY, { deco: null, arena: true });
    this.addBuilding(x + w, towerW, towerTop, { deco: 'antenna' });
    const beams = [
      this.addBeam(x + 220, roofY - 290, 170),
      this.addBeam(x + 565, roofY - 345, 180),
      this.addBeam(x + 910, roofY - 290, 170),
    ];
    const kind = this.order[this.bossCount % this.order.length];
    this.arenas.push({ x, w, roofY, roof, beams, towerX: x + w, towerW, towerTop, totalW: w + towerW, kind, started: false, done: false });
    this.bossCount++;
    this.nextBossX += BOSS_INTERVAL;
    this.genX = x + w + towerW;
    this.lastTop = towerTop + 80;
  }

  // Step along a ray; return the first point inside a beam or building.
  raycast(ox, oy, dx, dy, maxD) {
    for (let d = 20; d <= maxD; d += 7) {
      const px = ox + dx * d, py = oy + dy * d;
      if (py > STREET_Y) return null;
      for (const b of this.beams) if (pointIn(px, py, b)) return { x: px, y: py };
      for (const b of this.buildings) if (pointIn(px, py, b)) return { x: px - dx * 3, y: py - dy * 3 };
    }
    return null;
  }

  cull(minX) {
    this.buildings = this.buildings.filter(b => b.x + b.w > minX);
    this.beams = this.beams.filter(b => b.x + b.w > minX);
    this.tokens = this.tokens.filter(t => !t.taken && t.x > minX);
    this.arenas = this.arenas.filter(a => a.x + a.totalW > minX);
  }
}
