// Actual browser: generic, fictional adult avatars respond to game pulses without a mission.
const assert=require('node:assert/strict'),{chromium}=require('playwright')
const url=require('node:url').pathToFileURL(require('node:path').resolve('宣化漫游3D.html')).href
;(async()=>{
 const browser=await chromium.launch()
 try{
  for(const touch of [false,true]){
   const p=await browser.newPage({offline:true,isMobile:touch,hasTouch:touch,viewport:touch?{width:390,height:844}:{width:1280,height:720}})
   const errors=[];p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(()=>{window.popCount=0;const Audio=window.AudioContext||window.webkitAudioContext;if(Audio){const original=Audio.prototype.createBufferSource;Audio.prototype.createBufferSource=function(...args){window.popCount++;return original.apply(this,args)}}let ui;Object.defineProperty(window,'makeUI',{get:()=>ui,set:fn=>{ui=(g,w,s,c,r)=>{window.qa=g;window.cam=c;window.world=w;return fn(g,w,s,c,r)}}})})
   await p.goto(url)
   const wait=fn=>p.waitForFunction(fn,null,{timeout:30000})
   await wait(()=>window.qa&&document.getElementById('loading').hidden)
   await (touch?p.tap('#walk'):p.click('#walk'))
   await wait(()=>qa.mode==='play')
   const before=await p.evaluate(()=>qa.shop.commerce.getState())
   // Choose an anonymous synthetic avatar with nearby clear game pavement.
   await p.evaluate(()=>{
     outer:for(const person of qa.peds){
      if(!person.idle||person.zone==='school')continue
      const q=person.m.position
      if(Math.hypot(q.x-world.school.x,q.z-world.school.z)<110)continue
      for(const ang of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
       const x=q.x+Math.sin(ang)*4.2,z=q.z+Math.cos(ang)*4.2
       if(world.wallHit(x,z,.5)||qa.crowd.obstructed(x,z,.5))continue
       let clear=true
       for(let i=1;i<=7;i++)if(world.wallHit(x+(q.x-x)*i/8,z+(q.z-z)*i/8,.25)){clear=false;break}
       if(!clear)continue
       window.demoNpc=person
       qa.setFootPose({...qa.getFootPose(),x,z,yaw:ang,rot:ang,pitch:.2})
       break outer
      }
     }
     if(!window.demoNpc)throw Error('no clear fictional avatar')
   })
   await wait(()=>demoNpc.m.visible&&!document.getElementById('gearRow').hidden)
   await (touch?p.tap('#equip'):p.keyboard.press('h'))
   await wait(()=>qa.field.armed)
   if(touch){
    let ok=false
    for(const pitch of [.2,.45,.65,.8,0,-.2,-.35]){
     await p.evaluate(v=>qa.setFootPose({...qa.getFootPose(),pitch:v}),pitch)
     await p.waitForTimeout(180)
     if(await p.evaluate(()=>qa.field.targetAvatar===demoNpc)){ok=true;break}
    }
    assert(ok,'touch viewport centre should select a nearby fictional avatar')
    await p.tap('#pulseFire')
   }else{
    const xy=await p.evaluate(()=>{const v=demoNpc.m.position.clone();v.y+=.95*demoNpc.m.scale.y;v.project(cam);return {x:(1+v.x)*innerWidth/2,y:(1-v.y)*innerHeight/2}})
    const cdp=await p.context().newCDPSession(p)
    await cdp.send('Input.dispatchMouseEvent',{type:'mouseMoved',...xy})
    await wait(()=>qa.field.targetAvatar===demoNpc)
    for(const type of ['mousePressed','mouseReleased'])await cdp.send('Input.dispatchMouseEvent',{type,...xy,button:'left',clickCount:1})
   }
   await wait(()=>demoNpc.tagCount===1&&window.popCount>0)
   assert(await p.evaluate(()=>demoNpc.alertCount>0&&qa.peds.some(x=>x.alertTime>0&&x.zone!=='school')))
   assert(await p.evaluate(()=>qa.peds.filter(x=>x.zone==='school').every(x=>!x.alertTime)))
   assert(await p.evaluate(()=>qa.mode==='play'&&!qa.arcade&&!qa.field.duel&&!qa.field.job))
   await p.screenshot({path:'build/free-tag-'+(touch?'phone':'desktop')+'.jpg'})
   await wait(()=>demoNpc.tagTime===0&&Math.abs(demoNpc.m.position.y-.018)<.001)
   assert.deepEqual(await p.evaluate(()=>qa.shop.commerce.getState()),before)
   await p.evaluate(()=>qa.setFootPose({...qa.getFootPose(),x:world.school.x,z:world.school.z-5}))
   await wait(()=>document.getElementById('gearRow').hidden&&!qa.field.armed)
   assert.deepEqual(errors,[])
   await p.close()
  }
  console.log('FREE_TAG_BROWSER_PASS')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
