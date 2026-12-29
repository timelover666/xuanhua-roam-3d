const assert=require('node:assert/strict')
const fs=require('node:fs')
const src=fs.readFileSync('宣化漫游3D.html','utf8')
  .replace('ui=makeUI(game,w,scene,camera,renderer)','window.test={game,w,scene,camera,renderer};ui=makeUI(game,w,scene,camera,renderer)')
  .replace('return {p,car,active,keys','window.poseMe=pose;return {p,car,active,keys')
require('./driver.cjs')(async(page,shot)=>{
 await page.setContent(src)
 await page.waitForFunction(()=>window.test&&window.poseMe)
 await page.click('#drive')
 const result=await page.evaluate(()=>{
   const {game:g,camera,scene,renderer:r,w}=test
   const a=g.peds.find(v=>!v.idle)
   const x=403.9,z=675
   a.m.position.x=x;a.m.position.z=z;a.lo=z-32;a.hi=z+32;a.speed=.78;a.m.visible=true
   poseMe(x,z+13,0)
   const run=n=>{for(let j=0;j<n;j++)g.update(1/75)}
   const images={}
   function draw(name,side){
     g.frame()
     if(side){
       g.setView([x+4,1.35,a.m.position.z+.32,x,.85,a.m.position.z-.13,40])
       w.update(camera,camera.position)
     }
     r.render(scene,camera)
     images[name]=r.domElement.toDataURL('image/jpeg',.94).split(',')[1]
   }
   g.keys.add('KeyW')
   let n=0
   while(!a.fall&&n++<300)run(1)
   if(!a.fall)throw Error('Missed')
   g.keys.clear()
   draw('start',true)
   run(23);draw('step',true);draw('focal1')
   run(34);draw('fallen',true);draw('focal2')
   run(108);draw('seated',true)
   run(51);draw('gettingup',true)
   run(78);draw('recovered',true)
   return {images,standing:!a.fall}
 })
 assert(result.standing)
 for(const [name,bytes] of Object.entries(result.images))fs.writeFileSync('build/'+name+'.jpg',Buffer.from(bytes,'base64'))
})
