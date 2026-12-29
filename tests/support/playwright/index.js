// Workspace-local, dependency-free Playwright-compatible subset over the Chrome
// DevTools Protocol. It exists only so the repository's existing browser tests
// can run without installing Playwright. It is never included in the game build.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process')
const EDGE='/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
class CDP{
 constructor(wsUrl){this.ws=new WebSocket(wsUrl);this.seq=0;this.pending=new Map();this.listeners=[];this.ready=new Promise((res,rej)=>{this.ws.addEventListener('open',res);this.ws.addEventListener('error',rej)});this.ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=this.pending.get(m.id);if(!p)return;this.pending.delete(m.id);m.error?p.reject(new Error(m.error.message+' '+JSON.stringify(m.error.data||''))):p.resolve(m.result)}else for(const l of this.listeners)l(m)})}
 send(method,params={},sessionId){const id=++this.seq;return new Promise((res,rej)=>{this.pending.set(id,{resolve:res,reject:rej});this.ws.send(JSON.stringify(sessionId?{id,method,params,sessionId}:{id,method,params}))})}
 on(fn){this.listeners.push(fn)}
}
function keyInfo(k){
 const map={Escape:['Escape',27],Enter:['Enter',13],Space:[' ',32],Tab:['Tab',9],Backspace:['Backspace',8],ArrowUp:['ArrowUp',38],ArrowDown:['ArrowDown',40],ArrowLeft:['ArrowLeft',37],ArrowRight:['ArrowRight',39],Shift:['Shift',16],ShiftLeft:['Shift',16],ShiftRight:['Shift',16]}
 if(map[k])return {key:map[k][0],code:k==='Space'?'Space':k,windowsVirtualKeyCode:map[k][1]}
 if(k.length===1){const u=k.toUpperCase();return {key:k,code:/[a-z]/i.test(k)?'Key'+u:/[0-9]/.test(k)?'Digit'+k:k,windowsVirtualKeyCode:u.charCodeAt(0)}}
 return {key:k,code:k,windowsVirtualKeyCode:0}
}
class Page{
 constructor(browser,ctx,target,session,opts={}){
  this.browser=browser;this.ctx=ctx;this.target=target;this.session=session;this.timeout=browser.defaultTimeout||7500
  this.handlers={pageerror:[],console:[],request:[],response:[]};this.frameId=null
  browser.cdp.on(m=>{if(m.sessionId!==session)return
   if(m.method==='Runtime.exceptionThrown'){const d=m.params.exceptionDetails;const msg=d.exception?.description||d.text||'page error';for(const f of this.handlers.pageerror)f(new Error(msg))}
   if(m.method==='Runtime.consoleAPICalled'){const t=m.params.args.map(a=>a.value!==undefined?a.value:a.description||'').join(' ');for(const f of this.handlers.console)f({text:()=>t})}
   if(m.method==='Network.requestWillBeSent'){const u=m.params.request.url;if(!u.startsWith('data:')&&!u.startsWith('blob:'))for(const f of this.handlers.request)f({url:()=>u})}
   if(m.method==='Network.responseReceived'){for(const f of this.handlers.response)f({url:()=>m.params.response.url,status:()=>m.params.response.status})}
  })
 }
 on(ev,fn){this.handlers[ev]?.push(fn);return this}
 setDefaultTimeout(t){this.timeout=t}
 async call(method,params){return this.browser.cdp.send(method,params,this.session)}
 async init(){await this.call('Page.enable');await this.call('Runtime.enable');await this.call('Network.enable');await this.call('Log.enable');const r=await this.call('Page.getFrameTree');this.frameId=r.frameTree.frame.id}
 async _applyOptions(o={}){
  this.deviceScaleFactor=o.deviceScaleFactor||1;this.isMobile=!!o.isMobile;this.hasTouch=!!o.hasTouch
  if(o.viewport||o.width){const w=(o.viewport||o).width,h=(o.viewport||o).height;this.viewport={width:w,height:h};await this.call('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:o.deviceScaleFactor||1,mobile:!!o.isMobile,screenWidth:w,screenHeight:h})}
  if(o.hasTouch!==undefined||o.isMobile!==undefined)await this.call('Emulation.setTouchEmulationEnabled',{enabled:!!(o.hasTouch||o.isMobile),maxTouchPoints:5})
  if(o.offline)await this.call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
 }
 async goto(url,opts={}){const r=await this.call('Page.navigate',{url});if(r.errorText)throw new Error('navigation failed: '+r.errorText);await this.waitLoad(opts.timeout||this.timeout)}
 async waitLoad(timeout=this.timeout){const end=Date.now()+timeout;for(;;){try{const r=await this.evaluateRaw('document.readyState');if(r==='complete'){await sleep(30);return}}catch{}if(Date.now()>end)throw new Error('load timeout');await sleep(40)}}
 async navigateNoWait(url){return this.call('Page.navigate',{url})}
 async evaluateRaw(expression){const r=await this.call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result?.value}
 async evaluate(fn,arg){let expr;if(typeof fn==='string')expr=fn;else expr='('+fn.toString()+')('+(arg===undefined?'':JSON.stringify(arg))+')';return this.evaluateRaw(expr)}
 async waitForTimeout(ms){await sleep(ms)}
 async waitForFunction(fn,arg,opts){const timeout=(opts&&opts.timeout)||this.timeout,end=Date.now()+timeout;let lastErr;for(;;){try{const v=await this.evaluate(fn,arg);if(v)return v}catch(e){lastErr=e}if(Date.now()>end)throw lastErr||new Error('waitForFunction timeout');await sleep(40)}}
 async waitForSelector(sel,opts={}){
  if(opts.state==='attached')return this.waitForFunction(s=>!!document.querySelector(s),sel,opts)
  return this.waitForFunction(s=>{const el=document.querySelector(s);if(!el)return false;const r=el.getBoundingClientRect(),st=getComputedStyle(el);return r.width>0&&r.height>0&&st.visibility!=='hidden'&&st.display!=='none'},sel,opts)
 }
 async _actionable(sel,timeout=this.timeout){
  const end=Date.now()+timeout
  for(;;){
   const ok=await this.evaluate(s=>{const el=document.querySelector(s);if(!el)return null;const r=el.getBoundingClientRect();const cx=r.left+r.width/2,cy=r.top+r.height/2;if(r.width<1||r.height<1||r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1){el.scrollIntoView({block:'center',inline:'center'});return null}const hit=document.elementFromPoint(cx,cy);if(!hit||!(el===hit||el.contains(hit)))return null;return {x:cx,y:cy,width:r.width,height:r.height}},sel)
   if(ok)return ok
   if(Date.now()>end)throw new Error('element not actionable: '+sel)
   await sleep(40)
  }
 }
 async addInitScript(fn,arg){const source=typeof fn==='string'?fn:'('+fn.toString()+')('+(arg===undefined?'':JSON.stringify(arg))+')';return this.call('Page.addScriptToEvaluateOnNewDocument',{source})}
 async setContent(html){await this.call('Page.setDocumentContent',{frameId:this.frameId,html});await sleep(30)}
 async reload(){await this.call('Page.reload');await this.waitLoad()}
 async close(){try{await this.browser.cdp.send('Target.disposeBrowserContext',{browserContextId:this.ctx},undefined)}catch{}this.browser.pages.delete(this)}
 locator(sel){const p=this;return {async click(o={}){return p.mouseClick(sel,o)},async tap(){return p.touchTap(sel)},async boundingBox(){return p.evaluate(s=>{const el=document.querySelector(s);if(!el)return null;const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}},sel)},async waitFor(){return p.waitForSelector(sel)},async count(){return p.evaluate(s=>document.querySelectorAll(s).length,sel)},async innerText(){return p.evaluate(s=>document.querySelector(s)?.innerText||'',sel)}}}
 async mouseClick(sel,o={}){const b=await this._actionable(sel);const x=b.x,y=b.y;await this.call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});await this.call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await this.call('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});await sleep(o.delay||50)}
 async click(sel,o={}){return this.mouseClick(sel,o)}
 async tap(sel){return this.touchTap(sel)}
 async touchTap(sel){const b=await this._actionable(sel);const x=b.x,y=b.y;await this.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await sleep(40);await this.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(60)}
 async setViewportSize(v){this.viewport=v;await this.call('Emulation.setDeviceMetricsOverride',{width:v.width,height:v.height,deviceScaleFactor:this.deviceScaleFactor||1,mobile:!!this.isMobile,screenWidth:v.width,screenHeight:v.height});await sleep(30)}
 async screenshot(opts={}){const r=await this.call('Page.captureScreenshot',{format:'jpeg',quality:opts.quality||90,captureBeyondViewport:false});const data=Buffer.from(r.data,'base64');if(opts.path){fs.mkdirSync(path.dirname(opts.path),{recursive:true});fs.writeFileSync(opts.path,data)}return data}
 context(){const p=this;return {async newCDPSession(){return {send:(method,params)=>p.call(method,params)}}}}
 get keyboard(){const p=this;return {async press(k,o={}){await p.keyDown(k);if(!o.delay)await sleep(15);await p.keyUp(k)},async down(k){await p.keyDown(k)},async up(k){await p.keyUp(k)}}}
 _key(k,type){const i=keyInfo(k);let mod=0;if(i.windowsVirtualKeyCode>=16&&i.windowsVirtualKeyCode<=18)mod=8;return this.call('Input.dispatchKeyEvent',{type,key:i.key,code:i.code,windowsVirtualKeyCode:i.windowsVirtualKeyCode,nativeVirtualKeyCode:i.windowsVirtualKeyCode,modifiers:k==='Shift'?0:0,text:type==='keyDown'&&k.length===1?k:undefined,unmodifiedText:undefined})}
 async keyDown(k){return this._key(k,'keyDown')}
 async keyUp(k){return this._key(k,'keyUp')}
 async mouseMove(x,y){return this.call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y})}
 async wheel(deltaY){return this.call('Input.dispatchMouseEvent',{type:'mouseWheel',x:this.viewport.width/2,y:this.viewport.height/2,deltaX:0,deltaY})}
}
class Browser{
 constructor(proc,cdp,userDir,opts){this.proc=proc;this.cdp=cdp;this.userDir=userDir;this.opts=opts;this.pages=new Set();this.defaultTimeout=7500;this.browserContextId=null}
 async newPage(opts={}){const {browserContextId}=await this.cdp.send('Target.createBrowserContext',{disposeOnDetach:false});const {targetId}=await this.cdp.send('Target.createTarget',{url:'about:blank',browserContextId});const {sessionId}=await this.cdp.send('Target.attachToTarget',{targetId,flatten:true});const page=new Page(this,browserContextId,targetId,sessionId,opts);this.pages.add(page);await page.init();await page._applyOptions(opts);if(opts.userAgent)await page.call('Emulation.setUserAgentOverride',{userAgent:opts.userAgent});return page}
 async close(){for(const p of [...this.pages]){try{await this.cdp.send('Target.disposeBrowserContext',{browserContextId:p.ctx})}catch{}}try{await this.cdp.send('Browser.close')}catch{}try{this.proc.kill('SIGTERM')}catch{}await sleep(100);try{fs.rmSync(this.userDir,{recursive:true,force:true})}catch{}}
}
async function launch(opts={}){
 const exe=fs.existsSync(opts.executablePath||'')?opts.executablePath:EDGE
 const userDir=fs.mkdtempSync(path.join(os.tmpdir(),'xh-edge-'))
 const args=['--headless=new','--remote-debugging-port=0','--user-data-dir='+userDir,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--mute-audio','--hide-scrollbars','--autoplay-policy=no-user-gesture-required']
 for(const a of opts.args||[])if(!a.startsWith('--user-data-dir'))args.push(a)
 args.push('about:blank')
 const proc=cp.spawn(exe,args,{stdio:['ignore','ignore','pipe']})
 let buf='',wsUrl=null
 const got=new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('Edge launch timeout')),15000);proc.stderr.on('data',d=>{buf+=d;const m=buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);if(m){wsUrl=m[1];clearTimeout(t);res()}});proc.on('exit',c=>{if(!wsUrl)rej(new Error('Edge exited '+c+' '+buf.slice(-500)))})})
 await got
 const cdp=new CDP(wsUrl);await cdp.ready
 const b=new Browser(proc,cdp,userDir,opts);b.logs=()=>buf
 return b
}
const devices={
 'iPhone 13':{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',viewport:{width:390,height:664},deviceScaleFactor:2,isMobile:true,hasTouch:true},
 'Pixel 7':{userAgent:'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',viewport:{width:412,height:839},deviceScaleFactor:2,isMobile:true,hasTouch:true}
}
const chromium={launch,executablePath:()=>'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',connect:null}
module.exports={chromium,devices}
