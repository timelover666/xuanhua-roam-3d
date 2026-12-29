;(()=>{
const T=THREE,{group,box,batch,texture,clamp}=G,pi=Math.PI
const C=XuanhuaCity,L=C.L
const {home:HOME,points,race}=C.route
const maxSpeed=50/3.6
const SUBSTEP_MAX=.15 // metres per collision substep at 50 km/h (1/75 s frame = .185 m -> 2 steps)
const WHEELIE_MAX=.20,WHEELIE_UP=7.5,WHEELIE_DOWN=13 // visual front-wheel lift at the 50 km/h cap (radians; pivot = rear axle)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const ease=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
function storage(key,data){try{if(data!==undefined)localStorage.setItem('xhdrive1.'+key,JSON.stringify(data));else return JSON.parse(localStorage.getItem('xhdrive1.'+key))}catch{}}
function makePlay(scene,w,camera,feedback){
 const rng=G.rand(39),traffic=[],keys=new Set()
 const stick={x:0,y:0}
 // User GLB hero/e-bike when embedded; otherwise retain the original procedural models.
 const XM=(window.XHCustomModels&&window.XHCustomModels.isAvailable())?window.XHCustomModels:null
 const p=(XM&&XM.tryMakeCharacter())||batch(makePerson(0),true),car=(XM&&XM.tryMakeEBike())||makeEBike()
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
 const npcBikes=makeNPCBikes(scene,w)
 // Dynamic player-vehicle reference for crowd/npc-bikes: on foot it is the player's
 // own scooter (legacy obstacle), when riding it is the actual current vehicle.
 const playerRef={position:new T.Vector3(),rotation:{y:0},kind:'scooter'}
 const fleet=makeVehicleFleet(scene,w,npcBikes,traffic)
 const ownRide={own:true,kind:'scooter',model:car,name:'九号电动车'}
 let ride=null // current ride when vehicle=true; null on foot
 const crowd=makeCrowd(scene,w,playerRef,p,traffic,wallHit,shadow,rng,npcBikes,fleet),peds=crowd.peds
 npcBikes.bind(crowd,playerRef,p)
 fleet.bind(crowd,p,playerRef)
 function curModel(){return vehicle?(ride?ride.model:car):p}
 function curRide(){return vehicle?(ride||ownRide):null}
 function syncRef(){
  if(vehicle){const m=(ride||ownRide).model;playerRef.position.set(m.position.x,0,m.position.z);playerRef.rotation.y=m.rotation.y;playerRef.kind=(ride&&ride.kind==='car')?'car':(m===car?'scooter':'scooter')}
  else{playerRef.position.set(car.position.x,0,car.position.z);playerRef.rotation.y=car.rotation.y;playerRef.kind='scooter'}
 }
 // Phase 1: the old 10-car loop belonged to the retired grid. The full-city vehicle
 // flow is left for a later approved stage, so trafficNear() now sees an empty list.
 let mode='home',yaw=0,pitch=.057,orbitCooldown=0,zoom=1,walkAngle=0,walkRate=0,phase=0,vy=0,jump=0,time=0
 let vehicle=false,speed=0,steer=0,wheel=0,heading=0,evening=false,racing=false,index=0,elapsed=0,startTimer=0,wheelie=0,wheelieCool=0
 const motionStat={substeps:1,step:0,dist:0,turn:0}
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
 const active=()=>vehicle?(ride?ride.model:car):p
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
  speed=0;vy=0;jump=0;walkRate=0;steer=0;bump=0;autoBrake=0;reaction=0;heading=a;yaw=a;pitch=.042;zoom=1;orbitCooldown=0;wheelie=0;wheelieCool=0
  if(vehicle){
   const r=ride||ownRide,m=r.model
   if(r.own){
    car.position.set(x,.014,z);car.rotation.y=a;car.rider.visible=true;car.drive(wheel,0,false,0,time,0)
    p.position.set(x-1.08*Math.cos(a),.016,z+1.08*Math.sin(a));p.rotation.y=walkAngle=a;p.visible=false;p.pose(0,0)
   }else{
    m.position.set(x,r.kind==='car'?.014:.026,z);m.rotation.y=a
    p.position.set(x-1.08*Math.cos(a),.016,z+1.08*Math.sin(a));p.visible=false
   }
  }else{
   car.position.set(x,.014,z);car.rotation.y=a;car.rider.visible=false;car.drive(wheel,0,false,0,time,0)
   p.position.set(x-1.08*Math.cos(a),.016,z+1.08*Math.sin(a));p.rotation.y=walkAngle=a;p.visible=true
   p.pose(0,0)
  }
  syncRef()
 }
 function start(drive){
  zone='';racing=false;manual=false;choose()
  if(fleet.current)fleet.release(fleet.current)
  vehicle=!!drive;ride=vehicle?ownRide:null
  pose(drive?HOME.x:HOME.x+1.08,HOME.z,0);if(!drive)pitch=.005
  changeMode('play')
  feedback('toast',drive?'骑过拱极楼，从圆石球之间进入南大街':'靠近车辆按 E 上车，也可以直接步行')
 }
 function jumpNow(){if(!vehicle&&jump<.01&&vy===0)vy=5.45}
 function vehicleHint(){
  if(mode!=='play'||racing)return null
  if(vehicle){
   const cur=ride||ownRide
   const otherKind=fleet.candidates(cur.model.position,2.9).some(o=>o.v.kind!==cur.kind)
   if(Math.abs(speed)<=.62&&(otherKind||(!cur.own&&dist(car.position,cur.model.position)<=2.9)))return {label:'换车'}
   return {label:'下车'}
  }
  const dOwn=dist(p.position,car.position),cands=fleet.candidates(p.position,3.5)
  if(dOwn<2.4||cands.length)return {label:'上车'}
  return null
 }
 function switchVehicle(){
   if(racing){feedback('toast','计时途中按 T 结束挑战');return}
   if(vehicle){
    const cur=ride||ownRide,isCar=cur.kind==='car',m=cur.model
    if(Math.abs(speed)>.62){feedback('toast','先按住空格刹车，停稳后再下车或换车');return}
    // direct switch: stand still next to another available vehicle
    const nearOther=fleet.candidates(m.position,2.9).filter(o=>o.v.kind!==cur.kind)
    const ownSwap=!cur.own&&dist(car.position,m.position)<=2.9
    if(nearOther.length||ownSwap){
      const ownNearest=ownSwap&&(!nearOther.length||dist(car.position,m.position)<=nearOther[0].d)
      if(ownNearest){
       fleet.release(cur)
       ride=ownRide;vehicle=true;p.visible=false;car.rider.visible=true;speed=0;steer=0;heading=yaw=car.rotation.y;wheelie=0;wheelieCool=0;wheel=0;vy=jump=0;orbitCooldown=0;zoom=1;pitch=.06
       feedback('sound','door');feedback('toast','已换乘：九号电动车 · WASD 骑行 / 空格刹车 / E 下车');syncRef();return
      }
      const target=nearOther[0].v
      if(cur.own){car.rider.visible=false;car.drive(wheel,0,false,0,time,0)}
      else fleet.release(cur)
      if(cur.own&&fleet.current)fleet.release(fleet.current)
      if(!fleet.mount(target)){feedback('toast','这辆车暂时不能换乘');return}
      ride=target;vehicle=true;p.visible=false;speed=0;steer=0;heading=target.model.rotation.y;yaw=heading;wheelie=0;wheelieCool=0;wheel=0;vy=jump=0;orbitCooldown=0;zoom=target.kind==='car'?1.08:1
      feedback('sound','door');feedback('toast','已换乘：'+(target.kind==='car'?target.name:'电动车')+' · '+(target.kind==='car'?'WASD 驾驶 / 空格刹车':'WASD 骑行 / 空格刹车')+' / E 下车')
      syncRef();return
    }
    // safe dismount: try both sides then front/rear, outside walls, peds, bikes and other vehicles
    const {x,z}=m.position,spots=isCar?[[1.72,0],[-1.72,0],[0,3.05],[0,-3.05],[1.35,1.2],[-1.35,1.2],[1.35,-1.2],[-1.35,-1.2]]:[[-1.02,0],[1.02,0],[0,1.52],[0,-1.52]]
    for(const [dx,dz] of spots){
      const px=x+Math.cos(heading)*dx+Math.sin(heading)*dz,pz=z-Math.sin(heading)*dx+Math.cos(heading)*dz
      if(wallHit(px,pz,.39)||crowd.obstructed(px,pz,.42)||crowd.trafficNear(px,pz,.39))continue
      speed=0;steer=0;wheelie=0;wheelieCool=0
      if(cur.own){car.rider.visible=false;car.drive(wheel,0,false,0,time,0)}
      else fleet.release(cur)
      vehicle=false;ride=null;p.visible=true;p.position.set(px,.017,pz)
      p.rotation.y=walkAngle=heading;walkRate=0;vy=jump=0;pitch=.103
      feedback('sound','door');syncRef();return
    }
    feedback('toast','旁边空间不足，挪动车辆再试');return
   }
   // on foot: nearest available (own scooter included) within interaction range
   const cands=fleet.candidates(p.position,3.5)
   const dOwn=dist(p.position,car.position),ownOK=dOwn<2.4
   if(ownOK&&(!cands.length||dOwn<=cands[0].d)){
     vehicle=true;ride=ownRide;p.visible=false;car.rider.visible=true;vy=jump=0;yaw=heading=car.rotation.y;pitch=.06;orbitCooldown=0;speed=0;wheelie=0;wheelieCool=0;wheel=0
     feedback('sound','door');feedback('toast','九号电动车 · WASD 骑行 / 空格刹车 / E 下车');syncRef();return
   }
   if(cands.length){
     const target=cands[0].v
     if(!fleet.mount(target)){feedback('toast','这辆车还没停稳或暂时不能上车');return}
     vehicle=true;ride=target;p.visible=false;speed=0;steer=0;heading=target.model.rotation.y;yaw=heading;wheelie=0;wheelieCool=0;wheel=0;vy=jump=0;orbitCooldown=0;pitch=.06;zoom=target.kind==='car'?1.08:1
     feedback('sound','door');feedback('toast','已上车：'+(target.kind==='car'?target.name:'电动车')+' · '+(target.kind==='car'?'WASD 驾驶 / 空格刹车':'WASD 骑行 / 空格刹车')+' / E 下车或换车')
     syncRef();return
   }
   feedback('toast','靠近车辆再按 E 上车');return
 }
 function clearSpot(x,z,a){
  const cfg=(ride&&ride.kind==='car')?{offs:-1.25,rad:1.0}:{offs:-.54,rad:.365}
  const B=w.bounds
  for(const d of [cfg.offs,0,-cfg.offs]){
   const px=x+Math.sin(a)*d,pz=z+Math.cos(a)*d
   if(C.outOfBounds(px,pz,cfg.rad,B))return false
   for(const b of w.nearWalls(px,pz,cfg.rad)){
    if(C.penetrate(px,pz,cfg.rad,b))return false
   }
  }
  return true
 }
 function wallHit(x,z,r){return w.wallHit(x,z,r)}
 // Three overlapping discs: scooter (all 34 bikes + own Ninebot) or a wider car body.
 // Resolve a complete pose together, including rotation; fleet vehicles are always solid.
 const contact={x:0,z:0,depth:0,person:null}
 function bodyCfg(){
  if(ride&&ride.kind==='car')return {offsets:[-1.25,0,1.25],radius:1.0,contactR:1.05}
  return {offsets:[-.54,0,.54],radius:.365,contactR:.455}
 }
 function deepest(x,z,angle){
   const cfg=bodyCfg(),sin=Math.sin(angle),cos=Math.cos(angle),r=cfg.radius
   let depth=0,nx=0,nz=0
   const B=w.bounds
   for(const d of cfg.offsets){
     const px=x+sin*d,pz=z+cos*d
     if(px-r<B.minX&&B.minX-(px-r)>depth){nx=1;nz=0;depth=B.minX-(px-r)}
     if(px+r>B.maxX&&px+r-B.maxX>depth){nx=-1;nz=0;depth=px+r-B.maxX}
     if(pz-r<B.minZ&&B.minZ-(pz-r)>depth){nx=0;nz=1;depth=B.minZ-(pz-r)}
     if(pz+r>B.maxZ&&pz+r-B.maxZ>depth){nx=0;nz=-1;depth=pz+r-B.maxZ}
     for(const b of w.nearWalls(px,pz,r)){
       const p=C.penetrate(px,pz,r,b)
       if(p&&p.depth>depth){nx=p.nx;nz=p.nz;depth=p.depth}
     }
   }
   contact.x=nx;contact.z=nz;contact.depth=depth;contact.person=null
   // NPC e-bike capsules (parked + moving, skipping a taken/mounted one) are solid.
   for(const d of cfg.offsets)npcBikes.contactDisc(x+sin*d,z+cos*d,r,contact)
   // Other interactive fleet vehicles (rack scooters, parked/moving cars, taken NPC bikes).
   for(const d of cfg.offsets)fleet.contactDisc(x+sin*d,z+cos*d,r,contact,ride)
   // Account for handlebars and shoulders at pedestrian height.
   for(const d of cfg.offsets)crowd.contact(x+sin*d,z+cos*d,cfg.contactR,contact)
   return contact.depth>1e-7
 }
 const solved={x:0,z:0,impact:0,hit:false}
 function solve(x,z,a,sign){
   let impact=0,hit=false,person=null,normal=0,ax=0,az=0
   for(let k=0;k<9;k++){
     if(!deepest(x,z,a)){
       Object.assign(solved,{x,z,impact,hit,person,normal,ax,az});return true
     }
     hit=true
     const {x:nx,z:nz,depth}=contact
     const closing=sign*(nx*Math.sin(a)+nz*Math.cos(a))
     if(contact.person&&closing>normal){
       person=contact.person;normal=closing;ax=nx;az=nz
     }
     impact=Math.max(impact,closing)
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
      return !wallHit(x,z,.34)&&!crowd.obstructed(x,z,.38)&&!crowd.bikeNear(x,z,.36,heading)&&!crowd.trafficNear(x,z,.38)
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
 let bump=0,autoBrake=0,reaction=0,shoulder=1,restrictCool=0
 function drive(dt,throttle,turn){
  const own=!!(ride&&ride.own),isCar=!!(ride&&ride.kind==='car'),model=own?car:(ride?ride.model:car)
  const lim=own?maxSpeed:(isCar?11.6:6.9)
  const brake=keys.has('Space')||(autoBrake>0&&throttle>=0)
  let collided=false,restricted=false
  const resistance=(brake?(isCar?9.2:7.5):(isCar?.62:.78))+.024*speed*speed
  if(throttle&&!brake)speed+=dt*throttle*(speed*throttle<-.01?(isCar?6.4:6.8):throttle>0?(isCar?4.4:3.75):(isCar?3.0:2.5))
  if(!throttle||brake)speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-dt*resistance)
  // 50 km/h: forward drag .014 lets the own Ninebot actually reach its cap; cars use a separate drag.
  else speed-=dt*(speed>=0?(own?.014:.018):.032)*speed*Math.abs(speed)
  speed=clamp(speed,-(own?2.3:isCar?3.4:2.2),lim)
  if(throttle>0&&throttle<1&&speed>lim*throttle)speed=ease(speed,lim*throttle,4,dt)
  steer=ease(steer,turn*(isCar?.515/(1+.095*Math.abs(speed)):(.585/(1+.245*Math.abs(speed)))),turn?8.8:15,dt)
  // Integrate in collision substeps <= .15 m so 50 km/h never tunnels through the
  // three-disc collider. Cars use a 2.55 m wheelbase and wider three-disc body.
  const wheelbase=isCar?2.55:1.21,maxYaw=isCar?1.75:2.45
  const startSpeed=speed,totalDyaw=clamp(startSpeed*Math.tan(steer)*dt/wheelbase,-maxYaw*dt,maxYaw*dt),dist=Math.abs(startSpeed)*dt
  const steps=Math.max(1,Math.ceil(dist/SUBSTEP_MAX))
  motionStat.substeps=steps;motionStat.step=dist/steps;motionStat.dist=dist;motionStat.turn=totalDyaw;motionStat.turnStep=totalDyaw/steps
  let curAngle=heading,curSpeed=speed
  for(let i=0;i<steps;i++){
   curSpeed=speed
   if(Math.abs(curSpeed)<1e-4)break
   const hdt=dt/steps,stepDyaw=totalDyaw/steps,midAngle=curAngle+stepDyaw*.5,targetAngle=curAngle+stepDyaw
   const motion=Math.sign(curSpeed),incoming=Math.abs(curSpeed),pos=model.position
   let nextAngle=targetAngle
   const candX=pos.x-Math.sin(midAngle)*curSpeed*hdt,candZ=pos.z-Math.cos(midAngle)*curSpeed*hdt
   // Cars are not allowed into the Nandajie pedestrian stretch (bikes/walkers/race unaffected).
   if(isCar&&fleet.carRestricted(candX,candZ)){restricted=true;collided=true;speed=0;break}
   let ok=solve(candX,candZ,nextAngle,motion)
   if(!ok){ // no legal turn: slide straight on the current heading, as before
    nextAngle=curAngle
    ok=solve(pos.x-Math.sin(curAngle)*curSpeed*hdt,pos.z-Math.cos(curAngle)*curSpeed*hdt,curAngle,motion)
   }
   if(!ok){
    collided=true;speed=0
    if(deepest(pos.x,pos.z,heading))rescue()
    break
   }
   const {x:cx,z:cz,impact,hit,person,normal,ax,az}=solved
   wheel+=((pos.x-cx)*Math.sin(nextAngle)+(pos.z-cz)*Math.cos(nextAngle))/(own?(car.wheelRadius||.25):(isCar?.32:.22))
   pos.x=cx;pos.z=cz;heading=nextAngle;curAngle=nextAngle
   if(person&&normal>.025){
    collided=true
    const heavy=incoming*normal>=2.0
    if(heavy&&crowd.knock(person,ax,az,heading,racing)){
     autoBrake=.52;speed=0;bump=.45
     if(motion>0&&orbitCooldown<=0){
      reaction=4.1
      shoulder=(ax*Math.cos(heading)-az*Math.sin(heading))>0?-1:1
     }
     feedback('sound','bump')
     feedback('toast','已紧急刹车，请避让行人')
    }else if(normal>.54||person.fall)speed=0
    else speed*=Math.max(.12,1-normal)
    break
   }else if(hit&&impact>.02){
    collided=true
    const normalSpeed=incoming*impact
    if(normalSpeed>2.6&&bump<=0){
     bump=.44
     if(impact>.79)speed=-motion*Math.min(1.25,.16*normalSpeed)
     else speed*=1-.65*impact*impact
     feedback('sound','bump')
    }else if(impact>.97)speed=0
    else speed*=Math.exp(-2.2*impact*impact*dt)
    break
   }
  }
  if(restricted&&restrictCool<=0){feedback('toast','南大街步行区 · 汽车禁止驶入，请绕行其他道路');restrictCool=1.8}
  // 50 km/h wheelie: only the user's own Ninebot; cars and other bikes keep all wheels down.
  if(collided)wheelieCool=.8
  wheelieCool=Math.max(0,wheelieCool-dt)
  const wantWheelie=own&&!collided&&wheelieCool<=0&&!brake&&throttle>.55&&speed>=maxSpeed-.02
  wheelie=ease(wheelie,wantWheelie?WHEELIE_MAX:0,wantWheelie?WHEELIE_UP:WHEELIE_DOWN,dt)
  if(!wantWheelie&&wheelie<.0008)wheelie=0
  model.rotation.y=heading
  if(own)car.drive(wheel,steer,brake||autoBrake>0||throttle*speed<0,speed,time,wheelie)
  if(orbitCooldown<=0&&Math.abs(speed)>.25){
   yaw+=wrap(heading-yaw)*(1-Math.exp(-(isCar?4.6:6.1)*dt))
   pitch=ease(pitch,isCar?.118:.104,2.4,dt)
  }
 }
 function updateNPC(dt){
  syncRef()
  const near=active().position
  crowd.update(dt,near,vehicle,heading,racing)
  npcBikes.update(dt)
  fleet.update(dt,{near,onFoot:!vehicle,riding:ride&&!ride.own?ride:null,racing,heading})
 }
 function beginRace(){
  if(fleet.current)fleet.release(fleet.current)
  ride=ownRide;vehicle=true;racing=true;index=0;elapsed=0;startTimer=3;pose(HOME.x,HOME.z,0);changeMode('play')
 }
 function abortRace(){racing=false;startTimer=0;feedback('toast','已回到自由漫游')}
 function rescue(){
  if(racing){
   const last=index===0?{x:HOME.x,z:HOME.z}:race[index-1],next=race[index]
   pose(last.x,last.z,Math.atan2(last.x-next.x,last.z-next.z))
   elapsed+=2;feedback('toast','返回上一处路标，计时 +2 秒')
  }else if(!vehicle){
   vehicle=true;ride=ownRide;p.visible=false;car.rider.visible=true;vy=jump=0;yaw=heading=car.rotation.y;pitch=.12;zoom=1;speed=0;orbitCooldown=0;syncRef();feedback('toast','已回到电动车上')
  }else{
   const pos=(ride||ownRide).model.position,isl=w.island
   if(isl.norm(pos.x,pos.z)<1.55){
    const a=Math.atan2((pos.z-isl.z)/isl.ry,(pos.x-isl.x)/isl.rx),rx=isl.rx*1.13,ry=isl.ry*1.13
    const x=isl.x+Math.cos(a)*rx,z=isl.z+Math.sin(a)*ry
    pose(x,z,Math.atan2(Math.sin(a)*rx,-Math.cos(a)*ry))
    feedback('toast','已回到鼓楼环岛，沿地面箭头骑行')
   }else{
    const nr=w.nearestRoad(pos.x,pos.z,900)
    let placed=false
    if(nr){
     const e=nr.edge,yaw=Math.atan2(-(e.bx-e.ax),-(e.bz-e.az))
     for(const a of [yaw,yaw+Math.PI]){
      for(let k=0;k<=12&&!placed;k++){
       const t=k/12,x=e.ax+(e.bx-e.ax)*t,z=e.az+(e.bz-e.az)*t
       if(clearSpot(x,z,a)){pose(x,z,a);placed=true}
      }
      if(placed)break
     }
    }
    if(placed)feedback('toast',(ride&&!ride.own)?'车辆已回到附近道路':'电动车已回到附近道路')
    else{pose(HOME.x,HOME.z,0);feedback('toast','电动车已回到南门')}
   }
  }
 }
 function travel(i){
  const t0=points[i]
  if(ride&&ride.kind==='car'&&fleet.carRestricted(t0.x,t0.z)){feedback('toast','南大街步行区 · 汽车禁入，请换乘两轮车或步行前往');return}
  racing=false;targetId=i;manual=true
  const t=points[i],a=t.at||{x:t.x,z:t.z+4,yaw:0}
  pose(a.x+(vehicle?0:1.08),a.z,a.yaw||0)
  if(i===2){pitch=-.04;zoom=1.19}
  changeMode('play');feedback('toast',t.name+'  ·  按 F 拍明信片')
 }
 function savePhoto(i,url){
  album[i]=url;storage('album',album);manual=false;choose();feedback('sound','photo')
 }
 function update(dt){
   if(mode!=='play'&&mode!=='home')return
   time+=dt
   if(mode==='home'){car.drive(0,.13,false,0,time,0);updateNPC(dt);return}
   orbitCooldown-=dt;bump-=dt;autoBrake-=dt;restrictCool=Math.max(0,restrictCool-dt);reaction=Math.max(0,reaction-dt)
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
    if(dist(active().position,destination())<destination().range){
     index++;feedback('sound','go')
     if(index===race.length){
       const record=!best||elapsed<best
       if(record){best=elapsed;storage('ebikeRecord',best)}
       speed=0;racing=false;changeMode('finish');feedback('finish',record)
     }
    }
   }else{
     const pos=active().position
     const ringN=w.island.norm(pos.x,pos.z)
     if(ringN<1.5&&vehicle&&zone!=='island'){
       feedback('toast','鼓楼环岛 · 沿清远路环岛绕行')
       zone='island'
     }else if(ringN>1.85&&zone==='island')zone=''
     const here=nearPlace()
     if(here!==announced&&here>=0&&!album[here])feedback('sound','tick')
     announced=here
   }
 }
 function orbit(dx,dy){reaction=0;yaw+=dx;pitch=clamp(pitch+dy,-.38,.88);orbitCooldown=2}
 function setView(shot){
  let [x,y,z,tx,ty,tz,fov]=shot
  camera.position.set(x,y,z);camera.fov=fov;camera.updateProjectionMatrix();camera.lookAt(tx,ty,tz)
 }
 function frame(){
  const pos=active().position
  if(mode!=='play'&&mode!=='home')return
  if(mode==='home'){
   const ad=Math.max(0,1.56-camera.aspect)
   car.position.set(HOME.x,.014,HOME.z+6);car.rotation.y=0
   if(camera.aspect<1.02){
    setView([HOME.x+.35+.12*Math.sin(time*.25),3.4,HOME.z+32,HOME.x,13,HOME.z-7,69+8*ad])
   }else{
    setView([HOME.x+5.2+.3*Math.sin(time*.25),5.7,HOME.z+31+Math.cos(time*.25)*.3,HOME.x-1.2,12.6,HOME.z-6,53+ad*13])
   }
   pin.visible=false
  }else{
   // Briefly look over the rider’s shoulder so the collision is visible.
   const blend=clamp(Math.min((4.1-reaction)/.38,reaction/.65),0,1)
   const focus=blend*blend*(3-2*blend)
   const inCar=!!(ride&&ride.kind==='car')
   const angle=yaw+shoulder*.45*focus,tilt=pitch+(.56-pitch)*focus
   let distance=(inCar?6.25:vehicle?4.47:4.22)*zoom
   const d=Math.cos(tilt)*distance,s=Math.sin(angle),c=Math.cos(angle)
   const start=inCar?1.9:1.55
   // Shorten the camera boom when a wall lies between the lens and the player.
   let scale=1
   for(const b of w.nearWalls(pos.x,pos.z,12)){
     if(b.h<2)continue
     const dx=s*d||1e-9,dz=c*d||1e-9
     const x1=(b.l-.24-pos.x)/dx,x2=(b.r+.24-pos.x)/dx,z1=(b.t-.24-pos.z)/dz,z2=(b.b+.24-pos.z)/dz
     const t1=Math.max(Math.min(x1,x2),Math.min(z1,z2),0),t2=Math.min(Math.max(x1,x2),Math.max(z1,z2),scale)
     if(t1<=t2)scale=Math.max(.06,t1-.035)
   }
   const camX=pos.x+s*d*scale,camZ=pos.z+c*d*scale
   let camY=Math.max(.52,start+Math.sin(tilt)*distance*scale+(inCar ? .78 : vehicle ? .52 : .36)+jump*.52)
   for(const t of w.towers)if(Math.abs(camZ-t.z)<t.halfD+1.2&&Math.abs(camX-t.x)<t.halfW+1)camY=Math.min(3.12,camY)
   camera.position.set(camX,camY,camZ)
   const aim=Math.min(.65,Math.max(0,-tilt*1.45))-.57*focus
   camera.lookAt(pos.x-s*.66,start+aim+jump*.49+(vehicle ? .15 : .14),pos.z-c*.66)
   camera.fov=(inCar?58+Math.abs(speed)*.55:vehicle?62+Math.abs(speed)*.78:64)+Math.max(0,1.4-camera.aspect)*14
   camera.updateProjectionMatrix()
   const dest=destination(),distanceTo=dist(dest,pos)
   pin.visible=(racing||completed!==4)&&distanceTo>(racing?3:8)
   pin.position.set(dest.x,.01,dest.z);pin.scale.setScalar(racing?1.28:1)
   ping.position.y=.24+Math.sin(time*3)*.16
  }
  w.update(camera,pos)
 }
 function getFootPose(){
  return {x:p.position.x,y:p.position.y,z:p.position.z,rot:p.rotation.y,yaw,pitch,zoom}
 }
 // Shopping interior hand-off: keep the exact overworld spot and camera feel.
 function setFootPose(v){
  if(!v)return
  if(fleet.current)fleet.release(fleet.current)
  vehicle=false;ride=null;p.visible=true;car.rider.visible=false
  speed=0;steer=0;vy=0;jump=0;walkRate=0;heading=v.yaw;yaw=v.yaw;walkAngle=v.rot;wheelie=0;wheelieCool=0
  pitch=v.pitch;zoom=v.zoom;orbitCooldown=0
  p.position.set(v.x,v.y||.017,v.z);p.rotation.y=v.rot;p.pose(0,0)
  footShade.position.y=.048
 }
 function home(){
  mode='home';racing=false;manual=false;choose()
  if(fleet.current)fleet.release(fleet.current)
  ride=ownRide;vehicle=true
  pose(HOME.x,HOME.z+6,0)
  car.drive(0,.13,false,0,time,0)
  changeMode('home')
 }
 home()
 return {p,car,active,keys,stick,traffic,peds,npcBikes,crowd,fleet,vehicleHint,album,destination,points,race,nearPlace,start,jumpNow,home,beginRace,abortRace,rescue,switchVehicle,travel,frame,update,savePhoto,changeMode,setView,orbit,pin,getFootPose,setFootPose,motionStat,
   zoomBy(v){zoom=clamp(zoom+v,.69,1.55)},
   maxSpeed,get mode(){return mode},get driving(){return vehicle},get yaw(){return yaw},get speed(){return speed},get wheelie(){return wheelie},get wheelieMax(){return WHEELIE_MAX},get wheel(){return wheel},
   get racing(){return racing},get index(){return index},get elapsed(){return elapsed},get best(){return best},get completed(){return completed},get startTimer(){return startTimer},
   get evening(){return evening},toggleLight(){evening=!evening;w.env.light(evening)},
   get ride(){return ride},get rideKind(){return vehicle?(ride&&ride.kind||'scooter'):'foot'},get rideName(){return vehicle?((ride||ownRide).name||'九号电动车'):''}
 }
}
window.makePlay=makePlay
})()
