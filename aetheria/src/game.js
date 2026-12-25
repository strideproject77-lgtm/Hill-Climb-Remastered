// Simulation: player, enemies, skills and quests. Rendering and DOM live elsewhere.
import { WORLD, REGIONS, islandAt, clampWorld, distance } from './world.js';
import { CORES, FIGHTERS } from './data.js';
import { derived, gainXp } from './combat.js';

const rand = (a, b) => a + Math.random() * (b - a);

export function spawnEnemies() {
  const list = [];
  for (const island of WORLD.islands) {
    const region = REGIONS[island.id], L = island.level;
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + .6, r = .4 + (i % 3) * .16;
      list.push(makeEnemy(island, region.foe, island.x + Math.cos(a) * island.rx * r, island.y + Math.sin(a) * island.ry * r, L, false));
    }
    list.push(makeEnemy(island, region.boss, island.x + island.rx * .5, island.y - island.ry * .35, L + 4, true));
  }
  return list;
}

function makeEnemy(island, name, x, y, level, boss) {
  const hp = Math.round((48 + level * 11) * (boss ? 7 : 1));
  return { island: island.id, name, boss, level, x, y, homeX: x, homeY: y, hp, maxHp: hp,
    damage: (5 + level * .9) * (boss ? 1.7 : 1), alive: true, respawn: 0, windup: 0, cooldown: rand(.5, 1.5),
    slow: 0, flash: 0, facing: 0, moving: false };
}

export function createGame(profile, hooks = {}) {
  const home = WORLD.landmarks[0];
  const game = {
    profile, time: 0,
    player: { x: home.x, y: home.y + 90, facing: 0, moving: false, sailing: false, hp: 0, essence: 0,
      swing: 0, attackWait: 0, dashWait: 0, dashTime: 0, invuln: 0, hurtAge: 9, cooldowns: [0, 0, 0], combo: 0, comboTime: 0 },
    enemies: spawnEnemies(), shots: [], effects: [], texts: [], strikes: [],
    notify: hooks.notify || (() => {}), changed: hooks.changed || (() => {})
  };
  const d = derived(profile);
  game.player.hp = d.maxHp; game.player.essence = d.maxEssence;
  return game;
}

export function nearestEnemy(game, range) {
  let best = null, bestD = range;
  for (const e of game.enemies) {
    if (!e.alive) continue;
    const d = distance(game.player, e);
    if (d < bestD) { best = e; bestD = d; }
  }
  return best;
}

function aim(game, range) {
  const p = game.player, t = nearestEnemy(game, range);
  if (t) p.facing = Math.atan2(t.y - p.y, t.x - p.x);
  return t;
}

export function hurtEnemy(game, e, amount, color = '#fff') {
  if (!e.alive) return;
  const dmg = Math.round(amount * rand(.9, 1.1));
  e.hp -= dmg; e.flash = .12;
  game.texts.push({ x: e.x + rand(-16, 16), y: e.y - 62, text: String(dmg), color, life: .8 });
  if (e.hp > 0) return;
  e.alive = false; e.respawn = e.boss ? 90 : 14;
  burst(game, e.x, e.y, 70, color);
  const profile = game.profile;
  const xp = Math.round((14 + e.level * 5) * (e.boss ? 8 : 1));
  const coins = Math.round((8 + e.level * 2) * (e.boss ? 10 : 1));
  profile.coins += coins;
  reward(game, xp);
  if (e.boss && !profile.bosses.includes(e.island)) { profile.bosses.push(e.island); game.notify(`BOSS DOWN: ${e.name}!`); }
  const q = profile.quest;
  if (q && q.island === e.island && !e.boss && ++q.done >= q.need) {
    profile.quest = null; profile.coins += q.coins; reward(game, q.xp);
    game.notify(`Quest complete! +${q.coins} coins`);
  }
  game.changed();
}

function reward(game, xp) {
  if (!gainXp(game.profile, xp)) return;
  const d = derived(game.profile);
  game.player.hp = d.maxHp; game.player.essence = d.maxEssence;
  game.notify(`LEVEL UP! Lv ${game.profile.level} · stat points ready`);
}

export function startQuest(game, islandId) {
  const island = WORLD.islands.find(i => i.id === islandId);
  game.profile.quest = { island: islandId, done: 0, need: 5, xp: 60 + island.level * 45, coins: 90 + island.level * 16 };
  game.notify(`Quest: defeat 5 ${REGIONS[islandId].foe}`);
  game.changed();
}

function burst(game, x, y, radius, color) { game.effects.push({ type: 'ring', x, y, r: 8, max: radius, life: .35, color }); }

