const fs=require('fs')
const src=fs.readFileSync('宣化漫游3D.html','utf8').replace('ui=makeUI(game,w,scene,camera,renderer)','window.test={game,w,scene,camera,renderer};ui=makeUI(game,w,scene,camera,renderer)')
fs.writeFileSync('build/inspect.html',src)
require('./driver.cjs')(async(page,shot,url)=>{
 await page.goto(new URL('build/inspect.html',url).href)
 await page.waitForFunction(()=>!!window.test,null,{timeout:5500})
 await page.waitForTimeout(500);await shot('covernew')
 await page.click('#drive')
 for(let [id,pos] of Object.entries({gate2:[.4,3.1,226,.15,7,180,58],bell2:[0,3.1,-128,0,10,-172,51],drum2:[-2.7,2.2,2,-1,10.5,-40,54],street2:[4,2.6,150,-6,5,110,69],street3:[-5,2,137,10,5.3,105,71]})){
   console.log(id,await page.evaluate(v=>{
    let {game:g,w,renderer,scene,camera}=test
    g.changeMode('pause');g.p.visible=false;g.car.visible=false;g.pin.visible=false
    document.querySelector('#modal').hidden=true;g.setView(v);w.update(camera,camera.position);renderer.render(scene,camera)
    return renderer.info.render
   },pos))
   await page.waitForTimeout(90);await shot(id)
 }
})
