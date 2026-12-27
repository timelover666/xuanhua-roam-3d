const assert=require('node:assert/strict')
require('./driver.cjs')(async(page,shot,url)=>{
  await page.goto(new URL('build/debug.html',url).href)
  const result=await page.evaluate(()=>{
    const {game:g,w,camera}=test,dt=1/75
    function go(n){for(let i=0;i<n;i++){g.update(dt);g.frame()}}
    const stalls=w.walls.filter(t=>t.h===2.74)
    const overlaps=stalls.filter(b=>w.walls.some(t=>b!==t&&b.r>t.l&&b.l<t.r&&b.t<t.b&&b.b>t.t)).map(b=>b.z)
    g.start(true)
    g.keys.add("KeyW")
    let safe=true,arches=[]
    for(let i=0;i<75*24;i++){
      go(1)
      const z=g.car.position.z
      for(let [name,tz] of w.towers)if(Math.abs(z-tz)<.25&&!arches.includes(name))arches.push(name)
      for(let [,tz,,d] of w.towers)if(Math.abs(camera.position.z-tz)<d/2&&camera.position.y>3.3)safe=false
    }
    const z=g.car.position.z
    g.start(false);g.travel(1)
    g.keys.add("KeyA");go(300)
    const stopped=g.p.position.x
    g.rescue();g.travel(3);g.orbit(1.3,.1);go(25)
    g.beginRace();go(300);g.rescue()
    const time=g.elapsed
    g.abortRace()
    return {safe,arches,z,stopped,time,stalls:stalls.length,overlaps}
  })
  console.log(result)
  assert(result.safe&&result.arches.length===3&&result.z> -246&&result.z< -240&&result.stopped> -15&&result.stopped< -5&&result.time>=2)
  assert.deepEqual(result.overlaps,[])
})