export function attack(game) {
  const p = game.player;
  if (p.attackWait > 0 || p.sailing) return;
  const f = FIGHTERS[game.profile.fighter], d = derived(game.profile);
  p.combo = p.comboTime > 0 ? (p.combo + 1) % 3 : 0; p.comboTime = .8;
  p.attackWait = f.swing; p.swing = 1;
  aim(game, f.reach + 60);
  const finisher = p.combo === 2;
  for (const e of game.enemies) {
    if (!e.alive || distance(p, e) > f.reach + (e.boss ? 30 : 0)) continue;
    const diff = Math.atan2(Math.sin(Math.atan2(e.y - p.y, e.x - p.x) - p.facing), Math.cos(Math.atan2(e.y - p.y, e.x - p.x) - p.facing));
    if (Math.abs(diff) > 1.3) continue;
    hurtEnemy(game, e, d.melee * (finisher ? 1.8 : 1));
    if (!e.boss) { e.x += Math.cos(p.facing) * (finisher ? 55 : 14); e.y += Math.sin(p.facing) * (finisher ? 55 : 14); }
  }
  game.effects.push({ type: 'slash', x: p.x, y: p.y - 8, a: p.facing, r: f.reach, life: .18, color: finisher ? '#ffd166' : '#ffffff' });
}

export function dash(game) {
  const p = game.player;
  if (p.dashWait > 0) return;
  p.dashWait = 1.4; p.dashTime = .16; p.invuln = Math.max(p.invuln, .3);
  burst(game, p.x, p.y, 46, '#cfe8ff');
}

export function useSkill(game, index) {
  const p = game.player, profile = game.profile, core = CORES[profile.core], s = core.skills[index];
  if (!s || p.sailing) return false;
  if (profile.level < s.level) { game.notify(`${s.name} unlocks at Lv ${s.level}`); return false; }
  if (p.cooldowns[index] > 0) return false;
  if (p.essence < s.cost) { game.notify('Not enough essence'); return false; }
  p.essence -= s.cost; p.cooldowns[index] = s.cooldown; p.swing = 1;
  const damage = s.damage * derived(profile).skillScale, color = core.color;
  const target = aim(game, 560), a = p.facing;
  game.effects.push({ type: 'name', x: p.x, y: p.y - 85, text: s.name.toUpperCase(), life: .9, color });
  if (s.kind === 'shot') {
    for (let i = 0; i < s.count; i++) {
      const b = a + (i - (s.count - 1) / 2) * .18;
      game.shots.push({ x: p.x, y: p.y - 10, vx: Math.cos(b) * s.speed, vy: Math.sin(b) * s.speed, life: 620 / s.speed,
        size: s.size, damage, color, slow: s.slow || 0, pierce: s.pierce, hit: new Set() });
    }
  } else if (s.kind === 'nova') {
    burst(game, p.x, p.y, s.radius, color);
    area(game, p.x, p.y, s.radius, damage, color, s);
  } else if (s.kind === 'rain') {
    const cx = target ? target.x : p.x + Math.cos(a) * 220, cy = target ? target.y : p.y + Math.sin(a) * 220;
    for (let i = 0; i < s.count; i++) {
      const ang = i * 2.399, r = i ? s.spread * Math.sqrt(i / s.count) : 0;
      game.strikes.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r, delay: .25 + i * .09, radius: s.radius, damage, color, slow: s.slow || 0 });
    }
  } else {
    // beam and rush both hit everything along a line
    const width = s.width || 60, ux = Math.cos(a), uy = Math.sin(a), sx = p.x, sy = p.y;
    for (const e of game.enemies) {
      const rx = e.x - sx, ry = e.y - sy, along = rx * ux + ry * uy;
      if (e.alive && along > -30 && along < s.length + 30 && Math.abs(rx * uy - ry * ux) < width) hurtEnemy(game, e, damage, color);
    }
    game.effects.push({ type: 'beam', x: sx, y: sy - 10, a, length: s.length, width, life: .28, color });
    if (s.kind === 'rush') { Object.assign(p, clampWorld(sx + ux * s.length, sy + uy * s.length)); p.invuln = .45; }
  }
  return true;
}

function area(game, x, y, radius, damage, color, s) {
  for (const e of game.enemies) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (!e.alive || d > radius + 20) continue;
    if (s.slow) e.slow = s.slow;
    if (s.pull && !e.boss && d > 1) { const m = Math.min(s.pull, d - 40); e.x += (x - e.x) / d * m; e.y += (y - e.y) / d * m; }
    hurtEnemy(game, e, damage, color);
  }
}

