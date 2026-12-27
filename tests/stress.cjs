const fs=require('fs')
const assert=require('node:assert/strict')
const src=fs.readFileSync('宣化漫游3D.html','utf8').replace('ui=makeUI(game,w,scene,camera,renderer)','window.test={game,w,scene,camera,renderer};ui=makeUI(game,w,scene,camera,renderer);window.plant=(x,z,y)=>poseMe(x,z,y)').replace('return {p,car,active,keys','window.poseMe=pose;return {p,car,active,keys')
fs.writeFileSync('build/stress.html',src)
require('./driver.cjs')(async(p,shot,url)=>{
 await p.goto(new URL('build/stress.html',url).href)
 await p.waitForFunction(()=>!!window.test);await p.click('#drive')
 const data=await p.evaluate(()=>{
  const {game:g,w}=test
  const tests=[
   ['gate',-3.64,201,0],['gateR',3.64,201,0],['gateLeft',-3,201,0],['hall',-2.5,201,0],
   ['tree',9.65,119.7,-Math.PI/2],['stall',-8.8,137,Math.PI/2],
   ['bollard',4.7,201.2,0],['planter',6.78,-14,0],['parked',11.56,-156.5,-Math.PI/2],
   ['post',-11.8,152.8,Math.PI/2],['scooter',-9,28,Math.PI/2],['building',14.92,43,-Math.PI/2],
   ['north',0,-246,0],['south',0,246,Math.PI],['sidecar',61,42,0]]
  let cases=0,invalid=[],hits=0,skips=0
  function free(){
    const {position:v,rotation:r}=g.car
    for(const d of [-1.18,0,1.18]){
     const x=v.x+d*Math.sin(r.y),z=v.z+d*Math.cos(r.y)
     if(Math.abs(x)>70.983||Math.abs(z)>244.983)return false
     for(const w1 of w.walls){
      const dx=Math.max(0,w1.l-x,x-w1.r),dz=Math.max(0,w1.t-z,z-w1.b)
      if(dx*dx+dz*dz<1.018**2-1e-5)return false
     }
    }
    return true
  }
  let failures=[]
  for(const [key,x,z,y] of tests)for(let t of [-.13,0,.13]){
    g.start(true)
    if(key==='sidecar'){
     for(let b of g.traffic)b.m.position.z=-192
     g.traffic[0].m.position.set(61,.014,42);g.traffic[0].dir=1
    }
    const angle=y+t
    plant(x+8*Math.sin(angle),z+8*Math.cos(angle),angle)
    if(!free()){console.log('SKIP',key,t);skips++;continue}
    cases++
    g.keys.add('KeyW')
    for(let i=0;i<115;i++){g.update(1/75);if(!free())invalid.push(key)}
    const old=g.car.position.clone(),velocity=g.speed
    if(g.speed<4)hits++
    g.keys.clear();g.keys.add('KeyS');let reversed=0
    for(let i=0;i<138;i++){const u=g.car.position.clone();g.update(1/75);if(g.speed<0)reversed+=g.car.position.distanceTo(u);if(!free())invalid.push(key)}
    if(reversed<1)failures.push([key,t,old.z,velocity,g.car.position.z,g.speed])
  }
  g.keys.clear()
  return {cases,hits,skips,overlaps:invalid.length,failures}
 })
 console.log('Reverse after contact', data)
 assert.equal(data.skips,0);assert.equal(data.overlaps,0);assert.equal(data.failures.length,0)
})
