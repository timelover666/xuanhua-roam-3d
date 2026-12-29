;(()=>{
const $=id=>document.getElementById(id),T=THREE,pi=Math.PI,C=XuanhuaCity
const clock=v=>Math.floor(v/60)+':'+(v%60).toFixed(2).padStart(5,'0')
function makeUI(game,w,scene,camera,renderer){
 const a=game,shop=a.shop,x=$('screen'),ic=id=>'<svg><use href="#i-'+id+'"/></svg>'
 const mobile=document.documentElement.classList.contains('touchMode')
 const fingers=new Map(),pads=new Map(),stick=$('stick'),knob=stick.querySelector('i')
 let stickId=null
 if(mobile&&!document.fullscreenEnabled&&!document.webkitFullscreenEnabled&&!window.webkit?.messageHandlers?.gameScreen)$('wide').hidden=true
 let now=0,until=0,lastMap=-1,previous='play',closeAction,primary
 let sound=true,audio,motor,motorGain
 try{sound=localStorage.getItem('xhdrive1.sound')!=='off'}catch{}
 function ensure(){
  if(!sound)return
  if(!audio)try{
    audio=new (window.AudioContext||window.webkitAudioContext)()
    motor=audio.createOscillator();motor.type='sine';motor.frequency.value=165
    motorGain=audio.createGain();motorGain.gain.value=0;motor.connect(motorGain).connect(audio.destination);motor.start()
  }catch{return}
  if(audio.state==='suspended')audio.resume().catch(()=>{})
 }
 function beep(name){
  try{playEffect(name)}catch{sound=false;audioUI()}
 }
 function playEffect(name){
  // Original short arcade pop, not a sampled or realistic weapon recording.
  if(name==='arcadePulse'){
   if(!sound||!audio)return
   const t=audio.currentTime,d=.15,b=audio.createBuffer(1,Math.floor(audio.sampleRate*d),audio.sampleRate),samples=b.getChannelData(0)
   let seed=0x2691
   for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;samples[i]=(seed/4294967296*2-1)*Math.exp(-i/(samples.length*.16))}
   const pop=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
   pop.buffer=b;filter.type='lowpass';filter.frequency.value=2800;gain.gain.value=.20;pop.connect(filter).connect(gain).connect(audio.destination);pop.start(t)
   const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(280,t);o.frequency.exponentialRampToValueAtTime(92,t+.10);g.gain.setValueAtTime(.115,t);g.gain.exponentialRampToValueAtTime(.0001,t+.12);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.13)
   return
  }
  const f={tick:[740,590,.09],go:[1030,1170,.2],door:a.driving?[650,970,.14]:[860,580,.14],bump:[90,31,.18],photo:[540,55,.15],start:[300,640,.14]}[name]
  if(!sound||!f||!audio)return
  const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime
  o.frequency.setValueAtTime(f[0],t);o.frequency.exponentialRampToValueAtTime(f[1],t+f[2])
  o.type=name==='photo'?'square':name==='door'?'sine':'triangle'
  v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(name==='photo'?.031:name==='door'?.078:.115,t+.005)
  v.gain.exponentialRampToValueAtTime(.0001,t+f[2])
  o.connect(v).connect(audio.destination);o.start();o.stop(t+f[2])
 }
 function audioUI(){
   $('audio').innerHTML=ic(sound?'sound':'mute');$('audio').setAttribute('aria-pressed',String(sound))
   $('light').innerHTML=ic(a.evening?'dusk':'sun')
 }
 function toggleSound(){sound=!sound;ensure();beep('tick');audioUI();try{localStorage.setItem('xhdrive1.sound',sound?'on':'off')}catch{}}
 async function full(){
   try{
    if(window.webkit?.messageHandlers?.gameScreen)window.webkit.messageHandlers.gameScreen.postMessage('toggle')
    else if(document.fullscreenElement||document.webkitFullscreenElement)await(document.exitFullscreen||document.webkitExitFullscreen).call(document)
    else await(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen).call(document.documentElement)
   }catch{toast('当前窗口不支持全屏')}
 }
 function toast(s){
   if(mobile)s=s.replace('按 F 拍明信片','点「拍照」留影').replace('按 E 上车','点上车').replace('再按 E','再点上车').replace('按 R','在暂停菜单').replace('按 F','点拍照').replace('按 M','点地图').replace('按 T','在暂停菜单').replace('按住空格','按住')
   $('banner').textContent=s;until=performance.now()+(mobile?2040:2750)
 }
 const field=a.field=makeField(a,w,scene,camera,mobile,toast,beep)
 const marketSound=a.streetAudio=makeStreetAudio(a,w,camera)
 function screen(mode){
  field.screen(mode)
  const h=mode==='home',p=mode==='play',m=mode==='market'
  $('home').hidden=!h;$('hud').hidden=!p;$('tools').hidden=!(p||h);$('market').hidden=!m
  $('pause').hidden=!p;$('map').hidden=!p||a.racing;$('modal').hidden=h||p||m
  $('homeCount').textContent=a.completed+' / 4'
  $('banner').textContent='';clearPresses()
  if(p||h){closeAction=null;primary=null}
  if(motorGain)try{motorGain.gain.setTargetAtTime(0,audio.currentTime,.04)}catch{motorGain=null}
 }
 function feedback(type,arg){
   if(type==='sound')beep(arg)
   if(type==='toast')toast(arg)
   if(type==='screen')screen(arg)
   if(type==='finish')finish(arg)
 }
 function dialog(mode,tag,title,content,buttons,close,cls=''){
  a.changeMode(mode)
  document.querySelector('article').scrollTop=0
  $('sublabel').textContent=tag;$('heading').textContent=title
  $('body').innerHTML=content;$('buttons').replaceChildren()
  document.querySelector('article').className=cls
  closeAction=close;primary=buttons.at(-1)[1]
  buttons.forEach(([txt,fn],i)=>{
   let b=document.createElement('button');b.textContent=txt;b.onclick=fn
   if(i===buttons.length-1)b.className='sun'
   $('buttons').append(b)
  })
 }
 const back=()=>a.changeMode(previous)
 const resume=()=>a.changeMode('play')
 function help(){
  const lines=mobile?[
   ['左侧摇杆','左右转向，上推前进，下拉倒车'],
   ['加速 / 刹车','按住加速，松开滑行，按刹车停稳'],
   ['上下车','停车后下车，靠近电动车上车'],
   ['步行','摇杆移动，按住跑步，点跳跃'],
   ['拖动画面 / 双指捏合','环顾四周 / 缩放'],
   ['地图 / 拍照','点地图前往地标，在附近拍照'],
   ['逛虚拟店','靠近果摊 / 怪合味 / 虚构超市入口，点提示交互'],
   ['暂停','回到道路、查看相册或结束计时']
  ]:[['W A S D　/　方向键','骑行 / 步行'],['拖动鼠标　/　滚轮','环顾四周 / 缩放'],['E　/　R','上下车辆 / 换车 / 返回车辆或道路'],['Shift　/　空格','跑步 / 跳跃，驾驶或骑行时刹车'],['M　/　F','全城地图 / 到地标拍照'],['E（靠近店铺）','果摊 / 怪合味 / 虚构超市入口交互'],['N　/　G　/　V','切换日照 / 全屏 / 音效'],['Esc　/　T','暂停 / 结束计时赛']]
  dialog('help','HOW TO PLAY','操作说明',lines.map(v=>'<div class="opt"><span>'+v[0]+'</span><span>'+v[1]+'</span></div>').join(''),[['知道了',back]],back)
 }
 function pause(){
  if(a.mode!=='play')return
  previous='play'
  const opts=a.racing?[['return','返回上一处路标','+2 秒'],['newRace','重新计时','从头出发'],['leave','结束挑战','继续漫游']]:[['atlas','全城地图','M'],['gallery','旅行相册',a.completed+' / 4'],['return',a.driving?'返回道路':'回到电动车','R']]
  if(mobile)for(const v of opts)if(['R','M','T'].includes(v[2]))v[2]='›'
  opts.push(['arcadePause','街机挑战',mobile?'全息训练场':'B'])
  opts.push(['controls','操作说明',mobile?'触屏':'按键'])
  dialog('pause',a.racing?'TIME TRIAL':'FREE ROAM','已暂停',opts.map(([id,k,t])=>'<button id="'+id+'" class="opt"><span>'+k+'</span><span>'+t+'</span></button>').join(''),[['返回首页',a.home],['继续游戏',resume]],resume)
  $('arcadePause').onclick=openArcade
  $('controls').onclick=help
  $('return').onclick=()=>{resume();a.rescue()}
  if(a.racing){
    $('leave').onclick=()=>{resume();a.abortRace();screen('play')}
    $('newRace').onclick=a.beginRace
  }else{$('atlas').onclick=atlas;$('gallery').onclick=gallery}
 }
 function finish(record){
  dialog('finish','TIME TRIAL · 11 / 11',record?'刷新穿城纪录！':'抵达清远楼','<p>绕过鼓楼环岛，完成全部骑行路标。</p><div class="opt">本次用时 <em>'+clock(a.elapsed)+'</em></div><div class="opt">最佳纪录 <em>'+clock(a.best)+'</em></div>',[['继续漫游',resume],['再跑一次',a.beginRace]],resume)
 }
 function raceIntro(){
  previous=a.mode
  dialog('brief','TIME TRIAL','穿城计时赛','<p>从世纪广场骑车出发，穿过拱极楼拱门，沿南大街一直向北。到<em>清远路环岛</em>绕东侧到北口，再骑到清远楼。</p><p>跟随金色路线通过 <em>11 个路标</em>。入弯前先刹车减速。'+(mobile?'点「回到路标」':'按 R')+'返回上一处路标，每次加 2 秒。</p><div class="opt">最佳纪录 <em>'+(a.best?clock(a.best):'等待首发')+'</em></div>',[['返回',back],['开始挑战',a.beginRace]],back)
 }
 function drawMap(canvas,big=false){
  const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height,pos=a.active().position
  c.setTransform(1,0,0,1,0,0)
  c.fillStyle=big?'#172a36':'#1c2e3a';c.fillRect(0,0,W,H)
  const B=C.bounds,pad=big?14:0
  let k,cx,cz
  if(big){k=Math.min((W-pad*2)/(B.maxX-B.minX),(H-pad*2)/(B.maxZ-B.minZ));cx=(B.minX+B.maxX)/2;cz=(B.minZ+B.maxZ)/2}
  else{const span=a.driving?150:105;k=W/span;cx=pos.x;cz=pos.z}
  const S=(x,z)=>[W/2+(x-cx)*k,H/2+(z-cz)*k],px=1/k
  c.save();c.translate(W/2,H/2);c.scale(k,k);c.translate(-cx,-cz)
  c.fillStyle='rgba(169,180,169,.20)'
  for(const b of C.MAP.buildings)c.fillRect(b[0]-b[2]/2,b[1]-b[3]/2,b[2],b[3])
  const poly=f=>{c.beginPath();for(let i=0;i<f.length;i+=2)i?c.lineTo(f[i],f[i+1]):c.moveTo(f[i],f[i+1]);c.closePath()}
  c.fillStyle='#3f6f52';for(const p of C.MAP.parks){poly(p[2]);c.fill()}
  c.fillStyle='#337b9a';poly(C.MAP.water);c.fill()
  if(w.pond){c.beginPath();c.ellipse(w.pond.x,w.pond.z,w.pond.rx,w.pond.rz,0,0,pi*2);c.fill()}
  c.lineJoin='round';c.lineCap='round'
  for(const wl of C.MAP.walls){const f=wl[3];if(wl[2]){poly(f);c.fillStyle='rgba(162,135,102,.34)';c.fill()}c.beginPath();for(let i=0;i<f.length;i+=2)i?c.lineTo(f[i],f[i+1]):c.moveTo(f[i],f[i+1]);if(wl[2])c.closePath();c.strokeStyle='#c0a06f';c.lineWidth=(big?1.3:1.6)*px;c.stroke()}
  const wm=big?1.5:1
  for(const [klass,color] of [['minor','#9aa9a9'],['major','#c5d1dc'],['walk','#e0d0ac']]){
   c.beginPath()
   for(const rd of C.roads){if(rd.klass!==klass)continue;const f=rd.pts;for(let i=0;i<f.length;i++){if(i)c.lineTo(f[i][0],f[i][1]);else c.moveTo(f[i][0],f[i][1])}}
   c.strokeStyle=color;c.lineWidth=(klass==='major'?7:klass==='walk'?6:3.6)*wm;c.stroke()
  }
  if(big&&C.virtualLinks.length){c.setLineDash([3*px,3*px]);c.strokeStyle='#f8c64f';c.lineWidth=2*px;for(const v of C.virtualLinks){c.beginPath();c.moveTo(v.a[0],v.a[1]);c.lineTo(v.b[0],v.b[1]);c.stroke()}c.setLineDash([])}
  c.beginPath();c.ellipse(w.island.x,w.island.z,w.island.rx,w.island.ry,0,0,pi*2);c.fillStyle='#506451';c.fill();c.strokeStyle='#e9c568';c.lineWidth=1.4*px;c.stroke()
  if(a.racing){
   const path=a.race.slice(a.index)
   if(path.length){c.beginPath();c.moveTo(pos.x,pos.z);for(const v of path)c.lineTo(v.x,v.z);c.strokeStyle='#53422b';c.lineWidth=8*px;c.stroke();c.strokeStyle='#ffc448';c.lineWidth=4*px;c.stroke()}
  }
  c.restore()
  const dot=(x,z,color,r)=>{const q=S(x,z);c.fillStyle=color;c.beginPath();c.arc(q[0],q[1],r,0,pi*2);c.fill();c.lineWidth=3;c.strokeStyle='#142638';c.stroke()}
  if(big){
   c.font='900 13px "PingFang SC","Microsoft YaHei",sans-serif';c.textBaseline='middle'
   for(let i=0;i<a.points.length;i++){
    const v=a.points[i],q=S(v.x,v.z)
    dot(v.x,v.z,a.album[i]?'#79e5ba':'#ffca44',7)
    c.textAlign=q[0]>W*.62?'right':'left';c.fillStyle='#fff6cd'
    c.fillText(v.name,q[0]+(q[0]>W*.62?-12:12),q[1])
   }
   c.font='700 10px "PingFang SC","Microsoft YaHei",sans-serif';c.fillStyle='#b9c8c9';c.textAlign='center'
   for(const [text,x,z] of [['人民公园',150,770],['万柳公园',-860,-372],['大新门',C.L.daxin.x,C.L.daxin.z-8],['高远门',C.L.gaoyuan.x,C.L.gaoyuan.z-8],['炸子市街小学',C.L.school.x,C.L.school.z+14],['怪合味',C.L.chicken.x-26,C.L.chicken.z-8]]){const q=S(x,z);if(q[0]>10&&q[0]<W-10&&q[1]>10&&q[1]<H-10)c.fillText(text,q[0],q[1])}
   c.fillStyle='#b9c8c9';c.textAlign='left';c.font='600 10px "PingFang SC","Microsoft YaHei",sans-serif'
   c.fillText('路网 © OpenStreetMap contributors · ODbL 1.0 · 住宅/沿街细节为游戏近似',12,H-12)
  }else{
   const t=a.destination(),dx=t.x-pos.x,dz=t.z-pos.z,q=Math.min(1,(W*.42/k)/Math.max(.01,Math.hypot(dx,dz)))
   if(a.racing||a.completed<4)dot(pos.x+dx*q,pos.z+dz*q,'#ffbf33',9)
   if(!a.driving)dot(a.car.position.x,a.car.position.z,'#21dacc',6)
  }
  const q=S(pos.x,pos.z)
  c.save();c.translate(q[0],q[1]);c.rotate(-a.yaw);c.scale(big?.8:1,big?.8:1)
  c.beginPath();c.moveTo(0,-22);c.lineTo(14,15);c.lineTo(0,8);c.lineTo(-14,15);c.closePath();c.fillStyle='white';c.lineWidth=5;c.strokeStyle='#17212d';c.stroke();c.fill();c.restore()
 }
 function atlas(){
  if(a.racing)return
  previous='play'
  const html='<div class="mapFlex"><canvas id="plan" width="520" height="780"></canvas><div><p>选择一处地标，直接前往取景点。</p>'+a.points.map((v,i)=>'<button class="spot" data-spot="'+i+'"><b>'+v.name+'</b><small>'+(a.album[i]?'已留影':'前往')+' ›</small></button>').join('')+'<p class="subtle">北 ↑　白色箭头是你的位置。到镇朔楼请沿清远路环岛绕行。</p><p class="subtle">路网 © OpenStreetMap contributors · ODbL 1.0<br>住宅体量、沿街立面、树池与摊位为游戏近似。</p></div></div>'
  dialog('atlas','XUANHUA · 01—04','全城地图',html,[['旅行相册',gallery],['继续漫游',resume]],resume,'mapPanel')
  drawMap($('plan'),true)
  document.querySelectorAll('[data-spot]').forEach(b=>b.onclick=()=>a.travel(Number(b.dataset.spot)))
 }
 function gallery(){
   const images=a.points.map((v,i)=>'<button data-card="'+i+'">'+(a.album[i]?'<img alt="'+v.name+'" src="'+a.album[i]+'">':'<div class="empty">'+ic('cam')+'</div>')+v.name+(a.album[i]?'':' · 未留影')+'</button>').join('')
   dialog('gallery','POSTCARDS · '+a.completed+' / 4',a.completed===4?'古城四景已集齐':'旅行相册','<div class="album">'+images+'</div>',[['返回',back]],back)
   for(let b of document.querySelectorAll('[data-card]'))b.onclick=()=>{
     const i=Number(b.dataset.card)
     if(a.album[i])postcard(i,true)
     else {if(previous==='home')a.start(false);previous='play';a.travel(i)}
   }
 }
 function postcard(i,view){
   const t=a.points[i],close=view?gallery:resume
   const html='<img class="post" alt="'+t.name+'" src="'+a.album[i]+'"><p>'+t.line+'</p>'
   dialog('photo','宣化古城  ·  '+t.tag+'  /  '+a.completed+' OF 4',t.name+(a.completed===4&&!view?' · 集齐四景':''),html,view?[['返回相册',gallery]]:[['查看相册',gallery],['继续漫游',resume]],close)
 }
 function snap(){
  if(a.racing)return
  const i=a.nearPlace()
  if(i<0){toast('靠近金色地标再拍照，按 M 可查看取景点');return}
  previous='play'
  field.hide()
  const was=a.p.visible
  a.p.visible=false;a.car.visible=false;a.pin.visible=false
  const cam=camera.clone()
  const [x,y,z,tx,ty,tz,fov]=a.points[i].view
  cam.aspect=16/9;cam.position.set(x,y,z);cam.fov=fov;cam.updateProjectionMatrix();cam.lookAt(tx,ty,tz)
  const canvas=document.createElement('canvas')
  canvas.width=960;canvas.height=540
  const cur=renderer.getSize(new T.Vector2()),ctx=canvas.getContext('2d'),scale=renderer.getPixelRatio()
  try{
    renderer.setSize(960/scale,540/scale,false);w.update(cam,cam.position);renderer.render(scene,cam)
    ctx.drawImage(renderer.domElement,0,0,960,540)
    const grade=ctx.createLinearGradient(0,390,0,540);grade.addColorStop(0,'#0b213000');grade.addColorStop(1,'#0c1d2bbe')
    ctx.fillStyle=grade;ctx.fillRect(0,390,960,150);ctx.fillStyle='#fff8dd';ctx.font='900 38px "PingFang SC",sans-serif'
    ctx.fillText(a.points[i].name,40,502);ctx.fillStyle='#ffda64';ctx.font='bold 19px Helvetica';ctx.fillText('XUANHUA    /    0'+(i+1),740,501)
    a.savePhoto(i,canvas.toDataURL('image/jpeg',.9))
  }finally{
    renderer.setSize(cur.x,cur.y,false);a.p.visible=was;a.car.visible=true;a.frame();renderer.render(scene,camera)
  }
  $('flash').hidden=false;setTimeout(()=>$('flash').hidden=true,420)
  postcard(i,false)
 }
 // ---- 虚拟购物（XHCommerce）交互层 ------------------------------------------
 // 所有数值来自 src/commerce.js；这里只做 DOM 呈现与本地交互，不发起支付或联网。
 let shopDialog={kind:null,shopId:null}
 let shopCheckoutKey=null,shopKeySeq=0,marketToast='',marketUntil=0
 function shopNoticeHTML(){return '<p class="shopNotice">'+XHCommerce.PRICE_NOTICE+'<br>'+XHCommerce.NOTICE+'</p>'}
 function shopReason(r){
  switch(r.reason){
   case 'INSUFFICIENT_FUNDS':return '余额不足'+(r.shortfall?'（还差 '+r.shortfall+' 古城币）':'')+'，本次未扣款。'
   case 'OUT_OF_STOCK':{const p=r.productId&&XHCommerce.getProduct(r.productId);return (p?p.name:'该商品')+' 库存不足（现有 '+r.available+'，选购 '+r.requested+'），本次未扣款。'}
   case 'EMPTY_BASKET':return '购物篮是空的。'
   case 'NOT_IN_BASKET':return '购物篮里没有这件商品。'
   case 'INVALID_QUANTITY':return '数量无效。'
   case 'STORAGE_ERROR':return '本地存档写入失败，本次未扣款。'
   case 'INVALID_IDEMPOTENCY_KEY':return '这次结账的本地凭证无效，请重试。'
   default:return '操作失败（'+(r.reason||'未知原因')+'）。'
  }
 }
 function shopBasketHTML(){
  const st=shop.commerce,b=st.getBasket()
  if(!b.lines.length)return '<div class="shopBasket shopBasketEmpty"><b>购物篮</b><span>购物篮是空的。</span></div>'
  const warn=b.blockers.filter(k=>k.code!=='EMPTY_BASKET').map(k=>{
   if(k.code==='OUT_OF_STOCK'){const p=XHCommerce.getProduct(k.productId);return '<p class="shopWarn">'+p.name+' 库存不足（现有 '+k.available+'，选购 '+k.requested+'）</p>'}
   if(k.code==='INSUFFICIENT_FUNDS')return '<p class="shopWarn">余额不足（还差 '+k.shortfall+' 古城币）</p>'
   return ''
  }).join('')
  return '<div class="shopBasket"><b>购物篮 · '+b.count+' 件 · '+b.total+' 古城币</b>'+b.lines.map(l=>'<div class="shopLine"><span>'+l.name+' ×'+l.qty+'</span><em>'+l.lineTotal+' 古城币</em><button data-shop-take="'+l.productId+'" aria-label="减少'+l.name+'">−</button></div>').join('')+warn+'</div>'
 }
 function shopGoodsHTML(shopId){
  const st=shop.commerce,stock=st.getStock(),qty={}
  for(const l of st.getBasket().lines)qty[l.productId]=l.qty
  return XHCommerce.getShop(shopId).products.map(p=>{
   const q=qty[p.id]||0
   return '<div class="shopGood'+(q?' in':'')+'"><div class="shopName"><b>'+p.name+'</b><small>'+p.unit+' · 库存 '+stock[p.id]+'</small></div><span class="shopPrice">'+p.price+' 古城币</span><span class="shopQty">×'+q+'</span><button data-shop-buy="'+p.id+'" aria-label="加入'+p.name+'">＋</button><button data-shop-take="'+p.id+'" aria-label="减少'+p.name+'">−</button></div>'
  }).join('')
 }
 function shopBagText(){const bag=shop.commerce.getBackpack();return bag.lines.length?'背包：'+bag.lines.map(l=>l.name+'×'+l.qty).join('、'):'背包：空'}
 function bindShopDialog(){
  document.querySelectorAll('[data-shop-buy]').forEach(b=>b.onclick=()=>shopChange('buy',b.dataset.shopBuy))
  document.querySelectorAll('[data-shop-take]').forEach(b=>b.onclick=()=>shopChange('take',b.dataset.shopTake))
 }
 function shopChange(kind,id){
  const st=shop.commerce
  if(kind==='checkout'){
   if(!shopCheckoutKey)shopCheckoutKey='ui-'+Date.now().toString(36)+'-'+(++shopKeySeq)
   const r=st.checkout({idempotencyKey:shopCheckoutKey})
   let note
   if(r.ok){shopCheckoutKey=null;note=(r.duplicate?'该订单已处理（未重复扣款）：':'结账成功：')+'订单 '+r.order.id+' · 合计 '+r.order.total+' 古城币；余额 '+st.getBalance()+' 古城币。'}
   else note='结账失败：'+shopReason(r)
   renderShop(note);return
  }
  if(kind==='clear'){
   const r=st.clearBasket();const note=r.ok?'已取消本次选购，未扣款。':'取消失败：'+shopReason(r)
   shopCheckoutKey=null;renderShop(note);return
  }
  const p=XHCommerce.getProduct(id)
  const r=kind==='buy'?st.addToBasket(id,1):st.removeFromBasket(id,1)
  let note
  if(r.ok){shopCheckoutKey=null;note=kind==='buy'?'已加入购物篮：'+p.name+' ×1'+(r.exceedsStock?'（已超过库存，结账时会提示）':''):'已从购物篮减少：'+p.name}
  else note=(r.reason==='NOT_IN_BASKET'?'购物篮里没有这件商品。':'操作失败：'+shopReason(r))
  renderShop(note)
 }
 function closeShop(){
  const kind=shopDialog.kind;shopDialog.kind=null
  a.changeMode(kind==='counter'||kind==='backpack'?'play':'market')
 }
 function renderShop(note){
  if(!shopDialog.kind||!shop)return
  const st=shop.commerce,b=st.getBasket(),bag=st.getBackpack()
  const head='<div class="shopHead"><span>余额 <b>'+st.getBalance()+'</b> 古城币</span><span>背包 <b>'+bag.count+'</b> 件</span></div>'
  const msg='<p id="shopMsg" class="shopMsg">'+(note||'')+'</p>'
  let tag='',title='',html='',buttons=[]
  const clearAct=()=>shopChange('clear'),checkoutAct=()=>shopChange('checkout')
  if(shopDialog.kind==='counter'){
   const S=XHCommerce.getShop(shopDialog.shopId)
   title=S.name;tag='虚拟商铺 · 游戏内价格'
   html=shopNoticeHTML()+head+msg+'<div class="shopGoods">'+shopGoodsHTML(shopDialog.shopId)+'</div>'+shopBasketHTML()+'<p class="shopBag">'+shopBagText()+'</p><p class="shopHint">'+(mobile?'点「＋」加入购物篮；点「结账」完成虚拟结账。':'点「＋」加入购物篮，点「结账」完成虚拟结账；Esc 离开。')+'</p>'
   buttons=[['取消选购',clearAct],['结账',checkoutAct],['离开',closeShop]]
  }else if(shopDialog.kind==='marketCheckout'){
   title='虚拟收银台';tag='虚构超市 · 游戏内结账'
   html=shopNoticeHTML()+head+msg+shopBasketHTML()+(b.lines.length?'<p class="shopHint">本单将从余额扣 '+b.total+' 古城币并放入背包；只写本地虚拟存档。</p>':'<p class="shopHint">购物篮是空的。请先到货架前靠近商品，按 E 或点提示选货。</p>')
   buttons=b.lines.length?[['取消选购',clearAct],['确认结账',checkoutAct],['返回超市',closeShop]]:[['返回超市',closeShop]]
  }else if(shopDialog.kind==='marketBasket'){
   title='购物篮';tag='虚构超市 · 游戏虚拟'
   html=shopNoticeHTML()+head+msg+shopBasketHTML()+'<p class="shopHint">走到收银台前的黄圈，按 E 或点提示结账。</p>'
   buttons=b.lines.length?[['取消选购',clearAct],['返回超市',closeShop]]:[['返回超市',closeShop]]
  }else if(shopDialog.kind==='backpack'){
   title='背包与余额';tag='古城钱包 · 虚拟游戏'
   const orders=st.getOrders()
   html=shopNoticeHTML()+'<div class="shopHead"><span>余额 <b>'+st.getBalance()+'</b> 古城币</span><span>累计订单 <b>'+orders.length+'</b></span></div>'+msg+
    (bag.lines.length?bag.lines.map(l=>'<div class="shopLine"><span>'+l.name+'</span><em>×'+l.qty+'</em></div>').join(''):'<p class="shopHint">背包是空的，去果摊、怪合味或虚构超市逛逛吧。</p>')+
    (orders.length?'<p class="shopHint">最近订单：'+orders[orders.length-1].id+' · '+orders[orders.length-1].total+' 古城币</p>':'')
   buttons=[['离开',closeShop]]
  }
  dialog('shop',tag,title,html,buttons,closeShop,'shop')
  // 结账/取消现在就位于不随内容滚动的固定底栏；给测试与键盘用户稳定 id。
  for(const btn of $('buttons').children){
   const t=btn.textContent.trim()
   if(t==='取消选购')btn.id='shopClear'
   else if(t==='结账'||t==='确认结账')btn.id='shopCheckout'
   else if(t==='离开'||t==='返回超市')btn.id='shopClose'
  }
  bindShopDialog()
 }
 function openCounter(shopId){
  if(!shop)return
  shopDialog={kind:'counter',shopId:shopId};shopCheckoutKey=null;renderShop('')
 }
 function openMarketBasket(){if(!shop)return;shopDialog={kind:'marketBasket'};renderShop('')}
 function openMarketCheckout(){if(!shop)return;shopDialog={kind:'marketCheckout'};shopCheckoutKey=null;renderShop('')}
 function openBackpack(){if(!shop)return;shopDialog={kind:'backpack'};renderShop('')}
 function interactNearby(){
  if(!shop||a.mode!=='play')return false
  const n=shop.nearby();if(!n)return false
  if(n.type==='market')return shop.enterMarket()
  openCounter(n.shopId);return true
 }
 function marketInteract(){
  if(!shop||a.mode!=='market')return
  const n=shop.nearestMarket();if(!n)return
  if(n.type==='product'){
   const r=shop.commerce.addToBasket(n.productId,1)
   if(r.ok){shopCheckoutKey=null;marketToast='已放入购物篮：'+n.name+' ×1';marketUntil=performance.now()+1900}
   else marketToast='未能加入：'+shopReason(r)
   return
  }
  if(n.type==='cashier')openMarketCheckout()
 }
 function leaveMarketUI(){if(shop&&a.mode==='market')shop.leaveMarket()}
 function updateMarketHud(){
  if(!shop)return
  const st=shop.commerce,b=st.getBasket(),bag=st.getBackpack()
  set('mkBal',String(st.getBalance()));set('mkBag',String(bag.count));set('mkCount',b.count+' 件 · '+b.total+' 币')
  const n=shop.nearestMarket(),btn=$('mkPrompt')
  if(btn){btn.hidden=!n;if(n){btn.dataset.kind=n.type;set('mkPromptText',n.label)}}
  const toast=$('mkToast')
  if(toast)toast.textContent=(marketToast&&performance.now()<marketUntil)?marketToast:''
 }
 function openArcade(){
  if(a.mode==='play')pause()
  if(!['home','pause'].includes(a.mode))return
  clearPresses()
  a.arcade??=XHArcade.create({renderer,muted:()=>!sound,host:{
   suspend(){document.body.classList.add('inArcade')},
   resume(){document.body.classList.remove('inArcade');clearPresses()}
  }})
  a.arcade.enter()
 }
 $('arcade').onclick=openArcade
 function key(code){
  ensure()
  if(field.key(code))return
  if(code==='KeyB')return openArcade()
  if(code==='KeyG')return full()
  if(code==='KeyV')return toggleSound()
  if(a.mode==='market'){
   if(code==='Escape'||code==='KeyP'){leaveMarketUI();return}
   if(code==='KeyE'||code==='interact'){marketInteract();return}
   if(shop&&shop.key(code))return
   return
  }
  if(a.mode!=='home'&&a.mode!=='play'){
    if(code==='Escape'||code==='KeyP'||(code==='KeyM'&&a.mode==='atlas'))closeAction?.()
    else if(code==='Enter'||code==='Space')primary?.()
    return
  }
  if(code==='KeyN'){a.toggleLight();audioUI();return}
  if(a.mode==='home'){
    if(code==='Enter'||code==='Space')a.start(true)
    return
  }
  if(code==='KeyM')return atlas()
  if(code==='Escape'||code==='KeyP')return pause()
  if(code==='KeyE'||code==='interact'){if(interactNearby())return;if(code==='KeyE')return a.switchVehicle();return}
  if(code==='KeyR')return a.rescue()
  if(code==='KeyF')return snap()
  if(code==='KeyT'&&a.racing){a.abortRace();screen('play');return}
  if(code==='Space')a.jumpNow()
  a.keys.add(code)
 }
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.code==='Tab')return
  if(e.target?.tagName==='BUTTON'&&e.code==='Enter')return
  e.preventDefault()
  if(!e.repeat)key(e.code)
 })
 window.addEventListener('keyup',e=>{a.keys.delete(e.code);if(shop)shop.keyup(e.code)})
 window.addEventListener('blur',()=>{a.keys.clear();if(shop)shop.clearInput();for(const b of document.querySelectorAll('[data-move].held'))b.classList.remove('held');pause()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(shop)shop.clearInput();pause()}})
 function bind(id,fn){$(id).onclick=e=>{e.currentTarget.blur();ensure();fn()}}
 bind('drive',()=>a.start(true));bind('walk',()=>a.start(false));bind('race',raceIntro)
 bind('help',()=>{previous='home';help()});bind('pictures',()=>{previous='home';gallery()})
 bind('close',()=>closeAction?.());bind('map',atlas);bind('mini',atlas);bind('pause',pause)
 bind('audio',toggleSound);bind('wide',full);bind('light',()=>key('KeyN'))
 if($('wallet'))$('wallet').onclick=()=>{if(a.mode==='play'&&shop)openBackpack()}
 if($('mkBasket'))$('mkBasket').onclick=()=>{if(a.mode==='market'&&shop)openMarketBasket()}
 if($('mkLeave'))$('mkLeave').onclick=()=>{if(a.mode==='market'&&shop)leaveMarketUI()}
 if($('mkPrompt'))$('mkPrompt').onclick=()=>{if(a.mode==='market'&&shop)marketInteract()}
 for(const b of document.querySelectorAll('[data-move]')){
  const code=b.dataset.move
  b.addEventListener('pointerdown',e=>{if(a.mode!=='market'||!shop)return;e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}shop.press(code);b.classList.add('held')})
  const up=()=>{if(shop)shop.release(code);b.classList.remove('held')}
  b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('lostpointercapture',up)
 }
 // Track each thumb separately. Camera gestures never cancel the pedals or joystick.
 function resetStick(){
   stickId=null;a.stick.x=a.stick.y=0
   knob.style.transform='';stick.classList.remove('held')
 }
 function clearPresses(){
   field.release()
   resetStick();fingers.clear();pads.clear();a.keys.clear()
   if(shop)shop.clearInput()
   for(const b of document.querySelectorAll('#touch .held,[data-move].held'))b.classList.remove('held')
 }
 function capture(b,e){
   if(e.cancelable)e.preventDefault()
   try{b.setPointerCapture(e.pointerId)}catch{}
 }
 function moveStick(e){
   if(e.pointerId!==stickId)return
   let r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2
   const dist=Math.hypot(dx,dy),limit=r.width*.33,k=Math.min(1,limit/Math.max(dist,.1))
   knob.style.transform='translate('+(dx*k)+'px,'+(dy*k)+'px)'
   const axis=d=>Math.sign(-d)*G.clamp((Math.abs(d)*k/limit-.145)/.855,0,1)
   a.stick.x=axis(dx);a.stick.y=axis(dy)
 }
 stick.onpointerdown=e=>{
   if(stickId!==null||a.mode!=='play')return
   ensure();capture(stick,e);stickId=e.pointerId;stick.classList.add('held');moveStick(e)
 }
 stick.onpointermove=moveStick
 const release=e=>{
   const id=e.pointerId
   if(stickId===id)resetStick()
   if(pads.has(id)){
    const b=pads.get(id);pads.delete(id)
    if(![...pads.values()].includes(b)){
     a.keys.delete(b.dataset.key)
     if(b.dataset.key==='KeyW')a.keys.delete('ShiftLeft')
     b.classList.remove('held')
    }
   }
   fingers.delete(id)
 }
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(evt,release,true)
 window.addEventListener('resize',clearPresses)
 window.addEventListener('orientationchange',clearPresses)
 window.addEventListener('pagehide',clearPresses)
 x.onpointerdown=e=>{
   if(a.mode!=='play'||fingers.size===2||field.down(e))return
   capture(x,e);fingers.set(e.pointerId,[e.clientX,e.clientY])
 }
 x.onpointermove=e=>{
   field.aim(e)
   const p=fingers.get(e.pointerId)
   if(!p)return
   if(fingers.size===1)a.orbit((p[0]-e.clientX)*(mobile?.007:.005),(e.clientY-p[1])*(mobile?.006:.0045))
   else {
    const other=[...fingers.values()].find(v=>v!==p)
    a.zoomBy((Math.hypot(other[0]-p[0],other[1]-p[1])-Math.hypot(other[0]-e.clientX,other[1]-e.clientY))*.004)
   }
   p[0]=e.clientX;p[1]=e.clientY
 }
 x.addEventListener('wheel',e=>{if(a.mode==='play')a.zoomBy(e.deltaY*.0012)})
 document.addEventListener('contextmenu',e=>e.preventDefault())
 for(let b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{
    if(a.mode!=='play')return
    capture(b,e);pads.set(e.pointerId,b);b.classList.add('held')
    if(b.dataset.key==='KeyW'&&!a.driving)a.keys.add('ShiftLeft')
    key(b.dataset.key)
  }
 }
 for(let b of document.querySelectorAll('[data-do]'))b.onclick=()=>{
   if(a.mode==='play'){b.blur();key(b.dataset.do)}
 }
 function set(id,v,html=false){const el=$(id);if(el.dataset.val===v)return;el.dataset.val=v;el[html?'innerHTML':'textContent']=v}
 const pos3=new T.Vector3()
 function update(dt){
  marketSound.update(audio,sound&&a.mode==='play'&&(!a.arcade||a.arcade.phase==='closed'))
  if(motorGain)try{
    const power=a.mode==='play'&&a.driving&&sound?G.clamp(Math.abs(a.speed)/a.maxSpeed,0,1):0
    motor.frequency.setTargetAtTime(152+255*power,audio.currentTime,.055)
    motorGain.gain.setTargetAtTime(.016*power,audio.currentTime,.08)
  }catch{motorGain=null;sound=false;audioUI()}
  if(a.mode==='market'){updateMarketHud();return}
  if(a.mode!=='play')return
  now+=dt
  if(now-lastMap>.055){drawMap($('mini'));lastMap=now}
  let p=a.active().position,d=a.destination(),dst=Math.round(Math.hypot(p.x-d.x,p.z-d.z)),i=a.nearPlace(),vh=a.vehicleHint?a.vehicleHint():null
  const inRing=w.island.norm(p.x,p.z)<1.5
  let area=w.areaAt(p.x,p.z)
  if(area==='清远路'&&p.z>447&&p.z<730)area='南大街'
  set('area',inRing?'鼓楼环岛':i===2?'镇朔楼':area);set('travel',a.driving?(a.rideKind==='car'?'驾驶':'骑行'):'步行')
  if(shop){
   set('wallet','余额 '+shop.commerce.getBalance()+' 古城币 · 背包 '+shop.commerce.getBackpack().count+' 件')
   const ns=shop.nearby(),sp=$('shopPrompt')
   sp.hidden=!ns
   if(ns){sp.dataset.kind=ns.type;set('shopPromptText',ns.label)}
  }
  if(performance.now()>until)$('banner').textContent=''
  const done=a.completed===4&&!a.racing
  set('taskTitle',a.racing?'穿城计时赛　'+a.index+' / 11':'古城留影　'+a.completed+' / 4')
  const angle=Math.atan2(p.x-d.x,p.z-d.z)-a.yaw,dir=Math.atan2(Math.sin(angle),Math.cos(angle))
  const arrow=Math.abs(dir)>2.47?'↶':dir>.45?'◀':dir<-.45?'▶':'▲'
  set('target',a.racing?clock(a.elapsed)+'　'+arrow+' '+dst+' m':done?'四景已集齐':d.name+' · '+dst+' 米')
  $('dash').hidden=!a.driving
  if(a.driving){
    set('gear',a.speed<-.02?'R':(a.rideKind==='car'?'CAR':'EV'));set('kph',String(Math.round(Math.abs(a.speed)*3.6)).padStart(2,'0'))
    $('rev').style.width=G.clamp(Math.abs(a.speed)/a.maxSpeed*100+3,0,100)+'%'
  }
  const hint=(key,text)=>'<kbd>'+key+'</kbd>'+text
  let labels=a.driving?hint('WASD',a.rideKind==='car'?'驾驶':'骑行')+hint('空格','刹车'):hint('WASD','移动')+hint('Shift','跑步')
  if(a.racing)labels+=hint('R','回到路标')
  else{
    if(a.driving)labels+=hint('E',vh&&vh.label==='换车'?'换车':'下车')
    else if(vh)labels+=hint('E',vh.label)
    if(i>=0)labels+=hint('F','拍摄'+a.points[i].name)
    else labels+=hint('M','地图')
  }
  set('keys',labels,true)
  const rideButton=document.querySelector('[data-do="KeyE"]')
  set('rideTouch',a.driving?(vh&&vh.label==='换车'?'换车':'下车'):'上车')
  rideButton.hidden=a.racing
  document.querySelector('[data-do="KeyF"]').hidden=a.racing
  document.querySelector('[data-do="KeyR"]').hidden=!a.racing
  document.querySelector('[data-do="KeyF"]').classList.toggle('ready',i>=0)
  set('brakeTouch',a.driving?'刹车':'跳跃')
  set('goTouch',a.driving?'加速':'跑步')
  set('countdown',a.racing?(a.startTimer>0?String(Math.ceil(a.startTimer)):a.elapsed<.63?'出发':''):'')
  pos3.set(d.x,2.85,d.z).project(camera)
  const show=!done&&dst>(a.racing?7:d.range)&&dst<162&&Math.abs(pos3.x)<.83&&pos3.y<.46&&pos3.y>-.6&&pos3.z<1&&pos3.z>0
  $('marker').hidden=!show
  if(show){
    $('marker').style.left=(1+pos3.x)*50+'%';$('marker').style.top=(1-pos3.y)*50+'%'
    set('markTxt',(a.racing?d.name+'　':'')+dst+' m')
  }
 }
 screen(a.mode);audioUI()
 return {feedback,update}
}
window.makeUI=makeUI
})()
