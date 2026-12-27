const assert=require('node:assert/strict')
const fs=require('node:fs')
const src=fs.readFileSync('宣化漫游3D.html','utf8').replace('ui=makeUI(game,w,scene,camera,renderer)','window.test={game,w,scene,camera,renderer};ui=makeUI(game,w,scene,camera,renderer)')
fs.writeFileSync('build/collision.html',src)
require('./driver.cjs')(async(page,shot,url)=>{
 await page.goto(new URL('build/collision.html',url).href)
 await page.click('#drive')
 const report=await page.evaluate(()=>{
  const {game:g,w}=test
  let worst=0
  function step(n,...keys){
    g.keys.clear();for(let k of keys)g.keys.add('Key'+k)
    for(let i=0;i<n;i++){
     g.update(1/75)
     const p=g.car.position,a=g.car.rotation.y
     for(let t of [0,1.18,-1.18]){
      const x=p.x+Math.sin(a)*t,z=p.z+Math.cos(a)*t
      for(let b of w.walls){
       const dx=Math.max(0,b.l-x,x-b.r),dz=Math.max(0,b.t-z,z-b.b)
       if(dx<1.018&&dz<1.018)worst=Math.max(worst,1.018-Math.hypot(dx,dz))
      }
     }
    }
  }
  step(1,'W');step(13,'W','A');step(239,'W')
  const before=g.car.position.clone()
  step(160,'S')
  const retreat=g.car.position.distanceTo(before)
  g.start(true);g.car.position.set(8,.014,198);step(145,'W')
  const front=g.car.position.clone();step(95,'S','A')
  const cornerRetreat=front.distanceTo(g.car.position)
  g.start(true);g.car.position.set(1.9,.014,196)
  step(20,'W','D');step(95,'W');step(55,'W','A')
  const slide=g.car.position.clone()
  g.keys.clear()
  return {before:before.toArray(),retreat,cornerRetreat,slide:slide.toArray(),worst}
 })
 console.log('gate corner + head-on + oblique',report)
 assert(report.worst<.00001);assert(report.retreat>4);assert(report.cornerRetreat>2)
})
