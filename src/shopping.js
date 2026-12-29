// 宣化漫游 3D — shopping interaction anchors + a walkable, wholly fictional
// supermarket interior. No real merchants, prices, payments, network or private
// data. The overworld map / city geometry is deliberately not modified: all
// shopping-only visuals are added to separate scene groups and the interior is
// placed far outside the mapped city, reached through a clearly marked entrance.
;(()=>{
'use strict'
const T=THREE,{group,box,add,sign,mat,texture,batch}=G
const pi=Math.PI,half=pi/2
window.makeShopping=function makeShopping(game,w,scene,camera,renderer){
 const H=window.XHCommerce
 if(!H)throw Error('XHCommerce is required')
 const commerce=H.create()
 const OX=8200,OZ=8200                       // isolated indoor stage (far outside city bounds)
 const ROOM={minX:-8.5,maxX:8.5,minZ:-12,maxZ:12}
 const PLAYER_R=.32
 const STEP=2.9

 // ---- overworld interaction anchors (existing stalls / shop / entrance) -----
 const anchors=[]
 for(const s of w.core.stalls){
  if(s.kind!==0)continue // the two 宣化白牛奶葡萄 fruit carts in the existing market rows
  anchors.push({type:'fruit',shopId:'fruit-stall',label:'白牛奶葡萄果摊',x:s.x+(s.side<0?1.62:-1.62),z:s.z,radius:2.4})
 }
 anchors.push({type:'guaihewei',shopId:'guaihewei',label:'怪合味香酥鸡鸭（虚拟）',x:w.chicken.x+2.2,z:w.chicken.z,radius:2.45})
 // In front of an existing Nandajie bay: z=620 west sidewalk is a completely
 // clear standing spot (checked against the live spatial index at build time).
 const marketAnchor={type:'market',label:'宣化虚构超市（游戏）',x:w.core.corridorX(620)-9.3,z:620,radius:2.55}
 anchors.push(marketAnchor)
 const market={offset:{x:OX,z:OZ},room:ROOM}

 // ---- exterior signs for the virtual supermarket entrance ------------------
 {
  const g=group(scene);g.name='shopping-anchors'
  const ring=add(g,new T.RingGeometry(.66,.83,32),new T.MeshBasicMaterial({color:0xffd35a,transparent:true,opacity:.86,side:T.DoubleSide}),marketAnchor.x,.038,marketAnchor.z)
  ring.rotation.x=-half
  add(g,new T.CylinderGeometry(.055,.065,2.1,8),G.mat(0x37464c),marketAnchor.x+1.38,1.1,marketAnchor.z+1.33)
  sign(g,'宣化虚构超市',marketAnchor.x+1.38,2.25,marketAnchor.z+1.33,3.05,.58,'#fff2cf','#124b5b',half)
  sign(g,'游戏入口 · 非真实门店',marketAnchor.x+1.38,1.80,marketAnchor.z+1.33,3.05,.30,'#ffe4a1','#203e47',half)
  sign(g,'虚构超市入口',marketAnchor.x-.1,2.84,marketAnchor.z,2.7,.52,'#fff4d2','#154a56',half*0)
  // A modest sign on the existing shop front above the entrance (visual only;
  // no shop geometry / collision / map data is moved).
  sign(g,'虚构游戏超市 · 入口',marketAnchor.x+.46,3.9,marketAnchor.z+8.2,5.4,.78,'#fff4d1','#154556',half)
  sign(g,'价格为虚构游戏数值 · 无真实付款',marketAnchor.x+.46,3.42,marketAnchor.z+8.2,5.4,.38,'#ffe8aa','#1d3a44',half)
 }
 marketAnchor.signText='宣化虚构超市（游戏）'

 // ---- walkable virtual supermarket interior, offset far from the city ------
 const root=group(scene,OX,0,OZ);root.name='virtual-market';root.visible=false
 const obstacles=[],spots=[]
 const boxC=(x,y,z,ww,hh,dd,c,ry=0)=>box(root,x,y,z,ww,hh,dd,c,ry)
 const addPlain=(geo,x,y,z,material)=>{const m=add(root,geo,material,x,y,z);return m}

 // Floor, walkway, walls, an opaque ceiling (no shadow casting) and skirting.
 {
  const floorMat=Surfaces.stone('square',0xd0d3cd,.93,.55)
  const floor=add(root,new T.PlaneGeometry(19,27),floorMat,0,.006,0);floor.rotation.x=-half;floor.receiveShadow=true
  const aisle=add(root,new T.PlaneGeometry(3.4,19.2),G.mat(0xb4c0bb),.4,.011,-.5);aisle.rotation.x=-half
  const wallC=0xe7e9e2
  boxC(0,2,-12.05,17.5,4,.22,wallC)
  boxC(-8.6,2,0,.22,4,24.3,wallC)
  boxC(8.6,2,0,.22,4,24.3,wallC)
  boxC(0,4.13,0,17.5,.16,24.3,0xf0f2ee)
  // skirting
  boxC(0,.28,-11.91,17.1,.55,.12,0x919e9b)
  boxC(-8.46,.28,0,.12,.55,24.1,0x919e9b)
  boxC(8.46,.28,0,.12,.55,24.1,0x919e9b)
  // open south entrance (the follow-camera may wait just outside it)
  // a door mat
  const matFloor=add(root,new T.PlaneGeometry(2.6,1.25),G.mat(0x4f676d),0,.014,10.85);matFloor.rotation.x=-half
  // ceiling light panels
  for(const x of [-4.6,4.6])for(const z of [-7.2,-1.2,4.8]){
   const lamp=add(root,new T.PlaneGeometry(2.4,.42),new T.MeshBasicMaterial({color:0xfff8dd}),x,4.045,z);lamp.rotation.x=half
  }
  // big fictional-store signs on the back wall (readable from the entrance)
  sign(root,'宣化虚构超市（游戏）',0,3.12,-11.9,8.4,1.0,'#fff4cd','#123e50',0)
  sign(root,'虚构游戏店铺 · 非真实商家 · 所有价格均为虚构游戏数值',0,2.43,-11.89,8.7,.42,'#ffe6a6','#1c3a45',0)
 }

 function shelf(l,r,t,b,h,bodyCol){
  obstacles.push({l,r,t,b})
  boxC((l+r)/2,h/2,(t+b)/2,r-l,h,b-t,bodyCol)
  boxC((l+r)/2,h+.055,(t+b)/2,r-l+.1,.11,b-t+.1,0x4c5a5e)
  for(let y=.46;y<h;y+=.5)boxC((l+r)/2,y,(t+b)/2,r-l+.06,.075,b-t+.06,0xe5e7df)
 }
 // long wall shelves
 shelf(-8.34,-7.22,-7.7,7.7,1.92,0x7f8c8a)
 shelf(7.22,8.34,-7.7,7.7,1.92,0x7f8c8a)
 // two low centre gondolas (decor + obstacles; the main aisle stays clear)
 shelf(-3.15,-1.65,-7.4,-5.7,1.25,0x8e9990)
 shelf(1.65,3.15,-7.4,-5.7,1.25,0x8e9990)
 sign(root,'饮品区',-4.6,1.95,-7.25,2.1,.44,'#fff3ce','#264b55',0)
 sign(root,'买点小食',4.6,1.95,-7.25,2.1,.44,'#fff3ce','#264b55',0)

 // decorative goods on the shelves (small coloured blocks; merged by batch later)
 {
  const cols=[0xd50c2d,0xee9d32,0x2f8170,0x7c5bab,0xe3d9c1,0x3686a1,0xd7ad2e,0xb95e45]
  for(const [side,lo,hi] of [[-1,-7.4,7.4],[1,-7.4,7.4]])for(let z=lo+.35,i=0;z<hi;z+=.325,i++){
   for(let y=.92;y<1.82;y+=.55){
    const x=side<0?-7.0:7.0
    boxC(x,y+.12,z,.27,.35+((i*7)%3)*.045,.22,cols[(i*3+(y>1?3:0))%cols.length])
   }
  }
  for(const [x0,x1] of [[-3.05,-1.75],[1.75,3.05]])for(let z=-7.15,i=0;z<-5.9;z+=.33,i++){boxC((x0+x1)/2,1.43,z,1.14,.22,.24,cols[((i*5+Math.round(z*10))%cols.length+cols.length)%cols.length])}
 }

 // Cashier counter near the entrance, reachable from the centre aisle.
 const cashier={x:4.6,z:5.28,radius:1.62}
 {
  obstacles.push({l:2.62,r:6.58,t:6.16,b:7.02})
  boxC(4.6,.55,6.59,3.96,1.1,.86,0x60777c)
  boxC(4.6,1.135,6.59,4.08,.07,.96,0xe6e2d2)
  boxC(4.25,1.3,6.6,.5,.28,.4,0x26363c)
  boxC(4.25,1.47,6.6,.4,.045,.31,0xa6e1d8)
  boxC(5.3,1.26,6.62,.62,.22,.32,0x9b6a41)
  sign(root,'收银台 · 结账',4.6,1.93,6.06,2.45,.46,'#fff4cf','#254a55',pi)
 }

 // Five supermarket goods, placed in front of the left/right wall shelves.
 // (No stock goes negative: all adds go through XHCommerce.)
 const spotDefs=[
  {productId:'super-water',x:-6.8,z:5.4},
  {productId:'super-milk',x:-6.8,z:1.2},
  {productId:'super-bread',x:-6.8,z:-2.8},
  {productId:'super-eggs',x:6.8,z:4.2},
  {productId:'super-noodles',x:6.8,z:.5}
 ]
 for(const d of spotDefs){
  const p=H.getProduct(d.productId)
  const s=Object.assign({},d,{name:p.name,price:p.price,unit:p.unit,radius:1.38})
  spots.push(s)
  const side=d.x<0?-1:1
  const ring=add(root,new T.RingGeometry(.4,.5,24),new T.MeshBasicMaterial({color:0xffd35a,side:T.DoubleSide}),d.x,.03,d.z);ring.rotation.x=-half
  const sx=side<0?-7.15:7.15
  sign(root,p.name+'  '+p.price+' 古城币',sx,2.18,d.z,1.73,.4,'#fff3d0','#1e4551',side<0?half:-half)
 }

 batch(root,false,false)

 // ---- interaction/state -----------------------------------------------------
 let inMarket=false,returnPose=null,stepPhase=0
 const moveKeys=new Set()
 function clearInput(){moveKeys.clear()}
 function press(code){moveKeys.add(code);return true}
 function release(code){moveKeys.delete(code)}
 function keyup(code){moveKeys.delete(code)}

 function nearby(){
  if(game.mode!=='play'||game.driving||game.racing)return null
  const p=game.active().position
  let best=null,bd=Infinity
  for(const a of anchors){
   const d=Math.hypot(p.x-a.x,p.z-a.z)
   if(d<=a.radius&&d<bd){best={type:a.type,shopId:a.shopId,label:a.label,x:a.x,z:a.z,radius:a.radius,dist:d};bd=d}
  }
  return best
 }

 function nearestMarket(){
  if(game.mode!=='market'||!inMarket)return null
  const p=game.p.position,px=p.x-OX,pz=p.z-OZ
  let best=null,bd=Infinity
  for(const s of spots){
   const d=Math.hypot(px-s.x,pz-s.z)
   if(d<=s.radius&&d<bd){best={type:'product',productId:s.productId,name:s.name,price:s.price,unit:s.unit,label:'拿取 '+s.name+' · '+s.price+' 古城币',dist:d};bd=d}
  }
  const dc=Math.hypot(px-cashier.x,pz-cashier.z)
  if(dc<=cashier.radius&&dc<bd){best={type:'cashier',label:'在收银台结账',dist:dc}}
  return best
 }

 function enterMarket(){
  if(inMarket||game.mode!=='play'||game.driving||game.racing)return false
  returnPose=game.getFootPose()
  if(!returnPose)return false
  inMarket=true;stepPhase=0;clearInput()
  const p=game.p
  p.position.set(OX,.017,OZ+10.0);p.rotation.y=0;p.visible=true
  root.visible=true
  game.changeMode('market')
  return true
 }
 function leaveMarket(){
  if(!inMarket)return false
  inMarket=false;clearInput();root.visible=false
  if(returnPose)game.setFootPose(returnPose)
  returnPose=null
  game.changeMode('play')
  return true
 }
 function blocked(x,z){
  if(x<ROOM.minX+PLAYER_R||x>ROOM.maxX-PLAYER_R||z<ROOM.minZ+PLAYER_R||z>ROOM.maxZ-PLAYER_R)return true
  for(const o of obstacles){
   const dx=Math.max(o.l-x,0,x-o.r),dz=Math.max(o.t-z,0,z-o.b)
   if(dx*dx+dz*dz<PLAYER_R*PLAYER_R)return true
  }
  return false
 }
 function update(dt){
  if(game.mode!=='market'||!inMarket)return
  const p=game.p
  let h=0,f=0
  if(moveKeys.has('KeyA')||moveKeys.has('ArrowLeft'))h-=1
  if(moveKeys.has('KeyD')||moveKeys.has('ArrowRight'))h+=1
  if(moveKeys.has('KeyW')||moveKeys.has('ArrowUp'))f+=1
  if(moveKeys.has('KeyS')||moveKeys.has('ArrowDown'))f-=1
  const st=game.stick
  if(st){if(Math.abs(st.x)+Math.abs(st.y)>.04){h-=st.x;f+=st.y}}
  const len=Math.hypot(h,f),moving=len>.001
  if(moving){
   const nx=h/len,nz=-f/len,step=STEP*dt*Math.min(1,len)
   const wx=p.position.x-OX,wz=p.position.z-OZ
   if(!blocked(wx+nx*step,wz))p.position.x=OX+wx+nx*step
   const cx=p.position.x-OX
   if(!blocked(cx,wz+nz*step))p.position.z=OZ+wz+nz*step
   stepPhase+=dt*7.7
   const want=Math.atan2(-nx,-nz)
   p.rotation.y+=Math.atan2(Math.sin(want-p.rotation.y),Math.cos(want-p.rotation.y))*Math.min(1,dt*14)
   p.pose(stepPhase,.62,false,false)
  }else p.pose(stepPhase,0,false,false)
 }
 function frame(){
  if(game.mode!=='market'||!inMarket)return
  const p=game.p.position
  const cz=Math.min(p.z+5.0,OZ+ROOM.maxZ+2.45)
  camera.position.set(p.x,3.28,cz)
  camera.lookAt(p.x,1.16,p.z-.62)
  camera.fov=61;camera.updateProjectionMatrix()
  w.update(camera,camera.position)
 }
 // clear held keys on focus loss / tab change
 window.addEventListener('blur',clearInput)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput()})

 return {commerce,anchors,marketAnchor,market,spots,cashier,
  get inMarket(){return inMarket},
  nearby,nearestMarket,enterMarket,leaveMarket,update,frame,
  key(code){if(game.mode==='market'&&/^(KeyW|KeyA|KeyS|KeyD|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(code)){moveKeys.add(code);return true}return false},
  keyup,press,release,clearInput,
  localPlayer(){const p=game.p.position;return {x:p.x-OX,z:p.z-OZ}},
  inputCount(){return moveKeys.size}
 }
}
window.XHShoppingOffsets={x:8200,z:8200}
})()
