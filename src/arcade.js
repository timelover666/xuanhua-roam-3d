// Standalone simulation. The city lends only its renderer and freezes while open.
// All weapons, targets, arena and chase are original fictional training-sim content.
// No real firearm models/calibres/ballistics, no real locations, school or people are simulated.
// Public API: window.XHArcade = { VERSION, Core, create, WEAPONS, MISSIONS, TARGET_TYPES }.
;(function(root){
'use strict'
const VERSION='0.2.0'
const TAU=Math.PI*2
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const norm=(x,z)=>{const l=Math.hypot(x,z)||1;return {x:x/l,z:z/l}}
function rng32(seed){let a=(seed>>>0)||1;return function(){a+=0x6d2b79f5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
const ARENA={radius:24,playerSpeed:7.2,playerRadius:.55,start:{x:0,z:16}}

// Virtual "training emitters" — deliberately not modelled on any real firearm.
const WEAPONS=[
 {id:'pulse',name:'脉冲发射器',tag:'均衡 · 自动',color:0x64f4ff,damage:1,cooldown:.17,magazine:18,reload:1.05,shots:1,spread:0,speed:42,life:1.15},
 {id:'scatter',name:'散波发生器',tag:'近距 · 扩散',color:0xffcb52,damage:.62,cooldown:.62,magazine:6,reload:1.55,shots:5,spread:.34,speed:32,life:.85},
 {id:'orb',name:'光球投掷器',tag:'范围 · 重击',color:0xff7ddb,damage:2.3,cooldown:.82,magazine:5,reload:1.7,shots:1,spread:0,speed:21,life:1.9,splash:2.35}
]
const TARGET_TYPES={
 sweeper:{name:'巡场靶机',short:'M-01',hp:2,radius:.9,score:100,behavior:'chase',speed:1.55,contact:11,contactGap:1.9,color:0xffa64d},
 drone:{name:'浮游靶机',short:'D-02',hp:2,radius:.72,score:150,behavior:'hover',fireEvery:2.35,shotDamage:8,shotSpeed:8.6,color:0x64e9ff},
 heavy:{name:'重装靶机',short:'H-03',hp:9,radius:1.25,score:400,behavior:'chase',speed:.78,contact:16,contactGap:2.4,color:0xff7269},
 runner:{name:'逃逸靶机',short:'V-07',hp:8,radius:.82,score:500,behavior:'runner',color:0xff6fe6}
}
const MISSIONS={
 range:{
  id:'range',name:'全息靶场 · 清剿',short:'清剿',tag:'靶机清剿',
  desc:'三波虚构训练靶机从环形场地出现。用脉冲发射器逐波清空，留意浮游靶机的干扰弹。',
  timeLimit:120,
  waves:[
   {targets:[{type:'sweeper',x:-8,z:5},{type:'sweeper',x:8,z:5},{type:'sweeper',x:0,z:-2}]},
   {targets:[{type:'sweeper',x:-10,z:7},{type:'sweeper',x:10,z:7},{type:'drone',x:-4,z:-3},{type:'drone',x:4,z:-3}]},
   {targets:[{type:'heavy',x:0,z:4},{type:'drone',x:-9,z:-4},{type:'drone',x:9,z:-4}]}
  ]
 },
 chase:{
  id:'chase',name:'追迹事件 · V-07',short:'追迹',tag:'虚拟追逐',
  desc:'一台逃逸靶机沿全息环路巡游。靠近到信号半径内锁定它，再击破护盾；追踪值不足时攻击会被护盾吸收。',
  timeLimit:70
 }
}

// ------------- pure deterministic core -------------
class Core{
 constructor(opts){
  opts=opts||{}
  this.seed=opts.seed||0x51a7e
  this.rng=rng32(this.seed)
  this.arenaRadius=opts.arenaRadius||ARENA.radius
  this.bests=Object.assign({range:0,chase:0},opts.bests||{})
  this.state='idle';this.missionId=null;this.mission=null
  this._events=[];this._init()
 }
 _init(){
  this._events=[];this.rng=rng32(this.seed)
  this.player={x:ARENA.start.x,z:ARENA.start.z,hp:100,maxHp:100,aimX:ARENA.start.x,aimZ:ARENA.start.z-12}
  this.move={x:0,z:0};this.firing=false
  this.weapons=WEAPONS.map(w=>Object.assign({},w,{ammo:w.magazine}))
  this.weaponIndex=0;this.cooldown=0;this.reloading=null
  this.projectiles=[];this.enemyShots=[];this.targets=[];this.targetSeq=0;this.projSeq=0
  this.score=0;this.combo=1;this.comboTimer=0;this.wave=0;this.waveDelay=0
  this.timeLeft=0;this.elapsed=0;this.shots=0;this.hits=0;this.kills=0
  this.lock=0;this._lockHeld=false;this.checkpoint=0;this.checkpointCount=0;this._checkpointTotal=0
  this._chase=null;this._aimTarget=null;this._result=null;this._hitTick=0
 }
 _emit(type,data){const e={...data,targetType:data?.type,type,t:this.elapsed};this._events.push(e);return e}
 drainEvents(){const e=this._events;this._events=[];return e}
 get best(){return (this.bests&&this.missionId&&this.bests[this.missionId])||0}
 startMission(id){
  if(!Object.hasOwn(MISSIONS,id))return false
  const m=MISSIONS[id]
  this._init();this.missionId=id;this.mission=m;this.state='playing';this.timeLeft=m.timeLimit;this.elapsed=0
  this.weapons.forEach(w=>w.ammo=w.magazine)
  if(id==='range'){this.wave=0;this._beginWave(1)}
  else this._spawnChase()
  this._emit('missionStart',{missionId:id,name:m.name,timeLimit:m.timeLimit})
  return true
 }
 reset(){this._init();this.state='idle';this.missionId=null;this.mission=null;return true}
 setMove(x,z){const n=norm(Number(x)||0,Number(z)||0),l=Math.hypot(Number(x)||0,Number(z)||0);this.move={x:n.x*Math.min(1,l),z:n.z*Math.min(1,l)}}
 setAim(x,z){this.player.aimX=Number(x)||0;this.player.aimZ=Number(z)||0}
 setFiring(on){this.firing=!!on}
 get aimAngle(){const dx=this.player.aimX-this.player.x,dz=this.player.aimZ-this.player.z;return Math.atan2(dx,dz)}
 get currentWeapon(){return this.weapons[this.weaponIndex]}
 switchWeapon(arg){
  if(this.state!=='playing')return false
  let idx=this.weaponIndex
  if(typeof arg==='string'){idx=this.weapons.findIndex(w=>w.id===arg);if(idx<0)return false}
  else if(typeof arg==='number')idx=(this.weaponIndex+arg+this.weapons.length)%this.weapons.length
  else idx=(this.weaponIndex+1)%this.weapons.length
  if(idx===this.weaponIndex)return false
  this.weaponIndex=idx;this.cooldown=Math.max(this.cooldown,.14);this.reloading=null
  this._emit('weaponSwitch',{weapon:this.currentWeapon.id,name:this.currentWeapon.name})
  return true
 }
 reload(){
  if(this.state!=='playing'||this.reloading)return false
  const w=this.currentWeapon;if(w.ammo>=w.magazine)return false
  this.reloading={weapon:w.id,t:0,duration:w.reload};this._emit('reloadStart',{weapon:w.id,duration:w.reload});return true
 }
 _startReload(){if(!this.reloading)this.reload()}
 fire(lightOnly=false){
  if(this.state!=='playing')return false
  if(this.reloading||this.cooldown>0)return false
  const w=this.currentWeapon
  if(w.ammo<=0){this._startReload();return false}
  const dx=this.player.aimX-this.player.x,dz=this.player.aimZ-this.player.z,d=Math.hypot(dx,dz)||1,base=Math.atan2(dx,dz)
  if(!lightOnly)for(let i=0;i<w.shots;i++){
   const a=base+(w.shots>1?((i/(w.shots-1))-.5)*w.spread+(this.rng()-.5)*.035:(this.rng()-.5)*.012)
   const sx=this.player.x+Math.sin(a)*.8,sz=this.player.z+Math.cos(a)*.8
   this.projectiles.push({id:++this.projSeq,x:sx,z:sz,vx:Math.sin(a)*w.speed,vz:Math.cos(a)*w.speed,ttl:w.life,damage:w.damage,weapon:w.id,splash:w.splash||0,trail:0})
  }
  w.ammo-=1;this.shots+=1;this.cooldown=w.cooldown
  const burst={hit:false}
  if(!lightOnly)for(const p of this.projectiles.slice(-w.shots))p.burst=burst
  this._emit('fire',{weapon:w.id,ammo:w.ammo,muzzleX:this.player.x+Math.sin(base)*1.0,muzzleZ:this.player.z+Math.cos(base)*1.0,angle:base})
  if(w.ammo<=0)this._startReload()
  return true
 }
 _beginWave(n){
  this.wave=n;this.waveDelay=0
  const wave=MISSIONS.range.waves[n-1]
  for(const s of wave.targets)this._spawnTarget(s.type,s.x,s.z)
  this._emit('waveStart',{wave:n,total:MISSIONS.range.waves.length})
 }
 _spawnTarget(type,x,z,extra){
  const T=TARGET_TYPES[type];if(!T)return null
  const t=Object.assign({id:'T'+String(++this.targetSeq).padStart(2,'0'),type,name:T.name,short:T.short,x:x,z:z,spawnX:x,spawnZ:z,hp:T.hp,maxHp:T.hp,radius:T.radius,score:T.score,behavior:T.behavior,age:0,phase:this.rng()*TAU,hitFlash:0,contactCd:0,shotTimer:1.0+this.rng()*.9,dead:false},extra||{})
  this.targets.push(t);this._emit('targetSpawn',{targetId:t.id,type:t.type,x:t.x,z:t.z,hp:t.hp});return t
 }
 _spawnChase(){
  const path=[]
  for(let i=0;i<8;i++){const a=-Math.PI/2+i*TAU/8;path.push({x:Math.cos(a)*12,z:2+Math.sin(a)*8})}
  this._chase={path,node:0,speed:3.35,checkpoints:0,totalSteps:0}
  this.checkpoint=0;this.checkpointCount=path.length;this._checkpointTotal=0;this.lock=0;this._lockHeld=false
  const t=this._spawnTarget('runner',path[0].x,path[0].z)
  t.node=0
  this._emit('chaseStart',{targetId:t.id,checkpoints:path.length})
 }
 get runner(){return this.targets.find(t=>t.type==='runner'&&t.hp>0)||null}
 hurtPlayer(amount,source){
  if(this.state!=='playing')return false
  amount=Number(amount)||0;if(amount<=0)return false
  this.player.hp=Math.max(0,this.player.hp-amount)
  this._emit('playerHit',{hp:this.player.hp,amount:amount,source:source||'hit'})
  if(this.player.hp<=0){this.state='failed';this._result='player-down';this._emit('missionFail',{reason:'player-down',missionId:this.missionId,score:this.score})}
  return true
 }
 _damageTarget(t,damage,weaponId,px,pz){
  if(!t||t.hp<=0||this.state!=='playing')return false
  if(t.type==='runner'&&this.lock<25){this._emit('shield',{targetId:t.id,x:t.x,z:t.z,lock:this.lock});return false}
  t.hp=Math.max(0,t.hp-damage);t.hitFlash=1
  this._emit('hit',{targetId:t.id,type:t.type,x:t.x,z:t.z,damage:damage,weaponId:weaponId,hp:t.hp,killed:t.hp<=0})
  if(t.hp<=0&&!t.dead){
   t.dead=true;this.kills+=1
   const pts=Math.round(t.score*this.combo);this.score+=pts
   this._emit('kill',{targetId:t.id,type:t.type,x:t.x,z:t.z,points:pts,combo:this.combo,total:this.score})
   this.combo=Math.min(5,this.combo+1);this.comboTimer=3.2
   if(t.type==='runner')this._complete('chase')
  }
  return true
 }
 _complete(reason){
  if(this.state!=='playing')return
  this.state='complete';this._result=reason||'complete'
  const bonus=this.missionId==='range'?500:400
  this.score+=bonus
  if(this.bests){this.bests[this.missionId]=Math.max(this.bests[this.missionId]||0,this.score)}
  this._emit('missionComplete',{missionId:this.missionId,reason:this._result,score:this.score,bonus:bonus,time:this.elapsed})
 }
 _fail(reason){
  if(this.state!=='playing')return
  this.state='failed';this._result=reason||'failed';this._emit('missionFail',{reason:this._result,missionId:this.missionId,score:this.score})
 }
 _updateAimTarget(){
  const a=this.aimAngle;let best=null,bestD=9
  for(const t of this.targets){if(t.hp<=0)continue;const dx=t.x-this.player.x,dz=t.z-this.player.z,d=Math.hypot(dx,dz);if(d>36)continue;const ang=Math.atan2(dx,dz);let diff=Math.abs(Math.atan2(Math.sin(ang-a),Math.cos(ang-a)));const reach=Math.atan2(t.radius+.35,Math.max(1,d));if(diff<=reach+.055&&diff<bestD){bestD=diff;best=t}}
  this._aimTarget=best?best.id:null
 }
 _advanceProjectiles(dt){
  for(const p of this.projectiles){
   if(p.dead)continue
   const steps=Math.max(1,Math.ceil(dt/.018)),h=dt/steps
   for(let s=0;s<steps&&!p.dead;s++){
    p.x+=p.vx*h;p.z+=p.vz*h;p.ttl-=h;p.trail+=h
    if(p.ttl<=0||Math.hypot(p.x,p.z)>this.arenaRadius+1.5){p.dead=true;break}
    for(const t of this.targets){
     if(t.hp<=0)continue
     const dx=t.x-p.x,dz=t.z-p.z
     if(dx*dx+dz*dz<=(t.radius+.34)**2){
      const hit=this._damageTarget(t,p.damage,p.weapon,p.x,p.z)
      if(hit&&!p.burst.hit){p.burst.hit=true;this.hits++}
      if(hit&&p.splash>0){
       for(const o of this.targets){if(o===t||o.hp<=0)continue;const dd=Math.hypot(o.x-p.x,o.z-p.z);if(dd<=p.splash)this._damageTarget(o,p.damage*.55,p.weapon,p.x,p.z)}
      }
      p.dead=true;break
     }
    }
   }
  }
  this.projectiles=this.projectiles.filter(p=>!p.dead)
 }
 _advanceEnemyShots(dt){
  for(const s of this.enemyShots){
   if(s.dead)continue
   s.x+=s.vx*dt;s.z+=s.vz*dt;s.ttl-=dt
   if(s.ttl<=0){s.dead=true;continue}
   const dx=this.player.x-s.x,dz=this.player.z-s.z
   if(dx*dx+dz*dz<=(ARENA.playerRadius+.38)**2){s.dead=true;this.hurtPlayer(s.damage,'enemy-shot')}
  }
  this.enemyShots=this.enemyShots.filter(s=>!s.dead)
 }
 _updateRange(dt){
  for(const t of this.targets){
   if(t.hp<=0)continue
   t.age+=dt;t.contactCd=Math.max(0,t.contactCd-dt);t.hitFlash=Math.max(0,t.hitFlash-dt*4)
   if(t.behavior==='chase'){
    const T=TARGET_TYPES[t.type],dx=this.player.x-t.x,dz=this.player.z-t.z,d=Math.hypot(dx,dz)||1
    if(d>T.contactGap){t.x+=dx/d*T.speed*dt;t.z+=dz/d*T.speed*dt;const l=Math.hypot(t.x,t.z),m=this.arenaRadius-1.5;if(l>m){t.x*=m/l;t.z*=m/l}}
    else if(t.contactCd<=0){t.contactCd=.78;this.hurtPlayer(T.contact,'contact')}
   }else if(t.behavior==='hover'){
    t.x=t.spawnX+Math.sin(t.age*.62+t.phase)*1.05;t.z=t.spawnZ+Math.cos(t.age*.51+t.phase)*.8
    t.shotTimer-=dt
    if(t.shotTimer<=0){t.shotTimer=TARGET_TYPES.drone.fireEvery
     const dx=this.player.x-t.x,dz=this.player.z-t.z,d=Math.hypot(dx,dz)||1,T=TARGET_TYPES.drone
     this.enemyShots.push({id:'E'+(this.projSeq++),x:t.x,z:t.z,vx:dx/d*T.shotSpeed,vz:dz/d*T.shotSpeed,ttl:3.2,damage:T.shotDamage,dead:false})
     this._emit('enemyFire',{targetId:t.id,x:t.x,z:t.z})
    }
   }
  }
  if(this.targets.length===0){
   if(this.wave<MISSIONS.range.waves.length){
    this.waveDelay-=dt
    if(this.waveDelay<=0){if(this.waveDelay===0)this.waveDelay=-1;else this._beginWave(this.wave+1)}
   }else if(this.state==='playing')this._complete('cleared')
  }
 }
 _updateChase(dt){
  const r=this.runner,ch=this._chase;if(!r||!ch)return
  r.age+=dt;r.hitFlash=Math.max(0,r.hitFlash-dt*4)
  const node=ch.path[ch.node],dx=node.x-r.x,dz=node.z-r.z,d=Math.hypot(dx,dz)
  if(d<.25){ch.node=(ch.node+1)%ch.path.length;this.checkpoint=ch.node;this._checkpointTotal++;this._emit('checkpoint',{index:ch.node,count:this._checkpointTotal});}
  else {const sp=ch.speed*dt;r.x+=dx/d*Math.min(sp,d);r.z+=dz/d*Math.min(sp,d)}
  const pd=dist(this.player,r)
  if(pd<11)this.lock=Math.min(100,this.lock+52*dt)
  else if(pd>18)this.lock=Math.max(0,this.lock-38*dt)
  else this.lock=Math.max(0,this.lock-8*dt)
  const held=this.lock>=25
  if(held!==this._lockHeld){this._lockHeld=held;this._emit(held?'lock':'lockLost',{lock:this.lock})}
 }
 tickGear(dt){
  this.cooldown=Math.max(0,this.cooldown-dt);this.comboTimer=Math.max(0,this.comboTimer-dt)
  if(this.comboTimer<=0)this.combo=1
  if(this.reloading){this.reloading.t+=dt;if(this.reloading.t>=this.reloading.duration){const w=this.weapons.find(x=>x.id===this.reloading.weapon);if(w)w.ammo=w.magazine;this._emit('reloadDone',{weapon:this.reloading.weapon});this.reloading=null}}
 }
 update(dt){
  if(this.state!=='playing')return
  dt=clamp(Number(dt)||0,0,.05);if(dt<=0)return
  this.elapsed+=dt;this.timeLeft-=dt
  if(this.timeLeft<=0){this._fail('timeout');return}
  // player movement (world X/Z); clamp to circular arena
  const pl=this.player,speed=ARENA.playerSpeed
  if(this.move.x||this.move.z){
   pl.x+=this.move.x*speed*dt;pl.z+=this.move.z*speed*dt
   const l=Math.hypot(pl.x,pl.z),m=this.arenaRadius-1.0
   if(l>m){pl.x*=m/l;pl.z*=m/l}
  }
  this.tickGear(dt)
  if(this.firing)this.fire()
  this._advanceProjectiles(dt)
  if(this.missionId==='range')this._updateRange(dt);else if(this.missionId==='chase')this._updateChase(dt)
  this._advanceEnemyShots(dt)
  this.targets=this.targets.filter(t=>t.hp>0)
  this._updateAimTarget()
 }
 getSnapshot(){
  const w=this.currentWeapon,pl=this.player
  const runner=this.missionId==='chase'?this.runner:null
  return {version:VERSION,state:this.state,missionId:this.missionId,missionName:this.mission?this.mission.name:'',missionTag:this.mission?this.mission.tag:'',objective:this.mission?this.mission.desc:'',
   score:this.score,best:this.best,combo:this.combo,comboTimer:this.comboTimer,wave:this.wave,totalWaves:this.missionId==='range'?MISSIONS.range.waves.length:0,
   timeLeft:Math.max(0,this.timeLeft),elapsed:this.elapsed,shots:this.shots,hits:this.hits,kills:this.kills,accuracy:this.shots?Math.min(100,Math.round(this.hits/this.shots*100)):0,
   player:{x:pl.x,z:pl.z,hp:pl.hp,maxHp:pl.maxHp,aimX:pl.aimX,aimZ:pl.aimZ,aimAngle:this.aimAngle,onTarget:!!this._aimTarget,aimTarget:this._aimTarget},
   weapon:{id:w.id,name:w.name,tag:w.tag,color:w.color,ammo:w.ammo,magazine:w.magazine,reloading:!!this.reloading,reloadProgress:this.reloading?clamp(this.reloading.t/this.reloading.duration,0,1):0,cooldown:this.cooldown},
   weapons:this.weapons.map(w=>({id:w.id,name:w.name,color:w.color,ammo:w.ammo,magazine:w.magazine})),
   targets:this.targets.map(t=>({id:t.id,type:t.type,name:t.name,short:t.short,x:t.x,z:t.z,hp:t.hp,maxHp:t.maxHp,radius:t.radius,score:t.score,age:t.age,node:t.node||0})),
   projectiles:this.projectiles.map(p=>({id:p.id,x:p.x,z:p.z,weapon:p.weapon})),
   enemyShots:this.enemyShots.map(s=>({id:s.id,x:s.x,z:s.z})),
   chase:this.missionId==='chase'?{lock:this.lock,held:this._lockHeld,checkpoint:this.checkpoint,checkpointCount:this.checkpointCount,totalCheckpoints:this._checkpointTotal,targetHp:runner?runner.hp:0,targetMaxHp:runner?runner.maxHp:TARGET_TYPES.runner.hp,targetX:runner?runner.x:0,targetZ:runner?runner.z:0}:null,
   result:this._result
  }
 }
}

// ---------------- 3D / DOM facade (independent full-screen overlay; no game globals) ----------------
function createArcade(opts){
 opts=opts||{}
 const doc=root.document,THREE=opts.THREE||root.THREE
 if(!doc)throw new Error('XHArcade.create requires a document')
 if(!THREE)throw new Error('XHArcade.create requires THREE')
 const storageKey=opts.storageKey||'xhArcade.v1'
 let storage
 try{storage=opts.storage||root.localStorage}catch{}
 const bests={range:0,chase:0}
 try{const raw=storage&&storage.getItem(storageKey);if(raw){const b=JSON.parse(raw);bests.range=Math.max(0,Number(b.range)||0);bests.chase=Math.max(0,Number(b.chase)||0)}}catch(e){}
 const core=new Core({seed:opts.seed||0x51a7e,bests:bests})
 const host=opts.host||null
 let phase='closed',disposed=false,overlay=null,canvas=null,renderer=null,scene=null,camera=null,raf=0,last=0
 let held=new Set(),firingKey=false,firingMouse=false,touchFiring=false,touchMove={x:0,z:0},stickId=null
 let pointer={x:0,y:0,has:false},isTouch=false,selectedMission='range',prevFocus=null,keyBound=false
 let soundCtx=null,soundReady=false,audioEvents=0
 let stats={fxSpawned:0,hitFx:0,killFx:0,muzzle:0,checkpoints:0,playerHits:0,shots:0}
 let playerRoot=null,gunModels={},currentGun=null,weaponId='pulse',muzzleFlash=null,hitMarkerT=0,recoil=0,playerFlash=0
 const targetViews=new Map(),projViews=new Map(),shotViews=new Map(),fx=[]
 let arenaRing=null,arenaPulse=0,ui={}
 let cameraPos=new THREE.Vector3(0,8.2,27.2)
 const raycaster=new THREE.Raycaster(),planeY=.85,ndc={x:0,y:0}
 function $(sel){return overlay?overlay.querySelector(sel):null}
 function setText(key,v){const e=ui[key];if(e&&e.textContent!==String(v))e.textContent=String(v)}
 function onEvent(fn){if(typeof fn==='function')opts.onEvent=fn}
 function emit(type,data){try{opts.onEvent&&opts.onEvent(type,data)}catch(e){}}
 function saveBests(){try{storage&&storage.setItem(storageKey,JSON.stringify({range:core.bests.range||0,chase:core.bests.chase||0}))}catch(e){}}
 function loadBest(id){return Math.max(0,Number(core.bests[id])||0)}

 // ---------- overlay DOM / CSS ----------
 function buildOverlay(){
  if(overlay)return
  overlay=doc.createElement('div');overlay.id='xhArcade';overlay.className='xh-arcade';overlay.tabIndex=-1
  overlay.style.display='none';overlay.dataset.phase='closed'
  overlay.innerHTML='<style>'+CSS+'</style>'+
  '<canvas class="xa-canvas" data-a="canvas"></canvas><div class="xa-vignette"></div>'+
  '<div class="xa-top"><div class="xa-brand"><b>XH // 全息训练场</b><span>ARCADE SIMULATION · 独立虚构挑战</span></div>'+
   '<div class="xa-metrics"><div><small>任务</small><strong data-a="mission">—</strong></div><div><small>分数</small><strong data-a="score">0</strong></div><div><small>连击</small><strong data-a="combo">×1</strong></div><div><small>波次 / 时限</small><strong data-a="wave">—</strong></div></div>'+
   '<button class="xa-btn xa-exitbtn" data-a="pause" type="button">暂停</button></div>'+
  '<div class="xa-objective" data-a="objective"></div>'+
  '<div class="xa-hud"><div class="xa-hp"><span>护盾</span><div class="xa-bar"><i data-a="hpbar"></i></div><em data-a="hptext">100</em></div>'+
   '<div class="xa-weapon"><span data-a="weapon">脉冲发射器</span><small data-a="weaponTag">均衡 · 自动</small><div class="xa-ammo"><b data-a="ammo">18</b><span>/</span><small data-a="mag">18</small></div><div class="xa-reload" data-a="reloadbar"><i></i></div></div>'+
   '<div class="xa-track" data-a="track"><span>追踪值</span><div class="xa-bar"><i data-a="lockbar"></i></div><em data-a="locktext">0%</em><small data-a="checkpoint"></small></div></div>'+
  '<div class="xa-crosshair" data-a="crosshair"><i></i><b data-a="hitmark">×</b></div>'+
  '<div class="xa-hint">WASD 移动 · 鼠标瞄准 · 左键发射 · R 装填 · Q 切换 · Esc 暂停</div>'+
  '<div class="xa-menu" data-a="menu"><div class="xa-menuCard"><p class="xa-kicker">ARCADE　/　独立虚构挑战</p><h1>全息训练场</h1>'+
  '<div class="xa-missions"><button class="xa-mission" data-a="start" data-mission="range"><b>01　靶机清剿</b><span>120 秒 · 击破三波机器人</span><em data-a="best-range"></em></button>'+
  '<button class="xa-mission" data-a="start" data-mission="chase"><b>02　追迹 V-07</b><span>70 秒 · 靠近靶机，追踪至 25% 再发射</span><em data-a="best-chase"></em></button></div>'+
  '<p class="xa-help">键鼠　WASD 移动，鼠标瞄准，左键发射，R 装填，Q 切换<br>触屏　左摇杆移动，自动瞄准，按住发射</p>'+
  '<button class="xa-btn" data-a="exit">取消并返回</button></div></div>'+
  '<div class="xa-result" data-a="break" hidden><div class="xa-resultCard"><h2>挑战暂停</h2><div class="xa-resultBtns"><button class="xa-btn" data-a="resume">继续挑战</button><button class="xa-btn" data-a="toMenu">重选任务</button><button class="xa-btn" data-a="exit">退出训练场</button></div></div></div>'+
  '<div class="xa-result" data-a="result" hidden><div class="xa-resultCard"><p class="xa-kicker" data-a="resultKicker">MISSION COMPLETE</p><h2 data-a="resultTitle">清剿完成</h2><div class="xa-resultGrid"><div><small>分数</small><b data-a="resultScore">0</b></div><div><small>命中率</small><b data-a="resultAcc">0%</b></div><div><small>用时</small><b data-a="resultTime">0.0s</b></div></div><div class="xa-resultBtns"><button class="xa-btn xa-primary" type="button" data-a="retry">再来一次</button><button class="xa-btn" type="button" data-a="toMenu">返回任务</button><button class="xa-btn" type="button" data-a="exit2">退出训练场</button></div></div></div>'+
  '<div class="xa-touch"><div class="xa-stick" data-a="stick" aria-label="移动摇杆"><i></i></div><div class="xa-touchbtns"><button type="button" class="xa-touchbtn xa-reload" data-a="touch-reload">装填</button><button type="button" class="xa-touchbtn xa-switch" data-a="touch-switch">切换</button><button type="button" class="xa-touchbtn xa-firebtn" data-a="touch-fire">发射</button></div></div>'+
  '<div class="xa-disclaimer">虚构训练场 · 原创靶机与虚拟光波发射器 · 非真实地点 / 非真实武器 / 非真实人物</div>'
  doc.body.appendChild(overlay);canvas=$('[data-a="canvas"]')
  const ids=['mission','score','combo','wave','objective','hpbar','hptext','weapon','weaponTag','ammo','mag','reloadbar','track','lockbar','locktext','checkpoint','crosshair','hitmark','menu','result','resultKicker','resultTitle','resultScore','resultAcc','resultTime','retry','toMenu','exit2','exit','best-range','best-chase','stick','touch-fire','touch-reload','touch-switch','reloadbar']
  for(const id of ids)ui[id]=$('[data-a="'+id+'"]')
  ui.vignette=$('.xa-vignette');ui.break=$('[data-a="break"]')
  ui['touch-reload'].classList.remove('xa-reload')
  ui.reloadFill=ui.reloadbar?ui.reloadbar.querySelector('i'):null
  overlay.addEventListener('contextmenu',e=>e.preventDefault())
  overlay.addEventListener('pointerdown',onPointerDown,false)
  overlay.addEventListener('pointermove',onPointerMove,false)
  overlay.addEventListener('pointerup',onPointerUp,false)
  overlay.addEventListener('pointercancel',onPointerUp,false)
  overlay.addEventListener('click',onClick,false)
  const stick=ui.stick
  if(stick){
   stick.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();stickId=e.pointerId;try{stick.setPointerCapture(e.pointerId)}catch(x){};moveStick(e)})
   stick.addEventListener('pointermove',e=>{if(e.pointerId===stickId){e.stopPropagation();moveStick(e)}})
   const up=e=>{if(e.pointerId===stickId){e.stopPropagation();stickId=null;touchMove={x:0,z:0};stick.classList.remove('held');const kn=stick.querySelector('i');if(kn)kn.style.transform=''}}
   stick.addEventListener('pointerup',up);stick.addEventListener('pointercancel',up)
  }
  const tf=ui['touch-fire']
  if(tf){tf.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();ensureAudio();touchFiring=true;try{tf.setPointerCapture(e.pointerId)}catch(x){}});const off=e=>{touchFiring=false};tf.addEventListener('pointerup',off);tf.addEventListener('pointercancel',off);tf.addEventListener('lostpointercapture',off)}
 }
 function moveStick(e){
  const el=ui.stick;if(!el)return;const r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,rad=Math.min(r.width,r.height)*.34
  let dx=(e.clientX-cx)/rad,dy=(e.clientY-cy)/rad;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}
  touchMove={x:dx,z:dy};el.classList.add('held');const kn=el.querySelector('i');if(kn)kn.style.transform='translate('+(dx*rad*.7)+'px,'+(dy*rad*.7)+'px)'
 }

 // ---------- input (scoped to overlay; original keys never see keydowns while open) ----------
 function resetInput(){
  held.clear();firingKey=firingMouse=touchFiring=false;stickId=null;touchMove={x:0,z:0}
  core.setMove(0,0);core.setFiring(false)
  ui.stick.classList.remove('held');ui.stick.querySelector('i').style.transform=''
 }
 function pauseMission(){
  if(phase!=='playing')return
  resetInput();overlay.dataset.phase=phase='paused';ui.break.hidden=false;overlay.focus()
 }
 function resumeMission(){
  if(phase!=='paused')return
  ui.break.hidden=true;overlay.dataset.phase=phase='playing';last=performance.now();overlay.focus()
 }
 if(!opts.field){
  root.addEventListener('blur',pauseMission)
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)pauseMission()})
 }
 function onKeyDown(e){
  if(phase==='closed')return
  if(e.metaKey||e.ctrlKey||e.altKey)return
  const k=e.code
  e.stopImmediatePropagation()
  if(k==='Tab'||(k==='Enter'&&e.target.tagName==='BUTTON'))return
  e.preventDefault()
  if(e.repeat)return
  if(k==='KeyX')return exit()
  if(k==='Escape'||k==='KeyP')return phase==='playing'?pauseMission():phase==='paused'?resumeMission():exit()
  if(phase==='menu'&&['Enter','Space','Digit1','Digit2'].includes(k))return startMission(k==='Digit2'?'chase':k==='Digit1'?'range':selectedMission)
  if(phase==='paused'&&k==='Enter')return resumeMission()
  if(phase!=='playing')return
  held.add(k)
  if(k==='Space'||k==='KeyU')firingKey=true
  if(k==='KeyR'||k==='KeyO')core.reload()
  if(k==='KeyQ')core.switchWeapon()
  if(/^Digit[123]$/.test(k))core.switchWeapon(WEAPONS[+k[5]-1].id)
 }
 function onKeyUp(e){
  held.delete(e.code);firingKey=held.has('Space')||held.has('KeyU')
 }
 function bindKeys(){if(keyBound)return;root.addEventListener('keydown',onKeyDown,true);root.addEventListener('keyup',onKeyUp,false);keyBound=true}
 function unbindKeys(){if(!keyBound)return;root.removeEventListener('keydown',onKeyDown,true);root.removeEventListener('keyup',onKeyUp,false);keyBound=false}
 function onPointerDown(e){
  e.stopPropagation()
  if(phase!=='playing')return
  const t=e.target
  if(t&&t.closest&&t.closest('[data-a="stick"]'))return
  if(t&&t.closest&&t.closest('button')){if(t.closest('[data-a="touch-fire"]')){ensureAudio();touchFiring=true}return}
  if(t===canvas&&e.pointerType==='mouse'&&e.button===0){
   t.setPointerCapture(e.pointerId);ensureAudio();firingMouse=true
   pointer={x:e.clientX,y:e.clientY,has:true};setAimFromClient(pointer.x,pointer.y)
   core.fire();e.preventDefault()
  }
 }
 function onPointerMove(e){
  e.stopPropagation()
  if(e.pointerType!=='mouse')return
  pointer={x:e.clientX,y:e.clientY,has:true}
  if(e.target===canvas&&phase==='playing'&&!isTouch)setAimFromClient(e.clientX,e.clientY)
 }
 function onPointerUp(e){e.stopPropagation();if(e.pointerType==='mouse')firingMouse=false}
 function onClick(e){
  e.stopPropagation();const b=e.target&&e.target.closest?e.target.closest('[data-a]'):null;if(!b)return
  const a=b.getAttribute('data-a')
  if(a==='pause')pauseMission()
  else if(a==='resume')resumeMission()
  else if(a==='exit'||a==='exit2')exit()
  else if(a==='start'){ensureAudio();startMission(b.getAttribute('data-mission')||'range')}
  else if(a==='retry'){ensureAudio();startMission(core.missionId||selectedMission)}
  else if(a==='toMenu')toMenu()
  else if(a==='touch-reload'){ensureAudio();core.reload()}
  else if(a==='touch-switch'){ensureAudio();core.switchWeapon()}
 }
 function setAimFromClient(cx,cy){
  if(!camera||!canvas)return
  const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return
  ndc.x=((cx-r.left)/r.width)*2-1;ndc.y=-(((cy-r.top)/r.height)*2-1)
  raycaster.setFromCamera(ndc,camera)
  const o=raycaster.ray.origin,d=raycaster.ray.direction
  if(Math.abs(d.y)<1e-5)return
  const t=(planeY-o.y)/d.y;if(t<=0)return
  core.setAim(o.x+d.x*t,o.z+d.z*t)
 }

 // ---------- materials / shared basic geometry ----------
 const MAT={} ,GEO={}
 function std(color,metal,rough,emissive){return new THREE.MeshStandardMaterial({color:color,metalness:metal===undefined?.35:metal,roughness:rough===undefined?.55:rough,emissive:emissive===undefined?0x000000:emissive,emissiveIntensity:emissive?1.4:0})}
 const glowCache=new Map()
 function bmat(color,opacity,add){
  const key=[color,opacity,add].join('/')
  if(!glowCache.has(key))glowCache.set(key,new THREE.MeshBasicMaterial({color,transparent:true,opacity:opacity??1,depthWrite:false,blending:add===false?THREE.NormalBlending:THREE.AdditiveBlending,side:THREE.DoubleSide}))
  return glowCache.get(key)
 }
 function mkMat(){
  MAT.dark=std(0x0a1621,.55,.48);MAT.steel=std(0x2d4e5c,.72,.34);MAT.cyan=std(0x62d8e6,.35,.4)
  MAT.white=std(0xcfd9e0,.25,.58);MAT.black=std(0x101b23,.4,.6)
  MAT.coreCyan=std(0x28f0ff,.15,.3,0x0d6c79);MAT.coreOrange=std(0xff9b42,.15,.36,0x7a3408);MAT.corePink=std(0xff66dd,.15,.32,0x7a1668);MAT.coreRed=std(0xff5a55,.2,.34,0x77110f)
  MAT.glowCyan=bmat(0x66f4ff,.9);MAT.glowOrange=bmat(0xffb25a,.9);MAT.glowPink=bmat(0xff8be7,.9);MAT.glowRed=bmat(0xff746a,.9);MAT.whiteGlow=bmat(0xffffff,.9)
  GEO.thinRing=new THREE.RingGeometry(.985,1,96);GEO.box=new THREE.BoxGeometry(1,1,1);GEO.sphere=new THREE.SphereGeometry(1,12,8);GEO.cyl=new THREE.CylinderGeometry(1,1,1,12);GEO.torus=new THREE.TorusGeometry(1,.12,6,20);GEO.ring=new THREE.RingGeometry(.55,1,32);GEO.octa=new THREE.OctahedronGeometry(1,0);GEO.cone=new THREE.ConeGeometry(1,1,8)
 }
 if(opts.field){
  scene=opts.field;mkMat()
  return {core,makeGun,buildTargetView,fxRing,fxSparks,updateFx,clearFx}
 }
 function part(parent,geo,mat,x,y,z,sx,sy,sz,rx,ry,rz){const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);m.scale.set(sx===undefined?1:sx,sy===undefined?1:sy,sz===undefined?1:sz);if(rx)m.rotation.x=rx;if(ry)m.rotation.y=ry;if(rz)m.rotation.z=rz;parent.add(m);return m}

 // ---------- arena scene (abstract holographic training ground; no real map/locations) ----------
 function buildScene(){
  if(renderer)return
  mkMat()
  renderer=opts.renderer||new THREE.WebGLRenderer({canvas,antialias:true})
  if(!opts.renderer)renderer.setSize(root.innerWidth,root.innerHeight,false)
  scene=new THREE.Scene();scene.background=new THREE.Color(0x040b13);scene.fog=new THREE.Fog(0x040b13,30,94)
  camera=new THREE.PerspectiveCamera(52,(root.innerWidth||1280)/(root.innerHeight||720),.1,160)
  camera.position.copy(cameraPos);camera.lookAt(0,1.3,12)
  const hemi=new THREE.HemisphereLight(0x7edcff,0x071019,1.15);scene.add(hemi)
  const dir=new THREE.DirectionalLight(0xd8f5ff,1.5);dir.position.set(-9,20,12);scene.add(dir)
  const rim=new THREE.DirectionalLight(0xff6fc9,.5);rim.position.set(11,6,-16);scene.add(rim)
  // ground disc, grid, perimeter ring and abstract pylons
  const ground=part(scene,new THREE.CircleGeometry(ARENA.radius+5,64),std(0x07141d,.1,.9),0,-.02,0,1,1,1,-Math.PI/2,0,0)
  const grid=new THREE.GridHelper(60,30,0x1f8799,0x10313c);grid.position.y=.012;scene.add(grid)
  arenaRing=part(scene,GEO.thinRing,bmat(0x54e9ff,.9),0,.03,0,ARENA.radius,ARENA.radius,1,-Math.PI/2,0,0)
  for(let i=0;i<12;i++){const a=i/12*TAU,x=Math.cos(a)*(ARENA.radius+1.7),z=Math.sin(a)*(ARENA.radius+1.7);const col=i%3===0?MAT.cyan:MAT.steel;part(scene,GEO.cyl,col,x,1.1,z,.24,.24,2.2);part(scene,GEO.sphere,i%3===0?MAT.glowCyan:MAT.glowOrange,x,2.35,z,.22,.22,.22);part(scene,GEO.torus,i%3===0?MAT.glowCyan:MAT.glowOrange,x,2.3,z,1.05,1.05,.3,Math.PI/2)}
  for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2,x=Math.cos(a)*20,z=Math.sin(a)*20;const gate=new THREE.Group();gate.position.set(x,0,z);gate.rotation.y=-a+Math.PI/2;part(gate,GEO.box,MAT.steel,0,2.1,0,.5,4.2,.5);part(gate,GEO.box,MAT.steel,0,4.2,0,5.4,.34,.4);part(gate,GEO.box,MAT.glowCyan,0,4.02,0,4.6,.08,.06);scene.add(gate)}
  // star-ish ceiling points (abstract, not a skyline)
  const pg=new THREE.BufferGeometry(),arr=[];for(let i=0;i<90;i++){arr.push((Math.random()-.5)*110,10+Math.random()*32,(Math.random()-.5)*110)}pg.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));scene.add(new THREE.Points(pg,new THREE.PointsMaterial({color:0x73c8e6,size:.32,transparent:true,opacity:.55,depthWrite:false})))
  // player
  playerRoot=buildPlayer();scene.add(playerRoot)
  // Segmented scoring rings and a dashed circuit for V-07.
  for(const r of [5,12,20])for(let i=0;i<4;i++)
   part(scene,new THREE.RingGeometry(r-.09,r,32,1,i*TAU/4+.07,TAU/4-.14),bmat(0x38cbfc,.4),0,.04,0,1,1,1,-Math.PI/2)
  buildGuns()
  // muzzle flash pool (one reusable sprite group)
  muzzleFlash=new THREE.Group();muzzleFlash.visible=false;scene.add(muzzleFlash);part(muzzleFlash,GEO.octa,bmat(0xffffff,.95),0,0,0,.18,.18,.18);part(muzzleFlash,GEO.ring,bmat(0x8ff8ff,.8),0,0,0,.45,.45,.9);part(muzzleFlash,GEO.octa,bmat(0x8ff8ff,.55),0,0,.18,.09,.09,.5)
  buildBounds()
 }
 function buildPlayer(){
  const g=new THREE.Group();g.name='xh-operative'
  part(g,GEO.torus,MAT.cyan,0,.16,0,.75,.75,.36,Math.PI/2).name='hover-ring'
  part(g,GEO.torus,bmat(0x61ecff,.45),0,.05,0,.93,.93,.2,Math.PI/2)
  part(g,GEO.cyl,MAT.black,0,.54,0,.42,.5,.55);part(g,GEO.box,MAT.white,0,1.12,0,.66,.68,.46);part(g,GEO.box,MAT.steel,0,1.24,.03,.74,.22,.52)
  part(g,GEO.box,MAT.cyan,0,1.2,-.248,.36,.08,.06)
  part(g,GEO.sphere,MAT.white,0,1.64,0,.3,.32,.3);part(g,GEO.box,MAT.coreCyan,0,1.63,.24,.42,.14,.14)
  part(g,GEO.box,MAT.steel,-.45,1.22,0,.18,.3,.36);part(g,GEO.box,MAT.steel,.45,1.22,0,.18,.3,.36)
  part(g,GEO.box,MAT.black,-.24,.3,0,.22,.58,.28);part(g,GEO.box,MAT.black,.24,.3,0,.22,.58,.28)
  part(g,GEO.sphere,MAT.glowCyan,0,.08,0,.16,.03,.16)
  g.userData.walk=0;return g
 }
 function makeGun(id){
  const w=WEAPONS.find(x=>x.id===id)||WEAPONS[0],g=new THREE.Group();g.name='xh-emitter-'+id
  const colored=w.id==='pulse'?MAT.coreCyan:w.id==='scatter'?MAT.coreOrange:MAT.corePink
  const glow=w.id==='pulse'?MAT.glowCyan:w.id==='scatter'?MAT.glowOrange:MAT.glowPink
  part(g,GEO.box,MAT.white,0,.08,0,.24,.22,.55);part(g,GEO.box,MAT.steel,0,-.08,0,.2,.2,.36)
  part(g,GEO.box,MAT.black,0,-.28,-.05,.16,.4,.18,-.25)
  part(g,GEO.box,colored,0,.08,.3,.13,.13,.12)
  if(id==='pulse'){
   part(g,GEO.torus,glow,0,.1,.42,.23,.23,.8);part(g,GEO.torus,MAT.white,0,.1,.44,.32,.32,.3);part(g,GEO.box,MAT.cyan,0,.1,.24,.1,.08,.4)
  }else if(id==='scatter'){
   for(const s of [-1,1])part(g,GEO.box,MAT.steel,s*.15,.08,.42,.08,.16,.42,0,0,s*.28)
   part(g,GEO.cone,glow,0,.08,.46,.3,.28,.3,Math.PI/2);part(g,GEO.torus,MAT.white,0,.1,.34,.34,.34,.3)
  }else{
   part(g,GEO.sphere,glow,0,.28,.48,.3,.3,.3);part(g,GEO.torus,MAT.steel,0,.28,.48,.38,.38,.36,Math.PI/2);part(g,GEO.torus,glow,0,.28,.48,.46,.46,.22)
  }
  return g
 }
 function buildGuns(){for(const w of WEAPONS){const g=makeGun(w.id);g.position.set(.47,1.14,.22);g.visible=false;playerRoot.add(g);gunModels[w.id]=g}}
 function setWeaponModel(id){if(currentGun)currentGun.visible=false;currentGun=gunModels[id]||gunModels.pulse;weaponId=id;if(currentGun)currentGun.visible=true}
 function buildBounds(){/* reserved for future arena props; circular bounds handled by Core */}

 // ---------- views ----------
 function buildTargetView(t){
  const T=TARGET_TYPES[t.type],g=new THREE.Group();g.name='xh-target-'+t.id
  const coreMat=t.type==='heavy'?MAT.coreRed:t.type==='runner'?MAT.corePink:t.type==='drone'?MAT.coreCyan:MAT.coreOrange
  const glow=t.type==='heavy'?MAT.glowRed:t.type==='runner'?MAT.glowPink:t.type==='drone'?MAT.glowCyan:MAT.glowOrange
  if(t.type==='sweeper'||t.type==='heavy'){
   const s=t.type==='heavy'?1.35:1
   part(g,GEO.torus,MAT.steel,0,.5,0,1.05*s,1.05*s,.42,Math.PI/2)
   part(g,GEO.cyl,MAT.steel,0,.72,0,.82*s,.95*s,.42*s)
   part(g,GEO.sphere,coreMat,0,.96,0,.43*s,.32*s,.43*s)
   part(g,GEO.sphere,glow,0,.98,.32*s,.16*s,.14*s,.52*.14*s)
   part(g,GEO.octa,glow,0,1.25,0,.16*s,.16*s,.16*s)
   part(g,GEO.torus,glow,0,.62,0,1.16*s,1.16*s,.25,Math.PI/2)
   for(const zz of [-.55*s,.55*s])part(g,GEO.box,MAT.black,0,.36,zz,.95*s,.26,.28*s)
  }else if(t.type==='drone'){
   part(g,GEO.octa,MAT.steel,0,1.45,0,.55,.6,.55);part(g,GEO.torus,glow,0,1.45,0,.95,.95,.55,Math.PI/2);part(g,GEO.sphere,coreMat,0,1.45,0,.3,.3,.3);part(g,GEO.sphere,glow,0,1.45,.3,.14,.14,.14)
   for(const s of [-1,1])part(g,GEO.box,MAT.black,s*.62,1.45,0,.34,.12,.2)
  }else if(t.type==='runner'){
   part(g,GEO.torus,MAT.steel,0,1.02,0,.9,.9,.34,Math.PI/2);part(g,GEO.torus,glow,0,1.02,0,1.08,1.08,.22,Math.PI/2);part(g,GEO.sphere,coreMat,0,1.02,0,.5,.5,.5);part(g,GEO.sphere,glow,0,1.02,.38,.16,.16,.16)
   for(let i=0;i<4;i++)part(g,GEO.cone,MAT.black,Math.cos(i*Math.PI/2)*.78,1.02,Math.sin(i*Math.PI/2)*.78,.14,.42,.14,0,-i*Math.PI/2,0)
  }
  // HP bar (DOM-like 3D planes); only visible when damaged
  const bar=new THREE.Group();bar.position.y=t.type==='heavy'?2.05:t.type==='runner'?2.0:t.type==='drone'?2.32:1.9
  const bg=part(bar,GEO.box,bmat(0x02121a,.8,false),0,0,0,1.42,.11,.01);const fill=part(bar,GEO.box,bmat(t.type==='runner'?0xff7de7:0x93f7ff,.95,false),0,0,.012,1.36,.065,.012);bar.visible=false;g.add(bar)
  g.userData={type:t.type,bar:bar,fill:fill,flash:0,baseRadius:t.radius}
  return g
 }
 function syncTargets(s){
  const seen=new Set()
  for(const t of s.targets){seen.add(t.id);let v=targetViews.get(t.id);if(!v){v=buildTargetView(t);targetViews.set(t.id,v);scene.add(v);v.position.set(t.x,0,t.z)}v.position.x=t.x;v.position.z=t.z;v.rotation.y=Math.atan2(s.player.x-t.x,s.player.z-t.z)
   if(v.userData.flash>0){v.userData.flash=Math.max(0,v.userData.flash-.09);const sc=1+v.userData.flash*.14;v.scale.setScalar(sc)}else if(v.scale.x!==1)v.scale.setScalar(1)
   const bar=v.userData.bar;bar.visible=t.hp<t.maxHp||t.type==='runner';bar.quaternion.copy(camera.quaternion);v.userData.fill.scale.x=Math.max(.02,t.hp/t.maxHp)
   v.userData.bar.quaternion.copy(v.quaternion).invert().multiply(camera.quaternion)
  }
  for(const [id,v] of [...targetViews]){if(!seen.has(id)){scene.remove(v);targetViews.delete(id)}}
 }
 function syncProjectiles(s){
  const seen=new Set()
  for(const p of s.projectiles){seen.add(p.id);let v=projViews.get(p.id);const w=WEAPONS.find(x=>x.id===p.weapon)||WEAPONS[0];if(!v){v=new THREE.Group();const col=w.id==='pulse'?0x70f7ff:w.id==='scatter'?0xffcf64:0xff7ddd;part(v,GEO.sphere,bmat(col,1),0,0,0,.12,.12,.12);part(v,GEO.torus,bmat(col,.55),0,0,-.14,.16,.16,.5,0,0,0);scene.add(v);projViews.set(p.id,v)}v.position.set(p.x,1.05,p.z);const dx=p.x-s.player.x,dz=p.z-s.player.z;v.rotation.y=Math.atan2(dx,dz)}
  for(const [id,v] of [...projViews])if(!seen.has(id)){scene.remove(v);projViews.delete(id)}
  const seenS=new Set()
  for(const q of s.enemyShots){seenS.add(q.id);let v=shotViews.get(q.id);if(!v){v=new THREE.Group();part(v,GEO.sphere,bmat(0xff8a58,1),0,0,0,.16,.16,.16);part(v,GEO.torus,bmat(0xffb277,.5),0,0,0,.24,.24,.4);scene.add(v);shotViews.set(q.id,v)}v.position.set(q.x,1.0,q.z)}
  for(const [id,v] of [...shotViews])if(!seenS.has(id)){scene.remove(v);shotViews.delete(id)}
 }
 function fxRing(x,z,color,scale,life,vertical){const m=new THREE.Mesh(GEO.ring,new THREE.MeshBasicMaterial({color:color,transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));m.position.set(x,vertical?1.05:1.1,z);m.rotation.x=vertical?0:-Math.PI/2;m.scale.setScalar(.2);scene.add(m);fx.push({m,life:life||.35,max:life||.35,type:'ring',scale:scale||1});stats.fxSpawned++;return m}
 function fxSparks(x,y,z,color,n,speed){for(let i=0;i<n;i++){const m=new THREE.Mesh(GEO.octa,new THREE.MeshBasicMaterial({color:color,transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}));m.position.set(x,y,z);const a=Math.random()*TAU,e=(Math.random()-.2)*1.2,v=(speed||2.6)*(.4+Math.random()*.8);m.scale.setScalar(.05+Math.random()*.06);scene.add(m);fx.push({m,life:.42+Math.random()*.25,max:.65,type:'spark',vx:Math.cos(a)*v,vy:.7+e,vz:Math.sin(a)*v});stats.fxSpawned++}}
 function spawnHitFx(e){fxRing(e.x,e.z,0x9bf7ff,.9,.28);fxSparks(e.x,1.1,e.z,0x9bf7ff,5,2.2);stats.hitFx++;hitMarkerT=.2}
 function spawnKillFx(e){fxRing(e.x,e.z,0xffd36b,1.9,.48,true);fxRing(e.x,e.z,0xff8c5d,1.2,.38);fxSparks(e.x,1.15,e.z,0xffcb70,10,3.6);stats.killFx++}
 function spawnMuzzle(){if(!muzzleFlash)return;const w=WEAPONS.find(x=>x.id===weaponId)||WEAPONS[0];const col=w.id==='pulse'?0x8ff8ff:w.id==='scatter'?0xffd26b:0xff9be9;muzzleFlash.children.forEach(c=>{if(c.material&&c.material.color)c.material.color.setHex(col)});const a=Math.atan2(core.player.aimX-core.player.x,core.player.aimZ-core.player.z);muzzleFlash.position.set(core.player.x+Math.sin(a)*1.1,1.12,core.player.z+Math.cos(a)*1.1);muzzleFlash.rotation.y=a;muzzleFlash.visible=true;stats.muzzle++;stats.fxSpawned++}
 function updateFx(dt){
  for(const f of fx){f.life-=dt;if(f.type==='spark'){f.m.position.x+=f.vx*dt;f.m.position.y+=f.vy*dt;f.m.position.z+=f.vz*dt;f.vy-=5.8*dt}else{const k=1-clamp(f.life/f.max,0,1);const s=.2+f.scale*.95*k;f.m.scale.setScalar(s)}if(f.m.material)f.m.material.opacity=clamp(f.life/f.max,0,1)}
  for(let i=fx.length-1;i>=0;i--)if(fx[i].life<=0){scene.remove(fx[i].m);if(fx[i].m.material&&fx[i].m.material.dispose)fx[i].m.material.dispose();fx.splice(i,1)}
  if(muzzleFlash&&muzzleFlash.visible){muzzleFlash.userData.t=(muzzleFlash.userData.t||0)+dt;if(muzzleFlash.userData.t>.065){muzzleFlash.visible=false;muzzleFlash.userData.t=0}}
 }
 function clearFx(){for(const f of fx){scene.remove(f.m);if(f.m.material&&f.m.material.dispose)f.m.material.dispose()}fx.length=0;for(const [id,v] of projViews){scene.remove(v)}projViews.clear();for(const [id,v] of shotViews){scene.remove(v)}shotViews.clear();for(const [id,v] of targetViews){scene.remove(v)}targetViews.clear();if(muzzleFlash)muzzleFlash.visible=false}

 // ---------- audio: original WebAudio synthesis only ----------
 function ensureAudio(){
  if(opts.muted?.()||phase==='closed')return null
  if(soundReady)return soundCtx
  try{const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return null;if(!soundCtx)soundCtx=new AC();if(soundCtx.state==='suspended')soundCtx.resume();soundReady=true}catch(e){soundReady=false}
  return soundCtx
 }
 function tone(freq,dur,type,vol,slide){try{const c=ensureAudio();if(!c)return;const o=c.createOscillator(),g=c.createGain();o.type=type||'sine';o.frequency.value=freq;if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,slide),c.currentTime+dur);g.gain.value=vol||.05;g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+dur);o.connect(g).connect(c.destination);o.start();o.stop(c.currentTime+dur+.02)}catch(e){}}
 function sound(kind){
  audioEvents++;stats.audioEvents=audioEvents
  if(kind==='fire'){if(weaponId==='scatter')tone(190,.14,'sawtooth',.035,70);else if(weaponId==='orb')tone(260,.2,'sine',.05,90);else tone(640,.07,'triangle',.035,280)}
  else if(kind==='hit')tone(980,.06,'sine',.03,600)
  else if(kind==='kill'){tone(520,.12,'triangle',.05,880);setTimeout(()=>tone(780,.16,'sine',.04,1040),70)}
  else if(kind==='reloadStart'||kind==='reloadDone')tone(kind==='reloadStart'?210:520,.1,'square',.025,kind==='reloadStart'?150:680)
  else if(kind==='switch')tone(420,.08,'triangle',.035,560)
  else if(kind==='playerHit')tone(110,.22,'sawtooth',.06,55)
  else if(kind==='checkpoint'||kind==='lock')tone(740,.12,'sine',.035,990)
  else if(kind==='lockLost'||kind==='shield')tone(180,.12,'square',.03,120)
  else if(kind==='missionComplete'){tone(480,.16,'triangle',.05,720);setTimeout(()=>tone(620,.18,'triangle',.05,920),140);setTimeout(()=>tone(820,.24,'triangle',.05,1180),300)}
  else if(kind==='missionFail'){tone(230,.3,'sawtooth',.05,80)}
 }

 // ---------- per-frame sync ----------
 function updateViews(s,dt){
  if(!playerRoot)return
  playerRoot.position.set(s.player.x,0,s.player.z);playerRoot.rotation.y=s.player.aimAngle
  const moving=Math.hypot(s.player.x-(updateViews.px||s.player.x),s.player.z-(updateViews.pz||s.player.z))>.002
  updateViews.px=s.player.x;updateViews.pz=s.player.z
  if(currentGun){const k=recoil;currentGun.position.z=.22-k*.12;currentGun.rotation.x=-k*.22;recoil=Math.max(0,recoil-dt*7)}
  playerRoot.position.y=Math.sin(performance.now()*.0024)*.025+(moving?.03:0)
  // Keep the player and all remaining bots in frame, including behind the player.
  const xs=[s.player.x,...s.targets.map(t=>t.x)],zs=[s.player.z,...s.targets.map(t=>t.z)]
  const left=Math.min(...xs),right=Math.max(...xs),lo=Math.min(...zs),hi=Math.max(...zs)
  const tx=(left+right)/2,tz=(lo+hi)/2,depth=(hi-lo)/2
  const d=Math.max(18,depth*3.25+6,(right-left+4)*1.24/camera.aspect+depth*.6)
  cameraPos.set(tx,1+d*.8,tz+d*.6)
  camera.position.lerp(cameraPos,dt?1-Math.exp(-10*dt):1)
  camera.lookAt(camera.position.x,camera.position.y-4,camera.position.z-3);camera.updateMatrixWorld()
  syncTargets(s);syncProjectiles(s);updateFx(dt)
  if(arenaRing){arenaPulse+=dt;arenaRing.material.opacity=.42+.16*Math.sin(arenaPulse*1.7)}
  if(playerFlash>0){playerFlash=Math.max(0,playerFlash-dt*2.8);if(ui.vignette)ui.vignette.style.opacity=String(playerFlash*.8)}
  if(hitMarkerT>0){hitMarkerT=Math.max(0,hitMarkerT-dt);if(ui.hitmark)ui.hitmark.style.opacity=String(Math.min(1,hitMarkerT*8))}
  // crosshair position: mouse on desktop, nearest target on touch
  let chX=pointer.has?pointer.x:(root.innerWidth||1280)/2, chY=pointer.has?pointer.y:(root.innerHeight||720)*.52
  if(isTouch){let best=null,bd=99;for(const t of s.targets){const d=Math.hypot(t.x-s.player.x,t.z-s.player.z);if(d<bd){bd=d;best=t}}if(best){const p=worldToClient(best.x,best.z);chX=p.x;chY=p.y}}
  if(!isTouch&&!pointer.has){const p=worldToClient(s.player.aimX,s.player.aimZ);chX=p.x;chY=p.y}
  if(ui.crosshair){ui.crosshair.style.left=chX+'px';ui.crosshair.style.top=chY+'px';ui.crosshair.classList.toggle('on-target',!!s.player.onTarget);ui.crosshair.classList.toggle('reloading',!!s.weapon.reloading)}
 }
 function worldToClient(x,z){
  if(!camera||!canvas)return {x:0,y:0,visible:false}
  camera.updateMatrixWorld();const v=new THREE.Vector3(x,1.0,z).project(camera),r=canvas.getBoundingClientRect()
  return {x:r.left+(v.x*.5+.5)*r.width,y:r.top+(-v.y*.5+.5)*r.height,visible:v.z<1&&v.z>-1}
 }

 // ---------- HUD ----------
 function updateHUD(s){
  setText('score',s.score);setText('combo','×'+s.combo);setText('mission',s.missionId?(MISSIONS[s.missionId]?MISSIONS[s.missionId].short:'—'):'—')
  setText('wave',Math.ceil(s.timeLeft)+' s')
  setText('hptext',Math.max(0,Math.round(s.player.hp)));if(ui.hpbar)ui.hpbar.style.width=Math.max(0,s.player.hp/s.player.maxHp*100)+'%'
  setText('weapon',s.weapon.name);setText('weaponTag',s.weapon.tag);setText('ammo',String(s.weapon.ammo).padStart(2,'0'));setText('mag',String(s.weapon.magazine))
  if(ui.reloadFill){ui.reloadFill.style.width=(s.weapon.reloading?s.weapon.reloadProgress*100:0)+'%'}
  if(ui.reloadbar)ui.reloadbar.classList.toggle('active',!!s.weapon.reloading)
  if(ui.track){ui.track.style.display=s.missionId==='chase'?'flex':'none'}
  if(s.missionId==='chase'&&s.chase){setText('locktext',Math.round(s.chase.lock)+'%');if(ui.lockbar)ui.lockbar.style.width=s.chase.lock+'%';setText('checkpoint','检查点 '+s.chase.totalCheckpoints+' · '+s.chase.checkpointCount+' 环')}
  let obj=''
  if(s.state==='playing'){
   if(s.missionId==='range'){const alive=s.targets.length;obj='击破全部靶机 · 当前波 '+Math.max(1,s.wave)+'/'+s.totalWaves+' · 剩余 '+alive+' 台 · 得分 '+s.score}
   else {obj='接近并锁定 V-07（追踪值 ≥25 可击破护盾）· 追踪 '+Math.round(s.chase?s.chase.lock:0)+'% · 靶机装甲 '+(s.chase?s.chase.targetHp:0)+'/'+(s.chase?s.chase.targetMaxHp:0)}
  }else if(s.state==='complete')obj='任务完成 · 按“再来一次”或“返回任务”'
  else if(s.state==='failed')obj='任务失败 · 按“再来一次”或“返回任务”'
  setText('objective',obj);setText('state',s.state)
 }
 function updateMenuBests(){for(const k of ['range','chase'])setText('best-'+k,'最佳 '+loadBest(k))}
 function showMenu(){
  if(ui.menu)ui.menu.hidden=false;if(ui.result)ui.result.hidden=true;overlay.dataset.phase=phase;updateMenuBests()
 }
 function showResult(s){
  if(ui.result)ui.result.hidden=false;if(ui.menu)ui.menu.hidden=true
  setText('resultKicker',s.state==='complete'?'MISSION COMPLETE':'MISSION FAILED');setText('resultTitle',s.state==='complete'?(s.missionId==='chase'?'追迹完成 · V-07 已离线':'清剿完成 · 场地净化'):(s.result==='timeout'?'超时 · 追迹中断':'护盾耗尽 · 训练终止'))
  setText('resultScore',String(s.score));setText('resultAcc',s.accuracy+'%');setText('resultTime',s.elapsed.toFixed(1)+'s')
  overlay.dataset.phase=phase
 }

 // ---------- mission / state ----------
 function startMission(id){
  if(disposed)return false
  if(phase==='closed')enter()
  id=MISSIONS[id]?id:selectedMission
  resetInput();overlay.focus();ui.break.hidden=true;ui.hitmark.style.opacity=ui.vignette.style.opacity='0'
  selectedMission=id
  core.startMission(id);phase='playing';overlay.dataset.phase='playing';if(ui.menu)ui.menu.hidden=true;if(ui.result)ui.result.hidden=true
  held.clear();firingKey=false;firingMouse=false;touchFiring=false;touchMove={x:0,z:0};stickId=null;pointer.has=false;hitMarkerT=0;playerFlash=0;recoil=0
  stats={fxSpawned:0,hitFx:0,killFx:0,muzzle:0,checkpoints:0,playerHits:0,shots:0};stats.audioEvents=audioEvents
  clearFx();setWeaponModel(core.currentWeapon.id);ensureAudio();updateHUD(core.getSnapshot());last=performance.now();emit('arcadeState',{phase})
  if(id==='chase'&&!ui.route){
   const path=core._chase.path
   const line=new THREE.BufferGeometry().setFromPoints([...path,path[0]].map(p=>new THREE.Vector3(p.x,.055,p.z)))
   ui.route=new THREE.Line(line,new THREE.LineDashedMaterial({color:0xff70d6,dashSize:.6,gapSize:.4}))
   ui.route.computeLineDistances();scene.add(ui.route)
  }
  if(ui.route)ui.route.visible=id==='chase'
  updateViews(core.getSnapshot(),0)
  return true
 }
 function toMenu(){
  if(phase==='closed'||phase==='menu')return
  resetInput();ui.break.hidden=true;overlay.focus()
  core.reset();phase='menu';overlay.dataset.phase='menu';held.clear();firingKey=firingMouse=touchFiring=false;clearFx();showMenu();updateHUD(core.getSnapshot());emit('arcadeState',{phase})
 }
 function exit(){
  if(phase==='closed')return false
  unbindKeys();if(raf){cancelAnimationFrame(raf);raf=0}
  resetInput();ui.break.hidden=true;clearFx()
  core.reset();run=null
  if(overlay){overlay.style.display='none';overlay.dataset.phase='closed'}
  phase='closed'
  try{host&&typeof host.resume==='function'&&host.resume()}catch(e){}
  try{if(prevFocus&&prevFocus.focus)prevFocus.focus()}catch(e){}
  emit('arcadeState',{phase});return true
 }
 let run=null
 function enter(missionId){
  if(disposed)return false
  if(phase!=='closed')return false
  if(MISSIONS[missionId])selectedMission=missionId
  buildOverlay();buildScene();setWeaponModel('pulse')
  isTouch=!!(doc.documentElement.classList.contains('touchMode')||root.matchMedia&&root.matchMedia('(pointer:coarse)').matches)
  overlay.classList.toggle('touch',isTouch);overlay.style.display='block';overlay.dataset.phase='menu'
  prevFocus=doc.activeElement;phase='menu';core.reset();clearFx();updateMenuBests();updateHUD(core.getSnapshot());showMenu()
  bindKeys();try{overlay.focus({preventScroll:true})}catch(e){}
  try{host&&typeof host.suspend==='function'&&host.suspend()}catch(e){}
  last=performance.now();fireLoop();emit('arcadeState',{phase});return true
 }
 function fireLoop(){if(phase==='closed'||disposed){raf=0;return}raf=requestAnimationFrame(loop)}
 function loop(ts){
  if(phase==='closed'||disposed){raf=0;return}
  raf=requestAnimationFrame(loop)
  const now=typeof ts==='number'?ts:performance.now();let dt=clamp((now-last)/1000,0,.05);last=now
  let s=core.getSnapshot()
  if(phase==='playing'){
   let mx=+held.has('KeyD')-held.has('KeyA'),mz=+held.has('KeyS')-held.has('KeyW')
   if(pointer.has&&!isTouch)setAimFromClient(pointer.x,pointer.y)
   if(isTouch&&(touchMove.x||touchMove.z)){mx+=touchMove.x;mz+=touchMove.z;const l=Math.hypot(mx,mz);if(l>1){mx/=l;mz/=l}}
   core.setMove(mx,mz)
   if(isTouch){let best=null,bd=1e9;for(const t of s.targets){const d=Math.hypot(t.x-s.player.x,t.z-s.player.z);if(d<bd){bd=d;best=t}}if(best)core.setAim(best.x,best.z)}
   core.setFiring(!!(firingMouse||firingKey||touchFiring))
   core.update(dt)
   const ev=core.drainEvents();handleEvents(ev)
   s=core.getSnapshot()
   if(s.state==='complete'||s.state==='failed')finish(s)
   updateHUD(s);updateViews(s,dt)
  }else{updateViews(s,dt);if(phase==='menu')updateHUD(s)}
  renderer.render(scene,camera)
 }
 function handleEvents(evs){
  for(const e of evs){
   if(e.type==='fire'){spawnMuzzle();sound('fire');recoil=1;stats.shots++}
   else if(e.type==='hit'){spawnHitFx(e);if(targetViews.get(e.targetId))targetViews.get(e.targetId).userData.flash=1;sound('hit')}
   else if(e.type==='kill'){spawnKillFx(e);sound('kill')}
   else if(e.type==='shield'){fxRing(e.x,e.z,0x5acfff,1.3,.3,true);sound('shield')}
   else if(e.type==='playerHit'){playerFlash=1;stats.playerHits++;sound('playerHit')}
   else if(e.type==='enemyFire')sound('shield')
   else if(e.type==='reloadStart'||e.type==='reloadDone'||e.type==='weaponSwitch')sound(e.type)
   else if(e.type==='checkpoint'){stats.checkpoints++;sound('checkpoint');const r=core.runner;if(r)fxRing(r.x,r.z,0xff8be7,2,.45,true)}
   else if(e.type==='lock')sound('lock');else if(e.type==='lockLost')sound('lockLost')
   else if(e.type==='missionComplete'){saveBests();sound('missionComplete');emit('arcadeMission',e)}
   else if(e.type==='missionFail'){sound('missionFail');emit('arcadeMission',e)}
   emit('event',e)
  }
  if(evs.some(e=>e.type==='weaponSwitch'))setWeaponModel(core.currentWeapon.id)
 }
 function finish(s){
  phase=s.state;overlay.dataset.phase=phase;held.clear();firingKey=firingMouse=touchFiring=false
  updateHUD(s);showResult(s);emit('arcadeState',{phase,state:s.state})
 }
 function onResize(){if(!camera)return;camera.aspect=root.innerWidth/root.innerHeight;camera.updateProjectionMatrix()
  if(!opts.renderer)renderer.setSize(root.innerWidth,root.innerHeight,false)
 }
 root.addEventListener('resize',onResize)
 function dispose(){
  if(disposed)return;if(phase!=='closed')exit()
  disposed=true;root.removeEventListener('resize',onResize);unbindKeys();if(raf){cancelAnimationFrame(raf);raf=0}
  root.removeEventListener('blur',pauseMission)
  clearFx();if(renderer&&!opts.renderer)renderer.dispose()
  if(overlay&&overlay.parentNode)overlay.parentNode.removeChild(overlay)
  overlay=null;renderer=null;scene=null;camera=null;canvas=null;playerRoot=null;gunModels={};currentGun=null;emit('arcadeDispose',{})
 }
 function getDebug(){
  const out={phase,overlay:!!overlay,overlayVisible:!!overlay&&overlay.style.display!=='none',keyBound,disposed,touch:isTouch,weaponModel:weaponId,gunModels:Object.keys(gunModels),targetModels:targetViews.size,projectileModels:projViews.size,shotModels:shotViews.size,fxCount:fx.length,stats:Object.assign({},stats),audio:{ready:soundReady,events:audioEvents},rect:overlay?overlay.getBoundingClientRect().toJSON():null}
  if(renderer)out.renderer={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
  return out
 }
 const api={version:VERSION,enter,exit,startMission,restart(){return startMission(core.missionId||selectedMission)},retry(){return startMission(core.missionId||selectedMission)},toMenu,dispose,onEvent,
  get core(){return core},get phase(){return phase},getSnapshot(){const s=core.getSnapshot();s.phase=phase;return s},drainEvents(){return core.drainEvents()},getDebug,worldToClient,
  setWeapon(id){return core.switchWeapon(id)},fire(){return core.fire()},reload(){return core.reload()},
  get missions(){return Object.keys(MISSIONS).map(k=>({id:k,name:MISSIONS[k].name,desc:MISSIONS[k].desc,best:loadBest(k)}))},get weapons(){return WEAPONS.map(w=>({id:w.id,name:w.name,tag:w.tag}))}}
 return api
}
const CSS=`
.xh-arcade{position:fixed;inset:0;z-index:99999;background:#040b13;color:#e9f7ff;font-family:"PingFang SC","Microsoft YaHei",system-ui,sans-serif;overflow:hidden;cursor:none;user-select:none;-webkit-user-select:none;outline:none;touch-action:none}
.xh-arcade *{box-sizing:border-box}
.xa-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.xa-vignette{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,transparent 45%,rgba(2,7,12,.72) 100%);opacity:0;transition:opacity .12s}
.xa-top{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:18px;padding:16px 22px;background:linear-gradient(180deg,rgba(3,10,17,.92),rgba(3,10,17,0));pointer-events:none}
.xa-brand{display:flex;flex-direction:column;min-width:220px}.xa-brand b{font-size:15px;letter-spacing:.16em;color:#8df7ff}.xa-brand span{font-size:10px;letter-spacing:.18em;color:#6e97aa;margin-top:3px}
.xa-metrics{display:flex;gap:22px;margin-left:auto}.xa-metrics div{display:flex;flex-direction:column;min-width:68px}.xa-metrics small{font-size:10px;color:#7795a5;letter-spacing:.12em}.xa-metrics strong{font-size:19px;font-variant-numeric:tabular-nums;color:#f2fdff}
.xa-exitbtn{pointer-events:auto!important;cursor:pointer}
.xa-btn{border:1px solid #2d6472;background:#0c2230;color:#d9f7ff;padding:9px 15px;border-radius:9px;font:inherit;font-size:13px;cursor:pointer;letter-spacing:.04em}.xa-btn:hover{background:#15394a}.xa-btn kbd{font-size:10px;color:#87b6c2;margin-left:4px}.xa-primary{background:#1a6b7b;border-color:#57d9e7;color:#fff}.xa-exitbtn{font-size:12px;padding:7px 11px;z-index:3;pointer-events:auto}
.xa-objective{position:absolute;left:50%;top:86px;transform:translateX(-50%);background:rgba(4,18,27,.78);border:1px solid rgba(82,204,225,.35);padding:8px 18px;border-radius:99px;font-size:13px;color:#bceffb;letter-spacing:.03em;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.xa-hud{position:absolute;left:22px;right:22px;bottom:22px;display:flex;gap:20px;align-items:flex-end;pointer-events:none}
.xa-hp,.xa-track{display:flex;align-items:center;gap:8px;font-size:11px;color:#8eb2bf}.xa-hp .xa-bar,.xa-track .xa-bar{width:150px;height:9px;background:#0a1c26;border:1px solid #2b5665;border-radius:9px;overflow:hidden}.xa-hp .xa-bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#3eddeb,#73ffd0);transition:width .12s}.xa-hp em,.xa-track em{font-style:normal;color:#dff9ff;font-variant-numeric:tabular-nums;min-width:28px}
.xa-weapon{margin-left:auto;display:flex;align-items:center;gap:10px;background:rgba(5,20,30,.82);border:1px solid rgba(76,181,200,.32);border-radius:12px;padding:9px 14px;position:relative}.xa-weapon span{font-size:14px;color:#e9fbff;font-weight:700}.xa-weapon small{font-size:10px;color:#7ba4b3}.xa-ammo{margin-left:8px;font-variant-numeric:tabular-nums;color:#f4fdff}.xa-ammo b{font-size:25px}.xa-ammo span{font-size:12px;color:#61818e;margin:0 2px}.xa-ammo small{font-size:12px;color:#83a6b3}
.xa-reload{position:absolute;left:12px;right:12px;bottom:3px;height:2px;background:#12333f;overflow:hidden;opacity:0}.xa-reload.active{opacity:1}.xa-reload i{display:block;height:100%;width:0;background:#ffd36b}
.xa-track .xa-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ff7cde,#ffd36b)}.xa-track{display:none!important}.xh-arcade[data-mission="chase"] .xa-track{display:flex!important}
.xa-track small{font-size:10px;color:#88acb9;white-space:nowrap}
.xa-crosshair{position:fixed;left:50%;top:50%;width:44px;height:44px;transform:translate(-50%,-50%);pointer-events:none;z-index:5;transition:opacity .15s}
.xa-crosshair:before,.xa-crosshair:after{content:"";position:absolute;background:#b8fbff;box-shadow:0 0 6px #5ceeff}.xa-crosshair:before{left:50%;top:8px;width:1px;height:11px;margin-left:-.5px}.xa-crosshair:after{left:8px;top:50%;height:1px;width:11px;margin-top:-.5px}
.xa-crosshair i{position:absolute;inset:14px;border:1.5px solid #a9f9ff;border-radius:50%;box-shadow:0 0 8px rgba(82,238,255,.7);transition:border-color .08s,transform .08s}.xa-crosshair.on-target i{border-color:#ffd257;transform:scale(.72);box-shadow:0 0 10px #ffb84b}.xa-crosshair.reloading i{border-style:dashed;border-color:#ffbe5d}
.xa-crosshair b{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(45deg);font-size:26px;color:#fff5ae;opacity:0;text-shadow:0 0 9px #ffbf4d;font-weight:300}
.xa-hint{position:absolute;left:50%;bottom:92px;transform:translateX(-50%);font-size:11px;color:#7aa4b4;letter-spacing:.05em;pointer-events:none;background:rgba(3,13,20,.55);padding:5px 13px;border-radius:99px;white-space:nowrap}
.xa-disclaimer{position:absolute;right:22px;bottom:6px;font-size:9px;color:#51707d;letter-spacing:.08em;pointer-events:none}
.xa-menu,.xa-result{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(3,10,17,.72);backdrop-filter:blur(2px);cursor:default;z-index:10;padding:22px}
.xa-menuCard,.xa-resultCard{width:min(730px,94vw);background:linear-gradient(160deg,rgba(10,33,46,.95),rgba(5,19,28,.97));border:1px solid rgba(89,213,231,.32);border-radius:20px;padding:30px 34px;box-shadow:0 25px 80px rgba(0,0,0,.55)}
.xa-kicker{font-size:10px;letter-spacing:.28em;color:#67d8e5;margin:0 0 7px}.xa-menuCard h1{font-size:36px;margin:0 0 10px;letter-spacing:.08em;font-weight:800}.xa-lead{color:#a8cad6;font-size:13px;line-height:1.7;margin:0 0 18px}
.xa-missions{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0 18px}.xa-mission{text-align:left;border:1px solid #2a5f6e;background:#0a202d;color:#e8fbff;border-radius:12px;padding:15px 16px;cursor:pointer;display:flex;flex-direction:column;gap:5px;transition:.15s}.xa-mission:hover{border-color:#72e7f5;background:#113545;transform:translateY(-1px)}.xa-mission b{font-size:17px}.xa-mission span{font-size:11px;color:#8fb6c4}.xa-mission em{font-style:normal;font-size:10px;color:#ffcf6b;letter-spacing:.05em}
.xa-help{font-size:11px;color:#8fb4c1;line-height:1.8;margin:10px 0 8px}.xa-help b{color:#c7f5ff}.xa-help em{font-style:normal;color:#f2ca75}.xa-legal{font-size:10px;color:#5b7d8a;line-height:1.65;margin:10px 0 0;border-top:1px solid rgba(100,172,189,.18);padding-top:10px}
.xa-resultCard{width:min(560px,92vw);text-align:center}.xa-resultCard h2{font-size:28px;margin:0 0 16px}.xa-resultGrid{display:flex;justify-content:center;gap:30px;margin:13px 0 22px}.xa-resultGrid div{display:flex;flex-direction:column;gap:4px}.xa-resultGrid small{font-size:10px;color:#7fa2b0;letter-spacing:.12em}.xa-resultGrid b{font-size:22px;color:#f5fdff}.xa-resultBtns{display:flex;justify-content:center;gap:9px;flex-wrap:wrap}
.xh-arcade[data-phase="menu"] .xa-hud,.xh-arcade[data-phase="menu"] .xa-hint,.xh-arcade[data-phase="menu"] .xa-objective,.xh-arcade[data-phase="menu"] .xa-crosshair,.xh-arcade[data-phase="menu"] .xa-top .xa-metrics,.xh-arcade[data-phase="menu"] .xa-exitbtn,.xh-arcade[data-phase="complete"] .xa-crosshair,.xh-arcade[data-phase="failed"] .xa-crosshair,.xh-arcade[data-phase="complete"] .xa-hint,.xh-arcade[data-phase="failed"] .xa-hint{display:none!important}
.xh-arcade:not(.touch) .xa-touch{display:none}.xa-touch{position:absolute;left:0;right:0;bottom:108px;display:flex;justify-content:space-between;align-items:flex-end;padding:0 22px;pointer-events:none;z-index:6}
.xa-stick{width:120px;height:120px;border-radius:50%;border:1px solid rgba(114,233,247,.55);background:radial-gradient(circle,rgba(29,78,95,.7),rgba(7,24,34,.55));position:relative;pointer-events:auto;touch-action:none;cursor:grab}.xa-stick.held{border-color:#7ff2ff}.xa-stick i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border-radius:50%;background:radial-gradient(circle at 38% 32%,#c9fbff,#48bfd3 60%,#1d6a7e);box-shadow:0 0 15px rgba(79,235,255,.55)}
.xa-touchbtns{display:flex;gap:9px;align-items:flex-end;pointer-events:auto}.xa-touchbtn{border:1px solid #3a8c9d;background:rgba(11,42,55,.92);color:#e1fbff;border-radius:14px;width:70px;height:56px;font:inherit;font-size:12px;letter-spacing:.04em;touch-action:none;cursor:pointer}.xa-touchbtn.xa-firebtn{width:96px;height:96px;border-radius:50%;background:radial-gradient(circle at 38% 30%,#ffdd7c,#c8822a);border-color:#ffe2a0;color:#20140a;font-size:18px;font-weight:800}.xa-touchbtn.xa-reload,.xa-touchbtn.xa-switch{width:58px;height:44px;font-size:11px}
@media(max-width:720px){.xa-metrics{gap:10px}.xa-metrics div{min-width:48px}.xa-metrics strong{font-size:15px}.xa-brand span{display:none}.xa-brand{min-width:0}.xa-top{padding:10px 12px;gap:8px}.xa-exitbtn{padding:6px 8px;font-size:11px}.xa-objective{top:62px;font-size:11px;padding:6px 12px}.xa-hud{left:10px;right:10px;bottom:10px;gap:9px;flex-wrap:wrap}.xa-hp .xa-bar,.xa-track .xa-bar{width:92px}.xa-hp{padding:7px 9px;background:rgba(4,18,27,.7);border-radius:9px}.xa-weapon{padding:7px 9px}.xa-weapon span{font-size:12px}.xa-weapon small{display:none}.xa-ammo b{font-size:19px}.xa-hint{display:none}.xa-touch{bottom:132px;padding:0 12px}.xa-stick{width:104px;height:104px}.xa-touchbtn.xa-firebtn{width:82px;height:82px;font-size:15px}.xa-disclaimer{left:10px;right:auto;bottom:2px;font-size:8px}.xa-menuCard{padding:20px 18px}.xa-menuCard h1{font-size:26px}.xa-missions{grid-template-columns:1fr}.xa-resultGrid{gap:14px}.xa-resultCard{padding:22px 16px}}
@media(pointer:coarse){.xh-arcade{cursor:default}.xa-crosshair{display:block}}
body.inArcade :is(#home,#tools,#modal){display:none!important}
#xhArcade{background:transparent;font-size:14px}
#xhArcade:not([data-phase="playing"]) :is(.xa-touch,.xa-top,.xa-hud,.xa-objective,.xa-hint,.xa-crosshair){display:none}
#xhArcade .xa-menuCard,#xhArcade .xa-resultCard{max-height:95vh;overflow:auto;touch-action:pan-y}
#xhArcade h1{font-size:clamp(23px,5vh,36px)}
#xhArcade .xa-mission{align-items:start;border-top:3px solid #7ce6ff}
#xhArcade .xa-mission:last-child{border-top-color:#ff88ce}
#xhArcade .xa-help{font-size:13px}
#xhArcade .xa-objective{pointer-events:none;max-width:94vw;white-space:normal;text-align:center}
#xhArcade.touch :is(.xa-hint,.xa-brand,.xa-disclaimer,.xa-weapon>small){display:none}
#xhArcade.touch .xa-top{padding:8px 10px;gap:6px}
#xhArcade.touch .xa-metrics{margin:0 auto 0 0;gap:8px}
#xhArcade.touch .xa-metrics div{min-width:0}
#xhArcade.touch .xa-metrics strong{font-size:13px}
#xhArcade.touch .xa-objective{top:54px;width:max-content;font-size:11px;padding:4px 9px}
#xhArcade.touch .xa-hud{bottom:7px;left:8px;right:8px;gap:6px;flex-wrap:wrap}
#xhArcade.touch .xa-track{order:-1;width:100%;justify-content:center}
#xhArcade.touch .xa-bar{width:60px}
#xhArcade.touch .xa-weapon{gap:3px;padding:5px}
#xhArcade.touch .xa-ammo small{display:inline}
#xhArcade.touch .xa-touch{bottom:76px;padding:0 10px}
#xhArcade.touch .xa-touchbtns{gap:5px}
#xhArcade.touch .xa-touchbtn:not(.xa-firebtn){width:47px;height:46px}
#xhArcade.touch .xa-firebtn{width:76px;height:76px}
#xhArcade.touch .xa-stick{width:94px;height:94px}
@media(max-height:500px){
 #xhArcade .xa-menuCard{padding:12px 18px}
 #xhArcade .xa-missions{grid-template-columns:1fr 1fr;margin:6px 0}
 #xhArcade .xa-mission{padding:7px}
 #xhArcade :is(.xa-kicker,.xa-brand,.xa-hint){display:none}
 #xhArcade.touch .xa-touch{bottom:45px}
 #xhArcade.touch .xa-track{position:absolute;bottom:0}
 #xhArcade.touch .xa-track small{display:none}
 #xhArcade.touch .xa-help{font-size:0}
 #xhArcade.touch .xa-help:after{content:"左摇杆移动 · 自动瞄准 · 按住发射";font-size:12px}
}
`
root.XHArcade=Object.assign(root.XHArcade||{},{VERSION,Core,create:createArcade,WEAPONS,MISSIONS,TARGET_TYPES,ARENA})
if(typeof module!=='undefined'&&module.exports)module.exports=root.XHArcade

})(typeof window!=='undefined'?window:globalThis)
