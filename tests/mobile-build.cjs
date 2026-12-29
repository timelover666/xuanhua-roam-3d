// Mobile single-file build + road-network integration test. Serves the actual
// distributable over an ephemeral loopback HTTP origin (the same user entry as
// tests/host.cjs), then drives the real gate with touch input in landscape and
// portrait. No test hooks are written into the delivered HTML.
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),{chromium,devices}=require('playwright')
const bytes=fs.readFileSync('宣化漫游3D.html')
const html=bytes.toString('utf8')
const requests=[]
const server=http.createServer((req,res)=>{
 requests.push(req.url)
 if(req.url!=='/'){res.writeHead(204);return res.end()}
 res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(bytes)
})
server.listen(0,'127.0.0.1',async()=>{
 let browser
 const errors=[],foreign=[]
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 try{
  // Static single-file assertions.
  // Public variant uses procedural models and never embeds private GLBs.
  assert(bytes.length<8*1024*1024,'single file unexpectedly large')
  assert(!html.includes('window.XH_MODEL_SOURCES='),'private models must not be embedded')
  assert(html.includes('makePerson')&&html.includes('makeEBike'),'procedural models missing')
  assert(html.includes('window.XUANHUA_MAP='),'map data not embedded')
  assert(html.includes('OpenStreetMap contributors'),'ODbL attribution missing')
  assert(!/<script[^>]+src=/i.test(html),'external script tag')
  assert(!/<link[^>]+href=/i.test(html),'external link tag')
  assert(html.includes('window.makeWorld=makeWorld')&&html.includes('window.makeUI=makeUI'))
  browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chromium.executablePath())?chromium.executablePath():'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',args:['--enable-gpu','--ignore-gpu-blocklist']})
  const page=await browser.newPage({...devices['Pixel 7'],isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:2})
  page.setDefaultTimeout(15000)
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('request',r=>{const u=r.url();if(!u.startsWith('http://127.0.0.1:'+server.address().port)&&!u.startsWith('data:')&&!u.startsWith('blob:'))foreign.push(u)})
  page.on('console',m=>{const t=m.text();if(t.includes('WebGL')&&t.includes('error'))errors.push(t)})
  await page.addInitScript(()=>Object.defineProperty(window,'makeUI',{set(fn){this.__ui=function(game,w,scene,camera,renderer){window.test={game,w,scene,camera,renderer};return fn(game,w,scene,camera,renderer)}},get(){return this.__ui}}))
  await page.goto('http://127.0.0.1:'+server.address().port+'/')
  await page.waitForFunction(()=>window.test&&document.getElementById('loading').hidden)
  const mobile=await page.evaluate(()=>{
    const {game:g,w,renderer:r}=window.test,C=XuanhuaCity
    return {touch:document.documentElement.classList.contains('touchMode'),mode:g.mode,driving:g.driving,
      stats:C.MAP.stats,points:g.points.length,race:g.race.length,seeds:w.crowdSeeds.length,peds:g.peds.length,
      bound:w.walls.length,cells:w.cells.length,size:[r.domElement.width,r.domElement.height]}
  })
  assert(mobile.touch&&mobile.mode==='home')
  assert.deepEqual(mobile.stats,{roads:191,roadEdges:1198,wallSegments:18,parks:4,publicFootprints:13,generatedResidential:1281,waterBodies:1,landusePolygons:33,generatedBuildingsNotReal:true})
  assert.equal(mobile.points,4);assert.equal(mobile.race,11)
  assert(mobile.seeds>=80&&mobile.peds===mobile.seeds,'phase-1 mobile crowd seeds')
  assert(mobile.bound>1400&&mobile.cells>100,'collision/culling grid')
  // Enter via the actual touch button, hold the touch accelerator through the
  // 拱极楼 tunnel, and verify that the car moved north and rendered the whole map.
  await page.tap('#drive')
  await page.waitForFunction(()=>window.test.game.mode==='play'&&window.test.game.driving)
  const cs=await page.context().newCDPSession(page)
  const box=await page.locator('#goTouch').boundingBox()
  const gas={x:box.x+box.width/2,y:box.y+box.height/2,id:1}
  await cs.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gas]})
  await wait(5800)
  const after=await page.evaluate(()=>{const {game:g,renderer:r}=window.test;return {x:g.car.position.x,z:g.car.position.z,speed:g.speed,calls:r.info.render.calls,tri:r.info.render.triangles,frame:r.info.render.frame}})
  await cs.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const gate=await page.evaluate(()=>XuanhuaCity.L.gate)
  assert(after.speed>.5,'touch accelerator did not move the scooter')
  assert(after.z<gate.z-2,'did not ride through 拱极楼 tunnel ('+after.z.toFixed(1)+' vs '+gate.z+')')
  assert(after.calls<1600,'mobile draw calls too high: '+after.calls)
  assert(after.tri<900000,'mobile triangles too high: '+after.tri)
  // Landscape keeps the single renderer and the touch mode; a rotation releases input.
  await page.setViewportSize({width:844,height:390});await wait(250)
  const land=await page.evaluate(()=>({w:window.test.renderer.domElement.width,h:window.test.renderer.domElement.height,touch:document.documentElement.classList.contains('touchMode'),mode:window.test.game.mode}))
  assert(land.w>land.h&&land.touch&&land.mode==='play')
  assert.deepEqual(errors,[])
  assert.deepEqual(foreign,[])
  assert.deepEqual(requests,['/'])
  console.log('MOBILE BUILD PASS',JSON.stringify({singleFileKB:Math.round(bytes.length/1024),requests:requests.length,mobile,after,landscape:land}))
 }catch(err){console.error(err);process.exitCode=1}
 finally{if(browser)await browser.close();server.close()}
})
