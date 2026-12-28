;(()=>{
'use strict'
window.makeEBike=function(){
 const T=THREE,PI=Math.PI,{group,box,cyl}=G; const add=(g,geo,col,x=0,y=0,z=0)=>G.add(g,geo,col,x,y,z)
 const root=new T.Group(),chassis=group(root),fixed=group(chassis),fork=group(chassis,0,0,-.6),front=group(fork),rider=makePerson(0)
 root.name='电动车';root.rider=rider;chassis.add(rider)
 const {hips,head,body,arms,legs}=rider.bones
 const paint=new T.MeshPhysicalMaterial({color:0x06cabb,clearcoat:1,metalness:.21,roughness:.23})
 const white=new T.MeshPhysicalMaterial({color:0xfff7df,roughness:.25,clearcoat:.82})
 const dark=0x101d29,black=0x161920,seat=0x48352d,tan=0xd99154,orange=0xff6421,cream=0xffedcb
 const silver=new T.MeshStandardMaterial({color:0xcbdae2,roughness:.29,metalness:.51})
 const light=c=>new T.MeshBasicMaterial({color:c})
 const red=new T.MeshBasicMaterial({color:0xff3140,side:T.DoubleSide}),bulb=light(0xfffeea),amber=light(0xffae17)
 function bar(g,a,b,r,col){
  let v=new T.Vector3(...b).sub(new T.Vector3(...a)),m=cyl(g,0,0,0,r,r,v.length(),col,10)
  m.position.set(...a).addScaledVector(v,.5)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m
 }
 function round(g,x,y,z,w,h,d,col){
  let a=add(g,new T.SphereGeometry(1,24,14),col,x,y,z);a.scale.set(w/2,h/2,d/2);return a
 }
 const sp=(a,p)=>Math.sign(a)*Math.abs(a)**p
 function shell(g,rows,col,p=.68){
  let verts=[],idx=[],n=32
  for(let [j,[y,z,w,d]] of rows.entries()){
   for(let i=0;i<n;i++){
    let a=i*2*PI/n;verts.push(w*.5*sp(Math.cos(a),p),y,z+d*.5*sp(Math.sin(a),p))
    if(j){let A=(j-1)*n+i,B=(j-1)*n+(i+1)%n;idx.push(A,A+n,B+n,A,B+n,B)}
   }
  }
  for(let i=1,t=(rows.length-1)*n;i<n-1;i++)idx.push(0,i,i+1,t,t+i+1,t+i)
  let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals()
  return add(g,geo,col)
 }
 // Powder-coated steel frame, step-through deck, skirt and saddle.
 box(fixed,0,.169,-.047,.39,.092,.68,dark)
 box(fixed,0,.216,-.053,.389,.011,.65,black)
 for(let i=-5;i<=5;i++)box(fixed,.031*i,.224,-.046,.008,.006,.614,0x3f4650)
 shell(fixed,[[.161,.178,.28,.256],[.246,.224,.325,.341],[.402,.301,.406,.565],[.511,.39,.425,.808],[.629,.399,.441,.847],[.69,.399,.371,.742]],paint)
 shell(fixed,[[.675,.396,.365,.722],[.708,.396,.394,.759],[.726,.396,.39,.754]],dark)
 shell(fixed,[[.706,.396,.371,.733],[.737,.396,.386,.747],[.768,.396,.355,.708],[.788,.42,.281,.619]],seat)
 shell(fixed,[[.746,.396,.388,.749],[.753,.396,.387,.748]],tan)
 shell(fixed,[[.16,-.376,.283,.161],[.232,-.392,.333,.165],[.48,-.498,.367,.178],[.717,-.505,.339,.18],[.83,-.463,.226,.145]],paint)
 shell(fixed,[[.736,-.446,.181,.126],[.929,-.411,.156,.137],[1.018,-.403,.131,.115]],dark)
 for(let s of [-1,1]){
  box(fixed,s*.197,.183,-.043,.016,.056,.642,paint)
  box(fixed,s*.202,.185,-.043,.011,.009,.602,cream)
  bar(fixed,[s*.103,.25,.609],[s*.146,.207,.12],.038,dark)
  bar(fixed,[s*.125,.25,.611],[s*.174,.526,.52],.026,silver)
  for(let j=0;j<8;j++)bar(fixed,[s*.125+.004*j,.277+.022*j,.602-.007*j],[s*.13+.004*j,.285+.022*j,.599-.007*j],.031,dark)
  bar(fixed,[s*.146,.654,.594],[s*.143,.723,.828],.014,silver)
  bar(fixed,[s*.141,.723,.828],[s*.10,.724,.876],.014,silver)
  bar(fixed,[s*.208,.51,.26],[s*.213,.565,.602],.009,cream)
  bar(fixed,[s*.21,.519,.292],[s*.215,.561,.537],.004,silver)
  box(fixed,s*.129,.576,.822,.037,.041,.019,amber)
 }
 bar(fixed,[-.1,.724,.876],[.1,.724,.876],.014,silver)
 box(fixed,0,.588,.819,.204,.089,.023,0x6d1822)
 box(fixed,0,.591,.834,.19,.052,.012,red)
 box(fixed,0,.598,.843,.155,.01,.006,light(0xffb59c))
 box(fixed,0,.43,.864,.244,.143,.02,dark)
 G.sign(fixed,'宣化',0,.43,.876,.235,.131,'#075d56','#fffee8')
 for(let s of [-1,1])bar(fixed,[.07*s,.526,.763],[s*.07,.46,.864],.013,dark)
 // Fork, headlight and grips.
 for(let s of [-1,1]){
  bar(front,[s*.085,.25,0],[s*.081,.659,.124],.025,silver)
  bar(front,[s*.085,.25,0],[s*.083,.438,.057],.032,dark)
  bar(front,[s*.081,1.065,.165],[s*.34,1.078,.286],.014,silver)
  bar(front,[s*.226,1.074,.234],[s*.351,1.078,.291],.022,black)
  bar(front,[s*.187,1.066,.206],[s*.28,1.238,.145],.009,silver)
  round(front,s*.301,1.245,.141,.142,.088,.046,dark)
  round(front,s*.301,1.245,.151,.128,.077,.034,silver)
  round(front,s*.124,1.021,.112,.053,.034,.08,amber)
  bar(front,[s*.21,1.062,.225],[s*.329,1.055,.208],.008,silver)
 }
 shell(front,[[.953,.183,.133,.143],[1.042,.169,.29,.205],[1.12,.161,.241,.188],[1.147,.166,.111,.113]],paint)
 bar(front,[0,1.067,.058],[0,1.067,.116],.087,silver)
 bar(front,[0,1.067,.047],[0,1.067,.06],.072,bulb)
 box(front,0,1.119,.231,.093,.052,.024,dark,0,0,-.54)
 box(front,0,1.133,.247,.073,.029,.004,light(0x75e8ed),0,0,-.54)
 // Open basket.
 box(front,0,.641,-.154,.341,.023,.222,dark)
 for(let s of [-1,1]){
   for(let j=0;j<=4;j++)bar(front,[s*.16,.64,-.254+j*.053],[s*.20,.854,-.287+j*.068],.005,dark)
   for(let j=0;j<=8;j++)bar(front,[-.165+.041*j,.64,-.153+s*.1],[-.2+.05*j,.854,-.151+s*.137],.005,dark)
   for(let y of [.743,.854]){
    let w=y>.8?.202:.183,d=y>.8?.137:.12
    box(front,0,y,-.151+s*d,w*2,.014,.014,dark)
    box(front,s*w,y,-.151,.014,.014,d*2,dark)
   }
 }
 let wheels=[]
 for(let [holder,z] of [[front,0],[fixed,.61]]){
   let groupParent=holder===front?fork:chassis
   const spin=group(groupParent,0,.25,z);wheels.push(spin)
   function tor(rad,tube,col,x=0){return add(spin,new T.TorusGeometry(rad,tube,10,48),col,x).rotation.y=PI/2}
   tor(.198,.052,black);tor(.146,.015,silver)
   bar(spin,[-.066,0,0],[.066,0,0],.074,dark)
   for(let s of [-1,1]){
    tor(.188,.004,0x70757c,s*.051)
    bar(spin,[s*.066,0,0],[s*.072,0,0],.048,silver)
    for(let j=0;j<7;j++){
      let a=j*2*PI/7
      bar(spin,[s*.045,.05*Math.cos(a),.05*Math.sin(a)],[s*.018,.15*Math.cos(a+.3),.15*Math.sin(a+.3)],.011,silver)
    }
   }
   let mud=add(holder,new T.TorusGeometry(.277,.017,9,36,PI*.93),holder===front?paint:black,0,.25,z)
   mud.rotation.set(0,PI/2,.035*PI,'YXZ');mud.scale.z=4.6
 }
 // Helmet follows the character's head joint. Correct the stylized head scale before adding shell.
 const helm=group(head,0,.104,.007)
 helm.scale.set(1/.683,1/.84,1/.776)
 const dome=(lo,hi,m,rad)=>{let h=add(helm,new T.SphereGeometry(rad,36,18,0,PI*2,lo,hi-lo),m);h.scale.set(1,1.13,1.145)}
 dome(0,1.699,white,.138);dome(1.275,1.395,orange,.139);dome(1.685,1.79,dark,.138)
 round(helm,0,.005,-.122,.251,.023,.136,dark)
 for(let s of [-1,1]){
   round(helm,s*.105,-.029,.022,.046,.089,.128,white)
   round(helm,s*.124,-.026,.011,.018,.033,.033,silver)
   bar(helm,[s*.092,-.039,.009],[s*.046,-.13,-.061],.009,dark)
 }
 bar(helm,[-.047,-.13,-.061],[.047,-.13,-.061],.009,dark)
 for(let a of [-.055,0,.055])round(helm,a,.062,.144-a*a*2.8,.027,.013,.012,dark)
 for(let o of [front,fixed,...wheels,rider])G.batch(o,true)
 root.drive=(roll=0,steer=0,braking=false,v=4,time=0)=>{
  let a=T.MathUtils.clamp(steer,-.48,.48)
  let lean=T.MathUtils.clamp(Math.atan(v*Math.abs(v)*Math.tan(a)/12),-.29,.29)
  chassis.rotation.z=lean;fork.rotation.y=a
  wheels.forEach(w=>w.rotation.x=-roll)
  red.color.set(braking?0xff9282:0xff1e2c)
  hips.position.set(0,.866,.224)
  body.rotation.set(-.192-(braking?.028:0)-.004*Math.sin(time*7),a*.88,lean*.12)
  head.rotation.set(.18,a*.56+.025*Math.sin(time*1.8),-lean*.5)
  for(let {leg,shin,foot} of legs){
   const drop=.866-.224-.103,fw=.353
   const k=Math.acos((drop*drop+fw*fw-.416**2-.402**2)/(2*.416*.402))
   const h=Math.atan2(fw,drop)+Math.atan2(.402*Math.sin(k),.416+.402*Math.cos(k))
   leg.rotation.x=h;shin.rotation.x=-k;foot.rotation.x=k-h
  }
  for(let {arm,elbow,s} of arms){
   // Compute each grip in shoulder space, then solve the two-link chain in its tilted vertical plane.
   const target=new T.Vector3(.29*s,1.076,.263).applyAxisAngle(new T.Vector3(0,1,0),a).add(fork.position)
   target.sub(hips.position).applyQuaternion(body.quaternion.clone().invert()).sub(arm.position)
   let z=Math.atan2(target.x,-target.y),drop=Math.hypot(target.x,target.y),fw=-target.z
   const k=Math.acos(T.MathUtils.clamp((target.lengthSq()-.269**2-.321**2)/(2*.269*.321),-1,1))
   const h=Math.atan2(fw,drop)-Math.atan2(.321*Math.sin(k),.269+.321*Math.cos(k))
   arm.rotation.set(h,0,z,'ZXY');elbow.rotation.set(k,0,0)
  }
 }
 root.drive(0,0,false,0)
 return root
}
})()
