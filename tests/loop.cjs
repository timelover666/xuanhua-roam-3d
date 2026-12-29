const assert=require('node:assert/strict')
require('./collision.cjs')(async page=>{
 const report=await page.evaluate(()=>{
   const {game:g,w}=test
   const {x,z,rx,ry}=w.island,K=1.22
   poseMe(x,z+ry*K,-Math.PI/2)
   const wrap=t=>Math.atan2(Math.sin(t),Math.cos(t))
   let phi=0,swept=0,drift=0,closest=Infinity,frames=0
   const bike=g.car
   for(;frames<75*40&&swept<Math.PI*2;frames++){
     const dx=bike.position.x-x,dz=bike.position.z-z
     const norm=Math.hypot(dx/rx,dz/ry)
     const next=Math.atan2(dx/rx,dz/ry)
     const desired=Math.atan2(-rx*Math.cos(next),ry*Math.sin(next))+.28*(norm-K)
     const error=wrap(desired-bike.rotation.y)
     advance(1,error>.02?'WA':error<-.035?'WD':'W')
     swept+=wrap(next-phi);phi=next
     drift=Math.max(drift,Math.abs(norm-K))
     closest=Math.min(closest,clearHere())
   }
   return {turns:swept/(2*Math.PI),seconds:frames/75,drift,closest}
 })
 console.log('Continuous full circuit around Zhenshuo Tower on the OSM loop',report)
 assert(report.turns>=1 && report.drift<.4 && report.closest>.5)
})
