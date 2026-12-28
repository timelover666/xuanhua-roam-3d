const assert=require('node:assert/strict')
require('./collision.cjs')(async page=>{
 const result=await page.evaluate(()=>{
   const {game:g}=test
   const half=Math.PI/2
   // Each ray starts in clear space. Some angled approaches should glance off and continue.
   const cases=[
     ['gate left',-3.64,189,0],['gate right',3.64,189,0],['gate arch',3.02,189,0],
     ['street entry',.99,155.7,0],['street exit',-.99,94.4,0],['street north',.99,71.7,0],
     ['stall',-8.8,137,half],['parked car',11.56,-156.5,-half],['parked bike',-9,28,half],
     ['island south',0,-21,0],['island east',19,-40,half],['island north',0,-59,Math.PI],
     ['island west',-19,-40,-half],['north edge',0,-246,0],['south edge',0,246,Math.PI]
   ]
   let tested=0,minGap=Infinity,contacts=0
   const failures=[]
   for(const [kind,x,z,yaw] of cases)for(const angle of [yaw-.13,yaw,yaw+.13]){
     g.start(true)
     poseMe(x+7*Math.sin(angle),z+7*Math.cos(angle),angle)
     if(clearHere()<0){failures.push([kind,angle,'bad starting position']);continue}
     tested++
     let closest=Infinity,backwards=0
     const check=()=>{
       closest=Math.min(closest,clearHere())
       if(g.speed<0)backwards-=g.speed/75
     }
     advance(200,'W',check)
     if(closest<.02)contacts++
     backwards=0
     advance(210,'S',check)
     minGap=Math.min(minGap,closest)
     if(closest< -1e-5||backwards<1)failures.push([kind,angle,closest,backwards])
   }
   return {tested,minGap,contacts,failures}
 })
 console.log('Angled approaches and reverse recovery',result)
 assert.deepEqual(result.failures,[])
 assert.equal(result.tested,45)
 assert(result.contacts>=30&&result.minGap>=-1e-5)
})
