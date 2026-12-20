export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2, EPS=1e-7;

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
export function slopeAt(x,stage){
  const dx=2;
  return clamp((terrainHeight(x+dx,stage)-terrainHeight(x-dx,stage))/(2*dx),-2.4,2.4);
}
const rotate=(x,y,c,s)=>({x:x*c-y*s,y:x*s+y*c});
function makeWheel(offset,drive){
  return{offset,drive,spin:0,angle:0,compression:0,force:0,contact:false,slip:0,normalLoad:0,worldX:0,worldY:0,penetration:0};
}
export function createVehicle(spec,stage,upgrades){
  const level=upgrades||{},engine=level.engine||0,tires=level.tires||0,susp=level.suspension||0;
  const mass=Math.max(.25,spec.mass),radius=spec.radius,travel=spec.travel+2*susp;
  const fuelMax=spec.fuel*(1+.2*(level.fuel||0)),boostMax=spec.boost*(1+.2*(level.boost||0));
  return{
    spec,mass,power:spec.power*(1+.15*engine),maxSpeed:spec.maxSpeed*(1+.055*engine),
    grip:spec.grip*(1+.065*tires)*stage.grip,travel,spring:spec.spring*(1+.04*susp),damping:spec.damping,
    fuelMax,boostMax,x:0,y:terrainHeight(0,stage)-radius-31,vx:0,vy:0,angle:0,angular:0,
    wheels:[makeWheel(-spec.wheelbase,spec.drive!=="fwd"),makeWheel(spec.wheelbase,spec.drive!=="rwd")],
    fuel:fuelMax,boost:boostMax,distance:0,runCoins:0,elapsed:0,airTime:0,flipTime:0,
    dead:false,grounded:false,groundContacts:0,impact:0,throttle:0,brake:0
  };
}

/*
 * Two independent circle/heightfield wheel colliders. Each contact resolves
 * penetration along the terrain normal, applies a spring/damper suspension,
 * and limits longitudinal tyre force by the normal load. Contact forces are
 * applied at the axle positions, so rear-wheel drive naturally pitches the
 * nose upward instead of adding an artificial front-lift animation.
 */
