const fs=require('fs')
const src=fs.readFileSync('build.cjs','utf8').split('const js=')[0]
const engine=new Function('require',src+'return engine')(require)
let files=['geometry','surfaces','street','shops','towers','stalls','world']
if(process.argv.includes('actors'))files.push('actors')
let content=';(()=>{'+engine+'})();'+'\n;\n'+files.map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n;\n')
const script=`
const T=THREE,r=new T.WebGLRenderer({antialias:true}),s=new T.Scene(),cam=new T.PerspectiveCamera(59,16/9,.08,1000)
r.setSize(1280,720);document.body.appendChild(r.domElement)
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
const t=performance.now(),w=makeWorld(s);console.log('build',performance.now()-t)
if(window.makePerson){
 const p=G.batch(makePerson(0),true);s.add(p);p.position.set(-.7,0,220)
 if(window.makeCar){const car=G.batch(makeCar(0x20a5ac),true);s.add(car);car.position.set(1.45,0,219);car.rotation.y=.62}
}
window.look=async (x,y,z,tx,ty,tz,fov=59)=>{cam.position.set(x,y,z);cam.fov=fov;cam.updateProjectionMatrix();cam.lookAt(tx,ty,tz);w.update(cam,new T.Vector3(x,y,z));r.render(s,cam);console.log(JSON.stringify(r.info.render))}
`
fs.writeFileSync('build/preview.html','<meta charset="utf-8"><body style="margin:0"><script>'+content+';\n'+script+'</script></body>')
require('./driver.cjs')(async(p,shot,url)=>{
 await p.goto(new URL('build/preview.html',url).href)
 for(const [name,args] of Object.entries({gate:[1,2.6,224,0,9,180],shop:[-.7,2.45,143,1.1,4,-6],bell:[-4,2.2,-128,0,11,-172],drum:[-1,3,3,-1,9,-40]})){
 await p.evaluate(a=>look(...a),args)
 await shot(name)
 }
})
