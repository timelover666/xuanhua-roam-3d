const assert=require('node:assert/strict')
require('./collision.cjs')(async page=>{
 const result=await page.evaluate(()=>{
   const {game:g,w}=test
   const half=Math.PI/2,gate=XuanhuaCity.L.gate,br=w.core.ballRow,isl=w.island
   const yawFor=side=>side>0?-half:half
   const shopZ=657,shopX=w.core.corridorX(shopZ)+8.5
   // Each tuple is a physical collision point; the test starts 7 units back along
   // its incoming heading, then tries +/- .13 rad angled approaches (45 drives).
   const cases=[
     ['gate left',gate.x-5.3,gate.z+6.3,0],['gate right',gate.x+5.3,gate.z+6.3,0],['gate arch',gate.x,gate.z,0],
     ['bollard east',br.cx+br.first,br.z,0],['bollard west',br.cx-br.first,br.z,0],['bollard north',br.cx+br.first,br.z,Math.PI],
     ...w.core.stalls.slice(0,2).map((s,i)=>['stall '+i,s.x,s.z,yawFor(s.side)]),
     ...w.core.bikes.slice(0,2).map((b,i)=>['parked bike '+i,b.x,b.z+1.485,yawFor(b.side)]),
     ['shop front',shopX,shopZ,-half],
     ['island south',isl.x,isl.z+isl.ry,0],['island east',isl.x+isl.rx,isl.z,half],
     ['island north',isl.x,isl.z-isl.ry,Math.PI],['island west',isl.x-isl.rx,isl.z,-half]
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
