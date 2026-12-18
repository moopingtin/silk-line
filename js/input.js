'use strict';
// Keyboard + mouse state. `pressed` / *Pressed flags last for one physics step.

// True while the player is typing into a text box (like the secret code box).
function isTyping(e) { const t = e.target; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'); }

const Input = {
  keys: new Set(),
  pressed: new Set(),
  mouse: { x: VIEW_W / 2, y: VIEW_H / 2, inside: false, left: false, right: false, leftPressed: false, rightPressed: false },

  init(canvas) {
    const block = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    window.addEventListener('keydown', e => {
      if (isTyping(e)) return; // typing in the secret code box isn't playing
      if (block.includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      Sfx.init();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.left = this.mouse.right = false;
    });

    const toLocal = e => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * VIEW_W / r.width;
      this.mouse.y = (e.clientY - r.top) * VIEW_H / r.height;
    };
    canvas.addEventListener('mousemove', e => { toLocal(e); this.mouse.inside = true; });
    canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    canvas.addEventListener('mousedown', e => {
      toLocal(e);
      this.mouse.inside = true;
      Sfx.init();
      if (e.button === 0) { this.mouse.left = true; this.mouse.leftPressed = true; }
      if (e.button === 2) { this.mouse.right = true; this.mouse.rightPressed = true; }
      e.preventDefault();
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  },

  down(...codes) { return codes.some(c => this.keys.has(c)); },
  hit(...codes) { return codes.some(c => this.pressed.has(c)); },
  endFrame() {
    this.pressed.clear();
    this.mouse.leftPressed = false;
    this.mouse.rightPressed = false;
  },
};
