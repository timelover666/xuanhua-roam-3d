const assert=require('node:assert/strict')
require('./collision.cjs')(async page=>{
 const report=await page.evaluate(()=>{
   const {game:g,w,camera}=test
   const stalls=w.walls.filter(t=>t.h===2.74)
   const overlaps=stalls.filter(b=>w.walls.some(t=>b!==t&&b.r>t.l&&b.l<t.r&&b.t<t.b&&b.b>t.t)).map(b=>b.z)
   const riderState=()=>[g.driving,g.car.rider.visible,g.p.visible]
   g.start(true)
   const states=[riderState()]
   g.switchVehicle();states.push(riderState())
   g.switchVehicle();states.push(riderState())
   let peak=0,gate=false,safe=true
   advance(75*47,'W',()=>{
     g.frame()
     peak=Math.max(peak,g.speed)
     if(Math.abs(g.car.position.z-180)<.2)gate=true
     if(Math.abs(camera.position.z-180)<9&&camera.position.y>3.3)safe=false
   })
   const stopZ=g.car.position.z
   const circle=w.island, radius=(circle.inner+circle.outer)/2
   let ringClearance=Infinity
   for(let i=0;i<720;i++){
     const a=i*Math.PI/360
     const x=circle.x+Math.sin(a)*radius,z=circle.z+Math.cos(a)*radius
     ringClearance=Math.min(ringClearance,clearance(x,z,a-Math.PI/2))
   }
   g.rescue()
   const afterRescue=clearHere()
   g.start(false);g.travel(1);advance(300,'A')
   const stopped=g.p.position.x
   g.rescue();states.push(riderState())
   g.travel(3);g.orbit(1.3,.1);advance(25)
   g.beginRace();advance(300)
   const elapsed=g.elapsed
   g.rescue()
   const penalty=g.elapsed-elapsed
   g.abortRace()
   return {states,gate,safe,stopZ,peak,ringClearance,afterRescue,stopped,penalty,stalls:stalls.length,overlaps}
 })
 console.log('Ride / walk, axis, drum tower and race reset',report)
 assert.deepEqual(report.states,[[true,true,false],[false,false,true],[true,true,false],[true,true,false]])
 assert(report.safe&&report.gate&&report.stopZ>-20.2&&report.stopZ<-19.9)
 assert(report.peak>6.8&&report.peak<=25/3.6+.001)
 assert(report.ringClearance>0&&report.afterRescue>=-1e-5)
 assert(report.stopped>-15&&report.stopped<-5&&Math.abs(report.penalty-2)<1e-6)
 assert.equal(report.stalls,8)
 assert.deepEqual(report.overlaps,[])
})
