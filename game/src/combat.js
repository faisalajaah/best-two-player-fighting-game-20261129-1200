// Ember Clash — combat: fighter state, hit resolution, projectiles, rounds.
// One job: decide what happens when two fighters interact. Rendering lives in
// render.js; input lives in input.js; this is the rules engine.
import {
  GROUND_Y, STAGE_LEFT, STAGE_RIGHT, GRAVITY, WALK_SPEED, JUMP_VELOCITY,
  ROUND_TIME, MAX_HEALTH, MAX_METER, SPECIAL_COST, MOVES, HIT_STOP, SHAKE,
} from './config.js';
import { FIGHTERS } from './fighters.js';

export function makeFighter(id, x, facing) {
  const def = FIGHTERS[id];
  return {
    id, def,
    x, y: GROUND_Y, vx: 0, vy: 0,
    facing,
    health: MAX_HEALTH,
    meter: 25, // start with a little meter so a special is reachable early
    roundsWon: 0,
    pose: 'idle',
    poseTime: 0,      // frames spent in the current attack pose
    attack: null,     // active move key, or null
    attackHit: false, // this attack already connected
    hitStun: 0,       // frames unable to act after being hit
    blockStun: 0,
    flash: 0,         // white-flash frames after a hit
    onGround: true,
    crouching: false,
    blocking: false,
    airborneAttack: false,
  };
}

export class Match {
  constructor(p1Id, p2Id, onEvent) {
    this.fighters = [
      makeFighter(p1Id, 420, 1),
      makeFighter(p2Id, 860, -1),
    ];
    this.round = 1;
    this.timer = ROUND_TIME * 60;
    this.phase = 'intro'; // intro | fight | roundEnd | matchEnd
    this.phaseTime = 0;
    this.roundWinner = -1;
    this.matchWinner = -1;
    this.projectiles = [];
    this.hitStop = 0;
    this.shake = 0;
    this.onEvent = onEvent || (() => {});
    this.announce = 'ROUND 1';
  }

  resetRound() {
    const [a, b] = this.fighters;
    const ids = [a.id, b.id];
    this.fighters = [
      makeFighter(ids[0], 420, 1),
      makeFighter(ids[1], 860, -1),
    ];
    this.fighters[0].roundsWon = a.roundsWon;
    this.fighters[1].roundsWon = b.roundsWon;
    this.timer = ROUND_TIME * 60;
    this.projectiles = [];
    this.phase = 'intro';
    this.phaseTime = 0;
    this.announce = `ROUND ${this.round}`;
    this.onEvent('round', { round: this.round });
  }

  startFight() {
    this.phase = 'fight';
    this.phaseTime = 0;
    this.announce = 'FIGHT!';
    this.onEvent('fight', {});
  }

