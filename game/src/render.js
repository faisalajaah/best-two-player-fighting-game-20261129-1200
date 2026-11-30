// Ember Clash — rendering: HUD, particles, hit sparks, announcements.
// One job: everything drawn on top of the stage and the fighters. Fighters
// themselves are drawn by fighters.js; the stage by stage.js.
import { VIEW_W, VIEW_H, GROUND_Y, MAX_HEALTH, MAX_METER, COLORS } from './config.js';
import { drawFighter, roundRect } from './fighters.js';

export class Particles {
  constructor() { this.list = []; }
  spark(x, y, color, n = 14, power = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * power;
      this.list.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
        life: 14 + Math.random() * 12, max: 26, color, size: 2 + Math.random() * 3,
      });
    }
  }
  ring(x, y, color) {
    this.list.push({ x, y, ring: true, life: 18, max: 18, color, size: 6 });
  }
  text(x, y, str, color) {
    this.list.push({ x, y, text: str, life: 40, max: 40, color, size: 22 });
  }
  step() {
    for (const p of this.list) {
      p.life--;
      if (p.vx !== undefined) { p.x += p.vx; p.y += p.vy; p.vy += 0.3; }
    }
    this.list = this.list.filter((p) => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.max);
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = a;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (1 - a) * 70 + 10, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.text) {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y - (1 - a) * 40);
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

export function drawProjectiles(ctx, projectiles, t) {
  for (const p of projectiles) {
    const pulse = 1 + Math.sin(t * 0.5) * 0.15;
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30 * pulse);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, p.color);
    grad.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();
    // motion trail
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(p.x - p.vx * 1.6, p.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export function drawFighters(ctx, fighters, t) {
  // Draw the farther fighter first so overlaps look right.
  const order = [...fighters].sort((a, b) => a.y - b.y);
  for (const f of order) {
    const phase = f.attack ? f.poseTime / 20 : 0;
    drawFighter(ctx, f.def, f.x, f.y, f.facing, f.pose, t + (f === fighters[0] ? 0 : 40), phase, f.flash > 0);
  }
}

export function drawHud(ctx, match, t) {
  const [a, b] = match.fighters;
  ctx.save();
  ctx.fillStyle = COLORS.hudBack;
  roundRect(ctx, 24, 18, VIEW_W - 48, 96, 14);
  ctx.fill();

  drawHealthBar(ctx, 48, 34, 460, 26, a.health / MAX_HEALTH, a.def.cloth, false);
  drawHealthBar(ctx, VIEW_W - 48 - 460, 34, 460, 26, b.health / MAX_HEALTH, b.def.cloth, true);

  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(a.def.name, 48, 88);
  ctx.textAlign = 'right';
  ctx.fillText(b.def.name, VIEW_W - 48, 88);

  // Round pips.
  drawPips(ctx, 48, 96, a.roundsWon, a.def.accent);
  drawPips(ctx, VIEW_W - 48, 96, b.roundsWon, b.def.accent, true);

  // Timer.
  ctx.fillStyle = '#0d0817';
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 62, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  const secs = Math.max(0, Math.ceil(match.timer / 60));
  ctx.fillStyle = secs <= 10 && match.phase === 'fight' && Math.floor(t / 30) % 2 === 0 ? '#ff5a3c' : COLORS.white;
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(secs), VIEW_W / 2, 73);

  // Meters.
  drawMeter(ctx, 48, 122, 300, 12, a.meter / MAX_METER, a.def.accent, false);
  drawMeter(ctx, VIEW_W - 48 - 300, 122, 300, 12, b.meter / MAX_METER, b.def.accent, true);
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.fillStyle = COLORS.gold;
  ctx.textAlign = 'left';
  ctx.fillText('SPECIAL — H', 48, 150);
  ctx.textAlign = 'right';
  ctx.fillText('SPECIAL — ;', VIEW_W - 48, 150);

  // Round label.
  ctx.fillStyle = 'rgba(244,238,252,0.75)';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ROUND ${match.round}  ·  FIRST TO 2`, VIEW_W / 2, 118);

  ctx.restore();
}

function drawHealthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = '#160d22';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  const inner = w - 4;
  const fw = Math.max(0, inner * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#ff5a3c');
  grad.addColorStop(0.55, '#ffc94d');
  grad.addColorStop(1, '#7ee787');
  ctx.fillStyle = grad;
  const bx = flip ? x + 2 + (inner - fw) : x + 2;
  roundRect(ctx, bx, y + 2, fw, h - 4, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 6);
  ctx.stroke();
}

function drawPips(ctx, x, y, won, color, rightAligned) {
  for (let i = 0; i < 2; i++) {
    const px = rightAligned ? x - i * 26 : x + i * 26;
    ctx.fillStyle = i < won ? color : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(px - (rightAligned ? 10 : -10), y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawMeter(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = '#160d22';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  const fw = Math.max(0, (w - 4) * frac);
  ctx.fillStyle = frac >= 0.5 ? color : 'rgba(255,255,255,0.35)';
  const bx = flip ? x + 2 + (w - 4 - fw) : x + 2;
  roundRect(ctx, bx, y + 2, fw, h - 4, 3);
  ctx.fill();
}

// Big centre announcement with a pop-in scale.
export function drawAnnouncement(ctx, text, sub, t, phaseTime) {
  const pop = Math.min(1, phaseTime / 12);
  const scale = 1.4 - 0.4 * pop;
  ctx.save();
  ctx.translate(VIEW_W / 2, 300);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, phaseTime / 6);
  ctx.textAlign = 'center';
  ctx.font = '900 84px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10,5,20,0.9)';
  ctx.strokeText(text, 0, 0);
  const grad = ctx.createLinearGradient(0, -60, 0, 20);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.5, '#ffc94d');
  grad.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = grad;
  ctx.fillText(text, 0, 0);
  if (sub) {
    ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    ctx.fillStyle = COLORS.white;
    ctx.strokeText(sub, 0, 44);
    ctx.fillText(sub, 0, 44);
  }
  ctx.restore();
}

export function drawControlsFooter(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,16,0.66)';
  roundRect(ctx, 24, VIEW_H - 46, VIEW_W - 48, 32, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,238,252,0.9)';
  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'P1 — A/D move · W jump · S crouch · F jab · G heavy · H special (hold A to block)      P2 — ←/→ move · ↑ jump · ↓ crouch · K jab · L heavy · ; special (hold ← to block)      M mute',
    VIEW_W / 2, VIEW_H - 24,
  );
  ctx.restore();
}
