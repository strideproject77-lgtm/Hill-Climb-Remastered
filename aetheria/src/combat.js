// Pure game rules (no DOM) so they can be unit tested.
import { CORES, FIGHTERS } from './data.js';

export const MAX_LEVEL = 100;
export const xpToNext = level => Math.round(40 + level * 22 + level * level * 1.6);

export function newProfile(fighter = 'blade') {
  return { fighter, level: 1, xp: 0, coins: 0, points: 0,
    stats: { strength: 0, vitality: 0, power: 0, spirit: 0 },
    core: 'ember', owned: ['ember'], quest: null, seen: ['azure'], bosses: [] };
}

export function gainXp(profile, amount) {
  let levels = 0;
  profile.xp += amount;
  while (profile.level < MAX_LEVEL && profile.xp >= xpToNext(profile.level)) {
    profile.xp -= xpToNext(profile.level);
    profile.level++; profile.points += 3; levels++;
  }
  if (profile.level >= MAX_LEVEL) profile.xp = 0;
  return levels;
}

export function derived(profile) {
  const f = FIGHTERS[profile.fighter], s = profile.stats, L = profile.level - 1;
  return {
    maxHp: f.hp + L * 9 + s.vitality * 12,
    maxEssence: 100 + L * 2 + s.spirit * 8,
    regen: 9 + s.spirit * .5,
    melee: f.melee * (1 + L * .045 + s.strength * .06),
    skillScale: 1 + L * .035 + s.power * .06,
    speed: f.speed
  };
}

export function spendPoint(profile, stat) {
  if (profile.points < 1 || !(stat in profile.stats)) return false;
  profile.points--; profile.stats[stat]++;
  return true;
}

export function buyCore(profile, id) {
  const core = CORES[id];
  if (!core) return 'unknown';
  if (profile.owned.includes(id)) { profile.core = id; return 'equipped'; }
  if (profile.level < core.level) return 'level';
  if (profile.coins < core.price) return 'coins';
  profile.coins -= core.price; profile.owned.push(id); profile.core = id;
  return 'bought';
}
