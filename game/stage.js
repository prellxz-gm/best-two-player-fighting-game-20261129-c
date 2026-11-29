// Stage: mountain temple at dawn. Clean layered background, no hazards,
// no moving clutter — the fighters and their sparks stay readable.

// Draw the whole stage. t is the global frame (kept static on purpose).
function drawStage(ctx, t) {
  const W = 1280, H = 720, GROUND = 600;

  // Dawn sky gradient: deep indigo top to warm amber horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#1c1440');
  sky.addColorStop(0.45, '#4a2a63');
  sky.addColorStop(0.75, '#b45a3c');
  sky.addColorStop(1, '#f2a35e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND + 2);

  // Rising sun with soft glow.
  const sunX = 640, sunY = 470, sunR = 58;
  const glow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 240);
  glow.addColorStop(0, 'rgba(255, 226, 160, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 190, 110, 0.45)');
  glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Far peaks (dark violet silhouettes).
  ctx.fillStyle = '#3a2560';
  ridge(ctx, [[-40, 600], [120, 380], [260, 520], [420, 350], [560, 540], [700, 400], [860, 540], [1020, 370], [1180, 530], [1320, 430], [1320, 600]]);
  // Near peaks (deeper purple).
  ctx.fillStyle = '#2a1a48';
  ridge(ctx, [[-40, 600], [80, 470], [240, 560], [400, 450], [580, 580], [760, 470], [940, 580], [1120, 480], [1320, 570], [1320, 600]]);

  // Temple: back wall band + roofline behind the fighters.
  ctx.fillStyle = '#241a33';
  ctx.fillRect(0, 520, W, 80);
  ctx.fillStyle = '#31234a';
  ctx.fillRect(0, 514, W, 8);
  // Roof tiles hint
  ctx.fillStyle = '#1d1428';
  ctx.beginPath();
  ctx.moveTo(330, 514); ctx.lineTo(640, 452); ctx.lineTo(950, 514); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2a35e';
  ctx.beginPath();
  ctx.arc(640, 470, 10, 0, Math.PI * 2);
  ctx.fill();

  // Stone pillars (left + right), framing the arena without crowding it.
  drawPillar(ctx, 92, 600, 46, 250);
  drawPillar(ctx, 1188, 600, 46, 250);
  // Stone lanterns near the pillars.
  drawLantern(ctx, 190, 600);
  drawLantern(ctx, 1090, 600);

  // Stone floor: warm slabs with perspective seams.
  const floor = ctx.createLinearGradient(0, GROUND, 0, H);
  floor.addColorStop(0, '#6b5a6e');
  floor.addColorStop(1, '#3c3040');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.strokeStyle = 'rgba(20, 12, 28, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 636); ctx.lineTo(W, 636);
  ctx.moveTo(0, 678); ctx.lineTo(W, 678);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(20, 12, 28, 0.35)';
  for (let i = 0; i <= 8; i++) {
    const x0 = 160 * i;
    ctx.beginPath();
    ctx.moveTo(x0, GROUND);
    ctx.lineTo(x0 + (i - 4) * 26, H);
    ctx.stroke();
  }
  // Centre inlay circle under the fight.
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(640, 668, 150, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function ridge(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
}

function drawPillar(ctx, x, groundY, w, h) {
  const top = groundY - h;
  ctx.fillStyle = '#4a3a5e';
  ctx.fillRect(x - w / 2, top, w, h);
  ctx.fillStyle = '#5d4a72';
  ctx.fillRect(x - w / 2 - 8, top - 12, w + 16, 14);
  ctx.fillRect(x - w / 2 - 8, groundY - 14, w + 16, 14);
  ctx.fillStyle = 'rgba(255, 210, 140, 0.25)';
  ctx.fillRect(x - w / 2 + 6, top + 6, 5, h - 12);
  // Carved ring
  ctx.strokeStyle = '#2c2140';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, top + 60);
  ctx.lineTo(x + w / 2, top + 60);
  ctx.moveTo(x - w / 2, top + 170);
  ctx.lineTo(x + w / 2, top + 170);
  ctx.stroke();
}

function drawLantern(ctx, x, groundY) {
  ctx.fillStyle = '#4a3a5e';
  ctx.fillRect(x - 4, groundY - 64, 8, 64);
  ctx.fillStyle = '#5d4a72';
  ctx.fillRect(x - 16, groundY - 92, 32, 28);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x - 11, groundY - 87, 22, 18);
  ctx.fillStyle = '#31234a';
  ctx.beginPath();
  ctx.moveTo(x - 20, groundY - 92);
  ctx.lineTo(x, groundY - 108);
  ctx.lineTo(x + 20, groundY - 92);
  ctx.closePath();
  ctx.fill();
}
