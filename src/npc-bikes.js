// Low-poly NPC e-bike street life for 南大街. Uses the existing procedural
// makeScooter + low-poly makePerson(k) riders (never the player's custom GLB),
// batches each rider+bike to a few draws, and keeps the centre lanes free for
// the player and the 11-point race. Moving bikes are bidirectional and
// staggered; parked bays reuse the existing scooter-rack offsets. Collision is
// exposed as oriented capsules (parked + moving) to play/crowd; movement stops
// for the player, pedestrians, and bikes ahead, and U-turns at both ends.
;(()=>{
'use strict'
const T=THREE,PI=Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const RADIUS=.33,HALF=.53,LANE=2.3,LO=472,HI=690

// Seat a low-poly makePerson(k) rider on makeScooter. The same two-link IK as
// the retired low-poly e-bike puts hands on the bars and feet on the deck.
function poseSeated(r){
 const b=r.bones;if(!b)return
 b.hips.position.set(0,.866,.224)
 b.body.rotation.set(-.192,0,0)
 b.head.rotation.set(.18,.025,0)
 b.body.updateMatrixWorld(true)
 for(const {leg,shin,foot} of b.legs){
  const drop=.866-.224-.103,fw=.353
  const k=Math.acos(clamp((drop*drop+fw*fw-.416**2-.402**2)/(2*.416*.402),-1,1))
  const h=Math.atan2(fw,drop)+Math.atan2(.402*Math.sin(k),.416+.402*Math.cos(k))
  leg.rotation.x=h;shin.rotation.x=-k;foot.rotation.x=k-h
 }
 for(const {arm,elbow,s} of b.arms){
  const target=new T.Vector3(.29*s,1.04,-.37)
  target.sub(b.hips.position).applyQuaternion(b.body.quaternion.clone().invert()).sub(arm.position)
  const z=Math.atan2(target.x,-target.y),drop=Math.hypot(target.x,target.y),fw=-target.z
  const k=Math.acos(clamp((target.lengthSq()-.269**2-.321**2)/(2*.269*.321),-1,1))
  const h=Math.atan2(fw,drop)-Math.atan2(.321*Math.sin(k),.269+.321*Math.cos(k))
  arm.rotation.set(h,0,z,'ZXY');elbow.rotation.set(k,0,0)
 }
}

window.makeNPCBikes=function(scene,w){
 const root=new T.Group();root.name='npc-ebikes';scene.add(root)
 const corridorX=w.core.corridorX
 const rnd=G.rand(20261229)
 const moving=[],parked=[],bays=[{side:-1,z:533},{side:1,z:524},{side:1,z:612},{side:-1,z:679}]
 const all=[] // capsule shapes: {x,z,yaw,radius?} for parked; moving use m.position/m.rotation
 const PARK_R=.34,HALF_P=.56 // scooter footprint (generic makeScooter is 1.74 m long / .7 m wide)

 // ---- parked scooters: 4 bays × 3, chosen clear of racks/stalls/anchors/ped seeds
 // One batched group per bay so the renderer can distance-cull each parking group;
 // culling only toggles .visible, the collision shapes below stay always active.
 const bayGroups=[]
 for(const bay of bays){
  const bg=new T.Group();bg.name='npc-parked-bay'
  for(let j=0;j<3;j++){
   const z=bay.z+j*.99,x=corridorX(z)+bay.side*7.29
   const ang=-bay.side*PI/2+.34+(rnd()-.5)*.2
   const m=makeScooter(Math.floor(rnd()*18));G.batch(m,true,true)
   m.position.set(x,.029,z);m.rotation.y=ang;bg.add(m)
   const sh={x,z,yaw:ang,kind:'parked',id:'npc-park-'+parked.length,m,taken:false,interactive:true};parked.push(sh);all.push(sh)
  }
  root.add(bg)
  bayGroups.push({g:bg,x:corridorX(bay.z+1)+bay.side*7.29,z:bay.z+1})
 }

 // ---- moving riders: 3 northbound (east lane) + 3 southbound (west lane), staggered
 const plan=[
  {dir:-1,z:484,speed:4.55,variant:1,idx:2},
  {dir:-1,z:562,speed:4.9,variant:2,idx:7},
  {dir:-1,z:640,speed:4.35,variant:3,idx:12},
  {dir:1,z:503,speed:4.7,variant:4,idx:4},
  {dir:1,z:582,speed:5.0,variant:5,idx:9},
  {dir:1,z:660,speed:4.45,variant:6,idx:14}
 ]
 function yawAt(z,dir){
  const dx=corridorX(z+dir*.6)-corridorX(z-dir*.6)
  return Math.atan2(-dx,-dir)
 }
 for(let i=0;i<plan.length;i++){
  const p=plan[i],side=p.dir<0?1:-1,x=corridorX(p.z)+side*LANE,yaw=yawAt(p.z,p.dir)
  const sc=makeScooter(p.idx),rider=makePerson(p.variant);poseSeated(rider)
  G.batch(sc,true,false);G.batch(rider,true,false)
  const g=new T.Group();g.add(sc);g.add(rider)
  g.position.set(x,.026,p.z);g.rotation.y=yaw;g.name='npc-ebike-mover-'+i
  root.add(g)
  moving.push({m:g,dir:p.dir,side,cruise:p.speed,cur:p.speed,turn:null,wasBlocked:false,variant:p.variant,id:'npc-move-'+i,sc,rider,taken:false,interactive:true})
 }
 all.push(...moving)

 let crowd=null,car=null,player=null
 function bind(c,ca,pl){crowd=c;car=ca;player=pl}
 // During a U-turn the old heading would let us sweep across the road blindly.
 // Before accepting each small turn step, test the candidate capsule against the
 // player (on foot or three car discs), every pedestrian, the other movers and the
 // parked scooters. A blocked turn simply waits (t does not advance); it resumes
 // as soon as the blocker leaves. Candidate collision is exactly capDepth, so a
 // turn can stop next to a person/vehicle but never sweep through one.
 function turnBlocked(nx,nz,nyaw,self){
  if(player.visible&&capDepth(player.position.x,player.position.z,nx,nz,nyaw,.38))return true
  const a=car.rotation.y,sx=Math.sin(a),cz=Math.cos(a)
  for(const d of [-.54,0,.54])if(capDepth(car.position.x+sx*d,car.position.z+cz*d,nx,nz,nyaw,.365))return true
  for(const ped of crowd.peds){
   const p=ped.m.position
   if(capDepth(p.x,p.z,nx,nz,nyaw,ped.radius))return true
  }
  // Two capsules each reach HALF_P+RADIUS from their centre: a circle of that
  // diameter is a conservative broad check for any mover-mover pair.
  const pair=2*(HALF_P+RADIUS)+.08
  for(const o of moving){if(o===self||o.taken)continue;const dx=o.m.position.x-nx,dz=o.m.position.z-nz;if(dx*dx+dz*dz<pair*pair)return true}
  for(const q of parked){if(q.taken)continue;const dx=q.x-nx,dz=q.z-nz;if(dx*dx+dz*dz<pair*pair)return true}
  return false
 }

 function capDepth(px,pz,x,z,yaw,r){
  const dx0=px-x,dz0=pz-z
  // Conservative bounding circle of the whole capsule: the farthest end-cap
  // point is HALF_P+RADIUS from the centre. The old r+HALF_P+.2 bound was
  // smaller and could skip collisions close to either end cap.
  const reach=HALF_P+RADIUS+r
  if(dx0*dx0+dz0*dz0>reach*reach)return null
  const fx=-Math.sin(yaw),fz=-Math.cos(yaw)
  const t=clamp(dx0*fx+dz0*fz,-HALF_P,HALF_P)
  const qx=x+fx*t,qz=z+fz*t,dx=px-qx,dz=pz-qz,d=Math.hypot(dx,dz),lim=r+RADIUS
  if(d>=lim)return null
  return {depth:lim-d,nx:d>1e-6?dx/d:0,nz:d>1e-6?dz/d:1}
 }
 function shapeAt(b){return b.m?{x:b.m.position.x,z:b.m.position.z,yaw:b.m.rotation.y}:b}
 function contactDisc(px,pz,r,out){
  for(const b of all){
   if(b.taken)continue
   const s=shapeAt(b),c=capDepth(px,pz,s.x,s.z,s.yaw,r)
   if(c&&c.depth>out.depth){out.depth=c.depth;out.x=c.nx;out.z=c.nz;out.person=null}
  }
 }
 function blocked(x,z,r){
  for(const b of all){if(b.taken)continue;const s=shapeAt(b);if(capDepth(x,z,s.x,s.z,s.yaw,r))return true}
  return false
 }
 function update(dt){
  if(!crowd||!car||!player)return
  dt=Math.min(dt,.05)
  const ppos=player.position,cpos=car.position
  // Render culling follows the same radius policy as the retuned pedestrian
  // crowd (43 m compact / 78 m desktop). Visibility is only a draw toggle:
  // all collision capsules stay in `all` and remain solid when hidden.
  const cr=window.compactScene?43:78,cr2=cr*cr
  const near=player.visible?ppos:cpos
  for(const bg of bayGroups)bg.g.visible=(near.x-bg.x)**2+(near.z-bg.z)**2<cr2
  for(const b of moving){
   if(b.taken)continue
   const m=b.m
   m.visible=(m.position.x-near.x)**2+(m.position.z-near.z)**2<cr2
   if(b.turn){
    const tr=b.turn,tt=Math.min(1,tr.t+dt/.85),e=smooth(tt)
    const nx=tr.fx+(tr.tx-tr.fx)*e,ny=tr.fy+wrap(tr.ty-tr.fy)*e
    if(turnBlocked(nx,m.position.z,ny,b)){b.cur=0;continue}
    m.position.x=nx;m.rotation.y=ny;tr.t=tt
    if(tt>=1){b.dir=-b.dir;b.side=-b.side;b.turn=null;b.cur=0}
    continue
   }
   const dFoot=player.visible?Math.hypot(ppos.x-m.position.x,ppos.z-m.position.z):Infinity
   const dPlayer=Math.min(dFoot,Math.hypot(cpos.x-m.position.x,cpos.z-m.position.z))
   // Hysteresis: stop inside 2.75 m, then stay stopped until the player is >3.9 m away.
   if(dPlayer<2.75)b.wasBlocked=true
   let stop=b.wasBlocked
   if(dPlayer>3.9){b.wasBlocked=false;stop=false}
   if(!stop&&crowd){
    const fx=-Math.sin(m.rotation.y),fz=-Math.cos(m.rotation.y)
    for(const ped of crowd.peds){
     const dx=ped.m.position.x-m.position.x,dz=ped.m.position.z-m.position.z
     if(dx*dx+dz*dz>9)continue
     const ahead=dx*fx+dz*fz,lat=Math.abs(dx*fz-dz*fx)
     if(ahead>-.15&&ahead<2.5&&lat<.72){stop=true;break}
    }
   }
   if(!stop)for(const o of moving){
    // Do not skip o.turn: a bike waiting through a blocked U-turn is still in
    // its old lane, so same-lane followers must queue behind it, not hit it.
    if(o===b||o.dir!==b.dir||o.side!==b.side)continue
    const gap=(o.m.position.z-m.position.z)*b.dir
    if(gap>.1&&gap<4.3){stop=true;break}
   }
   const target=stop?0:b.cruise
   b.cur+=(target-b.cur)*(1-Math.exp(-(stop?9:2.2)*dt))
   if(b.cur<.02)b.cur=0
   if(!b.cur)continue
   const oz=m.position.z,ox=m.position.x,nz=oz+b.dir*b.cur*dt
   if(nz<=LO||nz>=HI){
    const zz=b.dir<0?LO:HI;m.position.z=zz;m.position.x=corridorX(zz)+b.side*LANE;m.rotation.y=yawAt(zz,b.dir)
    const nd=-b.dir,ns=-b.side
    b.turn={t:0,fx:m.position.x,tx:corridorX(zz)+ns*LANE,fy:m.rotation.y,ty:yawAt(zz,nd)}
    b.cur=0;continue
   }
   const nx=corridorX(nz)+b.side*LANE
   m.position.x=nx;m.position.z=nz;m.rotation.y=Math.atan2(-(nx-ox),-(nz-oz))
  }
 }

 return {root,moving,parked,bays,bayGroups,capsule:{half:HALF_P,radius:RADIUS},LO,HI,LANE,bind,update,contactDisc,blocked}
}
})()
