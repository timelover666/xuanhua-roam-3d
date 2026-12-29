// NODE_PATH=tests/support node tests/field.cjs
const assert=require('node:assert/strict'),{chromium}=require('playwright')
const url=require('node:url').pathToFileURL(require('node:path').resolve('宣化漫游3D.html')).href
;(async()=>{
 const browser=await chromium.launch()
 try{
  for(const touch of [false,true]){
   const p=await browser.newPage({offline:true,isMobile:touch,hasTouch:touch,viewport:touch?{width:390,height:844}:{width:1280,height:720}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(()=>{
    let ui
    Object.defineProperty(window,'makeUI',{get:()=>ui,set:fn=>{ui=(g,w,s,c,r)=>{
     window.qa=g;window.cam=c;window.world=w;return fn(g,w,s,c,r)
    }}})
   })
   await p.goto(url)
   const wait=fn=>p.waitForFunction(fn,null,{timeout:30000})
   const act=(key,id)=>touch?p.tap('#'+id):p.keyboard.press(key)
   const shot=n=>p.screenshot({path:'build/field-'+n+'.jpg'})
   await wait(()=>window.qa&&document.getElementById('loading').hidden)
   await (touch?p.tap('#walk'):p.click('#walk'))
   await wait(()=>qa.mode==='play'&&!document.getElementById('gearRow').hidden)
   const state=()=>p.evaluate(()=>qa.shop.commerce.getState()),before=await state()
   const cdp=await p.context().newCDPSession(p)
   const pulse=async()=>{
    if(touch)return p.tap('#pulseFire')
    const xy=await p.evaluate(()=>{
     const v=qa.field.point.clone().project(cam)
     return {x:(1+v.x)*innerWidth/2,y:(1-v.y)*innerHeight/2}
    })
    for(const type of ['mousePressed','mouseReleased'])
     await cdp.send('Input.dispatchMouseEvent',{type,...xy,button:'left',clickCount:1})
   }
   await act('h','equip');await wait(()=>qa.field.armed)
   await wait(()=>document.getElementById('pulseInfo').textContent.includes('AK-47'))
   await shot(touch?'ak-phone':'ak-desktop')
   await pulse();await wait(()=>qa.field.score===100&&qa.mode==='play')
   await act('r','charge');await wait(()=>!!qa.field.core.reloading)
   assert(await p.evaluate(()=>{
    const palm=qa.p.bones.arms.find(b=>b.s>0).hand.getObjectByName('PalmR')
    const gun=qa.p.parent.getObjectByName('xh-emitter-pulse')
    const grip=gun.children.find(m=>m.position.y===-.28)
    const center=palm.localToWorld(palm.geometry.boundingBox.getCenter(new THREE.Vector3()))
    return gun.visible&&grip.getWorldPosition(new THREE.Vector3()).distanceTo(center)<.01
   }),'掌心与握把中心应相距不到 0.01 游戏单位')
   await wait(()=>qa.field.core.currentWeapon.ammo===18)
   await act('q','cycle');await act('q','cycle')
   await wait(()=>qa.field.core.weaponIndex===2)
   await act('e','rideTouch');await wait(()=>qa.driving&&!qa.field.armed)
   await act('e','rideTouch');await wait(()=>!qa.driving)
   await act('h','equip');await act('c','focusBot')
   await shot(touch?'portrait':'desktop')
   if(touch){
    await p.setViewportSize({width:844,height:390})
    const pt=async(sel,id,dy=0)=>{
     const b=await p.locator(sel).boundingBox()
     return {id,x:b.x+b.width/2,y:b.y+b.height/2+dy}
    }
    const stick=await pt('#stick',1,-40),fire=await pt('#pulseFire',2)
    const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    await send('touchStart',stick);await send('touchStart',stick,fire)
    await wait(()=>qa.p.position.z>752&&qa.field.core.shots>1)
    await shot('landscape')
    await wait(()=>qa.p.position.z>777||qa.field.score>100)
    await send('touchEnd')
   }else{
    await p.keyboard.down('w');await wait(()=>qa.p.position.z>777);await p.keyboard.up('w')
   }
   if(await p.evaluate(()=>!!qa.field.job))await act('c','focusBot')
   for(let i=0;i<12&&await p.evaluate(()=>!!qa.field.job);i++){
    await pulse();await p.waitForTimeout(330)
   }
   assert(await p.evaluate(()=>!qa.field.job&&qa.field.score>400&&!qa.arcade&&qa.mode==='play'))
   await act('h','equip');await wait(()=>!qa.field.armed)
   assert.deepEqual(await state(),before)
   await p.evaluate(()=>qa.setFootPose({...qa.getFootPose(),x:403.08,z:748.5,yaw:0,pitch:0}))
   await act('h','equip');await wait(()=>!document.getElementById('duel').hidden)
   await act('y','duel');await wait(()=>qa.field.duel?.step>0)
   await shot(touch?'duel-phone':'duel')
   await wait(()=>qa.field.duel?.shield===3)
   const base=await p.evaluate(()=>qa.field.score)
   await wait(()=>qa.field.core.cooldown===0&&!qa.field.core.reloading)
   await pulse();await wait(()=>qa.field.duel?.stun>0&&qa.field.duel.hp===4)
   for(let i=0;i<5&&await p.evaluate(()=>qa.field.duel?.hp>0);i++){
    await wait(()=>qa.field.core.cooldown===0&&!qa.field.core.reloading);await pulse()
    await p.waitForTimeout(120)
   }
   await wait(()=>qa.field.duel?.down>.4)
   assert.equal(await p.evaluate(()=>qa.field.score),base+500)
   await wait(()=>!qa.field.duel&&!document.getElementById('duel').hidden)
   await act('y','duel');await wait(()=>qa.field.duel?.hp===6)
   await act('h','equip');await wait(()=>!qa.field.duel)
   assert.deepEqual(await state(),before)
   await p.evaluate(()=>qa.setFootPose({...qa.getFootPose(),x:world.school.x,z:world.school.z-5}))
   await wait(()=>document.getElementById('gearRow').hidden)
   await p.keyboard.press('h')
   assert(await p.evaluate(()=>!qa.field.armed&&!qa.field.job))
   assert.deepEqual(errors,[]);await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
