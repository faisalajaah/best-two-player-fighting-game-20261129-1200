// Ember Clash — the arena: night festival courtyard behind the fighters.
// One job: draw the stage (sky, moon, rooftops, torches, floor, crowd) so the
// sprites always read against it. Pure drawing, no game state.
import { VIEW_W, VIEW_H, GROUND_Y, COLORS } from './config.js';

export function drawStage(ctx, t) {
  // Sky gradient.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 4);

  // Moon and glow, below the HUD panel and clear of the title text.
  ctx.fillStyle = 'rgba(255,236,180,0.18)';
  ctx.beginPath(); ctx.arc(1160, 210, 74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffedb0';
  ctx.beginPath(); ctx.arc(1160, 210, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(210,170,90,0.5)';
  ctx.beginPath(); ctx.arc(1144, 200, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1176, 224, 6, 0, Math.PI * 2); ctx.fill();

  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 173) % VIEW_W;
    const sy = (i * 97) % 220;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.02 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Distant rooftops, dark silhouettes.
  ctx.fillStyle = '#221233';
  drawRooftops(ctx, 0, 430, 1.0);
  ctx.fillStyle = '#2d183f';
  drawRooftops(ctx, 40, 470, 0.8);

  // Paper lanterns strung across the arena.
  drawLanterns(ctx, t);

  // Torches flanking the stage.
  drawTorch(ctx, 120, GROUND_Y, t, 0);
  drawTorch(ctx, VIEW_W - 120, GROUND_Y, t, 2.1);

  // Floor.
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
  floor.addColorStop(0, '#3a2b47');
  floor.addColorStop(1, '#171021');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.strokeStyle = COLORS.floorLine;
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const y = GROUND_Y + 10 + i * 11;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
  }
  // Centre line on the floor.
  ctx.strokeStyle = 'rgba(255,201,77,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2, GROUND_Y + 8);
  ctx.lineTo(VIEW_W / 2, VIEW_H - 8);
  ctx.stroke();
}

function drawRooftops(ctx, xOff, baseY, scale) {
  ctx.beginPath();
  ctx.moveTo(-20, baseY);
  let x = xOff;
  while (x < VIEW_W + 100) {
    const w = 130 * scale;
    const h = (60 + ((x * 7) % 50)) * scale;
    ctx.lineTo(x, baseY - h);
    ctx.lineTo(x + w / 2, baseY - h - 26 * scale);
    ctx.lineTo(x + w, baseY - h);
    x += w + 24;
  }
  ctx.lineTo(VIEW_W + 20, baseY);
  ctx.closePath();
  ctx.fill();
}

function drawLanterns(ctx, t) {
  ctx.strokeStyle = 'rgba(20,10,30,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 210);
  ctx.quadraticCurveTo(VIEW_W / 2, 300, VIEW_W, 210);
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const u = (i + 0.5) / 9;
    const lx = u * VIEW_W;
    const ly = 210 + Math.sin(u * Math.PI) * 78;
    const sway = Math.sin(t * 0.03 + i * 1.7) * 4;
    const warm = i % 2 === 0;
    ctx.fillStyle = warm ? '#ff5a3c' : '#ffc94d';
    ctx.beginPath();
    ctx.ellipse(lx + sway, ly + 14, 13, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,120,0.85)';
    ctx.beginPath();
    ctx.ellipse(lx + sway, ly + 14, 6, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTorch(ctx, x, baseY, t, phase) {
  ctx.strokeStyle = '#4a2c14';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x, baseY - 120);
  ctx.stroke();
  const flick = Math.sin(t * 0.35 + phase) * 5 + Math.sin(t * 0.9 + phase * 2) * 3;
  const flame = ctx.createRadialGradient(x, baseY - 138, 4, x, baseY - 138, 44);
  flame.addColorStop(0, 'rgba(255,220,120,0.9)');
  flame.addColorStop(0.5, 'rgba(255,120,30,0.55)');
  flame.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.arc(x, baseY - 138, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffcf5e';
  ctx.beginPath();
  ctx.moveTo(x - 9, baseY - 128);
  ctx.quadraticCurveTo(x + flick, baseY - 168, x + 9, baseY - 128);
  ctx.closePath();
  ctx.fill();
}

// Crowd silhouettes along the floor in front of the stage, cheering on big
// moments. They stand above the controls footer bar, never under it.
export function drawCrowd(ctx, t, excitement) {
  ctx.fillStyle = 'rgba(10,6,18,0.85)';
  for (let i = 0; i < 26; i++) {
    const cx = 30 + i * 49;
    const jump = excitement > 0 ? Math.abs(Math.sin(t * 0.25 + i)) * excitement * 10 : 0;
    const cy = VIEW_H - 78 - jump;
    ctx.beginPath();
    ctx.arc(cx, cy - 8, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 13, cy + 2, 26, 26);
    if (excitement > 0.4 && i % 3 === 0) {
      ctx.fillRect(cx - 16, cy - 22 - jump, 5, 20);
    }
  }
}
