const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const fs=require('fs')
const base=fs.readFileSync('宣化漫游3D.html','utf8')
const test=base.replace('ui=makeUI(game,w,scene,camera,renderer)','window.test={game,w,scene,camera,renderer};ui=makeUI(game,w,scene,camera,renderer)')
fs.writeFileSync('build/debug.html',test)
require('./driver.cjs')(async(page,shot,url)=>{
 page.setDefaultTimeout(5000)
 const errors=[]
 page.on('pageerror',err=>errors.push(String(err)))
 page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
 await page.goto(new URL('build/debug.html',url).href)
 await page.waitForTimeout(420);await shot('welcome')
 const press=code=>page.keyboard.press(code)
 const click=id=>page.locator(id).click()
 const mode=async m=>{assert.equal(await page.evaluate(()=>test.game.mode),m)}
 await click('#help');await mode('help');await shot('how')
 await press('Escape');await click('#audio');await click('#light')
 await shot('dusk')
 await click('#light')
 await click('#walk');await mode('play')
 await shot('onfoot')
 await page.keyboard.down('w');await page.waitForTimeout(450);await page.keyboard.up('w')
 console.log('walk',await page.evaluate(()=>test.game.p.position.z))
 assert(await page.evaluate(()=>test.game.p.position.z<218.7))
 await press('Space');await page.waitForTimeout(130);assert(await page.evaluate(()=>test.game.p.position.y>.12))
 await press('e');assert(await page.evaluate(()=>test.game.driving))
 await press('e');assert(!await page.evaluate(()=>test.game.driving))
 await press('e');await page.keyboard.down('w');await page.waitForTimeout(630);await page.keyboard.up('w')
 console.log('drive',await page.evaluate(()=>test.game.speed))
 assert(await page.evaluate(()=>test.game.speed>1))
 await press('Escape');await mode('pause');await shot('pause')
 await press('Escape');await mode('play')
 for(let i=0;i<4;i++){
   await press('m');await mode('atlas');if(!i)await shot('atlas')
   await click('[data-spot="'+i+'"]');await mode('play')
   await page.waitForTimeout(200);await shot('landmark'+i)
   await press('f');await mode('photo');await page.waitForTimeout(410);await shot('post'+i)
   await press('Enter');await mode('play')
 }
 assert.equal(await page.evaluate(()=>test.game.completed),4)
 await page.reload();await page.waitForTimeout(130)
 assert.equal(await page.evaluate(()=>test.game.completed),4)
 await click('#pictures');await shot('album');await click('[data-card="1"]');await mode('photo')
 await press('Escape');await mode('gallery');await press('Escape');await mode('home')
 await click('#race');await press('Enter');await mode('play')
 console.log('race',await page.evaluate(()=>{
  let g=test.game
  const steps=[], press=(code,b)=>{if(b)g.keys.add(code);else g.keys.delete(code)}
  for(let j=0;j<75*130&&g.racing;j++){
    const aim=g.destination(),y=g.car.rotation.y,pos=g.car.position
    let dd=Math.hypot(aim.x-pos.x,aim.z-pos.z),dir=Math.atan2(pos.x-aim.x,pos.z-aim.z)
    let a=Math.atan2(Math.sin(dir-y),Math.cos(dir-y))
    let speed=dd<24||Math.abs(a)>.22?6:15
    press('KeyW',g.speed<speed);press('Space',g.speed>speed+2)
    press('KeyA',a>.033);press('KeyD',a<-.033)
    g.update(1/75)
    if(g.index>steps.length)steps.push([g.index,pos.x.toFixed(1),pos.z.toFixed(1)])
  }
  g.keys.clear()
  return [steps,g.car.position.toArray(),g.mode,g.elapsed]
 }))
 await page.waitForTimeout(160);await shot('finish')
 await mode('finish')
 console.log('PASS - continuous ride through the gate, around the drum tower and to the bell tower, 4 photo saves, pause, movement, offline',errors)
 assert.deepEqual(errors,[])
})
