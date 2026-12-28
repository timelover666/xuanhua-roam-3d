;(()=>{
const T=THREE,{box,cyl,group,texture,add,rand}=G,pi=Math.PI,half=pi/2
const rng=rand(62592),sphere=new T.SphereGeometry(1,12,9),plane=new T.PlaneGeometry(1,1)
const occlusion=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(128,128,(c,w,h)=>{
 const g=c.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#100f18a1');g.addColorStop(.5,'#1a171c6f');g.addColorStop(1,'#12121700')
 c.fillStyle=g;c.fillRect(0,0,w,h)
})})
function groundShade(g,x,z,w,d){
 const shade=add(g,plane,occlusion,x,.037,z);shade.rotation.x=-half;shade.scale.set(w,d,1)
}
function twig(g,a,b,rt,rb,c){
 let v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
 const m=cyl(g,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,rt,rb,v.length(),c,6)
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m
}
function foliage(color){
 const map=texture(384,384,(c,w,h)=>{
   function grow(x,y,d,angle,level){
     const ax=x+Math.cos(angle)*d,ay=y+Math.sin(angle)*d
     c.strokeStyle='#473521';c.lineWidth=.57+level*.58
     c.beginPath();c.moveTo(x,y);c.lineTo(ax,ay);c.stroke()
     if(level===0){
      for(let j=0;j<27;j++){
       const u=ax+(rng()-.5)*68,v=ay+(rng()-.5)*68
       c.fillStyle=color[Math.floor(rng()*color.length)]
       c.beginPath();c.ellipse(u,v,rng()*5+4,rng()*3+2.2,rng()*pi,0,Math.PI*2);c.fill()
      }
     }else for(let n=0;n<3;n++)grow(ax,ay,d*(.54+rng()*.18),angle+(n-1)*.83+rng()*.48-.24,level-1)
   }
   for(let i=0;i<22;i++)grow(192,196,17+rng()*52,i*2.399,2)
 })
 const m=new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.32,roughness:.88})
 m.emissive.setHex(0x131608);return m
}
const leaves=[
 foliage(['#ada13b','#b29c2e','#d6b449','#c5a23d','#927f29','#eec554','#a6a641']),
 foliage(['#677d31','#3b572e','#395829','#768b3e','#8a994c','#536a36','#4e6426']),
 foliage(['#766832','#915336','#b37237','#b85c33','#ab5722','#c37b42','#c49637'])
]
const bark=new T.MeshStandardMaterial({map:texture(128,256,(c,w,h)=>{
 c.fillStyle='#50483b';c.fillRect(0,0,w,h)
 for(let i=0;i<430;i++){
  c.fillStyle=rng()>.5?'#2e241aba':'#96846b63'
  c.fillRect(rng()*w,rng()*h,.5+rng()*3,5+rng()*40)
 }
})})
function tree(g,x,z,h,index,solid,planter=false){
 const leaf=leaves[index%3],a=rng()*6,season=index%5===3
 const start=[x,.07,z],mid=[x+.22*Math.sin(a),h*.38,z+.21*Math.cos(a)]
 twig(g,start,mid,.115,.21,bark);twig(g,start,[x+.075*Math.sin(a),.82,z+.07*Math.cos(a)],.195,.23,0xd7d3c6)
 const count=season?10:12
 for(let j=0;j<count;j++){
  const ang=a+2.4*j,k=j/count
  const q=(.165+.155*rng())*h*(1-.52*k)
  const out=[mid[0]+Math.cos(ang)*q,h*(.55+k*.46+rng()*.095),mid[2]+Math.sin(ang)*q]
  const bend=[(mid[0]*2+out[0])*.333,h*(.44+k*.24),(mid[2]*2+out[2])*.333]
  twig(g,mid,bend,.063,.104,bark);twig(g,bend,out,.021,.065,bark)
  for(let v=0;v<3;v++){
    const point=[out[0]+(rng()-.5)*1.5,out[1]+rng()*.75,out[2]+(rng()-.5)*1.46]
    twig(g,out,point,.006,.024,bark)
    for(let l=0;l<(season?1:2);l++){
      const m=add(g,plane,leaf,...point)
      m.scale.setScalar(h*(.235+.175*rng()))
      m.rotation.set((rng()-.5)*2.15,l*half+ang,rng()*pi,'YXZ')
    }
  }
 }
 groundShade(g,x,z,3.9,3.9)
 if(planter){
   box(g,x,.47,z,2.36,.9,2.38,0x67412c)
   for(let i=0;i<6;i++)box(g,x,.126+i*.147,z,2.4,.132,2.42,i%2?0xad6230:0xaa5c2c)
   for(let s of [-1,1])for(let t of [-1,1])box(g,x+1.174*s,.51,z+t*1.174,.094,.92,.094,0x462f24)
   for(let j=0;j<19;j++){
    const v=add(g,plane,leaves[1],x+1.04*Math.sin(j*2.4),.98,z+1.04*Math.cos(j*2.4))
    v.scale.set(.96,.93,1);v.rotation.y=j*2.4
   }
   solid(x,z,2.4,2.42,7,'tree')
 }else{
  box(g,x,.029,z,1.51,.05,1.51,0x6c6557)
  for(let n=-6;n<=6;n++)box(g,x+n*.111,.061,z,.033,.02,1.46,0x353730)
  solid(x,z,.56,.56,5,'tree')
 }
}
const steel=new T.MeshStandardMaterial({color:0xa7a9a2,metalness:.62,roughness:.32})
const bulbs=new T.MeshBasicMaterial({color:0xffeed0})
function light(g,x,z,angle,solid){
 const post=group(g,x,0,z,angle)
 cyl(post,0,4.76,0,.058,.119,9.52,steel)
 cyl(post,0,.46,0,.136,.19,.92,0x5e6461)
 for(let s of [-1,1]){
  let q=[0,8.1,0]
  for(let i=1;i<=6;i++){
    let p=[s*(1-Math.cos(i*pi/12))*2.38,8.1+Math.sin(i*pi/12)*1.39,0]
    twig(post,q,p,.045,.052,steel);q=p
  }
  const bulb=add(post,sphere,steel,s*2.58,9.47,0)
  bulb.scale.set(.62,.11,.235);box(post,s*2.6,9.405,0,.88,.069,.31,bulbs)
 }
 groundShade(g,x,z,1.2,1.2);solid(x,z,.31,.31,3,'light')
}
// Fine-grained granite. A 1.98 m pitch leaves 1.26 m clear between two spheres.
const granite=texture(256,256,(c,w,h)=>{
 const rng=rand(1457),img=c.createImageData(w,h)
 for(let k=0;k<img.data.length;k+=4){
   const v=179+Math.round(54*rng()-27-(rng()<.035?58:0))
   img.data.set([v+5,v+3,v,255],k)
 }
 c.putImageData(img,0,0)
})
granite.wrapS=granite.wrapT=T.RepeatWrapping
granite.repeat.set(2,1)
const ballMat=new T.MeshStandardMaterial({map:granite,roughness:.61})
const ballShape=new T.SphereGeometry(.36,28,18)
function stoneBall(g,x,z,solid){
 cyl(g,x,.046,z,.306,.333,.09,0x858684,24)
 cyl(g,x,.104,z,.257,.308,.036,0xa5a4a0,24)
 add(g,ballShape,ballMat,x,.407,z)
 groundShade(g,x,z,1.49,1.49)
 solid(x,z,.72,.72,.767,'bollard')
}
function furnish(g,solid){
 for(let s of [-1,1]){
  for(let z of [155.7,94.4,71.7,-10])for(let j=0;j<8;j++)stoneBall(g,s*(.99+1.98*j),z,solid)
  for(let z of [162.9,201.2,-151,-191])for(let j=0;j<6;j++)stoneBall(g,s*(4.7+1.57*j),z,solid)
  tree(g,s*13.8,-14,7.3,1,solid,true)
  tree(g,s*13.8,-66,7.3,2,solid,true)
  for(let [z,sign] of [[149,1],[114,1],[28,-1],[64,-1],[-135,1],[-76,-1],[-186,1],[212,-1]]){
   if(s!==sign)continue
   let x=9.02*s
   for(let j=0;j<4;j++){
    let m=makeScooter(Math.floor(rng()*18))
    m.rotation.y=-s*half+.34+rng()*.22;m.position.set(x,.022,z+j*.99)
    g.add(m);groundShade(g,x,z+j*.99,2.8,1.17)
   }
   solid(x,z+1.485,1.98,4.08,1.3,'scooter')
  }
  for(let z of [-156.5,-187.6,195.7]){
    let x=(z>0?11.9:11.56)*s
    for(let j=0;j<3;j++){
      let c=makeCar([0xaeb3b5,0xf2eee8,0x37444c,0x786257,0x374048,0x751e26][Math.floor(rng()*6)],(s===-1&&j===0?2:j%2?3:1))
      let xx=x+s*2.78*j;c.position.set(xx,.014,z)
      c.rotation.y=(z< -180?pi:0)+rng()*.11-.055
      g.add(c);groundShade(g,xx,z,3.7,6.27);for(let s of [-1,1])for(let t of [-1,1])groundShade(g,xx+.83*s,z+t*1.41,1,1.36)
    }
    solid(x+s*2.78,z,7.78,4.6,1.55,'parked')
  }
 }
 for(let z of [-142,98,-10,205])for(let s of [-1,1]){
  const l=z===-142?73:z===98?56:z===-10?77:37
  groundShade(g,s*15.32,z+l*.5,5.4,l*1.61)
 }
}
function residents(g,lo,hi){
  const count=lo===-11||lo===98?13:4
  for(let i=0;i<count;i++){
    const side=i%2?-1:1,x=side*(11.18+rng()*2.22),z=lo+4+rng()*(hi-lo-9)
    let figure=makePerson(1+(i%6))
    figure.pose(rng()*5,.13,false,false)
    figure.position.set(x,.015,z);figure.rotation.y=side*1.1+rng()*2-.7
    figure.scale.setScalar(.86+rng()*.19)
    g.add(figure);groundShade(g,x,z,1.75,1.04)
  }
}
function jets(scene){
 const g=group(scene)
 const rgb=0x92becb,pts=[],speeds=[],time=[]
 const range=3006
 for(let s of [-1,1])for(let i=0;i<9;i++){
  const x=s*(4.99+Math.sin(i*.72)*1.24),z=209+i*1.43
  cyl(g,x,.034,z,.49,.5,.031,0x38434b,16)
  cyl(g,x,.06,z,.09,.15,.07,steel,12)
  for(let k=0;k<range/18;k++){
   pts.push(x,.11,z)
   speeds.push((rng()-.5)*.65,(1.1+rng()*.71)+.78*Math.cos(i*.75), (rng()-.5)*.65)
   time.push(rng())
  }
 }
 G.batch(g,false,false)
 const geo=new T.BufferGeometry(),arr=new Float32Array(pts)
 geo.setAttribute('position',new T.BufferAttribute(arr,3))
 const mist=texture(64,64,(c)=>{
  let fill=c.createRadialGradient(32,32,0,32,32,32);fill.addColorStop(0,'#ffffffff');fill.addColorStop(.38,'#ffffffbd');fill.addColorStop(1,'#ffffff00')
  c.fillStyle=fill;c.fillRect(0,0,64,64)
 })
 for(let j=0;j<pts.length;j+=3){
   if(j%501)continue
   const stream=cyl(g,pts[j],.54,pts[j+2],.025,.021,1.05,new T.MeshBasicMaterial({color:0xcfeafd,transparent:true,opacity:.35}),6)
   stream.position.y=.53
 }
 const spray=new T.Points(geo,new T.PointsMaterial({map:mist,color:0xd6f4ff,size:.106,sizeAttenuation:true,depthWrite:false,opacity:.33,transparent:true,blending:T.AdditiveBlending}))
 g.add(spray)
 const patch=new T.MeshBasicMaterial({map:occlusion.map,color:rgb,transparent:true,opacity:.56,depthWrite:false})
 for(let s of [-1,1]){
   let a=add(g,plane,patch,5*s,.022,214.5);a.rotation.x=-half;a.scale.set(6.4,21,1)
 }
 return eye=>{
   g.visible=eye.position.z>125
   if(!g.visible)return
   const t=performance.now()*.001
   for(let j=0,i=0;i<time.length;i++,j+=3){
    const u=(time[i]+t*(.96+.16*Math.sin(pts[j+2])))%1
    arr[j]=pts[j]+u*speeds[j];arr[j+1]=.12+4*u*(1-u)*speeds[j+1]*(.8+.32*Math.sin(.6*t+pts[j+2]));arr[j+2]=pts[j+2]+u*speeds[j+2]
   }
   geo.attributes.position.needsUpdate=true
 }
}
window.Street={tree,light,furnish,groundShade,jets,residents}
})()
