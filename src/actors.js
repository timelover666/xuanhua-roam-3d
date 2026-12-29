// 宣化漫游 / 街头角色与车辆。所有坐标均为米，车头与人物朝向 -Z。
(() => {
  'use strict';
  const T=THREE, PI=Math.PI, TAU=2*PI;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const spow=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
  const sub=(g,x=0,y=0,z=0)=>{
    const n=new T.Group();
    n.position.set(x,y,z);g.add(n);return n;
  };
  const geoCache=new Map();
  function shape(key,make){
    if(!geoCache.has(key))geoCache.set(key,make());
    return geoCache.get(key);
  }
  function mesh(g,geo,c,x=0,y=0,z=0){
    const m=new T.Mesh(geo,c?.isMaterial?c:G.mat(c));
    m.position.set(x,y,z);g.add(m);return m;
  }
  function oval(g,x,y,z,w,h,d,c,detail=10){
    const m=mesh(g,shape('o'+detail,()=>new T.SphereGeometry(1,detail,Math.ceil(detail*.64))),c,x,y,z);
    m.scale.set(w*.5,h*.5,d*.5);return m;
  }
  function box(g,x,y,z,w,h,d,c,ry=0,rz=0,rx=0){
    return G.box(g,x,y,z,w,h,d,c,ry,rz,rx);
  }
  function rod(g,a,b,r,c,sides=7){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const m=mesh(g,shape('r'+sides,()=>new T.CylinderGeometry(1,1,1,sides)),c);
    m.scale.set(r,v.length(),r);
    m.position.set(...a).addScaledVector(v,.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
    return m;
  }
  // Closed lofts for tailored garments, bodywork and rounded glazing.
  function skin(rows,reverse=false){
    const n=rows[0].length,verts=[],indices=[];
    rows.forEach((ring,i)=>ring.forEach((point,j)=>{
      verts.push(...point);
      if(i){
        const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
        indices.push(a,a+n,b+n,a,b+n,b);
      }
    }));
    for(const j of [0,rows.length-1]){
      const pivot=verts.length/3;
      for(let dim=0;dim<3;dim++)verts.push(rows[j].reduce((a,p)=>a+p[dim],0)/n);
      for(let i=0;i<n;i++){
        const a=j*n+i,b=j*n+(i+1)%n;
        if(j)indices.push(pivot,b,a);else indices.push(pivot,a,b);
      }
    }
    if(reverse)indices.reverse();
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    const uv=[];
    for(let i=0;i<verts.length;i+=3)uv.push((verts[i]+verts[i+2]*.38)*2.9,(verts[i+1]+verts[i+2]*.17)*2.9);
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geom.setIndex(indices);geom.computeVertexNormals();
    return geom;
  }
  function lathe(g,x,y,z,sections,c,power=.82,n=10){
    const geo=shape('l'+n+power+JSON.stringify(sections),()=>skin(sections.map(([h,w,d,cz=0,cx=0])=>
      Array.from({length:n},(_,i)=>{
        const a=TAU*(i+.5)/n;
        return [cx+w*.5*spow(Math.cos(a),power),h,cz+d*.5*spow(Math.sin(a),power)];
      }))));
    return mesh(g,geo,c,x,y,z);
  }
  const cloth=new Map();
  function woven(color,style){
    if(!cloth.has(color)){
      const n=128,raw=new Uint8Array(n*n*4);
      let seed=513;
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        seed=Math.imul(1664525,seed)+1013904223|0;
        const thread=style==='denim'?((x+y)%4===0?-.08:.012):(!((x|y)&7)?-.16:!(x%8)||!(y%8)?-.048:0);
        const fold=style==='denim'?.059*Math.sin(x*TAU/32+Math.cos(y*TAU/64)):.021*Math.cos((x-y)*TAU/16);
        const b=Math.min(255,Math.round(230*(1+thread+fold+.108*seed/2147483648)));
        raw.set([b,b,b,255],(y*n+x)*4);
      }
      const map=new T.DataTexture(raw,n,n,T.RGBAFormat);
      map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
      map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
      cloth.set(color,new T.MeshStandardMaterial({color,map,roughness:style==='denim'?.93:.71}));
    }
    return cloth.get(color);
  }
  const cream=0xeadfce,night=0x17212c,sole=0xe6e3dc,stitch=0xd3a664;
  // shell, shade, trousers, hair, skin, accent, shoe
  const looks=[
    [0xe56329,0xad401b,0x324c63,0x211b1c,0xdaa27e,0xdd8340,0x414554],
    [0x435653,0x263335,0x32323b,0x251e20,0xe8b599,0x807870,0xe0d9cf],
    [0x293340,0x191f2a,0x414248,0x201e29,0xc68458,0x88b7df,0x28303e],
    [0xaf393b,0x76252e,0xae9673,0x332726,0xeebe9a,0xffdbac,0x9b3b3b],
    [0x877559,0x625140,0x393b43,0x76716f,0xd49a77,0xded4b3,0x573e30],
    [0xa98141,0x7b5629,0x343743,0x2d2326,0xe5ab82,0xeee2cb,0xcccdcc],
    [0x44405b,0x292437,0x19283c,0x292122,0xe8b897,0xc5a5b9,0x403f5b]
  ];
  // A backwards fall in local metres. Pelvis, trunk pitch, two planted
  // heels and the supporting fingertips are animated in ground space.
  // t     hipY  hipZ  pitch   ankleZ (L,R)    handY  handZ  spread
  const fallKeys=[
    [0,   .916, .000, .00,    .012, .012,     .697,-.023, .08],
    [.13, .878, .117, .21,    .012, .019,     .913,-.177, .42],
    [.28, .780, .305, .46,    .012, .117,    1.044,-.035, .65],
    [.42, .588, .469, .69,    .006, .141,     .542, .407, .53],
    [.53, .358, .561, .89,   -.046, .107,     .085, .944, .34],
    [.59, .197, .606,1.04,   -.079, .073,     .013,1.171, .30],
    [.65, .116, .635,1.28,   -.094, .026,     .012,1.222, .39],
    [.74, .135, .651,1.36,   -.107,-.035,     .012,1.234, .44],
    [.90, .116, .655,1.23,   -.111,-.030,     .012,1.213, .40],
    [1.21,.116, .655,1.16,   -.111,-.021,     .012,1.207, .40],
    [1.52,.116, .655,1.18,   -.111,-.021,     .012,1.207, .40],
    [1.78,.116, .646, .99,   -.111, .036,     .012,1.207, .36],
    [2.08,.121, .605, .60,   -.062, .212,     .012,1.139, .29],
    [2.31,.141, .517, .22,    .011, .259,     .012, .849, .25],
    [2.51,.222, .410,-.25,    .028, .259,     .036, .456, .24],
    [2.69,.374, .260,-.57,    .028, .259,     .282,-.204, .30],
    [2.96,.624, .120,-.45,    .028, .259,     .513,-.305, .31],
    [3.19,.809, .051,-.28,    .028, .172,     .586,-.197, .21],
    [3.41,.907, .013,-.04,    .012, .012,     .674,-.044, .12],
    [3.60,.916, .000, .00,    .012, .012,     .697,-.023, .08]
  ];
  function fallValue(i,j,u){
    const a=fallKeys[i],b=fallKeys[i+1],p=fallKeys[i-1],q=fallKeys[i+2];
    const dt=b[0]-a[0],v=(b[j]-a[j])/dt;
    const slope=d=>v*d>0?2*v*d/(v+d):0;
    const m=p?slope((a[j]-p[j])/(a[0]-p[0])):0;
    const n=q?slope((q[j]-b[j])/(q[0]-b[0])):0;
    return a[j]+(b[j]-a[j])*u*u*(3-2*u)+dt*u*(1-u)*(m*(1-u)-n*u);
  }
  window.makePerson=function makePerson(variant=0){
    const k=(Math.abs(variant|0)%looks.length),hero=k===0;
    const [shell,dark,pants,hair,skinTone,trim,shoe]=looks[k];
    const coat=hero?woven(shell,'shell'):shell,denim=hero?woven(pants,'denim'):pants;
    const r=new T.Group(),hips=sub(r,0,.916,0),body=sub(hips),head=sub(body,0,.624,-.028);
    head.scale.set(.683,.84,.776);
    const fine=hero?24:10;
    const loose=k===3||k===6;
    r.name=hero?'旅行者':'行人'+k;
    const belt=loose?-.093:-.016;
    lathe(hips,0,0,0,[[-.078,.256,.176],[-.033,.326,.227],[.058,.319,.207]],denim);
    lathe(body,0,0,0,[[belt,.338,.229],[belt+.043,.386,.266],...(hero?[[.073,.369,.249],[.083,.374,.24]]:[]),
      [.15,.35,.238],[.326,.394,.268],[.435,.414,.244],[.486,.39,.215],[.515,.222,.175]],coat,.78,fine);
    lathe(body,0,0,0,[[belt-.004,.347,.235],[belt+.022,.38,.263]],dark);
    lathe(body,0,0,0,[[.49,.143,.135],[.654,.117,.116,-.011]],skinTone);
    lathe(body,0,0,-.003,[[.46,.285,.209],[.521,.247,.208],[.563,.216,.18]],dark);
    // Turned hood with a warm lining.
    if(hero||k===1||k===5){
      oval(body,0,.457,.101,.41,.164,.184,dark,fine);
      oval(body,0,.482,.104,.394,.139,.182,coat,fine);
      oval(body,0,.521,.105,.322,.079,.157,trim);
      oval(body,0,.546,.105,.257,.037,.111,dark);
    }
    rod(body,[0,belt+.02,-.135],[0,.489,-.132],.008,night,5);
    box(body,0,.409,-.143,.017,.052,.012,cream);
    if(hero){
      box(body,.095,.336,-.126,.069,.046,.014,cream);
      box(body,.095,.336,-.134,.043,.014,.005,dark);
      for(const s of [-1,1]){
        rod(body,[s*.129,.187,-.100],[s*.073,.078,-.129],.007,dark);
        rod(body,[s*.044,.489,-.114],[s*.048,.374,-.141],.0045,cream,5);
      }
    }
    // Broad forehead, tapered chin and a tousled silhouette.
    lathe(head,0,0,0,[[-.046,.094,.128,-.05],[-.029,.169,.181,-.039],[-.008,.206,.212,-.021],
      [.047,.238,.25,-.008],[.072,.232,.242,-.007],[.103,.242,.255,-.006],
      [.132,.244,.251,.001],[.199,.214,.206],[.22,.12,.162]],skinTone,.88,fine);
    const brow=0x53312e,eye=0x241e2c;
    for(const s of [-1,1]){
      oval(head,s*.119,.047,.003,.042,.075,.047,skinTone,8);
      oval(head,s*.048,.066,-.124,.034,.013,.012,hero?0xe0c7ac:eye,8);
      rod(head,[s*.026,.089,-.134],[s*.073,.093,-.115],.0058,brow);
      if(hero){
        oval(head,s*.046,.066,-.129,.016,.014,.007,eye,10);
        oval(head,s*.137,.049,.007,.006,.039,.032,0xb47451,8);
        rod(head,[s*.073,.093,-.115],[s*.084,.086,-.106],.0039,brow);
        rod(head,[s*.027,.073,-.131],[s*.069,.074,-.12],.0024,eye);
        oval(head,s*.043,.07,-.133,.004,.004,.003,sole,6);
      }
    }
    lathe(head,0,0,0,[[.019,.03,.021,-.132],[.028,.041,.035,-.141],[.076,.021,.017,-.132]],skinTone,.89,8);
    for(const s of [-1,1])rod(head,[0,-.004,-.131],[s*.029,-.002,-.125],.0036,0x924e40,6);
    lathe(head,0,0,0,[[.105,.27,.267,.014],[.146,.294,.29,.003],[.208,.256,.271,.016],
      [.246,.172,.175,.012],[.254,.096,.103]],hair,.8,fine);
    lathe(head,0,0,.06,[[loose?-.158:-.015,.201,.125],[.042,.249,.155],[.162,.278,.202]],hair);
    for(const s of [-1,1]){
      oval(head,s*.117,.111,-.039,.048,.124,.117,hair,8);
      oval(head,s*.058,.147,-.106,.178,.072,.077,hair,9).rotation.z=-.15*s;
    }
    if(hero){
      for(const [x,y,z,rx,rz] of [[-.07,.174,-.112,0,-.56],[.046,.184,-.102,0,-.31],
        [.097,.189,-.041,.2,.41],[-.036,.243,.002,.1,.36],[.038,.255,.04,.12,-.26],
        [.094,.175,.094,.42,-.62],[-.057,.143,.14,.23,-.47],[-.117,.172,.074,.11,.42]]){
        oval(head,x,y,z,.121,.048,.068,0x2b2322,12).rotation.set(rx,0,rz);
      }
      for(let j=-5;j<=5;j++){
        const x=j*.019,edge=Math.abs(j)*.008;
        oval(head,x,.089,.137-edge,.036,.159,.045,j%2?0x261e1c:0x231b1a,9).rotation.set(.29,.1,.18);
      }
      // Soft-shell daypack, shoulder webbing and a rolled map.
      for(const s of [-1,1]){
        rod(body,[s*.143,.455,-.115],[s*.124,.235,-.114],.023,night,7);
        rod(body,[s*.143,.457,-.091],[s*.141,.474,.152],.027,night,7);
        box(body,s*.138,.337,-.135,.041,.032,.015,0x82919c);
        rod(body,[s*.137,.389,.104],[s*.135,.16,.166],.018,night);
      }
      lathe(body,0,0,.17,[[.042,.257,.127],[.078,.336,.174],[.337,.341,.177],
        [.394,.308,.153],[.422,.235,.107]],night,.51,12);
      lathe(body,0,0,.217,[[.077,.239,.091],[.095,.286,.113],[.327,.279,.108],[.376,.236,.089]],woven(0x354354),.52,20);
      lathe(body,0,0,.235,[[.064,.258,.064],[.101,.29,.12],[.201,.28,.116],[.22,.251,.077]],woven(0x202d3d),.5,20);
      box(body,0,.193,.296,.226,.011,.01,0x82909b);
      box(body,.074,.175,.302,.017,.038,.011,stitch);
      box(body,0,.302,.276,.054,.054,.008,0xab6c39,0,PI/4);
      for(const s of [-1,1]){
        box(body,s*.01,.302,.281,.005,.019,.003,night);
        box(body,s*.106,.258,.269,.019,.114,.012,night);
        box(body,s*.106,.243,.277,.024,.025,.013,0x0e141b);
        box(body,s*.106,.243,.286,.018,.012,.008,0x657380);
        rod(body,[s*.127,.318,.254],[s*.086,.382,.235],.004,0x15191d);
        rod(body,[s*.129,.32,.251],[s*.13,.184,.263],.0045,0x101822);
        rod(body,[s*.117,.216,.274],[s*.127,.116,.283],.003,0x4b5663);
        box(body,s*.096,.129,.296,.035,.005,.006,0x88939b);
      }
      const map=G.cyl(body,-.17,.215,.201,.031,.032,.202,cream,10);
      map.rotation.z=.14;
      oval(body,-.159,.138,.195,.107,.161,.139,night);
      box(body,0,.088,.286,.20,.016,.008,trim);
    }else if(k===1||k===6){
      oval(head,0,.195,.142,.156,.149,.145,hair);
      oval(head,0,.231,.115,.143,.047,.119,trim);
    }else if(k===2||k===5){
      oval(head,0,.211,.003,.312,.132,.309,dark);
      oval(head,0,.167,-.127,.299,.026,.21,coat);
    }else if(k===4){
      for(const s of [-1,1])box(head,s*.057,.069,-.135,.086,.056,.018,0x263049,s*.13);
      box(head,0,.079,-.149,.046,.008,.01,night);
    }
    const legs=[],arms=[];
    for(const s of [-1,1]){
      const leg=sub(hips,s*.091),shin=sub(leg,0,-.416,0),foot=sub(shin,0,-.402,0);
      lathe(leg,0,0,0,[[-.45,.128,.123],[-.419,.142,.157],[-.352,.149,.161],
        ...(hero?[[-.297,.157,.166,-.007],[-.204,.175,.199,-.003]]:[]),[-.091,.175,.203],[.013,.156,.161]],denim,.78,hero?16:10);
      lathe(shin,0,0,0,[[-.355,.117,.122],...(hero?[[-.314,.139,.135,.004],[-.306,.129,.131,.008],[-.282,.133,.135,.012]]:[]),
        [-.166,.143,.154,.012],[-.052,.138,.147],[.027,.134,.128]],denim,.81,hero?16:10);
      lathe(shin,0,0,0,[[-.361,.12,.122],[-.322,.13,.134]],hero?0x2c4055:pants);
      lathe(foot,0,0,0,[[-.103,.142,.258,-.049],[-.069,.15,.273,-.051]],sole,.63);
      lathe(foot,0,0,0,[[-.074,.151,.264,-.051],[-.025,.148,.246,-.039],[.011,.131,.164,-.009],[.054,.121,.138]],shoe,.6);
      foot.scale.x=.86;
      if(hero){
        lathe(foot,0,0,0,[[-.102,.145,.263,-.052],[-.095,.147,.272,-.05]],0x252732,.61);
        oval(foot,0,-.049,-.137,.134,.054,.111,0x585960);
        box(foot,0,-.029,.078,.071,.025,.011,trim);
        for(let j=0;j<3;j++)rod(foot,[-.035,-.014+j*.011,-.137+j*.023],[.035,-.008+j*.011,-.123+j*.023],.0043,cream,6);
        rod(foot,[s*.062,-.06,-.114],[s*.07,-.02,.022],.0066,cream);
        rod(leg,[s*.084,-.09,.019],[s*.078,-.31,.02],.0021,0x776b58);
        lathe(leg,0,-.023,.087,[[-.103,.109,.023],[-.017,.119,.032]],0x2e4358,.55,8);
      }
      legs.push({s,leg,shin,foot});
      const arm=sub(body,s*.207,.427,0),elbow=sub(arm,0,-.269,0);
      arm.rotation.z=s*.095;elbow.rotation.z=-s*.053;
      lathe(arm,0,0,0,[[-.295,.117,.124],[-.209,.131,.143],[-.061,.148,.168],[.011,.143,.141],[.051,.096,.103],[.064,.054,.064]],coat,.88,hero?16:10);
      if(hero){
        lathe(arm,0,0,0,[[-.135,.145,.163],[-.125,.146,.165]],dark,.92,16);
        rod(arm,[s*.057,.02,.044],[s*.065,-.196,.025],.0034,dark);
        if(s<0)box(arm,s*.075,-.079,0,.008,.05,.051,night);
      }
      lathe(elbow,0,0,0,[[-.249,.103,.107],...(hero?[[-.218,.112,.122],[-.199,.123,.131,.004],[-.191,.117,.122]]:[]),
        [-.126,.132,.141],[-.024,.12,.134],[.018,.114,.118]],coat,.87,hero?16:10);
      lathe(elbow,0,0,0,[[-.258,.095,.095],[-.221,.112,.121]],dark);
      if(hero){
        lathe(elbow,0,0,0,[[-.332,.056,.084],[-.294,.061,.093],[-.264,.062,.064],[-.236,.073,.072]],skinTone);
        for(let j=0;j<4;j++){
          const z=-.032+j*.021,h=.062+.018*Math.sin(.4+j);
          oval(elbow,-s*.008,-.326-h*.29,z,.044,h,.027,skinTone,9);
        }
        oval(elbow,-s*.022,-.302,-.046,.031,.07,.032,skinTone,9).rotation.x=.27;
        if(s<0){
          lathe(elbow,0,0,0,[[-.281,.072,.08],[-.258,.073,.076]],night);
          G.cyl(elbow,-.036,-.268,.001,.021,.021,.009,0x292c33,12).rotation.z=PI/2;
        }
      }else{
        oval(elbow,0,-.308,-.006,.069,.148,.098,skinTone,8);
        oval(elbow,-s*.024,-.301,-.039,.034,.066,.032,skinTone,6);
      }
      arms.push({s,arm,elbow});
    }
    let fallen=false;
    if(!hero)r.fallPose=(t,side=1)=>{
      if(t<=0||t>=3.6){r.pose();return}
      fallen=true;
      let i=0;
      while(t>fallKeys[i+1][0])i++;
      const u=(t-fallKeys[i][0])/(fallKeys[i+1][0]-fallKeys[i][0]);
      const val=j=>fallValue(i,j,u);
      const smooth=(a,b)=>{const f=clamp((t-a)/(b-a),0,1);return f*f*(3-2*f)};
      const pulse=(a,b,d)=>smooth(a,b)*(1-smooth(b,d));
      const low=smooth(.51,.65)*(1-smooth(2.30,2.58)),sign=side<0?-1:1;
      const y=val(1),z=val(2),pitch=val(3);
      hips.position.set(0,y,z);
      body.position.y=(loose?.041:.012)*low;
      body.rotation.set(pitch,0,0);
      head.rotation.set(-pitch*.32-.15*pulse(.21,.72,1.11)-.16*pulse(1.50,2.02,2.58),
        sign*(.10*pulse(.12,.44,.84)-.24*pulse(.96,1.61,2.65)),sign*.07*low);
      for(const {s,leg,shin,foot} of legs){
        const lead=s===sign;
        const lift=lead?.046*pulse(.36,.72,1.06)+.041*pulse(2.02,2.18,2.38):
          .071*pulse(.09,.28,.48)+.084*pulse(.49,.73,1.05)+.068*pulse(1.69,1.98,2.27)+.083*pulse(2.97,3.23,3.43);
        const toe=(lead?.72:.44)*smooth(.40,.77)*(1-smooth(1.63,2.17));
        const drop=y-.103*Math.cos(toe)-.086*Math.sin(toe)-lift,fw=z-val(lead?4:5);
        const k=Math.acos(clamp((drop*drop+fw*fw-.416**2-.402**2)/(2*.416*.402),-1,1));
        const h=Math.atan2(fw,drop)+Math.atan2(.402*Math.sin(k),.416+.402*Math.cos(k));
        leg.rotation.x=h;shin.rotation.x=-k;foot.rotation.x=k-h+toe;
      }
      const shoulderY=y+body.position.y+.427*Math.cos(pitch),shoulderZ=z+.427*Math.sin(pitch);
      for(const {s,arm,elbow} of arms){
        const asym=sign*s*(pulse(.06,.28,.58)+.58*pulse(2.41,2.78,3.37));
        const spread=s*val(8),drop=(shoulderY-val(6)-.035*asym)/Math.cos(spread);
        const fw=shoulderZ-val(7)+.04*asym+.025*s*sign*low;
        const k=Math.acos(clamp((drop*drop+fw*fw-.269**2-.381**2)/(2*.269*.381),-1,1));
        const h=Math.atan2(fw,drop)-Math.atan2(.381*Math.sin(k),.269+.381*Math.cos(k));
        arm.rotation.set(-pitch,0,0);arm.rotateZ(spread);arm.rotateX(h);
        elbow.rotation.set(k,0,0);
      }
    };
    r.pose=(phase=0,strength=0,run=false,jump=false)=>{
      if(fallen){
        fallen=false;hips.position.z=0;
        for(const {s,arm,elbow} of arms){arm.rotation.y=0;elbow.rotation.z=-s*.053}
      }
      const a=clamp(strength,0,1),b=run?1:0;
      const swing=Math.cos(phase),activity=jump?0:a;
      const breathe=.003*Math.sin(phase*1.5)*(1-activity);
      hips.position.y=.916-activity*(.044+.052*b)*swing*swing+(jump?.015:0);
      body.position.y=breathe;
      body.rotation.set(-(run? .19:.055)*activity-(jump?.11:0),-swing*.14*activity,.027*activity*Math.sin(phase));
      head.rotation.x=-body.rotation.x*.8;
      head.rotation.y=-body.rotation.y*.78+.05*(1-a)*Math.sin(phase*.63);
      head.rotation.z=-body.rotation.z;
      // Analytic two-link gait: hold the planted foot level; fold the knee during swing.
      for(const {s,leg,shin,foot} of legs){
        const u=swing*s,transit=Math.max(0,-s*Math.sin(phase));
        const forward=(jump?s*.195:u*activity*(.247+.120*b))-.012;
        const lift=jump?(s>0?.208:.096):activity*(.114+.127*b)*transit*(1-.38*u);
        const drop=hips.position.y-.103-lift;
        const knee=Math.acos(clamp((drop*drop+forward*forward-.416**2-.402**2)/(2*.416*.402),-1,1));
        const thigh=Math.atan2(forward,drop)+Math.atan2(.402*Math.sin(knee),.416+.402*Math.cos(knee));
        leg.rotation.x=thigh;
        shin.rotation.x=-knee;
        foot.rotation.x=knee-thigh-(jump?.33:lift*(1.23+.53*b));
      }
      for(const {s,arm,elbow} of arms){
        const v=-s*swing*activity;
        arm.rotation.x=jump?(s>0?-.76:1.34):v*(.47+.31*b)-.146-.22*b*a;
        arm.rotation.z=s*(jump?.53:.104+.041*a);
        elbow.rotation.x=jump?.62:.31+.11*a+.69*b*a+.13*v;
      }
    };
    r.bones={hips,body,head,arms,legs};
    r.pose(0,0);
    return r;
  };

  const rubber=0x191b22,graphite=0x101722,steel=0x788187,chrome=0xd9e4e7;
  const finishes=new Map();
  function surface(c,finish='metal'){
    const key=finish+c;
    if(!finishes.has(key)){
      const m=finish==='paint'?
        new T.MeshPhysicalMaterial({color:c,roughness:.26,metalness:.42,clearcoat:1,clearcoatRoughness:.16}):
        new T.MeshStandardMaterial({color:c,roughness:finish==='glass'?.1:.29,metalness:finish==='glass'?.45:.7});
      if(finish==='glass')m.userData.glass=true;
      finishes.set(key,m);
    }
    return finishes.get(key);
  }
  // Parked, step-through electric mopeds. All parts are static and may be batched.
  window.makeScooter=function makeScooter(index=0){
    const i=Math.abs(index|0),fast=i%3===1,cargo=i%3===2;
    const m=new T.Group(),rim=surface(0xb8bec2),metal=surface(0x68717b);
    const c=surface([0xb62a24,0xe3e3da,0x524f60,0x5b8d9a,0x233a54][i%5],'paint');
    const seat=i%5===1?0x54342b:0x21232b;
    m.name='电动车';
    function bar(a,b,r=.014,col=metal){rod(m,a,b,r,col,5)}
    function shell(y,z,rows,col,n=8){lathe(m,0,y,z,rows,col,.68,n)}
    for(const z of [-.632,.62]){
      mesh(m,shape('moped-tire',()=>new T.TorusGeometry(.183,.046,6,16)),rubber,0,.229,z).rotation.y=PI/2;
      const hub=G.cyl(m,0,.229,z,.146,.146,.057,metal,14);
      hub.rotation.z=PI/2;
      G.cyl(m,0,.229,z,.099,.099,.067,graphite,10).rotation.z=PI/2;
      G.cyl(m,0,.229,z,.061,.061,.092,rim,8).rotation.z=PI/2;
      for(let j=0;j<5;j++){
        const a=j*PI/5;
        box(m,0,.229,z,.074,.26,.013,steel,0,0,a);
      }
    }
    box(m,0,.193,-.016,.331,.107,.709,graphite);
    box(m,0,.252,-.041,.333,.014,.652,rubber);
    shell(.23,.35,[[0,.25,.312,-.074],[.182,.34,.398,-.105],[.296,.397,.6,-.009],[.399,.382,.761,.045],[.45,.331,.652,.031]],c);
    shell(.662,.35,[[0,.314,.654,.027],[.052,.361,.728,.041],[.096,.327,.689,.056],[.123,.226,.53,.066]],seat);
    shell(.343,-.628,[[0,.148,.491],[.109,.168,.342],[.138,.116,.121]],c);
    shell(.196,-.387,[[0,.241,.19],[.167,.294,.193,-.078],[.354,.364,.164,-.17],[.564,.255,.159,-.123],[.613,.131,.124,-.116]],c);
    shell(.748,-.498,[[0,.102,.113],[.226,.111,.094,.061]],rubber,6);
    bar([0,.944,-.446],[0,1.024,-.416],.041,rim);
    shell(.966,-.447,[[0,.16,.105],[.068,.247,.205],[.123,.173,.138]],c);
    box(m,0,1.035,-.549,.159,.068,.014,0xf5efdd);
    box(m,0,.602,.769,.24,.072,.04,0x982214);
    box(m,0,.491,.763,.179,.094,.038,0xe5d9aa,0,0,-.14);
    for(const s of [-1,1]){
      bar([s*.068,.23,-.632],[s*.076,.59,-.487],.023,rim);
      bar([s*.071,.22,.62],[s*.108,.25,.234],.028,graphite);
      bar([s*.072,.214,.624],[s*.117,.59,.493],.023,metal);
      bar([s*.116,.183,.238],[s*.151,.014,.336]);
      bar([s*.078,1.028,-.445],[s*.31,1.035,-.376],.017,rim);
      bar([s*.217,1.035,-.4],[s*.337,1.035,-.368],.025,graphite);
      bar([s*.194,1.027,-.409],[s*.252,1.184,-.483],.007);
      box(m,s*.265,1.196,-.481,.114,.059,.031,rubber,s*.37);
      box(m,s*.269,1.196,-.464,.102,.049,.008,rim,s*.37);
      box(m,s*.13,.734,-.558,.04,.029,.052,0xf9a327);
      box(m,s*.167,.204,-.033,.009,.037,.52,c);
      bar([s*.148,.663,.555],[s*.13,.712,.81],.013,rim);
    }
    bar([-.133,.715,.811],[.133,.715,.811],.013,rim);
    if(!fast){
      // Slatted front cargo basket with its own mounting rails.
      box(m,0,.603,-.739,.307,.017,.225,graphite);
      for(const s of [-1,1]){
        box(m,0,.804,-.745+s*.133,.368,.023,.015,graphite);
        box(m,s*.179,.804,-.745,.018,.023,.271,graphite);
        box(m,s*.167,.701,-.746,.014,.202,.242,rubber,0,-s*.128);
      }
      for(let j=-3;j<=3;j++)box(m,j*.048,.704,-.864,.018,.202,.015,rubber,0,0,-.12);
      box(m,0,.692,-.866,.338,.013,.015,graphite);
    }
    if(cargo){
      box(m,0,.751,.751,.286,.097,.172,rubber);
      shell(.785,.664,[[0,.284,.262],[.143,.387,.417],[.167,.38,.414]],graphite);
      shell(.948,.664,[[0,.393,.422],[.057,.387,.407],[.116,.314,.31]],c);
      box(m,0,.965,.877,.26,.044,.013,0xcd2928);
    }else if(!fast){
      bar([0,.698,.799],[0,.872,.759],.026);
      box(m,0,.85,.742,.262,.103,.075,seat,0,0,-.11);
    }
    return m;
  };
  function makeWheel(root,s,z,hero){
    const holder=sub(root,s*.816,.347,z);
    const w=hero?sub(holder):holder;
    w.rotation.order='YXZ';
    const disc=(x,r,h,c,r2=r,n=hero?40:16)=>{
      const m=G.cyl(w,s*x,0,0,r,r2,h,c,n);
      m.rotation.z=-s*PI/2;return m;
    };
    if(hero){
      const alloy=surface(0xbec4c7),darkAlloy=surface(0x515864);
      const tire=shape('gt-tire',()=>{
        const profile=[[-.112,.24],[-.115,.289],[-.108,.319],[-.094,.339],
          [-.073,.347],[.073,.347],[.094,.339],[.108,.319],[.115,.289],[.112,.24]];
        const geometry=new T.LatheGeometry(profile.map(([h,r])=>new T.Vector2(r,h)),48);
        return geometry;
      });
      mesh(w,tire,rubber).rotation.z=-s*PI/2;
      const torus=(x,r,t,c)=>{
        const o=mesh(w,shape('rim'+r,()=>new T.TorusGeometry(r,t,6,40)),c,x*s);
        o.rotation.y=PI/2;
      };
      torus(.112,.295,.003,graphite);
      torus(.112,.246,.008,alloy);
      torus(.103,.226,.007,darkAlloy);
      disc(-.041,.242,.144,graphite);
      disc(.025,.186,.026,0x787576);
      disc(.041,.094,.018,darkAlloy);
      for(let j=0;j<20;j++){
        const a=j*TAU/20;
        box(w,s*.039,.163*Math.cos(a),.163*Math.sin(a),.004,.009,.009,graphite,0,0,a);
        if(j%2===0)box(w,s*.116,.271*Math.cos(a),.271*Math.sin(a),.002,.011,.026,0x272a32,0,0,a);
      }
      for(let j=0;j<5;j++){
        const a=j*TAU/5;
        for(const q of [-1,1]){
          const b=a+q*.162;
          box(w,s*.094,.142*Math.cos(b),.142*Math.sin(b),.036,.201,.035,darkAlloy,0,0,b+q*.076);
          box(w,s*.114,.139*Math.cos(b),.139*Math.sin(b),.006,.213,.018,alloy,0,0,b+q*.076);
        }
        box(w,s*.105,.084*Math.cos(a),.084*Math.sin(a),.023,.072,.049,darkAlloy,0,0,a);
        box(w,s*.132,.048*Math.cos(a),.048*Math.sin(a),.009,.013,.013,alloy,0,0,a);
      }
      disc(.111,.065,.04,darkAlloy,.073,20);
      disc(.132,.032,.007,alloy,.032,16);
      disc(.137,.025,.006,graphite,.025,16);
      box(w,s*.142,0,0,.003,.007,.032,chrome);
      box(holder,s*.058,.015,z<0?.174:-.174,.033,.144,.072,0xbe391e,0,0,.15);
      return {wheel:w,holder};
    }
    disc(0,.347,.166,rubber);
    for(const f of [-1,1])disc(f*.098,.318,.034,rubber,.347).rotation.z*=(f);
    disc(.115,.27,.01,0x101521);
    disc(.12,.25,.012,steel);
    disc(.127,.225,.009,graphite);
    const n=7;
    for(let j=0;j<n;j++){
      const a=j*TAU/n,cy=Math.cos(a),cz=Math.sin(a);
      box(w,s*.134,.134*cy,.134*cz,.014,.198,.035,chrome,0,0,a+.115*s);
    }
    disc(.144,.073,.019,steel);
    disc(.156,.044,.01,graphite);
    return {wheel:w,holder};
  }
  // Mirrored transverse sections, starting at the passenger side sill.
  function cross(z,half){
    return half.concat(half.slice().reverse().map(([x,y])=>[-x,y])).map(([x,y])=>[x,y,z]);
  }
  const fender=z=>.907+.031*Math.exp(-((Math.abs(z)-1.34)**2)/.125)-.12*(Math.max(0,Math.abs(z)-1.72)/.39)**2.6;
  const deck=z=>.918+.028*z-.39*Math.max(0,-z-1.75)**2-.18*Math.max(0,z-1.88)**2;
  function fascia(g,x,y,z,w,h,d,c,r=.024){
    // Beveled end panels for the lamp housings, valances and trunk trim.
    const key='fascia'+[w,h,d,r].join('/');
    const geo=shape(key,()=>skin([[-.5,.845],[-.33,1],[.33,1],[.5,.845]].map(([a,b])=>{
      const half=[];
      for(const side of [-1,1])for(let j=0;j<=2;j++){
        const t=(side<0?j-2:j)*PI/4;
        half.push([w/2-r+r*b*Math.cos(t),side*(h/2-r)+r*b*Math.sin(t)]);
      }
      return cross(a*d,half);
    }),true));
    return mesh(g,geo,c,x,y,z);
  }
  function coachwork(hero){
    const zs=[-2.11,-2.07,-1.98,-1.82,-.86,-.4,0,.4,.86,1.82,1.98,2.07,2.11];
    for(const hub of [-1.34,1.34]){
      zs.push(hub-.409,hub+.409);
      const n=hero?30:12;
      for(let i=0;i<=n;i++)zs.push(hub+.392*Math.cos(PI*i/n));
    }
    if(hero)zs.push(-2.108,-2.095,-2.025,-1.932,-1.875,-.686,-.577,-.141,.141,.577,.686,1.875,1.932,2.025,2.095,2.108);
    return skin(zs.sort((a,b)=>a-b).map(z=>{
      const h=deck(z),w=fender(z),d=Math.abs(Math.abs(z)-1.34);
      const floor=d>.393?.226:.347+Math.sqrt(Math.max(0,.392**2-d*d));
      if(hero){
        const t=h-floor;
        const contour=Math.min(1,t/.34);
        const arch=Math.exp(-((Math.abs(z)-1.34)**2)/.22);
        return cross(z,[
          [w-.131,floor],[w-.042,floor+.008],[w-.015,floor+.015],[w-.009,floor+.032],
          [w-.018*contour,floor+t*.338],[w-.006*contour,floor+t*.64],
          [w,floor+t*.766],[w-.002,floor+t*.782],[w-.006,floor+t*.838],
          [w-.018,floor+t*.906],[w-.044,h-.024],[w-.073,h-.005+arch*.009],
          [w-.132,h+.019*arch],[w-.183,h+.012*arch],[w*.64,h-.004],
          [w*.59,h-.002],[w*.35,h+.007],[.1,h+.009]
        ]);
      }
      return cross(z,[
        [w-.083,floor],[w-.022,floor+.012],[w,floor+.048],
        [w,h-.093],[w-.027,h-.048],[w-.093,h-.021],[w*.59,h],[.16,h+.009]
      ]);
    }),true);
  }
  window.makeCar=function makeCar(color=0x16aab0,variant=0){
    const k=Math.abs(variant|0)%4,hero=k===0,cab=k===2,wagon=k===3;
    const car=new T.Group(),wheels=[];
    car.name=['云驰 GT','城市轿车','宣化出租车','旅行车'][k];
    const base=cab?0xe9ab24:color;
    const paint=hero?surface(base,'paint'):base;
    const shade=new T.Color(base).multiplyScalar(.43).getHex();
    const glass=hero?surface(0x172638,'glass'):0x263949;
    const trim=hero?surface(0xb1b8bd):steel;
    const carbon=hero?surface(0x30343a):graphite;
    const brake=new T.MeshBasicMaterial({color:0xe32f35});
    const light=(x,y,z,w,h,d)=>{
      const m=box(car,x,y,z,w,h,d,brake);m.userData.dynamic=true;return m;
    };
    mesh(car,shape('body'+hero,()=>coachwork(hero)),paint);
    box(car,0,.338,0,1.41,.329,4.08,graphite);
    const yTop=hero?1.323:wagon?1.528:1.48;
    const a=hero?-.263:-.432,b=hero?.539:wagon?1.272:.781,end=wagon?1.841:1.549;
    const zStart=hero?-1.027:-1.085;
    // Compound-curved smoked glass, painted roof and slim pillars.
    const profile=hero?[
      [zStart,.896,.757],[zStart+.066,.947,.747],[a,1.297,.647],[-.156,1.317,.637],
      [.016,1.329,.634],[.201,1.328,.635],[.384,1.317,.641],[b,1.295,.649],
      [end-.099,1.027,.748],[end,.971,.761]
    ]:[
      [zStart,.915,.763],[zStart+.079,.98,.75],[a,yTop-.035,.651],
      [a+.17,yTop,.645],[b-.16,yTop,.645],[b,yTop-.024,.658],
      [end-.084,1.022,.75],[end,.981,.752]
    ];
    mesh(car,shape('cabin'+k,()=>skin(profile.map(([z,h,w])=>cross(z,[
      [.794,deck(z)-.055],[.807,deck(z)],[w+.028,h-.035],[w,h-.009],[w-.09,h+.007],[.204,h+.019]
    ])),true)),glass);
    mesh(car,shape('roof'+k,()=>skin(profile.slice(2,-2).map(([z,h,w])=>cross(z,[
      [w+.009,h-.029],[w+.015,h-.006],[w-.022,h+.013],[w-.17,h+.035],[.239,h+.048]
    ])),true)),paint);
    if(cab){
      lathe(car,0,yTop+.03,-.06,[[0,.58,.201],[.041,.548,.184],[.184,.417,.136]],cream,.46,12);
      G.sign(car,'出 租',0,yTop+.142,.033,.36,.103,'#1a5239','#fff8cf');
      G.sign(car,'出 租',0,yTop+.142,-.153,.36,.103,'#1a5239','#fff8cf',PI);
    }
    if(hero){
      for(let s of [-1,1]){
        // Recessed shut lines, pressed bonnet edges, windshield wipers and heated glass.
        let last;
        for(const z of [-2.095,-2,-1.901,-1.802,-1.48,zStart]){
          const p=[s*(.499+.07*(z-zStart)),deck(z)+.0025,z];
          if(last)rod(car,last,p,.0046,shade,6);
          last=p;
        }
        rod(car,[s*.58,.97,-.908],[s*.21,.97,-.899],.009,graphite);
        rod(car,[s*.61,.921,-.972],[s*.37,.97,-.898],.008,graphite);
        rod(car,[s*.663,1.283,b],[s*.752,.933,1.024],.026,carbon);
        rod(car,[s*.791,.912,1.024],[s*.808,.958,end],.018,shade);
      }
      for(let j=0;j<7;j++){
        const q=.18+j*.104;
        const z=b+(end-.099-b)*q,y=1.316-.268*q;
        rod(car,[-.505,y,z],[.505,y,z],.0028,0x343332,4);
      }
      lathe(car,0,1.356,.319,[[0,.052,.139],[.048,.036,.082,.028],[.069,.014,.026,.045]],paint,.84,10);
    }
    for(const s of [-1,1]){
      for(const z of [-1.34,1.34]){
        wheels.push({front:z<0,...makeWheel(car,s,z,hero)});
        let last;
        const seg=hero?21:12;
        for(let i=0;i<=seg;i++){
          const t=i*PI/seg,Z=z+.392*Math.cos(t);
          const p=[s*(fender(Z)-(hero?.012:.004)),.368+.392*Math.sin(t),Z];
          if(last)rod(car,last,p,hero?.012:.019,graphite,6);
          last=p;
        }
      }
      box(car,s*.878,.229,0,.085,.08,1.901,carbon);
      box(car,s*.908,.237,0,.025,.018,1.817,hero?trim:shade);
      rod(car,[s*.808,.91,zStart],[s*.662,yTop-.041,a],.031,paint);
      rod(car,[s*.659,yTop-.05,b],[s*.803,.958,end],wagon?.063:.042,paint);
      rod(car,[s*.817,.897,zStart],[s*.819,.968,end],hero?.011:.022,hero?carbon:graphite);
      const pillar=hero?.383:.208;
      rod(car,[s*.813,.926,pillar],[s*.661,yTop-.033,pillar-.036],hero?.032:.044,graphite);
      if(!hero)rod(car,[s*.908,.333,pillar],[s*.909,.831,pillar],.006,shade,5);
      for(const z of hero?[pillar-.16]:[pillar-.16,.805]){
        box(car,s*(fender(z)+.001),.734,z,.01,.03,.154,shade);
        box(car,s*(fender(z)+.009),.741,z,.012,.017,.129,trim);
      }
      if(cab)box(car,s*.907,.501,0,.019,.144,1.806,0x277866);
      if(wagon)rod(car,[s*.56,yTop+.041,a+.099],[s*.56,yTop+.041,b-.083],.021,steel);
      rod(car,[s*.797,.954,-.645],[s*.942,1.019,-.594],.028,graphite);
      oval(car,s*.967,1.048,-.591,.235,.115,.161,paint,hero?18:10);
      oval(car,s*.974,1.05,-.547,.188,.082,.086,hero?glass:chrome);
      if(hero){
        rod(car,[s*1.039,1.044,-.638],[s*1.083,1.043,-.604],.007,cream);
        rod(car,[s*.946,1.009,-.598],[s*1.037,1.022,-.57],.024,carbon);
        for(let j=0;j<3;j++)box(car,s*(.907-j*.003),.606,-.787+.059*j,.008,.117,.023,carbon,0,0,-.23);
        let last;
        for(const [z,h,o] of [[-.598,.891,.074],[-.571,.823,.018],[-.569,.751,0],[-.544,.68,.005],
          [-.529,.41,.018],[-.496,.301,.012],[-.434,.283,.012],[.363,.28,.012],[.416,.322,.014],
          [.481,.503,.015],[.509,.637,.006],[.511,.751,0],[.48,.823,.014],[.431,.923,.08]]){
          const p=[s*(fender(z)-o),h,z];
          if(last)rod(car,last,p,.0042,shade,5);
          last=p;
        }
        if(s>0)mesh(car,shape('tank',()=>new T.TorusGeometry(.067,.0045,5,21)),shade,.935,.712,1.15).rotation.y=PI/2;
        box(car,s*.542,1.009,1.975,.042,.089,.098,carbon,0,0,.21);
      }
    }
    if(hero){
      const led=new T.MeshBasicMaterial({color:0xe5faff});
      const tail=new T.MeshBasicMaterial({color:0xa81423});
      fascia(car,0,1.055,1.962,1.648,.038,.133,carbon,.016).rotation.x=-.126;
      fascia(car,0,1.069,2.018,1.657,.018,.047,paint,.008);
      // The bumper skins overlap the tapered ends of the body shell.
      for(const s of [-1,1]){
        fascia(car,0,.356,2.063*s,1.672,.314,.154,paint,.097);
        fascia(car,0,.222,2.081*s,1.718,.078,.186,carbon,.035);
        fascia(car,0,.416,2.115*s,.527,.189,.081,graphite,.035);
        G.sign(car,'冀G·XH001',0,.418,2.158*s,.443,.14,'#f6fbff','#1050ac',s<0?PI:0);
        for(const dx of [-.204,.204]){
          G.cyl(car,dx,.477,2.162*s,.006,.006,.009,trim,8).rotation.x=PI/2;
        }
      }
      fascia(car,0,.571,-2.092,1.587,.243,.107,carbon,.076);
      fascia(car,0,.577,-2.134,.818,.171,.038,graphite,.052);
      for(let j=0;j<5;j++)box(car,0,.516+j*.031,-2.156,.702,.007,.011,carbon);
      for(let j=-4;j<=4;j++)box(car,j*.071,.579,-2.154,.007,.122,.008,0x1a1c23);
      fascia(car,0,.701,2.097,1.57,.197,.074,carbon,.069);
      fascia(car,0,.704,2.128,1.529,.145,.036,0x271921,.054);
      fascia(car,0,.733,2.147,1.371,.013,.006,tail,.006);
      fascia(car,0,.681,2.147,1.382,.011,.006,tail,.005);
      fascia(car,0,.29,2.12,1.481,.122,.064,graphite,.041);
      for(let j=-3;j<=3;j++)box(car,j*.112,.248,2.127,.017,.117,.087,carbon,0,0,-.27);
      for(const s of [-1,1]){
        const x=s*.565;
        fascia(car,x,.572,-2.128,.377,.193,.049,graphite,.08);
        for(const dx of [-.082,.082]){
          const X=x+dx;
          G.cyl(car,X,.576,-2.155,.072,.072,.012,trim,24).rotation.x=PI/2;
          G.cyl(car,X,.576,-2.16,.061,.061,.013,0x223247,24).rotation.x=PI/2;
          mesh(car,shape('ledring',()=>new T.TorusGeometry(.053,.006,6,28)),led,X,.576,-2.168);
          G.cyl(car,X,.576,-2.168,.033,.033,.009,0x577e91,16).rotation.x=PI/2;
          G.cyl(car,X,.576,-2.173,.021,.021,.004,led,16).rotation.x=PI/2;
        }
        fascia(car,x,.364,-2.136,.376,.133,.036,graphite,.046);
        for(let j=0;j<3;j++)box(car,x,.326+j*.031,-2.154,.286,.012,.015,carbon);
        fascia(car,x,.406,-2.162,.226,.013,.013,led,.005);
        fascia(car,s*.734,.574,-2.149,.022,.071,.019,0xeaa037,.01);
        for(let j=0;j<3;j++){
          const u=s*(.445+.099*j);
          fascia(car,u,.709,2.149,.062,.108,.011,0x7d1221,.016).rotation.z=s*.227;
          box(car,u,.704,2.154,.015,.076,.008,tail,0,s*.227);
        }
        light(s*.55,.727,2.156,.291,.026,.013);
        fascia(car,s*.603,.47,2.14,.189,.021,.018,0x891922,.009);
        for(const dx of [-.063,.063]){
          G.cyl(car,x+dx,.267,2.139,.057,.057,.063,trim,24).rotation.x=PI/2;
          G.cyl(car,x+dx,.267,2.165,.046,.046,.019,graphite,24).rotation.x=PI/2;
        }
        box(car,s*.021,.706,2.158,.048,.012,.009,trim,0,s*.44);
        box(car,s*.021,.579,-2.164,.048,.012,.009,trim,0,s*.44);
        box(car,s*.256,.875,2.108,.149,.006,.013,trim);
      }
    }else{
      // Everyday traffic uses a lighter set of lights and trim.
      for(const s of [-1,1]){
        box(car,0,.276,2.095*s,1.611,.096,.151,graphite);
        box(car,0,.352,2.105*s,1.576,.042,.108,shade);
        box(car,0,.429,2.112*s,.489,.178,.073,graphite);
        G.sign(car,['','冀G·K3082','冀G·T1268','冀G·W6027'][k],0,.429,2.15*s,.454,.144,'#f6fbff','#1152ab',s<0?PI:0);
      }
      box(car,0,.594,-2.112,1.568,.243,.051,graphite);
      for(let j=0;j<4;j++)box(car,0,.517+j*.044,-2.141,.743,.014,.014,steel);
      box(car,0,.691,2.109,1.587,.22,.056,graphite);
      box(car,0,.696,2.141,1.544,.029,.021,0x97172c);
      for(const s of [-1,1]){
        const x=s*.571;
        box(car,x,.607,-2.14,.314,.127,.037,0xfff8da);
        box(car,x,.684,2.142,.332,.141,.027,0xa3212d);
        box(car,s*.751,.593,-2.142,.042,.114,.033,0xffaa23);
        box(car,s*.75,.686,2.142,.047,.117,.032,0xff971b);
        light(s*.546,.702,2.159,.326,.063,.013);
        box(car,s*.624,.439,-2.119,.214,.061,.043,graphite);
        box(car,s*.625,.442,-2.144,.149,.026,.017,cream);
        box(car,s*.033,.693,2.158,.081,.027,.016,chrome,0,s*.46);
      }
    }
    light(0,1.014,end-.021,.44,.023,.051);
    car.drive=(wheelRotationInRadians=0,steerInRadians=0,braking=false)=>{
      for(const {front,wheel,holder} of wheels){
        wheel.rotation.x=-wheelRotationInRadians;
        holder.rotation.y=front?steerInRadians:0;
      }
      brake.color.setHex(braking?0xff6052:0xd81829);
      if(braking)brake.color.multiplyScalar(2.47);
    };
    car.drive();
    return car;
  };
})();
