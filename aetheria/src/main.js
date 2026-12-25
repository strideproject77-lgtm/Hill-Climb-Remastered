import { WORLD, islandAt, clampWorld, distance } from './world.js';
import './style.css';

const canvas=document.querySelector('#world'),ctx=canvas.getContext('2d');
const $=s=>document.querySelector(s);
const player={x:WORLD.islands[0].x,y:WORLD.islands[0].y,vx:0,vy:0,hp:100,essence:100,level:1,power:'ember',facing:0};
const camera={x:0,y:0};
const keys=new Set(),touch={x:0,y:0};
const powers={
  ember:{label:'Ember',symbol:'火',color:'#ff875f',cost:18,range:260,damage:24,cooldown:500},
  tide:{label:'Tide',symbol:'水',color:'#64d5ef',cost:14,range:210,damage:18,cooldown:420},
  gale:{label:'Gale',symbol:'風',color:'#b6f0c8',cost:12,range:320,damage:14,cooldown:350},
  aether:{label:'Aether',symbol:'✧',color:'#c6a5ff',cost:28,range:390,damage:36,cooldown:900}
};
let projectiles=[],effects=[],lastCast=0,lastFrame=0,elapsed=0,toastTimer=0,seen=new Set();
let width=innerWidth,height=innerHeight,dpr=1;
const enemies=[
  ...WORLD.islands.slice(1).map((island,i)=>({x:island.x-170,y:island.y+90,hp:70+i*24,maxHp:70+i*24,level:island.level,alive:true,phase:i*1.7})),
  {x:1850,y:1550,hp:45,maxHp:45,level:2,alive:true,phase:2.2},
  {x:1320,y:1750,hp:45,maxHp:45,level:2,alive:true,phase:4.1}
];

