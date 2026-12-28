const fs=require('node:fs')
require('./driver.cjs')(async(page,shot,url)=>{
 await page.addInitScript(()=>Object.defineProperty(window,'makeUI',{set(fn){this.reader=(game,w,scene,camera,renderer)=>{window.test={game,w,scene,camera,renderer};return fn(game,w,scene,camera,renderer)}},get(){return this.reader}}))
 await page.goto(url);await page.waitForFunction(()=>!!window.test&&document.getElementById('loading').hidden)
 await page.click('#drive')
 for(const [id,view] of Object.entries({loop:[22,63,0,0,1,-40,52],loop2:[10,69,-7,0,0,-40,52],gateView:[2.2,1.66,163.4,-1,1.4,156.9,63],riderView:[-2,1.35,156.95,.55,1.34,160,53]})){
  const data=await page.evaluate(([v,ring])=>{
    let {game:g,w,renderer:r,scene:s,camera:c}=test
    g.travel(2);g.changeMode('pause');g.pin.visible=false
    if(!ring){g.car.position.set(0,.014,159.6);g.car.rotation.y=.08}
    r.setPixelRatio(1);r.setSize(1920,1080,false)
    g.setView(v);w.update(c,c.position);r.render(s,c)
    return r.domElement.toDataURL('image/jpeg',.95).split(',')[1]
  },[view,id.startsWith('loop')])
  fs.writeFileSync('build/'+id+'.jpg', Buffer.from(data,'base64'))
 }
})
