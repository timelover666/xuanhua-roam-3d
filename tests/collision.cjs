const assert=require('node:assert/strict')
const fs=require('node:fs')

// Instrument the single-file build in memory. No test hooks in the delivered game.
function probe(run){
 const pageSource=fs.readFileSync('宣化漫游3D.html','utf8')
   .replace('ui=makeUI(game,w,scene,camera,renderer)','window.test={game,w,camera};ui=makeUI(game,w,scene,camera,renderer)')
   .replace('return {p,car,active,keys','window.poseMe=pose;return {p,car,active,keys')
 assert(pageSource.includes('window.poseMe=pose;')&&pageSource.includes('window.test={game,w,camera}'))
 return require('./driver.cjs')(async page=>{
   await page.setContent(pageSource)
   await page.waitForFunction(()=>!!window.test && !!window.poseMe)
   await page.click('#drive')
   await page.evaluate(()=>{
     const {w,game:g}=window.test
     // This independent clearance calculation must use circles for stone balls and the island.
     window.clearance=(x,z,yaw)=>{
       let gap=Infinity
       for(const offset of [-.54,0,.54]){
         const px=x+offset*Math.sin(yaw), pz=z+offset*Math.cos(yaw)
         gap=Math.min(gap,72-Math.abs(px),246-Math.abs(pz))
         for(const b of w.walls){
           if(b.radius>0)gap=Math.min(gap,Math.hypot(px-b.x,pz-b.z)-b.radius)
           else gap=Math.min(gap,Math.hypot(Math.max(0,b.l-px,px-b.r),Math.max(0,b.t-pz,pz-b.b)))
         }
       }
       return gap-.365
     }
     window.clearHere=()=>window.clearance(g.car.position.x,g.car.position.z,g.car.rotation.y)
     window.advance=(frames,keys='',check)=>{
       g.keys.clear()
       for(const key of keys)g.keys.add('Key'+key)
       for(let i=0;i<frames;i++){g.update(1/75);if(check)check()}
       g.keys.clear()
     }
   })
   await run(page)
 })
}
module.exports=probe

if(require.main===module)probe(async page=>{
 const report=await page.evaluate(()=>{
   const {game:g,w}=test, results=[]
   const balls=w.walls.filter(t=>t.type==='bollard'&&Math.abs(t.z-155.7)<.01).sort((a,b)=>a.x-b.x)
   const gaps=balls.slice(1).map((b,i)=>b.x-b.radius-balls[i].x-balls[i].radius)
   for(const [what,x,start,edge] of [['stone ball',.99,161,155.7+.36],['south gate',3.8,199,189],['drum tower island',0,-12,-21]]){
     g.start(true);poseMe(x,start,0)
     let closest=clearHere(),minZ=start
     const check=()=>{closest=Math.min(closest,clearHere());minZ=Math.min(minZ,g.car.position.z)}
     advance(235,'W',check)
     const finalZ=g.car.position.z
     advance(165,'S',check)
     results.push({what,closest,stopError:minZ-(edge+.54+.365),retreat:g.car.position.z-finalZ})
   }
   g.start(true);poseMe(0,161,0);advance(235,'W')
   return {results,count:balls.length,maxGap:Math.max(...gaps),minGap:Math.min(...gaps),through:g.car.position.z}
 })
 console.log('Front impact, reversing and passage between stone balls',report)
 assert(report.count>=8 && report.maxGap<1.8 && report.minGap>.73)
 assert(report.through<151)
 for(const row of report.results){
   assert(row.closest>=-1e-5,row.what+' overlap')
   assert(Math.abs(row.stopError)<.075,row.what+' missed contact')
   assert(row.retreat>2,row.what+' cannot reverse')
 }
})
