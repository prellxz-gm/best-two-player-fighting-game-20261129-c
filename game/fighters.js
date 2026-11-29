// Fighter definitions: stats, moves and frame data for Stone Temple Duel.
// SABLE — blade rushdown (cyan-white). ORIN — shield tank (amber-brown).
// Frame data columns used by the move list screen: DMG / RANGE / START / RECOV.

const FIGHTERS = {
  SABLE: {
    id: 'SABLE',
    name: 'SABLE',
    title: 'Blade Rushdown',
    color: '#8fe9ff',
    dark: '#1d7a99',
    accent: '#ffffff',
    cloth: '#e8fbff',
    hp: 100,
    walk: 3.6,
    jumpV: -13.5,
    height: 148,
    width: 46,
    desc: 'Fast blade. Dashes through the foe and cuts from behind.',
    moves: {
      quick:   { name: 'Quick Slash',      dmg: 5,  range: 78,  startup: 6,  active: 3, recovery: 10, hitstun: 12, blockstun: 7,  lunge: 7,  meter: 7 },
      heavy:   { name: 'Lunging Thrust',   dmg: 9,  range: 135, startup: 14, active: 4, recovery: 22, hitstun: 18, blockstun: 10, lunge: 15, meter: 11 },
      special: { name: 'Dash-Cross Slash', dmg: 8,  range: 95,  startup: 10, active: 4, recovery: 18, hitstun: 16, blockstun: 9,  lunge: 26, dashThrough: true, meter: 10 },
      super:   { name: 'Blade Flurry',     dmg: 4,  hits: 5, range: 105, startup: 12, active: 30, recovery: 30, hitstun: 10, blockstun: 8,  lunge: 3,  meter: 0, multi: true }
    }
  },
  ORIN: {
    id: 'ORIN',
    name: 'ORIN',
    title: 'Shield Tank',
    color: '#ffb347',
    dark: '#8a5a1e',
    accent: '#ffe6b0',
    cloth: '#f7e3c2',
    hp: 100,
    walk: 2.7,
    jumpV: -12,
    height: 158,
    width: 54,
    desc: 'Living wall. Parries blades, bashes through, slams the mountain.',
    moves: {
      quick:   { name: 'Shield Jab',   dmg: 5,  range: 68,  startup: 7,  active: 3, recovery: 11, hitstun: 12, blockstun: 7,  lunge: 5,  meter: 7 },
      heavy:   { name: 'Shield Bash',  dmg: 10, range: 98,  startup: 16, active: 4, recovery: 24, hitstun: 20, blockstun: 11, lunge: 12, armor: true, meter: 12 },
      special: { name: 'Parry Stance', dmg: 0,  range: 0,   startup: 2,  active: 8,  recovery: 12, hitstun: 0,  blockstun: 0,  lunge: 0,  parry: true, window: 8, meter: 0 },
      super:   { name: 'Mountain Slam', dmg: 18, range: 210, startup: 28, active: 6, recovery: 40, hitstun: 26, blockstun: 14, lunge: 4,  shockwave: true, meter: 0 }
    }
  }
};