  // One fixed 60 Hz step. intents: [{move, jump, crouch, blocking, jab, heavy, special} x2]
  step(intents) {
    this.phaseTime++;
    if (this.hitStop > 0) { this.hitStop--; return; }

    if (this.phase === 'intro') {
      if (this.phaseTime > 100) this.startFight();
      this._idleStep();
      return;
    }
    if (this.phase === 'roundEnd') {
      this._idleStep();
      if (this.phaseTime > 150) {
        if (this.matchWinner >= 0) {
          this.phase = 'matchEnd';
          this.phaseTime = 0;
        } else {
          this.round++;
          this.resetRound();
        }
      }
      return;
    }
    if (this.phase === 'matchEnd') { this._idleStep(); return; }

    // ---- fight phase ----
    this.timer--;
    if (this.timer <= 0) {
      this._endRound(this._timeUpWinner());
      return;
    }

    const [a, b] = this.fighters;
    // Face each other (only while both grounded and free).
    if (a.onGround && b.onGround && !a.attack && !b.attack) {
      a.facing = a.x < b.x ? 1 : -1;
      b.facing = -a.facing;
    }

    this._stepFighter(a, intents[0], b);
    this._stepFighter(b, intents[1], a);
    this._separateBodies();
    this._resolveMelee(a, b);
    this._resolveMelee(b, a);
    this._stepProjectiles();
    this._updatePoses();

    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.3) this.shake = 0;
  }

  _idleStep() {
    for (const f of this.fighters) {
      if (f.pose !== 'ko' && f.pose !== 'win') f.pose = 'idle';
      f.poseTime++;
    }
    this._stepProjectiles();
  }

  _stepFighter(f, intent, foe) {
    if (f.flash > 0) f.flash--;
    if (f.hitStun > 0) { f.hitStun--; f.pose = 'hit'; return; }
    if (f.blockStun > 0) { f.blockStun--; f.pose = 'block'; return; }

    f.crouching = intent.crouch && f.onGround;
    f.blocking = intent.blocking && f.onGround && !f.attack;

    // Attack in progress: advance its clock, spawn the projectile at the right frame.
    if (f.attack) {
      f.poseTime++;
      const mv = MOVES[f.attack];
      if (f.attack === 'fireball' && f.poseTime === mv.startup) {
        this._spawnProjectile(f);
      }
      if (f.poseTime >= mv.startup + mv.active + mv.recover) {
        f.attack = null;
        f.pose = 'idle';
        f.poseTime = 0;
      }
      return;
    }

    // Start a new attack.
    const tryAttack = (key, move) => {
      if (!intent[key]) return false;
      if (move === 'fireball' && f.meter < SPECIAL_COST) return false;
      if (move === 'fireball') f.meter -= SPECIAL_COST;
      f.attack = move;
      f.poseTime = 0;
      f.attackHit = false;
      f.pose = move === 'jab' ? 'jab' : move === 'heavy' ? 'heavy'
        : move === 'sweep' ? 'sweep' : move === 'airKick' ? 'airKick' : 'special';
      if (move === 'fireball') this.onEvent('special', { fighter: f });
      return true;
    };

    if (!f.onGround) {
      if (intent.heavy || intent.jab) { tryAttack('heavy', 'airKick'); }
    } else if (f.crouching && intent.heavy) {
      tryAttack('heavy', 'sweep');
    } else if (intent.special) {
      tryAttack('special', 'fireball');
    } else if (intent.heavy) {
      tryAttack('heavy', 'heavy');
    } else if (intent.jab) {
      tryAttack('jab', 'jab');
    }

    // Movement.
    const speed = WALK_SPEED * f.def.speed * (f.crouching ? 0.4 : 1);
    f.vx = f.attack ? 0 : intent.move * speed;
    if (intent.jump && f.onGround) {
      f.vy = JUMP_VELOCITY;
      f.onGround = false;
      this.onEvent('jump', { fighter: f });
    }

    // Physics.
    f.x += f.vx;
    f.y += f.vy;
    if (!f.onGround) {
      f.vy += GRAVITY;
      if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; f.onGround = true; }
    }
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
  }

  _separateBodies() {
    const [a, b] = this.fighters;
    const minDist = (a.def.width + b.def.width) / 2 + 6;
    const dx = b.x - a.x;
    if (Math.abs(dx) < minDist && a.onGround && b.onGround) {
      const push = (minDist - Math.abs(dx)) / 2;
      const dir = dx >= 0 ? 1 : -1;
      a.x = Math.max(STAGE_LEFT, a.x - push * dir);
      b.x = Math.min(STAGE_RIGHT, b.x + push * dir);
    }
  }

  _resolveMelee(att, def) {
    if (!att.attack || att.attackHit) return;
    if (att.attack === 'fireball') return; // projectile handles its own hit
    const mv = MOVES[att.attack];
    if (att.poseTime < mv.startup || att.poseTime >= mv.startup + mv.active) return;
    // Low sweep only hits a standing (non-blocking, non-crouching) foe... and
    // a crouching foe; a jumping foe dodges it.
    if (mv.low && !def.onGround) return;
    // Air kick only hits a grounded or airborne foe in front, same rule as others.
    const reach = mv.reach + (att.attack === 'airKick' ? 10 : 0);
    const dist = Math.abs(def.x - att.x);
    const inFront = Math.sign(def.x - att.x) === att.facing || dist < 20;
    const verticalOk = att.attack === 'airKick'
      ? def.y > GROUND_Y - 170
      : Math.abs(def.y - att.y) < 120;
    if (dist <= reach && inFront && verticalOk) {
      att.attackHit = true;
      this._applyHit(att, def, mv, att.x + att.facing * reach);
    }
  }

  _spawnProjectile(f) {
    this.projectiles.push({
      x: f.x + f.facing * 60,
      y: GROUND_Y - 110,
      vx: f.facing * 11,
      owner: f,
      life: 110,
      color: f.def.id === 'kira' ? '#ff7a1a' : '#7fd4ff',
    });
    this.onEvent('projectile', { fighter: f });
  }

  _stepProjectiles() {
    for (const p of this.projectiles) {
      p.x += p.vx;
      p.life--;
      for (const f of this.fighters) {
        if (f === p.owner) continue;
        if (Math.abs(f.x - p.x) < 46 && Math.abs(f.y - 90 - p.y) < 90) {
          this._applyHit(p.owner, f, MOVES.fireball, p.x);
          p.life = 0;
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 && p.x > 0 && p.x < 1280);
  }

  _applyHit(att, def, mv, hitX) {
    const blocked = def.blocking && def.onGround && mv.damage < 99;
    const chip = blocked ? 1 : 0;
    const dmg = blocked ? chip : mv.damage;
    def.health = Math.max(0, def.health - dmg);
    att.meter = Math.min(MAX_METER, att.meter + mv.meter);
    def.meter = Math.min(MAX_METER, def.meter + (blocked ? 3 : 6));

    const strength = mv.hitStop;
    this.hitStop = HIT_STOP[strength];
    this.shake = Math.max(this.shake, SHAKE[strength]);

    if (blocked) {
      def.blockStun = 10;
      def.pose = 'block';
      this.onEvent('block', { fighter: def, x: hitX });
    } else {
      def.hitStun = mv.damage >= 9 ? 16 : 10;
      def.pose = 'hit';
      def.flash = 6;
      def.x += att.facing * mv.knockback;
      def.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, def.x));
      this.onEvent('hit', { fighter: def, x: hitX, y: GROUND_Y - 120, strength, damage: dmg });
    }
    if (mv.damage >= 9) this.onEvent(mv.damage >= 12 ? 'specialHit' : 'heavyHit', { fighter: def });

    if (def.health <= 0) this._endRound(att === this.fighters[0] ? 0 : 1);
  }

  _timeUpWinner() {
    const [a, b] = this.fighters;
    if (a.health === b.health) return -1; // draw: nobody takes the round
    return a.health > b.health ? 0 : 1;
  }

  _endRound(winnerIdx) {
    this.roundWinner = winnerIdx;
    this.phase = 'roundEnd';
    this.phaseTime = 0;
    if (winnerIdx >= 0) {
      const winner = this.fighters[winnerIdx];
      const loser = this.fighters[1 - winnerIdx];
      winner.roundsWon++;
      winner.pose = 'win';
      loser.pose = 'ko';
      loser.attack = null;
      this.announce = winnerIdx === 0 ? 'K.O.!' : 'K.O.!';
      this.onEvent('ko', { winner, loser });
      if (winner.roundsWon >= 2) {
        this.matchWinner = winnerIdx;
        this.announce = `${winner.def.name} WINS!`;
      }
    } else {
      this.announce = 'DRAW';
      this.fighters[0].pose = 'idle';
      this.fighters[1].pose = 'idle';
    }
  }

  _updatePoses() {
    for (const f of this.fighters) {
      if (f.attack || f.hitStun > 0 || f.blockStun > 0) continue;
      if (!f.onGround) f.pose = 'jump';
      else if (f.crouching) f.pose = 'crouch';
      else if (f.blocking) f.pose = 'block';
      else if (Math.abs(f.vx) > 0.5) f.pose = 'walk';
      else f.pose = 'idle';
    }
  }
}
