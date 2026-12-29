// Original synthetic vendor announcements; no real shop recordings or promotional claims.
window.makeStreetAudio=function(game,w,camera){
 const sources=[...(w.streetSoundSources||[]),...(game.shop?.anchors||[]).filter(x=>x.type==='fruit').map(x=>({category:'fruit',x:x.x,z:x.z,name:'水果摊叫卖（游戏模拟）'}))]
 const buffers=new Map(),loading=new Set()
 let ctx=null,active=null,last=-Infinity,volume=0,npc=null,npcVolume=0,nextTalk=0,talkIndex=0,talkCount=0
 const recent=new WeakMap()
 function stop(){if(active){try{active.node.stop()}catch{};active=null}volume=0}
 function stopNpc(){if(npc){try{npc.node.stop()}catch{};npc=null}npcVolume=0}
 function spatial(pos,p){const d=Math.hypot(pos.x-p.x,pos.z-p.z),right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);return {d,pan:THREE.MathUtils.clamp(((pos.x-p.x)*right.x+(pos.z-p.z)*right.z)/Math.max(2,d),-.8,.8)}}
 function chatter(p){
  if(npc){
   const pos=npc.person.m.position,{d,pan}=spatial(pos,p)
   if(d>9||npc.person.alertTime>0||npc.person.fall||npc.person.tagTime>0){stopNpc();nextTalk=ctx.currentTime+2;return}
   npcVolume=.26*Math.pow(Math.max(0,1-d/9),1.7)
   npc.gain.gain.setTargetAtTime(npcVolume,ctx.currentTime,.1)
   npc.pan.pan.setTargetAtTime(pan,ctx.currentTime,.13)
   return
  }
  if(ctx.currentTime<nextTalk)return
  let person=null,dist=Infinity
  for(const a of game.peds||[]){
   if(!a.m.visible||a.alertTime>0||a.fall||a.tagTime>0||ctx.currentTime-(recent.get(a)??-100)<12)continue
   const q=a.m.position,d=Math.hypot(q.x-p.x,q.z-p.z)
   if(d<6&&d<dist){person=a;dist=d}
  }
  if(!person)return
  const key='npc-'+(talkIndex%6+1)
  const b=buffers.get(key)
  if(!b){decode(key);return}
  const node=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner(),low=ctx.createBiquadFilter()
  node.buffer=b;node.loop=false;low.type='lowpass';low.frequency.value=4600
  npcVolume=.26*Math.pow(Math.max(0,1-dist/9),1.7);gain.gain.value=npcVolume;pan.pan.value=spatial(person.m.position,p).pan
  node.connect(low).connect(pan).connect(gain).connect(ctx.destination)
  npc={node,person,gain,pan,key};talkIndex++;talkCount++;recent.set(person,ctx.currentTime)
  nextTalk=ctx.currentTime+b.duration+4
  node.onended=()=>{if(npc?.node===node){npc=null;npcVolume=0}}
  node.start()
 }
 function decode(category){
  if(buffers.has(category)||loading.has(category)||!window.XH_STREET_VOICE?.[category])return
  loading.add(category)
  const bytes=Uint8Array.from(atob(XH_STREET_VOICE[category]),c=>c.charCodeAt(0))
  ctx.decodeAudioData(bytes.buffer).then(b=>{buffers.set(category,b);loading.delete(category)}).catch(()=>loading.delete(category))
 }
 function update(audio,enabled){
  if(!enabled||!audio||audio.state!=='running'){stop();stopNpc();return}
  if(ctx!==audio){stop();stopNpc();ctx=audio;buffers.clear();loading.clear();last=-Infinity;nextTalk=0}
  if(ctx.currentTime-last<.10)return
  last=ctx.currentTime
  const p=game.active().position
  chatter(p)
  let nearest=null,d=Infinity
  if(enabled)for(const q of sources){const t=Math.hypot(q.x-p.x,q.z-p.z);if(t<d){d=t;nearest=q}}
  if(!nearest||d>24){
   if(active){active.gain.gain.setTargetAtTime(0,ctx.currentTime,.12);if(!enabled||d>27)stop()}
   volume=0;return
  }
  if(!active||active.source!==nearest){
   if(active)stop()
   const b=buffers.get(nearest.category)
   if(!b){decode(nearest.category);return}
   const node=ctx.createBufferSource(),gain=ctx.createGain(),high=ctx.createBiquadFilter(),low=ctx.createBiquadFilter(),pan=ctx.createStereoPanner()
   node.buffer=b;node.loop=true;gain.gain.value=0
   high.type='highpass';high.frequency.value=280;low.type='lowpass';low.frequency.value=3000
   node.connect(high).connect(low).connect(pan).connect(gain).connect(ctx.destination)
   node.start(0,0);active={node,gain,pan,source:nearest}
  }
  volume=.30*Math.pow(Math.max(0,1-d/24),1.55)
  const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion)
  const spread=THREE.MathUtils.clamp(((nearest.x-p.x)*right.x+(nearest.z-p.z)*right.z)/Math.max(3,d),-.8,.8)
  active.pan.pan.setTargetAtTime(spread,ctx.currentTime,.15)
  active.gain.gain.setTargetAtTime(volume,ctx.currentTime,.13)
 }
 return {update,sources,get active(){return active?.source||null},get volume(){return volume},get ready(){return buffers.size},get npcActive(){return npc?.person||null},get npcVolume(){return npcVolume},get talkCount(){return talkCount}}
}
