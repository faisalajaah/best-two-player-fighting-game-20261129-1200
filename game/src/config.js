// Ember Clash — shared constants: stage geometry, timing, balance numbers.
// One job: every magic number the rest of the game agrees on lives here.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 620;
export const STAGE_LEFT = 60;
export const STAGE_RIGHT = 1220;
export const GRAVITY = 0.9;
export const WALK_SPEED = 4.6;
export const JUMP_VELOCITY = -16.5;
export const ROUND_TIME = 60;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;

// Hit-stop (frozen frames) and screen shake per impact strength.
export const HIT_STOP = { light: 4, heavy: 8, special: 10, blocked: 2 };
export const SHAKE = { light: 2, heavy: 6, special: 9 };

// Move table: reach in px, damage, startup/active/recovery frames, knockback.
export const MOVES = {
  jab:    { reach: 78,  damage: 4,  startup: 4,  active: 4,  recover: 9,  knockback: 3,  hitStop: 'light',  meter: 8 },
  heavy:  { reach: 108, damage: 9,  startup: 10, active: 5,  recover: 16, knockback: 8,  hitStop: 'heavy', meter: 12 },
  sweep:  { reach: 96,  damage: 7,  startup: 8,  active: 5,  recover: 18, knockback: 6,  hitStop: 'heavy', meter: 10, low: true },
  airKick:{ reach: 92,  damage: 7,  startup: 3,  active: 8,  recover: 6,  knockback: 7,  hitStop: 'heavy', meter: 10 },
  fireball:{ reach: 0,  damage: 12, startup: 14, active: 2,  recover: 22, knockback: 10, hitStop: 'special', meter: 0 },
};

export const COLORS = {
  skyTop: '#1a1033',
  skyMid: '#3b1d4e',
  skyLow: '#7a2d3f',
  floor: '#241a2e',
  floorLine: '#3a2b47',
  hudBack: 'rgba(8,6,16,0.72)',
  gold: '#ffc94d',
  white: '#f4eefc',
};
