// Ember Clash — fighter definitions and pose drawing.
// One job: who the fighters are (original characters, stats, palettes) and how
// each body pose looks. No game logic here; combat.js decides what a pose means.
import { GROUND_Y } from './config.js';

export const FIGHTERS = {
  kira: {
    id: 'kira',
    name: 'KIRA',
    title: 'the Ember Blade',
    // Lean, tall duellist; flame crest, long coat, slim silhouette.
    height: 148,
    width: 44,
    speed: 1.06,
    skin: '#f2b98a',
    cloth: '#d83a2c',
    clothDark: '#8f1f16',
    accent: '#ffb347',
    hair: '#ff7a1a',
    weapon: 'blade',
    intro: 'A travelling sword-dancer who fights with festival fire.',
  },
  bram: {
    id: 'bram',
    name: 'BRAM',
    title: 'the Stone Ox',
    // Broad, heavy brawler; horned helm, wide shoulders, bulky silhouette.
    height: 138,
    width: 62,
    speed: 0.94,
    skin: '#c98d5f',
    cloth: '#2e6fb0',
    clothDark: '#173f6b',
    accent: '#7fd4ff',
    hair: '#e8e4d8',
    weapon: 'fists',
    intro: 'A dockside strongman who arm-wrestled a crane and won.',
  },
};

export const FIGHTER_IDS = Object.keys(FIGHTERS);

// Pose names the renderer understands. combat.js sets fighter.pose; render.js
// draws it. Every pose is a set of limb angles drawn procedurally below.
export const POSES = [
  'idle', 'walk', 'jump', 'crouch', 'block', 'jab', 'heavy', 'sweep',
  'airKick', 'special', 'hit', 'ko', 'win',
];

// Draw one fighter at (x, groundY) facing `facing` (+1 right, -1 left).
// `t` is the animation clock in frames; `posePhase` is 0..1 through an attack.
export function drawFighter(ctx, def, x, groundY, facing, pose, t, posePhase, flash) {
  const h = def.height;
  const s = h / 148; // scale body parts to the fighter's height
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(facing * s, s);

  const bob = pose === 'idle' ? Math.sin(t * 0.08) * 2 : 0;
  const crouchDrop = pose === 'crouch' || pose === 'sweep' ? 26 : 0;
  const y0 = -h + bob * 0 + crouchDrop * 0; // feet stay on the ground line
  void y0;

  const body = flash ? '#ffffff' : def.cloth;
  const dark = flash ? '#ffe9a8' : def.clothDark;
  const skin = flash ? '#ffffff' : def.skin;
  const accent = flash ? '#ffffff' : def.accent;

  // Shadow ellipse (drawn in world space, before the facing flip matters).
  ctx.restore();
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 6, 46 * s, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(facing * s, s);

  const hipY = -72 + crouchDrop;
  const shoulderY = -118 + crouchDrop * 0.7;
  const headY = -136 + crouchDrop * 0.7;

  if (pose === 'ko') {
    drawKnockedOut(ctx, def, body, dark, skin, accent);
    ctx.restore();
    return;
  }

  // ---- legs ----
  const walkSwing = pose === 'walk' ? Math.sin(t * 0.35) * 14 : 0;
  const legSpread = pose === 'crouch' || pose === 'sweep' ? 16 : 8;
  drawLeg(ctx, -legSpread + walkSwing, hipY, dark, pose, 'back');
  drawLeg(ctx, legSpread - walkSwing, hipY, dark, pose, 'front');

  // ---- torso ----
  ctx.fillStyle = body;
  roundRect(ctx, -17, shoulderY - 4, 34, hipY - shoulderY + 12, 9);
  ctx.fill();
  // belt / sash
  ctx.fillStyle = accent;
  ctx.fillRect(-17, hipY - 2, 34, 7);
  // chest plate for Bram, coat tails for Kira
  if (def.id === 'bram') {
    ctx.fillStyle = dark;
    roundRect(ctx, -14, shoulderY + 2, 28, 26, 6);
    ctx.fill();
  } else {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-17, hipY - 8);
    ctx.lineTo(-24, -34);
    ctx.lineTo(-12, -34);
    ctx.lineTo(-6, hipY - 8);
    ctx.closePath();
    ctx.fill();
  }

  // ---- arms depend on pose ----
  drawArms(ctx, def, shoulderY, pose, posePhase, skin, body, accent);

  // ---- head ----
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(4, headY, 13, 0, Math.PI * 2);
  ctx.fill();
  // headband / helm
  if (def.id === 'kira') {
    ctx.fillStyle = def.hair;
    // flame crest sweeping back
    ctx.beginPath();
    ctx.moveTo(-8, headY - 8);
    ctx.quadraticCurveTo(-26, headY - 30, -6, headY - 16);
    ctx.quadraticCurveTo(2, headY - 26, 10, headY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-9, headY - 6, 26, 4);
  } else {
    ctx.fillStyle = '#d8d2c2';
    ctx.beginPath();
    ctx.arc(4, headY - 2, 14, Math.PI, 0);
    ctx.fill();
    // horns
    ctx.strokeStyle = '#efe9d6';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-8, headY - 10);
    ctx.quadraticCurveTo(-20, headY - 22, -26, headY - 14);
    ctx.moveTo(16, headY - 10);
    ctx.quadraticCurveTo(28, headY - 22, 34, headY - 14);
    ctx.stroke();
  }
  // eye
  ctx.fillStyle = '#1a1020';
  ctx.fillRect(10, headY - 3, 4, 3);

  ctx.restore();
}