function resize(){dpr=Math.min(devicePixelRatio||1,2);width=innerWidth;height=innerHeight;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);canvas.style.width=width+'px';canvas.style.height=height+'px';ctx.setTransform(dpr,0,0,dpr,0,0);}
addEventListener('resize',resize,{passive:true});
function notify(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),1900);}
function selectPower(id){if(!powers[id])return;player.power=id;document.querySelectorAll('.ability').forEach(b=>b.classList.toggle('selected',b.dataset.power===id));}
document.querySelectorAll('.ability').forEach(b=>b.addEventListener('click',()=>selectPower(b.dataset.power)));
function cast(){
  const now=performance.now(),power=powers[player.power];
  if(now-lastCast<power.cooldown)return;
  if(player.essence<power.cost){notify('Not enough essence');return;}
  player.essence-=power.cost;lastCast=now;
  const target=enemies.filter(e=>e.alive).sort((a,b)=>distance(player,a)-distance(player,b))[0];
  let angle=player.facing;
  if(target&&distance(player,target)<power.range+100)angle=Math.atan2(target.y-player.y,target.x-player.x);
  projectiles.push({x:player.x+Math.cos(angle)*25,y:player.y+Math.sin(angle)*25,vx:Math.cos(angle)*power.range*2.2,vy:Math.sin(angle)*power.range*2.2,life:.55,power:player.power,color:power.color,damage:power.damage});
  effects.push({x:player.x,y:player.y,r:10,max:48,life:.25,color:power.color});
}
$('#cast').addEventListener('pointerdown',e=>{e.preventDefault();cast();});
function setMovement(e,on){const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(k)){e.preventDefault();on?keys.add(k):keys.delete(k);}if(on&&['1','2','3','4'].includes(k))selectPower(['ember','tide','gale','aether'][Number(k)-1]);if(on&&k===' ')cast();}
addEventListener('keydown',e=>setMovement(e,true));addEventListener('keyup',e=>setMovement(e,false));addEventListener('blur',()=>keys.clear());
const stick=$('#stick');let pointer=null;
stick.addEventListener('pointerdown',e=>{pointer=e.pointerId;stick.setPointerCapture(pointer);moveStick(e);});
stick.addEventListener('pointermove',e=>{if(e.pointerId===pointer)moveStick(e);});
function moveStick(e){const r=stick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.max(1,Math.hypot(dx,dy)),m=Math.min(1,len/40);touch.x=dx/len*m;touch.y=dy/len*m;stick.style.setProperty('--dx',(touch.x*28)+'px');stick.style.setProperty('--dy',(touch.y*28)+'px');}
function releaseStick(){pointer=null;touch.x=touch.y=0;stick.style.setProperty('--dx','0px');stick.style.setProperty('--dy','0px');}
['pointerup','pointercancel','lostpointercapture'].forEach(ev=>stick.addEventListener(ev,releaseStick));
function update(dt){
  elapsed+=dt;
  const ix=touch.x+(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
  const iy=touch.y+(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
  const mag=Math.hypot(ix,iy)||1,speed=250;
  const nx=ix/mag*Math.min(1,Math.hypot(ix,iy)),ny=iy/mag*Math.min(1,Math.hypot(ix,iy));
  player.vx+=(nx*speed-player.vx)*Math.min(1,dt*9);player.vy+=(ny*speed-player.vy)*Math.min(1,dt*9);
  const next=clampWorld(player.x+player.vx*dt,player.y+player.vy*dt);player.x=next.x;player.y=next.y;
  if(Math.hypot(player.vx,player.vy)>8)player.facing=Math.atan2(player.vy,player.vx);
  player.essence=Math.min(100,player.essence+7*dt);
  for(const p of projectiles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;for(const enemy of enemies){if(!enemy.alive)continue;if(distance(p,enemy)<34){enemy.hp-=p.damage;p.life=0;effects.push({x:enemy.x,y:enemy.y,r:8,max:54,life:.3,color:p.color});if(enemy.hp<=0){enemy.alive=false;player.level=Math.min(99,player.level+1);notify('Enemy defeated · Level '+String(player.level).padStart(2,'0'));}break;}}}
  projectiles=projectiles.filter(p=>p.life>0);for(const fx of effects){fx.life-=dt;fx.r+=(fx.max-fx.r)*Math.min(1,dt*12);}effects=effects.filter(fx=>fx.life>0);
  const island=islandAt(player.x,player.y);if(island&&!seen.has(island.id)){seen.add(island.id);notify('Discovered '+island.name);$('#objective').textContent='Discovered: '+island.name;}
  camera.x+=(player.x-width/2-camera.x)*Math.min(1,dt*4);camera.y+=(player.y-height/2-camera.y)*Math.min(1,dt*4);
  $('#realmName').textContent=island?.name||'The Open Sea';$('#coordinates').textContent=Math.round(player.x)+' · '+Math.round(player.y);
  $('#level').textContent='LV. '+String(player.level).padStart(2,'0');$('#health').style.width=player.hp+'%';$('#energy').style.width=player.essence+'%';
}
function drawIsland(island){
  ctx.save();ctx.translate(island.x,island.y);
  ctx.fillStyle='#061522';ctx.beginPath();ctx.ellipse(0,18,island.rx*1.04,island.ry*1.04,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=island.color;ctx.beginPath();ctx.ellipse(0,0,island.rx,island.ry,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#a9dfbd55';ctx.lineWidth=16;ctx.beginPath();ctx.ellipse(0,0,island.rx*.91,island.ry*.91,0,0,Math.PI*2);ctx.stroke();
  for(let i=0;i<34;i++){const a=i*2.399,r=Math.sqrt((i+.5)/34),x=Math.cos(a)*island.rx*r*.83,y=Math.sin(a)*island.ry*r*.83;ctx.fillStyle=i%3===0?'#d4c18a':'#183f3c';ctx.globalAlpha=.48;ctx.beginPath();ctx.arc(x,y,8+(i%4)*4,0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=1;ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='700 28px system-ui';ctx.fillText(island.name,0,-island.ry*.72);ctx.font='14px system-ui';ctx.fillStyle='#f2e7c7';ctx.fillText('RECOMMENDED LEVEL '+island.level,0,-island.ry*.72+24);ctx.restore();
}
function draw(){
  ctx.clearRect(0,0,width,height);ctx.fillStyle='#09283a';ctx.fillRect(0,0,width,height);ctx.save();ctx.translate(-camera.x,-camera.y);
  ctx.strokeStyle='#6eb6bd16';ctx.lineWidth=1;for(let x=0;x<WORLD.width;x+=WORLD.tile){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,WORLD.height);ctx.stroke();}for(let y=0;y<WORLD.height;y+=WORLD.tile){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(WORLD.width,y);ctx.stroke();}
  for(const island of WORLD.islands)drawIsland(island);
  for(const landmark of WORLD.landmarks){ctx.fillStyle='#f4d58a';ctx.beginPath();ctx.arc(landmark.x,landmark.y,11,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillText(landmark.name,landmark.x,landmark.y-19);}
  for(const e of enemies){if(!e.alive)continue;const bob=Math.sin(elapsed*2+e.phase)*5;ctx.fillStyle='#301e3d';ctx.beginPath();ctx.arc(e.x,e.y+bob,22,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffb1a6';ctx.beginPath();ctx.arc(e.x+7,e.y+bob-4,4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1a1823';ctx.fillRect(e.x-23,e.y-36,46,5);ctx.fillStyle='#ed6d73';ctx.fillRect(e.x-23,e.y-36,46*Math.max(0,e.hp/e.maxHp),5);}
  for(const p of projectiles){ctx.fillStyle=p.color;ctx.shadowBlur=18;ctx.shadowColor=p.color;ctx.beginPath();ctx.arc(p.x,p.y,12,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
  for(const fx of effects){ctx.globalAlpha=Math.max(0,fx.life/.3);ctx.strokeStyle=fx.color;ctx.lineWidth=4;ctx.beginPath();ctx.arc(fx.x,fx.y,fx.r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
  ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.facing);ctx.fillStyle='#d8e8ff';ctx.beginPath();ctx.arc(0,0,19,0,Math.PI*2);ctx.fill();ctx.fillStyle='#7d6be0';ctx.beginPath();ctx.arc(8,-4,6,0,Math.PI*2);ctx.fill();ctx.restore();
  ctx.restore();
}
function frame(now){const dt=Math.min(.04,(now-lastFrame)/1000||0);lastFrame=now;update(dt);draw();requestAnimationFrame(frame);}
resize();notify('Explore the archipelago · WASD or touch to move');requestAnimationFrame(frame);
