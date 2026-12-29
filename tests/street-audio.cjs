const assert=require('node:assert/strict'),{chromium}=require('playwright')
const url=require('node:url').pathToFileURL(require('node:path').resolve('宣化漫游3D.html')).href
;(async()=>{const browser=await chromium.launch();try{
 for(const touch of [false,true]){
  const p=await browser.newPage({offline:true,isMobile:touch,hasTouch:touch,viewport:touch?{width:390,height:844}:{width:1280,height:720}})
  const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{let ui;Object.defineProperty(window,'makeUI',{get:()=>ui,set:fn=>{ui=(g,w,s,c,r)=>{window.qa=g;return fn(g,w,s,c,r)}}})})
  await p.goto(url)
  const wait=fn=>p.waitForFunction(fn,null,{timeout:30000})
  await wait(()=>qa&&document.getElementById('loading').hidden)
  await (touch?p.tap('#walk'):p.click('#walk'));await wait(()=>qa.mode==='play')
  assert(await p.evaluate(()=>['jewelry','fruit','clothing'].every(c=>qa.streetAudio.sources.some(x=>x.category===c))))
  // Start from a real generated shop anchor, explicitly test local attenuation, mute and pause.
  await p.evaluate(()=>{window.speaker=qa.streetAudio.sources.find(x=>x.category==='jewelry');qa.setFootPose({...qa.getFootPose(),x:speaker.x,z:speaker.z})})
  await wait(()=>qa.streetAudio.active===speaker&&qa.streetAudio.volume>.25)
  const near=await p.evaluate(()=>qa.streetAudio.volume)
  await p.evaluate(()=>{let best=null;for(let i=0;i<24;i++){const ang=i*Math.PI/12,x=speaker.x+10*Math.cos(ang),z=speaker.z+10*Math.sin(ang),d=Math.min(...qa.streetAudio.sources.map(q=>Math.hypot(q.x-x,q.z-z)));if(!best||d>best.d)best={x,z,d}};if(best.d<5)throw Error('no separated sound check point');qa.setFootPose({...qa.getFootPose(),x:best.x,z:best.z})})
  await wait(()=>qa.streetAudio.volume<.23)
  assert(await p.evaluate(v=>qa.streetAudio.volume<v,near))
  await p.evaluate(()=>qa.setFootPose({...qa.getFootPose(),x:speaker.x,z:speaker.z}))
  await wait(()=>qa.streetAudio.active===speaker&&qa.streetAudio.volume>.25)
  await (touch?p.tap('#audio'):p.click('#audio'))
  await wait(()=>qa.streetAudio.active===null&&qa.streetAudio.volume===0)
  await (touch?p.tap('#audio'):p.click('#audio'))
  await wait(()=>qa.streetAudio.active===speaker&&qa.streetAudio.volume>.25)
  await (touch?p.tap('#pause'):p.click('#pause'))
  await wait(()=>qa.streetAudio.active===null&&qa.streetAudio.volume===0)
  assert.deepEqual(errors,[]);await p.close()
 }
 console.log('STREET_AUDIO_PASS (offline, desktop and touch, spatial attenuation, mute, pause)')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
