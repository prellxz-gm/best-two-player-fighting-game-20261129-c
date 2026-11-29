// Keyboard input for both players, plus virtual input injection used by the
// scripted-match self tests (no real keys needed there).
//
// P1: A/D move, W jump, S block/crouch, F quick, G heavy, H special/super.
// P2: ArrowLeft/Right move, ArrowUp jump, ArrowDown block/crouch,
//     Comma quick, Period heavy, Slash special/super.

const Input = {
  keys: {},          // physical key state, by KeyboardEvent.code
  prev: {},         // previous-frame key state (edge detection)
  virtual: null,    // { p1: {...}, p2: {...} } injected by scripted tests; null = live keys

  attach() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      this.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });
  },

  // Call once per frame after the game step, so edge triggers fire once.
  endFrame() {
    this.prev = Object.assign({}, this.keys);
  },

  down(code) {
    return !!this.keys[code];
  },

  pressed(code) {
    return !!this.keys[code] && !this.prev[code];
  },

  // Read the logical input of one player for this frame.
  // Returns { left, right, up, down, quick, heavy, special }.
  read(player) {
    if (this.virtual) {
      const v = player === 0 ? this.virtual.p1 : this.virtual.p2;
      return {
        left: !!v.left, right: !!v.right, up: !!v.up, down: !!v.down,
        quick: !!v.quick, heavy: !!v.heavy, special: !!v.special,
        qEdge: !!v.quick && !v._pq, hEdge: !!v.heavy && !v._ph, sEdge: !!v.special && !v._ps
      };
    }
    if (player === 0) {
      return {
        left: this.down('KeyA'), right: this.down('KeyD'),
        up: this.down('KeyW'), down: this.down('KeyS'),
        quick: this.down('KeyF'), heavy: this.down('KeyG'), special: this.down('KeyH'),
        qEdge: this.pressed('KeyF'), hEdge: this.pressed('KeyG'), sEdge: this.pressed('KeyH')
      };
    }
    return {
      left: this.down('ArrowLeft'), right: this.down('ArrowRight'),
      up: this.down('ArrowUp'), down: this.down('ArrowDown'),
      quick: this.down('Comma'), heavy: this.down('Period'), special: this.down('Slash'),
      qEdge: this.pressed('Comma'), hEdge: this.pressed('Period'), sEdge: this.pressed('Slash')
    };
  }
};

// A tiny bot used by the scripted matches. mode: 'aggro' | 'idle' | 'blocker'.
// Returns a virtual input object for one fighter, given the game and the
// fighter's index. Deterministic: no randomness.
function botInput(game, me, mode) {
  const foe = game.fighters[1 - me];
  const self = game.fighters[me];
  const out = { left: false, right: false, up: false, down: false, quick: false, heavy: false, special: false, _pq: false, _ph: false, _ps: false };
  if (mode === 'idle') return out;
  if (mode === 'blocker') { out.down = true; return out; }
  if (game.phase !== 'fight' || self.state === 'ko') return out;

  const gap = Math.abs(foe.x - self.x) - (self.def.width + foe.def.width) / 2;
  const toward = foe.x > self.x ? 'right' : 'left';

  if (self.state === 'idle' || self.state === 'walk' || self.state === 'crouch') {
    // Super the moment the meter is full and the foe is in range.
    if (self.meter >= 100 && gap < self.def.moves.super.range + 40) {
      out.special = true;
      return out;
    }
    // ORIN parries when the foe is mid-attack and close.
    if (self.def.id === 'ORIN' && foe.state === 'attack' && gap < 150 && game.frame % 3 === 0) {
      out.special = true;
      return out;
    }
    if (gap > self.def.moves.quick.range) {
      out[toward] = true;
      // SABLE closes distance with its dash-cross from mid range.
      if (self.def.id === 'SABLE' && gap < 260 && gap > 120 && game.frame % 47 === 0) out.special = true;
    } else {
      // In range: mix quick and heavy, heavy when the foe is recovering.
      if (foe.state === 'hitstun' || foe.state === 'stunned') { out.heavy = true; return out; }
      if (game.frame % 5 < 3) out.quick = true;
      else out.heavy = true;
    }
  }
  return out;
}
