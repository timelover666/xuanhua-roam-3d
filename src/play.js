;(()=>{
const T=THREE,{group,box,batch,texture,clamp,rand}=G,pi=Math.PI
const points=[
 {name:'拱极楼',tag:'昌平门',x:0,z:205,range:18,view:[2.8,3.7,222,-1,10.1,180,53],line:'从南门启程，穿过拱形门洞就到了南大街。'},
 {name:'南大街',tag:'老城商街',x:0,z:118,range:25,view:[4.7,2.6,151,-6,3.9,111,68],line:'停下脚步，看看老字号的牌匾和街边的葡萄摊。'},
 {name:'镇朔楼',tag:'鼓楼',x:0,z:-13,range:22,view:[-5.2,3.25,4,1,11.9,-40,53],line:'沿环岛绕到鼓楼背面，找一找「神京屏翰」四个字。'},
 {name:'清远楼',tag:'钟楼',x:0,z:-143,range:22,view:[3.9,3.1,-127,0,11.1,-172,52],line:'在清远楼下转个弯，四个方向的街道都能走通。'}
]
// Keep every chord on the paved annulus. The rider enters from the east and exits west.
const maxSpeed=25/3.6
const race=[
 [0,180,'拱极楼',4],[0,82,'南大街右转',5.2],[58,82,'东街左转',5.7],[58,-40,'向左前往鼓楼',5.7],
 [21.61,-47.87,'鼓楼东侧入环岛',3.9],[7.87,-61.61,'沿环岛向左',4.1],
 [-7.87,-61.61,'鼓楼北侧',4.1],[-21.61,-47.87,'西侧出环岛',3.9],
 [-58,-40,'西街右转',5.7],[-58,-172,'路口右转',5.7],[0,-172,'清远楼终点',4.2]
].map(([x,z,name,range])=>({x,z,name,range}))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const ease=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
function storage(key,data){try{if(data!==undefined)localStorage.setItem('xhdrive1.'+key,JSON.stringify(data));else return JSON.parse(localStorage.getItem('xhdrive1.'+key))}catch{}}
function makePlay(scene,w,camera,feedback){
 const rng=rand(39),traffic=[],peds=[],keys=new Set()
 const stick={x:0,y:0}
 const p=batch(makePerson(0),true),car=makeEBike()
 const blob=texture(128,128,(c,w,h)=>{
  let g=c.createRadialGradient(64,64,3,64,64,64)
  g.addColorStop(0,'#160f19ce');g.addColorStop(.52,'#21182575');g.addColorStop(1,'#1d132000')
  c.fillStyle=g;c.fillRect(0,0,w,h)
 })
 const blobMat=new T.MeshBasicMaterial({map:blob,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
 function shadow(m,w,d){
  let s=new T.Mesh(new T.PlaneGeometry(w,d),blobMat);s.rotation.x=-pi/2;s.position.y=.052;m.add(s);return s
 }
 scene.add(p,car)
 const footShade=shadow(p,1.45,1.02)
 shadow(car,1.55,2.95)
 for(let z of [-.60,.61])shadow(car,.51,.81).position.z=z
 for(let i=0;i<46;i++){
   const m=batch(makePerson(1+i%6),true,false)
   const activeShop=i>=34
   const [lo,hi]=activeShop?(i%4<2?[2,65]:[99,150]):w.plots[i%5]
   let side=(i%2===0?1:-1),x=side*(activeShop?4.12+rng()*1.45:i>29?66.8: i%3===0&&lo!==205?5.6+rng()*.8:10.96+rng()*2.33)
   m.position.set(x,.018,lo+2+rng()*(hi-lo-4))
   shadow(m,1.35,.95);scene.add(m)
   peds.push({m,lo:lo+1,hi:hi-1,step:rng()*6,speed:(.67+.6*rng())*(rng()>.5?1:-1)})
 }
 for(let i=0;i<10;i++){
  const m=batch(makeCar([0xb73524,0xf0c24e,0xc2ced5,0x26537a,0xf0e7cc][i%5],1+i%3),true,false)
  const side=i%2?1:-1,dir=i%4>=2?1:-1
  m.position.set(side*58-dir*3,.015, -205+i*37)
  m.rotation.y=dir>0?pi:0
  shadow(m,3.5,6.4);scene.add(m);traffic.push({m,dir,speed:6+rng()*3,rolling:0})
 }
 let mode='home',yaw=0,pitch=.057,orbitCooldown=0,zoom=1,walkAngle=0,walkRate=0,phase=0,vy=0,jump=0,time=0
 let vehicle=false,speed=0,steer=0,wheel=0,heading=0,evening=false,racing=false,index=0,elapsed=0,startTimer=0
 let zone='',targetId=0,manual=false,completed=0,announced=-1
 const album={},data=storage('album')
 for(const id of [0,1,2,3])if(typeof data?.[id]==='string'&&/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(data[id]))album[id]=data[id]
 let best=Number(storage('ebikeRecord'))||0
 const pin=group(scene),gold=new T.MeshBasicMaterial({color:0xffb929,side:T.DoubleSide}),teal=new T.MeshBasicMaterial({color:0x28f5ca,side:T.DoubleSide})
 for(let i=0;i<2;i++){
  const circle=new T.Mesh(new T.RingGeometry(1.99+i*.38,2.14+i*.32,64),i?teal:gold)
  circle.rotation.x=-pi/2;circle.position.y=.076;pin.add(circle)
 }
 const ping=new T.Mesh(new T.CylinderGeometry(.74,.74,.032,5,1,true),new T.MeshBasicMaterial({transparent:true,opacity:.24,color:0x65ffdb,depthWrite:false,side:T.DoubleSide}))
 pin.add(ping);ping.position.y=.19
 const destination=()=>racing?race[index]:points[targetId]
 function choose(){
   completed=points.filter((v,i)=>album[i]).length
   if(manual)return
   const id=points.findIndex((v,i)=>!album[i]);targetId=id<0?3:id
 }
 choose()
 const active=()=>vehicle?car:p
 function nearPlace(){
   let best=-1,d=1e4
   for(let i=0;i<points.length;i++){
     const t=points[i],dd=dist(active().position,t)
     if(dd<=t.range&&dd<d){best=i;d=dd}
   }
   return best
 }
 function changeMode(v){mode=v;keys.clear();feedback('screen',v)}
 function pose(x,z,a=0){
   speed=0;vy=0;jump=0;walkRate=0;steer=0;bump=0;heading=a;yaw=a;pitch=.042;zoom=1;orbitCooldown=0
   car.position.set(x,.014,z);car.rotation.y=a;car.rider.visible=vehicle;car.drive(wheel,0,false,0,time)
   p.position.set(x-1.08*Math.cos(a),.016,z+1.08*Math.sin(a));p.rotation.y=walkAngle=a;p.visible=!vehicle
   p.pose(0,0)
 }
 function start(drive){
  zone='';vehicle=drive;racing=false;manual=false;choose()
  pose(drive?0:1.08,219);if(!drive)pitch=.005
  changeMode('play')
  feedback('toast',drive?'骑过拱极楼，从圆石球之间进入南大街':'靠近青色电动车按 E 上车，也可以直接步行')
 }
 function jumpNow(){if(!vehicle&&jump<.01&&vy===0)vy=5.45}
 function switchVehicle(){
   if(racing){feedback('toast','计时途中按 T 结束挑战');return}
   if(vehicle){
    if(Math.abs(speed)>.62){feedback('toast','先按住空格刹车，停稳后再下车');return}
    const {x,z}=car.position
    for(const [dx,dz] of [[-1.02,0],[1.02,0],[0,1.52],[0,-1.52]]){
      const px=x+Math.cos(heading)*dx+Math.sin(heading)*dz,pz=z-Math.sin(heading)*dx+Math.cos(heading)*dz
      if(wallHit(px,pz,.39))continue
      speed=0;steer=0;car.rider.visible=false;car.drive(wheel,0,false,0,time);p.visible=true;vehicle=false;p.position.set(px,.017,pz)
      p.rotation.y=walkAngle=heading;walkRate=0;vy=jump=0;pitch=.103
      feedback('sound','door');return
    }
    feedback('toast','旁边空间不足，挪动电动车再试')
   }else if(dist(p.position,car.position)<2.4){
    vehicle=true;p.visible=false;car.rider.visible=true;vy=jump=0;yaw=heading;pitch=.06;orbitCooldown=0;speed=0;feedback('sound','door')
   }else feedback('toast','靠近青色电动车再按 E，或按 R 返回车辆')
 }
 function wallHit(x,z,r){
  if(Math.abs(x)>72-r||Math.abs(z)>246-r)return true
  for(const b of w.walls){
   if(x<=b.l-r||x>=b.r+r||z<=b.t-r||z>=b.b+r)continue
   if(b.radius){if(Math.hypot(x-b.x,z-b.z)<r+b.radius)return b;continue}
   if((x-clamp(x,b.l,b.r))**2+(z-clamp(z,b.t,b.b))**2<r*r)return b
  }
  return null
 }
 // The scooter uses three overlapping tyre/body discs. Resolve a complete pose together, including rotation.
 const offsets=[-.54,0,.54], radius=.365, contact={x:0,z:0,depth:0}
 function deepest(x,z,angle){
   const sin=Math.sin(angle),cos=Math.cos(angle)
   let depth=0,nx=0,nz=0
   for(const d of offsets){
     const px=x+sin*d,pz=z+cos*d
     const bx=Math.abs(px)+radius-72,bz=Math.abs(pz)+radius-246
     if(bx>depth){nx=-Math.sign(px);nz=0;depth=bx}
     if(bz>depth){nx=0;nz=-Math.sign(pz);depth=bz}
     for(const b of w.walls){
       if(px<=b.l-radius||px>=b.r+radius||pz<=b.t-radius||pz>=b.b+radius)continue
       let dx=b.radius?px-b.x:px-clamp(px,b.l,b.r),dz=b.radius?pz-b.z:pz-clamp(pz,b.t,b.b)
       const len=Math.hypot(dx,dz),gap=radius+(b.radius||0)-len
       if(gap<=depth)continue
       if(len>1e-7){nx=dx/len;nz=dz/len;depth=gap}
       else{
         if(b.radius){nx=0;nz=1;depth=gap;continue}
         const out=Math.min(px-b.l,b.r-px,pz-b.t,b.b-pz)
         nx=out===px-b.l?-1:out===b.r-px?1:0
         nz=nx?0:out===pz-b.t?-1:1
         depth=radius+out
       }
     }
     if(!racing&&Math.abs(px)>49)for(const npc of traffic){
       const other=npc.m.position,dx=px-other.x,dz=pz-other.z
       const overlapX=1.33-Math.abs(dx),overlapZ=2.57-Math.abs(dz)
       if(overlapX<=depth||overlapZ<=depth)continue
       const sideways=overlapX<overlapZ
       nx=sideways?Math.sign(dx)||1:0;nz=sideways?0:Math.sign(dz)||1
       depth=Math.min(overlapX,overlapZ)
     }
   }
   contact.x=nx;contact.z=nz;contact.depth=depth
   return depth>1e-7
 }
 const solved={x:0,z:0,impact:0,hit:false}
 function solve(x,z,a,sign){
   let impact=0,hit=false
   for(let k=0;k<9;k++){
     if(!deepest(x,z,a)){
       Object.assign(solved,{x,z,impact,hit});return true
     }
     hit=true
     const {x:nx,z:nz,depth}=contact
     impact=Math.max(impact,sign*(nx*Math.sin(a)+nz*Math.cos(a)))
     // Remove inward travel only. A slight gap absorbs rounding and keeps the wheels free.
     x+=nx*(depth+.002);z+=nz*(depth+.002)
   }
   return false
 }
 function stepFoot(dt,throttle,turn){
  const running=keys.has('ShiftLeft')||keys.has('ShiftRight')
  const len=Math.hypot(throttle,turn)
  walkRate=ease(walkRate,Math.min(len,1),14,dt)
  const speed=running?6.8:3.55
  if(len>0){
    const angle=yaw+Math.atan2(turn,throttle)
    walkAngle+=wrap(angle-walkAngle)*(1-Math.exp(-18*dt))
    const delta=speed*dt*walkRate,dx=-Math.sin(angle)*delta,dz=-Math.cos(angle)*delta
    const pos=p.position
    function free(x,z){
      if(wallHit(x,z,.34))return false
      const ax=x-car.position.x,az=z-car.position.z
      return Math.abs(ax*Math.cos(heading)-az*Math.sin(heading))>.69||Math.abs(ax*Math.sin(heading)+az*Math.cos(heading))>1.23
    }
    if(free(pos.x+dx,pos.z))pos.x+=dx
    if(free(pos.x,pos.z+dz))pos.z+=dz
  }
  phase+=dt*(1+walkRate*(running?13.9:9.5));p.rotation.y=walkAngle
  vy-=14.6*dt;jump+=dt*vy
  if(jump<0){jump=vy=0}
  p.position.y=.017+jump;footShade.position.y=.048-jump
  p.pose(phase,walkRate,running,jump>.01)
 }
 let bump=0
 function drive(dt,throttle,turn){
  const brake=keys.has('Space')
  const resistance=(brake?7.5:.78)+.024*speed*speed
  if(throttle&&!brake)speed+=dt*throttle*(speed*throttle<-.01?6.8:throttle>0?3.75:2.5)
  if(!throttle||brake)speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-dt*resistance)
  else speed-=dt*.032*speed*Math.abs(speed)
  speed=clamp(speed,-2.3,maxSpeed)
  if(throttle>0&&throttle<1&&speed>maxSpeed*throttle)speed=ease(speed,maxSpeed*throttle,4,dt)
  steer=ease(steer,turn*(.585/(1+.245*Math.abs(speed))),turn?8.8:15,dt)
  let dyaw=speed*Math.tan(steer)*dt/1.21
  dyaw=clamp(dyaw,-2.45*dt,2.45*dt)
  const pos=car.position,a=heading+dyaw
  const x=pos.x-Math.sin(a)*speed*dt,z=pos.z-Math.cos(a)*speed*dt
  const motion=Math.sign(speed),incoming=Math.abs(speed)
  let nextAngle=a
  let ok=solve(x,z,a,motion)
  if(!ok){
    // No legal turn at a corner. Re-test both coordinates with the old orientation.
    nextAngle=heading
    ok=solve(pos.x-Math.sin(heading)*speed*dt,pos.z-Math.cos(heading)*speed*dt,heading,motion)
  }
  if(ok){
    const {x:cx,z:cz,impact,hit}=solved
    wheel+=((pos.x-cx)*Math.sin(nextAngle)+(pos.z-cz)*Math.cos(nextAngle))/.25
    pos.x=cx;pos.z=cz;heading=nextAngle
    if(hit&&impact>.02){
      const normalSpeed=incoming*impact
      if(normalSpeed>2.6&&bump<=0){
        bump=.44
        if(impact>.79)speed=-motion*Math.min(1.25,.16*normalSpeed)
        else speed*=1-.65*impact*impact
        feedback('sound','bump')
      }else if(impact>.97)speed=0
      else speed*=Math.exp(-2.2*impact*impact*dt)
    }
  }else{
    speed=0
    if(deepest(pos.x,pos.z,heading))rescue()
  }
  car.rotation.y=heading;car.drive(wheel,steer,brake||throttle*speed<0,speed,time)
  if(orbitCooldown<=0&&Math.abs(speed)>.25){
   yaw+=wrap(heading-yaw)*(1-Math.exp(-6.1*dt))
   pitch=ease(pitch,.104,2.4,dt)
  }
 }
 function updateNPC(dt){
  const near=active().position
  for(let a of peds){
    const {m}=a,d=dist(m.position,near)
    const side=m.position.x<0?-1:1
    const avoid=d<4?side*.12:0
    m.position.z+=a.speed*dt
    if(m.position.z<a.lo||m.position.z>a.hi)a.speed*=-1
    m.visible=d<(window.compactScene?43:78)
    if(m.visible){m.rotation.y=(a.speed>0?pi:0)+avoid;a.step+=dt*5*Math.abs(a.speed);m.pose(a.step,.67)}
  }
  for(let a of traffic){
   const {m}=a,d=dist(m.position,near)
   m.visible=d<(window.compactScene?89:138)&&!racing
   const blocked=[near,car.position].some(t=>Math.abs(m.position.x-t.x)<3.05&&(t.z-m.position.z)*a.dir>0&&Math.abs(m.position.z-t.z)<7.2)||
     traffic.some(b=>a!==b&&b.dir===a.dir&&Math.abs(b.m.position.x-m.position.x)<1.8&&(b.m.position.z-m.position.z)*a.dir>0&&Math.abs(b.m.position.z-m.position.z)<6.1)
   let dz=blocked?0:a.speed*dt
   m.position.z+=a.dir*dz;a.rolling+=dz/.347
   if(m.position.z>162||m.position.z< -234){
     const lane=m.position.x+6*a.dir
     if(![near,car.position,...traffic.filter(t=>t!==a).map(t=>t.m.position)].some(t=>Math.abs(t.x-lane)<3.4&&Math.abs(t.z-m.position.z)<7.2)){
       a.dir=-a.dir;m.rotation.y=a.dir>0?pi:0;m.position.x=lane
     }else m.position.z-=a.dir*dz
   }
   if(m.visible)m.drive(a.rolling,0,blocked)
  }
 }
 function beginRace(){
  vehicle=true;racing=true;index=0;elapsed=0;startTimer=3;pose(0,222);changeMode('play')
 }
 function abortRace(){racing=false;startTimer=0;feedback('toast','已回到自由漫游')}
 function rescue(){
  if(racing){
   const last=index===0?{x:0,z:222}:race[index-1],next=race[index]
   pose(last.x,last.z,Math.atan2(last.x-next.x,last.z-next.z))
   elapsed+=2;feedback('toast','返回上一处路标，计时 +2 秒')
  }else if(!vehicle){
   vehicle=true;p.visible=false;car.rider.visible=true;vy=jump=0;yaw=heading;pitch=.12;zoom=1;speed=0;orbitCooldown=0;feedback('toast','已回到电动车上')
  }else{
    const pos=car.position, island=w.island
    const dz=pos.z-island.z,ringDistance=Math.hypot(pos.x,dz)
    if(ringDistance<33){
      const angle=Math.atan2(pos.x,dz),r=(island.inner+island.outer)/2
      pose(r*Math.sin(angle),island.z+r*Math.cos(angle),angle-pi/2)
      feedback('toast','已回到鼓楼环岛，沿地面箭头骑行')
    }else{
      const x=Math.abs(pos.x)>36?Math.sign(pos.x)*58:0
      let z=clamp(pos.z,-225,229)
      if(x&&Math.abs(z-180)<12)z=z>180?197:165
      if(!x&&Math.abs(z-island.z)<29)z=island.z+Math.sign(dz||1)*31
      pose(x,z,Math.cos(heading)>0?0:pi)
      feedback('toast','电动车已回到路上')
    }
  }
 }
 function travel(i){
  racing=false;targetId=i;manual=true
  const t=points[i];pose(vehicle?0:1.08,t.z+(i===2?9:4))
  if(i===2){pitch=-.04;zoom=1.19}
  changeMode('play');feedback('toast',t.name+'  ·  按 F 拍明信片')
 }
 function savePhoto(i,url){
  album[i]=url;storage('album',album);manual=false;choose();feedback('sound','photo')
 }
 function update(dt){
   if(mode!=='play'&&mode!=='home')return
   time+=dt
   if(mode==='home'){car.drive(0,.13,false,0,time);updateNPC(dt);for(let a of peds)if(a.m.position.z>-145)a.m.visible=false;return}
   orbitCooldown-=dt;bump-=dt
   if(racing&&startTimer>0){
    const prior=Math.ceil(startTimer);startTimer-=dt
    if(Math.ceil(startTimer)!==prior)feedback('sound',startTimer<=0?'go':'tick')
    updateNPC(dt);return
   }
   const axis=(...k)=>Number(k.some(v=>keys.has(v)))
   const throttle=axis('KeyW','ArrowUp')-axis('KeyS','ArrowDown')||stick.y
   const turn=axis('KeyA','ArrowLeft')-axis('KeyD','ArrowRight')||stick.x
   if(keys.has('KeyJ')||keys.has('KeyL'))orbit((axis('KeyJ')-axis('KeyL'))*dt*2,0)
   if(vehicle)drive(dt,throttle,turn)
   else stepFoot(dt,keys.has('ShiftLeft')&&Math.hypot(stick.x,stick.y)>.04?stick.y:throttle,turn)
   updateNPC(dt)
   if(racing){
    elapsed+=dt
    if(dist(car.position,destination())<destination().range){
     index++;feedback('sound','go')
     if(index===race.length){
       const record=!best||elapsed<best
       if(record){best=elapsed;storage('ebikeRecord',best)}
       speed=0;racing=false;changeMode('finish');feedback('finish',record)
     }
    }
   }else{
     const pos=active().position
     const r=Math.hypot(pos.x-w.island.x,pos.z-w.island.z)
     if(r<28.6&&vehicle&&zone!=='island'){
       feedback('toast','鼓楼环岛 · 沿箭头绕行')
       zone='island'
     }else if(r>36&&zone==='island')zone=''
     const here=nearPlace()
     if(here!==announced&&here>=0&&!album[here])feedback('sound','tick')
     announced=here
   }
 }
 function orbit(dx,dy){yaw+=dx;pitch=clamp(pitch+dy,-.38,.88);orbitCooldown=2}
 function setView(shot){
  let [x,y,z,tx,ty,tz,fov]=shot
  camera.position.set(x,y,z);camera.fov=fov;camera.updateProjectionMatrix();camera.lookAt(tx,ty,tz)
 }
 function frame(){
  const pos=active().position
  if(mode!=='play'&&mode!=='home')return
  if(mode==='home'){
   const ad=Math.max(0,1.56-camera.aspect)
   if(camera.aspect<1.02){
    car.position.set(2.68,.014,-134.2)
    setView([2.05+.15*Math.sin(time*.25),1.52,-125.8,0,6.46,-172,68+8*ad])
   }else{
   car.position.set(2.84,.014,-132.78)
   setView([2.05+.34*Math.sin(time*.25),1.56,-125.8+Math.cos(time*.25)*.39,-14.6+ad*12,10.1,-172,52+ad*14])
   }
   pin.visible=false
  }else{
   let distance=(vehicle?4.47:4.22)*zoom
   const d=Math.cos(pitch)*distance,s=Math.sin(yaw),c=Math.cos(yaw)
   const start=1.55
   // Shorten the camera boom when a wall lies between the lens and the player.
   let scale=1
   for(let b of w.walls){
     if(b.h<2)continue
     const dx=s*d||1e-9,dz=c*d||1e-9
     const x1=(b.l-.24-pos.x)/dx,x2=(b.r+.24-pos.x)/dx,z1=(b.t-.24-pos.z)/dz,z2=(b.b+.24-pos.z)/dz
     const t1=Math.max(Math.min(x1,x2),Math.min(z1,z2),0),t2=Math.min(Math.max(x1,x2),Math.max(z1,z2),scale)
     if(t1<=t2)scale=Math.max(.06,t1-.035)
   }
   const camX=pos.x+s*d*scale,camZ=pos.z+c*d*scale
   let camY=Math.max(.52,start+Math.sin(pitch)*distance*scale+(vehicle ? .52 : .36)+jump*.52)
   for(let [,tz,tw,td] of w.towers)if(Math.abs(camZ-tz)<td/2+1.2&&Math.abs(camX)<tw/2+1)camY=Math.min(3.12,camY)
   camera.position.set(camX,camY,camZ)
   const aim=Math.min(.65,Math.max(0,-pitch*1.45))
   camera.lookAt(pos.x-s*.66,start+aim+jump*.49+(vehicle ? .15 : .14),pos.z-c*.66)
   camera.fov=(vehicle?62+Math.abs(speed)*.78:64)+Math.max(0,1.4-camera.aspect)*14
   camera.updateProjectionMatrix()
   const dest=destination(),distanceTo=dist(dest,pos)
   pin.visible=(racing||completed!==4)&&distanceTo>(racing?3:8)
   pin.position.set(dest.x,.01,dest.z);pin.scale.setScalar(racing?1.28:1)
   ping.position.y=.24+Math.sin(time*3)*.16
  }
  w.update(camera,pos)
 }
 function home(){
  mode='home';racing=false;vehicle=true;manual=false;choose()
  pose(2.84,-130.64,2.48)
  car.drive(0,.13,false,0,time)
  changeMode('home')
 }
 home()
 return {p,car,active,keys,stick,traffic,peds,album,destination,points,race,nearPlace,start,jumpNow,home,beginRace,abortRace,rescue,switchVehicle,travel,frame,update,savePhoto,changeMode,setView,orbit,pin,
   zoomBy(v){zoom=clamp(zoom+v,.69,1.55)},
   maxSpeed,get mode(){return mode},get driving(){return vehicle},get yaw(){return yaw},get speed(){return speed},
   get racing(){return racing},get index(){return index},get elapsed(){return elapsed},get best(){return best},get completed(){return completed},get startTimer(){return startTimer},
   get evening(){return evening},toggleLight(){evening=!evening;w.env.light(evening)}
 }
}
window.makePlay=makePlay
})()
