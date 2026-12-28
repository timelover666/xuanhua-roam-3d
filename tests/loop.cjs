const assert=require('node:assert/strict')
require('./collision.cjs')(async page=>{
 const report=await page.evaluate(()=>{
   const {game:g,w}=test
   const {x,z,inner,outer}=w.island,mid=(inner+outer)/2
   poseMe(x,z+mid,-Math.PI/2)
   const wrap=t=>Math.atan2(Math.sin(t),Math.cos(t))
   let angle=0,swept=0,drift=0,closest=Infinity,frames=0
   const bike=g.car
   for(;frames<75*40&&swept<Math.PI*2;frames++){
     const radius=Math.hypot(bike.position.x-x,bike.position.z-z)
     const desired=angle-Math.PI/2+.07*(radius-mid)
     const error=wrap(desired-bike.rotation.y)
     advance(1,error>.02?'WA':error<-.035?'WD':'W')
     const next=Math.atan2(bike.position.x-x,bike.position.z-z)
     swept+=wrap(next-angle);angle=next
     drift=Math.max(drift,Math.abs(radius-mid))
     closest=Math.min(closest,clearHere())
   }
   return {turns:swept/(2*Math.PI),seconds:frames/75,drift,closest}
 })
 console.log('Continuous full circuit around Zhenshuo Tower',report)
 assert(report.turns>=1 && report.drift<3 && report.closest>.5)
})
