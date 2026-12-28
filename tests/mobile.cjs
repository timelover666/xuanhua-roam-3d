const {chromium,devices}=require('playwright'),{pathToFileURL}=require('node:url'),{resolve}=require('node:path'),fs=require('node:fs')
const assert=require('node:assert/strict')
const url=pathToFileURL(resolve('宣化漫游3D.html')).href
const errors=[]
async function start(){
 const b=await chromium.launch({headless:true,executablePath:fs.existsSync(chromium.executablePath())?chromium.executablePath():'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=metal']})
 try{
 for(let [name,width,height] of [['iPhone 13',390,844],['Pixel 7',800,360]]){
 const type=name.startsWith('i')?'ios':'android'
 const p=await b.newPage({...devices[name],isMobile:true,hasTouch:true,viewport:{width,height},offline:true,deviceScaleFactor:2})
 p.setDefaultTimeout(4500)
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 await p.addInitScript(()=>Object.defineProperty(window,'makeUI',{set(fn){this.makeWithCheck=(game,w,scene,camera,renderer)=>{window.test={game,w,scene,camera,renderer};return fn(game,w,scene,camera,renderer)}},get(){return this.makeWithCheck}}))
 await p.goto(url);await p.waitForFunction(()=>!!window.test&&document.getElementById('loading').hidden)
 const cs=await p.context().newCDPSession(p)
 const ev=(type,pts=[])=>cs.send('Input.dispatchTouchEvent',{type,touchPoints:pts})
 const at=async(s,id,dx=0,dy=0)=>{let r=await p.locator(s).boundingBox();assert(r,s+' unavailable');return {id,x:r.x+r.width*(.5+dx),y:r.y+r.height*(.5+dy)}}
 const wait=t=>p.waitForTimeout(t),shot=async n=>{await wait(90);await p.screenshot({path:'build/'+type+n+'.jpg',quality:90,scale:'css'})}
 const tap=async s=>{await p.locator(s).tap();await wait(120)}
 const state=()=>p.evaluate(()=>{let a=test.game;return {mode:a.mode,v:a.speed,y:a.car.rotation.y,z:a.car.position.z,px:a.p.position.x,py:a.p.position.y,ride:a.driving,u:a.stick.x,keys:[...a.keys],h:test.renderer.domElement.height,w:test.renderer.domElement.width}})
 const press=async(s,t)=>{await ev('touchStart',[await at(s,1)]);await wait(t);await ev('touchEnd')}
 await shot('Home');await tap('#drive');await shot('Ride')
 const gas=await at('#goTouch',1),stick=await at('#stick',2,.28,0)
 await ev('touchStart',[gas]);await wait(450)
 await ev('touchStart',[gas,stick]);await wait(480)
 const during=await state();console.log(type,'multi',during)
 assert(during.v>0&&during.y<-.025&&during.u<-.35&&during.keys.includes('KeyW'))
 await ev('touchEnd',[stick]);await wait(80);let release=await state();console.log('release',release)
 assert(release.u===0&&release.keys.includes('KeyW'));await ev('touchEnd')
 await press('#brakeTouch',850);assert((await state()).v<.1)
 await tap('#rideTouch');await shot('Foot');assert(!(await state()).ride)
 await ev('touchStart',[await at('#brakeTouch',1)]);await wait(185);assert((await state()).py>.12);await ev('touchEnd');await wait(680)
 await tap('#rideTouch');assert((await state()).ride)
 await tap('#map');await shot('Map');await tap('[data-spot="2"]');await shot('Drum')
 await tap('[data-do="KeyF"]');await wait(435);assert.equal((await state()).mode,'photo');await shot('Photo')
 await tap('#close');await tap('#pause');await shot('Pause');assert.equal((await state()).mode,'pause');await tap('#close')
 await ev('touchStart',[await at('#goTouch',1)]);await wait(150)
 await p.setViewportSize({width:height,height:width});await wait(260);await ev('touchCancel')
 const rotated=await state();console.log('rotated',rotated)
 assert(!rotated.keys.length&&rotated.u===0&&(rotated.w>rotated.h)===(height>width));await shot('Rotated')
 await tap('#pause');await tap('#buttons button:first-child')
 await tap('#race');await shot('Race');await tap('#buttons button:last-child')
 await wait(100);assert(await p.evaluate(()=>test.game.racing))
 await tap('[data-do="KeyR"]');assert((await p.evaluate(()=>test.game.elapsed))>=2)
 await tap('#pause');await tap('#leave');assert(await p.evaluate(()=>!test.game.racing))
 await p.close()
 }
 assert.deepEqual(errors,[]);console.log('MOBILE PASS')
 }finally{await b.close()}
}
start().catch(e=>{console.error(e);process.exitCode=1})