// Draw one fighter as vector art on the canvas. Pose depends on state.
// f: runtime fighter, t: global frame (idle bob), ctx: canvas context.
function drawFighter(ctx, f, t) {
  const d = f.def;
  const x = f.x;
  const ground = 600;
  const y = ground - f.y; // f.y = height above ground
  const dir = f.facing; // 1 faces right, -1 faces left
  const h = d.height;
  const bob = (f.state === 'idle') ? Math.sin((t + f.bobPhase) * 0.08) * 2 : 0;
  const lean = f.state === 'hitstun' ? -0.22 * dir : f.state === 'attack' && f.move ? 0.18 * dir : 0;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(lean * 0.4);

  if (f.state === 'ko') {
    // Lying flat on the stone floor, head away from the winner.
    ctx.translate(0, -10);
    ctx.rotate(-dir * 1.45);
    drawBody(ctx, d, 'ko', dir);
    ctx.restore();
    return;
  }

  const crouch = (f.state === 'crouch' || f.state === 'block') ? 14 : 0;
  ctx.translate(0, crouch);

  // Shadow is drawn by the caller on the floor; body here.
  const pose = f.state === 'attack' ? attackPose(f)
    : f.state === 'block' ? 'block'
    : f.state === 'parry' ? 'parry'
    : f.state === 'hitstun' ? 'hurt'
    : f.state === 'stunned' ? 'stunned'
    : f.state === 'walk' ? 'walk'
    : f.state === 'jump' ? 'jump'
    : f.state === 'dash' ? 'dash'
    : 'idle';
  drawBody(ctx, d, pose, dir, f, t);
  ctx.restore();

  // Weapon / shield swing arc drawn in world space (after restore, re-translate).
  if (f.state === 'attack' && f.move && f.frame >= f.move.startup && f.frame < f.move.startup + f.move.active + 2) {
    drawWeaponArc(ctx, f, x, y + bob + crouch);
  }
  if (f.state === 'parry') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 215, 120, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + dir * 34, y - h * 0.55, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function attackPose(f) {
  if (!f.move) return 'idle';
  if (f.frame < f.move.startup) return 'windup';
  if (f.frame < f.move.startup + f.move.active) return 'strike';
  return 'recover';
}

function drawBody(ctx, d, pose, dir, f, t) {
  const h = d.height;
  const legH = h * 0.34;
  const torsoH = h * 0.36;
  const headR = h * 0.11;
  const topY = -h;
  const hipY = -legH;
  const shoulderY = topY + torsoH * 0.25;

  ctx.lineCap = 'round';

  // Legs
  ctx.strokeStyle = d.dark;
  ctx.lineWidth = 11;
  const step = pose === 'walk' ? Math.sin((t || 0) * 0.35) * 10 : 0;
  const spread = pose === 'strike' ? 26 : pose === 'ko' ? 30 : 12;
  ctx.beginPath();
  ctx.moveTo(0, hipY);
  ctx.lineTo(-spread + step, 0);
  ctx.moveTo(0, hipY);
  ctx.lineTo(spread - step, 0);
  ctx.stroke();

  // Torso
  ctx.strokeStyle = d.color;
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(0, hipY);
  ctx.lineTo(pose === 'strike' ? dir * 10 : 0, shoulderY + 6);
  ctx.stroke();

  // Belt / sash
  ctx.strokeStyle = d.accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-11, hipY - 4);
  ctx.lineTo(11, hipY - 4);
  ctx.stroke();

  // Head
  ctx.fillStyle = d.cloth;
  ctx.beginPath();
  ctx.arc(dir * 3, topY + headR, headR, 0, Math.PI * 2);
  ctx.fill();
  // Headband / helm crest
  ctx.fillStyle = d.id === 'SABLE' ? '#ff5d5d' : '#5b3a12';
  if (d.id === 'SABLE') {
    ctx.fillRect(dir * 3 - headR, topY + 2, headR * 2, 5);
    // Flowing headband tails
    ctx.strokeStyle = '#ff5d5d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(dir * 3 - dir * headR, topY + 4);
    ctx.quadraticCurveTo(dir * 3 - dir * (headR + 22), topY + 2 + Math.sin((t || 0) * 0.1) * 4, dir * 3 - dir * (headR + 34), topY + 10);
    ctx.stroke();
  } else {
    // Horned helm
    ctx.beginPath();
    ctx.moveTo(dir * 3 - headR, topY + headR * 0.4);
    ctx.lineTo(dir * 3 - headR - 12, topY - headR * 0.7);
    ctx.lineTo(dir * 3 - headR + 2, topY + headR * 0.2);
    ctx.moveTo(dir * 3 + headR, topY + headR * 0.4);
    ctx.lineTo(dir * 3 + headR + 12, topY - headR * 0.7);
    ctx.lineTo(dir * 3 + headR - 2, topY + headR * 0.2);
    ctx.fill();
  }
  // Eyes
  ctx.fillStyle = '#14101c';
  ctx.beginPath();
  ctx.arc(dir * 3 + dir * headR * 0.45, topY + headR * 0.9, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Arms + weapon, by pose
  const armY = shoulderY + 10;
  if (d.id === 'SABLE') {
    drawSableArms(ctx, pose, dir, armY, f);
  } else {
    drawOrinArms(ctx, pose, dir, armY, f);
  }

  // Stun stars
  if (pose === 'stunned') {
    ctx.fillStyle = '#ffe066';
    for (let i = 0; i < 3; i++) {
      const a = (t || 0) * 0.08 + i * 2.1;
      const sx = dir * 3 + Math.cos(a) * (headR + 10);
      const sy = topY - 6 + Math.sin(a) * 8;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSableArms(ctx, pose, dir, armY, f) {
  // Blade held in the lead hand; scabbard line on the back.
  const reach = pose === 'strike' ? 62 : pose === 'windup' ? -14 : pose === 'block' ? 26 : 18;
  const raise = pose === 'strike' ? -14 : pose === 'windup' ? -26 : pose === 'block' ? -6 : 0;
  ctx.strokeStyle = '#cfe9f5';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, armY);
  ctx.lineTo(dir * reach, armY + raise + 6);
  ctx.stroke();
  // Blade
  const bx = dir * reach;
  const by = armY + raise + 6;
  const bladeLen = pose === 'strike' ? 58 : 46;
  const bladeAng = pose === 'strike' ? -0.15 : pose === 'windup' ? -1.1 : pose === 'block' ? -0.9 : -0.55;
  const tipX = bx + Math.cos(bladeAng) * dir * bladeLen;
  const tipY = by + Math.sin(bladeAng) * bladeLen;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = '#8fe9ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  // Guard hand
  ctx.strokeStyle = '#cfe9f5';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, armY + 8);
  ctx.lineTo(dir * 10, armY + 22);
  ctx.stroke();
}

function drawOrinArms(ctx, pose, dir, armY, f) {
  // Big round shield on the lead arm, heavy fist on the other.
  const shieldX = pose === 'strike' ? dir * 40 : pose === 'block' || pose === 'parry' ? dir * 30 : dir * 22;
  const shieldY = armY + (pose === 'strike' ? -4 : 4);
  ctx.strokeStyle = '#8a5a1e';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(0, armY);
  ctx.lineTo(shieldX, shieldY);
  ctx.stroke();
  // Shield disc
  ctx.fillStyle = '#c98a2e';
  ctx.strokeStyle = '#5b3a12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(shieldX, shieldY, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe6b0';
  ctx.beginPath();
  ctx.arc(shieldX, shieldY, 8, 0, Math.PI * 2);
  ctx.fill();
  // Rear fist
  ctx.strokeStyle = '#8a5a1e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, armY + 10);
  ctx.lineTo(-dir * 14, armY + 26);
  ctx.stroke();
}

function drawWeaponArc(ctx, f, x, y) {
  const d = f.def;
  const dir = f.facing;
  const cx = x + dir * (d.width / 2 + 30);
  const cy = y - d.height * 0.55;
  ctx.save();
  ctx.strokeStyle = d.id === 'SABLE' ? 'rgba(180, 240, 255, 0.85)' : 'rgba(255, 190, 90, 0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, dir > 0 ? -1.2 : Math.PI - 1.2, dir > 0 ? 1.2 : Math.PI + 1.2);
  ctx.stroke();
  ctx.restore();
}
