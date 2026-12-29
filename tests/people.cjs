const assert=require('node:assert/strict')
require('./collision.cjs')(async page=>{
 const r=await page.evaluate(()=>{
   const g=test.game,w=test.w,H=XuanhuaCity.route.home
   const walker=g.peds.find(a=>!a.idle),local=g.peds.find(a=>a.idle)
   if(!walker||!local)throw Error('Both walkers and stationary residents must be interactive')
   function place(a,x,z,speed=0){
     a.m.position.x=x;a.m.position.z=z;a.m.visible=true
     a.lo=H.z-60;a.hi=H.z+10;a.speed=speed
   }
   const pos=walker.m.position
   const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
   // Pedestrian collision happens on the real gate plaza / 南大街 centre lane.
   g.start(false);poseMe(H.x+1.08,H.z,0);place(walker,H.x,H.z-3.2)
   const walkerZ=H.z-3.2
   let footGap=Infinity,footFall=false
   advance(130,'W',()=>{
     footGap=Math.min(footGap,dist(g.p.position,pos))
     footFall ||= !!walker.fall
   })
   const footStop=g.p.position.z
   g.start(true);poseMe(H.x,H.z,0)
   // Block the normal left-hand dismount point. Another side is open.
   place(walker,H.x-1.02,H.z)
   g.switchVehicle()
   const dismounted=!g.driving,exitGap=dist(g.p.position,pos)
   g.switchVehicle()
   const remounted=g.driving
   // A slight forward thumb-stick input must stop short without a knockdown.
   poseMe(H.x,H.z,0);place(walker,H.x,H.z-2)
   g.stick.y=.1
   let slowGap=Infinity,slowFall=false
   advance(210,'',()=>{
     slowGap=Math.min(slowGap,g.car.position.z-pos.z)
     slowFall ||= !!walker.fall
   })
   g.stick.y=0
   const slowTravel=H.z-g.car.position.z
   function crash(a,pace){
     poseMe(H.x,H.z-20,0);place(a,H.x,H.z-34,pace)
     let peak=0,frames=0
     while(!a.fall&&frames++<350){
       peak=Math.max(peak,g.speed)
       advance(1,'W')
     }
     if(!a.fall)throw Error((a.idle?'Resident':'Walker')+' did not react to frontal impact')
     const direction=a.fall.dz
     const after=Math.abs(g.speed)
     advance(45,'W')
     const clock=a.fall?.time
     g.changeMode('pause');advance(90)
     const frozen=clock>0&&a.fall?.time===clock
     g.changeMode('play')
     let minGap=g.car.position.z-a.m.position.z
     advance(100,'W',()=>{minGap=Math.min(minGap,g.car.position.z-a.m.position.z)})
     const stillDown=!!a.fall&&a.fall.time>clock
     // Move out of the way before checking autonomous recovery.
     poseMe(H.x,H.z+10,0)
     advance(225)
     const up=!a.fall
     const last=a.m.position.clone()
     advance(100)
     return {peak,after,direction,frozen,minGap,stillDown,up,moved:dist(last,a.m.position)}
   }
   const moving=crash(walker,-.85)
   place(walker,H.x+3.2,H.z+2)
   const resident=crash(local,0)
   return {footGap,footStop,walkerZ,homeZ:H.z,footFall,dismounted,exitGap,remounted,slowGap,slowFall,slowTravel,moving,resident}
 })
 console.log('Pedestrian contact and recovery',r)
 assert(r.footGap>.51&&r.footStop>r.walkerZ&&r.footStop<r.homeZ&&!r.footFall,'walk-through or fall on foot')
 assert(r.dismounted&&r.exitGap>.55&&r.remounted,'dismount overlapping a pedestrian')
 assert(r.slowTravel>.2&&r.slowGap>1&&!r.slowFall,'low-speed contact')
 for(const event of [r.moving,r.resident]){
   assert(event.peak>4&&event.after<event.peak*.8,'scooter should slow on impact')
   assert(event.direction<-.35,'fall should follow impact direction')
   assert(event.frozen&&event.stillDown&&event.up,'pause or recovery timing')
   assert(event.minGap>.95,'rode through a fallen person')
 }
 assert(r.moving.moved>.25,'walker failed to resume walking')
})
