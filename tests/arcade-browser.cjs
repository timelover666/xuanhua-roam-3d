// NODE_PATH=tests/support node tests/arcade-browser.cjs
const assert=require('node:assert/strict'),{chromium}=require('playwright')
const url=require('node:url').pathToFileURL(require('node:path').resolve('宣化漫游3D.html')).href
;(async()=>{
 const browser=await chromium.launch()
 try{
  for(const touch of [false,true]){
   const p=await browser.newPage({offline:true,hasTouch:touch,isMobile:touch,viewport:touch?{width:390,height:844}:{width:1280,height:720}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(()=>{
    let ui
    Object.defineProperty(window,'makeUI',{get:()=>ui,set:fn=>{ui=(g,...rest)=>{window.qa=g;return fn(g,...rest)}}})
   })
   await p.goto(url)
   const click=s=>touch?p.tap(s):p.click(s),shot=n=>p.screenshot({path:'build/arcade-'+n+'.jpg'})
   const phase=s=>p.waitForFunction(v=>qa.arcade?.phase===v,s,{timeout:18000})
   await p.waitForFunction(()=>window.qa&&document.getElementById('loading').hidden,null,{timeout:30000})
   await click('#arcade');await phase('menu');await shot(touch?'menu-phone':'menu')
   await click('.xa-menu [data-a=exit]');await phase('closed')
   await click('#drive');await click('#pause')
   const city=()=>p.evaluate(()=>[qa.mode,qa.driving,qa.active().uuid,qa.active().position.toArray(),qa.shop.commerce.getState()])
   const before=await city()
   await click('#arcadePause');await click('[data-mission=range]');await phase('playing')
   const cdp=await p.context().newCDPSession(p)
   if(touch){
    const point=async(s,id,dy=0)=>{const r=await p.locator('[data-a='+s+']').boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2+dy,id}}
    const fire=await point('touch-fire',1),stick=await point('stick',2,-28)
    const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    await send('touchStart',fire);await send('touchStart',fire,stick)
    await p.waitForFunction(()=>qa.arcade.core.player.z<15&&qa.arcade.core.shots>=2)
    await shot('portrait');await send('touchEnd')
    await click('[data-a=touch-reload]');await p.waitForFunction(()=>!!qa.arcade.core.reloading)
    await click('[data-a=touch-switch]');await p.setViewportSize({width:844,height:390})
    await p.waitForFunction(()=>qa.arcade.getDebug().weaponModel==='scatter')
    await shot('landscape')
   }else{
    const pos=await p.evaluate(()=>qa.arcade.worldToClient(0,-2))
    const mouse=down=>cdp.send('Input.dispatchMouseEvent',{type:down?'mousePressed':'mouseReleased',x:pos.x,y:pos.y,button:'left',clickCount:1})
    await mouse(true);await p.waitForFunction(()=>qa.arcade.core.kills>0);await mouse(false)
    assert((await p.evaluate(()=>qa.arcade.getDebug().stats.killFx))>0)
    await p.keyboard.press('q');await p.keyboard.press('q')
    await p.waitForFunction(()=>qa.arcade.getDebug().weaponModel==='orb')
    await shot('range')
   }
   console.log(touch,await p.evaluate(()=>qa.arcade.getDebug().renderer))
   await click('[data-a=pause]');await phase('paused')
   const time=()=>p.evaluate(()=>qa.arcade.core.timeLeft),left=await time()
   await p.waitForTimeout(250);assert.equal(await time(),left)
   await click('[data-a=resume]');await phase('playing')
   if(touch){
    await p.setViewportSize({width:390,height:844})
    await click('[data-a=pause]');await click('[data-a=break] [data-a=toMenu]')
    await click('[data-mission=range]')
    await p.waitForFunction(()=>qa.arcade.core.targets.length===3)
    const r=await p.locator('[data-a=touch-fire]').boundingBox()
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:3,x:r.x+r.width/2,y:r.y+r.height/2}]})
    await phase('complete');await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await shot('score');await click('[data-a=exit2]')
   }else{
    await p.keyboard.press('Escape');await click('[data-a=break] [data-a=toMenu]')
    await click('[data-mission=chase]');await phase('playing');await shot('chase')
    await p.keyboard.press('x')
   }
   await phase('closed');assert.deepEqual(await city(),before)
   await click('#buttons button:last-child')
   await p.waitForFunction(()=>qa.mode==='play')
   assert.deepEqual(errors,[]);await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
