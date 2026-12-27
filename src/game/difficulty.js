// Difficulty presets. Values were balanced with a bot player (tools/dev/balance.mjs).
import { AI } from './nurse.js';
import { TUNING } from './player.js';

export const DIFFICULTY = {
  easy: {
    label: 'Chill shift', desc: 'She\u2019s slower, notices you later and gives up sooner.',
    ai: { chase: 3.5, spotMul: 0.5, range: 10, rangeCrouch: 5, hearMul: 0.65, findMul: 0.65, loseTime: 2.2, checks: 2, fakeLeave: 0.15, stuckMul: 1.4, breathBonus: 0.15, searchRadius: 6, intuition: 0, alertTime: 1.4 },
    player: { staminaTime: 9, staminaRegen: 3.2 },
  },
  normal: {
    label: 'Rage but winnable', desc: 'The intended experience.',
    ai: { chase: 4.3, spotMul: 1, range: 15, rangeCrouch: 8, hearMul: 1, findMul: 1, loseTime: 3.2, checks: 3, fakeLeave: 0.45, stuckMul: 1, breathBonus: 0.3, searchRadius: 7, intuition: 0.12, alertTime: 0.85 },
    player: { staminaTime: 6.5, staminaRegen: 4.5 },
  },
  hard: {
    label: 'Pure rage', desc: 'Faster, sharper, and she checks everywhere.',
    ai: { chase: 4.8, spotMul: 1.5, range: 18, rangeCrouch: 9.5, hearMul: 1.35, findMul: 1.25, loseTime: 5, checks: 4, fakeLeave: 0.75, stuckMul: 0.75, breathBonus: 0.4, searchRadius: 10, intuition: 0.4, alertTime: 0.6 },
    player: { staminaTime: 5.5, staminaRegen: 5.5 },
  },
};

export function applyDifficulty(key) {
  const d = DIFFICULTY[key] || DIFFICULTY.normal;
  const { chase, ...rest } = d.ai;
  Object.assign(AI, rest);
  AI.speed.chase = chase;
  AI.speed.toLast = Math.min(chase - 0.6, 3.6);
  Object.assign(TUNING, d.player);
  return d;
}
