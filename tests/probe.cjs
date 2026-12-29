const fs=require('fs')
const engine=new Function('require',fs.readFileSync('build.cjs','utf8').split('const js=')[0]+'return engine')(require)
const all=['geometry','surfaces','mapdata','city','street','actors','rider','shops','towers','stalls','roundabout','world','crowd','play'].filter(f=>fs.existsSync('src/'+f+'.js')).map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n;\n')
const script=`
const T=THREE,r=new T.WebGLRenderer({antialias:true}),s=new T.Scene(),cam=new T.PerspectiveCamera(59,16/9,.08,1000)
r.setSize(1280,720);document.body.appendChild(r.domElement)
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
const t=performance.now(),w=makeWorld(s),a=makePlay(s,w,cam,()=>{}); console.log('build',performance.now()-t)
window.look=(shot)=>{a.update(.1);a.frame();if(shot)a.setView(shot);r.render(s,cam);console.log(JSON.stringify(r.info.render))}
`
fs.writeFileSync('build/probe.html','<meta charset="utf-8"><body style="margin:0"><script>;(()=>{'+engine+'})();\n'+all+';\n'+script+'</script></body>')
require('./driver.cjs')(async(p,shot,url)=>{
 await p.goto(new URL('build/probe.html',url).href)
 for(const [name,args] of Object.entries({hero:null,alt:[4.6,1.1,-126.8,-10.1,9.1,-172,49],foot:false,carplay:true})){
 await p.evaluate(v=>{if(typeof v==='boolean')a.start(v);look(Array.isArray(v)?v:null)},args)
 await shot(name)
 }
})
