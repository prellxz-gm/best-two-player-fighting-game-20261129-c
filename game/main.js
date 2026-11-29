// Bootstrap: canvas loop, screenshot presets (?shot=) and scripted-match
// self tests (?autotest=A|B|C|D). The game itself needs no network.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

Input.attach();
Game.init();
window.__game = Game;

function loop() {
  if (!window.__autotestDone) {
    Game.step();
    render(ctx, Game);
  }
  requestAnimationFrame(loop);
}

function presetShot(shot) {
  const g = Game;
  if (shot === 'select') {
    g.scene = 'select';
  } else if (shot === 'moves') {
    g.scene = 'moves';
  } else if (shot === 'fight') {
    g.startMatch();
    g.phase = 'fight';
    g.phaseFrame = 0;
    const a = g.fighters[0], b = g.fighters[1];
    a.x = 520; b.x = 700;
    a.hp = 62; b.hp = 71;
    a.meter = 64; b.meter = 82;
    g.timer = 42 * 60;
    // Mid-swing: SABLE's quick slash active, ORIN flashing a parry.
    a.state = 'attack'; a.moveKey = 'quick'; a.move = a.def.moves.quick; a.frame = 6; a.moveHitDone = true;
    b.state = 'parry'; b.moveKey = 'special'; b.move = b.def.moves.special; b.frame = 4;
    g.burst(610, 600 - 95, '#ffffff', 14);
    g.burst(660, 600 - 95, '#ffe066', 10);
    g.addFloat(610, 600 - 170, 'PARRY!', '#ffe066');
    g.hitstop = 0;
  } else if (shot === 'ko') {
    g.startMatch();
    g.phase = 'ko';
    g.phaseFrame = 40;
    const a = g.fighters[0], b = g.fighters[1];
    a.x = 560; b.x = 720;
    a.hp = 34; b.hp = 0;
    a.meter = 100; b.meter = 45;
    a.wins = 1; b.wins = 0;
    b.state = 'ko'; b.frame = 0;
    a.state = 'idle'; a.frame = 0;
    g.winner = a;
    g.timer = 31 * 60;
    g.burst(720, 600 - 80, '#ffffff', 18);
  }
  render(ctx, g);
}

// --- Scripted matches (deterministic, run synchronously on load) ---

