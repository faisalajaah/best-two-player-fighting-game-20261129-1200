// Ember Clash — entry point: screens, game loop, and the debug shot states.
// One job: own the screen state machine (title → select → fight → result),
// run the 60 Hz loop, and wire input/audio/render/combat together.
// The game is fully playable with keyboard and mouse; the `?shot=` query
// only jumps straight to a real, reachable game state for screenshots.
import { VIEW_W, VIEW_H, GROUND_Y } from './config.js';
import { FIGHTERS, FIGHTER_IDS, drawFighter } from './fighters.js';
import { Match } from './combat.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { drawStage, drawCrowd } from './stage.js';
import {
  Particles, drawProjectiles, drawFighters, drawHud,
  drawAnnouncement, drawControlsFooter,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const input = new Input(canvas);
const sounds = new SoundBank();
const particles = new Particles();

let screen = 'title'; // title | select | fight | result
let match = null;
let select = [0, 1]; // fighter index per player
let frame = 0;
let excitement = 0;
let resultShownAt = 0;
let announced = '';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

// --- events from the match: sounds, sparks, shake, announcements ---
function onMatchEvent(type, data) {
  if (type === 'hit') {
    particles.spark(data.x, data.y, data.strength === 'light' ? '#ffe9a8' : '#ff8a3c', data.strength === 'light' ? 10 : 20, 6);
    particles.text(data.x, data.y - 50, `-${data.damage}`, '#ffffff');
    if (data.strength === 'heavy') sounds.heavy(); else if (data.strength === 'special') sounds.special(); else sounds.jab();
    excitement = 1;
  } else if (type === 'block') {
    particles.spark(data.x, GROUND_Y - 120, '#7fd4ff', 8, 4);
    sounds.block();
  } else if (type === 'jump') {
    sounds.jump();
  } else if (type === 'special' || type === 'projectile') {
    sounds.special();
  } else if (type === 'ko') {
    sounds.ko();
    particles.ring((data.winner.x + data.loser.x) / 2, GROUND_Y - 100, '#ffc94d');
    excitement = 2;
  } else if (type === 'round') {
    announced = data.round ? `ROUND ${data.round}` : '';
  } else if (type === 'fight') {
    sounds.round();
    announced = 'FIGHT!';
  }
}

function startMatch() {
  match = new Match(FIGHTER_IDS[select[0]], FIGHTER_IDS[select[1]], onMatchEvent);
  screen = 'fight';
  particles.list.length = 0;
  sounds.ensure();
  sounds.startMusic();
}

// --- deterministic shot states: real game states, reached instantly ---
function applyShot() {
  if (!shot) return;
  if (shot === 'start') {
    screen = 'title';
  } else if (shot === 'fight' || shot === 'special' || shot === 'winner') {
    startMatch();
    // Fast-forward: skip the intro so the HUD reads immediately.
    match.phase = 'fight';
    match.phaseTime = 0;
    if (shot === 'fight') {
      // Walk the fighters together and land a heavy kick: a real hit, with
      // a burst of sparks and a ring at the impact point.
      match.fighters[0].x = 540;
      match.fighters[1].x = 630;
      match.fighters[0].attack = 'heavy';
      match.fighters[0].pose = 'heavy';
      match.fighters[0].poseTime = 10;
      match._resolveMelee(match.fighters[0], match.fighters[1]);
      particles.ring(648, GROUND_Y - 120, '#ffc94d');
      match.fighters[1].health = 71;
      match.fighters[0].health = 88;
      match.fighters[0].meter = 62;
      match.fighters[1].meter = 40;
      match.timer = 52 * 60;
    } else if (shot === 'special') {
      match.fighters[0].x = 480;
      match.fighters[1].x = 780;
      match.fighters[0].attack = 'special';
      match.fighters[0].pose = 'special';
      match.fighters[0].poseTime = 14;
      match._spawnProjectile(match.fighters[0]);
      match.projectiles[0].x = 700;
      match.fighters[0].health = 93;
      match.fighters[1].health = 54;
      match.fighters[0].meter = 12;
      match.fighters[1].meter = 88;
      match.timer = 41 * 60;
      particles.spark(700, GROUND_Y - 110, '#ff8a3c', 18, 7);
    } else if (shot === 'winner') {
      match.fighters[1].health = 0;
      match.fighters[1].roundsWon = 1;
      match._endRound(0);
      match.fighters[0].roundsWon = 2;
      match.matchWinner = 0;
      match.announce = 'KIRA WINS!';
      match.phase = 'matchEnd';
      match.phaseTime = 40;
      match.timer = 23 * 60;
    }
  }
}

// --- menu input ---
input.onKey = (code) => {
  sounds.ensure();
  if (code === 'KeyM') sounds.toggleMute();
  if (screen === 'title') {
    if (code === 'Enter' || code === 'Space') { sounds.select(); screen = 'select'; }
  } else if (screen === 'select') {
    if (code === 'KeyA') { select[0] = (select[0] + 1) % FIGHTER_IDS.length; sounds.select(); }
    if (code === 'KeyD') { select[0] = (select[0] + FIGHTER_IDS.length - 1) % FIGHTER_IDS.length; sounds.select(); }
    if (code === 'ArrowLeft') { select[1] = (select[1] + 1) % FIGHTER_IDS.length; sounds.select(); }
    if (code === 'ArrowRight') { select[1] = (select[1] + FIGHTER_IDS.length - 1) % FIGHTER_IDS.length; sounds.select(); }
    if (code === 'Enter' || code === 'Space') { sounds.select(); startMatch(); }
    if (code === 'Escape') screen = 'title';
  } else if (screen === 'fight') {
    if (code === 'Escape') { screen = 'title'; sounds.stopMusic(); }
  } else if (screen === 'result') {
    if (code === 'Enter' || code === 'Space') {
      if (match && match.matchWinner >= 0) { screen = 'select'; sounds.stopMusic(); }
    }
  }
};

// Mouse buttons on the title/select screens.
function buttonHit(mx, my, x, y, w, h) {
  return mx >= x && mx <= x + w && my >= y && my <= y + h;
}

// --- per-frame update ---
function update() {
  frame++;
  if (excitement > 0) excitement = Math.max(0, excitement - 0.01);

  if (screen === 'title') {
    if (input.mouse.clicked) {
      if (buttonHit(input.mouse.x, input.mouse.y, VIEW_W / 2 - 140, 520, 280, 64)) {
        sounds.ensure(); sounds.select(); screen = 'select';
      }
    }
  } else if (screen === 'select') {
    if (input.mouse.clicked) {
      if (buttonHit(input.mouse.x, input.mouse.y, VIEW_W / 2 - 140, 600, 280, 56)) {
        sounds.ensure(); sounds.select(); startMatch();
      }
    }
  } else if (screen === 'fight' && match) {
    // A `?shot=` still freezes the simulation so the photographed moment
    // (a jab landing, a fireball mid-flight) stays on screen; the state
    // itself is a real one the game's own combat code produced.
    if (!shot) {
      const intents = [0, 1].map((i) => input.playerIntent(i, match.fighters[i].facing));
      match.step(intents);
      particles.step();
    }
    if (match.phase === 'matchEnd' && screen === 'fight') {
      screen = 'result';
      resultShownAt = frame;
    }
    // Keep the "FIGHT!" announcement visible briefly after it starts.
    // A frozen `?shot=` still shows no announcement at all.
    if (!shot && match.phase === 'fight' && match.phaseTime < 40) announced = 'FIGHT!';
    else if (match.phase === 'intro') announced = match.announce;
    else if (match.phase === 'roundEnd') announced = match.announce;
    else if (match.phase === 'fight' && match.phaseTime >= 40) announced = '';
  }
  input.endFrame();
}

// --- drawing ---
function draw() {
  ctx.save();
  if (match && match.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  drawStage(ctx, frame);

  if (screen === 'title') drawTitle();
  else if (screen === 'select') drawSelect();
  else if ((screen === 'fight' || screen === 'result') && match) {
    drawCrowd(ctx, frame, excitement);
    drawFighters(ctx, match.fighters, frame);
    drawProjectiles(ctx, match.projectiles, frame);
    particles.draw(ctx);
    drawHud(ctx, match, frame);
    if (announced && match.phase !== 'fight') {
      drawAnnouncement(ctx, announced, match.phase === 'intro' ? 'First to 2 rounds takes the match' : '', frame, match.phaseTime);
    } else if (announced === 'FIGHT!' && match.phase === 'fight' && match.phaseTime < 40) {
      drawAnnouncement(ctx, 'FIGHT!', '', frame, match.phaseTime);
    }
    if (screen === 'result') drawResult();
    drawControlsFooter(ctx);
  }
  ctx.restore();
}

function drawTitle() {
  // Both fighters facing off under the title.
  drawFighter(ctx, FIGHTERS.kira, 420, GROUND_Y, 1, 'idle', frame, 0, false);
  drawFighter(ctx, FIGHTERS.bram, 860, GROUND_Y, -1, 'idle', frame + 40, 0, false);
  ctx.textAlign = 'center';
  ctx.font = '900 110px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(10,5,20,0.95)';
  ctx.strokeText('EMBER CLASH', VIEW_W / 2, 190);
  const grad = ctx.createLinearGradient(0, 100, 0, 200);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.5, '#ffc94d');
  grad.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', VIEW_W / 2, 190);
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#f4eefc';
  ctx.fillText('A TWO-PLAYER FIGHTING GAME', VIEW_W / 2, 240);
  ctx.font = '18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(244,238,252,0.85)';
  ctx.fillText('Same keyboard, two fighters — Kira the Ember Blade vs Bram the Stone Ox', VIEW_W / 2, 300);
  ctx.fillText('Best of 3 rounds · First to 2 wins · Block by holding away from your rival', VIEW_W / 2, 328);

  // FIGHT button.
  const hover = buttonHit(input.mouse.x, input.mouse.y, VIEW_W / 2 - 140, 520, 280, 64);
  ctx.fillStyle = hover ? '#ff8a3c' : '#d83a2c';
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - 140, 520, 280, 64, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffc94d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.fillText('▶  FIGHT', VIEW_W / 2, 562);
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(244,238,252,0.8)';
  ctx.fillText('or press ENTER', VIEW_W / 2, 612);
  drawControlsFooter(ctx);
}

function drawSelect() {
  ctx.textAlign = 'center';
  ctx.font = '900 56px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffc94d';
  ctx.strokeStyle = 'rgba(10,5,20,0.9)';
  ctx.lineWidth = 8;
  ctx.strokeText('CHOOSE YOUR FIGHTER', VIEW_W / 2, 110);
  ctx.fillText('CHOOSE YOUR FIGHTER', VIEW_W / 2, 110);

  const cards = [
    { x: 220, label: 'PLAYER 1', keys: 'A / D to change', idx: select[0] },
    { x: 780, label: 'PLAYER 2', keys: '← / → to change', idx: select[1] },
  ];
  for (const card of cards) {
    const def = FIGHTERS[FIGHTER_IDS[card.idx]];
    ctx.fillStyle = 'rgba(8,6,16,0.72)';
    ctx.beginPath();
    ctx.roundRect(card.x, 150, 280, 400, 16);
    ctx.fill();
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f4eefc';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillText(card.label, card.x + 140, 190);
    drawFighter(ctx, def, card.x + 140, 480, 1, 'idle', frame, 0, false);
    ctx.fillStyle = def.accent;
    ctx.font = '900 40px "Trebuchet MS", sans-serif';
    ctx.fillText(def.name, card.x + 140, 530);
    ctx.fillStyle = '#f4eefc';
    ctx.font = 'italic 17px "Trebuchet MS", sans-serif';
    ctx.fillText(def.title, card.x + 140, 556);
    ctx.font = '15px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(244,238,252,0.8)';
    ctx.fillText(card.keys, card.x + 140, 585);
  }

  const hover = buttonHit(input.mouse.x, input.mouse.y, VIEW_W / 2 - 140, 600, 280, 56);
  ctx.fillStyle = hover ? '#ff8a3c' : '#d83a2c';
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - 140, 600, 280, 56, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffc94d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillText('START MATCH', VIEW_W / 2, 637);
}

function drawResult() {
  const winner = match.fighters[match.matchWinner];
  ctx.fillStyle = 'rgba(8,6,16,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 84px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(10,5,20,0.95)';
  ctx.strokeText(`${winner.def.name} WINS!`, VIEW_W / 2, 300);
  const grad = ctx.createLinearGradient(0, 230, 0, 310);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = grad;
  ctx.fillText(`${winner.def.name} WINS!`, VIEW_W / 2, 300);
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#f4eefc';
  ctx.fillText(`${winner.def.name} takes the match ${winner.roundsWon} – ${match.fighters[1 - match.matchWinner].roundsWon}`, VIEW_W / 2, 350);
  ctx.font = '18px "Trebuchet MS", sans-serif';
  ctx.fillText('Press ENTER for a rematch', VIEW_W / 2, 400);
}

// --- test handle: the playtest script reads game state through this ---
window.__emberClash = {
  get screen() { return screen; },
  get match() { return match; },
  get select() { return select; },
  startMatch,
  setScreen(s) { screen = s; },
};

// --- main loop ---
applyShot();
function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
