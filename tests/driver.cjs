const {chromium}=require('playwright'),fs=require('node:fs')
const {resolve}=require('node:path'),{pathToFileURL}=require('node:url')
module.exports=async run=>{
const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chromium.executablePath())?chromium.executablePath():'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',args:['--no-first-run','--disable-background-networking','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
 page.on('pageerror',e=>console.log('ERROR',e.message,e.stack))
 page.on('console',msg=>console.log(msg.text().slice(0,500)))
 const shot=async n=>page.screenshot({path:'build/'+n+'.jpg',quality:90,timeout:35000})
 const url=pathToFileURL(resolve('宣化漫游3D.html')).href
 await run(page,shot,url)
}finally{await browser.close()}
}
