'use strict'
// Phase-1 interactive vehicle system acceptance:
// 34 scooters (16 rack + 12 npc parked + 6 npc moving) + 16 cars (7 parked + 9 two-way AI)
// every vehicle has an identity; keyboard/touch mount, drive, brake, dismount and switch;
// AI following / crossing yield / pedestrian braking; no car traffic in Nandajie; car entry blocked.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url'),{chromium,devices}=require('playwright')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let passed=0;const ok=s=>{passed++;console.log('PASS '+s)}
;(async()=>{
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-gpu']})
 try{
  let built=fs.readFileSync(path.resolve(__dirname,'..','宣化漫游3D.html'),'utf8')
  const A='ui=makeUI(game,w,scene,camera,renderer)',B='return {p,car,active,keys'
  assert(built.includes(A)&&built.includes(B),'instrument anchors missing')
  built=built.replace(A,'window.test={game,w,scene,camera,renderer};ui=makeUI(game,w,scene,camera,renderer)').replace(B,'window.poseMe=pose;'+B)
  const inst=path.resolve(__dirname,'..','build','vehicles-instrumented.html');fs.mkdirSync(path.dirname(inst),{recursive:true});fs.writeFileSync(inst,built)
  const url=pathToFileURL(inst).href
  const shots=path.resolve(__dirname,'..','build','vehicles');fs.mkdirSync(shots,{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720}});page.setDefaultTimeout(25000)
  const errs=[],bad=[];page.on('pageerror',e=>{errs.push(String(e));console.log('PAGEERROR',e.message)});page.on('request',r=>{const u=r.url();if(!u.startsWith('file:')&&!u.startsWith('data:')&&!u.startsWith('blob:'))bad.push(u)})
  await page.goto(url);await page.waitForFunction(()=>window.test&&document.getElementById('loading').hidden,null,{timeout:30000});await sleep(350)

  // 1) complete inventory + geometry safety ------------------------------------------------
  const inv=await page.evaluate(()=>{
   const {w,game:g}=test,F=g.fleet,N=g.npcBikes,C=XuanhuaCity
   const src={};for(const v of F.vehicles)src[v.source]=(src[v.source]||0)+1
   const ids=new Set(F.vehicles.map(v=>v.id)),models=new Set(F.vehicles.map(v=>v.model))
   const rackPos=F.vehicles.filter(v=>v.source==='static-rack')
   const rackBad=[];for(const rack of w.core.bikes){const grp=rackPos.filter(v=>Math.abs(v.model.position.x-rack.x)<.25&&v.model.position.z>=rack.z-.3&&v.model.position.z<=rack.z+3.3);if(grp.length!==4)rackBad.push([rack.x,rack.z,grp.length])}
   const npcParkedOk=N.parked.every(b=>b.m&&b.id&&b.interactive&&b.m.parent)&&N.parked.length===12
   const npcMovingOk=N.moving.every(b=>b.m&&b.id&&b.interactive&&b.rider&&b.rider.visible)&&N.moving.length===6
   const routes=F.routes.map(r=>{
    let n=0,restrict=0,wall=0;for(const leg of [r.fwd,r.back])for(const q of leg){n++;if(F.carRestricted(q.x,q.z))restrict++;if(w.wallHit(q.x,q.z,.98))wall++}
    const midF=r.fwd[Math.floor(r.fwd.length/2)],midB=r.back[Math.floor(r.back.length/2)]
    return {label:r.label,lenF:+r.lenF.toFixed(0),lenB:+r.lenB.toFixed(0),n,restrict,wall,opp:+Math.hypot(midF.x-midB.x,midF.z-midB.z).toFixed(1)}
   })
   const anchors=(g.shop&&g.shop.anchors)||[];let anchorMin=99,raceMin=99,ballMin=99,schoolMin=99
   for(const v of F.vehicles){if(v.kind!=='car')continue;const x=v.model.position.x,z=v.model.position.z
    for(const a of anchors)anchorMin=Math.min(anchorMin,Math.hypot(x-a.x,z-a.z)-a.radius)
    raceMin=Math.min(raceMin,...g.race.map(r=>Math.hypot(x-r.x,z-r.z)))
    ballMin=Math.min(ballMin,Math.hypot(x-403.08,z-706));schoolMin=Math.min(schoolMin,Math.hypot(x-291.96,z-558.65))
   }
   for(const r of F.routes)for(const leg of [r.fwd,r.back])for(const q of leg){raceMin=Math.min(raceMin,...g.race.map(rr=>Math.hypot(q.x-rr.x,q.z-rr.z)));for(const a of anchors)anchorMin=Math.min(anchorMin,Math.hypot(q.x-a.x,q.z-a.z)-a.radius)}
   const carVsWall=F.vehicles.filter(v=>v.kind==='car'&&w.wallHit(v.model.position.x,v.model.position.z,.95)).map(v=>v.source)
   const carRestricted=F.vehicles.filter(v=>v.kind==='car'&&F.carRestricted(v.model.position.x,v.model.position.z)).length
   const parkedCars=F.vehicles.filter(v=>v.source==='parked-car').map(v=>({name:v.name,variant:v.variant,pos:[+v.model.position.x.toFixed(0),+v.model.position.z.toFixed(0)]}))
   const oldStaticWalls=w.walls.filter(b=>b.type==='scooter'||b.type==='parked').length
   return {info:F.info(),src,uniqueIds:ids.size,uniqueModels:models.size,noParent:F.vehicles.filter(v=>!v.model.parent).length,allInteractive:F.vehicles.every(v=>v.interactive===true&&!!v.id&&!!v.name),rackBad,npcParkedOk,npcMovingOk,routes,anchorMin:+anchorMin.toFixed(1),raceMin:+raceMin.toFixed(1),ballMin:+ballMin.toFixed(1),schoolMin:+schoolMin.toFixed(1),carVsWall,carRestricted,parkedCars,oldStaticWalls,
    blocked:{gate:F.carRestricted(409,700),mid:F.carRestricted(407,600),south:F.carRestricted(403,470),outside:F.carRestricted(409,440),fucheng:F.carRestricted(100,700)}}
  })
  assert.equal(errs.length,0);assert.deepEqual(bad,[])
  assert.deepEqual(inv.info,{vehicles:50,bikes:34,cars:16,aiCars:9,routes:7,sources:{'static-rack':16,'npc-parked':12,'npc-moving':6,'parked-car':7,'npc-car':9}},'fleet inventory '+JSON.stringify(inv.info))
  assert.equal(inv.uniqueIds,50);assert.equal(inv.uniqueModels,50);assert.equal(inv.noParent,0);assert(inv.allInteractive);assert.deepEqual(inv.rackBad,[]);assert(inv.npcParkedOk&&inv.npcMovingOk);assert.equal(inv.oldStaticWalls,0)
  assert.equal(inv.routes.length,7);assert(inv.routes.every(r=>r.restrict===0&&r.wall===0&&r.opp>2.5&&r.lenF>100),'routes '+JSON.stringify(inv.routes))
  assert.equal(inv.carRestricted,0);assert.deepEqual(inv.carVsWall,[]);assert(inv.raceMin>8,'car/race clearance '+inv.raceMin);assert(inv.ballMin>20,'car/ball clearance '+inv.ballMin);assert(inv.schoolMin>20,'car/school clearance '+inv.schoolMin);assert(inv.anchorMin>2,'car/shop anchor clearance '+inv.anchorMin)
  assert.deepEqual(inv.blocked,{gate:true,mid:true,south:true,outside:false,fucheng:false})
  ok('fleet inventory: 50 = 34 bikes (16 rack +12 npc parked +6 npc moving) + 16 cars (7 parked +9 AI on 7 two-way routes); all unique/interactive/in scene; old rack decor replaced; no static scooter/parked walls left')
  ok('car geometry: routes avoid Nandajie/walls, two lanes opposite; cars clear race '+inv.raceMin+' m, stone balls '+inv.ballMin+' m, school gate '+inv.schoolMin+' m, shop anchors '+inv.anchorMin+' m; parked: '+inv.parkedCars.map(p=>p.name+'@'+p.pos.join(',')).join(' | '))

  // 2) deterministic traffic AI: crossing yield, following, pedestrian braking -----------------
  const aiT=await page.evaluate(()=>{
   const g=test.game,F=g.fleet,w=test.w,ai=F.aiCars
   const snap=ai.map(v=>({leg:v.ai.leg,s:v.ai.s,speed:v.ai.speed,turn:v.ai.turn,taken:v.taken,x:v.model.position.x,z:v.model.position.z,yaw:v.model.rotation.y}))
   const posAt=(v,leg,s)=>{const r=v.route,pts=leg==='fwd'?r.fwd:r.back,cs=leg==='fwd'?r.fC:r.bC;let i=1;while(i<pts.length-1&&cs[i]<s)i++;const a=pts[i-1],b=pts[i],l=(cs[i]-cs[i-1])||1,t=(s-cs[i-1])/l;return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,yaw:Math.atan2(-(b.x-a.x),-(b.z-a.z))}}
   const set=(v,leg,s,sp)=>{v.taken=false;v.ai.leg=leg;v.ai.s=s;v.ai.speed=sp;v.ai.turn=null;const q=posAt(v,leg,s);v.model.position.set(q.x,.014,q.z);v.model.rotation.y=q.yaw}
   const farAll=(keep)=>{for(const v of ai)if(!keep.includes(v)){v.taken=true;v.model.position.set(0,.014,-2000)}}
   F.setNear({x:0,z:-3000},true,null,false,0)
   // crossing: A (宣府西, lower index) has priority; B (皇城桥) yields
   const A=ai[0],B=ai[3];let best={d:1e9};for(let i=0;i<A.route.fwd.length;i++)for(let j=0;j<B.route.fwd.length;j++){const a=A.route.fwd[i],b=B.route.fwd[j],d=Math.hypot(a.x-b.x,a.z-b.z);if(d<best.d)best={d,i,j,sA:A.route.fC[i],sB:B.route.fC[j],x:(a.x+b.x)/2,z:(a.z+b.z)/2}}
   farAll([A,B]);set(A,'fwd',best.sA-10,5.2);set(B,'fwd',best.sB-10,5.2)
   let aMin=9,bMin=9,aStops=0,bStops=0,minD=99;for(let i=0;i<560;i++){F.updateAI(1/75);const d=Math.hypot(A.model.position.x-B.model.position.x,A.model.position.z-B.model.position.z);minD=Math.min(minD,d);aMin=Math.min(aMin,A.ai.speed);bMin=Math.min(bMin,B.ai.speed);if(A.ai.speed<.2)aStops++;if(B.ai.speed<.2)bStops++}
   const cross={aMin:+aMin.toFixed(2),bMin:+bMin.toFixed(2),aStops,bStops,minD:+minD.toFixed(2),aPassed:A.ai.s>best.sA+8,bYielded:bStops>20}
   // following: B (same route, 7 m behind A) must slow and keep a safe gap
   farAll([A,ai[1]]);set(A,'fwd',150,5.2);set(ai[1],'fwd',143,5.2)
   let fMin=9,leadMin=9,gapMin=99;for(let i=0;i<160;i++){F.updateAI(1/75);const gap=A.ai.s-ai[1].ai.s;gapMin=Math.min(gapMin,gap);fMin=Math.min(fMin,ai[1].ai.speed);leadMin=Math.min(leadMin,A.ai.speed)}
   const follow={fMin:+fMin.toFixed(2),leadMin:+leadMin.toFixed(2),gapMin:+gapMin.toFixed(2)}
   // pedestrian: brake for a ped 9 m ahead (natural approach) and stop with a safe bumper gap
   farAll([A]);set(A,'fwd',150,5.2)
   const ped=g.crowd.peds.find(p=>!p.idle)||g.crowd.peds[0],old={x:ped.m.position.x,z:ped.m.position.z}
   const q=posAt(A,'fwd',159);ped.m.position.set(q.x,.018,q.z)
   let pMin=9,pedGap=99;for(let i=0;i<190;i++){F.updateAI(1/75);pMin=Math.min(pMin,A.ai.speed);pedGap=Math.min(pedGap,Math.hypot(A.model.position.x-ped.m.position.x,A.model.position.z-ped.m.position.z))}
   ped.m.position.set(old.x,.018,old.z)
   const pedBrake={pMin:+pMin.toFixed(2),gap:+pedGap.toFixed(2)}
   // restore everything
   for(let i=0;i<ai.length;i++){const v=ai[i],z=snap[i];v.taken=z.taken;v.ai.leg=z.leg;v.ai.s=z.s;v.ai.speed=z.speed;v.ai.turn=z.turn;v.model.position.set(z.x,.014,z.z);v.model.rotation.y=z.yaw}
   return {cross,follow,pedBrake,ix:{x:+best.x.toFixed(1),z:+best.z.toFixed(1)}}
  })
  assert(aiT.cross.bYielded&&aiT.cross.aPassed,'crossing yield failed '+JSON.stringify(aiT.cross));assert(aiT.cross.bMin<.2&&aiT.cross.minD>4.2,'crossing gap '+JSON.stringify(aiT.cross))
  assert(aiT.follow.fMin<4.2&&aiT.follow.gapMin>=6.2&&aiT.follow.leadMin>5,'following '+JSON.stringify(aiT.follow))
  assert(aiT.pedBrake.pMin<.15&&aiT.pedBrake.gap>2.7,'pedestrian braking '+JSON.stringify(aiT.pedBrake))
  ok('traffic AI: crossing at ('+aiT.ix.x+','+aiT.ix.z+') — 皇城桥路 car yields ('+aiT.cross.bStops+' ticks, min speed '+aiT.cross.bMin+') while 宣府西 passes; closest centres '+aiT.cross.minD+' m; follower slows to '+aiT.follow.fMin+' m/s, gap ≥'+aiT.follow.gapMin+' m; pedestrian 9 m ahead → stop with '+aiT.pedBrake.gap+' m gap')

  // 3) keyboard: on foot → parked rack scooter → drive → brake → safe dismount ---------------
  const rack=await page.evaluate(()=>{const g=test.game,F=g.fleet;const v=F.vehicles.find(v=>v.source==='static-rack');window.__rv=v;g.start(false);g.p.position.x=v.model.position.x+1.5;g.p.position.z=v.model.position.z+1.0;return {id:v.id,x:+v.model.position.x.toFixed(1),z:+v.model.position.z.toFixed(1)}})
  await sleep(350);assert.equal(await page.evaluate(()=>test.game.vehicleHint()?.label),'上车')
  await page.keyboard.press('e');await page.waitForFunction(()=>test.game.driving&&test.game.ride&&test.game.ride.source==='static-rack',null,{timeout:4000});await page.evaluate(()=>{window.__rv=test.game.ride});await sleep(200)
  assert.equal(await page.evaluate(()=>document.getElementById('gear').textContent),'EV');await page.screenshot({path:path.join(shots,'01-rack-scooter.jpg'),quality:90})
  const rackStart=await page.evaluate(()=>({x:test.game.ride.model.position.x,z:test.game.ride.model.position.z}))
  await page.keyboard.down('w');await sleep(650);await page.keyboard.up('w');await sleep(80)
  const rackMove=await page.evaluate(()=>{const g=test.game;return {speed:+g.speed.toFixed(2),x:g.ride.model.position.x,z:g.ride.model.position.z}})
  assert(rackMove.speed>1&&Math.hypot(rackMove.x-rackStart.x,rackMove.z-rackStart.z)>.4,'rack scooter did not drive '+JSON.stringify(rackMove))
  await page.keyboard.down('Space');await page.waitForFunction(()=>Math.abs(test.game.speed)<.08,null,{timeout:5000});await page.keyboard.up('Space');await sleep(120)
  await page.keyboard.press('e');await page.waitForFunction(()=>!test.game.driving,null,{timeout:4000});await sleep(180)
  const rackOut=await page.evaluate(()=>{const g=test.game,w=test.w,v=window.__rv;return {pVis:g.p.visible,fp:[g.p.position.x,g.p.position.z],wall:w.wallHit(g.p.position.x,g.p.position.z,.35),fleet:g.fleet.info().vehicles,taken:v.taken,modelVisible:v.model.visible,d:Math.hypot(g.p.position.x-v.model.position.x,g.p.position.z-v.model.position.z)}})
  assert(rackOut.pVis&&!rackOut.wall&&rackOut.fleet===50&&rackOut.taken&&rackOut.modelVisible&&rackOut.d>.6,'rack dismount unsafe/duplicated '+JSON.stringify(rackOut))
  ok('keyboard E on foot mounts rack scooter '+rack.id+' (EV HUD, drives '+rackMove.speed+' m/s); Space brakes; E dismounts to clear spot ('+rackOut.d.toFixed(1)+' m from vehicle), 50 vehicles intact')

  // 4) keyboard: on foot → parked car → drive → brake → dismount ------------------------
  const carInfo=await page.evaluate(()=>{const g=test.game,F=g.fleet;const v=F.vehicles.find(v=>v.source==='parked-car'&&!v.taken);window.__pc=v;g.start(false);g.p.position.x=v.model.position.x+2.3;g.p.position.z=v.model.position.z+1.6;return {name:v.name,id:v.id}})
  await sleep(380);assert.equal(await page.evaluate(()=>test.game.vehicleHint()?.label),'上车')
  await page.keyboard.press('e');await page.waitForFunction(()=>test.game.driving&&test.game.ride&&test.game.ride.source==='parked-car',null,{timeout:4000});await page.evaluate(()=>{window.__pc=test.game.ride});await sleep(250)
  assert.equal(await page.evaluate(()=>document.getElementById('gear').textContent),'CAR')
  const carStart=await page.evaluate(()=>({x:test.game.ride.model.position.x,z:test.game.ride.model.position.z,mode:test.game.mode,ride:test.game.rideName}))
  await page.keyboard.down('w');await sleep(900);await page.screenshot({path:path.join(shots,'02-parked-car.jpg'),quality:90});await page.keyboard.up('w');await sleep(80)
  const carMove=await page.evaluate(()=>{const g=test.game;return {speed:+g.speed.toFixed(2),dx:g.ride.model.position.x,dz:g.ride.model.position.z,hud:document.getElementById('gear').textContent+' '+document.getElementById('kph').textContent}})
  assert(carMove.speed>2&&Math.hypot(carMove.dx-carStart.x,carMove.dz-carStart.z)>1.2,'car did not drive '+JSON.stringify(carMove))
  await page.keyboard.down('Space');await page.waitForFunction(()=>Math.abs(test.game.speed)<.08,null,{timeout:5000});await page.keyboard.up('Space');await sleep(120)
  await page.keyboard.press('e');await page.waitForFunction(()=>!test.game.driving,null,{timeout:4000});await sleep(180)
  const carOut=await page.evaluate(()=>{const g=test.game,w=test.w,v=window.__pc;return {pVis:g.p.visible,wall:w.wallHit(g.p.position.x,g.p.position.z,.38),fleet:g.fleet.info().vehicles,own:g.car.position.toArray().map(n=>+n.toFixed(1)),taken:v.taken,d:Math.hypot(g.p.position.x-v.model.position.x,g.p.position.z-v.model.position.z)}})
  assert(carOut.pVis&&!carOut.wall&&carOut.fleet===50&&carOut.taken&&carOut.d>1.2,'car dismount unsafe '+JSON.stringify(carOut))
  ok('keyboard E mounts parked '+carInfo.name+' (CAR HUD); W accelerates / Space stops; E exits '+carOut.d.toFixed(1)+' m to the side; own Ninebot remains parked separately; 50 vehicles intact')

  // 5) keyboard: npc parked bike and moving npc bike ---------------------------------------
  const np=await page.evaluate(()=>{const g=test.game,N=g.npcBikes;const b=N.parked.find(b=>!b.taken);window.__nb=b;g.start(false);g.p.position.x=b.x+1.4;g.p.position.z=b.z+1.0;return {id:b.id}})
  await sleep(350);await page.keyboard.press('e');await page.waitForFunction(()=>test.game.driving&&test.game.ride&&test.game.ride.source==='npc-parked',null,{timeout:4000});await page.evaluate(()=>{window.__nb=test.game.ride});await sleep(150)
  await page.keyboard.press('e');await page.waitForFunction(()=>!test.game.driving,null,{timeout:4000})
  assert(await page.evaluate(()=>window.__nb.taken),'npc parked bike not marked taken')
  // moving npc bike: stand 2.3 m ahead; it must stop before E is offered
  const mov=await page.evaluate(()=>{const g=test.game,N=g.npcBikes;const b=N.moving.find(b=>!b.taken&&b.cur>2&&!b.turn)||N.moving.find(b=>!b.taken);window.__mb=b;g.start(false);const fx=-Math.sin(b.m.rotation.y),fz=-Math.cos(b.m.rotation.y);g.p.position.x=b.m.position.x+fx*2.3;g.p.position.z=b.m.position.z+fz*2.3;return {id:b.id}})
  await page.waitForFunction(()=>{const b=window.__mb,g=test.game;return b.cur<.4&&g.vehicleHint()?.label==='上车'},null,{timeout:7000});await sleep(150)
  await page.keyboard.press('e');await page.waitForFunction(()=>test.game.driving&&test.game.ride&&test.game.ride.source==='npc-moving',null,{timeout:4000});await page.evaluate(()=>{window.__mb=test.game.ride.npc});await sleep(180)
  const movState=await page.evaluate(()=>{const g=test.game,b=window.__mb;return {taken:b.taken,rider:b.rider.visible,cur:g.fleet.current===g.ride}})
  assert(movState.taken&&!movState.rider&&movState.cur,'moving npc bike state '+JSON.stringify(movState))
  await page.keyboard.down('w');await sleep(450);await page.keyboard.up('w');await page.keyboard.down('Space');await page.waitForFunction(()=>Math.abs(test.game.speed)<.08,null,{timeout:5000});await page.keyboard.up('Space');await sleep(120)
  await page.keyboard.press('e');await page.waitForFunction(()=>!test.game.driving,null,{timeout:4000});await sleep(150)
  const movOut=await page.evaluate(()=>{const g=test.game,b=window.__mb;return {pVis:g.p.visible,pos:b.m.position.toArray().map(n=>+n.toFixed(1)),taken:b.taken,fleet:g.fleet.info().vehicles}})
  assert(movOut.pVis&&movOut.taken&&movOut.fleet===50,'moving bike exit '+JSON.stringify(movOut))
  ok('npc bikes: parked bay bike '+np.id+' mounts/leaves; moving bike '+mov.id+' stops for player, mounts with rider hidden/identity taken, drives, brakes, exits (50 kept)')

  // 6) keyboard: moving NPC car stopped by player → mount → drive → brake → exit -----------
  const npcCar=await page.evaluate(()=>{const g=test.game,F=g.fleet;const v=F.aiCars.find(v=>!v.taken&&v.route.label==='宣府大街东段')||F.aiCars.find(v=>!v.taken);window.__nc=v;g.start(false);g.p.position.x=v.model.position.x+2.2;g.p.position.z=v.model.position.z+0.4;return {id:v.id,route:v.route.label,name:v.name}})
  await page.waitForFunction(()=>{const g=test.game,v=window.__nc;return v.ai.speed<.4&&g.vehicleHint()?.label==='上车'},null,{timeout:12000});await sleep(180)
  await page.keyboard.press('e');await page.waitForFunction(()=>test.game.driving&&test.game.ride&&test.game.ride.source==='npc-car',null,{timeout:4000});await page.evaluate(()=>{window.__nc=test.game.ride});await sleep(250)
  assert(await page.evaluate(()=>window.__nc.taken&&test.game.fleet.current===window.__nc),'npc car not taken')
  await page.keyboard.down('w');await sleep(700);await page.screenshot({path:path.join(shots,'03-npc-car.jpg'),quality:90});await page.keyboard.up('w');await sleep(80)
  const ncMove=await page.evaluate(()=>({speed:+test.game.speed.toFixed(2),kind:test.game.rideKind,name:test.game.rideName,hud:document.getElementById('gear').textContent+' '+document.getElementById('kph').textContent,tri:test.renderer.info.render.triangles,calls:test.renderer.info.render.calls}))
  assert(ncMove.speed>1&&ncMove.kind==='car'&&ncMove.hud.startsWith('CAR'),'npc car drive '+JSON.stringify(ncMove))
  await page.keyboard.down('Space');await page.waitForFunction(()=>Math.abs(test.game.speed)<.08,null,{timeout:5000});await page.keyboard.up('Space');await sleep(120)
  await page.keyboard.press('e');await page.waitForFunction(()=>!test.game.driving,null,{timeout:4000});await sleep(200)
  assert.equal(await page.evaluate(()=>test.game.fleet.info().vehicles),50)
  ok('moving npc '+npcCar.name+' on '+npcCar.route+' stops for the player (E offered), mounts as CAR, drives/brakes/exits; taken identity stays in place; no respawn/duplicate')

  // 7) keyboard: own Ninebot ↔ parked car direct switch (different kind) and back ---------------
  const ds=await page.evaluate(()=>{const g=test.game,F=g.fleet;const v=F.vehicles.find(v=>v.source==='parked-car'&&!v.taken);window.__ds=v;g.start(true);g.car.position.set(v.model.position.x+2.3,.014,v.model.position.z+.2);g.car.rotation.y=0;g.keys.clear();return {name:v.name,id:v.id}})
  await sleep(320);assert.equal(await page.evaluate(()=>test.game.vehicleHint()?.label),'换车')
  await page.keyboard.press('e');await page.waitForFunction(()=>test.game.driving&&test.game.ride&&test.game.ride.source==='parked-car',null,{timeout:4000});await sleep(180)
  const sw1=await page.evaluate(()=>{const g=test.game;return {kind:g.rideKind,ownVis:g.car.visible,own:g.car.position.toArray().map(n=>+n.toFixed(1)),hint:g.vehicleHint()?.label,fleet:g.fleet.info().vehicles}})
  assert(sw1.kind==='car'&&sw1.ownVis&&sw1.hint==='换车'&&sw1.fleet===50,'own→car switch '+JSON.stringify(sw1))
  await page.screenshot({path:path.join(shots,'05-direct-switch-car.jpg'),quality:90})
  await page.keyboard.press('e');await page.waitForFunction(()=>test.game.rideKind==='scooter'&&test.game.ride&&test.game.ride.own===true,null,{timeout:4000});await sleep(160)
  const sw2=await page.evaluate(()=>{const g=test.game;return {kind:g.rideKind,own:!!(g.ride&&g.ride.own),carPos:g.car.position.toArray().map(n=>+n.toFixed(1)),fleet:g.fleet.info().vehicles}})
  assert(sw2.kind==='scooter'&&sw2.own&&sw2.fleet===50,'car→own switch '+JSON.stringify(sw2))
  ok('keyboard E switches own Ninebot ↔ parked car '+ds.name+' without respawn: own stays visible at its spot, car handed over cleanly, then switched back; 50 IDs throughout')

  // 8) Nandajie car restriction: actual driving + travel -------------------------------------
  await page.keyboard.press('e');await page.waitForFunction(()=>test.game.rideKind==='car',null,{timeout:4000});await sleep(150)
  await page.evaluate(()=>window.poseMe(409,440,Math.PI));await sleep(400)
  const beforeBlock=await page.evaluate(()=>({z:+test.game.ride.model.position.z.toFixed(1),x:+test.game.ride.model.position.x.toFixed(1),hint:test.game.rideKind}))
  await page.keyboard.down('w');await page.waitForFunction(()=>document.getElementById('banner')&&document.getElementById('banner').textContent.includes('禁止'),null,{timeout:7000});await sleep(180);await page.keyboard.up('w');await sleep(150)
  const blocked=await page.evaluate(()=>{const g=test.game;return {x:+g.ride.model.position.x.toFixed(1),z:+g.ride.model.position.z.toFixed(1),speed:+g.speed.toFixed(2),toast:document.getElementById('banner')?.textContent||'',kind:g.rideKind}})
  assert(blocked.x>395&&blocked.x<425&&blocked.z<447.5&&blocked.x>395,'car entered Nandajie: '+JSON.stringify(blocked));assert(blocked.toast.includes('禁止'),'no car no-entry toast: '+blocked.toast)
  await page.evaluate(()=>test.game.travel(1));await sleep(250)
  const tv=await page.evaluate(()=>{const g=test.game;return {x:+g.ride.model.position.x.toFixed(1),z:+g.ride.model.position.z.toFixed(1),driving:g.driving}})
  assert(tv.driving&&tv.z<447.5,'travel teleported car into Nandajie: '+JSON.stringify(tv))
  await page.keyboard.press('e');await page.waitForFunction(()=>!test.game.driving,null,{timeout:4000});await sleep(150)
  ok('Nandajie restriction: car placed at 宣府大街/南大街口 (z='+beforeBlock.z+') cannot drive into pedestrian street (stops at z='+blocked.z+', speed '+blocked.speed+'), banner says 禁止; travel(1) is refused; cars are not blocked elsewhere')

  // 8b) real fleet collision: own Ninebot cannot drive through a parked car -------------------------
  const cc=await page.evaluate(()=>{const g=test.game,F=g.fleet;const v=F.vehicles.find(v=>v.source==='parked-car'&&!v.taken);window.__cc=v;g.start(true);window.poseMe(v.model.position.x,v.model.position.z+7,0);return {name:v.name}})
  await sleep(350);await page.keyboard.down('w');await sleep(2500);await page.keyboard.up('w');await sleep(200)
  const ccState=await page.evaluate(()=>{const g=test.game,v=window.__cc;return {own:[+g.car.position.x.toFixed(1),+g.car.position.z.toFixed(1)],pc:[+v.model.position.x.toFixed(1),+v.model.position.z.toFixed(1)],gap:+(g.car.position.z-v.model.position.z).toFixed(2),speed:+g.speed.toFixed(2),wall:test.w.wallHit(g.car.position.x,g.car.position.z,.36)}})
  assert(ccState.gap>=2.85&&ccState.speed<.6&&!ccState.wall,'own scooter penetrated parked car: '+JSON.stringify(ccState))
  ok('fleet collision: own Ninebot driven at parked '+cc.name+' stops '+ccState.gap+' m behind its centre (3-disc body vs car box), speed '+ccState.speed+', no wall penetration')

  // 9) mobile touch: on foot → parked car → touch gas / brake → dismount ------------------------
  const mp=await browser.newPage({...devices['Pixel 7'],isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:2,offline:true});mp.setDefaultTimeout(25000)
  await mp.goto(url);await mp.waitForFunction(()=>window.test&&document.getElementById('loading').hidden,null,{timeout:30000});await sleep(300)
  await mp.tap('#walk');await mp.waitForFunction(()=>test.game.mode==='play',null,{timeout:5000});await sleep(250)
  const mpCar=await mp.evaluate(()=>{const g=test.game,F=g.fleet;const v=F.vehicles.find(v=>v.source==='parked-car');g.p.position.x=v.model.position.x+2.3;g.p.position.z=v.model.position.z+1.6;window.__mc=v;return v.name})
  await mp.waitForFunction(()=>test.game.vehicleHint()?.label==='上车',null,{timeout:4000})
  await mp.locator('#rideTouch').tap();await mp.waitForFunction(()=>test.game.driving&&test.game.rideKind==='car',null,{timeout:5000});await sleep(250)
  const mt0=await mp.evaluate(()=>({kind:test.game.rideKind,name:test.game.rideName,gear:document.getElementById('gear').textContent,label:document.getElementById('rideTouch').textContent}))
  assert.equal(mt0.kind,'car');assert.equal(mt0.gear,'CAR')
  const cs=await mp.context().newCDPSession(mp)
  const at=async s=>{const r=await mp.locator(s).boundingBox();assert(r,s+' unavailable');return {x:r.x+r.width/2,y:r.y+r.height/2}}
  const gas=await at('#goTouch')
  await cs.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...gas,id:1}]});await mp.waitForFunction(()=>test.game.speed>1.2,null,{timeout:6000});await sleep(350)
  const mt1=await mp.evaluate(()=>{const g=test.game,r=test.renderer.info.render;return {speed:+g.speed.toFixed(2),wheelie:+g.wheelie.toFixed(2),calls:r.calls,tri:r.triangles,gear:document.getElementById('gear').textContent}})
  await mp.screenshot({path:path.join(shots,'04-mobile-car.jpg'),quality:88})
  await cs.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(100)
  assert(mt1.speed>1.2&&mt1.gear==='CAR','mobile car not accelerating '+JSON.stringify(mt1));assert(mt1.wheelie<.02,'car should not wheelie '+mt1.wheelie);assert(mt1.calls<1600&&mt1.tri<900000,'mobile budget '+JSON.stringify(mt1))
  const br=await at('#brakeTouch');await cs.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...br,id:2}]});await mp.waitForFunction(()=>Math.abs(test.game.speed)<.1,null,{timeout:5000});await cs.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(120)
  await mp.locator('#rideTouch').tap();await mp.waitForFunction(()=>!test.game.driving,null,{timeout:5000});await sleep(150)
  const mt2=await mp.evaluate(()=>({driving:test.game.driving,pVis:test.game.p.visible,taken:window.__mc.taken,fleet:test.game.fleet.info().vehicles,calls:test.renderer.info.render.calls,tri:test.renderer.info.render.triangles}))
  assert(!mt2.driving&&mt2.pVis&&mt2.taken&&mt2.fleet===50,'mobile dismount '+JSON.stringify(mt2))
  ok('mobile touch: walk → tap E mounts parked '+mpCar+' (HUD CAR '+mt0.label+'); touch gas '+mt1.speed+' m/s (no car wheelie), touch brake stops, tap E dismounts; calls '+mt1.calls+' / tri '+mt1.tri+' < 1600/900k')
  await mp.close()

  assert.equal(errs.length,0);assert.deepEqual(bad,[])
  console.log('VEHICLES PASS '+passed+' groups; screenshots in build/vehicles/; network outside file/data/blob: 0')
 }catch(e){console.error('VEHICLES FAIL',e.stack||e);process.exitCode=1}
 finally{await browser.close()}
})()
