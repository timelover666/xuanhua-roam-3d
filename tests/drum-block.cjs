const fs=require('node:fs'),assert=require('node:assert/strict')
require('./driver.cjs')(async page=>{
 const html=fs.readFileSync('宣化漫游3D.html','utf8')
 await page.setContent(html.replace('ui=makeUI(game,w,scene,camera,renderer)','window.qa={game,w,scene,camera,renderer};$&'))
 await page.waitForFunction(()=>window.qa&&document.getElementById('loading').hidden,null,{timeout:30000})
 const {jpeg,...r}=await page.evaluate(()=>{
  const {game:g,w,camera,scene,renderer}=qa,C=XuanhuaCity,T=THREE
  g.start(true);g.travel(2);g.update(1/75);g.frame()
  g.car.visible=g.p.visible=g.pin.visible=false
  const {x,z}=C.L.drum
  g.setView([x-5.2,3.25,z+44,x+1,11.9,z,53])
  w.update(camera,camera.position);scene.updateMatrixWorld(true)
  const court=w.statics.getObjectByName('drum-court')
  let meshes=0,tris=0,miss=0,blocked=0,samples=0
  court.traverse(o=>{if(o.isMesh){meshes++;tris+=o.geometry.index.count/3}})
  const roads=w.cells.filter(c=>c.g.material?.name==='OSM road').map(c=>c.g)
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
  for(const e of C.edges){
   if(e.virtual||![569315287,205935789].includes(C.roads[e.wi].id))continue
   for(let i=0;i<32;i++){
    const a=i*Math.PI/16,d=C.roads[e.wi].width/2-.1
    ray.ray.origin.set(e.ax+d*Math.cos(a),1,e.az+d*Math.sin(a))
    if(!ray.intersectObjects(roads,false).length)miss++
    const t=i/32
    if(w.wallHit(e.ax+t*(e.bx-e.ax),e.az+t*(e.bz-e.az),.91))blocked++
    samples++
   }
  }
  const beds=w.walls.filter(b=>b.type==='drum-bed')
  const clear=beds.every(b=>w.wallHit(b.x,b.z,.1)===b&&C.edges.every(e=>e.virtual||
   C.segNearest(b.x,b.z,e.ax,e.az,e.bx,e.bz).d>C.roads[e.wi].width/2+Math.hypot(b.w,b.d)/2+1))
  renderer.render(scene,camera)
  return {samples,miss,blocked,beds:beds.length,clear,meshes,tris,visible:court.visible,
   calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
   jpeg:renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1]}
 })
 console.log(r)
 fs.writeFileSync('build/drum-south.jpg',Buffer.from(jpeg,'base64'))
 assert.equal(r.samples,672)
 assert.equal(r.miss+r.blocked,0)
 assert.equal(r.beds,5)
 assert(r.clear&&r.visible&&r.meshes<=6&&r.tris<=6000)
})