export function stepVehicle(v,stage,input,dt){
  if(!(dt>0)||!Number.isFinite(dt))return v;
  const g=900*stage.gravity,ca=Math.cos(v.angle),sa=Math.sin(v.angle);
  const radius=v.spec.radius,wb=v.spec.wheelbase;
  const inertia=Math.max(v.mass*850,v.mass*(wb*wb+(radius*1.7)**2)*.72);
  const wheelInertia=Math.max(.12,.5*(v.mass*.16)*radius*radius);
  const speed=Math.hypot(v.vx,v.vy);
  let ax=-(.12+.00075*speed)*v.vx/v.mass;
  let ay=g-(.12+.00075*speed)*v.vy/v.mass;
  let torque=0,contacts=0,maxImpact=0;
  const forward=v.vx*ca+v.vy*sa;
  const reverse=!!input.brake&&forward<18;
  const gas=!!input.gas&&!input.brake&&v.fuel>0;
  const driveCount=Math.max(1,v.wheels.filter(w=>w.drive).length);
  const engineForce=v.power*v.mass*1.9;
  const braking=!!input.brake&&!reverse;

  for(const wheel of v.wheels){
    const localAnchor=radius+v.travel*.62+8;
    const arm=rotate(wheel.offset,localAnchor,ca,sa);
    const px=v.x+arm.x,py=v.y+arm.y;
    const slope=slopeAt(px,stage),norm=Math.hypot(slope,1);
    const nx=slope/norm,ny=-1/norm,tx=1/norm,ty=slope/norm;
    const groundY=terrainHeight(px,stage);
    // Signed circle-to-heightfield distance measured along the ground normal.
    const signedGap=(groundY-py-radius)/norm;
    const penetration=-signedGap;
    const touching=penetration>=-0.75;
    wheel.contact=touching;wheel.worldX=px;wheel.worldY=py;wheel.penetration=Math.max(0,penetration);
    wheel.force=0;wheel.normalLoad=0;

    const pointVX=v.vx-v.angular*arm.y,pointVY=v.vy+v.angular*arm.x;
    const normalVelocity=pointVX*nx+pointVY*ny;
    const tangentVelocity=pointVX*tx+pointVY*ty;
    let motorTorque=0;
    if(wheel.drive&&gas){
      const surfaceSpeed=Math.abs(wheel.spin*radius);
      const fade=clamp(1-surfaceSpeed/Math.max(1,v.maxSpeed),.14,1);
      motorTorque=engineForce/driveCount*radius*fade;
    }else if(wheel.drive&&reverse){
      motorTorque=-engineForce*.48/driveCount*radius*clamp(1-Math.abs(wheel.spin*radius)/Math.max(1,v.maxSpeed*.45),.12,1);
    }
    if(braking)motorTorque-=Math.sign(wheel.spin)*Math.min(3600*v.mass*radius,Math.abs(wheel.spin)*wheelInertia/Math.max(dt,1/1000));

    if(touching){
      contacts++;
      const target=clamp(penetration,0,v.travel);
      const response=clamp(dt*55,0,1);
      wheel.compression=lerp(wheel.compression,target,response);
      const springK=v.spring*v.mass*12;
      const damper=v.damping*v.mass*12;
      let normalForce=springK*wheel.compression-damper*normalVelocity;
      if(penetration>v.travel)normalForce+=(penetration-v.travel)*v.mass*2400;
      // A small preload keeps both tyres settled on shallow terrain.
      normalForce=Math.max(0,normalForce+v.mass*g*.055);
      normalForce=clamp(normalForce,0,v.mass*g*11+springK*v.travel*2);
      const slip=wheel.spin*radius-tangentVelocity;
      const tyreStiffness=23*v.mass;
      const tyreLimit=v.grip*normalForce;
      const tyreForce=clamp(slip*tyreStiffness,-tyreLimit,tyreLimit);
      const torqueLimit=tyreLimit*radius+engineForce*.12/driveCount*radius;
      motorTorque=clamp(motorTorque,-torqueLimit,torqueLimit);
      wheel.spin+=(motorTorque-tyreForce*radius)/wheelInertia*dt;
      // Ground normal + correctly oriented tangent reaction.
      const fx=normalForce*nx+tyreForce*tx;
      const fy=normalForce*ny+tyreForce*ty;
      ax+=fx/v.mass;ay+=fy/v.mass;
      torque+=arm.x*fy-arm.y*fx;
      wheel.force=normalForce;wheel.normalLoad=normalForce;wheel.slip=slip;
      maxImpact=Math.max(maxImpact,Math.max(0,-normalVelocity));
      // Prevent the collider from tunnelling into the ground after a hard landing.
      if(penetration>0){
        const correction=Math.min(penetration,Math.max(0,v.travel-wheel.compression)+2);
        v.y-=ny*correction*.12;
        v.x-=nx*correction*.12;
      }
    }else{
      wheel.compression=lerp(wheel.compression,0,clamp(dt*8,0,1));
      wheel.spin+=motorTorque/wheelInertia*dt;
      wheel.slip=0;
    }
    wheel.spin=clamp(wheel.spin,-150,150);
    wheel.angle+=wheel.spin*dt;
    wheel.spin*=Math.exp(-dt*(touching?.16:.045));
  }

  v.grounded=contacts>0;v.groundContacts=contacts;v.impact=maxImpact;
  if(contacts===0){
    v.airTime+=dt;
    const pitch=(input.gas?1:0)-(input.brake?1:0);
    torque+=-pitch*v.mass*wb*145-v.angular*v.mass*wb*10;
  }else{
    v.airTime=0;
    torque-=v.angular*inertia*1.35;
  }
  if(input.boost&&v.boost>0){
    ax+=v.spec.boostForce*ca;ay+=v.spec.boostForce*sa-65;
    v.boost=Math.max(0,v.boost-34*dt);
  }else v.boost=Math.min(v.boostMax,v.boost+6*dt);
  if(gas)v.fuel=Math.max(0,v.fuel-3.2*dt);
  if(braking){
    const decel=clamp(Math.abs(forward)*2.4,0,620);
    ax-=ca*Math.sign(forward)*decel;ay-=sa*Math.sign(forward)*decel;
  }

  v.vx+=ax*dt;v.vy+=ay*dt;
  const maxVelocity=v.maxSpeed*1.35,newForward=v.vx*ca+v.vy*sa;
  if(Math.abs(newForward)>maxVelocity){const excess=newForward-Math.sign(newForward)*maxVelocity;v.vx-=ca*excess*.35;v.vy-=sa*excess*.35;}
  v.angular=clamp(v.angular+torque/inertia*dt,-8,8);
  v.angular*=Math.exp(-dt*(contacts?1.45:.18));
  v.x+=v.vx*dt;v.y+=v.vy*dt;v.angle+=v.angular*dt;
  v.distance=Math.max(v.distance,v.x/10);v.elapsed+=dt;
  const a=((v.angle%TAU)+TAU)%TAU,upright=Math.min(a,TAU-a);
  v.flipTime=upright>2.35&&contacts>0?v.flipTime+dt:0;
  if(v.y>terrainHeight(v.x,stage)+380||v.flipTime>.85)v.dead=true;
  if(v.fuel<=0&&Math.abs(v.vx)<13&&contacts>0&&v.elapsed>2)v.dead=true;
  return v;
}
