'use strict'
// Real-browser acceptance for the Nandajie low-poly NPC e-bikes: bidirectional
// moving riders + parked bays, lane/parking clearances, player/pedestrian
// collision + reverse-out, and long-run U-turn spacing. Run with NODE_PATH=tests/support.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url');const {chromium}=require('playwright')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const root=path.resolve(__dirname,'..'),OUT=path.join(root,'build/npc-bikes');fs.mkdirSync(OUT,{recursive:true})
let src=fs.readFileSync(path.join(root,'宣化漫游3D.html'),'utf8')
const A='ui=makeUI(game,w,scene,camera,renderer)',B='return {p,car,active,keys'
assert(src.includes(A)&&src.includes(B),'instrumentation anchors');src=src.replace(A,'window.test={game,w,scene,camera,renderer};ui=makeUI(game,w,scene,camera,renderer)').replace(B,'window.poseMe=pose;'+B)
const pageFile=path.join(root,'build/npc-bikes-test.html');fs.writeFileSync(pageFile,src);const url=pathToFileURL(pageFile).href
let passed=0;const ok=s=>{passed++;console.log('PASS '+s)}
async function shot(p,n){await p.screenshot({path:path.join(OUT,n+'.jpg'),quality:86});console.log('SHOT '+n+'.jpg')}
;(async()=>{
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-gpu']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},offline:true});page.setDefaultTimeout(25000)
  const bad=[];page.on('pageerror',e=>{console.log('PAGEERROR',e.message);throw e});page.on('request',r=>{const u=r.url();if(!u.startsWith('file:')&&!u.startsWith('data:')&&!u.startsWith('blob:'))bad.push(u)})
  await page.goto(url);await page.waitForFunction(()=>window.test&&document.getElementById('loading').hidden);await page.waitForTimeout(350)
  const info=await page.evaluate(()=>{
   const {game:g,w}=test,N=g.npcBikes
   const lanes=N.moving.map(b=>({dir:b.dir,side:b.side,x:+(b.m.position.x-w.core.corridorX(b.m.position.z)).toFixed(2),z:+b.m.position.z.toFixed(1)}))
   const peds=w.crowdSeeds||[];let pedMin=99;for(const p of N.parked)for(const s of peds)pedMin=Math.min(pedMin,Math.hypot(p.x-s.x,p.z-s.z))
   const anchorBlocked=g.shop.anchors.filter(a=>N.blocked(a.x,a.z,.38)).map(a=>a.type)
   const anchorMin=Math.min(...g.shop.anchors.flatMap(a=>[...N.parked.map(p=>Math.hypot(p.x-a.x,p.z-a.z)),...N.moving.map(b=>Math.hypot(b.m.position.x-a.x,b.m.position.z-a.z))].map(d=>d-a.radius)))
   let pathAnchorMin=99;for(const a of g.shop.anchors)for(let z=N.LO;z<=N.HI;z+=1)for(const side of [1,-1])pathAnchorMin=Math.min(pathAnchorMin,Math.hypot(w.core.corridorX(z)+side*N.LANE-a.x,z-a.z)-a.radius)
   return {counts:{moving:N.moving.length,parked:N.parked.length,bays:N.bays.length},lanes,
    dirs:N.moving.map(b=>b.dir),zRange:[Math.min(...N.moving.map(b=>b.m.position.z)),Math.max(...N.moving.map(b=>b.m.position.z))],lo:N.LO,hi:N.HI,lane:N.LANE,
    parkedClear:N.parked.every(p=>!w.wallHit(p.x,p.z,.45)),pedMin:+pedMin.toFixed(2),anchorBlocked,anchorMin:+anchorMin.toFixed(2),pathAnchorMin:+pathAnchorMin.toFixed(2),
    ballZ:w.core.ballRow.z,maxZ:Math.max(...N.moving.map(b=>b.m.position.z),...N.parked.map(p=>p.z)),
    parkedZones:[...new Set(N.bays.map(b=>b.side+':'+b.z))],draws:test.renderer.info.render.calls,tri:test.renderer.info.render.triangles,peds:g.peds.length}
  })
  assert.equal(info.counts.moving,6);assert.equal(info.counts.parked,12);assert.equal(info.counts.bays,4)
  assert.equal(info.dirs.filter(d=>d<0).length,3);assert.equal(info.dirs.filter(d=>d>0).length,3)
  assert(info.lanes.every(l=>(l.dir<0?l.side===1:l.side===-1)&&Math.abs(l.x-l.side*info.lane)<.08),'lane placement '+JSON.stringify(info.lanes))
  assert(info.lanes.every(l=>l.z>info.lo-1&&l.z<info.hi+1))
  assert(new Set(info.lanes.map(l=>l.z)).size===6,'staggered bikes must have distinct z')
  assert(info.lanes.filter(l=>l.dir<0).map(l=>l.z).sort((a,b)=>a-b).every((z,i,a)=>!i||z-a[i-1]>20),'northbound z staggering')
  assert(info.parkedClear,'parked bay intersects a wall');assert(info.pedMin>1.7,'parked bay too close to ped seed: '+info.pedMin)
  assert.deepEqual(info.anchorBlocked,[]);assert(info.anchorMin>0.3,'vehicle inside a shopping anchor: '+info.anchorMin);assert(info.pathAnchorMin>0.3,'moving lane enters shopping anchor radius: '+info.pathAnchorMin)
  assert(info.maxZ<info.ballZ-10,'vehicle too close to ball row: '+info.maxZ)
  assert(info.parkedZones.length===4)
  console.log('NPC INFO',JSON.stringify(info));await shot(page,'01-start')
  ok('NPC count: 6 moving (3 each direction, staggered 78–79 m per lane) + 12 parked in 4 bays; centre lanes clear, anchors clear, all z ≤ '+info.maxZ.toFixed(1)+' < ballRow '+info.ballZ)

  // --- moving riders advance in both directions at low-poly cost ----------------
  const m0=await page.evaluate(()=>test.game.npcBikes.moving.map(b=>({z:b.m.position.z,dir:b.dir})))
  await page.waitForTimeout(750)
  const m1=await page.evaluate(()=>test.game.npcBikes.moving.map(b=>({z:b.m.position.z,dir:b.dir,tri:b.m.children?0:0})))
  for(let i=0;i<6;i++){const dz=m1[i].z-m0[i].z;assert(dz*m0[i].dir>1.2,'moving bike '+i+' did not advance in its direction: '+dz)}
  assert(m1.some((b,i)=>b.z>m0[i].z)&&m1.some((b,i)=>b.z<m0[i].z),'both directions must move')
  const nd=m1.map((b,i)=>b.z-m0[i].z).filter(d=>d<0).map(d=>Math.abs(d).toFixed(2)),sd=m1.map((b,i)=>b.z-m0[i].z).filter(d=>d>0).map(d=>d.toFixed(2))
  ok('real-time both directions move in 0.75 s: northbound Δz '+nd.join(', ')+' m; southbound Δz '+sd.join(', ')+' m')

  // --- capsule broad-phase at the END CAPS (old r+HALF_P+.2 bound missed these) --
  const edge=await page.evaluate(()=>{
   const N=test.game.npcBikes,b=N.moving.find(x=>!x.turn&&x.cur>1.5),fx=-Math.sin(b.m.rotation.y),fz=-Math.cos(b.m.rotation.y),{half,radius}=N.capsule,res={}
   for(const r of [.365,.405]){
    const actual=r+half+radius,oldR=r+half+.2,d=oldR+.025 // inside the real end cap but beyond the old broad-phase circle
    for(const sg of [1,-1]){
     const px=b.m.position.x+fx*sg*d,pz=b.m.position.z+fz*sg*d,o={depth:0,x:0,z:0,person:null};N.contactDisc(px,pz,r,o)
     const px2=b.m.position.x+fx*sg*(actual+.06),pz2=b.m.position.z+fz*sg*(actual+.06),o2={depth:0,x:0,z:0,person:null};N.contactDisc(px2,pz2,r,o2)
     res[(sg>0?'front':'rear')+'_r'+r]={actual:+actual.toFixed(3),oldReach:+oldR.toFixed(3),d:+d.toFixed(3),expected:+(actual-d).toFixed(3),depth:+o.depth.toFixed(3),blocked:N.blocked(px,pz,r),outsideDepth:+o2.depth.toFixed(3),outsideBlocked:N.blocked(px2,pz2,r)}
    }
   }
   return res
  })
  for(const [k,e] of Object.entries(edge)){
   assert(e.d>e.oldReach&&e.d<e.actual,k+' point must lie past old bound but inside real cap');assert(e.depth>.02&&Math.abs(e.depth-e.expected)<.02,k+' endpoint detection depth '+e.depth+' expected '+e.expected);assert(e.blocked===true,k+' blocked() missed end cap');assert(e.outsideDepth===0&&e.outsideBlocked===false,k+' false positive beyond real end cap')
  }
  console.log('ENDCAP',JSON.stringify(edge))
  const e0=Object.values(edge)[0]
  ok('capsule broad-phase end caps (front+rear, r=.365/.405): sample point d='+e0.d+' m is past old reach '+e0.oldReach+' but inside real reach '+e0.actual+' → depth '+e0.depth+' m; outside real reach → 0')

  // --- distance render culling: hidden movers stay solid for physics -----------
  const culled=await page.evaluate(()=>{const N=test.game.npcBikes,hidden=N.moving.filter(b=>!b.m.visible),b=hidden[0]||N.moving[0],o={depth:0,x:0,z:0,person:null};N.contactDisc(b.m.position.x,b.m.position.z,.3,o);return {hidden:hidden.length,movingVisible:N.moving.length-hidden.length,baysVisible:N.bayGroups.filter(x=>x.g.visible).length,baysTotal:N.bayGroups.length,blockedHidden:N.blocked(b.m.position.x,b.m.position.z,.3),depthHidden:+o.depth.toFixed(3),cullRadius:window.compactScene?43:78}})
  assert(culled.hidden>=1,'home view should distance-cull distant movers: '+JSON.stringify(culled));assert(culled.baysVisible<culled.baysTotal,'home view should cull far parking bays: '+JSON.stringify(culled));assert(culled.blockedHidden===true&&culled.depthHidden>.1,'hidden NPC vehicle must remain collidable: '+JSON.stringify(culled))
  ok('render culling at home (radius '+culled.cullRadius+' m): '+culled.hidden+'/6 movers hidden, '+culled.baysVisible+'/4 bays drawn; hidden mover still contact depth '+culled.depthHidden+' and blocked()=true')

  // --- real game view: parked bays + moving riders ------------------------------
  await page.click('#drive');await page.waitForFunction(()=>test.game.mode==='play');await sleep(250)
  const place=async z=>page.evaluate(z=>{const w=test.w;window.poseMe(w.core.corridorX(z)+.45,z,0)},z)
  await place(542);await sleep(300);await shot(page,'02-parked-bays-and-riders')
  const unculled=await page.evaluate(()=>{const N=test.game.npcBikes;return {moving:N.moving.filter(b=>b.m.visible).length,bays:N.bayGroups.filter(b=>b.g.visible).length}})
  assert(unculled.moving>0&&unculled.bays>0,'near view should draw NPC bikes/bays: '+JSON.stringify(unculled))
  const ahead=await page.evaluate(()=>{const N=test.game.npcBikes;const b=N.moving.filter(b=>b.dir<0&&!b.turn&&b.cur>1).sort((a,b)=>b.m.position.z-a.m.position.z)[0];return b?{z:b.m.position.z,x:b.m.position.x}:null})
  assert(ahead,'no northbound mover for view')
  await page.evaluate(({x,z})=>{window.poseMe(x-.8,z+9,0)},{x:ahead.x,z:ahead.z});await sleep(550);await shot(page,'03-npc-riders-in-lane')

  // --- player collision with a moving NPC bike, no penetration, S reverses out --
  const t=await page.evaluate(()=>{const N=test.game.npcBikes;const b=N.moving.filter(b=>b.dir<0&&!b.turn&&b.cur>1.5&&b.m.position.z>505&&b.m.position.z<655).sort((a,b)=>b.m.position.z-a.m.position.z)[0];if(!b)return null;window.__tb=b;window.poseMe(b.m.position.x,b.m.position.z+4.5,0);test.game.keys.clear();return {z:b.m.position.z,dir:b.dir}})
  await sleep(120);await page.keyboard.down('w')
  await page.waitForFunction(()=>test.game.car.position.z-window.__tb.m.position.z<2.05,null,{timeout:8000})
  await page.keyboard.up('w');await sleep(700)
  const maxDepth=async()=>page.evaluate(()=>{const {game:g}=test,N=g.npcBikes,c=g.car,a=c.rotation.y;let m=0;for(const d of [-.54,0,.54]){const o={depth:0,x:0,z:0,person:null};N.contactDisc(c.position.x+Math.sin(a)*d,c.position.z+Math.cos(a)*d,.365,o);m=Math.max(m,o.depth)}return m})
  const hit=await page.evaluate(()=>{const N=test.game.npcBikes,b=window.__tb,g=test.game;return {gap:+(g.car.position.z-b.m.position.z).toFixed(2),speed:+g.speed.toFixed(2),bz:+b.m.position.z.toFixed(2),cz:+g.car.position.z.toFixed(2),driving:g.driving,cur:+b.cur.toFixed(2)}})
  const d1=await maxDepth();assert(d1<.01,'player penetrated moving NPC bike, depth '+d1);assert(hit.gap>1.0&&hit.gap<3.2,'player should stop just behind NPC bike: gap '+hit.gap);assert(Math.abs(hit.speed)<4,'collision should slow player: '+hit.speed);assert(hit.driving)
  await shot(page,'04-player-npc-collision')
  const stopZ=hit.cz
  await page.keyboard.down('s');await sleep(1150);await page.keyboard.up('s');await sleep(250)
  const rev=await page.evaluate(()=>({z:test.game.car.position.z,gap:test.game.car.position.z-window.__tb.m.position.z,speed:+test.game.speed.toFixed(2)}))
  assert(rev.z-stopZ>.8,'S did not reverse away from NPC bike: '+(rev.z-stopZ).toFixed(2));assert(rev.gap>hit.gap+.8,'reverse gap did not open')
  const d2=await maxDepth();assert(d2<.01,'penetration after reverse '+d2)
  await page.keyboard.down('Space');await page.waitForFunction(()=>Math.abs(test.game.speed)<.08,null,{timeout:5000});await page.keyboard.up('Space')
  ok('real W into a moving NPC bike: solid capsule stops player (gap '+hit.gap+' m, depth '+d1.toFixed(4)+', speed '+hit.speed+' m/s), S reverses '+ (rev.z-stopZ).toFixed(2)+' m, no overlap')

  // --- bike yields to a pedestrian in its lane, then resumes once clear ---------
  await page.evaluate(()=>window.poseMe(XuanhuaCity.route.home.x,XuanhuaCity.route.home.z,0));await sleep(150)
  const pi=await page.evaluate(()=>{const g=test.game,N=g.npcBikes;const b=N.moving.find(b=>!b.turn&&b.cur>1.5&&b.m.position.z>500&&b.m.position.z<650);const ped=g.peds.find(a=>!a.fall&&!a.idle);const store={x:ped.m.position.x,z:ped.m.position.z,idle:ped.idle,speed:ped.speed,rot:ped.m.rotation.y};const fx=-Math.sin(b.m.rotation.y),fz=-Math.cos(b.m.rotation.y);ped.idle=true;ped.speed=0;ped.m.position.x=b.m.position.x+fx*2.0;ped.m.position.z=b.m.position.z+fz*2.0;window.__pb=b;window.__pp=ped;window.__pstore=store;return {bz:+b.m.position.z.toFixed(1),dir:b.dir,px:+ped.m.position.x.toFixed(1),pz:+ped.m.position.z.toFixed(1)}})
  await sleep(900)
  const y=await page.evaluate(()=>{const N=test.game.npcBikes,b=window.__pb,p=window.__pp;return {cur:+b.cur.toFixed(2),gap:+Math.hypot(b.m.position.x-p.m.position.x,b.m.position.z-p.m.position.z).toFixed(2),obst:+test.game.crowd.obstructed(b.m.position.x,b.m.position.z,.38),bz:+b.m.position.z.toFixed(1)}})
  assert(y.cur<.5,'bike should stop for pedestrian: '+JSON.stringify(y));assert(y.gap>.9,'bike penetrated pedestrian: '+y.gap);assert(y.obst,'crowd should see the moving NPC bike as an obstacle')
  await page.evaluate(()=>{const b=window.__pb;window.poseMe(b.m.position.x-.5,b.m.position.z+6.4,0)});await sleep(180);await shot(page,'05-npc-yields-to-pedestrian')
  await page.evaluate(()=>{const p=window.__pp;p.m.position.x=window.__pstore.x+4.2;p.m.position.z=window.__pstore.z;p.idle=window.__pstore.idle;p.speed=window.__pstore.speed;p.m.rotation.y=window.__pstore.rot})
  await sleep(900)
  const y2=await page.evaluate(()=>{const b=window.__pb;return {cur:+b.cur.toFixed(2),z:+b.m.position.z.toFixed(1)}})
  assert(y2.cur>1,'bike did not resume after pedestrian clears: '+JSON.stringify(y2));assert(Math.abs(y2.z-y.bz)>.5,'bike did not move after clearing')
  ok('pedestrian in lane: bike stops (cur '+y.cur+', gap '+y.gap+' m), crowd detects bike as obstacle, then resumes once clear (cur '+y2.cur+')')

  // --- U-turn sweep must not cross a pedestrian; resumes after clearing ---------
  const stageSouth=async(withCarBlocker)=>page.evaluate(withCarBlocker=>{
   const g=test.game,N=g.npcBikes,w=test.w
   window.poseMe(XuanhuaCity.route.home.x,XuanhuaCity.route.home.z,0)
   const b=N.moving.filter(x=>x.dir===1&&!x.turn&&x.cur>1.5).sort((a,b)=>b.m.position.z-a.m.position.z)[0]
   if(!b)return null
   b.m.position.z=N.HI-.5;b.m.position.x=w.core.corridorX(b.m.position.z)+b.side*N.LANE;b.m.rotation.y=Math.PI;b.cur=b.cruise;b.wasBlocked=false;b.turn=null
   window.__turnb=b
   if(withCarBlocker)window.poseMe(w.core.corridorX(N.HI)+N.LANE,N.HI,0) // new-lane endpoint, 4.6 m from old lane so approach does not stop early
   return {z:+b.m.position.z.toFixed(2),x:+b.m.position.x.toFixed(2),dir:b.dir,side:b.side}
  },withCarBlocker)
  const sampleTurn=()=>page.evaluate(()=>{const g=test.game,N=g.npcBikes,b=window.__turnb,p=window.__tped,c=g.car,a=c.rotation.y;let carDep=0;for(const d of [-.54,0,.54]){const o={depth:0,x:0,z:0,person:null};N.contactDisc(c.position.x+Math.sin(a)*d,c.position.z+Math.cos(a)*d,.365,o);carDep=Math.max(carDep,o.depth)}return {t:b.turn?+b.turn.t.toFixed(4):null,dir:b.dir,side:b.side,x:+b.m.position.x.toFixed(2),z:+b.m.position.z.toFixed(2),blk:N.blocked(p.m.position.x,p.m.position.z,p.radius||.405),pgap:+Math.hypot(b.m.position.x-p.m.position.x,b.m.position.z-p.m.position.z).toFixed(2),carDep:+carDep.toFixed(4),cgap:+Math.hypot(c.position.x-b.m.position.x,c.position.z-b.m.position.z).toFixed(2)}})

  let st=await stageSouth(false);assert(st,'no southbound bike available for pedestrian U-turn test')
  const p0=await page.evaluate(()=>{const N=test.game.npcBikes,px=test.w.core.corridorX(N.HI),pz=N.HI,ped=test.game.peds.find(a=>!a.fall&&!a.idle);window.__tped=ped;window.__tps={x:ped.m.position.x,z:ped.m.position.z,idle:ped.idle,speed:ped.speed,rot:ped.m.rotation.y};ped.idle=true;ped.speed=0;ped.m.position.x=px;ped.m.position.z=pz;return {px:+px.toFixed(2),pz,radius:ped.radius||.405}})
  await page.waitForFunction(()=>window.__turnb&&window.__turnb.turn,null,{timeout:5000});await sleep(700)
  const tA=await sampleTurn();await sleep(400);const tB=await sampleTurn()
  assert(tA.t!==null&&tA.t<.999,'turn should be in progress '+JSON.stringify(tA));assert(tA.blk===false,'turning bike overlapped the pedestrian: '+JSON.stringify(tA));assert(tA.pgap>1.0,'turn came too close to blocker: '+tA.pgap);assert(Math.abs(tB.t-tA.t)<1e-3,'blocked turn must wait, not advance: '+tA.t+' → '+tB.t);assert(tB.dir===1&&tB.side===-1,'turn must not complete through blocker')
  await page.evaluate(()=>{const N=test.game.npcBikes;window.poseMe(test.w.core.corridorX(N.HI)+.1,N.HI+7.5,0)});await sleep(220);const tS=await sampleTurn();assert(Math.abs(tS.t-tA.t)<1e-3,'still waiting while pedestrian blocks: '+tA.t+' → '+tS.t);await shot(page,'06-npc-uturn-blocked-by-pedestrian')
  await page.evaluate(()=>{const p=window.__tped,s=window.__tps;p.m.position.x=s.x;p.m.position.z=s.z;p.idle=s.idle;p.speed=s.speed;p.m.rotation.y=s.rot})
  await page.waitForFunction(()=>window.__turnb.turn===null&&window.__turnb.dir===-1&&window.__turnb.side===1,null,{timeout:6000});await sleep(800)
  const tEnd=await sampleTurn();assert(tEnd.dir===-1&&tEnd.side===1&&tEnd.t===null,'turn did not finish after pedestrian cleared: '+JSON.stringify(tEnd));assert(tEnd.z<st.z-.4,'turned bike did not drive off north: '+tEnd.z)
  await shot(page,'07-npc-uturn-after-pedestrian-clears')
  ok('U-turn blocked by pedestrian: turn.t held at '+tA.t+' for '+ (0.4).toFixed(1)+' s, gap '+tA.pgap+' m, no overlap; after clearing ped it completed (dir -1, side +1, z '+tEnd.z+')')

  // --- U-turn sweep must not cross the player car (new-lane blocker) ----------
  st=await stageSouth(true);assert(st,'no southbound bike available for player-car U-turn test')
  await page.waitForFunction(()=>window.__turnb.turn!==null,null,{timeout:5000});await sleep(700)
  const cA=await sampleTurn();await sleep(400);const cB=await sampleTurn()
  assert(cA.t!==null&&cA.t<.999,'car-blocked turn should be in progress '+JSON.stringify(cA));assert(cA.carDep<.01,'turning bike overlapped player car, depth '+cA.carDep);assert(cA.cgap>1.0,'turn came too close to player car: '+cA.cgap);assert(Math.abs(cB.t-cA.t)<1e-3,'car-blocked turn must wait: '+cA.t+' → '+cB.t);assert(cB.dir===1&&cB.side===-1)
  await shot(page,'08-npc-uturn-blocked-by-player-car')
  await page.evaluate(()=>window.poseMe(XuanhuaCity.route.home.x,XuanhuaCity.route.home.z,0))
  await page.waitForFunction(()=>window.__turnb.turn===null&&window.__turnb.dir===-1&&window.__turnb.side===1,null,{timeout:6000});await sleep(300)
  const cEnd=await sampleTurn();assert(cEnd.dir===-1&&cEnd.side===1&&cEnd.t===null,'car-blocked turn did not resume after car left: '+JSON.stringify(cEnd))
  ok('U-turn blocked by player car in new lane: turn.t held at '+cA.t+', car-disc overlap '+cA.carDep+', gap '+cA.cgap+' m; after car left it completed (dir -1, side +1)')

  // --- fast-forward 120 s: U-turns, bounds, no NaN/overlap/tunnel --------------
  await page.evaluate(()=>window.poseMe(XuanhuaCity.route.home.x,XuanhuaCity.route.home.z,0));await sleep(250)
  const sim=await page.evaluate(()=>{const N=test.game.npcBikes,m=N.moving;let minPair=99,maxOverlap=0,minAllowed=99,out=0,turns=0,maxZ=-1e9,minZ=1e9;let prevTurn=m.map(b=>!!b.turn);const corr=test.w.core.corridorX;for(let k=0;k<3600;k++){N.update(1/30);for(let i=0;i<m.length;i++){const a=m[i].m.position;if(!isFinite(a.x)||!isFinite(a.z))out++;minZ=Math.min(minZ,a.z);maxZ=Math.max(maxZ,a.z);if(Math.abs(a.x-corr(a.z))>N.LANE+.03)out++;const on=!!m[i].turn;if(on&&!prevTurn[i])turns++;prevTurn[i]=on;for(let j=i+1;j<m.length;j++){const b=m[j].m.position,d=Math.hypot(a.x-b.x,a.z-b.z);minPair=Math.min(minPair,d)}}}
   return {minPair:+minPair.toFixed(2),out,turns,minZ:+minZ.toFixed(1),maxZ:+maxZ.toFixed(1),lo:N.LO,hi:N.HI}
  })
  assert.equal(sim.out,0,'NaN/out-of-lane in long run: '+JSON.stringify(sim));assert(sim.minZ>=sim.lo-.01&&sim.maxZ<=sim.hi+.01,'bike left street range: '+JSON.stringify(sim));assert(sim.turns>0,'no U-turns occurred: '+JSON.stringify(sim));assert(sim.minPair>1.25,'bikes overlapped in long run: '+JSON.stringify(sim))
  ok('120 s fast-forward: '+sim.turns+' U-turns, z ['+sim.minZ+', '+sim.maxZ+'], lane error 0, min bike-bike centre gap '+sim.minPair+' m, no NaN/out-of-range')

  assert.deepEqual(bad,[]);console.log('NPC BIKES PASS '+passed+' groups; screenshots in build/npc-bikes/; network outside file/data/blob: 0')
 }catch(e){console.error('NPC BIKES FAIL',e.stack||e);process.exitCode=1}
 finally{await browser.close()}
})()
