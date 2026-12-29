// node tests/street-boards.cjs — real map and batched Three.js geometry, no WebGL.
const assert=require('node:assert/strict')
;(async()=>{
 global.window=global
 global.THREE=await import('../vendor/three.mjs')
 const ctx=new Proxy({measureText:()=>({width:45}),createImageData:(w,h)=>({data:new Uint8Array(w*h*4)})},{get:(t,k)=>t[k]||(()=>ctx)})
 global.document={createElement:()=>({getContext:()=>ctx})}
 for(const file of ['geometry','surfaces','mapdata','city','street','actors','shops','towers','stalls','districts'])require('../src/'+file+'.js')
 const labels=new Map(),draw=G.sign
 G.sign=(...args)=>{const m=draw(...args);labels.set(m.material,args[1]);return m}
 require('../src/world.js')
 const w=makeWorld(new THREE.Scene()),C=XuanhuaCity,posts=w.walls.filter(b=>b.type==='signpost')
 const pairs=[[682,'西草市街','东草市街'],[614,'玉皇庙街','东二道巷'],[536,'炸子市街','万字会街'],
              [447,'宣府大街','宣府大街'],[722,'府城南大街','府城南大街']]
 const seen=new Set()
 w.statics.traverse(m=>{
  const label=labels.get(m.material)
  if(!label||!/[←→]/.test(label))return
  const {position:p,normal:n}=m.geometry.attributes
  for(let i=0;i<p.count;i+=4){
   const x=(p.getX(i)+p.getX(i+1))/2,z=p.getZ(i),face=Math.sign(n.getZ(i))
   const side=Math.sign(x-w.core.corridorX(z)),row=pairs.find(([at])=>Math.abs(z-at)<7)
   assert(row&&Math.abs(n.getZ(i))>.999&&Math.min(p.getY(i),p.getY(i+2))>2.8)
   const name=row[side<0?1:2],left=face>0?side<0:side>0
   assert.equal(label,left?'←'+name:name+'→')
   assert(posts.some(b=>Math.abs(b.x-x-side*1.94)<.02&&Math.abs(b.z-z)<.1))
   seen.add([row[0],side,face].join())
  }
 })
 assert.equal(seen.size,20)
 assert.equal(posts.length,10)
 for(const b of posts){
  assert.equal(w.wallHit(b.x,b.z,.1),b)
  assert(!w.nearWalls(b.x,b.z,1).some(o=>o!==b&&C.penetrate(b.x,b.z,.45,o)))
  for(const e of C.edges)if(!e.virtual)
   assert(C.segNearest(b.x,b.z,e.ax,e.az,e.bx,e.bz).d>C.roads[e.wi].width/2+b.radius+.365)
 }
 console.log('5 junctions, 20 faces, 10 clear posts')
})().catch(e=>{console.error(e);process.exitCode=1})
