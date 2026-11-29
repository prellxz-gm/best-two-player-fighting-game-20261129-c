// Core engine: fixed 60fps step, combat, rounds, HUD, screens.
// No network, no audio. Pure canvas 2D. Deterministic step() so scripted
// matches can run the same code headlessly.

const W = 1280, H = 720, GROUND = 600;
const ROUND_TIME = 3600; // 60 seconds at 60fps
const KO_PAUSE = 150;    // frames the KO banner stays up
const INTRO_LEN = 90;    // frames of ROUND N + FIGHT!

function makeFighter(def, x, facing) {
  return {
    def, x, y: 0, vy: 0, facing,
    hp: def.hp, meter: 0, wins: 0,
    state: 'idle', frame: 0, move: null, moveKey: null,
    moveHitDone: false, moveHitsLanded: 0, armorUsed: false, pendingHit: false, pendingMove: null,
    stunLen: 0, bobPhase: Math.random() * 6
  };
}

const Game = {
  scene: 'select',       // select | fight | moves
  phase: 'intro',        // intro | fight | ko | timeout | matchend
  round: 1,
  timer: ROUND_TIME,
  frame: 0,
  phaseFrame: 0,
  hitstop: 0,
  shake: 0,
  sparks: [],
  floats: [],
  fighters: [],
  winner: null,
  lastEvent: '',

  init() {
    this.fighters = [
      makeFighter(FIGHTERS.SABLE, 440, 1),
      makeFighter(FIGHTERS.ORIN, 840, -1)
    ];
    this.scene = 'select';
    this.phase = 'intro';
    this.round = 1;
    this.timer = ROUND_TIME;
    this.frame = 0;
    this.phaseFrame = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.sparks = [];
    this.floats = [];
    this.winner = null;
  },

  startMatch() {
    this.fighters[0].wins = 0;
    this.fighters[1].wins = 0;
    this.fighters[0].meter = 0;
    this.fighters[1].meter = 0;
    this.round = 1;
    this.resetRound();
    this.scene = 'fight';
    this.phase = 'intro';
    this.phaseFrame = 0;
  },

  resetRound() {
    const a = this.fighters[0], b = this.fighters[1];
    a.x = 440; b.x = 840;
    a.y = 0; b.y = 0; a.vy = 0; b.vy = 0;
    a.facing = 1; b.facing = -1;
    a.hp = a.def.hp; b.hp = b.def.hp;
    a.state = 'idle'; b.state = 'idle';
    a.frame = 0; b.frame = 0;
    a.move = null; b.move = null;
    a.pendingMove = null; b.pendingMove = null;
    a.armorUsed = false; b.armorUsed = false;
    this.timer = ROUND_TIME;
    this.hitstop = 0;
    this.shake = 0;
    this.sparks = [];
    this.floats = [];
    this.winner = null;
    this.phase = 'intro';
    this.phaseFrame = 0;
  },

  // One fixed frame. Inputs come from Input.read (live keys or virtual).
  step() {
    this.frame++;
    this.updateParticles();

    if (this.scene === 'select' || this.scene === 'moves') {
      this.handleMenuKeys();
      return;
    }

    // Fight scene.
    if (this.phase === 'intro') {
      this.phaseFrame++;
      if (this.phaseFrame >= INTRO_LEN) { this.phase = 'fight'; this.phaseFrame = 0; }
      return;
    }
    if (this.phase === 'ko' || this.phase === 'timeout') {
      this.phaseFrame++;
      if (this.phaseFrame >= KO_PAUSE) this.advanceAfterRound();
      return;
    }
    if (this.phase === 'matchend') {
      if (Input.pressed('Enter')) { this.scene = 'select'; this.init(); }
      return;
    }
    if (this.phase !== 'fight') return;

    if (this.hitstop > 0) { this.hitstop--; Input.endFrame(); return; }

    // Timer.
    this.timer--;
    if (this.timer <= 0) { this.resolveTimeout(); Input.endFrame(); return; }

    const p1 = Input.read(0), p2 = Input.read(1);
    this.updateFighter(0, p1);
    this.updateFighter(1, p2);
    // Hits resolve after BOTH fighters moved this frame, so simultaneous
    // attacks trade instead of player 1 always winning the frame.
    this.resolvePendingHits();
    this.separate();
    if (this.shake > 0) this.shake = Math.max(0, this.shake - 0.6);
    Input.endFrame();
  },

  handleMenuKeys() {
    if (this.scene === 'select') {
      if (Input.pressed('Enter')) this.startMatch();
      else if (Input.pressed('KeyM')) this.scene = 'moves';
    } else if (this.scene === 'moves') {
      if (Input.pressed('KeyM') || Input.pressed('Escape') || Input.pressed('Enter')) this.scene = 'select';
    }
    Input.endFrame();
  },

  updateFighter(i, inp) {
    const f = this.fighters[i];
    const foe = this.fighters[1 - i];
    f.frame++;

    // Face the foe while grounded and free.
    if (f.y === 0 && (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block')) {
      f.facing = foe.x >= f.x ? 1 : -1;
    }

    switch (f.state) {
      case 'ko':
        return;
      case 'stunned':
        if (f.frame >= f.stunLen) { f.state = 'idle'; f.frame = 0; }
        return;
      case 'hitstun':
      case 'blockstun':
        if (f.frame >= f.stunLen) { f.state = 'idle'; f.frame = 0; }
        this.applyPhysics(f);
        return;
      case 'attack':
      case 'parry': {
        const m = f.move;
        const total = m.startup + m.active + m.recovery;
        // Forward lunge during startup.
        if (f.frame <= m.startup && m.lunge) f.x += f.facing * (m.lunge / m.startup);
        // Dash-through: SABLE passes through the foe during the dash.
        if (m.dashThrough && f.frame <= m.startup) f.x += f.facing * 6;
        // Active frames: mark the hit; it resolves after both fighters moved.
        if (f.frame >= m.startup && f.frame < m.startup + m.active) {
          if (m.parry) {
            // Parry stance: the window itself is the active part.
          } else if (m.multi) {
            if ((f.frame - m.startup) % 6 === 0 && f.moveHitsLanded < m.hits) { f.pendingHit = true; f.pendingMove = m; }
          } else if (!f.moveHitDone) {
            f.pendingHit = true;
            f.pendingMove = m;
            f.moveHitDone = true;
          }
        }
        if (f.frame >= total) { f.state = 'idle'; f.frame = 0; f.move = null; }
        this.applyPhysics(f);
        return;
      }
      case 'jump':
        this.applyPhysics(f);
        if (f.y === 0) { f.state = 'idle'; f.frame = 0; }
        return;
      default:
        break;
    }

    // Free states: idle / walk / crouch / block.
    const toward = foe.x > f.x ? 1 : -1;
    const away = -toward;
    const wantLeft = inp.left, wantRight = inp.right;
    const moving = (wantLeft && f.facing === -1) || (wantRight && f.facing === 1);
    const backing = (wantLeft && f.facing === 1) || (wantRight && f.facing === -1);
    const wantBlock = backing || inp.down;

    if (inp.up && f.y === 0) {
      f.state = 'jump'; f.vy = f.def.jumpV; f.frame = 0;
      this.applyPhysics(f);
      return;
    }
    if (wantBlock && f.y === 0) {
      f.state = 'block'; f.frame = 0;
    } else if (moving && f.y === 0) {
      f.state = 'walk'; f.frame = 0;
      f.x += (wantRight ? 1 : -1) * f.def.walk;
    } else if (inp.down && f.y === 0) {
      f.state = 'crouch'; f.frame = 0;
    } else if (f.y === 0) {
      f.state = 'idle'; f.frame = 0;
    }

    // Attacks (edge-triggered).
    if (inp.qEdge) this.startAttack(f, 'quick');
    else if (inp.hEdge) this.startAttack(f, 'heavy');
    else if (inp.sEdge) {
      if (f.meter >= 100) this.startAttack(f, 'super');
      else this.startAttack(f, 'special');
    }

    this.applyPhysics(f);
  },

  applyPhysics(f) {
    if (f.y > 0 || f.vy !== 0) {
      f.vy += 0.8;
      f.y += f.vy;
      if (f.y >= 0) { f.y = 0; f.vy = 0; }
    }
    if (f.x < 70) f.x = 70;
    if (f.x > 1210) f.x = 1210;
  },

  separate() {
    const a = this.fighters[0], b = this.fighters[1];
    const minGap = (a.def.width + b.def.width) / 2 - 2;
    const dx = b.x - a.x;
    if (Math.abs(dx) < minGap && a.y === 0 && b.y === 0) {
      const dashing = (f) => f.state === 'attack' && f.move && f.move.dashThrough && f.frame <= f.move.startup;
      if (dashing(a) || dashing(b)) return; // dash passes through
      const push = (minGap - Math.abs(dx)) / 2;
      const s = dx >= 0 ? 1 : -1;
      a.x -= push * s;
      b.x += push * s;
      if (a.x < 70) a.x = 70;
      if (b.x > 1210) b.x = 1210;
    }
  },

  // Resolve hits marked this frame, in player order. A pending hit still
  // lands even if its owner was hit first this frame (a trade), unless the
  // round already ended (phase left 'fight').
  resolvePendingHits() {
    for (let i = 0; i < 2; i++) {
      const f = this.fighters[i];
      if (!f.pendingHit) continue;
      f.pendingHit = false;
      const m = f.pendingMove;
      f.pendingMove = null;
      if (this.phase !== 'fight' || !m) continue;
      this.tryHit(f, this.fighters[1 - i], m);
    }
  },

  startAttack(f, key) {
    const m = f.def.moves[key];
    if (!m) return;
    if (key === 'super') f.meter = 0;
    f.moveKey = key;
    f.move = m;
    f.state = m.parry ? 'parry' : 'attack';
    f.frame = 0;
    f.moveHitDone = false;
    f.moveHitsLanded = 0;
    f.armorUsed = false;
    f.pendingHit = false;
    f.pendingMove = null;
  },

  gapBetween(att, def) {
    return Math.abs(att.x - def.x) - (att.def.width + def.def.width) / 2;
  },

  tryHit(att, def, m) {
    if (def.state === 'ko') return;
    if (this.gapBetween(att, def) > m.range) return; // whiffed: out of reach

    // Parry: timed window, strikes only (supers break it).
    if (def.state === 'parry' && def.move && def.frame >= def.move.startup && def.frame < def.move.startup + def.move.window) {
      if (att.moveKey === 'super') {
        // Super smashes through a parry.
      } else {
        this.onParry(att, def);
        return;
      }
    }

    // Armour: ORIN's Shield Bash absorbs one hit during startup/active.
    if (def.state === 'attack' && def.move && def.move.armor && !def.armorUsed && def.frame < def.move.startup + def.move.active) {
      def.armorUsed = true;
      this.addFloat(def.x, 600 - def.def.height - 30, 'ARMOUR', '#ffd98a');
      this.burst(def.x, 600 - def.def.height * 0.6, '#ffd98a', 8);
      this.hitstop = 3;
      return;
    }

    // Blocking = holding away from the attacker (state 'block' is set only
    // when holding away/down) or crouching, while grounded.
    const isBlocking = (def.state === 'block' || def.state === 'crouch') && def.y === 0;

    if (isBlocking) {
      const chip = Math.max(1, Math.ceil(m.dmg * 0.1));
      def.hp = Math.max(0, def.hp - chip);
      def.state = 'blockstun';
      def.frame = 0;
      def.move = null;
      def.stunLen = m.blockstun;
      def.x += (def.x >= att.x ? 1 : -1) * 4;
      att.meter = Math.min(100, att.meter + m.meter * 0.5);
      def.meter = Math.min(100, def.meter + chip);
      this.burst(att.x + att.facing * (m.range * 0.7), 600 - 90, '#9fd8ff', 6);
      this.addFloat(def.x, 600 - def.def.height - 24, '-' + chip + ' CHIP', '#9fd8ff');
      this.hitstop = 2;
      if (def.hp <= 0) this.onKO(att, def);
      return;
    }

    // Clean hit.
    def.hp = Math.max(0, def.hp - m.dmg);
    def.state = 'hitstun';
    def.frame = 0;
    def.move = null;
    def.stunLen = m.hitstun;
    def.x += (def.x >= att.x ? 1 : -1) * (m.dmg >= 9 ? 10 : 5);
    att.meter = Math.min(100, att.meter + m.meter);
    def.meter = Math.min(100, def.meter + m.dmg * 0.8);
    if (m.multi) att.moveHitsLanded++;
    this.hitstop = m.dmg >= 18 ? 10 : m.dmg >= 9 ? 7 : 4;
    if (m.dmg >= 9 || att.moveKey === 'super') this.shake = m.dmg >= 18 ? 10 : 6;
    const hx = def.x - (def.x >= att.x ? 1 : -1) * 20;
    this.burst(hx, 600 - def.def.height * 0.62, att.moveKey === 'super' ? '#ffe066' : '#ffffff', m.dmg >= 9 ? 16 : 10);
    if (m.shockwave) this.ring(def.x, 600);
    this.addFloat(def.x, 600 - def.def.height - 24, '-' + m.dmg, att.moveKey === 'super' ? '#ffe066' : '#ffffff');
    if (def.hp <= 0) this.onKO(att, def);
  },

  onParry(att, def) {
    att.state = 'stunned';
    att.frame = 0;
    att.stunLen = 40;
    att.move = null;
    def.state = 'idle';
    def.frame = 0;
    def.move = null;
    def.meter = Math.min(100, def.meter + 25);
    this.hitstop = 8;
    this.burst(att.x, 600 - att.def.height * 0.6, '#ffe066', 18);
    this.addFloat(def.x, 600 - def.def.height - 40, 'PARRY!', '#ffe066');
    this.lastEvent = 'parry';
  },

  onKO(att, def) {
    def.state = 'ko';
    def.frame = 0;
    att.wins++;
    this.winner = att;
    this.phase = 'ko';
    this.phaseFrame = 0;
    this.shake = 12;
    this.burst(def.x, 600 - 80, '#ffffff', 24);
    this.lastEvent = 'ko';
  },

  resolveTimeout() {
    const a = this.fighters[0], b = this.fighters[1];
    this.phase = 'timeout';
    this.phaseFrame = 0;
    if (a.hp === b.hp) {
      this.winner = null; // draw: round replayed, no pip
      this.lastEvent = 'draw';
    } else {
      this.winner = a.hp > b.hp ? a : b;
      this.winner.wins++;
      this.lastEvent = 'timeout';
    }
  },

  advanceAfterRound() {
    if (this.winner && this.winner.wins >= 2) {
      this.phase = 'matchend';
      this.phaseFrame = 0;
      return;
    }
    if (this.phase === 'timeout' && !this.winner) {
      // Draw round: replay the same round number.
      this.resetRound();
      return;
    }
    this.round++;
    this.resetRound();
  },

  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 5;
      this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 14 + Math.random() * 10, max: 24, color, size: 2 + Math.random() * 3 });
    }
  },

  ring(x, y) {
    this.sparks.push({ x, y: y - 6, vx: 0, vy: 0, life: 20, max: 20, color: '#ffe066', size: 6, ring: true });
  },

  addFloat(x, y, text, color) {
    this.floats.push({ x, y, text, color, life: 45 });
  },

  updateParticles() {
    for (const s of this.sparks) {
      s.x += s.vx; s.y += s.vy; s.vy += 0.25; s.life--;
      if (s.ring) s.size += 6;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const fl of this.floats) { fl.y -= 1; fl.life--; }
    this.floats = this.floats.filter((fl) => fl.life > 0);
  }
};
