const assert=require('node:assert/strict')
require('./collision.cjs')(async page=>{
 const report=await page.evaluate(()=>{
 const {w,game:g}=test,C=XuanhuaCity,scene=w.statics.parent
 let roads=w.cells.filter(o=>o.g.material?.name==='OSM road').map(o=>o.g),miss=0,n=0;scene.updateMatrixWorld(true)
 for(const e of C.edges){
  if(e.virtual)continue
  for(const t of [-.31,0,.31]){
   const k=t*C.roads[e.wi].width/e.len
   const origin=new THREE.Vector3((e.ax+e.bx)/2-k*(e.bz-e.az),1,(e.az+e.bz)/2+k*(e.bx-e.ax))
   const ray=new THREE.Raycaster(origin,new THREE.Vector3(0,-1,0))
   if(!ray.intersectObjects(roads,false).length)miss++
   n++
  }
 }
 console.log({roadChunks:roads.length,miss,n})
 const result=[]
 for(let [i,x,z,tx,tz] of [[39,-1013.7,-634.33,-960.6,-624.1],[41,-888.69,-894.62,-936.75,-890.73],[46,-745.32,-4.44,-764.16,-5.99],[108,-1001.61,-3.69,-953.7,.28],[166,371,681.10,401,682.15],[167,404,682.24,423.52,682.93]]){let d=Math.hypot(tx-x,tz-z),a=Math.atan2(x-tx,z-tz);g.start(true);poseMe(x,z,a);g.keys.add("KeyW");let max=0,ortho=0;for(let j=0;j<75*(d/6.8+3)&&max<d;j++){g.update(1/75);let p=g.car.position;max=Math.max(max,((p.x-x)*(tx-x)+(p.z-z)*(tz-z))/d);ortho=Math.max(ortho,Math.abs((p.x-x)*(tz-z)-(p.z-z)*(tx-x))/d)}g.keys.clear();result.push([i,max>=d&&ortho<.5]);console.log(i,'travel/required',max.toFixed(2),d.toFixed(2),'lateral',ortho.toFixed(2),'speed',g.speed.toFixed(2))}
 const normal=C.penetrate(.2,.5,.3,{pts:[0,0,1,0,1,1,0,1]})
 const river=w.wallHit(-987,-620,.36)?.type
 return {n,miss,result,normal,river}
 })
 console.log(report)
 assert.equal(report.n,3594)
 assert.equal(report.miss,0)
 assert(report.result.every(([,clear])=>clear))
 assert(report.normal.nx<-.99)
 assert.equal(report.river,'water')
})
