// Interactive vehicle fleet (phase 1): every visible scooter and car has an identity.
// - wraps the 12 parked + 6 moving NPC e-bikes from npc-bikes.js,
// - rebuilds the 16 curbside rack scooters (world.core.bikes) as individual vehicles,
// - adds parked cars and two-way shuttle NPC cars on non-Nandajie main roads.
// Game-only arcade stand-ins; no real brands/plates beyond the existing generic makeCar.
;(()=>{
'use strict'
const T=THREE,C=XuanhuaCity,PI=Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const CAR_HW=.94,CAR_HL=2.12,SC_R=.33,SC_HALF=.56
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const D2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

window.makeVehicleFleet=function(scene,w,npcBikes,traffic){
 const root=new T.Group();root.name='interactive-vehicle-fleet';scene.add(root)
 const rnd=G.rand(20261230)
 const vehicles=[],aiCars=[],routes=[]
 let current=null,crowd=null,player=null,playerRef=null
 const state={near:null,onFoot:true,riding:null,racing:false,playerPos:null,playerHeading:0}
 const NANDAJIE={z0:446,z1:731,xPad:12.0}
 function road(id){return C.roads.find(r=>r.id===id)}
 function opt(obj,key,val){const o=obj||{};if(!o[key])o[key]=val;return o}
 function register(v){v.index=vehicles.length;v.id=v.id||('veh-'+String(vehicles.length+1).padStart(2,'0'));vehicles.push(v);return v}

 // ---------------- collision shapes (always active even when culling puts model invisible)
 function capDepth(px,pz,x,z,yaw,r){
  const reach=SC_HALF+SC_R+r,dx0=px-x,dz0=pz-z
  if(dx0*dx0+dz0*dz0>reach*reach)return null
  const fx=-Math.sin(yaw),fz=-Math.cos(yaw),t=clamp(dx0*fx+dz0*fz,-SC_HALF,SC_HALF),qx=x+fx*t,qz=z+fz*t,dx=px-qx,dz=pz-qz,d=Math.hypot(dx,dz),lim=r+SC_R
  if(d>=lim)return null
  return {depth:lim-d,nx:d>1e-6?dx/d:0,nz:d>1e-6?dz/d:1}
 }
 // point-circle vs oriented car rectangle (local +X right, +Z rear; forward is −Z)
 function boxDepth(px,pz,x,z,yaw,r){
  const ca=Math.cos(yaw),sa=Math.sin(yaw),dx=px-x,dz=pz-z,lx=dx*ca-dz*sa,lz=dx*sa+dz*ca
  const qx=clamp(lx,-CAR_HW,CAR_HW),qz=clamp(lz,-CAR_HL,CAR_HL),ex=lx-qx,ez=lz-qz,dd=Math.hypot(ex,ez)
  if(dd>=r)return null
  if(dd<1e-6){const ox=CAR_HW-Math.abs(lx),oz=CAR_HL-Math.abs(lz);const lxN=ox<oz?(lx>=0?1:-1):0,lzN=ox<oz?0:(lz>=0?1:-1);return {depth:r+Math.min(ox,oz),nx:lxN*ca+lzN*sa,nz:-lxN*sa+lzN*ca}}
  const nlx=ex/dd,nlz=ez/dd
  return {depth:r-dd,nx:nlx*ca+nlz*sa,nz:-nlx*sa+nlz*ca}
 }
 function depth(v,px,pz,r){
  const p=v.model.position,yaw=v.model.rotation.y
  return v.kind==='car'?boxDepth(px,pz,p.x,p.z,yaw,r):capDepth(px,pz,p.x,p.z,yaw,r)
 }
 function contactDisc(px,pz,r,out,skip){
  for(const v of vehicles){if(v===skip)continue;const h=depth(v,px,pz,r);if(h&&h.depth>out.depth){out.depth=h.depth;out.x=h.nx;out.z=h.nz;out.person=null}}
 }
 function blocked(x,z,r,skip){
  for(const v of vehicles){if(v===skip)continue;if(depth(v,x,z,r))return true}
  return false
 }
 // cars are not allowed into the Nandajie pedestrian stretch (bikes/walkers/race unchanged)
 function carRestricted(x,z){
  if(z>NANDAJIE.z0&&z<NANDAJIE.z1){
   const zz=clamp(z,NANDAJIE.z0+.1,NANDAJIE.z1-.1)
   if(Math.abs(x-w.core.corridorX(zz))<NANDAJIE.xPad)return true
  }
  return false
 }

 // ---------------- geometry helpers for routes / parked cars
 function trim(id,axis,lo,hi){
  const r=road(id),pts=r.pts.map(p=>({x:p[0],z:p[1]})),val=p=>p[axis]
  let arr=pts.filter(p=>val(p)>=lo-.01&&val(p)<=hi+.01)
  const clip=v=>{for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],va=val(a),vb=val(b);if((va-v)*(vb-v)<=0&&Math.abs(vb-va)>1e-6){const t=(v-va)/(vb-va);return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}}}return null}
  const a=clip(lo),b=clip(hi);if(a)arr.push(a);if(b)arr.push(b)
  arr.sort((p,q)=>val(p)-val(q));const out=[];for(const p of arr){if(!out.length||D2(p,out[out.length-1])>.35)out.push(p)}
  return out
 }
 function densify(line,step=2.2){
  if(line.length<2)return line.slice();const out=[{x:line[0].x,z:line[0].z}]
  for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],l=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(l/step));for(let k=1;k<=n;k++)out.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n})}
  return out
 }
 function laneLine(line,lane){
  const out=[]
  for(let i=0;i<line.length;i++){
   const p=line[i],a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1
   out.push({x:p.x-dz/l*lane,z:p.z+dx/l*lane})
  }
  return out
 }
 function cum(pts){const c=[0];for(let i=1;i<pts.length;i++)c.push(c[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));return c}
 function at(pts,c,s){
  const L=c[c.length-1];s=clamp(s,0,L);let i=1;while(i<pts.length-1&&c[i]<s)i++
  const a=pts[i-1],b=pts[i],l=(c[i]-c[i-1])||1,t=(s-c[i-1])/l
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,yaw:Math.atan2(-(b.x-a.x),-(b.z-a.z))}
 }
 function makeRoute(roadId,axis,lo,hi,lane,label){
  const base=trim(roadId,axis,lo,hi);if(base.length<2)return null
  const fwd=laneLine(densify(base),lane),back=laneLine(densify(base.slice().reverse()),lane)
  const fC=cum(fwd),bC=cum(back)
  const r={id:'route-'+label,label,roadId,axis,lo,hi,lane,fwd,back,fC,bC,lenF:fC[fC.length-1],lenB:bC[bC.length-1]}
  routes.push(r);return r
 }

 // ---------------- 1. individual curb-rack scooters (formerly static scenery in world.js)
 for(const [rackIndex,rack] of (w.core.bikes||[]).entries()){
  for(let j=0;j<4;j++){
   const z=rack.z+j*.99,x=rack.x
   const model=makeScooter(Math.floor(rnd()*18));G.batch(model,true,true)
   model.position.set(x,.029,z);model.rotation.y=-rack.side*PI/2+.34+(rnd()-.5)*.2
   model.visible=false;root.add(model)
   register({kind:'scooter',source:'static-rack',name:'停放电动车',model,taken:false,interactive:true,rack:rackIndex,bay:j})
  }
 }
 // ---------------- 2. wrap the 12 parked + 6 moving NPC e-bikes
 for(const b of npcBikes.parked)register({kind:'scooter',source:'npc-parked',name:'停放电动车',model:b.m,taken:false,interactive:true,npc:b})
 for(const b of npcBikes.moving)register({kind:'scooter',source:'npc-moving',name:'街上电动车',model:b.m,taken:false,interactive:true,npc:b})

 // ---------------- 3. parked cars (non-Nandajie, wide roads, off the race corridor)
 const CAR_COLS=[0xaeb3b5,0xf2eee8,0x37444c,0x786257,0x374048,0x751e26]
 function pointOn(id,axis,val,off){
  const r=road(id),pts=r.pts;let best=null
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],va=a[axis==='x'?0:1],vb=b[axis==='x'?0:1];if((va-val)*(vb-val)<=0&&Math.abs(vb-va)>1e-6){const t=(val-va)/(vb-va);best={x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,dx:b[0]-a[0],dz:b[1]-a[1]};break}}
  if(!best)return null
  const l=Math.hypot(best.dx,best.dz)||1,rx=-best.dz/l,rz=best.dx/l
  return {x:best.x+rx*off,z:best.z+rz*off,yaw:Math.atan2(-best.dx,-best.dz)}
 }
 const parkedSpecs=[
  {road:783820911,axis:'z',vals:[820,880,940],off:3.35,variants:[1,3,2],label:'清远路南段'},
  {road:205935186,axis:'x',vals:[-120,-30],off:3.3,variants:[3,1],label:'车站西街'},
  {road:1116466407,axis:'z',vals:[850,920],off:3.35,variants:[1,2],label:'新华路'}
 ]
 let pc=0
 for(const spec of parkedSpecs){for(let i=0;i<spec.vals.length;i++){
  const q=pointOn(spec.road,spec.axis,spec.vals[i],spec.off);if(!q)continue
  const variant=spec.variants[i%spec.variants.length],color=CAR_COLS[(pc+1)%CAR_COLS.length]
  const model=makeCar(color,variant);G.batch(model,true,false)
  model.position.set(q.x,.014,q.z);model.rotation.y=q.yaw;model.visible=false;root.add(model)
  register({kind:'car',source:'parked-car',name:model.name,variant,model,taken:false,interactive:true,spot:spec.label});pc++
 }}

 // ---------------- 4. two-way shuttle NPC cars on non-Nandajie main roads
 const routeSpecs=[
  {road:1156490964,axis:'x',lo:-80,hi:330,lane:1.55,label:'宣府大街西段',cruise:5.3,starts:[.24,.68]},
  {road:1156490964,axis:'x',lo:470,hi:760,lane:1.55,label:'宣府大街东段',cruise:5.5,starts:[.36]},
  {road:70667743,axis:'z',lo:-30,hi:600,lane:1.5,label:'皇城桥路',cruise:5.7,starts:[.2,.62]},
  {road:262730865,axis:'x',lo:-280,hi:330,lane:1.45,label:'鼓楼前街西段',cruise:5.1,starts:[.4]},
  {road:262730865,axis:'x',lo:470,hi:740,lane:1.45,label:'鼓楼前街东段',cruise:5.0,starts:[.34]},
  {road:70667737,axis:'x',lo:-300,hi:330,lane:1.55,label:'府城南大街',cruise:5.4,starts:[.3]},
  {road:1156849904,axis:'z',lo:-140,hi:90,lane:1.55,label:'清远路北段',cruise:5.4,starts:[.42]}
 ]
 let mc=0
 for(const spec of routeSpecs){
  const route=makeRoute(spec.road,spec.axis,spec.lo,spec.hi,spec.lane,spec.label);if(!route)continue
  for(const frac of spec.starts){
   const variant=[1,2,3][mc%3],color=CAR_COLS[(mc+3)%CAR_COLS.length]
   const model=makeCar(color,variant);G.batch(model,true,false)
   const p=at(route.fwd,route.fC,frac*route.lenF)
   model.position.set(p.x,.014,p.z);model.rotation.y=p.yaw;model.visible=false;root.add(model)
   const v=register({kind:'car',source:'npc-car',name:model.name,variant,model,taken:false,interactive:true,route,ai:{leg:'fwd',s:frac*route.lenF,speed:0,cruse:spec.cruise,cruise:spec.cruise,wait:0,turn:null,blockT:0}})
   aiCars.push(v);mc++
  }
 }

 // ---------------- mounting / switching helpers
 function canMount(v){
  if(v===current)return false
  if(v.taken)return true
  if(v.source==='static-rack'||v.source==='parked-car'||v.source==='npc-parked')return true
  if(v.source==='npc-moving')return !v.npc||v.npc.cur<.55||v.npc.wasBlocked
  if(v.source==='npc-car')return v.ai&&(v.ai.speed<.6||v.ai.wait>0||v.ai.turn)
  return true
 }
 function radiusFor(v){return v.kind==='car'?3.15:2.45}
 function mount(v){
  if(!v||!canMount(v))return false
  current=v;v.taken=true;v.model.visible=true
  if(v.source==='npc-moving'&&v.npc){v.npc.taken=true;v.npc.cur=0;v.npc.turn=null;if(v.npc.rider)v.npc.rider.visible=false;if(v.model.parent!==root)root.add(v.model)}
  if(v.source==='npc-parked'&&v.model.parent!==root)root.add(v.model)
  if(v.source==='npc-car'){if(v.ai){v.ai.turn=null;v.ai.speed=0}}
  return true
 }
 function release(v){if(current===v)current=null;if(v)v.taken=true}
 function candidates(pos,radius=3.2,own){
  const out=[]
  for(const v of vehicles){
   if(v===current||!canMount(v))continue
   const d=D2(pos,v.model.position);if(d<=Math.min(radiusFor(v)+.35,radius))out.push({v,d})
  }
  out.sort((a,b)=>a.d-b.d)
  return out
 }
 function setNear(pos,onFoot,riding,racing,heading){state.near=pos;state.onFoot=onFoot;state.riding=riding;state.racing=racing;state.playerPos=pos;state.playerHeading=heading}

 // ---------------- car traffic AI: follow, yield at crossings, brake for pedestrians/player
 function inFront(pos,yaw,px,pz,aheadMin,aheadMax,latMax){
  const dx=px-pos.x,dz=pz-pos.z,fx=-Math.sin(yaw),fz=-Math.cos(yaw),ah=dx*fx+dz*fz,lat=Math.abs(dx*fz-dz*fx)
  return ah>aheadMin&&ah<aheadMax&&lat<latMax
 }
 function stepAI(v,dt){
  const ai=v.ai,model=v.model,route=v.route
  if(v.taken||v===current)return
  if(ai.turn){const tr=ai.turn;tr.t+=dt/.72;const e=smooth(tr.t);model.position.x=tr.from.x+(tr.to.x-tr.from.x)*e;model.position.z=tr.from.z+(tr.to.z-tr.from.z)*e;model.rotation.y=tr.from.yaw+wrap(tr.to.yaw-tr.from.yaw)*e;if(tr.t>=1){ai.leg=tr.next;ai.s=0;ai.turn=null}return}
  const pts=ai.leg==='fwd'?route.fwd:route.back,cs=ai.leg==='fwd'?route.fC:route.bC,len=cs[cs.length-1]
  const here=at(pts,cs,ai.s),ahead=at(pts,cs,Math.min(ai.s+3.0,len))
  let target=ai.cruise
  const pp=state.playerPos
  // player (on foot or any vehicle): hold while close; a stopped car is mountable
  if(pp){const d=D2(pp,here);if(d<5.6)ai.holdPlayer=true;else if(d>6.6)ai.holdPlayer=false;if(ai.holdPlayer||inFront(here,here.yaw,pp.x,pp.z,.3,4.0+ai.speed*1.15,2.7))target=0}
  // pedestrians in front: brake early, then hold until they clear (no creeping / running over)
  let blockPed=false
  if(crowd){for(const ped of crowd.peds){const p=ped.m.position;if(inFront(here,here.yaw,p.x,p.z,.2,ai.holdPed?8.2:7.2,ai.holdPed?1.8:1.65)){blockPed=true;break}}}
  ai.holdPed=blockPed
  if(blockPed)target=0
  // same-route cars ahead: follow (not tailgate)
  for(const o of aiCars){if(o===v||o.taken||o.ai.leg!==ai.leg||o.route!==route)continue;const gap=o.ai.s-ai.s;if(gap>.05&&gap<8.8){target=Math.min(target,Math.max(0,o.ai.speed*(gap<4.8?.25:.7)));if(gap<4.2)target=0}}
  // crossing cars: lower index has priority; the other yields until it clears
  for(const o of aiCars){if(o===v||o.taken)continue;if(o.route===route)continue;const d=D2(o.model.position,here);if(d>12.5)continue;const diff=Math.abs(wrap(o.model.rotation.y-here.yaw));if(Math.abs(Math.sin(diff))<.5)continue;if(o.index<v.index)target=0}
  // walls / parked cars / stopped vehicles too close ahead (except self)
  if(w.wallHit(ahead.x,ahead.z,1.02))target=0
  const o={depth:0,x:0,z:0,person:null};contactDisc(ahead.x,ahead.z,.98,o,v)
  if(o.depth>0&&o.depth<.75)target=0
  // accelerate / brake smoothly; never roll backward
  if(ai.speed<target)ai.speed=Math.min(target,ai.speed+2.35*dt)
  else ai.speed=Math.max(target,ai.speed-5.2*dt)
  if(ai.speed<.025)ai.speed=0
  if(ai.speed<=0){model.position.set(here.x,.014,here.z);model.rotation.y=here.yaw;return}
  const ns=ai.s+ai.speed*dt
  if(ns>=len-.03){
   ai.s=len;ai.speed=0
   const from={x:here.x,z:here.z,yaw:here.yaw}
   const next=ai.leg==='fwd'?'back':'fwd',np=next==='fwd'?route.fwd:route.back,nc=next==='fwd'?route.fC:route.bC
   ai.turn={t:0,from,to:at(np,nc,0),next}
   model.position.set(here.x,.014,here.z);model.rotation.y=here.yaw
   return
  }
  ai.s=ns;const now=at(pts,cs,ns);model.position.set(now.x,.014,now.z);model.rotation.y=now.yaw
 }

 function update(dt,ctx){
  if(ctx)setNear(ctx.near,ctx.onFoot,ctx.riding,ctx.racing,ctx.heading)
  const near=state.near||{x:0,z:0},R=window.compactScene?58:94,R2=R*R
  for(const v of vehicles){
   if(v===current){v.model.visible=true;continue}
   const d2=(v.model.position.x-near.x)**2+(v.model.position.z-near.z)**2
   if(v.source==='npc-parked'||v.source==='npc-moving'){
    if(v.taken)v.model.visible=d2<R2
    // untaken NPC bikes are culled by npc-bikes bay groups / mover visibility
    continue
   }
   if(v.source==='npc-car'){
    if(!state.racing)stepAI(v,dt)
    v.model.visible=!state.racing&&d2<R2
   }else v.model.visible=d2<R2
  }
 }
 // optional: force one AI step even if racing for deterministic tests
 function updateAI(dt,opts){for(const v of aiCars){if(v.taken||v===current)continue;if(opts&&opts.only&&v!==opts.only)continue;stepAI(v,dt)}}

 // expose convenience lookups
 const byIndex=i=>vehicles[i]
 return {root,vehicles,aiCars,routes,CAR_HW,CAR_HL,SC_R,SC_HALF,
  get current(){return current},get state(){return state},
  bind(c,pl,pr){crowd=c;player=pl;playerRef=pr},mount,release,canMount,candidates,radiusFor,setNear,update,updateAI,
  blocked,contactDisc,carRestricted,capDepth,boxDepth,
  info(){return {vehicles:vehicles.length,bikes:vehicles.filter(v=>v.kind==='scooter').length,cars:vehicles.filter(v=>v.kind==='car').length,aiCars:aiCars.length,routes:routes.length,
   sources:vehicles.reduce((o,v)=>(o[v.source]=(o[v.source]||0)+1,o),{})}}
 }
}
window.makeVehicleFleet=window.makeVehicleFleet
})()
