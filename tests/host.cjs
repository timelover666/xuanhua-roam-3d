// Verify the actual distributable over an ephemeral, loopback-only HTTP origin.
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright')
const bytes=fs.readFileSync(process.argv[2]||'宣化漫游3D.html')
const requests=[],errors=[]
const server=http.createServer((req,res)=>{
 requests.push(req.url)
 if(req.url!=='/'){res.writeHead(204);return res.end()}
 res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(bytes)
})
server.listen(0,'127.0.0.1',async()=>{
 let browser
 try{
  browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chromium.executablePath())?chromium.executablePath():'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',args:['--enable-gpu','--ignore-gpu-blocklist']})
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:320,height:568},deviceScaleFactor:2})
  page.on('pageerror',err=>errors.push(err.message))
  page.setDefaultTimeout(7500)
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.waitForSelector('#drive')
  const check=async sel=>{
    const blocked=await page.evaluate(selectors=>selectors.filter(s=>{
      const el=document.querySelector(s),r=el.getBoundingClientRect(),cx=r.left+r.width*.5,cy=r.top+r.height*.5
      return !r.width||r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1||!el.contains(document.elementFromPoint(cx,cy))
    }),sel)
    assert.deepEqual(blocked,[])
  }
  const wait=t=>page.waitForTimeout(t)
  for(const [width,height,left,top,bottom] of [[667,218,13,12,13],[668,240,44,12,21],[480,250,13,12,13],[320,568,13,12,13],[568,320,13,12,13],[375,610,13,47,34],[812,310,44,12,21],[393,763,13,59,34],[852,342,59,12,21]]){
    await page.setViewportSize({width,height})
    await page.evaluate(([sl,st,sb])=>{
      for(const [k,v] of Object.entries({sl,sr:sl,st,sb}))document.documentElement.style.setProperty('--'+k,v+'px')
    },[left,top,bottom])
    await wait(100)
    await check(['#drive','#walk','#race','#pictures','#help','#audio'])
    if(height<=290)await page.screenshot({path:'build/hometiny-'+width+'.jpg',scale:'css'})
    await page.tap('#drive');await wait(120)
    await check(['#mini','#map','#pause','#goTouch','#brakeTouch','#rideTouch','#stick','[data-do="KeyF"]'])
    await page.screenshot({path:'build/phone-'+width+'.jpg',scale:'css'})
    await page.tap('#pause');await page.tap('#buttons button:first-child')
    console.log(width,height,'pass')
  }
  console.log('HTTP requests',requests,'browser errors',errors)
  assert.deepEqual(errors,[])
 }catch(err){console.error(err);process.exitCode=1}
 finally{if(browser)await browser.close();server.close()}
})
