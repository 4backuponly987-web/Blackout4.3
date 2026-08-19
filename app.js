(()=>{'use strict';
if(!CanvasRenderingContext2D.prototype.roundRect){
 CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){this.rect(x,y,w,h);return this}
}
const $=id=>document.getElementById(id),c=$('game'),ctx=c.getContext('2d'),W=720,H=1280,STEER_Y=.90*H;

const CAR_COSMETICS={
 red:{name:'Redline',cost:0,score:0,color:'#ff5f76',roof:'#20283a'},
 blue:{name:'Midnight',cost:350,score:1500,color:'#4d8dff',roof:'#17233c'},
 lime:{name:'Acid',cost:650,score:4000,color:'#59e08b',roof:'#163028'},
 taxi:{name:'Night Taxi',cost:1000,score:8000,color:'#ffd166',roof:'#202020'},
 white:{name:'Ghost',cost:1500,score:15000,color:'#e8edf7',roof:'#293343'},
 purple:{name:'Ultraviolet',cost:2200,score:25000,color:'#9b68ff',roof:'#271a42'},
 gold:{name:'Gold Rush',cost:3500,score:40000,color:'#f4c84a',roof:'#3b3014'},
 void:{name:'Blackout',cost:6000,score:65000,color:'#161a22',roof:'#05070d'}
};
const ROAD_COSMETICS={
 asphalt:{name:'Asphalt',cost:0,score:0,road:'#20252e',edge:'#d8dde8',reflect:'#ffffff'},
 forest:{name:'Forest Run',cost:500,score:3000,road:'#18221d',edge:'#b7c9b1',reflect:'#eaffd5'},
 desert:{name:'Desert Night',cost:900,score:7000,road:'#2c271f',edge:'#dfc48c',reflect:'#ffe8a8'},
 city:{name:'City Blacktop',cost:1400,score:12000,road:'#252731',edge:'#a9c9ff',reflect:'#b8ddff'},
 snow:{name:'Snow Pass',cost:2200,score:20000,road:'#313945',edge:'#dcecff',reflect:'#ffffff'},
 neon:{name:'Neon Highway',cost:3200,score:35000,road:'#171526',edge:'#8a6cff',reflect:'#35d0b2'},
 lava:{name:'Volcanic Road',cost:5000,score:50000,road:'#241719',edge:'#ff6b4a',reflect:'#ffb84d'}
};
let prog=(()=>{try{return Object.assign({coins:0,ownedCars:['red'],ownedRoads:['asphalt'],car:'red',road:'asphalt'},JSON.parse(localStorage.getItem('blackoutProg')||'{}'))}catch(_){return{coins:0,ownedCars:['red'],ownedRoads:['asphalt'],car:'red',road:'asphalt'}}})();
function saveProg(){localStorage.setItem('blackoutProg',JSON.stringify(prog));$('coins').textContent=prog.coins.toLocaleString()}
function currentCarSkin(){return CAR_COSMETICS[prog.car]||CAR_COSMETICS.red}
function currentRoadSkin(){return ROAD_COSMETICS[prog.road]||ROAD_COSMETICS.asphalt}
let running=false,paused=false,last=performance.now(),score=0,best=Number(localStorage.getItem('blackoutBest')||0);
let car={x:W/2,y:H*.79,w:48,h:86,targetX:W/2},roadX=W/2,roadWidth=455,curve=0,targetCurve=0,speed=310;
let objs=[],nextSpawn=0,battery=1,headlights=false,overheat=0,darkTime=0,multi=1,weather='clear',weatherTimer=0;
let steerPointers=new Map(),lightPointers=new Set(),shake=0,flash=0,crashing=false,crashT=0,crashSpin=0,crashVX=0,sparks=[],nearStreak=0;
function rand(a,b){return a+Math.random()*(b-a)} function clamp(v,a,b){return Math.max(a,Math.min(b,v))}

function nearMissPop(text){
  const host=document.querySelector('.game'),e=document.createElement('div');
  e.className='near-pop';e.textContent=text;host.appendChild(e);setTimeout(()=>e.remove(),700);
}
function itemCard(key,item,type){
  const owned=(type==='car'?prog.ownedCars:prog.ownedRoads).includes(key);
  const selected=(type==='car'?prog.car:prog.road)===key;
  const scoreOK=best>=item.score;
  const canBuy=scoreOK&&prog.coins>=item.cost;
  const d=document.createElement('div');
  d.className='shop-item'+(selected?' selected':'')+(!owned&&!scoreOK?' locked':'');
  let preview='';
  if(type==='car'){
    preview=`<div style="width:34px;height:58px;border-radius:7px;background:${item.color};position:relative"><div style="position:absolute;left:6px;right:6px;top:10px;height:16px;background:${item.roof};border-radius:3px"></div></div>`;
  }else{
    preview=`<div style="width:88%;height:54px;background:${item.road};border-left:4px solid ${item.edge};border-right:4px solid ${item.edge};position:relative"><i style="position:absolute;left:50%;top:0;bottom:0;border-left:2px dashed ${item.reflect}"></i></div>`;
  }
  d.innerHTML=`<div class="shop-preview">${preview}</div><b>${item.name}</b><small>${owned?'Owned':scoreOK?item.cost.toLocaleString()+' coins':'Reach '+item.score.toLocaleString()+' score'}</small><button class="shop-buy ${!owned&&canBuy?'buy':''}" ${!owned&&!canBuy?'disabled':''}>${owned?(selected?'SELECTED':'USE'):(canBuy?'BUY':'LOCKED')}</button>`;
  d.querySelector('button').onclick=()=>{
    if(owned){if(type==='car')prog.car=key;else prog.road=key}
    else if(canBuy){
      prog.coins-=item.cost;
      if(type==='car'){prog.ownedCars.push(key);prog.car=key}else{prog.ownedRoads.push(key);prog.road=key}
    }
    saveProg();renderShop()
  };
  return d;
}
function renderShop(){
  const cg=$('carShop'),rg=$('roadShop');cg.innerHTML='';rg.innerHTML='';
  Object.entries(CAR_COSMETICS).forEach(([k,v])=>cg.appendChild(itemCard(k,v,'car')));
  Object.entries(ROAD_COSMETICS).forEach(([k,v])=>rg.appendChild(itemCard(k,v,'road')));
}
function openShop(){renderShop();$('shopOverlay').classList.remove('hidden')}
function reset(){score=0;car.x=W/2;car.targetX=W/2;roadX=W/2;curve=0;targetCurve=0;speed=310;objs=[];nextSpawn=0;battery=1;headlights=false;overheat=0;darkTime=0;multi=1;weather='clear';weatherTimer=0;shake=0;flash=0;crashing=false;crashT=0;crashSpin=0;crashVX=0;sparks=[];nearStreak=0;running=true;paused=false;$('gameOver').classList.add('hidden');$('pauseOverlay').classList.add('hidden');$('startOverlay').classList.add('hidden');spawnAhead();updateHud();last=performance.now()}
function updateHud(){$('score').textContent=Math.floor(score);$('best').textContent=Math.floor(best);$('multi').textContent='×'+multi.toFixed(1);$('coins').textContent=prog.coins.toLocaleString();$('batteryFill').style.width=(battery*100)+'%';$('batteryFill').style.background=battery<.25?'#ff5f76':'#ffd166'}
function roadCenterAt(y){const rel=(H-y)/H;return roadX+curve*rel*rel*340}
function spawnAhead(){while(nextSpawn<1900){const y=-nextSpawn-110,rc=roadCenterAt(Math.max(0,y)),early=score<700,r=Math.random();if(early){if(r<.48)objs.push({type:'car',x:rc+rand(-roadWidth*.24,roadWidth*.24),y,w:42,h:78,vy:rand(80,135),passed:false,kind:Math.random()<.2?'van':Math.random()<.25?'sport':'sedan'});else if(r<.60){const side=Math.random()<.5?-1:1;objs.push({type:'barrier',x:rc+side*roadWidth*.30,y,w:56,h:56,vy:0,passed:false})}nextSpawn+=rand(260,390)}else{if(r<.58)objs.push({type:'car',x:rc+rand(-roadWidth*.27,roadWidth*.27),y,w:42,h:78,vy:rand(75,145),passed:false,kind:Math.random()<.2?'van':Math.random()<.25?'sport':'sedan'});else if(r<.72){const side=Math.random()<.5?-1:1;objs.push({type:'barrier',x:rc+side*roadWidth*.30,y,w:58,h:58,vy:0,passed:false})}nextSpawn+=rand(220,340)}}}
function lightVisible(){return headlights&&overheat<=0}
function hit(o){const ax=car.x-car.w/2,ay=car.y-car.h/2,bx=o.x-o.w/2,by=o.y-o.h/2;return ax<bx+o.w&&ax+car.w>bx&&ay<by+o.h&&ay+car.h>by}
function crash(){
 if(crashing||!running)return;
 crashing=true;
 crashT=0;
 running=false;
 paused=false;
 shake=.75;
 flash=.16;
 crashSpin=rand(-5.5,5.5);
 crashVX=rand(-230,230);

 for(let i=0;i<34;i++){
   sparks.push({
     x:car.x+rand(-18,18),
     y:car.y+rand(-25,25),
     vx:rand(-260,260),
     vy:rand(-220,80),
     life:rand(.35,.8)
   });
 }

 if(score>best){
   best=score;
   localStorage.setItem('blackoutBest',String(best));
 }
 if(navigator.vibrate)navigator.vibrate([35,55,45,40,30]);
}

function finishCrash(){
 crashing=false;
 const runCoins=Math.max(2,Math.floor(score/500));prog.coins+=runCoins;saveProg();
 $('finalText').textContent='Distance '+Math.floor(score)+' • Best '+Math.floor(best)+' • +'+runCoins+' coins';
 $('gameOver').classList.remove('hidden');
}

function update(dt){
 if(crashing){
   crashT+=dt;
   car.x+=crashVX*dt;
   crashVX*=Math.max(0,1-dt*1.8);
   crashSpin*=Math.max(0,1-dt*.9);

   for(const s of sparks){
     s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=520*dt;s.life-=dt;
   }
   sparks=sparks.filter(s=>s.life>0);
   flash=Math.max(0,flash-dt);

   if(crashT>.95)finishCrash();
   return;
 }
 if(!running||paused)return;speed=Math.min(720,speed+dt*(score<900?5.5:8.5));if(Math.random()<dt*.19)targetCurve=rand(-1.6,1.6);curve+=(targetCurve-curve)*dt*1.22;roadX=clamp(roadX+curve*16*dt,W*.34,W*.66);const steerGrip=weather==='rain'?.82:1;car.x+=(car.targetX-car.x)*Math.min(1,dt*12*steerGrip);const center=roadCenterAt(car.y);
 const roadEdge=roadWidth*.43;
 if(Math.abs(car.x-center)>roadEdge+car.w*.18){
   crash();return;
 }
if(overheat>0){overheat-=dt;headlights=false} if(headlights&&overheat<=0){battery-=dt/3;darkTime=0;multi=1;if(battery<=0){battery=0;overheat=1.15;headlights=false;if(navigator.vibrate)navigator.vibrate([18,35,18])}}else{battery=Math.min(1,battery+dt/4.4);darkTime+=dt;multi=1+Math.min(2.5,darkTime/5.0)}
weatherTimer+=dt;if(weatherTimer>28){weatherTimer=0;const r=Math.random();weather=r<.28?'rain':r<.50?'fog':r<.72?'storm':'clear';$('message').textContent=weather==='storm'?'Storm — lightning may reveal the road.':weather==='fog'?'Fog — your beam is shorter.':weather==='rain'?'Rain — reflections make distance harder.':'Clear road.'}if(weather==='storm'&&Math.random()<dt*.12)flash=.14;flash=Math.max(0,flash-dt);
const dy=speed*dt;nextSpawn-=dy;for(const o of objs){o.y+=dy-o.vy*dt;const rc=roadCenterAt(o.y);o.x+=(rc-o.x)*dt*.055;if(o.type==='car'&&!o.passed&&o.y>car.y+car.h*.4){o.passed=true;const dx=Math.abs(o.x-car.x);if(dx<78){const bonus=Math.round((150+Math.min(nearStreak,8)*35)*multi);score+=bonus;nearStreak++;prog.coins+=Math.max(1,Math.floor(bonus/120));nearMissPop('NEAR MISS +'+bonus);if(navigator.vibrate)navigator.vibrate(7)}else if(dx>130){nearStreak=0}}if(hit(o)){crash();return}}objs=objs.filter(o=>o.y<H+150);spawnAhead();score+=dy/18*multi;if(score>best){best=score;localStorage.setItem('blackoutBest',String(best))}updateHud()}

function sceneryVisibility(y){
  const distAhead=car.y-y;
  if(flash>0)return 1;

  // Close roadside hints are barely visible without headlights.
  if(y>=car.y-95)return .12;

  if(lightVisible()){
    const range=weather==='fog'?310:weather==='rain'?430:560;
    if(distAhead>0&&distAhead<range){
      return .18+.82*(1-distAhead/range);
    }
  }
  return 0;
}

function drawTree(x,y,s,alpha){
  ctx.globalAlpha=alpha;
  ctx.fillStyle='#4d3425';
  ctx.fillRect(x-s*.08,y-s*.10,s*.16,s*.36);
  ctx.fillStyle='#173c29';
  ctx.beginPath();
  ctx.moveTo(x,y-s*.65);ctx.lineTo(x-s*.38,y);ctx.lineTo(x+s*.38,y);ctx.closePath();ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x,y-s*.42);ctx.lineTo(x-s*.46,y+s*.18);ctx.lineTo(x+s*.46,y+s*.18);ctx.closePath();ctx.fill();
  ctx.globalAlpha=1;
}
function drawCactus(x,y,s,alpha){
  ctx.globalAlpha=alpha;ctx.fillStyle='#356d45';
  ctx.fillRect(x-s*.09,y-s*.48,s*.18,s*.62);
  ctx.fillRect(x-s*.27,y-s*.22,s*.18,s*.10);
  ctx.fillRect(x-s*.27,y-s*.34,s*.10,s*.22);
  ctx.fillRect(x+s*.09,y-s*.12,s*.18,s*.10);
  ctx.fillRect(x+s*.17,y-s*.28,s*.10,s*.24);
  ctx.globalAlpha=1;
}
function drawBuilding(x,y,s,alpha){
  ctx.globalAlpha=alpha;
  ctx.fillStyle='#202838';
  ctx.fillRect(x-s*.34,y-s*.64,s*.68,s*.64);
  ctx.fillStyle='#ffd166';
  for(let yy=0;yy<3;yy++)for(let xx=0;xx<2;xx++){
    if((xx+yy+Math.floor(x))%2===0)
      ctx.fillRect(x-s*.22+xx*s*.22,y-s*.51+yy*s*.17,s*.10,s*.07);
  }
  ctx.globalAlpha=1;
}
function drawRock(x,y,s,alpha,color='#51463b'){
  ctx.globalAlpha=alpha;ctx.fillStyle=color;
  ctx.beginPath();
  ctx.moveTo(x-s*.35,y);ctx.lineTo(x-s*.20,y-s*.30);ctx.lineTo(x+s*.15,y-s*.38);ctx.lineTo(x+s*.38,y-s*.08);ctx.lineTo(x+s*.24,y+s*.08);ctx.closePath();ctx.fill();
  ctx.globalAlpha=1;
}
function drawNeonPost(x,y,s,alpha){
  ctx.globalAlpha=alpha;
  ctx.fillStyle='#24223c';ctx.fillRect(x-s*.05,y-s*.55,s*.10,s*.55);
  ctx.shadowBlur=12;ctx.shadowColor='#35d0b2';ctx.fillStyle='#35d0b2';
  ctx.fillRect(x-s*.16,y-s*.55,s*.32,s*.07);
  ctx.shadowBlur=0;ctx.globalAlpha=1;
}
function drawLavaRock(x,y,s,alpha){
  drawRock(x,y,s,alpha,'#2c1b1d');
  ctx.globalAlpha=alpha*.7;ctx.strokeStyle='#ff6b4a';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(x-s*.1,y-s*.28);ctx.lineTo(x+s*.03,y-s*.12);ctx.lineTo(x+s*.17,y-s*.25);ctx.stroke();
  ctx.globalAlpha=1;
}
function drawSnowBank(x,y,s,alpha){
  ctx.globalAlpha=alpha;
  ctx.fillStyle='#dcecff';
  ctx.beginPath();ctx.arc(x,y,s*.28,Math.PI,Math.PI*2);ctx.fill();
  ctx.globalAlpha=1;
}

