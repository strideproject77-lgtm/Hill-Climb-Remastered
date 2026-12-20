export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2;
const EPS=1e-8;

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
  const dx=3;
  return clamp((terrainHeight(x+dx,stage)-terrainHeight(x-dx,stage))/(2*dx),-2.4,2.4);
}
function rotate(x,y,c,s){return{x:x*c-y*s,y:x*s+y*c};}
function makeWheel(offset,drive){
  return{offset,drive,spin:0,angle:0,compression:0,force:0,contact:false,slip:0,normalLoad:0};
}

export function createVehicle(spec,stage,upgrades){
  const level=upgrades||{},engine=level.engine||0,tires=level.tires||0,susp=level.suspension||0;
  const mass=Math.max(.25,spec.mass),radius=spec.radius;
  const travel=spec.travel+2*susp;
  const fuelMax=spec.fuel*(1+.2*(level.fuel||0)),boostMax=spec.boost*(1+.2*(level.boost||0));
  return{
    spec,mass,power:spec.power*(1+.15*engine),
    maxSpeed:spec.maxSpeed*(1+.055*engine),
    grip:spec.grip*(1+.065*tires)*stage.grip,
    travel,spring:spec.spring*(1+.04*susp),damping:spec.damping,
    fuelMax,boostMax,
    x:0,y:terrainHeight(0,stage)-radius-31,vx:0,vy:0,angle:0,angular:0,
    wheels:[makeWheel(-spec.wheelbase,spec.drive!=="fwd"),makeWheel(spec.wheelbase,spec.drive!=="rwd")],
    fuel:fuelMax,boost:boostMax,distance:0,runCoins:0,elapsed:0,airTime:0,flipTime:0,
    dead:false,grounded:false,groundContacts:0,impact:0,throttle:0,brake:0
  };
}

/*
 * Fixed-step two-wheel vehicle dynamics:
 * - spring/damper suspension reacts along the terrain normal
 * - tyre friction is limited by normal load and includes wheel slip
 * - drive torque is delivered through the driven wheels, not directly to the chassis
 * - body pitch is produced by wheel forces and airborne control
 */
