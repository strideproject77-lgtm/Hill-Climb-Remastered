import {createVehicle,stepVehicle,terrainHeight,clamp,lerp} from "./physics.js";
const $=id=>document.getElementById(id);
const canvas=$("game"),ctx=canvas.getContext("2d",{alpha:false}),preview=$("preview"),pctx=preview.getContext("2d");
const STAGES=[
{id:"country",name:"Countryside",desc:"Rolling green hills, open skies and long jumps.",gravity:1,grip:1,roughness:1,ramps:true,sky:["#4b9ddd","#d8efff"],ground:["#4ba64d","#805534","#2c873e"],far:["#91c7a0","#6eaa80"]},
{id:"desert",name:"Desert Dunes",desc:"Golden dunes and loose, shifting sand.",gravity:1,grip:.82,roughness:1.18,ramps:true,sky:["#f08c4b","#ffe1ae"],ground:["#e8c16e","#a8793d","#f3d28a"],far:["#dba16b","#b8794b"]},
{id:"moon",name:"Moon",desc:"Low gravity, deep craters and huge airtime.",gravity:.38,grip:1.08,roughness:1.08,ramps:false,sky:["#080c20","#28264d"],ground:["#a5a8b6","#555b70","#c2c5d0"],far:["#3b3c66","#292a4d"]},
{id:"jupiter",name:"Jupiter",desc:"Heavy gravity and unpredictable rocky ground.",gravity:1.8,grip:1.06,roughness:.82,ramps:false,sky:["#6b2d24","#df9b65"],ground:["#c56b4b","#6d392a","#e18c65"],far:["#9b543c","#763c30"]},
{id:"chaos",name:"Chaos Zone",desc:"A strange world where gravity shifts over time.",gravity:1,grip:1,roughness:1.05,ramps:true,chaos:true,sky:["#24134b","#643e94"],ground:["#36bca8","#154d4d","#7be4c9"],far:["#54328b","#38245e"]}
];
const CARS=[
{id:"jeep",name:"Rusty Jeep",desc:"A stable all-rounder with four-wheel drive.",price:0,mass:1,power:560,maxSpeed:780,spring:75,damping:8.5,travel:18,grip:1.15,radius:15,wheelbase:34,drive:"awd",fuel:100,boost:100,boostForce:1100,color:"#d9532b",trim:"#f2c14e",style:"jeep"},
{id:"buggy",name:"Dune Buggy",desc:"Lightweight, quick and nimble on open terrain.",price:1500,mass:.75,power:640,maxSpeed:900,spring:55,damping:6.5,travel:26,grip:1.05,radius:14,wheelbase:34,drive:"rwd",fuel:85,boost:100,boostForce:1000,color:"#f2c14e",trim:"#26364a",style:"buggy"},
{id:"monster",name:"Monster Truck",desc:"Big wheels, high grip and a heavy-duty frame.",price:4500,mass:1.9,power:820,maxSpeed:700,spring:85,damping:9.5,travel:28,grip:1.3,radius:26,wheelbase:38,drive:"awd",fuel:130,boost:110,boostForce:1350,color:"#3b82f6",trim:"#e5e7eb",style:"monster"},
{id:"rally",name:"Rally Racer",desc:"Low, stiff and fast. Best on smoother routes.",price:7000,mass:.85,power:720,maxSpeed:1050,spring:120,damping:13,travel:10,grip:1.35,radius:13,wheelbase:34,drive:"fwd",fuel:90,boost:100,boostForce:1000,color:"#22a66a",trim:"#101827",style:"rally"},
{id:"dragster",name:"Rocket Dragster",desc:"A powerful rocket platform built for speed.",price:12000,mass:.9,power:900,maxSpeed:1300,spring:75,damping:8,travel:14,grip:.95,radius:13,wheelbase:40,drive:"rwd",fuel:70,boost:150,boostForce:2300,color:"#a855f7",trim:"#fde047",style:"drag"}
];
const UPGRADES=[{id:"engine",name:"Engine",desc:"More drive power and top speed"},{id:"suspension",name:"Suspension",desc:"Better control over rough landings"},{id:"tires",name:"Tires",desc:"More traction on every surface"},{id:"fuel",name:"Fuel tank",desc:"Longer runs between refills"},{id:"boost",name:"Rocket boost",desc:"More thrust and boost capacity"}];
const MAX_LEVEL=5;
const DEFAULT={coins:0,owned:["jeep"],car:"jeep",stage:"country",upgrades:{},best:{},sound:true};
let saveData={...DEFAULT};
try{const raw=JSON.parse(localStorage.getItem("hillRocketSaveV1")||"null");if(raw)saveData={...DEFAULT,...raw,upgrades:raw.upgrades||{},best:raw.best||{}};}catch{}
const save=()=>{try{localStorage.setItem("hillRocketSaveV1",JSON.stringify(saveData));}catch{}refreshWallet();};
const upgradeOf=id=>saveData.upgrades[id]||(saveData.upgrades[id]={engine:0,suspension:0,tires:0,fuel:0,boost:0});
const stage=()=>STAGES.find(s=>s.id===saveData.stage)||STAGES[0];
const car=()=>CARS.find(c=>c.id===saveData.car)||CARS[0];
const price=(c,l)=>Math.round(150*Math.pow(l+1,1.62)*(1+c.price/6000)/10)*10;
let activeScreen="home",garageIndex=0,mode="menu",vehicle=null,runCoins=0,coinsTaken=new Set(),fuelCans=new Set(),particles=[],camera={x:0,y:0,z:1},gravityTarget=1,gravityCurrent=1,gravityClock=0,gameTime=0,lastFrame=0,accumulator=0;
const input={gas:false,brake:false,boost:false},keys=new Set();
let audio=null;
function resize(){const d=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);canvas.style.width=w+"px";canvas.style.height=h+"px";ctx.setTransform(d,0,0,d,0,0);draw();}
addEventListener("resize",resize,{passive:true});
function refreshWallet(){document.querySelectorAll(".wallet").forEach(e=>e.textContent=saveData.coins);}
function showScreen(id){activeScreen=id;document.querySelectorAll(".screen").forEach(e=>e.classList.toggle("active",e.id===id));if(id==="home")renderHome();if(id==="stages")renderStages();if(id==="garage")renderGarage();refreshWallet();}
function hideScreens(){document.querySelectorAll(".screen").forEach(e=>e.classList.remove("active"));activeScreen=null;}
function setPlayUI(on){$("hud").classList.toggle("hidden",!on);$("controls").classList.toggle("hidden",!on);}
function toast(text){const el=$("toast");el.textContent=text;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),1350);}
function renderHome(){$("homeCar").textContent=car().name;$("homeStage").textContent=stage().name;$("homeBest").textContent=(saveData.best[stage().id]||0)+" m";$("sound").textContent=saveData.sound?"🔊 SOUND ON":"🔇 SOUND OFF";refreshWallet();}
function renderStages(){$("stageCards").innerHTML=STAGES.map(s=>'<button class="stage-card '+(s.id===saveData.stage?"selected":"")+'" data-stage="'+s.id+'"><h3>'+s.name+'</h3><p>'+s.desc+'</p><div class="stage-meta"><span>Gravity ×'+(s.chaos?"?":s.gravity)+'</span><span>Grip '+Math.round(s.grip*100)+'%</span><span>Best '+(saveData.best[s.id]||0)+' m</span></div></button>').join("");}
function stat(label,value){return '<div class="stat"><div class="stat-top"><span>'+label+'</span><b>'+Math.round(value*100)+'%</b></div><div class="stat-track"><i style="width:'+clamp(value,0,1)*100+'%"></i></div></div>';}
function renderGarage(){
 const c=CARS[garageIndex],owned=saveData.owned.includes(c.id),u=upgradeOf(c.id);
 $("carName").textContent=c.name;$("carDesc").textContent=c.desc;
 const power=c.power*(1+.15*u.engine),speed=c.maxSpeed*(1+.055*u.engine),grip=c.grip*(1+.065*u.tires),travel=c.travel+2*u.suspension,fuel=c.fuel*(1+.2*u.fuel),boost=c.boost*(1+.2*u.boost);
 $("carStats").innerHTML=stat("POWER",power/1300)+stat("TOP SPEED",speed/1500)+stat("TRACTION",grip/1.7)+stat("SUSPENSION",travel/36)+stat("FUEL",fuel/220)+stat("BOOST",boost/230);
 const action=$("selectCar");
 if(owned){action.textContent=saveData.car===c.id?"✓ SELECTED":"SELECT VEHICLE";action.disabled=saveData.car===c.id;}else{action.textContent="UNLOCK · 🪙 "+c.price;action.disabled=saveData.coins<c.price;}
 $("driveCar").disabled=!owned;
 $("upgrades").innerHTML=UPGRADES.map(item=>{const level=u[item.id],cost=price(c,level),max=level>=MAX_LEVEL;return '<div class="upgrade"><div><b>'+item.name+'</b><small>'+item.desc+'</small><div class="pips">'+Array.from({length:MAX_LEVEL},(_,i)=>'<i class="'+(i<level?"on":"")+'"></i>').join("")+'</div></div><button data-upgrade="'+item.id+'" '+(!owned||max||saveData.coins<cost?"disabled":"")+'>'+(max?"MAX":"🪙 "+cost)+'</button></div>';}).join("");
 drawPreview();
}
function renderVehicle(g,spec,x,y,scale,rotation=0,wheelAngles=[0,0],wheelStates=null){
 g.save();g.translate(x,y);g.rotate(rotation);g.scale(scale,scale);
 const r=spec.radius,wb=spec.wheelbase,baseY=10+r*.5+spec.travel*.6;
 const wheel=(wx,index)=>{const wheelY=baseY-(wheelStates?.[index]?.compression||0);g.save();g.translate(wx,wheelY);g.rotate(wheelAngles[index]||0);g.fillStyle="#161a21";g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();g.strokeStyle="#434957";g.lineWidth=Math.max(2,r*.13);for(let i=0;i<10;i++){const a=i*Math.PI/5;g.beginPath();g.moveTo(Math.cos(a)*r*.78,Math.sin(a)*r*.78);g.lineTo(Math.cos(a)*r,Math.sin(a)*r);g.stroke();}g.fillStyle="#c5cbd5";g.beginPath();g.arc(0,0,r*.5,0,Math.PI*2);g.fill();g.fillStyle="#5b6573";g.beginPath();g.arc(0,0,r*.16,0,Math.PI*2);g.fill();g.restore();};
 g.strokeStyle="#69717c";g.lineWidth=3;for(const wx of [-wb,wb]){g.beginPath();g.moveTo(wx,7);g.lineTo(wx,baseY-(wheelStates?.[wx<0?0:1]?.compression||0));g.stroke();}
 const rounded=(x1,y1,w,h,rad,color)=>{g.fillStyle=color;g.beginPath();g.roundRect(x1,y1,w,h,rad);g.fill();};
 wheel(-wb,0);
 if(spec.style==="monster"){rounded(-48,-12,96,30,8,spec.color);rounded(-24,-38,52,28,8,spec.color);rounded(-18,-34,40,18,4,"#bfe9ff");rounded(-46,-2,92,6,3,spec.trim);}
 else if(spec.style==="buggy"){rounded(-40,-4,80,14,5,spec.color);g.strokeStyle=spec.trim;g.lineWidth=3;g.beginPath();g.moveTo(-20,-4);g.lineTo(-14,-28);g.lineTo(14,-28);g.lineTo(22,-5);g.stroke();rounded(-9,-13,18,8,3,"#bfe9ff");}
 else if(spec.style==="rally"){g.fillStyle=spec.color;g.beginPath();g.moveTo(-50,10);g.lineTo(-48,-4);g.lineTo(-25,-8);g.lineTo(-10,-22);g.lineTo(18,-22);g.lineTo(36,-6);g.lineTo(52,-2);g.lineTo(52,10);g.closePath();g.fill();rounded(-17,-18,42,12,3,"#bfe9ff");rounded(-50,-2,100,5,2,spec.trim);}
 else if(spec.style==="drag"){rounded(-52,-2,118,12,5,spec.color);rounded(-8,-17,32,17,6,"#bfe9ff");rounded(-12,-4,40,7,3,spec.trim);rounded(-62,-7,12,13,2,"#4b5563");}
 else{rounded(-46,-8,92,20,5,spec.color);rounded(-18,-27,40,21,5,spec.color);rounded(-13,-23,30,14,3,"#bfe9ff");rounded(-46,-2,92,5,2,spec.trim);rounded(40,-7,10,9,2,"#fff3c4");}
 wheel(wb,1);g.restore();
}
function drawPreview(){if(!pctx||activeScreen!=="garage")return;const c=CARS[garageIndex];pctx.clearRect(0,0,preview.width,preview.height);const grad=pctx.createLinearGradient(0,0,0,300);grad.addColorStop(0,"#263c54");grad.addColorStop(1,"#101a29");pctx.fillStyle=grad;pctx.fillRect(0,0,900,300);pctx.fillStyle="#101722";pctx.fillRect(0,250,900,50);pctx.save();pctx.translate(450,225);renderVehicle(pctx,c,0,-(10+c.radius*.5+c.travel*.6+c.radius-3),2.1,0,[gameTime*3,gameTime*3]);pctx.restore();if(!saveData.owned.includes(c.id)){pctx.fillStyle="#05080dbb";pctx.fillRect(0,0,900,300);pctx.fillStyle="#fff";pctx.font="800 45px Inter";pctx.textAlign="center";pctx.fillText("LOCKED · "+c.price+" COINS",450,164);}}
function resetRun(){
 const c=car(),u=upgradeOf(c.id);vehicle=createVehicle(c,stage(),u);runCoins=0;coinsTaken=new Set();fuelCans=new Set();particles=[];camera={x:-100,y:vehicle.y-350,z:1};gravityTarget=stage().gravity;gravityCurrent=stage().gravity;gravityClock=5;accumulator=0;mode="play";hideScreens();setPlayUI(true);ensureAudio();toast("GO!");updateHud();
}
function pause(){if(mode!=="play")return;mode="pause";setPlayUI(false);showScreen("pauseScreen");}
function finish(reason){
 if(mode!=="play")return;mode="results";setPlayUI(false);
 const d=Math.max(0,Math.floor(vehicle.distance)),earned=runCoins*5+Math.floor(d/10);
 saveData.coins+=earned;const old=saveData.best[stage().id]||0;saveData.best[stage().id]=Math.max(old,d);save();
 $("resultTitle").textContent=reason;$("resultDistance").textContent=d;$("resultBest").textContent=saveData.best[stage().id];$("resultPicked").textContent=runCoins;$("resultEarned").textContent="+"+earned;showScreen("results");
}
function currentInput(){return{gas:input.gas||keys.has("ArrowRight")||keys.has("d"),brake:input.brake||keys.has("ArrowLeft")||keys.has("a"),boost:input.boost||keys.has(" ")||keys.has("ArrowUp")};}
function update(dt){
 gameTime+=dt;if(mode!=="play"&&mode!=="menu")return;
 if(mode==="menu"){camera.x=lerp(camera.x,0,dt*.2);return;}
 if(stage().chaos){gravityClock-=dt;if(gravityClock<=0){gravityClock=5+Math.random()*4;gravityTarget=[.35,.65,1,1.5,2.1][Math.floor(Math.random()*5)];toast("GRAVITY ×"+gravityTarget);}}
 const baseStage=stage();if(baseStage.chaos)gravityCurrent=lerp(gravityCurrent,gravityTarget,Math.min(1,dt*2));const st={...baseStage,gravity:baseStage.chaos?gravityCurrent:baseStage.gravity};
 const controls=currentInput();const steps=4,sub=dt/steps;for(let i=0;i<steps;i++)stepVehicle(vehicle,st,controls,sub);
 vehicle.distance=Math.max(vehicle.distance,vehicle.x/10);
 const coinStart=Math.max(0,Math.floor((vehicle.x-450)/220)-1),coinEnd=Math.floor((vehicle.x+900)/220);
 for(let i=coinStart;i<=coinEnd;i++){const x=450+i*220,y=terrainHeight(x,st)-54-(i%3)*20;if(!coinsTaken.has(i)&&Math.hypot(vehicle.x-x,vehicle.y-y)<44){coinsTaken.add(i);runCoins++;vehicle.runCoins++;burst(x,y,"#ffd34d");beep(850+runCoins%4*80);}}
 const canStart=Math.max(0,Math.floor((vehicle.x-1200)/2100)-1);
 for(let i=canStart;i<canStart+4;i++){const x=1200+i*2100,y=terrainHeight(x,st)-32;if(!fuelCans.has(i)&&Math.hypot(vehicle.x-x,vehicle.y-y)<52){fuelCans.add(i);vehicle.fuel=Math.min(vehicle.fuelMax,vehicle.fuel+vehicle.fuelMax*.55);toast("FUEL +55%");beep(520);}}
 if(vehicle.fuel<=0&&Math.abs(vehicle.vx)<13&&vehicle.elapsed>3)vehicle.dead=true;
 const angle=Math.atan2(Math.sin(vehicle.angle),Math.cos(vehicle.angle));
 const headX=vehicle.x+Math.cos(angle)*-8-Math.sin(angle)*-28,headY=vehicle.y+Math.sin(angle)*-8+Math.cos(angle)*-28;
 if(headY>terrainHeight(headX,st)+2)vehicle.dead=true;
 if(vehicle.dead){finish(vehicle.fuel<=0?"OUT OF FUEL":"WIPEOUT!");return;}
 for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.gravity*dt;p.life-=dt;}particles=particles.filter(p=>p.life>0);
 const targetZoom=1-clamp(Math.abs(vehicle.vx)/1800,0,.14);camera.z=lerp(camera.z,targetZoom,dt*1.2);
 const viewW=innerWidth/camera.z,viewH=innerHeight/camera.z;
 camera.x=lerp(camera.x,vehicle.x+vehicle.vx*.13-viewW*.34,Math.min(1,dt*5));
 camera.y=lerp(camera.y,vehicle.y-viewH*.57,Math.min(1,dt*4));
 updateHud();
}
function updateHud(){$("distance").textContent=Math.floor(vehicle.distance);$("runCoins").textContent=runCoins;$("speed").textContent=Math.round(Math.abs(vehicle.vx)/8);$("fuelBar").style.width=clamp(vehicle.fuel/vehicle.fuelMax*100,0,100)+"%";$("boostBar").style.width=clamp(vehicle.boost/vehicle.boostMax*100,0,100)+"%";}
function burst(x,y,color){for(let i=0;i<9;i++)particles.push({x,y,vx:(Math.random()-.5)*150,vy:-40-Math.random()*130,gravity:220,life:.45+Math.random()*.3,color});}
function drawSky(st){const grad=ctx.createLinearGradient(0,0,0,innerHeight);grad.addColorStop(0,st.sky[0]);grad.addColorStop(1,st.sky[1]);ctx.fillStyle=grad;ctx.fillRect(0,0,innerWidth,innerHeight);if(st.id==="moon"||st.id==="chaos"){ctx.fillStyle="#ffffffaa";for(let i=0;i<55;i++){const x=((i*139-camera.x*.04)%innerWidth+innerWidth)%innerWidth,y=(i*73)%Math.max(100,innerHeight*.6);ctx.globalAlpha=.35+.4*Math.sin(gameTime*1.5+i);ctx.fillRect(x,y,i%7===0?2:1,i%7===0?2:1);}ctx.globalAlpha=1;}if(st.id==="desert"){ctx.fillStyle="#fff0b5";ctx.beginPath();ctx.arc(innerWidth*.8,innerHeight*.19,31,0,Math.PI*2);ctx.fill();}}
function seeded(n){const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);}
function drawAtmosphere(st){
 const w=innerWidth,h=innerHeight;
 if(st.id==="moon"||st.id==="chaos"){
  ctx.save();for(let i=0;i<85;i++){const x=((i*139-camera.x*.035)%w+w)%w,y=(i*73)%Math.max(100,h*.64);ctx.globalAlpha=.2+.45*(.5+.5*Math.sin(gameTime*.8+i));ctx.fillStyle="#fff";ctx.fillRect(x,y,i%9===0?2:1,i%9===0?2:1);}ctx.restore();
  if(st.id==="moon"){const g=ctx.createRadialGradient(w*.78,h*.2,3,w*.78,h*.2,64);g.addColorStop(0,"#f3f0df");g.addColorStop(1,"#aab2d000");ctx.fillStyle=g;ctx.beginPath();ctx.arc(w*.78,h*.2,64,0,Math.PI*2);ctx.fill();}
 }else{
  const sunX=w*.78,sunY=h*.19;const glow=ctx.createRadialGradient(sunX,sunY,8,sunX,sunY,100);glow.addColorStop(0,"#fff4d8aa");glow.addColorStop(1,"#fff4d800");ctx.fillStyle=glow;ctx.beginPath();ctx.arc(sunX,sunY,100,0,Math.PI*2);ctx.fill();
  for(let i=0;i<5;i++){const x=((i*231-gameTime*5-camera.x*.025)%(w+180)+w+180)%(w+180)-90,y= h*(.12+(i%3)*.09);ctx.fillStyle="#ffffff18";ctx.beginPath();ctx.ellipse(x,y,32+(i%2)*12,8,0,0,Math.PI*2);ctx.ellipse(x+24,y-5,23,11,0,0,Math.PI*2);ctx.ellipse(x+45,y,27,8,0,0,Math.PI*2);ctx.fill();}
 }
}
function drawWorldDetails(st,x0,x1){
 const spacing=st.id==="moon"?205:165;
 for(let x=Math.floor(x0/spacing)*spacing;x<x1;x+=spacing){
  const seed=Math.floor(x/spacing),r=seeded(seed+13),px=x+seeded(seed+4)*75-35,py=terrainHeight(px,st);
  ctx.save();ctx.translate(px,py);
  if(st.id==="desert"){
   ctx.fillStyle="#79502b88";ctx.beginPath();ctx.ellipse(0,-3,9+r*12,3+r*3,0,0,Math.PI*2);ctx.fill();
   if(seed%4===0){ctx.strokeStyle="#54734b";ctx.lineWidth=4;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-22-r*12);ctx.moveTo(0,-12);ctx.lineTo(-8,-19);ctx.moveTo(0,-9);ctx.lineTo(8,-16);ctx.stroke();}
  }else if(st.id==="moon"){
   ctx.fillStyle=seed%3===0?"#d5d8e1":"#747c91";ctx.beginPath();ctx.moveTo(-12,0);ctx.lineTo(-8,-9-r*8);ctx.lineTo(1,-14-r*5);ctx.lineTo(12,-4);ctx.lineTo(10,0);ctx.closePath();ctx.fill();
   if(seed%5===0){ctx.strokeStyle="#b8d9ff99";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(0,-31);ctx.lineTo(8,-21);ctx.stroke();}
  }else if(st.id==="jupiter"){
   ctx.fillStyle="#643a3188";ctx.beginPath();ctx.ellipse(0,-3,12+r*9,4,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle="#d99a72";ctx.beginPath();ctx.moveTo(-8,-3);ctx.lineTo(-5,-13-r*8);ctx.lineTo(4,-18-r*6);ctx.lineTo(12,-4);ctx.closePath();ctx.fill();
  }else{
   const trunk=st.id==="chaos"?"#267e6c":"#5b4934",leaf=st.id==="chaos"?"#8ce5c7":"#397b4c";
   if(seed%3===0){ctx.fillStyle=trunk;ctx.fillRect(-3,-24-r*9,6,25+r*9);ctx.fillStyle=leaf;ctx.beginPath();ctx.arc(0,-29-r*9,13+r*5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(-9,-22-r*7,8,0,Math.PI*2);ctx.arc(9,-22-r*7,8,0,Math.PI*2);ctx.fill();}
   else{ctx.fillStyle="#d8c49a66";ctx.beginPath();ctx.ellipse(0,-3,7+r*9,3,0,0,Math.PI*2);ctx.fill();}
  }
  ctx.restore();
 }
}
function draw(){
 const w=innerWidth,h=innerHeight,st=stage();drawSky(st);drawAtmosphere(st);const z=camera.z||1;
 ctx.save();ctx.scale(z,z);ctx.translate(-camera.x,-camera.y);
 for(let layer=0;layer<2;layer++){ctx.fillStyle=st.far[layer];ctx.beginPath();ctx.moveTo(camera.x-20,camera.y+h/z+500);for(let x=camera.x-20;x<camera.x+w/z+40;x+=22){const yy=h*.57+layer*65+Math.sin(x/(270-layer*70))*45+Math.sin(x/(100-layer*20)+layer)*14;ctx.lineTo(x,yy);}ctx.lineTo(camera.x+w/z+40,camera.y+h/z+500);ctx.fill();}
 const x0=Math.floor((camera.x-30)/10)*10,x1=camera.x+w/z+40;
 ctx.beginPath();ctx.moveTo(x0,terrainHeight(x0,st)+900);for(let x=x0;x<=x1;x+=8)ctx.lineTo(x,terrainHeight(x,st));ctx.lineTo(x1,terrainHeight(x1,st)+900);ctx.closePath();ctx.fillStyle=st.ground[1];ctx.fill();
 ctx.lineJoin="round";ctx.strokeStyle=st.ground[0];ctx.lineWidth=13;ctx.beginPath();for(let x=x0;x<=x1;x+=8){if(x===x0)ctx.moveTo(x,terrainHeight(x,st)+4);else ctx.lineTo(x,terrainHeight(x,st)+4);}ctx.stroke();
 ctx.strokeStyle=st.ground[2];ctx.lineWidth=3;ctx.beginPath();for(let x=x0;x<=x1;x+=8){if(x===x0)ctx.moveTo(x,terrainHeight(x,st)-1);else ctx.lineTo(x,terrainHeight(x,st)-1);}ctx.stroke();
 drawWorldDetails(st,x0,x1);
 for(let x=Math.floor(x0/55)*55;x<x1;x+=55){const y=terrainHeight(x,st);ctx.strokeStyle=st.ground[2];ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-4,y-7);ctx.moveTo(x,y);ctx.lineTo(x+5,y-6);ctx.stroke();}
 const c0=Math.max(0,Math.floor((camera.x-500)/220)),c1=Math.floor((camera.x+w/z-450)/220);
 for(let i=c0;i<=c1;i++){if(coinsTaken.has(i))continue;const x=450+i*220,y=terrainHeight(x,st)-54-(i%3)*20;ctx.fillStyle="#ffd34d";ctx.strokeStyle="#a97916";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,10+Math.abs(Math.sin(gameTime*3+i))*3,11,0,0,Math.PI*2);ctx.fill();ctx.stroke();}
 const f0=Math.max(0,Math.floor((camera.x-1200)/2100)-1);for(let i=f0;i<f0+5;i++){if(fuelCans.has(i))continue;const x=1200+i*2100,y=terrainHeight(x,st)-31;ctx.fillStyle="#e3483f";ctx.fillRect(x-11,y-15,22,29);ctx.fillStyle="#fff";ctx.font="bold 17px sans-serif";ctx.textAlign="center";ctx.fillText("F",x,y+6);}
 if(vehicle){ctx.fillStyle="#0004";ctx.beginPath();ctx.ellipse(vehicle.x,terrainHeight(vehicle.x,st)+4,60,6,0,0,Math.PI*2);ctx.fill();for(const p of particles){ctx.globalAlpha=clamp(p.life*2,0,1);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;renderVehicle(ctx,vehicle.spec,vehicle.x,vehicle.y,1,vehicle.angle,vehicle.wheels.map(w=>w.angle||0),vehicle.wheels);if(currentInput().boost&&vehicle.boost>0){ctx.fillStyle="#ff9d35";ctx.beginPath();ctx.moveTo(vehicle.x-44,vehicle.y);ctx.lineTo(vehicle.x-82-Math.random()*18,vehicle.y+8);ctx.lineTo(vehicle.x-44,vehicle.y+13);ctx.fill();}}
 ctx.restore();
}
function ensureAudio(){if(!saveData.sound)return;try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();if(audio.state==="suspended")audio.resume();}catch{}}
function beep(freq){if(!saveData.sound)return;ensureAudio();if(!audio)return;try{const o=audio.createOscillator(),g=audio.createGain();o.type="triangle";o.frequency.value=freq;g.gain.setValueAtTime(.07,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.16);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.17);}catch{}}
function loop(now){const dt=Math.min(.04,(now-lastFrame)/1000||0);lastFrame=now;if(mode==="play"){accumulator+=dt;const fixed=1/120;let count=0;while(accumulator>=fixed&&count<8){update(fixed);accumulator-=fixed;count++;}}else if(mode==="menu")gameTime+=dt;draw();if(activeScreen==="garage")drawPreview();requestAnimationFrame(loop);}
$("play").onclick=resetRun;$("openGarage").onclick=()=>{garageIndex=CARS.findIndex(c=>c.id===saveData.car);showScreen("garage");};$("openStages").onclick=()=>showScreen("stages");
$("sound").onclick=()=>{saveData.sound=!saveData.sound;save();renderHome();};
document.querySelectorAll("[data-home]").forEach(b=>b.onclick=()=>showScreen("home"));
$("stageCards").addEventListener("click",e=>{const b=e.target.closest("[data-stage]");if(!b)return;saveData.stage=b.dataset.stage;save();renderStages();renderHome();});
$("carPrev").onclick=()=>{garageIndex=(garageIndex+CARS.length-1)%CARS.length;renderGarage();};$("carNext").onclick=()=>{garageIndex=(garageIndex+1)%CARS.length;renderGarage();};
$("selectCar").onclick=()=>{const c=CARS[garageIndex];if(saveData.owned.includes(c.id)){saveData.car=c.id;}else if(saveData.coins>=c.price){saveData.coins-=c.price;saveData.owned.push(c.id);saveData.car=c.id;beep(700);}save();renderGarage();renderHome();};
$("upgrades").addEventListener("click",e=>{const b=e.target.closest("[data-upgrade]");if(!b)return;const c=CARS[garageIndex],u=upgradeOf(c.id),key=b.dataset.upgrade,cost=price(c,u[key]);if(u[key]>=MAX_LEVEL||saveData.coins<cost||!saveData.owned.includes(c.id))return;saveData.coins-=cost;u[key]++;save();renderGarage();});
$("driveCar").onclick=()=>{if(!saveData.owned.includes(CARS[garageIndex].id))return;saveData.car=CARS[garageIndex].id;save();resetRun();};
$("pause").onclick=pause;$("resume").onclick=()=>{mode="play";hideScreens();setPlayUI(true);};$("restart").onclick=resetRun;$("quit").onclick=()=>{mode="menu";vehicle=null;setPlayUI(false);showScreen("garage");};$("retry").onclick=resetRun;$("resultGarage").onclick=()=>{mode="menu";vehicle=null;showScreen("garage");};
function bindHold(id,key){const el=$(id),on=e=>{e.preventDefault();input[key]=true;el.classList.add("active");try{el.setPointerCapture(e.pointerId);}catch{}},off=e=>{input[key]=false;el.classList.remove("active");};el.addEventListener("pointerdown",on);["pointerup","pointercancel","lostpointercapture"].forEach(ev=>el.addEventListener(ev,off));}
bindHold("gas","gas");bindHold("brake","brake");bindHold("boost","boost");
addEventListener("keydown",e=>{const k=e.key===" "?" ":e.key.toLowerCase();keys.add(k);if([" ","arrowleft","arrowright","arrowup"].includes(k))e.preventDefault();if((k==="escape"||k==="p")&&mode==="play")pause();});
addEventListener("keyup",e=>keys.delete(e.key===" "?" ":e.key.toLowerCase()));
addEventListener("blur",()=>{input.gas=input.brake=input.boost=false;keys.clear();if(mode==="play")pause();});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&mode==="play")pause();});
if("serviceWorker"in navigator&&location.protocol!=="file:")addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
renderHome();resize();requestAnimationFrame(loop);
