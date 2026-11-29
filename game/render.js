// Rendering: stage, fighters, sparks, HUD, banners, select and move-list screens.

function render(ctx, g) {
  ctx.save();
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  drawStage(ctx, g.frame);

  if (g.scene === 'select') { drawSelect(ctx, g); ctx.restore(); return; }
  if (g.scene === 'moves') { drawMoves(ctx, g); ctx.restore(); return; }

  // Fight scene.
  drawShadows(ctx, g);
  for (const f of g.fighters) drawFighter(ctx, f, g.frame);
  drawSparks(ctx, g);
  drawFloats(ctx, g);
  drawHUD(ctx, g);
  drawBanner(ctx, g);
  ctx.restore();
}

function drawShadows(ctx, g) {
  ctx.fillStyle = 'rgba(10, 6, 18, 0.4)';
  for (const f of g.fighters) {
    if (f.state === 'ko') continue;
    ctx.beginPath();
    ctx.ellipse(f.x, 604, 42, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSparks(ctx, g) {
  for (const s of g.sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.max);
    if (s.ring) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.size * 3, s.size * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, g) {
  ctx.textAlign = 'center';
  for (const fl of g.floats) {
    ctx.globalAlpha = Math.min(1, fl.life / 20);
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillStyle = fl.color;
    ctx.strokeStyle = 'rgba(10, 6, 18, 0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(fl.text, fl.x, fl.y);
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
}

function bar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = '#1a1226';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a2a4a';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  ctx.fillStyle = color;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.strokeStyle = '#f2ead8';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
}

function drawHUD(ctx, g) {
  const a = g.fighters[0], b = g.fighters[1];
  // Names + health
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = a.def.color;
  ctx.fillText('P1  ' + a.def.name, 40, 38);
  ctx.textAlign = 'right';
  ctx.fillStyle = b.def.color;
  ctx.fillText(b.def.name + '  P2', 1240, 38);
  bar(ctx, 40, 48, 480, 22, a.hp / 100, a.hp > 30 ? '#7fe7ff' : '#ff5d5d', false);
  bar(ctx, 760, 48, 480, 22, b.hp / 100, b.hp > 30 ? '#ffb347' : '#ff5d5d', true);
  // Timer
  ctx.fillStyle = '#1a1226';
  ctx.beginPath();
  ctx.arc(640, 58, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f2ead8';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(g.timer / 60)), 640, 69);
  // Round pips
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < a.wins ? '#7fe7ff' : '#3a2a4a';
    ctx.beginPath(); ctx.arc(56 + i * 26, 88, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f2ead8'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = i < b.wins ? '#ffb347' : '#3a2a4a';
    ctx.beginPath(); ctx.arc(1224 - i * 26, 88, 9, 0, Math.PI * 2); ctx.fill();
    ctx.stroke();
  }
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = '#f2ead8';
  ctx.textAlign = 'left';
  ctx.fillText('ROUND ' + g.round + '  ·  FIRST TO 2', 40, 116);
  ctx.textAlign = 'right';
  ctx.fillText('BEST OF 3', 1240, 116);
  // Super meters
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = a.def.color;
  ctx.fillText('SUPER ' + (a.meter >= 100 ? 'READY — press H' : Math.floor(a.meter) + '%'), 40, 668);
  bar(ctx, 40, 676, 260, 12, a.meter / 100, '#ffe066', false);
  ctx.textAlign = 'right';
  ctx.fillStyle = b.def.color;
  ctx.fillText('SUPER ' + (b.meter >= 100 ? 'READY — press /' : Math.floor(b.meter) + '%'), 1240, 668);
  bar(ctx, 980, 676, 260, 12, b.meter / 100, '#ffe066', true);
  // Controls reminder
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(242, 234, 216, 0.75)';
  ctx.font = '14px Arial, sans-serif';
  ctx.fillText('P1 WASD + F / G / H      P2 Arrows + , / . / /      M move list', 640, 692);
}

function drawBanner(ctx, g) {
  ctx.textAlign = 'center';
  if (g.phase === 'intro') {
    ctx.fillStyle = 'rgba(10, 6, 18, 0.45)';
    ctx.fillRect(0, 250, 1280, 130);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.fillText(g.phaseFrame < 55 ? 'ROUND ' + g.round : 'FIGHT!', 640, 310);
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillStyle = '#f2ead8';
    ctx.fillText(g.phaseFrame < 55 ? g.fighters[0].def.name + '  vs  ' + g.fighters[1].def.name : 'First to 2 rounds takes the temple', 640, 352);
  } else if (g.phase === 'ko') {
    ctx.fillStyle = 'rgba(10, 6, 18, 0.45)';
    ctx.fillRect(0, 230, 1280, 150);
    ctx.fillStyle = '#ff5d5d';
    ctx.font = 'bold 84px Arial, sans-serif';
    ctx.fillText('K.O.!', 640, 308);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.fillText(g.winner.def.name + ' WINS ROUND ' + g.round, 640, 352);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = '#f2ead8';
    ctx.fillText(g.winner.wins >= 2 ? 'Match over — ' + g.winner.def.name + ' takes the temple!' : 'Next round starting...', 640, 382);
  } else if (g.phase === 'timeout') {
    ctx.fillStyle = 'rgba(10, 6, 18, 0.45)';
    ctx.fillRect(0, 230, 1280, 150);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 72px Arial, sans-serif';
    ctx.fillText('TIME UP', 640, 308);
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText(g.winner ? g.winner.def.name + ' WINS ROUND ' + g.round + ' (more health)' : 'DRAW — round replayed, no pip', 640, 352);
  } else if (g.phase === 'matchend') {
    ctx.fillStyle = 'rgba(10, 6, 18, 0.6)';
    ctx.fillRect(0, 210, 1280, 200);
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.fillText(g.winner.def.name + ' WINS!', 640, 290);
    ctx.fillStyle = '#f2ead8';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('Champion of the Stone Temple  ·  ' + g.winner.wins + ' – ' + g.fighters[1 - g.fighters.indexOf(g.winner)].wins, 640, 338);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillText('Press ENTER to return to select', 640, 378);
  }
}

function drawSelect(ctx, g) {
  ctx.fillStyle = 'rgba(10, 6, 18, 0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 72px Arial, sans-serif';
  ctx.fillText('STONE TEMPLE DUEL', 640, 110);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('A two-player fighting game  ·  first to 2 rounds  ·  60 second timer', 640, 148);

  // Fighter cards
  fighterCard(ctx, g.fighters[0], 200, 190, 'P1');
  fighterCard(ctx, g.fighters[1], 700, 190, 'P2');

  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER TO FIGHT!', 640, 560);
  ctx.fillStyle = '#f2ead8';
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('M — move list & frame data', 640, 592);
  ctx.font = '17px Arial, sans-serif';
  ctx.fillStyle = 'rgba(242, 234, 216, 0.85)';
  ctx.fillText('P1: A/D move · W jump · S block · F quick · G heavy · H special / super', 640, 632);
  ctx.fillText('P2: Arrows move · Up jump · Down block · , quick · . heavy · / special / super', 640, 658);
  ctx.fillText('Block a hit to take only 10% chip damage  ·  ORIN parry stuns the attacker  ·  full meter unlocks a super', 640, 690);
}

function fighterCard(ctx, f, x, y, tag) {
  const d = f.def;
  ctx.fillStyle = 'rgba(26, 18, 38, 0.9)';
  ctx.fillRect(x, y, 380, 300);
  ctx.strokeStyle = d.color;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, 380, 300);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText(tag, x + 18, y + 32);
  ctx.fillStyle = d.color;
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText(d.name, x + 18, y + 76);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillText(d.title, x + 18, y + 104);
  ctx.font = '16px Arial, sans-serif';
  ctx.fillStyle = 'rgba(242, 234, 216, 0.9)';
  wrapText(ctx, d.desc, x + 18, y + 134, 344, 22);
  // Mini portrait: the vector fighter, feet at the card's lower area.
  ctx.save();
  ctx.translate(x + 190, y + 262);
  ctx.scale(0.5, 0.5);
  drawBody(ctx, d, 'idle', 1, f, 0);
  ctx.restore();
  // Signature moves (one short line, fits the card).
  ctx.textAlign = 'left';
  ctx.fillStyle = d.color;
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText('Super: ' + d.moves.super.name + '  ·  Special: ' + d.moves.special.name, x + 18, y + 288);
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = w;
      cy += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, cy);
}

function drawMoves(ctx, g) {
  ctx.fillStyle = 'rgba(10, 6, 18, 0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText('MOVE LIST & FRAME DATA', 640, 74);
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = '#f2ead8';
  ctx.fillText('DMG = damage  ·  RANGE = reach in pixels  ·  START = startup frames  ·  RECOV = recovery frames', 640, 104);

  moveTable(ctx, g.fighters[0], 60, 140);
  moveTable(ctx, g.fighters[1], 675, 140);

  ctx.textAlign = 'center';
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillStyle = '#ffe066';
  ctx.fillText('Blocking takes only 10% chip damage. ORIN Parry Stance: 8-frame window —', 640, 560);
  ctx.fillText('a timed parry stuns the attacker for 40 frames; a mistimed parry takes full damage.', 640, 586);
  ctx.fillStyle = '#f2ead8';
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText('Meter builds when you deal damage and when you take it. At 100%, your special key fires your super.', 640, 620);
  ctx.fillText('Super whiffs are punishable: Blade Flurry recovers 30 frames, Mountain Slam 40 frames.', 640, 646);
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('M or ENTER — back to select', 640, 690);
}

function moveTable(ctx, f, x, y) {
  const d = f.def;
  const w = 545;
  ctx.fillStyle = 'rgba(26, 18, 38, 0.9)';
  ctx.fillRect(x, y, w, 400);
  ctx.strokeStyle = d.color;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, 400);
  ctx.textAlign = 'left';
  ctx.fillStyle = d.color;
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.fillText(d.name + ' — ' + d.title, x + 18, y + 40);
  const cols = [['MOVE', 0], ['DMG', 240], ['RANGE', 305], ['START', 375], ['RECOV', 440]];
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = '#b8aed0';
  for (const [label, cx] of cols) ctx.fillText(label, x + 18 + cx, y + 72);
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 82);
  ctx.lineTo(x + w - 18, y + 82);
  ctx.stroke();

  const order = ['quick', 'heavy', 'special', 'super'];
  const keyNames = { quick: 'F / ,', heavy: 'G / .', special: 'H / /', super: 'H / / at 100%' };
  let rowY = y + 116;
  ctx.font = '17px Arial, sans-serif';
  for (const key of order) {
    const m = d.moves[key];
    ctx.fillStyle = '#f2ead8';
    ctx.fillText(m.name, x + 18, rowY);
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(String(m.dmg) + (m.hits ? 'x' + m.hits : ''), x + 18 + 240, rowY);
    ctx.fillText(String(m.range), x + 18 + 305, rowY);
    ctx.fillText(String(m.startup), x + 18 + 375, rowY);
    ctx.fillText(String(m.recovery), x + 18 + 440, rowY);
    ctx.fillStyle = '#b8aed0';
    ctx.font = '14px Arial, sans-serif';
    ctx.fillText(keyNames[key] + (m.parry ? ' — timed 8f window' : m.armor ? ' — armoured' : m.shockwave ? ' — shockwave' : m.multi ? ' — 5 hits' : m.dashThrough ? ' — dash through' : ''), x + 18, rowY + 20);
    ctx.font = '17px Arial, sans-serif';
    rowY += 52;
  }
  // Notes per fighter
  ctx.font = '15px Arial, sans-serif';
  ctx.fillStyle = 'rgba(242, 234, 216, 0.9)';
  const note = d.id === 'SABLE'
    ? 'Dash-Cross Slash passes through the foe. Blade Flurry: 5 hits, builds meter fastest on hit.'
    : 'Shield Bash armour eats one hit. Parry: quick / heavy / special only — supers break it.';
  wrapText(ctx, note, x + 18, rowY + 8, w - 36, 20);
}