export function stepVehicle(v,stage,input,dt){
  if(!(dt>0)||!Number.isFinite(dt))return v;
  const g=900*stage.gravity,ca=Math.cos(v.angle),sa=Math.sin(v.angle);
  const radius=v.spec.radius,wheelbase=v.spec.wheelbase;
  const inertia=Math.max(v.mass*700,v.mass*(wheelbase*wheelbase+radius*radius)*.72);
  const wheelInertia=Math.max(.08,.5*(v.mass*.12)*radius*radius);
  const speed=Math.hypot(v.vx,v.vy);
  let ax=-(.16+.0009*speed)*v.vx/v.mass;
  let ay=g-(.16+.0009*speed)*v.vy/v.mass;
  let torque=0,contacts=0,totalLoad=0,maxImpact=0;
  const forward=v.vx*ca+v.vy*sa;
  const reverse=!!input.brake&&forward<18;
  const gas=!!input.gas&&!input.brake&&v.fuel>0;
  const driveCount=Math.max(1,v.wheels.filter(w=>w.drive).length);
  const motorForce=v.power*v.mass*1.65;
  const braking=!!input.brake&&!reverse;

  for(const wheel of v.wheels){
    const localX=wheel.offset;
    const anchor=radius+v.travel*.62+8;
    const arm=rotate(localX,anchor,ca,sa);
    const px=v.x+arm.x,py=v.y+arm.y;
    const slope=slopeAt(px,stage),norm=Math.hypot(slope,1);
    const nx=slope/norm,ny=-1/norm,tx=1/norm,ty=slope/norm;
    const groundY=terrainHeight(px,stage);
    const penetration=py+radius-groundY;
    const touching=penetration>0;
    const targetCompression=touching?clamp(penetration,0,v.travel):0;
    wheel.compression=lerp(wheel.compression,targetCompression,clamp(dt*42,0,1));
    wheel.contact=touching;
    wheel.force=0;wheel.normalLoad=0;

    const wheelArm=rotate(localX,anchor-wheel.compression,ca,sa);
    const pointVX=v.vx-v.angular*wheelArm.y;
    const pointVY=v.vy+v.angular*wheelArm.x;
    const normalVelocity=pointVX*nx+pointVY*ny;
    const tangentVelocity=pointVX*tx+pointVY*ty;

    let motorTorque=0;
    if(wheel.drive&&gas){
      const wheelSurface=Math.abs(wheel.spin*radius);
      const tractionFade=clamp(1-wheelSurface/Math.max(1,v.maxSpeed),.12,1);
      motorTorque=motorForce/driveCount*radius*tractionFade;
    }else if(wheel.drive&&reverse){
      motorTorque=-motorForce*.42/driveCount*radius*clamp(1-Math.abs(wheel.spin*radius)/Math.max(1,v.maxSpeed*.45),.1,1);
    }
    if(braking){
      const brakeTorque=Math.min(3200*v.mass*radius,Math.abs(wheel.spin)*wheelInertia/Math.max(dt,1/1000));
      motorTorque-=Math.sign(wheel.spin)*brakeTorque;
    }

    if(touching){
      contacts++;
      const springK=v.spring*v.mass*9.5;
      const damper=v.damping*v.mass*10.5;
      let normalForce=springK*wheel.compression-damper*normalVelocity;
      if(penetration>v.travel)normalForce+=(penetration-v.travel)*v.mass*1800;
      normalForce=clamp(normalForce,0,Math.min(90000*v.mass, v.mass*g*9+springK*v.travel*2));
      const slip=wheel.spin*radius-tangentVelocity;
      const tyreStiffness=17*v.mass;
      const tyreForce=clamp(slip*tyreStiffness,-v.grip*normalForce,v.grip*normalForce);
      const wheelTorqueLimit=(v.grip*normalForce*radius)+motorForce*.08/driveCount*radius;
      motorTorque=clamp(motorTorque,-wheelTorqueLimit,wheelTorqueLimit);
      wheel.spin+=(motorTorque-tyreForce*radius)/wheelInertia*dt;
      const fx=normalForce*nx+tyreForce*tx;
      const fy=normalForce*ny-tyreForce*ty;
      ax+=fx/v.mass;ay+=fy/v.mass;
      torque+=wheelArm.x*fy-wheelArm.y*fx;
      wheel.force=normalForce;wheel.normalLoad=normalForce;wheel.slip=slip;
      totalLoad+=normalForce;
      maxImpact=Math.max(maxImpact,Math.max(0,-normalVelocity));
    }else{
      wheel.spin+=motorTorque/wheelInertia*dt;
      wheel.slip=0;
    }
    wheel.spin=clamp(wheel.spin,-140,140);
    wheel.angle+=wheel.spin*dt;
    wheel.spin*=Math.exp(-dt*(touching?.12:.035));
  }

  v.grounded=contacts>0;v.groundContacts=contacts;v.impact=maxImpact;
  if(contacts===0){
    v.airTime+=dt;
    const pitchInput=(input.gas?1:0)-(input.brake?1:0);
    torque+=-pitchInput*v.mass*wheelbase*125-v.angular*v.mass*wheelbase*8;
  }else{
    v.airTime=0;
    torque-=v.angular*inertia*1.15;
  }
  if(input.boost&&v.boost>0){
    const thrust=v.spec.boostForce;
    ax+=thrust*ca;ay+=thrust*sa-65;
    v.boost=Math.max(0,v.boost-34*dt);
  }else v.boost=Math.min(v.boostMax,v.boost+6*dt);
  if(gas)v.fuel=Math.max(0,v.fuel-3.2*dt);
  if(braking){
    const brakeDecel=clamp(Math.abs(forward)*2.4,0,620);
    ax-=ca*Math.sign(forward)*brakeDecel;
    ay-=sa*Math.sign(forward)*brakeDecel;
  }

  v.vx+=ax*dt;v.vy+=ay*dt;
  const maxVelocity=v.maxSpeed*1.35;
  const newForward=v.vx*ca+v.vy*sa;
  if(Math.abs(newForward)>maxVelocity){const excess=newForward-Math.sign(newForward)*maxVelocity;v.vx-=ca*excess*.35;v.vy-=sa*excess*.35;}
  v.angular+=torque/inertia*dt;
  v.angular=clamp(v.angular,-8,8);
  v.angular*=Math.exp(-dt*(contacts?1.7:.18));
  v.x+=v.vx*dt;v.y+=v.vy*dt;v.angle+=v.angular*dt;

  v.distance=Math.max(v.distance,v.x/10);
  v.elapsed+=dt;
  const a=((v.angle%TAU)+TAU)%TAU,upright=Math.min(a,TAU-a);
  v.flipTime=upright>2.35&&contacts>0?v.flipTime+dt:0;
  if(v.y>terrainHeight(v.x,stage)+380||v.flipTime>.85)v.dead=true;
  if(v.fuel<=0&&Math.abs(v.vx)<13&&contacts>0&&v.elapsed>2)v.dead=true;
  return v;
}
