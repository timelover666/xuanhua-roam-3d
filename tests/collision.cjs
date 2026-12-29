const assert=require('node:assert/strict')
const fs=require('node:fs')

// Instrument the single-file build in memory. No test hooks in the delivered game.
// Geometry fixtures below are read from the scaled map (w.core / XuanhuaCity.L),
// so they stay tied to the same OSM-anchored coordinates the game uses.
function probe(run){
 const pageSource=fs.readFileSync('宣化漫游3D.html','utf8')
   .replace('ui=makeUI(game,w,scene,camera,renderer)','window.test={game,w,camera};ui=makeUI(game,w,scene,camera,renderer)')
   .replace('return {p,car,active,keys','window.poseMe=pose;return {p,car,active,keys')
 assert(pageSource.includes('window.poseMe=pose;')&&pageSource.includes('window.test={game,w,camera}'))
 return require('./driver.cjs')(async page=>{
   await page.setContent(pageSource)
   await page.waitForFunction(()=>!!window.test && !!window.poseMe)
   await page.waitForFunction(()=>document.getElementById('loading').hidden)
   await page.click('#drive')
   await page.evaluate(()=>{
     const {w,game:g}=window.test
     // independent signed-clearance calculation over the spatial index, for the
     // three scooter contact discs. Polygons, rects and circles are all honoured.
     window.clearance=(x,z,yaw)=>{
       let gap=Infinity
       const B=w.bounds
       for(const offset of [-.54,0,.54]){
         const px=x+offset*Math.sin(yaw), pz=z+offset*Math.cos(yaw)
         gap=Math.min(gap,px-B.minX,B.maxX-px,pz-B.minZ,B.maxZ-pz)
         for(const b of w.nearWalls(px,pz,4)){
           if(b.bridges?.some(e=>XuanhuaCity.segNearest(px,pz,e.ax,e.az,e.bx,e.bz).d<=XuanhuaCity.roads[e.wi].width/2-.365))continue
           let d
           if(b.radius)d=Math.hypot(px-b.x,pz-b.z)-b.radius
           else if(b.pts){d=Infinity;const p=b.pts;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){d=Math.min(d,XuanhuaCity.segNearest(px,pz,p[j],p[j+1],p[i],p[i+1]).d)}if(XuanhuaCity.pointInPoly(px,pz,p))d=-d}
           else{const dx=Math.max(b.l-px,0,px-b.r),dz=Math.max(b.t-pz,0,pz-b.b);d=Math.hypot(dx,dz)}
           gap=Math.min(gap,d)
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
   const {game:g,w}=test
   const gate=XuanhuaCity.L.gate,br=w.core.ballRow,isl=w.island
   const balls=w.walls.filter(t=>t.type==='bollard'&&Math.abs(t.z-br.z)<.01).sort((a,b)=>a.x-b.x)
   const gaps=balls.slice(1).map((b,i)=>b.x-b.radius-balls[i].x-balls[i].radius)
   const results=[]
   for(const [what,x,start,edge] of [
     ['stone ball',br.cx+br.first,br.z+6,br.z+br.radius],
     ['south gate',gate.x+8,gate.z+19,gate.z+6.3],
     ['drum tower island',isl.x,isl.z+isl.ry+10,isl.z+isl.ry]
   ]){
     g.start(true);poseMe(x,start,0)
     let closest=clearHere(),minZ=start
     const check=()=>{closest=Math.min(closest,clearHere());minZ=Math.min(minZ,g.car.position.z)}
     advance(235,'W',check)
     const finalZ=g.car.position.z
     advance(165,'S',check)
     results.push({what,closest,stopError:minZ-(edge+.54+.365),retreat:g.car.position.z-finalZ})
   }
   g.start(true);poseMe(br.cx,br.z+6,0);advance(235,'W')
   return {results,count:balls.length,maxGap:Math.max(...gaps),minGap:Math.min(...gaps),through:g.car.position.z,ballZ:br.z}
 })
 console.log('Front impact, reversing and passage between stone balls',report)
 assert(report.count>=8 && report.maxGap<1.8 && report.minGap>.73)
 assert(report.through<report.ballZ-4)
 for(const row of report.results){
   assert(row.closest>=-1e-5,row.what+' overlap')
   assert(Math.abs(row.stopError)<.075,row.what+' missed contact')
   assert(row.retreat>2,row.what+' cannot reverse')
 }
})
