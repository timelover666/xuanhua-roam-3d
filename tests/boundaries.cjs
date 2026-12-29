const assert=require('node:assert/strict')
require('./collision.cjs')(async page=>{
 const report=await page.evaluate(()=>{
   const {game:g,w,camera}=test
   const gate=XuanhuaCity.L.gate,isl=w.island
   const stalls=w.walls.filter(t=>t.h===2.74)
   const overlaps=stalls.filter(b=>w.walls.some(t=>b!==t&&b.r>t.l&&b.l<t.r&&b.t<t.b&&b.b>t.t)).map(b=>b.z)
   const riderState=()=>[g.driving,g.car.rider.visible,g.p.visible]
   g.start(true)
   const states=[riderState()]
   g.switchVehicle();states.push(riderState())
   g.switchVehicle();states.push(riderState())
   // Ride from the gate plaza through the modelled tunnel, checking the camera
   // never climbs above the gate while it is inside the tower footprint.
   let peak=0,gatePassed=false,safe=true,frames=0
   advance(75*7,'W',()=>{
     frames++
     peak=Math.max(peak,g.speed)
     g.frame()
     if(Math.abs(camera.position.z-gate.z)<7.5&&Math.abs(camera.position.x-gate.x)<12&&camera.position.y>3.4)safe=false
     if(g.car.position.z<gate.z-20)gatePassed=true
   })
   const stopZ=g.car.position.z
   // The actual 清远路 loop is an ellipse. Keep the whole tangent scooter footprint
   // on the carriageway at 1.22x the island ellipse (the OSM loop centre line).
   let ringClearance=Infinity
   for(let i=0;i<720;i++){
     const a=i*Math.PI/360,x=isl.x+Math.sin(a)*isl.rx*1.22,z=isl.z+Math.cos(a)*isl.ry*1.22
     ringClearance=Math.min(ringClearance,clearance(x,z,a-Math.PI/2))
   }
   g.rescue()
   const afterRescue=clearHere()
   g.start(false);g.travel(1);advance(300,'A')
   const stopped=g.p.position.x, startedFrom=406.2
   g.rescue();states.push(riderState())
   g.travel(3);g.orbit(1.3,.1);advance(25)
   g.beginRace();advance(300)
   const elapsed=g.elapsed
   g.rescue()
   const penalty=g.elapsed-elapsed
   g.abortRace()
   return {states,gatePassed,safe,stopZ,peak,maxSpeed:g.maxSpeed,ringClearance,afterRescue,stopped,startedFrom,penalty,stalls:stalls.length,overlaps}
 })
 console.log('Ride / walk, axis, drum tower and race reset',report)
 assert.deepEqual(report.states,[[true,true,false],[false,false,true],[true,true,false],[true,true,false]])
 // 50 km/h: in the same 7 s the scooter clears the gate and the stone-ball row and
 // comes to rest at the next physical obstacle down Nandajie (it no longer ends at 706).
 assert(report.safe&&report.gatePassed&&report.stopZ<700&&report.stopZ>650,'50 km/h gate/ball-row run: '+report.stopZ)
 assert(Math.abs(report.maxSpeed-50/3.6)<1e-9)
 assert(Math.abs(report.peak-50/3.6)<1e-9,'peak exactly 50 km/h: '+report.peak)
 assert(report.ringClearance>0&&report.afterRescue>=-1e-5)
 assert(report.stopped>396&&report.stopped<402)
 assert(Math.abs(report.penalty-2)<1e-6)
 assert.equal(report.stalls,8)
 assert.deepEqual(report.overlaps,[])
})