function runAutotest(kind) {
  const out = { kind, checks: [] };
  const check = (name, pass, detail) => out.checks.push({ name, pass: !!pass, detail: String(detail) });

  if (kind === 'A' || kind === 'B') {
    // A: P1 (SABLE) aggressive vs P2 idle. B: P2 (ORIN) aggressive vs P1 idle.
    const g = Game;
    g.startMatch();
    const aggro = kind === 'A' ? 0 : 1;
    const idle = 1 - aggro;
    let sawKO = false, round2 = false, frames = 0;
    const maxFrames = 60 * 120;
    for (frames = 0; frames < maxFrames; frames++) {
      Input.virtual = {
        p1: botInput(g, 0, aggro === 0 ? 'aggro' : 'idle'),
        p2: botInput(g, 1, aggro === 1 ? 'aggro' : 'idle')
      };
      const before = g.phase;
      g.step();
      if (g.phase === 'ko') sawKO = true;
      if (g.round === 2) { round2 = true; break; }
      if (g.phase === 'matchend') break;
      if (before === 'ko' && g.phase === 'fight') round2 = true;
    }
    const winner = g.fighters[aggro];
    check('ko_reached', sawKO, 'phase ko seen=' + sawKO);
    check('round2_started', round2, 'round=' + g.round + ' phase=' + g.phase);
    check('aggro_won_round1', winner.wins >= 1, 'aggro wins=' + winner.wins + ' idle wins=' + g.fighters[idle].wins);
    check('frames', frames < maxFrames, 'frames=' + frames + ' p1hp=' + g.fighters[0].hp + ' p2hp=' + g.fighters[1].hp);
    out.frames = frames;
  }

  if (kind === 'C') {
    // Timeout: both idle, short timer, P1 ahead on HP -> P1 wins the round.
    const g = Game;
    g.startMatch();
    g.phase = 'fight';
    g.fighters[0].hp = 100;
    g.fighters[1].hp = 86;
    g.timer = 300;
    let sawTimeout = false, frames = 0;
    for (frames = 0; frames < 60 * 20; frames++) {
      Input.virtual = { p1: botInput(g, 0, 'idle'), p2: botInput(g, 1, 'idle') };
      g.step();
      if (g.phase === 'timeout') sawTimeout = true;
      if (g.round === 2) break;
    }
    check('timeout_reached', sawTimeout, 'phase=' + g.phase);
    check('hp_leader_won', g.fighters[0].wins === 1, 'p1 wins=' + g.fighters[0].wins + ' p2 wins=' + g.fighters[1].wins);
    check('round2_started', g.round === 2, 'round=' + g.round);
    out.frames = frames;
  }

  if (kind === 'D') {
    // Mechanics micro-tests, direct state manipulation + step().
    const g = Game;
    g.startMatch();
    g.phase = 'fight';
    const a = g.fighters[0], b = g.fighters[1];
    const idleInput = () => ({ left: false, right: false, up: false, down: false, quick: false, heavy: false, special: false, _pq: false, _ph: false, _ps: false });

    // D1: timed parry — ORIN in window, SABLE quick lands -> attacker stunned 40f, no damage.
    a.x = 500; b.x = 560; a.facing = 1; b.facing = -1;
    a.hp = 100; b.hp = 100;
    b.state = 'parry'; b.moveKey = 'special'; b.move = b.def.moves.special; b.frame = 5;
    a.state = 'attack'; a.moveKey = 'quick'; a.move = a.def.moves.quick; a.frame = 5; a.moveHitDone = false;
    Input.virtual = { p1: idleInput(), p2: idleInput() };
    g.step();
    check('parry_timed_stuns', a.state === 'stunned' && a.stunLen === 40, 'att state=' + a.state + ' stunLen=' + a.stunLen);
    check('parry_timed_no_damage', b.hp === 100, 'orin hp=' + b.hp);

    // D2: mistimed parry — ORIN past the window -> takes full damage.
    g.resetRound();
    g.phase = 'fight';
    a.x = 500; b.x = 560; a.facing = 1; b.facing = -1;
    a.hp = 100; b.hp = 100;
    b.state = 'parry'; b.moveKey = 'special'; b.move = b.def.moves.special; b.frame = 13;
    a.state = 'attack'; a.moveKey = 'quick'; a.move = a.def.moves.quick; a.frame = 5; a.moveHitDone = false;
    Input.virtual = { p1: idleInput(), p2: idleInput() };
    g.step();
    check('parry_mistimed_full_damage', b.hp === 95, 'orin hp=' + b.hp + ' (expected 95)');
    check('parry_mistimed_no_stun', a.state !== 'stunned', 'att state=' + a.state);

    // D3: block chip — ORIN holding block, SABLE heavy -> chip 1 (10% of 9).
    g.resetRound();
    g.phase = 'fight';
    a.x = 500; b.x = 560; a.facing = 1; b.facing = -1;
    a.hp = 100; b.hp = 100;
    a.state = 'attack'; a.moveKey = 'heavy'; a.move = a.def.moves.heavy; a.frame = 13; a.moveHitDone = false;
    const blocker = () => ({ left: false, right: false, up: false, down: true, quick: false, heavy: false, special: false, _pq: false, _ph: false, _ps: false });
    Input.virtual = { p1: idleInput(), p2: blocker() };
    g.step();
    check('block_chip_10pct', b.hp === 99, 'orin hp=' + b.hp + ' (expected 99)');
    check('block_blockstun', b.state === 'blockstun', 'orin state=' + b.state);

    // D4: super whiff is punishable — SABLE Blade Flurry whiffs, 0 damage, recovery 30f.
    g.resetRound();
    g.phase = 'fight';
    a.x = 300; b.x = 1000; a.facing = 1; b.facing = -1;
    a.hp = 100; b.hp = 100; a.meter = 100;
    a.state = 'attack'; a.moveKey = 'super'; a.move = a.def.moves.super; a.frame = 0; a.moveHitDone = false;
    Input.virtual = { p1: idleInput(), p2: idleInput() };
    const total = a.move.startup + a.move.active + a.move.recovery;
    const superRecovery = a.move.recovery;
    for (let i = 0; i < total + 2; i++) g.step();
    check('super_whiff_no_damage', b.hp === 100, 'orin hp=' + b.hp);
    check('super_whiff_recovery_30f', superRecovery === 30 && a.state === 'idle', 'recovery=' + superRecovery + ' state=' + a.state);
    // ORIN Mountain Slam recovery is 40f.
    check('orin_super_recovery_40f', b.def.moves.super.recovery === 40, 'recovery=' + b.def.moves.super.recovery);

    // D5: simultaneous inputs both register — both attacks reach their active
    // frame on the same step (SABLE frame 5->6, ORIN frame 6->7) -> a trade,
    // both take damage. (With mashed quicks SABLE wins by 1f faster startup,
    // which is correct; the trade is the simultaneity proof.)
    g.resetRound();
    g.phase = 'fight';
    a.x = 500; b.x = 560; a.facing = 1; b.facing = -1;
    a.hp = 100; b.hp = 100;
    a.state = 'attack'; a.moveKey = 'quick'; a.move = a.def.moves.quick; a.frame = 5; a.moveHitDone = false;
    b.state = 'attack'; b.moveKey = 'quick'; b.move = b.def.moves.quick; b.frame = 6; b.moveHitDone = false;
    Input.virtual = { p1: idleInput(), p2: idleInput() };
    g.step();
    check('simultaneous_both_hit', a.hp === 95 && b.hp === 95, 'sable hp=' + a.hp + ' orin hp=' + b.hp);

    // D6: armour — ORIN Shield Bash absorbs one hit.
    g.resetRound();
    g.phase = 'fight';
    a.x = 500; b.x = 560; a.facing = 1; b.facing = -1;
    a.hp = 100; b.hp = 100;
    b.state = 'attack'; b.moveKey = 'heavy'; b.move = b.def.moves.heavy; b.frame = 5; b.armorUsed = false;
    a.state = 'attack'; a.moveKey = 'quick'; a.move = a.def.moves.quick; a.frame = 5; a.moveHitDone = false;
    Input.virtual = { p1: idleInput(), p2: idleInput() };
    g.step();
    check('armour_absorbs_hit', b.hp === 100, 'orin hp=' + b.hp);
  }

  out.pass = out.checks.every((c) => c.pass);
  const el = document.getElementById('test-result');
  el.style.display = 'block';
  el.textContent = JSON.stringify(out);
  document.title = 'AUTOTEST ' + kind + ' ' + (out.pass ? 'PASS' : 'FAIL');
  window.__autotestDone = true;
  window.__autotestResult = out;
  render(ctx, Game);
}

const shot = params.get('shot');
const autotest = params.get('autotest');
if (autotest) {
  runAutotest(autotest);
} else if (shot) {
  presetShot(shot);
} else {
  render(ctx, Game);
}
requestAnimationFrame(loop);