function drawScenery(){
  const roadKey=prog.road||'asphalt';
  for(let y=20;y<H;y+=78){
    const alpha=sceneryVisibility(y);
    if(alpha<=0)continue;

    const rc=roadCenterAt(y);
    const pers=1-(y/H)*.4;
    const half=roadWidth*.5*pers;
    const s=28+pers*42;

    // deterministic-ish alternating positions so scenery doesn't flicker.
    const wobble=Math.sin(y*.071)*22;
    const leftX=rc-half-55-wobble;
    const rightX=rc+half+55+wobble;

    if(roadKey==='forest'){
      drawTree(leftX,y,s,alpha);drawTree(rightX,y+18,s*.92,alpha);
      if((Math.floor(y/78)%2)===0){drawTree(leftX-48,y+34,s*.72,alpha*.85);drawTree(rightX+46,y-8,s*.68,alpha*.8)}
    }else if(roadKey==='desert'){
      drawCactus(leftX,y,s*.85,alpha);drawRock(rightX,y+15,s*.8,alpha);
      if((Math.floor(y/78)%3)===0)drawRock(leftX-45,y+28,s*.55,alpha*.7);
    }else if(roadKey==='city'){
      drawBuilding(leftX-15,y,s*1.15,alpha);drawBuilding(rightX+15,y+22,s*.95,alpha);
    }else if(roadKey==='snow'){
      drawSnowBank(leftX,y+15,s,alpha);drawSnowBank(rightX,y+8,s*.9,alpha);
      if((Math.floor(y/78)%2)===0){drawTree(leftX-34,y-8,s*.58,alpha*.75);drawTree(rightX+34,y+18,s*.62,alpha*.75)}
    }else if(roadKey==='neon'){
      drawNeonPost(leftX,y,s,alpha);drawNeonPost(rightX,y+12,s*.95,alpha);
    }else if(roadKey==='lava'){
      drawLavaRock(leftX,y,s,alpha);drawLavaRock(rightX,y+12,s*.88,alpha);
    }else{
      // Asphalt: subtle roadside posts / scrub only.
      ctx.globalAlpha=alpha*.7;
      ctx.fillStyle='#394150';
      ctx.fillRect(leftX,y-s*.3,5,s*.3);
      ctx.fillRect(rightX,y-s*.3,5,s*.3);
      ctx.globalAlpha=1;
    }
  }
}

