// Free roam only. The two sky lanes are an allowlist, never spawn from NPCs or POIs.
window.makeField=function(a,w,scene,camera,mobile,toast,beep){
 const $=id=>document.getElementById(id),T=THREE
 const row=$('gearRow'),info=$('pulseInfo'),sight=$('sight'),fire=$('pulseFire')
 const root=new T.Group(),kit=XHArcade.create({field:root}),c=kit.core
 root.name='光波巡游';scene.add(root)
 // Cosmetic, nonfunctional stylized arcade prop; no real firearm dimensions or mechanics.
 function rifleSkin(){
  const g=new T.Group();g.name='xh-emitter-pulse'
  const dark=0x30343a,wood=0xa86b38,trim=0xe6a965
  G.box(g,0,.08,-.04,.20,.18,.63,dark)
  G.box(g,0,-.28,-.05,.16,.38,.18,dark)
  G.box(g,0,.07,-.48,.17,.22,.44,wood,0,0,-.10)
  G.box(g,0,.08,.33,.18,.18,.26,wood)
  G.box(g,0,.10,.55,.10,.10,.20,dark)
  G.box(g,0,.10,.68,.13,.13,.08,0xf3a14a)
  // Broad curved graphic silhouette, rendered as a single colorful decorative shape.
  const shape=new T.Shape();shape.moveTo(-.04,-.05);shape.lineTo(.12,-.05);shape.quadraticCurveTo(.27,-.25,.40,-.40);shape.lineTo(.26,-.45);shape.quadraticCurveTo(.09,-.26,-.04,-.05)
  const ornament=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:false}),G.mat(0x44474b));ornament.rotation.y=-Math.PI/2;ornament.position.set(.06,-.02,.06);g.add(ornament)
  G.box(g,0,.19,.04,.12,.035,.45,trim)
  return g
 }
 const guns=c.weapons.map(v=>v.id==='pulse'?rifleSkin():kit.makeGun(v.id))
 const right=a.p.bones?.arms?.find(b=>b.s>0),palm=right?.hand?.getObjectByName('PalmR')
 const anchor=palm||right?.hand||right?.elbow||a.p,offset=new T.Vector3()
 const center=right?.hand?new T.Vector3(0,-.055,0):right?.elbow?new T.Vector3(0,-.31,0):new T.Vector3(.3,1.26,-.46)
 if(palm){palm.geometry.computeBoundingBox();palm.geometry.boundingBox.getCenter(center)}
 const bots=['drone','runner'].map(type=>kit.buildTargetView({type,id:'sky-'+type}))
 const beam=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({transparent:true}))
 root.add(...guns,...bots,beam)
 const lanes=[{x:403.08,z:740,dir:1},{x:405,z:664,dir:-1}]
 const point=new T.Vector3(),ndc=point.clone(),mouse=new T.Vector2(),aimAt=point.clone()
 const avatarPoint=point.clone(),projected=point.clone();let avatar=null
 let armed=false,held=null,tap=false,hit=0,flash=0,time=0,score=0,rest=0,job=null,visible=false
 const pos=()=>a.active().position
 const distance=t=>Math.hypot(pos().x-t.x,pos().z-t.z)
 const live=()=>a.mode==='play'&&!a.racing
 const safe=()=>distance(w.school)<85
 const ready=()=>live()&&!a.driving&&!safe()
 // A separate fictional adult challenger, never registered with city AI or collisions.
 const invite=document.createElement('button')
 invite.id='duel';invite.hidden=true;row.append(invite)
 let duel=null,rival,bar,life
 function enterDuel(){
  if(!rival){
   const model=makePerson(2),glow=new T.MeshBasicMaterial({color:0xffca47})
   model.name='紫电 · 虚构成年选手'
   model.traverse(m=>{if(m.isMesh&&m.material.color?.getHex()===0x293340)m.material=G.mat(0x922be8)})
   G.box(model.bones.body,0,.27,-.14,.17,.17,.025,glow,0,.78)
   G.box(model.bones.head,0,.13,-.15,.29,.055,.06,glow)
   rival=G.batch(model,true,false);root.add(rival)
   bar=new T.Group();rival.add(bar);bar.position.y=2.08
   G.box(bar,0,0,0,1.24,.14,.02,0x201336)
   life=G.box(bar,0,0,.02,1.18,.09,.02,glow)
   const ring=new T.Mesh(new T.RingGeometry(.66,.71,32),glow)
   ring.rotation.x=-Math.PI/2;ring.position.y=.045;rival.add(ring)
  }
  duel={hp:6,shield:4,stun:0,step:0,next:2.5,down:0}
  toast('虚构成年选手 · 紫电　收起或离开即退出')
 }
 invite.onclick=()=>{invite.blur();key('KeyY')}
 function release(){held=null;tap=false}
 function hide(){root.visible=false;row.hidden=info.hidden=sight.hidden=fire.hidden=true;release();flash=hit=0;kit.clearFx()}
 function screen(mode){
  hide()
  if(mode==='home'||a.racing){job=null;armed=false;score=rest=time=0;c.reset();c.state='playing'}
  if(mode==='market')armed=false
  if(!armed)duel=null
 }
 function key(k){
  if(!live())return false
  if(k==='KeyY'&&armed&&ready()&&visible&&!job){
   release();if(duel)duel=null;else enterDuel()
   return true
  }
  if(k==='KeyC'&&visible&&!a.driving){
   a.orbit(Math.atan2(pos().x-point.x,pos().z-point.z)-a.yaw,-a.getFootPose().pitch)
   mouse.set(0,0);return true
  }
  if(!ready())return false
  if(k==='KeyH'){
   armed=!armed;release();if(!armed)hide();mouse.set(0,0)
   if(armed)toast(mobile?'自由互动 · 移动画面后点发射':'自由互动 · 鼠标左键 · 右拖转向 · Q 切换 · R 装填')
   return true
  }
  if(!armed)return false
  if(k==='KeyR')c.reload()
  else if(k==='KeyQ')c.switchWeapon()
  else if(/^Digit[123]$/.test(k))c.switchWeapon(c.weapons[Number(k[5])-1].id)
  else return false
  return true
 }
 for(const [id,k] of Object.entries({equip:'KeyH',cycle:'KeyQ',charge:'KeyR',focusBot:'KeyC'}))
  $(id).onclick=()=>{$(id).blur();key(k)}
 function aim(e){
  if(armed&&e.pointerType==='mouse')mouse.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight)
 }
 function down(e){
  if(!armed||!ready()||e.button!==0||(e.currentTarget!==fire&&e.pointerType!=='mouse'))return false
  e.preventDefault();aim(e)
  if(held===null){held=e.pointerId;tap=true;e.currentTarget.setPointerCapture(held)}
  return true
 }
 fire.onpointerdown=down
 for(const k of ['pointerup','pointercancel','lostpointercapture'])addEventListener(k,e=>{
  if(e.pointerId===held){held=null;if(k==='pointercancel')tap=false}
 },true)
 // Non-injurious game signals and optional fictional challenges.
 function frame(dt){
  if(!live())return
  if(!ready()&&armed){armed=false;release();kit.clearFx();flash=hit=0}
  time+=dt;rest=Math.max(0,rest-dt)
  if(job&&(safe()||(job.left-=dt)<=0||distance(job.lane)>72)){
   job=null;rest=3;toast('虚拟信号已消散')
  }
  const lane=job?.lane||lanes.find(v=>distance(v)<26)
  visible=!!lane&&!rest&&!safe()
  if(duel&&(!armed||!visible||job||distance(lane)>16)){duel=null;release()}
  if(duel&&!duel.hp&&(duel.down+=dt)>1.5){duel=null;visible=false;rest=2;release()}
  invite.hidden=!armed||!visible||!!job||distance(lane)>16
  const title=duel?'退出':mobile?'对决':'对决 Y'
  if(invite.textContent!==title)invite.textContent=title
  if(rival)rival.visible=!!duel
  root.visible=armed||visible||flash>0
  row.hidden=!ready()
  $('equip').hidden=!ready()
  const labelH=armed?'收起':visible?'装备 AK-47':mobile?'AK-47':'AK-47 H'
  if($('equip').textContent!==labelH)$('equip').textContent=labelH
  $('cycle').hidden=$('charge').hidden=fire.hidden=sight.hidden=!armed
  $('focusBot').hidden=!visible||a.driving
  info.hidden=!armed&&!job
  if(!root.visible)return
  camera.updateMatrixWorld()
  kit.updateFx(dt);c.tickGear(dt);c.drainEvents()
  flash=Math.max(0,flash-dt);hit=Math.max(0,hit-dt)
  const p=pos(),v=c.currentWeapon,r=c.reloading,bot=bots[+!!job]
  for(const b of bots)b.visible=visible&&!duel&&b===bot
  let on=false,d=0
  if(visible){
   const run=job?Math.min(44,25+(45-job.left)*2.55):0
   point.set(lane.x+1.55*Math.cos(time*1.6),3.24+.18*Math.sin(time*3),lane.z+lane.dir*run)
   d=distance(point)
   if(duel){
    const u=duel
    u.stun=Math.max(0,u.stun-dt)
    if(u.hp&&!u.stun)u.step+=dt
    const x=lane.x+2.1+.82*Math.sin(u.step*1.7),z=lane.z+2
    if(!w.wallHit(x,z,.4)&&!a.crowd.obstructed(x,z,.42)&&Math.hypot(p.x-x,p.z-z)>1){
     rival.position.set(x,.02,z);u.placed=true
    }else if(!u.placed){rival.visible=false;duel=null;release();toast('场地暂被占用，请稍后再试');return}
    point.copy(rival.position);point.y+=1.21;d=distance(point)
    if(!u.hp)rival.fallPose(u.down+.01)
    else{
     rival.rotation.y=Math.atan2(point.x-p.x,point.z-p.z)
     rival.pose(u.step*7,u.stun?0:.48)
     rival.bones.body.rotation.x+=u.stun*1.5
     if(u.next<.55)rival.bones.arms[0].arm.rotation.x=1.4
    }
    bar.visible=u.hp>0;life.scale.x=u.hp/6
    bar.quaternion.copy(rival.quaternion).invert().multiply(camera.quaternion)
   }else{
    bot.position.copy(point);bot.position.y-=job?1.02:1.45
    bot.rotation.y=time*2
    const u=bot.userData
    u.bar.visible=!!job;u.fill.scale.x=job?job.hp/4:1
    u.bar.quaternion.copy(bot.quaternion).invert().multiply(camera.quaternion)
   }
   ndc.copy(point).project(camera)
   on=ndc.z>0&&ndc.z<1&&Math.abs(ndc.x)<.97&&Math.abs(ndc.y)<.97
  }
  // Generic fictional avatars can react directly in ordinary roaming, without a duel or mission.
  avatar=null
  if(armed&&ready()&&!duel){
   let best=Infinity
   const px=mobile?0:mouse.x,py=mobile?0:mouse.y
   for(const person of a.peds){
    if(!person.m.visible||person.zone==='school'||person.fall||person.tagTime>0||Math.hypot(person.m.position.x-w.school.x,person.m.position.z-w.school.z)<85)continue
    const q=person.m.position,range=distance(q)
    if(range<.8||range>19)continue
    projected.copy(q);projected.y+=.95*person.m.scale.y;avatarPoint.copy(projected);projected.project(camera)
    if(projected.z<=0||projected.z>=1||Math.abs(projected.x)>.98||Math.abs(projected.y)>.98)continue
    const err=Math.hypot((projected.x-px)*innerWidth,(projected.y-py)*innerHeight)/2
    const size=Math.max(13,innerHeight*camera.projectionMatrix.elements[5]*.24/Math.max(1,camera.position.distanceTo(avatarPoint)))
    if(err>size||err>=best)continue
    let occluded=false
    for(let i=1;i<range*2;i++){
     const f=i/(range*2),b=w.wallHit(p.x+(q.x-p.x)*f,p.z+(q.z-p.z)*f,.1)
     if(b&&b.h>1){occluded=true;break}
    }
    if(occluded)continue
    avatar=person;best=err
   }
   if(avatar){point.copy(avatar.m.position);point.y+=.95*avatar.m.scale.y;ndc.copy(point).project(camera);on=true;d=distance(point)}
  }
  const x=mobile?(on?ndc.x:0):mouse.x,y=mobile?(on?ndc.y:0):mouse.y
  const error=Math.hypot((ndc.x-x)*innerWidth,(ndc.y-y)*innerHeight)/2
  const radius=innerHeight*camera.projectionMatrix.elements[5]*.55/Math.max(1,camera.position.distanceTo(point))
  let lock=armed&&(!!avatar||(on&&d<=(job?10:19)&&error<Math.max(20,radius)*(v.id==='scatter'?1.6:1)))
  let clear=true
  if((lock||duel)&&!avatar)for(let i=1;i<d*2;i++){
   const f=i/(2*d),b=w.wallHit(p.x+(point.x-p.x)*f,p.z+(point.z-p.z)*f,.1)
   if((b&&b.h>(duel?1:1.9))||(duel&&a.crowd.obstructed(p.x+(point.x-p.x)*f,p.z+(point.z-p.z)*f,.12))){clear=lock=false;break}
  }
  if(duel){
   if(!duel.hp)lock=false
   else if(clear&&!duel.stun&&d<12&&(duel.next-=dt)<=0){
    duel.next=2.7;duel.shield--;beep('bump')
    kit.fxRing(p.x,p.z,0xdb70ff,1.2,.4,true).quaternion.copy(camera.quaternion)
    if(!duel.shield){toast('护盾耗尽 · 对决结束');armed=false;duel=null;hide();return}
   }
  }
  const gun=guns[c.weaponIndex]
  for(const g of guns)g.visible=armed&&g===gun
  if(armed){
   a.p.rotation.y=a.yaw
   sight.style.left=(1+x)*50+'%';sight.style.top=(1-y)*50+'%'
   if(right){
    right.arm.rotation.set(.94+flash*.55,0,.12)
    right.elbow.rotation.x=.82
    if(right.hand)right.hand.rotation.x=-.32
   }
   root.worldToLocal(anchor.localToWorld(gun.position.copy(center)))
   gun.scale.setScalar(.72)
   if(lock)aimAt.copy(point)
   else aimAt.set(x,y,.995).unproject(camera)
   gun.lookAt(aimAt)
   gun.rotateX(-flash*1.8);if(r)gun.rotateZ(Math.sin(Math.PI*r.t/r.duration)*1.7)
   gun.position.sub(offset.set(0,-.28,-.05).multiply(gun.scale).applyQuaternion(gun.quaternion))
   if((tap||held!==null)&&c.fire(true)){
    flash=.13;beep('arcadePulse')
    const start=gun.localToWorld(new T.Vector3(0,.1,v.id==='pulse'?.72:.58))
    const end=lock?point:gun.localToWorld(new T.Vector3(0,.1,2.1))
    beam.position.lerpVectors(start,end,.5);beam.lookAt(end)
    beam.scale.set(.08,.08,start.distanceTo(end));beam.material.color.setHex(v.color)
    const ring=kit.fxRing(0,0,v.color,.48,.2,true)
    ring.position.copy(start);ring.quaternion.copy(camera.quaternion)
    if(lock){
     hit=.26;kit.fxSparks(point.x,point.y,point.z,v.color,6,2)
     if(avatar){
      if(a.crowd.tag(avatar))kit.fxRing(point.x,point.z,0xffca47,.6,.3,true)
     }else if(duel){
      duel.hp=Math.max(0,duel.hp-(v.id==='orb'?2:1));duel.stun=.22
      if(!duel.hp){score+=500;release();toast('对决胜利 · +500 分')}
     }
     else if(!job){job={lane,hp:4,left:45};score+=100;point.z=lane.z+25*lane.dir;d=distance(point);toast('追踪 V-07 · 点追踪转向，靠近至 10 米')}
     else if((job.hp-=v.id==='orb'?2:1)<=0){
      score+=400+Math.ceil(job.left)*10;rest=6;job=null
      toast('追迹完成 · 累计 '+score+' 分')
     }
    }
    if(!duel&&!job)a.crowd.startle(p)
   }
   tap=false;const mark=hit?'✳':lock?'◎':'⊕'
   if(sight.textContent!==mark)sight.textContent=mark
   sight.style.color=hit?'#ffe17a':lock?'#72ffff':'white'
  }
  beam.visible=flash>0;beam.material.opacity=flash/.13
  const ammo=armed?(v.id==='pulse'?'AK-47 皮肤':v.name)+' '+(r?'装填 '+Math.floor(100*r.t/r.duration)+'%':v.ammo+'/'+v.magazine):a.driving?'下车后装备':'光波已收起'
  const task=duel?'紫电 · 虚构成年选手 '+duel.hp+'/6　护盾 '+duel.shield+'/4':
   rest?'信号冷却':job?'V-07 · '+Math.ceil(job.left)+'s · '+Math.ceil(d)+'m '+(d>10?'靠近':'能量 '+job.hp):avatar?'虚构 NPC · 自由互动':visible?'自由互动 · 可选追迹':'自由漫游 · 虚拟互动'
  const label=ammo+' · '+score+' 分\n'+task
  if(info.textContent!==label)info.textContent=label
 }
 return {frame,screen,key,down,aim,release,hide,core:c,get targetAvatar(){return avatar},get duel(){return duel},get armed(){return armed},get job(){return job},get score(){return score},point}
}
