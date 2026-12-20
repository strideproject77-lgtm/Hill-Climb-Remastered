import test from "node:test";
import assert from "node:assert/strict";
import {createVehicle,stepVehicle,terrainHeight,slopeAt} from "../src/physics.js";

const country={id:"country",gravity:1,grip:1,roughness:1,ramps:true};
const jeep={id:"jeep",mass:1,power:560,maxSpeed:780,spring:75,damping:8.5,travel:18,grip:1.15,radius:15,wheelbase:34,drive:"awd",fuel:100,boost:100,boostForce:1100};
const tick=(v,input,n=1200,stage=country)=>{for(let i=0;i<n&&!v.dead;i++)stepVehicle(v,stage,input,1/120);return v;};

test("procedural terrain and slope stay finite across long distances",()=>{
  for(let x=0;x<100000;x+=137){assert.ok(Number.isFinite(terrainHeight(x,country)));assert.ok(Number.isFinite(slopeAt(x,country)));}
});

test("vehicle initializes independent wheel, suspension and resource state",()=>{
  const v=createVehicle(jeep,country,{});
  assert.equal(v.wheels.length,2);assert.equal(v.fuel,v.fuelMax);assert.equal(v.boost,v.boostMax);
  assert.ok(v.wheels[0]!==v.wheels[1]);assert.ok(Number.isFinite(v.x)&&Number.isFinite(v.y));
});

test("fixed-step throttle simulation remains finite and consumes fuel",()=>{
  const v=createVehicle(jeep,country,{});tick(v,{gas:true,brake:false,boost:false});
  for(const n of [v.x,v.y,v.vx,v.vy,v.angle,v.angular,v.fuel])assert.ok(Number.isFinite(n));
  assert.ok(v.fuel<100);assert.ok(v.distance>=0);
});

test("suspension establishes ground contact and carries normal load",()=>{
  const v=createVehicle(jeep,country,{});
  tick(v,{gas:false,brake:false,boost:false},240);
  assert.ok(v.wheels.some(w=>w.contact),"at least one tyre should contact terrain");
  assert.ok(v.wheels.every(w=>w.normalLoad>=0&&Number.isFinite(w.compression)));
});

test("engine produces forward movement through driven wheels",()=>{
  const v=createVehicle(jeep,country,{});
  tick(v,{gas:true,brake:false,boost:false},300);
  assert.ok(v.x>30,"vehicle should make forward progress");
  assert.ok(v.wheels.some(w=>Math.abs(w.spin)>.1),"driven wheels should rotate");
});

test("airborne vehicle remains controllable and boost consumes charge",()=>{
  const v=createVehicle(jeep,country,{});v.y-=260;v.vy=-80;
  const before=v.boost;
  stepVehicle(v,country,{gas:false,brake:false,boost:true},1/120);
  assert.ok(v.boost<before);assert.ok(Number.isFinite(v.angular));assert.ok(v.airTime>0);
});

test("braking applies a stable opposing response",()=>{
  const v=createVehicle(jeep,country,{});v.vx=180;
  const before=Math.abs(v.vx);
  tick(v,{gas:false,brake:true,boost:false},90);
  assert.ok(Number.isFinite(v.vx));assert.ok(Math.abs(v.vx)<before);
});