function drawLeg(ctx, footX, hipY, color, pose, which) {
  const kneeY = hipY + 26;
  let footY = 0;
  let bend = 0;
  if (pose === 'jump') { footY = -18; bend = 10; }
  if (pose === 'crouch' || pose === 'sweep') { footY = -6; bend = 8; }
  if (pose === 'heavy' && which === 'front') { footX += 26; footY = -30; }
  if (pose === 'airKick' && which === 'front') { footX += 34; footY = -26; }
  if (pose === 'sweep' && which === 'front') { footX += 30; footY = -8; }
  ctx.strokeStyle = color;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, hipY + 4);
  ctx.lineTo(footX * 0.5 + bend, kneeY);
  ctx.lineTo(footX, footY);
  ctx.stroke();
}

function drawArms(ctx, def, shoulderY, pose, phase, skin, body, accent) {
  const front = { x: 14, y: shoulderY + 8 };
  const back = { x: -12, y: shoulderY + 8 };
  ctx.lineCap = 'round';

  const arm = (from, toX, toY, color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    const midX = (from.x + toX) / 2;
    const midY = (from.y + toY) / 2 + 6;
    ctx.quadraticCurveTo(midX, midY, toX, toY);
    ctx.stroke();
  };

  if (pose === 'jab') {
    const ext = 30 + Math.sin(Math.min(phase, 1) * Math.PI) * 22;
    arm(front, front.x + ext, front.y + 2, skin, 9);
    arm(back, back.x - 6, back.y + 16, body, 10);
    if (def.weapon === 'blade') {
      ctx.strokeStyle = '#e8ecff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(front.x + ext, front.y + 2);
      ctx.lineTo(front.x + ext + 26, front.y - 4);
      ctx.stroke();
    }
  } else if (pose === 'heavy' || pose === 'airKick') {
    const ext = 26 + Math.sin(Math.min(phase, 1) * Math.PI) * 20;
    arm(front, front.x + ext, front.y - 6, skin, 10);
    arm(back, back.x - 4, back.y + 18, body, 10);
    if (def.weapon === 'blade' && pose === 'heavy') {
      ctx.strokeStyle = '#e8ecff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(front.x + ext, front.y - 6);
      ctx.lineTo(front.x + ext + 30, front.y - 18);
      ctx.stroke();
    }
  } else if (pose === 'sweep') {
    arm(front, front.x + 18, front.y + 26, skin, 9);
    arm(back, back.x - 14, back.y + 10, body, 10);
  } else if (pose === 'special') {
    const glow = Math.sin(Math.min(phase, 1) * Math.PI);
    arm(front, front.x + 30, front.y - 2, skin, 9);
    arm(back, back.x + 22, back.y - 4, skin, 9);
    ctx.fillStyle = `rgba(255,${140 + Math.floor(glow * 80)},40,${0.5 + glow * 0.5})`;
    ctx.beginPath();
    ctx.arc(front.x + 38, front.y - 2, 10 + glow * 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(front.x + 38, front.y - 2, 5 + glow * 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose === 'block') {
    arm(front, front.x + 6, front.y - 22, skin, 9);
    arm(back, back.x + 2, back.y - 26, skin, 9);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(front.x + 2, front.y - 14, 16, -1.2, 1.2);
    ctx.stroke();
  } else if (pose === 'hit') {
    arm(front, front.x - 8, front.y - 18, skin, 9);
    arm(back, back.x - 12, back.y + 6, body, 10);
  } else if (pose === 'win') {
    arm(front, front.x + 4, front.y - 34, skin, 9);
    arm(back, back.x - 2, back.y - 30, skin, 9);
  } else {
    // idle / walk / jump / crouch: relaxed guard
    const swing = pose === 'walk' ? Math.sin(performance.now() * 0.012) * 4 : 0;
    const guardY = pose === 'crouch' ? front.y + 14 : front.y + 6;
    arm(front, front.x + 10, guardY + swing, skin, 9);
    arm(back, back.x - 2, back.y + 12 - swing, body, 10);
  }
}

function drawKnockedOut(ctx, def, body, dark, skin, accent) {
  // Lying flat on the ground, face up, arms sprawled.
  ctx.fillStyle = dark;
  roundRect(ctx, -52, -16, 104, 20, 10);
  ctx.fill();
  ctx.fillStyle = body;
  roundRect(ctx, -30, -20, 56, 22, 8);
  ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(56, -8, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = skin;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-30, -10);
  ctx.lineTo(-52, -26);
  ctx.moveTo(20, -12);
  ctx.lineTo(44, -26);
  ctx.stroke();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-52, 0);
  ctx.lineTo(-70, -6);
  ctx.moveTo(52, 0);
  ctx.lineTo(70, -4);
  ctx.stroke();
  // dizzy stars
  ctx.fillStyle = accent;
  for (let i = 0; i < 3; i++) {
    const a = -0.6 - i * 0.5;
    ctx.beginPath();
    ctx.arc(56 + Math.cos(a) * 22, -26 + Math.sin(a) * 10, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
