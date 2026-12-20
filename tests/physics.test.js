import test from "node:test";
import assert from "node:assert/strict";
import {createVehicle,stepVehicle,terrainHeight,slopeAt} from "../src/physics.js";

const country={id:"country",gravity:1,grip:1,roughness:1,ramps:true};

test("procedural terrain and slope stay finite across long distances",()=>{
  for(let x=0;x<100000;x+=137){
    assert.ok(Number.isFinite(terrainHeight(x,country)));
    assert.ok(Number.isFinite(slopeAt(x,country)));
  }
});

test("vehicle starts with two independent wheel bodies and valid resources",()=>{
  const jeep={id:"jeep",mass:1,power:560,maxSpeed:780,spring:75,damping:8.5,travel:18,grip:1.15,radius:15,wheelbase:34,drive:"awd",fuel:100,boost:100,boostForce:1100};
  const v=createVehicle(jeep,country,{});
  assert.equal(v.wheels.length,2);
  assert.equal(v.fuel,v.fuelMax);
  assert.equal(v.boost,v.boostMax);
  assert.ok(Number.isFinite(v.x)&&Number.isFinite(v.y));
});

test("fixed-step throttle simulation remains numerically stable and consumes fuel",()=>{
  const jeep={id:"jeep",mass:1,power:560,maxSpeed:780,spring:75,damping:8.5,travel:18,grip:1.15,radius:15,wheelbase:34,drive:"awd",fuel:100,boost:100,boostForce:1100};
  const v=createVehicle(jeep,country,{});
  const initialFuel=v.fuel;
  for(let i=0;i<1200;i++)stepVehicle(v,country,{gas:true,brake:false,boost:false},1/120);
  for(const n of [v.x,v.y,v.vx,v.vy,v.angle,v.angular,v.fuel])assert.ok(Number.isFinite(n));
  assert.ok(v.fuel<initialFuel);
  assert.ok(v.distance>=0);
});
