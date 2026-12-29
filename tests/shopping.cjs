'use strict'
// End-to-end browser test for the shopping interaction integrated with
// src/commerce.js + src/shopping.js + src/ui.js. Run with NODE_PATH pointing at
// the workspace-local playwright compatible shim (or real Playwright).
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium,devices}=require('playwright')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const B=path.resolve('build');const OUT=path.join(B,'shopping');fs.mkdirSync(OUT,{recursive:true})
const file=path.join(B,'shopping-test.html')
const html=fs.readFileSync('宣化漫游3D.html','utf8').replace('ui=makeUI(game,w,scene,camera,renderer)','window.test={game,w,scene,camera,renderer};ui=makeUI(game,w,scene,camera,renderer)')
fs.writeFileSync(file,html)
const url=pathToFileURL(file).href
const errors=[];const checks=[]
function ok(name){checks.push(name);console.log('PASS '+name)}
function watch(page){page.on('pageerror',e=>{errors.push('pageerror: '+e.message);console.error('PAGEERROR',e.message)});return page}
async function ready(page){await page.waitForFunction(()=>window.test&&document.getElementById('loading').hidden,null,{timeout:30000})}
async function fresh(page){await page.evaluate(()=>localStorage.clear());await page.reload();await ready(page)}
async function waitMode(page,m){await page.waitForFunction(x=>window.test.game.mode===x,m,{timeout:12000})}
async function anchorStart(page,type){
 return page.evaluate(type=>{
  const {game:g}=window.test
  g.start(false)
  const a=g.shop.anchors.find(a=>a.type===type)
  g.p.position.x=a.x;g.p.position.z=a.z;g.p.position.y=.017
  return {x:a.x,z:a.z,radius:a.radius,label:a.label}
 },type)
}
async function stateOf(page){
 return page.evaluate(()=>{const c=test.game.shop.commerce,s=c.getState(),b=c.getBasket(),bag=c.getBackpack();return {balance:s.balance,basketCount:b.count,basketTotal:b.total,basketIds:b.lines.map(l=>l.productId),backpack:bag.lines.map(l=>[l.productId,l.qty]),orders:s.orders.map(o=>({id:o.id,total:o.total})),stock:s.stock}})
}
async function autoMove(page,target){
 return page.evaluate(t=>{
  const s=test.game.shop;let steps=0
  for(;steps<2400;steps++){
   const q=s.localPlayer(),dx=t.x-q.x,dz=t.z-q.z
   if(Math.hypot(dx,dz)<=t.stop)break
   s.clearInput()
   if(dx>.12)s.press('KeyD');else if(dx<-.12)s.press('KeyA')
   if(dz>.12)s.press('KeyS');else if(dz<-.12)s.press('KeyW')
   s.update(1/75)
  }
  s.clearInput()
  return {steps,local:s.localPlayer(),near:s.nearestMarket()}
 },target)
}
async function shot(page,name){await page.screenshot({path:path.join(OUT,name+'.jpg'),quality:86});console.log('SHOT '+name+'.jpg')}
// The checkout button must be truly hittable at 1280×720 and on the 390×844
// phone viewport: inside the article clip, not covered by #modal, footer on-screen.
async function checkoutVisibility(page){
 return page.evaluate(()=>{
  const el=document.getElementById('shopCheckout'),art=document.querySelector('article')
  const r=el.getBoundingClientRect(),a=art.getBoundingClientRect()
  const x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y)
  return {viewport:[innerWidth,innerHeight],button:[r.left,r.top,r.right,r.bottom],article:[a.top,a.bottom],hit:hit===el||el.contains(hit),footer:document.getElementById('buttons').getBoundingClientRect().bottom}
 })
}

