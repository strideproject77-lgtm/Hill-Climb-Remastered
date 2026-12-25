import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD, islandAt, clampWorld, distance } from '../src/world.js';

test('world bounds and island layout are valid',()=>{
  assert.equal(WORLD.width,12000);
  assert.equal(WORLD.height,9000);
  assert.equal(WORLD.islands.length,6);
  for(const island of WORLD.islands){
    assert.ok(island.x-island.rx>0);
    assert.ok(island.y-island.ry>0);
    assert.ok(island.x+island.rx<WORLD.width);
    assert.ok(island.y+island.ry<WORLD.height);
  }
});
test('island lookup identifies land and open sea',()=>{
  assert.equal(islandAt(WORLD.islands[0].x,WORLD.islands[0].y).id,'azure');
  assert.equal(islandAt(6000,8500),null);
});
test('world clamp and distance are deterministic',()=>{
  assert.deepEqual(clampWorld(-10,99999),{x:24,y:WORLD.height-24});
  assert.equal(distance({x:0,y:0},{x:3,y:4}),5);
});
