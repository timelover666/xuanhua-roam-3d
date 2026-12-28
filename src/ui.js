;(()=>{
const $=id=>document.getElementById(id),T=THREE,pi=Math.PI
const clock=v=>Math.floor(v/60)+':'+(v%60).toFixed(2).padStart(5,'0')
function makeUI(game,w,scene,camera,renderer){
 const a=game,x=$('screen'),ic=id=>'<svg><use href="#i-'+id+'"/></svg>'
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
 function screen(mode){
  const h=mode==='home',p=mode==='play'
  $('home').hidden=!h;$('hud').hidden=!p;$('tools').hidden=!(p||h)
  $('pause').hidden=!p;$('map').hidden=!p||a.racing;$('modal').hidden=h||p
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
   ['暂停','回到道路、查看相册或结束计时']
  ]:[['W A S D　/　方向键','骑行 / 步行'],['拖动鼠标　/　滚轮','环顾四周 / 缩放'],['E　/　R','上下电动车 / 返回车辆或道路'],['Shift　/　空格','跑步 / 跳跃，骑行时刹车'],['M　/　F','全城地图 / 到地标拍照'],['N　/　G　/　V','切换日照 / 全屏 / 音效'],['Esc　/　T','暂停 / 结束计时赛']]
  dialog('help','HOW TO PLAY','操作说明',lines.map(v=>'<div class="opt"><span>'+v[0]+'</span><span>'+v[1]+'</span></div>').join(''),[['知道了',back]],back)
 }
 function pause(){
  if(a.mode!=='play')return
  previous='play'
  const opts=a.racing?[['return','返回上一处路标','+2 秒'],['newRace','重新计时','从头出发'],['leave','结束挑战','继续漫游']]:[['atlas','全城地图','M'],['gallery','旅行相册',a.completed+' / 4'],['return',a.driving?'返回道路':'回到电动车','R']]
  if(mobile)for(const v of opts)if(['R','M','T'].includes(v[2]))v[2]='›'
  opts.push(['controls','操作说明',mobile?'触屏':'按键'])
  dialog('pause',a.racing?'TIME TRIAL':'FREE ROAM','已暂停',opts.map(([id,k,t])=>'<button id="'+id+'" class="opt"><span>'+k+'</span><span>'+t+'</span></button>').join(''),[['返回首页',a.home],['继续游戏',resume]],resume)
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
  dialog('brief','TIME TRIAL','穿城计时赛','<p>从世纪广场骑车出发，穿过拱极楼和石球间隙，在南大街右转去东街。沿<em>鼓楼环岛</em>北侧绕到西街，再向北骑到清远楼。</p><p>跟随金色路线通过 <em>11 个路标</em>。入弯前先刹车减速。'+(mobile?'点「回到路标」':'按 R')+'返回上一处路标，每次加 2 秒。</p><div class="opt">最佳纪录 <em>'+(a.best?clock(a.best):'等待首发')+'</em></div>',[['返回',back],['开始挑战',a.beginRace]],back)
 }
 function drawMap(canvas,big=false){
  const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height,pos=a.active().position
  const k=big?H/530:W/(a.driving?112:82)
  c.fillStyle='#223543';c.fillRect(0,0,W,H)
  c.save();c.translate(W/2,H/2);c.scale(k,k)
  if(!big)c.translate(-pos.x,-pos.z)
  const rect=(x,z,width,height,color)=>{c.fillStyle=color;c.fillRect(x-width/2,z-height/2,width,height)}
  const line=(path,color,width)=>{c.strokeStyle=color;c.beginPath();path.forEach(p=>c.lineTo(p.x,p.z));c.lineJoin='round';c.lineWidth=width;c.stroke()}
  rect(0,0,146,492,'#6c8487')
  for(let sign of [-1,1])rect(sign*58,0,15,488,'#acbbb6')
  for(let z of [-172,-40,82,216])rect(0,z,142,13,'#adbbb8')
  rect(0,0,15,490,'#bed1c7')
  for(let b of w.walls)if(b.type==='block'||b.type==='tower')rect(b.x,b.z,b.w,b.d,b.type==='tower'?'#7b5342':'#394e58')
  for(let s of [-1,1])rect(s*59,180,84,8,'#5d514a')
  const ring=w.island
  const disc=(x,z,r,color)=>{c.beginPath();c.arc(x,z,r,0,pi*2);c.fillStyle=color;c.fill()}
  disc(ring.x,ring.z,ring.outer+.8,'#425961')
  disc(ring.x,ring.z,ring.outer,'#e0e8d9')
  disc(ring.x,ring.z,ring.inner+1,'#526963')
  disc(ring.x,ring.z,ring.inner,'#758e72')
  rect(ring.x,ring.z,30,18,'#704734')
  rect(ring.x,ring.z,21,12,'#b78250')
  for(const b of w.walls)if(b.type==='bollard'){
   disc(b.x,b.z,Math.max(b.radius,.72),'#40525b')
   disc(b.x,b.z,Math.max(b.radius,.42),'#fff9e8')
  }
  if(a.racing){
   const start=a.index===0?{x:0,z:222}:a.race[a.index-1]
   const path=[start],onRing=p=>Math.hypot(p.x-ring.x,p.z-ring.z)<=ring.outer
   for(const p of a.race.slice(a.index)){
    const q=path.at(-1)
    if(onRing(q)&&onRing(p)){
     // Follow the curved lane between the east and west entrances.
     const u=Math.atan2(q.z-ring.z,q.x-ring.x),v=Math.atan2(p.z-ring.z,p.x-ring.x)
     const turn=Math.atan2(Math.sin(v-u),Math.cos(v-u)),r=(ring.inner+ring.outer)*.5
     for(let j=1;j<10;j++){
      const angle=u+turn*j/10
      path.push({x:ring.x+r*Math.cos(angle),z:ring.z+r*Math.sin(angle)})
     }
    }
    path.push(p)
   }
   line(path,'#50432f',9/k);line(path,'#ffc448',5/k)
  }
  const dot=(p,color,r)=>{c.fillStyle=color;c.beginPath();c.arc(p.x,p.z,r/k,0,pi*2);c.fill();c.lineWidth=3/k;c.strokeStyle='#142638';c.stroke()}
  if(big){
   c.font='900 '+(25/k)+'px "PingFang SC",sans-serif'
   for(let [i,v] of a.points.entries()){
     dot(v,a.album[i]?'#79e5ba':'#ffca44',10)
     let tx=(i%2===0?1:-1)*106
     rect(tx,v.z,111/k,44/k,'#162c3d')
     c.textBaseline='middle';c.textAlign='center';c.fillStyle='#fff6cd'
     c.fillText(v.name,tx,v.z)
   }
  }else{
   const t=a.destination()
   const dx=t.x-pos.x,dz=t.z-pos.z,q=Math.min(1,(W*.42/k)/Math.max(.01,Math.hypot(dx,dz)))
   if(a.racing||a.completed<4)dot({x:pos.x+dx*q,z:pos.z+dz*q},'#ffbf33',13)
   if(!a.driving)dot(a.car.position,'#21dacc',10)
  }
  c.translate(pos.x,pos.z);c.rotate(-a.yaw)
  c.scale((big?.77:1)/k,(big?.77:1)/k)
  c.beginPath();c.moveTo(0,-29);c.lineTo(18,18);c.lineTo(0,10);c.lineTo(-18,18);c.closePath();c.fillStyle='white';c.lineWidth=6;c.strokeStyle='#17212d';c.stroke();c.fill();c.restore()
 }
 function atlas(){
  if(a.racing)return
  previous='play'
  const html='<div class="mapFlex"><canvas id="plan" width="520" height="780"></canvas><div><p>选择一处地标，直接前往取景点。</p>'+a.points.map((v,i)=>'<button class="spot" data-spot="'+i+'"><b>'+v.name+'</b><small>'+(a.album[i]?'已留影':'前往')+' ›</small></button>').join('')+'<p class="subtle">北 ↑　白色箭头是你的位置。到镇朔楼请沿鼓楼环岛绕行。</p></div></div>'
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
 function key(code){
  ensure()
  if(code==='KeyG')return full()
  if(code==='KeyV')return toggleSound()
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
  if(code==='KeyE')return a.switchVehicle()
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
 window.addEventListener('keyup',e=>a.keys.delete(e.code))
 window.addEventListener('blur',()=>{a.keys.clear();pause()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
 function bind(id,fn){$(id).onclick=e=>{e.currentTarget.blur();ensure();fn()}}
 bind('drive',()=>a.start(true));bind('walk',()=>a.start(false));bind('race',raceIntro)
 bind('help',()=>{previous='home';help()});bind('pictures',()=>{previous='home';gallery()})
 bind('close',()=>closeAction?.());bind('map',atlas);bind('mini',atlas);bind('pause',pause)
 bind('audio',toggleSound);bind('wide',full);bind('light',()=>key('KeyN'))
 // Track each thumb separately. Camera gestures never cancel the pedals or joystick.
 function resetStick(){
   stickId=null;a.stick.x=a.stick.y=0
   knob.style.transform='';stick.classList.remove('held')
 }
 function clearPresses(){
   resetStick();fingers.clear();pads.clear();a.keys.clear()
   for(const b of document.querySelectorAll('#touch .held'))b.classList.remove('held')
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
   if(a.mode!=='play'||fingers.size===2)return
   capture(x,e);fingers.set(e.pointerId,[e.clientX,e.clientY])
 }
 x.onpointermove=e=>{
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
  if(motorGain)try{
    const power=a.mode==='play'&&a.driving&&sound?G.clamp(Math.abs(a.speed)/a.maxSpeed,0,1):0
    motor.frequency.setTargetAtTime(152+255*power,audio.currentTime,.055)
    motorGain.gain.setTargetAtTime(.016*power,audio.currentTime,.08)
  }catch{motorGain=null;sound=false;audioUI()}
  if(a.mode!=='play')return
  now+=dt
  if(now-lastMap>.055){drawMap($('mini'));lastMap=now}
  let p=a.active().position,d=a.destination(),dst=Math.round(Math.hypot(p.x-d.x,p.z-d.z)),i=a.nearPlace()
  const area=Math.abs(p.x)>35?(p.x>0?'古城东街':'古城西街'):p.z>201?'世纪广场':p.z>155?'拱极楼':p.z>-14?'南大街':p.z>-67?'镇朔楼':p.z>-143?'鼓楼北街':p.z>-201?'清远楼':'古城北街'
  const inRing=Math.hypot(p.x-w.island.x,p.z-w.island.z)<w.island.outer+2
  set('area',inRing?'鼓楼环岛':i===2?'镇朔楼':area);set('travel',a.driving?'骑行':'步行')
  if(performance.now()>until)$('banner').textContent=''
  const done=a.completed===4&&!a.racing
  set('taskTitle',a.racing?'穿城计时赛　'+a.index+' / 11':'古城留影　'+a.completed+' / 4')
  const angle=Math.atan2(p.x-d.x,p.z-d.z)-a.yaw,dir=Math.atan2(Math.sin(angle),Math.cos(angle))
  const arrow=Math.abs(dir)>2.47?'↶':dir>.45?'◀':dir<-.45?'▶':'▲'
  set('target',a.racing?clock(a.elapsed)+'　'+arrow+' '+dst+' m':done?'四景已集齐':d.name+' · '+dst+' 米')
  $('dash').hidden=!a.driving
  if(a.driving){
    set('gear',a.speed<-.02?'R':'EV');set('kph',String(Math.round(Math.abs(a.speed)*3.6)).padStart(2,'0'))
    $('rev').style.width=G.clamp(Math.abs(a.speed)/a.maxSpeed*100+3,0,100)+'%'
  }
  const hint=(key,text)=>'<kbd>'+key+'</kbd>'+text
  let labels=a.driving?hint('WASD','骑行')+hint('空格','刹车'):hint('WASD','移动')+hint('Shift','跑步')
  if(a.racing)labels+=hint('R','回到路标')
  else{
    if(a.driving)labels+=hint('E','下车')
    else if(Math.hypot(p.x-a.car.position.x,p.z-a.car.position.z)<2.4)labels+=hint('E','上车')
    if(i>=0)labels+=hint('F','拍摄'+a.points[i].name)
    else labels+=hint('M','地图')
  }
  set('keys',labels,true)
  const rideButton=document.querySelector('[data-do="KeyE"]')
  set('rideTouch',a.driving?'下车':'上车')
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
