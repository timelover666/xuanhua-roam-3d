;(()=>{
const T=THREE, {add,box,group,cyl,texture}=G, pi=Math.PI, tau=2*pi
// Keep pavement, guardrail, road markings and the collision surface concentric.
window.makeDrumIsland=function(parent,solid,stone,asphalt){
 const island={x:0,z:-40,inner:19,outer:27}
 const {inner,outer}=island
 const road=group(parent,0,0,island.z), iron=0x29363b, cap=0xb5935e, ivory=0xfff6e0
 road.name='鼓楼环岛'
 solid(0,island.z,2*inner,2*inner,1.17,'island')
 function annulus(a,b,y,mat,offset=0,length=tau,count=160){
    const shape=new T.RingGeometry(a,b,count,1,offset,length)
    const uv=shape.attributes.uv,v=shape.attributes.position
    for(let j=0;j<uv.count;j++)uv.setXY(j,v.getX(j)/4.4,v.getY(j)/4.4)
    const m=add(road,shape,mat,0,y,0);m.rotation.x=-pi/2
 }
 const neutral=0xa6a6a1
 annulus(inner-.2,outer,.018,asphalt)
 annulus(.02,inner,.135,stone)
 annulus(inner+.29,inner+.43,.032,0xf3bf47)
 for(let j=0;j<4;j++){
   annulus(outer-.39,outer-.25,.03,ivory,j*pi/2+.30,pi/2-.60,48)
 }
 // Recessed joints in the stone curb and a dark painted fence with gold finials.
 for(let j=0;j<144;j++){
   let a=tau*j/144
   let kerb=group(road,Math.sin(a)*18.84,0,Math.cos(a)*18.84,a)
   box(kerb,0,.086,0,.809,.175,.31,j%4?neutral:0x9f9f9a)
 }
 const postCap=new T.SphereGeometry(.063,10,6)
 for(let j=0;j<64;j++){
   const a=tau*j/64,r=18.54
   let f=group(road,r*Math.sin(a),0,r*Math.cos(a),a)
   box(f,0,.662,0,.104,1.07,.104,iron)
   box(f,0,.215,0,.177,.188,.177,iron)
   box(f,0,1.16,0,.15,.048,.15,cap)
   add(f,postCap,cap,0,1.245,0)
   let rail=group(f,0,0,0,pi/64),size=2*r*Math.sin(pi/64)
   for(const y of [.315,.89,1.072])box(rail,size/2,y,0,size,.044,.045,iron)
   for(let k=1;k<10;k++){
     const x=k*size/10
     box(rail,x,.69,0,.023,.761,.023,iron)
     if(k%2)box(rail,x,.98,0,.091,.091,.031,cap,0,pi/4)
   }
 }
 // Tangential arrows point from south to east at the south entrance, then north.
 const outline=[[-1.93,-.15],[.25,-.15],[.25,-.62],[1.66,0],[.25,.62],[.25,.15],[-1.93,.15]]
 const path=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)))
 const arrow=new T.ShapeGeometry(path)
 for(let i=0;i<12;i++){
   const a=(i+.5)*tau/12,m=add(road,arrow,ivory,23*Math.sin(a),.038,23*Math.cos(a));m.rotation.set(-pi/2,a,0,'YXZ')
   for(let j=0;j<3;j++){
     const ang=a+tau*j/36
     annulus(21.14,21.26,.033,ivory,ang,.08,6)
   }
 }
 // Cycle tracks join the ends of the stone-paved streets; the cross street joins the outer arc.
 for(const s of [-1,1]){
   for(const k of [-1,1]){
     box(road,29.85*s,.015,k*6.33,7.2,.016,.118,ivory)
     box(road,k*6.33,.015,27.85*s,.118,.016,3.22,ivory)
   }
   for(let i=-5;i<=5;i++)box(road,30*s,.019,i*.96,2.52,.015,.47,ivory)
 }
 // Reflective blue roundabout signs, with the poles on the pavement, outside the lane.
 const face=texture(256,256,(c,w,h)=>{
   c.translate(128,128);c.fillStyle='#fafcff';c.beginPath();c.arc(0,0,127,0,tau);c.fill()
   c.fillStyle='#1167b2';c.beginPath();c.arc(0,0,119,0,tau);c.fill()
   for(let k=0;k<3;k++){
     c.rotate(tau/3)
     c.strokeStyle='white';c.lineWidth=16;c.beginPath();c.arc(0,0,73,-.10,-1.52,true);c.stroke()
     c.beginPath();c.moveTo(-31,-76);c.lineTo(16,-100);c.lineTo(5,-52);c.closePath();c.fillStyle='white';c.fill()
   }
 })
 const decal=new T.MeshBasicMaterial({map:face})
 for(let j=0;j<4;j++){
   let a=j*pi/2,x=8.85*Math.cos(a)+27.5*Math.sin(a),z=27.5*Math.cos(a)-8.85*Math.sin(a)
   const sign=group(road,x,0,z,a)
   cyl(sign,0,1.63,0,.048,.061,3.23,0x939c9f,12)
   cyl(sign,0,.22,0,.095,.12,.42,0x606366,10)
   const back=cyl(sign,0,3.05,0,.67,.67,.072,0x828c92,48);back.rotation.x=pi/2
   add(sign,new T.CircleGeometry(.671,64),decal,0,3.05,.041)
   solid(x,z+island.z,.22,.22,3.73,'roundaboutSign')
 }
 return island
}
})()
