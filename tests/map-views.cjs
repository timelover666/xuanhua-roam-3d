// Run with the three comparison HTML paths followed by the candidate build.
const fs=require('node:fs'),{chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
 try{
  for(const [n,path] of process.argv.slice(2).entries()){
   const p=await b.newPage({viewport:{width:1024,height:576},offline:true})
   const src=fs.readFileSync(path,'utf8').replace('ui=makeUI(game,w,scene,camera,renderer)','window.qa={game,w,scene,camera,renderer};ui=makeUI(game,w,scene,camera,renderer)')
   await p.setContent(src)
   await p.waitForFunction(()=>window.qa&&document.getElementById('loading').hidden,null,{timeout:30000})
   for(let i=0;i<4;i++){
    const jpeg=await p.evaluate(i=>{
     const {game:g,w,camera,renderer:r,scene}=qa,C=window.XuanhuaCity
     const {x,z}=C?[C.L.gate,{x:w.core.corridorX(605),z:605},C.L.drum,C.L.bell][i]:{x:0,z:[180,122,-40,-172][i]}
     const v=[[2.8,3.7,42,-1,10.1,0,53],[1,2.6,0,-1,3.9,-40,68],[-5.2,3.25,44,1,11.9,0,53],[3.9,3.1,45,0,11.1,0,52]][i]
     g.start(true);g.travel(i);g.update(1/75);g.frame()
     g.car.visible=g.p.visible=g.pin.visible=false
     g.setView(v.map((u,k)=>u+([0,3].includes(k)?x:[2,5].includes(k)?z:0)))
     w.update(camera,camera.position);r.render(scene,camera)
     return r.domElement.toDataURL('image/jpeg',.92).split(',')[1]
    },i)
    fs.mkdirSync('build/comparison',{recursive:true})
    fs.writeFileSync('build/comparison/'+n+'-'+i+'.jpg',Buffer.from(jpeg,'base64'))
   }
   await p.close()
  }
 }finally{await b.close()}
})()