function drawRoad(){
 ctx.fillStyle='#05070d';ctx.fillRect(0,0,W,H);
 const skin=currentRoadSkin();

 for(let y=0;y<H;y+=24){
   const rc=roadCenterAt(y),pers=1-(y/H)*.4,half=roadWidth*.5*pers;
   const distAhead=car.y-y;

   let visible=0;
   // Without headlights, only the last-second road immediately around the car is readable.
   if(y>=car.y-145)visible=1;
   else if(lightVisible()){
     const range=weather==='fog'?340:weather==='rain'?480:610;
     if(distAhead>0&&distAhead<range)visible=.25+.75*(1-distAhead/range);
   }
   if(flash>0)visible=1;

   ctx.globalAlpha=clamp(visible,0,1);
   ctx.fillStyle=skin.road;ctx.fillRect(rc-half,y,half*2,26);

   // edge lines
   ctx.fillStyle=skin.edge;
   ctx.fillRect(rc-half,y,3,26);ctx.fillRect(rc+half-3,y,3,26);

   // centre dash
   if((Math.floor(y/48)%2)===0){
     ctx.globalAlpha=clamp(visible*.55,0,1);
     ctx.fillStyle=skin.reflect;ctx.fillRect(rc-2,y,4,24);
   }

   // reflectors remain barely visible at close range only.
   if(y>=car.y-185){
     ctx.globalAlpha=.18;
     ctx.fillStyle=skin.reflect;
     ctx.fillRect(rc-half+5,y,4,5);ctx.fillRect(rc+half-9,y,4,5);
   }

   ctx.globalAlpha=1;
 }
}
function drawObjects(){
 for(const o of objs){
   const dist=Math.abs(o.y-car.y);
   let a=0;

   if(lightVisible()){
     const range=weather==='fog'?330:weather==='rain'?450:560;
     if(dist<range&&o.y<car.y)a=.22+.78*(1-Math.min(1,dist/range));
   }
   if(flash>0)a=1;

   if(o.type==='car'){
     drawVehicle(o,a);
   }else{
     ctx.globalAlpha=clamp(a,0,1);
     const x=o.x-o.w/2,y=o.y-o.h/2;
     ctx.fillStyle='#ff9b57';
     ctx.fillRect(x,y,o.w,o.h);
     ctx.fillStyle='#fff1bf';
     for(let i=0;i<3;i++)ctx.fillRect(x+8,y+8+i*15,o.w-16,5);
     ctx.globalAlpha=1;
   }

   // Tiny brake-light warning only when dangerously close in darkness.
   if(o.type==='car'&&!lightVisible()&&flash<=0&&o.y<car.y&&dist<125){
     const glow=Math.max(0,1-dist/125);
     const x=o.x-o.w/2,y=o.y-o.h/2;
     ctx.globalAlpha=.10+.28*glow;
     ctx.fillStyle='#ff2447';
     ctx.fillRect(x+8,y+o.h-11,8,5);
     ctx.fillRect(x+o.w-16,y+o.h-11,8,5);
     ctx.globalAlpha=1;
   }
 }
}
function drawLight(){if(!lightVisible())return;ctx.save();ctx.globalCompositeOperation='screen';const topY=weather==='fog'?H*.46:H*.18;const g=ctx.createLinearGradient(0,car.y,0,topY);g.addColorStop(0,'rgba(255,235,160,.28)');g.addColorStop(1,'rgba(255,235,160,.02)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(car.x-34,car.y-40);ctx.lineTo(car.x+34,car.y-40);ctx.lineTo(roadCenterAt(topY)+200,topY);ctx.lineTo(roadCenterAt(topY)-200,topY);ctx.closePath();ctx.fill();ctx.restore()}
function drawCar(){
 const skin=currentCarSkin();

 // Draw player car in SCREEN SPACE, always visible.
 ctx.save();
 ctx.globalAlpha=1;
 ctx.translate(car.x,car.y);
 if(crashing)ctx.rotate(crashSpin*crashT);

 // glow/outline so it cannot disappear into darkness
 ctx.shadowColor='rgba(255,255,255,.55)';
 ctx.shadowBlur=10;

 // body
 ctx.fillStyle=skin.color;
 ctx.beginPath();
 ctx.roundRect(-car.w/2+3,-car.h/2+3,car.w-6,car.h-6,8);
 ctx.fill();

 ctx.shadowBlur=0;
 ctx.lineWidth=2;
 ctx.strokeStyle='rgba(255,255,255,.9)';
 ctx.stroke();

 // windscreen / roof
 ctx.fillStyle=skin.roof;
 ctx.beginPath();
 ctx.roundRect(-car.w/2+9,-car.h/2+14,car.w-18,24,5);
 ctx.fill();

 ctx.fillStyle='#182131';
 ctx.beginPath();
 ctx.roundRect(-car.w/2+10,2,car.w-20,20,4);
 ctx.fill();

 // wheels
 ctx.fillStyle='#020306';
 ctx.fillRect(-car.w/2-2,-27,7,20);
 ctx.fillRect(car.w/2-5,-27,7,20);
 ctx.fillRect(-car.w/2-2,18,7,20);
 ctx.fillRect(car.w/2-5,18,7,20);

 // tail lights
 ctx.fillStyle='#ff2848';
 ctx.fillRect(-car.w/2+8,car.h/2-12,9,6);
 ctx.fillRect(car.w/2-17,car.h/2-12,9,6);

 // tiny headlights on nose
 ctx.fillStyle='#fff4b8';
 ctx.fillRect(-car.w/2+8,-car.h/2+7,8,5);
 ctx.fillRect(car.w/2-16,-car.h/2+7,8,5);

 ctx.restore();

 // crash sparks
 for(const s of sparks){
   ctx.globalAlpha=Math.max(0,s.life/.8);
   ctx.fillStyle='#ffd166';
   ctx.fillRect(s.x,s.y,5,5);
 }
 ctx.globalAlpha=1;
}
function drawWeather(){if(weather==='rain'){ctx.strokeStyle='rgba(180,210,255,.24)';ctx.lineWidth=2;for(let i=0;i<35;i++){const x=(i*97+performance.now()*.25)%W,y=(i*53+performance.now()*.55)%H;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-8,y+18);ctx.stroke()}}if(weather==='fog'){ctx.fillStyle='rgba(210,220,235,.09)';ctx.fillRect(0,0,W,H*.7)}if(flash>0){ctx.fillStyle='rgba(255,255,255,'+(flash/.16*.65)+')';ctx.fillRect(0,0,W,H)}}
function draw(){
 ctx.save();

 if(shake>0){
   shake=Math.max(0,shake-.02);
   ctx.translate(rand(-8,8)*shake,rand(-8,8)*shake);
 }

 drawScenery();
 drawRoad();
 drawObjects();
 drawLight();
 drawWeather();

 // bottom steering area is part of the world UI
 ctx.fillStyle='rgba(15,22,38,.6)';
 ctx.fillRect(0,STEER_Y,W,H-STEER_Y);
 ctx.strokeStyle='rgba(255,255,255,.08)';
 ctx.beginPath();
 ctx.moveTo(0,STEER_Y);
 ctx.lineTo(W,STEER_Y);
 ctx.stroke();

 // PLAYER CAR MUST BE LAST.
 drawCar();

 ctx.restore();
}

function loop(t){const dt=Math.min(.033,(t-last)/1000||0);last=t;try{update(dt);draw()}catch(e){console.error(e)}requestAnimationFrame(loop)}
function pos(e){const r=c.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H}}
c.addEventListener('pointerdown',e=>{if(!running||paused)return;e.preventDefault();c.setPointerCapture?.(e.pointerId);const p=pos(e);if(p.y>=STEER_Y){steerPointers.set(e.pointerId,{lastX:p.x});car.targetX=car.x}else{lightPointers.add(e.pointerId);if(overheat<=0)headlights=true}})
c.addEventListener('pointermove',e=>{if(!running||paused)return;const p=pos(e);if(steerPointers.has(e.pointerId)){const s=steerPointers.get(e.pointerId),dx=p.x-s.lastX;car.targetX+=dx*1.15;s.lastX=p.x}})
function release(e){steerPointers.delete(e.pointerId);if(lightPointers.has(e.pointerId)){lightPointers.delete(e.pointerId);headlights=lightPointers.size>0&&overheat<=0}}
c.addEventListener('pointerup',release);c.addEventListener('pointercancel',release);
$('startBtn').onclick=reset;$('againBtn').onclick=reset;$('restartBtn').onclick=reset;$('shopBtn').onclick=openShop;$('pauseShopBtn').onclick=openShop;$('shopClose').onclick=()=>$('shopOverlay').classList.add('hidden');$('pauseBtn').onclick=()=>{if(!running)return;paused=true;$('pauseOverlay').classList.remove('hidden')};$('resumeBtn').onclick=()=>{paused=false;$('pauseOverlay').classList.add('hidden');last=performance.now()};$('homeBtn').onclick=()=>{paused=true;$('pauseOverlay').classList.remove('hidden')};$('best').textContent=Math.floor(best);$('coins').textContent=prog.coins.toLocaleString();requestAnimationFrame(loop);
async function setupOffline(){const s=$('offlineState');if(!('serviceWorker'in navigator)){s.textContent='Unavailable';return}try{s.textContent='Preparing…';const reg=await navigator.serviceWorker.register('./sw.js?v=1',{scope:'./',updateViaCache:'none'});await navigator.serviceWorker.ready;try{await reg.update()}catch(_){}if(reg.waiting)reg.waiting.postMessage('SKIP_WAITING');const shell=['./index.html','./app.js','./style.css','./manifest.webmanifest','./icon-192.png','./icon-512.png'];for(const p of shell){try{await fetch(p+'?prime=1',{cache:'reload'})}catch(_){}}await new Promise(r=>setTimeout(r,900));let ok=true;for(const p of shell){if(!(await caches.match(new URL(p,location.href).href,{ignoreSearch:true}))){ok=false;break}}s.textContent=ok?'Ready ✓':'Open online once';if(ok)s.style.color='#35d0b2'}catch(e){console.error(e);s.textContent='Not ready'}}window.addEventListener('load',setupOffline);
 drawCar(); // Always render player car last so darkness/road cannot hide it

})();