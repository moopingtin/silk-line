'use strict';
// Permanent save data: high score, lifetime boss wins, unlocked partners.

const Save = {
  KEY: 'silkline.save',
  // Everything won from bosses lives here and carries over to every run.
  data: {
    highScore: 0, lastWorld: 'city', frostWins: 0, frogWins: 0, pip: false, dart: false,
    freezeWebs: false, frostLevel: 0, hasBlowgun: false, hasSmoke: false, ninjaLevel: 0,
    fireWins: 0, zombieWins: 0, hasFire: false, fireLevel: 0, shadow: false, shadowLevel: 0,
    cinder: false, pipLevel: 0, dartLevel: 0, cinderLevel: 0,
    frostwingWins: 0, yetiWins: 0, walrusWins: 0, santaWins: 0,
    flurry: false, flurryLevel: 0, yuki: false, yukiLevel: 0, tusky: false, tuskyLevel: 0,
    jolly: false, jollyLevel: 0, samurai: false, samuraiLevel: 0, angel: false, angelLevel: 0, ultraOn: false, gauntletBest: {},
    crabWins: 0, sparky: false, sparkyLevel: 0, hasStaff: false, staffLevel: 0,
  },

  load() {
    try {
      const s = JSON.parse(localStorage.getItem(this.KEY));
      if (s && typeof s === 'object') Object.assign(this.data, s);
    } catch (e) { /* storage unavailable — play without saving */ }
  },

  write() {
    try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ }
  },
};
