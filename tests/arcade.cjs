const assert=require('node:assert/strict')
const {Core}=require('../src/arcade.js')
const c=new Core()
const step=(n=1)=>{while(n-->0)c.update(1/60)}
assert(!c.startMission('constructor'))
for(const [id,n] of [['pulse',1],['scatter',5],['orb',1]]){
 c.startMission('range');c.switchWeapon(id);step(10)
 const w=c.currentWeapon
 assert(c.fire()&&!c.fire());assert.equal(c.projectiles.length,n)
 assert.equal(w.ammo,w.magazine-1)
 assert(c.reload()&&!c.fire());step(110);assert.equal(w.ammo,w.magazine)
}
c.startMission('range');c.setAim(0,35);c.setFiring(true)
step(190);assert(c.reloading);step(90);assert(c.shots>18)
c.hurtPlayer(100);assert.equal(c.state,'failed')
c.startMission('chase');c.setAim(1.6,-5.55);c.fire();step(35)
assert(c.drainEvents().some(e=>e.type==='shield'))
assert.equal(c.runner.hp,8)
step(4300);assert.equal(c._result,'timeout')
for(const id of ['range','chase']){
 c.startMission(id)
 for(let i=0;i<7200&&c.state==='playing';i++){
  const t=c.targets.find(t=>t.hp>0)
  if(t){
   const x=t.x-c.player.x,z=t.z-c.player.z
   if(id==='chase')c.setMove(...(Math.hypot(x,z)>5?[x,z]:[0,0]))
   c.setAim(t.x,t.z);c.setFiring(id==='range'||c.lock>=25)
  }else c.setFiring(false)
  step()
 }
 const events=c.drainEvents()
 assert.equal(c.state,'complete');assert.equal(c.kills,id==='range'?10:1)
 assert.equal(events.filter(e=>e.type==='kill').length,c.kills)
 assert(events.some(e=>e.type==='hit')&&events.filter(e=>e.type==='missionComplete').length===1)
 assert(c.best===c.score&&c.score>0&&!c.fire())
 console.log(id,c.kills,c.score,c.elapsed.toFixed(2))
 c.reset();assert(!c.targets.length&&!c.projectiles.length&&!c.firing&&c.bests[id]>0)
}
