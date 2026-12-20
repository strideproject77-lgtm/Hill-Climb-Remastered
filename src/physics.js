export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2;
export function terrainHeight(x,stage){
  const fade=clamp(x/480,0,1),amp=stage.roughness*(.35+.65*clamp((x-250)/2600,0,1));
  let y=0;
  if(stage.id==="moon")y=Math.sin(x/350)*42+Math.sin(x/125+1)*17+Math.sin(x/780)*70;
  else if(stage.id==="desert")y=Math.sin(x/390)*85+Math.sin(x/170+2)*27+Math.sin(x/950)*95;
  else if(stage.id==="jupiter")y=Math.sin(x/190)*35+Math.sin(x/72+.8)*17+Math.sin(x/470)*52;
  else y=Math.sin(x/245)*48+Math.sin(x/98+1.2)*20+Math.sin(x/560+.5)*76;
  const ramp=stage.ramps&&x>1700?(()=>{const m=((x%2550)+2550)%2550;return m>2160&&m<2390?(m-2160)*.34:m>=2390&&m<2450?78*(1-(m-2390)/60):0})():0;
  return 430-y*amp*fade-ramp;
}
export function slopeAt(x,stage){return clamp((terrainHeight(x+2,stage)-terrainHeight(x-2,stage))/4,-2.4,2.4)}
export function createVehicle(spec,stage,upgrades){
  const level=upgrades||{};
  const p=spec.power*(1+.15*(level.engine||0)),r=spec.radius;
  const suspension=spec.travel+2*(level.suspension||0);
  const mass=spec.mass;
  return {spec,mass,power:p,maxSpeed:spec.maxSpeed*(1+.055*(level.engine||0)),grip:spec.grip*(1+.065*(level.tires||0))*stage.grip,
    travel:suspension,spring:spec.spring*(1+.04*(level.suspension||0)),damping:spec.damping,
    fuelMax:spec.fuel*(1+.2*(level.fuel||0)),boostMax:spec.boost*(1+.2*(level.boost||0)),
    x:0,y:terrainHeight(0,stage)-48-r*.65,vx:0,vy:0,angle:0,angular:0,
    wheels:[{offset:-spec.wheelbase,spin:0,compression:0,force:0,contact:false,drive:spec.drive!=="fwd"},{offset:spec.wheelbase,spin:0,compression:0,force:0,contact:false,drive:spec.drive!=="rwd"}],
    fuel:spec.fuel*(1+.2*(level.fuel||0)),boost:spec.boost*(1+.2*(level.boost||0)),distance:0,runCoins:0,elapsed:0,airTime:0,flipTime:0,dead:false};
}
export function stepVehicle(v,stage,input,dt){
  const g=900*stage.gravity,ca=Math.cos(v.angle),sa=Math.sin(v.angle),r=v.spec.radius;
  const inertia=v.mass*1250*(v.spec.wheelbase/34)**2,wheelI=.5*.12*v.mass*r*r;
  let ax=-.00009*Math.hypot(v.vx,v.vy)*v.vx,ay=g-.00009*Math.hypot(v.vx,v.vy)*v.vy,torque=0;
  const driven=v.wheels.filter(w=>w.drive).length||1;
  const forward=v.vx*ca+v.vy*sa,reverse=input.brake&&forward<28;
  let grounded=false;
  for(const wheel of v.wheels){
    const anchor=10+r*.5+v.travel*.6;
    const lx=wheel.offset,ex=lx*ca-anchor*sa,ey=lx*sa+anchor*ca,px=v.x+ex,py=v.y+ey;
    const slope=slopeAt(px,stage),n=Math.hypot(slope,1),nx=slope/n,ny=-1/n,tx=1/n,ty=slope/n;
    const penetration=py+r-terrainHeight(px,stage);
    let driveTorque=0;
    if(wheel.drive&&v.fuel>0){
      if(input.gas&&!input.brake)driveTorque=v.power*v.mass/driven*r*Math.max(0,1-wheel.spin*r/v.maxSpeed);
      else if(reverse)driveTorque=-v.power*.34*v.mass/driven*r*Math.max(0,1+wheel.spin*r/(v.maxSpeed*.4));
    }
    if(input.brake&&!reverse)driveTorque-=Math.sign(wheel.spin)*Math.min(750*v.mass*.5*r,Math.abs(wheel.spin)*wheelI/dt);
    if(wheel.drive&&!input.gas&&!input.brake)driveTorque-=wheel.spin*wheelI*.8;
    if(penetration>0){
      grounded=true;wheel.contact=true;
      const compression=clamp(penetration/Math.max(ca,.5),0,v.travel);
      wheel.compression=lerp(wheel.compression,compression,.65);
      const armY=anchor-wheel.compression,ox=lx*ca-armY*sa,oy=lx*sa+armY*ca;
      const pointVX=v.vx-v.angular*oy,pointVY=v.vy+v.angular*ox;
      const normalVelocity=pointVX*nx+pointVY*ny,tangentVelocity=pointVX*tx+pointVY*ty;
      let normalForce=v.spring*v.mass*wheel.compression-v.damping*v.mass*normalVelocity;
      if(penetration>v.travel)normalForce+=520*v.mass*(penetration-v.travel);
      normalForce=clamp(normalForce,0,42000*v.mass);
      const slip=wheel.spin*r-tangentVelocity;
      const friction=clamp(15*v.mass*slip,-v.grip*normalForce,v.grip*normalForce);
      const torqueLimit=1.2*v.grip*normalForce*r+.1*v.power*v.mass/driven*r;
      driveTorque=clamp(driveTorque,-torqueLimit,torqueLimit);
      wheel.spin+=(driveTorque-friction*r)/wheelI*dt;
      const fx=normalForce*nx+friction*tx,fy=normalForce*ny+friction*ty;
      ax+=fx/v.mass;ay+=fy/v.mass;
      torque+=ox*fy-oy*fx-friction*0.4*ox;
      wheel.force=normalForce;
    }else{
      wheel.contact=false;wheel.compression=lerp(wheel.compression,0,.16);wheel.force=0;
      wheel.spin+=driveTorque/wheelI*dt;
    }
    wheel.spin=clamp(wheel.spin,-100,100);wheel.spin+=0;wheel.spin*=.999;
    wheel.angle=(wheel.angle||0)+wheel.spin*dt;
  }
  if(!v.wheels.some(w=>w.contact)){
    const airInput=(input.gas?1:0)-(input.brake?1:0);
    torque+=-airInput*6200*v.mass-v.angular*380*v.mass;
    v.airTime+=dt;
  }else v.airTime=0;
  if(input.boost&&v.boost>0){
    ax+=v.spec.boostForce*ca;ay+=v.spec.boostForce*sa-65;
    v.boost=Math.max(0,v.boost-34*dt);
  }else v.boost=Math.min(v.boostMax,v.boost+6*dt);
  if(input.gas&&v.fuel>0)v.fuel=Math.max(0,v.fuel-3.2*dt);
  v.vx+=ax*dt;v.vy+=ay*dt;v.angular+=torque/inertia*dt;
  v.angular=clamp(v.angular,-7,7);
  v.x+=v.vx*dt;v.y+=v.vy*dt;v.angle+=v.angular*dt;
  for(const wheel of v.wheels)wheel.spin=clamp(wheel.spin,-100,100);
  v.distance=Math.max(v.distance,v.x/10);
  v.elapsed+=dt;
  const a=((v.angle%TAU)+TAU)%TAU;
  const upright=Math.min(a,TAU-a);
  v.flipTime=upright>2.35&&v.wheels.some(w=>w.contact)?v.flipTime+dt:0;
  if(v.y>terrainHeight(v.x,stage)+380)v.dead=true;
  if(v.flipTime>.85)v.dead=true;
  if(v.fuel<=0&&Math.abs(v.vx)<13&&v.wheels.some(w=>w.contact)&&v.elapsed>2)v.dead=true;
  return v;
}
