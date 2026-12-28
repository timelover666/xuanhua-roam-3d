;(()=>{
const T=THREE,{group,box,cyl,sign,add,mat,texture,batch,rand,clamp}=G
const pi=Math.PI,half=pi/2,random=rand(8276),pick=a=>a[Math.floor(random()*a.length)]
const plots=[[-243,-202],[-142,-69],[-11,67],[98,154],[205,242]]
const towers=[['拱极楼',180,32,18],['镇朔楼',-40,30,18],['清远楼',-172,28,26]]
const roads=[-172,-40,82,216]
function makeWorld(scene){
 const env=Surfaces.atmosphere(scene),statics=group(scene),walls=[],cells=[]
 const stone=Surfaces.stone('square',0xdbebff,.64,.62),tile=Surfaces.stone('slab',0xdaebff,.86,.76),tar=Surfaces.stone('tar',0xdddfee,.89,.45),green=G.mat(0x758758)
 function area(g,x,z,w,d,material,y=0,rep=6){
   let geom=new T.PlaneGeometry(w,d),uv=geom.attributes.uv
   for(let i=0;i<4;i++)uv.setXY(i,(uv.getX(i)*w+x-w/2)/rep,(uv.getY(i)*d-z-d/2)/rep)
   let mesh=add(g,geom,material,x,y,z);mesh.rotation.x=-half;mesh.receiveShadow=true;return mesh
 }
 function solid(x,z,w,d,h=16,type='block'){walls.push({x,z,w,d,h,type,radius:type==='island'||type==='bollard'?w/2:0,l:x-w/2,r:x+w/2,t:z-d/2,b:z+d/2})}
 function freeze(g,range=225){
   batch(g)
   g.updateMatrixWorld(true)
   const b=new T.Box3().setFromObject(g)
   cells.push({g,x:(b.min.x+b.max.x)*.5,z:(b.min.z+b.max.z)*.5,range:window.compactScene?Math.min(range,215+(b.max.z-b.min.z)/2):range})
   return g
 }
 let floor=group(statics)
 area(floor,0,0,660,800,green,-.09)
 area(floor,0,0,220,530,tile,-.02)
 for(const side of [-1,1])area(floor,side*58,0,15,494,tar,-.012)
 for(const z of roads)area(floor,0,z,143,13,tar,-.009)
 area(floor,0,-22,30,448,stone,0,3.6)
 area(floor,0,223.5,30,43,stone,0,4.55)
 for(const [_,z] of towers){
   if(z===-40)continue
   area(floor,0,z,62,53,stone,.005,4.55)
   for(let s of [-1,1]){
     box(floor,s*20.75,.011,z,.25,.01,52,0x77736c)
     for(let t of [-1,1])box(floor,s*23.6,.012,z+19.2*t,14.8,.01,.35,0x77736c)
   }
 }
 const warmwhite=0xfff6d9,yellow=0xffbf42
 for(let s of [-1,1]){
   for(let z=-240;z<241;z+=6){
    if(roads.every(r=>Math.abs(z-r)>11)){
     box(floor,s*58,.002,z,.16,.014,3,yellow)
     for(let j of [-1,1])box(floor,s*58+j*6.62,.002,z,.1,.014,6,warmwhite)
    }
   }
   for(const z of roads){
    for(let i=0;i<6;i++)box(floor,s*(33+i*3.2),.002,z,1.95,.012,.14,yellow)
    for(let n of [-1,1]){
      for(let k=-6;k<=6;k++)box(floor,s*58+.915*k,.011,z+9*n,.46,.015,2.9,warmwhite)
      for(let k=-6;k<=6;k++)box(floor,s*47,.01,z+k*.926,2.85,.018,.44,warmwhite)
    }
   }
   for(const [lo,hi] of plots){
    const len=hi-lo,z=lo+len*.5
    box(floor,s*7.42,.024,z,.32,.065,len,0x807e7c)
    box(floor,s*7.8,.022,z,.37,.059,len,0x645e58)
    for(let k=lo+1;k<hi;k+=2.5)box(floor,s*7.8,.055,k,.19,.01,.19,0x948f84,pi/4)
    box(floor,s*50.15,.03,z,.45,.09,len,0xe0d6c8)
    box(floor,s*65.85,.03,z,.45,.09,len,0xe0d6c8)
   }
 }
 const junction=group(statics)
 const island=makeDrumIsland(junction,solid,stone,tar);freeze(junction,260)
 batch(floor,false,false)
 const fountain=Street.jets(scene)
 function tree(g,x,z,h,index){Street.tree(g,x,z,h,index,solid)}
 function lamp(g,x,z,angle=0){Street.light(g,x,z,angle,solid)}
 function seat(g,x,z,ry){
   const b=group(g,x,0,z,ry)
   for(let i of [-1,1])box(b,i*.88,.28,0,.1,.56,.62,0x303438)
   for(let j=0;j<3;j++)box(b,0,.54,j*.21-.21,2.42,.095,.18,0x995531)
   box(b,0,.88,-.245,2.42,.37,.11,0xa5673d)
   solid(x,z,.7,2.48,1,'bench')
 }
 function simple(g,x,z,w,d,height,c,rot=0){
   let h=group(g,x,0,z,rot)
   box(h,0,height/2,0,w,height,d,c);box(h,0,height,0,w+.36,.54,d+.28,0x675f59)
   box(h,0,height+.49,-1,w*.4,1.02,d*.5,0x998d7e)
   for(let level=2;level<height-1;level+=3.4){
    for(let k=-w/2+1.6;k<w/2-1;k+=2.7)box(h,k,level,d/2+.05,1.78,1.74,.12,pick([0x384d5a,0x667882,0x566367,0x6f7b81]))
    box(h,0,level-1.23,d/2+.1,w,.16,.26,0xefe2c1)
   }
 }
 {
   let market=group(statics)
   for(let [kind,x,z] of [[0,-8.8,137],[1,8.8,124],[2,-8.8,110],[3,8.8,57],[1,-8.8,39],[2,8.8,14],[0,8.8,-85],[3,-8.8,-100]]){
     const m=makeStall(kind)
     m.position.set(x,.04,z);m.rotation.y=x<0?half:-half;market.add(m);solid(x,z,1.85,2.85,2.74)
   }
   freeze(market,310)
 }
 function fortifications(){
   const g=group(statics)
   for(const s of [-1,1]){
    const x=s*59;box(g,x,3.7,180,86,7.4,8.5,0x787574)
    for(let k of [-1,1]){
      const p=new T.PlaneGeometry(86,7.4)
      const m=add(g,p,Surfaces.stone('square',0xb9afa5,.93,1),x,3.7,180+4.26*k)
      m.rotation.y=k<0?pi:0
      const uv=p.attributes.uv
      for(let j=0;j<4;j++)uv.setXY(j,uv.getX(j)*38,uv.getY(j)*6)
    }
    box(g,x,7.5,180,86,.4,8.96,0x555052)
    for(let n=0;n<47;n++)for(let k of [-1,1])box(g,s*(16.7+1.82*n),8.11,180+4.1*k,1.24,.87,.56,0x686565)
    solid(x,180,86,8.6,8.5)
   }
   freeze(g,330)
 }
 fortifications()
 for(const [name,z,w,d] of towers){
   const g=group(statics,0,0,z)
   g.add(makeTower(name));Street.groundShade(g,0,0,w*1.48,d*1.65)
   freeze(g,340)
   for(let s of [-1,1]){
    const width=w/2-3.44,x=s*(3.44+width/2)
    if(z===180)solid(x,z,width,d,25,'tower')
    else for(let j of [-1,1]){let len=d/2-3.44;solid(x,z+j*(3.44+len/2),width,len,28,'tower')}
   }
 }
 let shopID=40
 for(const [lo,hi] of plots.slice().reverse())for(const side of [-1,1]){
   const g=group(statics),mid=(lo+hi)/2,l=hi-lo,signX=side*20.5
   let count=Math.max(2,Math.round(l/14.1)),w=l/count
   for(let j=0;j<count;j++){
    let z=hi-w*(j+.5),i=lo===98||lo===-11?(side===1?10:0)+(lo===98?0:4)+j:lo===-142?(side===1?25:20)+j:shopID++
    let m=makeShop(i,w-.12,11);m.rotation.y=-side*half;m.position.set(signX,0,z);g.add(m)
    const r=j*5+count
    if(j%2===0)tree(g,side*9.65,z+.7,6.7+random()*2,r)
    else {lamp(g,side*9.45,z);if(!(lo===98&&side>0&&j===3||lo===-142&&side>0&&j===1))seat(g,side*9.6,z-3.2,-side*half)}
    if(j%2===1)tree(g,side*48.1,z,6.4,r)
    if(j%2===0)lamp(g,side*48,z)
   }
   solid(side*30.5,mid,31,l)
   for(let j=0;j<count;j++){
    const z=lo+w*(j+.5),i=shopID++
    let m=makeShop(i,w-.14,10);m.rotation.y=side*half;m.position.set(side*41,0,z);g.add(m)
   }
   simple(g,side*31,mid,10,l,6,0x9f8c75)
   freeze(g,231)
 }
 const extras=group(statics)
 Street.furnish(extras,solid);freeze(extras,400)
 for(let [lo,hi] of plots){
   const g=group(statics);Street.residents(g,lo,hi);freeze(g,112)
 }
 const palette=[0xc3aa90,0xdfc9aa,0xc58662,0xb2aba0,0xad836d,0xac9c83]
 for(let s of [-1,1]){
   solid(s*87,0,30,510,20)
   for(let j=0;j<6;j++){
    const g=group(statics)
    for(let k=0;k<5;k++){
     const i=j*5+k,z=246-i*17
     simple(g,s*81,z,16.9,18,8+Math.floor(random()*6)*3.4,pick(palette),-s*half)
     simple(g,s*115,z,17,24,16+Math.floor(random()*8)*3.3,pick(palette),-s*half)
     if(k%2===0)tree(g,68*s,z,7.4,i)
     else lamp(g,s*67.7,z)
    }
    freeze(g,235)
   }
   const end=group(statics)
   for(let i=0;i<12;i++){
    simple(end,-91+i*17,s*256,16.9,16,10+random()*13,pick(palette),s===1?pi:0)
    tree(end,-66+12*i,244*s,6.7,i)
   }
   solid(0,255*s,156,18,12)
   freeze(end,250)
 }
 for(const [name,z] of towers){
  const g=group(statics)
  for(let s of [-1,1])for(let k of [-1,1]){
   if(z!==180||k>0){
    tree(g,s*30,z+17*k,7.4,1);tree(g,s*37,z+17*k,6.8,3)
    if(z!==-40)lamp(g,18.4*s,z+16*k)
    if(z!==180)lamp(g,43*s,z+10*k,half)
   }
   if(z===180&&k>0)lamp(g,s*19.8,z+22*k)
  }
  freeze(g,170)
 }
 for(let s of [-1,1]){
  const g=group(statics)
  for(const [lo,hi] of plots){
   const z=lo===98?hi-1.2:lo+2.1
   cyl(g,s*12,1.62,z,.057,.085,3.3,0x36565c);solid(s*12,z,.17,.17,1.9,'sign')
   box(g,s*12,3.04,z,3.55,.92,.13,0x1c474d)
   for(const side of [-1,1])sign(g,lo===98||lo===-11?'南大街':lo===-142?'鼓楼北街':lo===205?'世纪广场':'古城北街',s*12,3.04,z+side*.08,3.43,.83,'#f6f7d8','#146158',side<0?pi:0)
  }
  freeze(g,300)
 }
 return {env,walls,plots,towers,cells,statics,island,update(eye,target){
   env.follow(eye,target);fountain(eye)
   for(let c of cells)c.g.visible=Math.abs(eye.position.z-c.z)<c.range
 }}
}
window.makeWorld=makeWorld
})()
