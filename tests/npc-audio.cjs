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
  await p.evaluate(()=>{let a=qa.peds.find(q=>q.idle&&q.zone==='street');window.nearPerson=a;qa.setFootPose({...qa.getFootPose(),x:a.m.position.x+1.1,z:a.m.position.z})})
  await wait(()=>qa.streetAudio.npcActive&&qa.streetAudio.npcVolume>.10)
  const count=await p.evaluate(()=>qa.streetAudio.talkCount)
  assert(count>0)
  await (touch?p.tap('#audio'):p.click('#audio'))
  await wait(()=>qa.streetAudio.npcActive===null&&qa.streetAudio.npcVolume===0)
  await (touch?p.tap('#audio'):p.click('#audio'))
  await p.evaluate(()=>{const a=qa.peds.filter(q=>q.idle&&q.zone==='street').sort((u,v)=>Math.hypot(v.m.position.x-nearPerson.m.position.x,v.m.position.z-nearPerson.m.position.z)-Math.hypot(u.m.position.x-nearPerson.m.position.x,u.m.position.z-nearPerson.m.position.z))[0];qa.setFootPose({...qa.getFootPose(),x:a.m.position.x+1.1,z:a.m.position.z})})
  await wait(()=>qa.streetAudio.talkCount>1&&!!qa.streetAudio.npcActive)
  await (touch?p.tap('#pause'):p.click('#pause'))
  await wait(()=>qa.streetAudio.npcActive===null&&qa.streetAudio.npcVolume===0)
  assert.deepEqual(errors,[]);await p.close()
 }
 console.log('NPC_AUDIO_PASS (desktop, touch, local one-shot voice, mute and pause)')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
