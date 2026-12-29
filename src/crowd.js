// Standing and moving residents share one set of colliders. The segments stay in
// world space, independent of rendering distance and the current joint poses.
;(()=>{
const {clamp,batch}=G, PI=Math.PI
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const radius=.405
window.makeCrowd=function(scene,w,playerRef,player,traffic,wallHit,shadow,rng,npcBikes,fleet){
 const peds=[],stills=new Map()
 function obstructed(x,z,r,skip=null){
   for(const a of peds){
     if(a===skip)continue
     let px=x-a.m.position.x,pz=z-a.m.position.z,limit=a.radius+r
     if(Math.abs(px)>limit+a.span||Math.abs(pz)>limit+a.span)continue
     if(a.fall){
       const {dx,dz}=a.fall,t=clamp(px*dx+pz*dz,0,a.span)
       px-=t*dx;pz-=t*dz
     }
     if(px*px+pz*pz<limit*limit)return true
   }
   if(npcBikes&&npcBikes.blocked(x,z,r))return true
   if(fleet&&fleet.blocked(x,z,r))return true
   return false
 }
 function bikeNear(x,z,r,yaw){
   const px=x-playerRef.position.x,pz=z-playerRef.position.z
   if(playerRef.kind==='car'){
    const a=playerRef.rotation.y,ca=Math.cos(a),sa=Math.sin(a),lx=px*ca-pz*sa,lz=px*sa+pz*ca
    return Math.abs(lx)<(.95+r)&&Math.abs(lz)<(2.15+r)
   }
   if(Math.abs(px)>1.6+r||Math.abs(pz)>1.6+r)return false
   const s=Math.sin(yaw),c=Math.cos(yaw),d=clamp(px*s+pz*c,-.55,.55)
   return (px-d*s)**2+(pz-d*c)**2<(.46+r)**2
 }
 function trafficNear(x,z,r){
   if(Math.abs(x)<50)return false
   for(const {m} of traffic)if(Math.abs(m.position.x-x)<1.04+r&&Math.abs(m.position.z-z)<2.31+r)return true
   return false
 }
 // Use a single rigid mesh for each stationary pose until the first collision.
 function resident(k){
   if(!stills.has(k)){
     const pose=makePerson(k);pose.pose(0,0)
     batch(pose,false,false)
     const base=new THREE.Group()
     for(const part of [...pose.children])if(part.isMesh)base.add(part)
     stills.set(k,base)
   }
   const m=new THREE.Group(),base=stills.get(k).clone()
   m.add(base)
   let rig
   m.fallPose=(t,side)=>{
     if(!rig){rig=batch(makePerson(k),true,false);m.add(rig)}
     base.visible=false;rig.visible=true;rig.fallPose(t,side)
   }
   m.pose=()=>{base.visible=true;if(rig)rig.visible=false}
   return m
 }
 function pathAt(path,s){
  const pts=path.pts;let d=clamp(s,0,path.len),a=pts[0],b=pts[pts.length-1]
  for(let i=0;i<pts.length-1;i++){a=pts[i];b=pts[i+1];const l=Math.hypot(b.x-a.x,b.z-a.z);if(d<=l||i===pts.length-2){const t=l?clamp(d/l,0,1):0,dx=l?(b.x-a.x)/l:0,dz=l?(b.z-a.z)/l:1;return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,yaw:Math.atan2(-dx,-dz)}}d-=l}
  return {x:a.x,z:a.z,yaw:0}
 }
 function insertPath(v){
  const r=radius*(v.scale||1),len=v.path.len
  for(let n=0;n<30;n++){
   const ds=n?Math.ceil(n/2)*.8*(n%2?1:-1):0,ss=clamp((v.s0||0)+ds,.5,len-.5),np=pathAt(v.path,ss)
   if(wallHit(np.x,np.z,r+.08)||obstructed(np.x,np.z,r+.16))continue
   const m=batch(makePerson(v.kind),true,false)
   m.position.set(np.x,.018,np.z);m.scale.setScalar(v.scale||1);m.rotation.y=np.yaw+(v.speed<0?PI:0)
   const shade=shadow(m,1.35,.95);scene.add(m)
   peds.push({m,path:v.path,s:ss,lo:0,hi:len,speed:v.speed,step:v.step||0,idle:false,yaw:0,shade,radius:r,span:0,fall:null,cool:0,pause:0,zone:v.zone||''})
   return true
  }
  return false
 }
 function insert(k,x,z,lo,hi,speed,step,scale=1,yaw=0,idle=false,zone='street'){
   const r=radius*scale
   // Unblock lamp posts, trees, parked vehicles, stall corners and other walkers.
   for(let n=0;n<220;n++){
     const testZ=z+Math.ceil(n/2)*.36*(n%2?1:-1)
     if(testZ<lo||testZ>hi||wallHit(x,testZ,r+.08)||obstructed(x,testZ,r+.16))continue
     const m=idle?resident(k):batch(makePerson(k),true,false)
     m.position.set(x,.018,testZ);m.scale.setScalar(scale);m.rotation.y=idle?yaw:(speed>0?PI:0)
     const shade=shadow(m,1.35,.95)
     scene.add(m)
     peds.push({m,lo,hi,speed,step,idle,yaw,shade,radius:r,span:0,fall:null,cool:0,pause:0,zone})
     return
   }
 }
 // Seeds come from the map-aware world: z-walkers on 南大街 and path walkers on
 // the district sidewalks/forecourts (炸子市街, school, 镇朔楼, 清远楼).
 for(const v of w.crowdSeeds||[]){
   if(v.path){insertPath(v);continue}
   insert(v.kind,v.x,v.z,v.lo+1,v.hi-1,v.idle?0:v.speed,v.step||0,v.scale||1,v.yaw||0,!!v.idle,v.zone||'street')
 }
 // Find the deepest penetration along the current body axis, including a body
 // on the ground. Do not fire hit reactions in the iterative constraint solver.
 function contact(x,z,r,out){
   for(const a of peds){
     let px=x-a.m.position.x,pz=z-a.m.position.z,limit=r+a.radius
     if(Math.abs(px)>limit+a.span||Math.abs(pz)>limit+a.span)continue
     if(a.fall){
       const {dx,dz}=a.fall,t=clamp(px*dx+pz*dz,0,a.span)
       px-=t*dx;pz-=t*dz
     }
     const sq=px*px+pz*pz
     if(sq>=limit*limit)continue
     const d=Math.sqrt(sq),depth=limit-d
     if(depth<=out.depth)continue
     out.depth=depth;out.x=d>1e-7?px/d:0;out.z=d>1e-7?pz/d:1;out.person=a
   }
 }
 function knock(a,nx,nz,heading,racing){
   if(a.fall||a.cool>0)return false
   const pos=a.m.position,base=Math.atan2(-nx,-nz),scale=a.m.scale.x
   // Deflect the fall sideways if the straight path would clip a solid surface.
   for(const delta of [0,.42,-.42,.83,-.83,1.21,-1.21,1.53,-1.53]){
     const yaw=base+delta,dx=Math.sin(yaw),dz=Math.cos(yaw)
     let clear=true
     for(let i=1;i<=5;i++){
       const x=pos.x+dx*i*.25*scale,z=pos.z+dz*i*.25*scale,r=.435*scale
       if(wallHit(x,z,r)||obstructed(x,z,r,a)||bikeNear(x,z,a.radius-.012,heading)||(!racing&&trafficNear(x,z,r))||(fleet&&fleet.blocked(x,z,r))){
         clear=false;break
       }
     }
     if(!clear)continue
     a.fall={time:0,dx,dz,yaw,from:a.m.rotation.y,side:(nx*Math.cos(heading)-nz*Math.sin(heading))<0?-1:1}
     a.span=1.25*scale
     return true
   }
   return false
 }
 // Non-injurious, temporary snapshot-style game reaction on generic fictional avatars.
 function tag(a){
   if(!a||a.zone==='school'||a.fall||a.tagTime>0)return false
   a.tagTime=.75;a.tagCount=(a.tagCount||0)+1;return true
 }
 // Stylized game-only startle cue. Existing sidewalk movement remains in place.
 function startle(origin){
   for(const a of peds){
     const q=a.m.position
     if(a.zone==='school'||Math.hypot(q.x-w.school.x,q.z-w.school.z)<85||a.fall||Math.hypot(q.x-origin.x,q.z-origin.z)>12)continue
     if(a.alertTime>0){a.alertTime=Math.max(a.alertTime,2);continue}
     a.alertTime=2.6;a.alertCount=(a.alertCount||0)+1
     if(a.idle){if(!a.tagTime)a.tagTime=.45}else{a.speed*=-1;a.pause=0}
   }
 }
 function update(dt,near,vehicle,heading,racing){
   for(const a of peds){
     const {m,fall,shade}=a,pos=m.position,d2=(pos.x-near.x)**2+(pos.z-near.z)**2
     m.visible=d2<(window.compactScene?43:78)**2
     if(fall){
       const t=fall.time+=dt
       const down=smooth(t/.67)*smooth((3.6-t)/1.05)
       m.rotation.y=fall.from+wrap(fall.yaw-fall.from)*smooth(t/.19)
       m.fallPose(Math.min(t,3.6),fall.side)
       shade.position.z=down*.63;shade.scale.y=1+1.65*down
       if(t<3.6)continue
       a.fall=null;a.span=0;a.cool=1.1
       m.pose(a.step,0);shade.position.z=0;shade.scale.y=1
       if(!a.idle&&a.speed*(pos.z-playerRef.position.z)<0)a.speed*=-1
     }
     if(a.cool>0)a.cool=Math.max(0,a.cool-dt)
     if(a.alertTime>0)a.alertTime=Math.max(0,a.alertTime-dt)
     const pace=a.alertTime>0?2.05:1
     if(a.tagTime>0){
       a.tagTime=Math.max(0,a.tagTime-dt)
       m.position.y=.018+Math.sin(Math.PI*a.tagTime/.75)*.24
       m.pose(a.step,0)
       if(!a.tagTime)m.position.y=.018
       continue
     }
     if(a.idle){
       m.rotation.y+=wrap(a.yaw-m.rotation.y)*Math.min(1,dt*4.1)
       continue
     }
     if(a.path){
       let moving=false
       if(a.pause>0)a.pause-=dt
       else if(a.speed!==0){
         const ns=a.s+a.speed*dt*pace,np=pathAt(a.path,clamp(ns,0,a.path.len))
         if(ns<0||ns>a.path.len||wallHit(np.x,np.z,a.radius)||obstructed(np.x,np.z,a.radius,a)||bikeNear(np.x,np.z,a.radius,heading)||
            (!vehicle&&(np.x-player.position.x)**2+(np.z-player.position.z)**2<(a.radius+.38)**2)||(!racing&&trafficNear(np.x,np.z,a.radius))){
           a.speed=-a.speed;a.pause=.28
         }else{a.m.position.x=np.x;a.m.position.z=np.z;a.s=ns;moving=true}
       }
       if(moving)a.step+=dt*5*Math.abs(a.speed)*pace
       if(a.m.visible){const np=pathAt(a.path,a.s);m.rotation.y+=wrap(np.yaw+(a.speed<0?PI:0)-m.rotation.y)*Math.min(1,dt*9);m.pose(a.step,moving?(a.alertTime>0?1:.67):0)}
       continue
     }
     let moving=false
     if(a.pause>0)a.pause-=dt
     else if(a.speed!==0){
       const x=pos.x,z=pos.z+a.speed*dt*pace,r=a.radius
       if(z<a.lo||z>a.hi||wallHit(x,z,r)||obstructed(x,z,r,a)||bikeNear(x,z,r,heading)||
          (!vehicle&&(x-player.position.x)**2+(z-player.position.z)**2<(r+.38)**2)||(!racing&&trafficNear(x,z,r))){
         a.speed=-a.speed;a.pause=.28
       }else{pos.z=z;moving=true}
     }
     if(moving)a.step+=dt*5*Math.abs(a.speed)*pace
     if(m.visible){
       m.rotation.y+=wrap((a.speed>0?PI:0)-m.rotation.y)*Math.min(1,dt*9)
       m.pose(a.step,moving?(a.alertTime>0?1:.67):0)
     }
   }
 }
 return {peds,update,contact,obstructed,bikeNear,trafficNear,knock,tag,startle}
}
})()
