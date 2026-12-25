import test from 'node:test';
import assert from 'node:assert/strict';
import { CORES } from '../src/data.js';
import { newProfile, gainXp, xpToNext, buyCore, spendPoint } from '../src/combat.js';
import { createGame, update, attack, useSkill, hurtEnemy, startQuest } from '../src/game.js';

test('levelling grants stat points that can be spent', () => {
  const p = newProfile();
  assert.equal(gainXp(p, xpToNext(1)), 1);
  assert.equal(p.points, 3);
  assert.ok(spendPoint(p, 'strength'));
  assert.equal(p.points, 2);
});
test('cores need level and coins', () => {
  const p = newProfile();
  assert.equal(buyCore(p, 'frost'), 'level');
  p.level = 5;
  assert.equal(buyCore(p, 'frost'), 'coins');
  p.coins = 300;
  assert.equal(buyCore(p, 'frost'), 'bought');
  assert.equal(p.coins, 0);
});
test('quest completes after five defeats', () => {
  const game = createGame(newProfile());
  startQuest(game, 'azure');
  game.enemies.filter(e => e.island === 'azure' && !e.boss).slice(0, 5).forEach(e => hurtEnemy(game, e, 1e6));
  assert.equal(game.profile.quest, null);
  assert.ok(game.profile.coins > 100);
});
test('every skill of every core runs and deals damage', () => {
  for (const [id, core] of Object.entries(CORES)) {
    core.skills.forEach((_, i) => {
      const game = createGame({ ...newProfile(), level: 60, core: id });
      const foe = game.enemies[0];
      Object.assign(game.player, { x: foe.x - 120, y: foe.y });
      foe.hp = foe.maxHp = 1e6;
      assert.ok(useSkill(game, i), id + i);
      for (let n = 0; n < 60; n++) update(game, { x: 0, y: 0 }, 1 / 30);
      assert.ok(foe.hp < foe.maxHp, `${id} skill ${i} missed`);
    });
  }
});
test('melee hits an adjacent enemy', () => {
  const game = createGame(newProfile());
  const foe = game.enemies[0];
  Object.assign(game.player, { x: foe.x - 50, y: foe.y });
  attack(game);
  assert.ok(foe.hp < foe.maxHp);
});