;(async()=>{
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-gpu']})
 try{
  // ---------------------------------------------------------------------------
  // A. Desktop: fruit stall complete purchase, idempotent order, cancel flow.
  // ---------------------------------------------------------------------------
  const page=watch(await browser.newPage({viewport:{width:1280,height:720}}));page.setDefaultTimeout(20000)
  await page.goto(url);await ready(page);await fresh(page)
  let a=await anchorStart(page,'fruit')
  await page.waitForFunction(()=>!document.getElementById('shopPrompt').hidden)
  assert.equal(await page.evaluate(()=>document.getElementById('shopPromptText').textContent),'白牛奶葡萄果摊')
  await shot(page,'01-fruit-prompt')
  await page.keyboard.press('e');await waitMode(page,'shop')
  assert.equal(await page.evaluate(()=>document.getElementById('heading').textContent),'南大街虚拟果摊')
  assert.match(await page.evaluate(()=>document.getElementById('body').innerText),/所有价格均为虚构游戏数值/)
  await page.locator('[data-shop-buy="fruit-white-grape"]').click()
  await page.locator('[data-shop-buy="fruit-apple"]').click()
  let st=await stateOf(page)
  assert.equal(st.basketCount,2);assert.equal(st.basketTotal,13);assert.equal(st.balance,100)
  assert.match(await page.evaluate(()=>document.getElementById('shopMsg').textContent),/已加入购物篮/)
  const cv=await checkoutVisibility(page)
  assert.equal(cv.viewport[0],1280);assert.equal(cv.viewport[1],720)
  assert.equal(cv.hit,true,'1280×720 checkout is clipped/covered: '+JSON.stringify(cv))
  assert(cv.button[3]<=cv.article[1]+0.5,'checkout below the article clip: '+JSON.stringify(cv))
  assert(cv.footer<=cv.viewport[1]+0.5&&cv.footer<=cv.article[1]+0.5,'footer off-screen: '+JSON.stringify(cv))
  console.log('CHECKOUT VISIBLE desktop '+JSON.stringify(cv))
  await shot(page,'02-fruit-cart');await shot(page,'20-checkout-visible-desktop')
  await page.locator('#shopCheckout').click()
  await page.waitForFunction(()=>test.game.shop.commerce.getOrders().length===1)
  st=await stateOf(page)
  assert.equal(st.balance,87);assert.equal(st.basketCount,0);assert.equal(st.orders.length,1);assert.equal(st.orders[0].id,'order-000001');assert.equal(st.orders[0].total,13)
  assert.deepEqual(st.backpack.sort(),[['fruit-apple',1],['fruit-white-grape',1]].sort())
  assert.match(await page.evaluate(()=>document.getElementById('shopMsg').textContent),/结账成功：订单 order-000001/)
  await shot(page,'03-fruit-paid')
  // Cancel a second selection: add pear, then clear; no money moves.
  await page.locator('[data-shop-buy="fruit-pear"]').click()
  assert.equal((await stateOf(page)).basketTotal,5)
  await page.locator('#shopClear').click()
  st=await stateOf(page)
  assert.equal(st.basketCount,0);assert.equal(st.balance,87)
  assert.match(await page.evaluate(()=>document.getElementById('shopMsg').textContent),/已取消本次选购，未扣款/)
  await shot(page,'04-fruit-cancelled')
  await page.locator('#buttons button:last-child').click();await waitMode(page,'play')
  assert.match(await page.evaluate(()=>document.getElementById('wallet').textContent),/87/)
  ok('desktop fruit: buy 2 → checkout → cancel selection; balance/backpack/order correct')
  // The wallet line doubles as the backpack entry point (余额 + 背包).
  await page.locator('#wallet').click();await waitMode(page,'shop')
  assert.equal(await page.evaluate(()=>document.getElementById('heading').textContent),'背包与余额')
  assert.match(await page.evaluate(()=>document.getElementById('body').innerText),/白牛奶葡萄\s*×1/)
  await shot(page,'04b-backpack')
  await page.locator('#buttons button:last-child').click();await waitMode(page,'play')
  ok('desktop wallet: balance line opens backpack dialog with virtual order summary')

  // ---------------------------------------------------------------------------
  // B. Insufficient balance is refused atomically and the UI explains it.
  // ---------------------------------------------------------------------------
  await fresh(page)
  const drained=await page.evaluate(()=>{const c=test.game.shop.commerce;c.addToBasket('guaihewei-crispy-duck',3);c.checkout();c.addToBasket('fruit-apple',2);c.checkout();return c.getBalance()})
  assert.equal(drained,0)
  await anchorStart(page,'fruit');await page.waitForFunction(()=>!document.getElementById('shopPrompt').hidden)
  await page.keyboard.press('e');await waitMode(page,'shop')
  await page.locator('[data-shop-buy="fruit-apple"]').click()
  const before=await stateOf(page)
  await page.locator('#shopCheckout').click()
  const after=await stateOf(page)
  assert.equal(after.balance,0);assert.equal(after.orders.length,before.orders.length);assert.equal(after.basketCount,1)
  assert.match(await page.evaluate(()=>document.getElementById('shopMsg').textContent),/余额不足.*未扣款/)
  await shot(page,'05-fruit-insufficient')
  await page.locator('#buttons button:last-child').click();await waitMode(page,'play')
  ok('desktop fruit: insufficient balance → refusal message, no deduction/order')

  // ---------------------------------------------------------------------------
  // C. Guaihewei chicken shop reuses the same counter flow.
  // ---------------------------------------------------------------------------
  await fresh(page);await anchorStart(page,'guaihewei')
  await page.waitForFunction(()=>!document.getElementById('shopPrompt').hidden)
  assert.equal(await page.evaluate(()=>document.getElementById('shopPromptText').textContent),'怪合味香酥鸡鸭（虚拟）')
  await page.keyboard.press('e');await waitMode(page,'shop')
  assert.equal(await page.evaluate(()=>document.getElementById('heading').textContent),'怪合味香酥鸡鸭（虚拟）')
  await shot(page,'06-chicken-dialog')
  await page.locator('[data-shop-buy="guaihewei-crispy-chicken"]').click()
  await page.locator('#shopCheckout').click()
  await page.waitForFunction(()=>test.game.shop.commerce.getOrders().length===1)
  st=await stateOf(page);assert.equal(st.balance,72);assert.deepEqual(st.backpack,[['guaihewei-crispy-chicken',1]])
  await page.locator('#buttons button:last-child').click();await waitMode(page,'play')
  ok('desktop Guaihewei: nearby prompt, chicken purchase 28, backpack/balance updated')

  // ---------------------------------------------------------------------------
  // D. Supermarket: enter, walk with keyboard, pick water, walk to cashier,
  //    checkout, escape back to the exact spot, refresh persistence.
  // ---------------------------------------------------------------------------
  await fresh(page);const start=await anchorStart(page,'market')
  await page.waitForFunction(()=>!document.getElementById('shopPrompt').hidden)
  assert.equal(await page.evaluate(()=>document.getElementById('shopPromptText').textContent),'宣化虚构超市（游戏）')
  await shot(page,'07-market-exterior')
  const beforePose=await page.evaluate(()=>{const g=test.game;return {x:g.p.position.x,z:g.p.position.z}})
  await page.keyboard.press('e');await waitMode(page,'market')
  assert.equal(await page.evaluate(()=>document.getElementById('market').hidden),false)
  assert.equal(await page.evaluate(()=>document.getElementById('hud').hidden),true)
  await shot(page,'08-market-entry')
  // real keyboard step: W for ~0.35 s must move north and draw the follow camera
  const z0=(await page.evaluate(()=>test.game.shop.localPlayer())).z
  await page.keyboard.down('w');await sleep(350);await page.keyboard.up('w');await sleep(80)
  const z1=(await page.evaluate(()=>test.game.shop.localPlayer())).z
  assert(z1<z0-.25,'keyboard W did not walk in the interior: '+z0+'→'+z1)
  const waterSpot=await page.evaluate(()=>test.game.shop.spots.find(s=>s.productId==='super-water'))
  let move=await autoMove(page,{x:waterSpot.x,z:waterSpot.z,stop:1.05})
  assert.equal(move.near&&move.near.type,'product');assert.equal(move.near.productId,'super-water')
  await sleep(100);await shot(page,'09-market-shelf')
  await page.keyboard.press('e');await sleep(200)
  st=await stateOf(page);assert.equal(st.basketCount,1);assert.equal(st.basketTotal,2)
  assert.match(await page.evaluate(()=>document.getElementById('mkToast').textContent),/已放入购物篮：矿泉水/)
  const cashier=await page.evaluate(()=>test.game.shop.cashier)
  move=await autoMove(page,{x:cashier.x,z:cashier.z,stop:1.15})
  assert.equal(move.near&&move.near.type,'cashier')
  await sleep(100);await shot(page,'10-market-cashier')
  await page.keyboard.press('e');await waitMode(page,'shop')
  assert.equal(await page.evaluate(()=>document.getElementById('heading').textContent),'虚拟收银台')
  await shot(page,'11-market-checkout')
  await page.locator('#shopCheckout').click()
  await page.waitForFunction(()=>test.game.shop.commerce.getOrders().length===1)
  st=await stateOf(page);assert.equal(st.balance,98);assert.equal(st.basketCount,0);assert.deepEqual(st.backpack,[['super-water',1]])
  assert.match(await page.evaluate(()=>document.getElementById('shopMsg').textContent),/结账成功/)
  await shot(page,'12-market-paid')
  await page.locator('#buttons button:last-child').click();await waitMode(page,'market')
  // Escape while inside leaves to the exact original sidewalk spot, no clipping,
  // and clears both keyboard and touch movement state.
  await page.keyboard.press('Escape');await waitMode(page,'play')
  const afterPose=await page.evaluate(()=>{const g=test.game;return {x:g.p.position.x,z:g.p.position.z,mode:g.mode,driving:g.driving,hit:!!test.w.wallHit(g.p.position.x,g.p.position.z,.34),keys:g.keys.size,input:g.shop.inputCount()}})
  assert(Math.abs(afterPose.x-beforePose.x)<1e-6&&Math.abs(afterPose.z-beforePose.z)<1e-6)
  assert.equal(afterPose.mode,'play');assert.equal(afterPose.driving,false);assert.equal(afterPose.hit,false);assert.equal(afterPose.keys,0);assert.equal(afterPose.input,0)
  await sleep(100);await shot(page,'13-market-exited')
  await page.reload();await ready(page)
  st=await stateOf(page);assert.equal(st.balance,98);assert.deepEqual(st.backpack,[['super-water',1]]);assert.equal(st.orders.length,1)
  assert.equal(await page.evaluate(()=>test.game.shop.inMarket),false)
  ok('supermarket: enter/walk/pick/cashier/pay/leave-restores-spot; refresh keeps balance+backpack')

  // F. Bicycle and race must not open a shop through the E / interact key,
  //    and the HUD prompt must stay hidden while mounted. Pause is inert too.
  await fresh(page)
  await page.evaluate(()=>{const g=test.game;g.start(true);const a=g.shop.anchors.find(x=>x.type==='fruit');g.car.position.set(a.x,.014,a.z)})
  await sleep(180)
  assert.equal(await page.evaluate(()=>document.getElementById('shopPrompt').hidden),true)
  await page.keyboard.press('e');await sleep(150)
  assert.equal(await page.evaluate(()=>test.game.mode),'play')
  assert.equal(await page.evaluate(()=>document.getElementById('modal').hidden),true)
  ok('bicycle: near the fruit stall, prompt hidden and E only handles the vehicle (not a shop)')
  await fresh(page)
  await page.evaluate(()=>{const g=test.game;g.start(true);g.beginRace();const a=g.shop.anchors.find(x=>x.type==='fruit');g.car.position.set(a.x,.014,a.z)})
  await sleep(250)
  assert.equal(await page.evaluate(()=>document.getElementById('shopPrompt').hidden),true)
  await page.keyboard.press('e');await sleep(120)
  assert.equal(await page.evaluate(()=>test.game.mode),'play')
  assert.equal(await page.evaluate(()=>test.game.racing),true)
  assert.equal(await page.evaluate(()=>document.getElementById('modal').hidden),true)
  await page.evaluate(()=>test.game.abortRace())
  ok('time trial: no shop prompt/interaction triggered while racing')
  await fresh(page)
  await anchorStart(page,'fruit');await page.waitForFunction(()=>!document.getElementById('shopPrompt').hidden)
  await page.keyboard.press('Escape');await waitMode(page,'pause')
  assert.equal(await page.evaluate(()=>document.getElementById('hud').hidden),true)
  await page.keyboard.press('e');await sleep(100)
  assert.equal(await page.evaluate(()=>test.game.mode),'pause')
  await page.keyboard.press('Escape');await waitMode(page,'play')
  ok('pause: shop HUD hidden and E cannot open a shop while paused')
  await page.close()

  // ---------------------------------------------------------------------------
  // G. Mobile touch: open the fruit shop from the touch prompt, buy via touch,
  //    then enter the market, walk with the touch D-pad, pick and leave.
  // ---------------------------------------------------------------------------
  const mp=watch(await browser.newPage({...devices['Pixel 7'],isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:2}))
  mp.setDefaultTimeout(20000)
  await mp.goto(url);await ready(mp)
  assert.equal(await mp.evaluate(()=>document.documentElement.classList.contains('touchMode')),true)
  await mp.tap('#walk');await waitMode(mp,'play')
  await anchorStart(mp,'fruit');await mp.waitForFunction(()=>!document.getElementById('shopPrompt').hidden)
  await shot(mp,'14-mobile-fruit-prompt')
  await mp.tap('#shopPrompt');await waitMode(mp,'shop')
  await shot(mp,'15-mobile-fruit-dialog')
  await mp.locator('[data-shop-buy="fruit-apple"]').tap();await mp.locator('[data-shop-buy="fruit-apple"]').tap()
  assert.equal((await stateOf(mp)).basketTotal,10)
  const mcv=await checkoutVisibility(mp)
  assert.equal(mcv.viewport[0],390);assert.equal(mcv.viewport[1],844)
  assert.equal(mcv.hit,true,'390×844 checkout is clipped/covered: '+JSON.stringify(mcv))
  assert(mcv.button[3]<=mcv.article[1]+0.5,'mobile checkout below the article clip: '+JSON.stringify(mcv))
  assert(mcv.footer<=mcv.viewport[1]+0.5,'mobile footer off-screen: '+JSON.stringify(mcv))
  console.log('CHECKOUT VISIBLE mobile '+JSON.stringify(mcv))
  await shot(mp,'15b-mobile-fruit-cart');await shot(mp,'21-checkout-visible-mobile')
  await mp.locator('#shopCheckout').tap()
  await mp.waitForFunction(()=>test.game.shop.commerce.getOrders().length===1)
  assert.equal((await stateOf(mp)).balance,90)
  await shot(mp,'16-mobile-fruit-paid')
  await mp.locator('#buttons button:last-child').tap();await waitMode(mp,'play')
  await anchorStart(mp,'market');await mp.waitForFunction(()=>!document.getElementById('shopPrompt').hidden)
  await mp.tap('#shopPrompt');await waitMode(mp,'market')
  assert.equal(await mp.evaluate(()=>document.getElementById('market').hidden),false)
  await shot(mp,'17-mobile-market')
  // hold the touch-up D-pad for a real multi-frame touch hold
  const ctx=await mp.context().newCDPSession(mp)
  const dpad=await mp.locator('[data-move="KeyW"]').boundingBox()
  const pt={x:dpad.x+dpad.width/2,y:dpad.y+dpad.height/2,id:1}
  const lz0=(await mp.evaluate(()=>test.game.shop.localPlayer())).z
  await ctx.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]})
  await sleep(480)
  await ctx.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await sleep(120)
  const lz1=(await mp.evaluate(()=>test.game.shop.localPlayer())).z
  assert(lz1<lz0-.5,'touch D-pad did not walk: '+lz0+'→'+lz1)
  const water=await mp.evaluate(()=>test.game.shop.spots.find(s=>s.productId==='super-water'))
  let mm=await autoMove(mp,{x:water.x,z:water.z,stop:1.05})
  assert.equal(mm.near&&mm.near.productId,'super-water')
  await sleep(120);await shot(mp,'18-mobile-market-shelf')
  await mp.locator('#mkPrompt').tap();await sleep(180)
  assert.equal((await stateOf(mp)).basketCount,1)
  await mp.locator('#mkBasket').tap();await waitMode(mp,'shop')
  assert.equal(await mp.evaluate(()=>document.getElementById('heading').textContent),'购物篮')
  await shot(mp,'19-mobile-basket')
  await mp.locator('#buttons button:last-child').tap();await waitMode(mp,'market')
  await mp.locator('#mkLeave').tap();await waitMode(mp,'play')
  const mpEnd=await mp.evaluate(()=>({mode:test.game.mode,hit:!!test.w.wallHit(test.game.p.position.x,test.game.p.position.z,.34),input:test.game.shop.inputCount()}))
  assert.equal(mpEnd.mode,'play');assert.equal(mpEnd.hit,false);assert.equal(mpEnd.input,0)
  ok('mobile touch: prompt tap, item tap, checkout tap, D-pad walk, basket dialog, leave → play')
  await mp.close()

  assert.deepEqual(errors,[])
  console.log('\nSHOPPING PASS '+checks.length+' checks: '+checks.join(' | '))
  console.log('SCREENSHOTS '+fs.readdirSync(OUT).filter(f=>f.endsWith('.jpg')).length+' in build/shopping/')
 }catch(err){console.error('SHOPPING FAIL',err.stack||err);process.exitCode=1}
 finally{await browser.close()}
})()
