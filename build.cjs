const fs=require('node:fs')
fs.mkdirSync('build',{recursive:true})
const read=f=>fs.readFileSync(f,'utf8')
const t=read('vendor/three.mjs')
const engine=t.slice(0,t.lastIndexOf('export{'))+'window.THREE={'+t.split('export{').pop().split('}')[0].split(',').map(x=>{let [name,key]=x.trim().split(' as ');return (key||name)+':'+name}).join(',')+'};'
const art=Object.fromEntries(fs.readdirSync('art').filter(f=>f.endsWith('.jpg')).map(f=>[f.slice(0,-4),'data:image/jpeg;base64,'+fs.readFileSync('art/'+f).toString('base64')]))
const voice=Object.fromEntries(fs.readdirSync('art/voice').filter(f=>f.endsWith('.wav')).map(f=>[f.slice(0,-4),fs.readFileSync('art/voice/'+f).toString('base64')]))
const js=['geometry','surfaces','mapdata','city','street','actors','rider','shops','towers','stalls','roundabout','districts','world','commerce','shopping','crowd','npc-bikes','vehicles','play','arcade','field','street-audio','ui','main'].map(f=>read('src/'+f+'.js')).join('\n;\n')
const script='/*\n'+read('vendor/THREE-LICENSE.txt')+'\n*/\n;(()=>{'+engine+'})();\nwindow.art='+JSON.stringify(art)+';\nwindow.XH_STREET_VOICE='+JSON.stringify(voice)+';\n'+js
new Function(script)
fs.writeFileSync('宣化漫游3D.html',read('src/index.html').replace('/*CSS*/',()=>read('src/style.css')).replace('/*SCRIPT*/',()=>script.replace(/<\/script/gi,'<\\/script')))