export function update(game, input, dt) {
  const p = game.player, profile = game.profile, d = derived(profile);
  game.time += dt;
  for (const k of ['attackWait', 'dashWait', 'dashTime', 'invuln', 'comboTime']) p[k] = Math.max(0, p[k] - dt);
  p.cooldowns = p.cooldowns.map(c => Math.max(0, c - dt));
  p.swing = Math.max(0, p.swing - dt * 5);
  p.hurtAge += dt;

  const len = Math.hypot(input.x, input.y), m = len > 1 ? 1 / len : 1;
  p.moving = len > .1;
  if (p.moving) p.facing = Math.atan2(input.y, input.x);
  p.sailing = !islandAt(p.x, p.y);
  const speed = p.sailing ? 560 : d.speed;
  let vx = input.x * m * speed, vy = input.y * m * speed;
  if (p.dashTime > 0) { vx = Math.cos(p.facing) * 1100; vy = Math.sin(p.facing) * 1100; }
  Object.assign(p, clampWorld(p.x + vx * dt, p.y + vy * dt));

  p.essence = Math.min(d.maxEssence, p.essence + d.regen * dt);
  if (p.hurtAge > 5) p.hp = Math.min(d.maxHp, p.hp + d.maxHp * .06 * dt);

  for (const e of game.enemies) updateEnemy(game, e, dt);

  for (const s of game.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    for (const e of game.enemies) {
      if (!e.alive || s.hit.has(e) || Math.hypot(s.x - e.x, s.y - (e.y - 10)) > s.size + (e.boss ? 42 : 26)) continue;
      s.hit.add(e); if (s.slow) e.slow = s.slow;
      hurtEnemy(game, e, s.damage, s.color);
      if (!s.pierce) { s.life = 0; break; }
    }
  }
  game.shots = game.shots.filter(s => s.life > 0);

  for (const s of game.strikes) {
    s.delay -= dt;
    if (s.delay <= 0) { burst(game, s.x, s.y, s.radius, s.color); game.effects.push({ type: 'pillar', x: s.x, y: s.y, r: s.radius * .4, life: .25, color: s.color }); area(game, s.x, s.y, s.radius, s.damage, s.color, s); }
  }
  game.strikes = game.strikes.filter(s => s.delay > 0);

  for (const f of game.effects) { f.life -= dt; if (f.type === 'ring') f.r += (f.max - f.r) * Math.min(1, dt * 12); }
  game.effects = game.effects.filter(f => f.life > 0);
  for (const t of game.texts) { t.life -= dt; t.y -= 40 * dt; }
  game.texts = game.texts.filter(t => t.life > 0);

  const island = islandAt(p.x, p.y);
  if (island && !profile.seen.includes(island.id)) { profile.seen.push(island.id); game.notify(`Discovered ${island.name}`); game.changed(); }
}

function updateEnemy(game, e, dt) {
  const p = game.player;
  if (!e.alive) {
    e.respawn -= dt;
    if (e.respawn <= 0) Object.assign(e, { alive: true, hp: e.maxHp, x: e.homeX, y: e.homeY, windup: 0, slow: 0 });
    return;
  }
  e.flash = Math.max(0, e.flash - dt); e.slow = Math.max(0, e.slow - dt); e.cooldown = Math.max(0, e.cooldown - dt);
  const d = distance(p, e), leash = Math.hypot(e.x - e.homeX, e.y - e.homeY), reach = e.boss ? 100 : 55;
  e.moving = false;
  if (e.windup > 0) {
    e.windup -= dt;
    if (e.windup <= 0) {
      burst(game, e.x, e.y, reach + 15, '#ff5d6c');
      if (distance(p, e) < reach + 20 && p.invuln <= 0) damagePlayer(game, e.damage);
      e.cooldown = 1.4;
    }
    return;
  }
  const chase = !p.sailing && d < (e.boss ? 480 : 340) && leash < 600;
  if (chase && d < reach) { if (e.cooldown <= 0) e.windup = e.boss ? .75 : .5; return; }
  const tx = chase ? p.x : e.homeX, ty = chase ? p.y : e.homeY, td = Math.hypot(tx - e.x, ty - e.y);
  if (td < 8) { if (!chase) e.hp = e.maxHp; return; }
  const speed = (e.boss ? 150 : 130) * (e.slow > 0 ? .4 : 1);
  e.facing = Math.atan2(ty - e.y, tx - e.x); e.moving = true;
  e.x += (tx - e.x) / td * speed * dt; e.y += (ty - e.y) / td * speed * dt;
}

function damagePlayer(game, amount) {
  const p = game.player;
  p.hp -= amount; p.hurtAge = 0; p.invuln = .35;
  game.texts.push({ x: p.x, y: p.y - 70, text: '-' + Math.round(amount), color: '#ff6b7a', life: .8 });
  if (p.hp > 0) return;
  const home = WORLD.landmarks[0], d = derived(game.profile);
  Object.assign(p, { x: home.x, y: home.y + 90, hp: d.maxHp, essence: d.maxEssence, invuln: 2 });
  game.strikes = []; game.shots = [];
  game.notify('Knocked out! Back at Firstlight Village');
}
