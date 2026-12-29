'use strict'
// Real-browser acceptance for the priority old-city districts:
// 炸子市街, 炸子市街小学, 镇朔楼, 清远楼, gate side arms + redistributed path crowd.
// Run: NODE_PATH=tests/support node tests/districts.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let passed=0;const ok=s=>{passed++;console.log('PASS '+s)}
;(async()=>{
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-gpu']})
 try{
  // instrument the built file so the same test can also use the real in-game camera pose (poseMe)
  let built=fs.readFileSync(path.resolve(__dirname,'..','宣化漫游3D.html'),'utf8')
  const A='ui=makeUI(game,w,scene,camera,renderer)',B='return {p,car,active,keys'
  assert(built.includes(A)&&built.includes(B),'instrument anchors missing in built HTML')
  built=built.replace(A,'window.test={game,w,scene,camera,renderer};ui=makeUI(game,w,scene,camera,renderer)').replace(B,'window.poseMe=pose;'+B)
  const inst=path.resolve(__dirname,'..','build','districts-instrumented.html');fs.mkdirSync(path.dirname(inst),{recursive:true});fs.writeFileSync(inst,built)
  const url=pathToFileURL(inst).href
  const page=await browser.newPage({viewport:{width:1280,height:720}});page.setDefaultTimeout(25000)
  const errs=[],bad=[];page.on('pageerror',e=>{errs.push(String(e));console.log('PAGEERROR',e.message)});page.on('request',r=>{const u=r.url();if(!u.startsWith('file:')&&!u.startsWith('data:')&&!u.startsWith('blob:'))bad.push(u)})
  await page.goto(url);await page.waitForFunction(()=>window.test&&document.getElementById('loading').hidden,null,{timeout:30000});await sleep(350)

  const info=await page.evaluate(()=>{
   const {w,game:g}=test,C=XuanhuaCity,D=w.districts
   const count=(a,k)=>a.reduce((o,x)=>{const v=typeof k==='function'?k(x):x[k];o[v]=(o[v]||0)+1;return o},{})
   return {d:{buildings:D.buildings,rows:D.rows,sw:D.sidewalkMeshes,zones:D.zones,invalid:D.invalid,paths:D.paths.length,pathZones:count(D.paths,'zone'),idle:D.idleByZone,props:D.props,variants:D.variants,variantZones:D.variantZones,lod:D.lodBuildings,pathInfo:D.paths.map(p=>({z:p.zone,n:p.name,l:p.len}))},
    seedN:w.crowdSeeds.length,pedN:g.peds.length,seedZones:count(w.crowdSeeds,'zone'),pedZones:count(g.peds,'zone'),pathSeeds:w.crowdSeeds.filter(v=>v.path).length,idleSeeds:w.crowdSeeds.filter(v=>v.idle).length,
    peds:{path:g.peds.filter(a=>a.path).length,idle:g.peds.filter(a=>a.idle).length},
    counts:{walls:w.walls.length,cells:w.cells.length,infill:w.walls.filter(b=>b.type==='infill').length},race:g.race.length}
  })
  assert.equal(errs.length,0);assert.deepEqual(bad,[])
  assert.deepEqual(info.d.invalid,[],'district path build invalids: '+JSON.stringify(info.d.invalid))
  assert(info.d.buildings>=120,'new infill buildings: '+info.d.buildings);assert(info.d.rows>=18);assert(info.d.sw>=16)
  assert(info.d.zones.street>=35&&info.d.zones.zhazi>=30&&info.d.zones.school>=12&&info.d.zones.drum>=15&&info.d.zones.bell>=20,'zone infill '+JSON.stringify(info.d.zones))
  assert(info.counts.infill>=120,'infill colliders '+info.counts.infill)
  assert.equal(info.seedN,156);assert.equal(info.pedN,156);assert.equal(info.peds.path,info.pathSeeds);assert.equal(info.peds.idle,info.idleSeeds)
  assert.deepEqual(info.seedZones,{street:92,zhazi:26,school:12,drum:14,bell:12},'desktop zone redistribution '+JSON.stringify(info.seedZones));assert.deepEqual(info.pedZones,info.seedZones)
  assert(info.pathSeeds>=50&&info.idleSeeds>=30,'path/idle seed mix '+info.pathSeeds+'/'+info.idleSeeds)
  assert(info.d.pathZones.street>=6&&info.d.pathZones.zhazi>=5&&info.d.pathZones.school>=3&&info.d.pathZones.drum>=6&&info.d.pathZones.bell>=4,'path zones '+JSON.stringify(info.d.pathZones))
  assert(info.d.props&&info.d.props.lamps>=10&&info.d.props.bins>=5&&info.d.props.beds>=6,'street furniture '+JSON.stringify(info.d.props))
  {const zv=info.d.variantZones.zhazi||{};for(const v of [0,1,2,3,4])assert(zv[v]>0,'zhazi facade variant '+v+' missing: '+JSON.stringify(info.d.variantZones));assert(info.d.lod>=10,'school-side low-LOD buildings '+info.d.lod);assert(info.d.props.trees>=8,'school-side trees '+info.d.props.trees)}
  assert.equal(info.race,11)
  console.log('DISTRICT INFO',JSON.stringify({d:info.d.zones,paths:info.d.pathZones,idle:info.d.idle,props:info.d.props,variants:info.d.variants,variantZones:info.d.variantZones,lod:info.d.lod,seeds:info.seedZones,pathSeeds:info.pathSeeds,idleSeeds:info.idleSeeds,infill:info.counts.infill,walls:info.counts.walls,cells:info.counts.cells}))
  ok('infill: '+info.d.buildings+' buildings / '+info.d.rows+' batched rows / '+info.d.sw+' sidewalk+curb meshes / '+info.counts.infill+' infill colliders; valid paths '+info.d.paths+' (no invalid)')
  ok('crowd redistribution: '+(info.seedN)+' total = street '+info.seedZones.street+' + zhazi '+info.seedZones.zhazi+' + school '+info.seedZones.school+' + drum '+info.seedZones.drum+' + bell '+info.seedZones.bell+'; '+info.pathSeeds+' path walkers + '+info.idleSeeds+' idle')
  ok('refined facades + street furniture: '+info.d.buildings+' detailed low-rise (old flat zhazi frontage replaced, no new district), '+JSON.stringify(info.d.props)+' shared-material lamps/bins/flowerbeds')

  // --- path details: on-road-side coverage, clearance, no race/bike/anchor blocking ---
  const cov=await page.evaluate(()=>{
   const {w,game:g}=test,C=XuanhuaCity,D=w.districts,N=g.npcBikes
   const out={zones:{},bad:[],minRace:99,minBike:99,anchorBad:[],streetGap:0,schoolIdleNear:0,bellIdleNear:0,drumIdleNear:0}
   const zoneStats={}
   for(const p of D.paths){
    let zs=zoneStats[p.zone]||(zoneStats[p.zone]={len:0,minX:99,maxX:-99,minZ:99,maxZ:-99,n:0})
    zs.len+=p.len;zs.n++
    for(const q of p.pts){zs.minX=Math.min(zs.minX,q.x);zs.maxX=Math.max(zs.maxX,q.x);zs.minZ=Math.min(zs.minZ,q.z);zs.maxZ=Math.max(zs.maxZ,q.z)}
    // resample every 1m for wall/road-side checks
    for(let i=1;i<p.pts.length;i++){const a=p.pts[i-1],b=p.pts[i],l=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(l/1));for(let k=0;k<=n;k++){const t=k/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
      const hit=w.wallHit(x,z,.405);if(hit&&out.bad.length<10)out.bad.push(['wall',p.name,+x.toFixed(1),+z.toFixed(1),hit.type])
      let rd=99;for(const e of C.edges){const rw=C.roads[e.wi];if(!rw)continue;rd=Math.min(rd,C.segNearest(x,z,e.ax,e.az,e.bx,e.bz).d-rw.width/2)}
      if(rd<.42&&out.bad.length<10)out.bad.push(['road',p.name,+x.toFixed(1),+z.toFixed(1),+rd.toFixed(2)])
      for(let j=0;j<g.race.length-1;j++){const ra=g.race[j],rb=g.race[j+1],dx=rb.x-ra.x,dz=rb.z-ra.z,l2=dx*dx+dz*dz||1,tt=Math.max(0,Math.min(1,((x-ra.x)*dx+(z-ra.z)*dz)/l2));out.minRace=Math.min(out.minRace,Math.hypot(x-(ra.x+dx*tt),z-(ra.z+dz*tt)))}
      for(let bz=N.LO;bz<=N.HI;bz+=2)for(const side of [-1,1])out.minBike=Math.min(out.minBike,Math.hypot(x-(w.core.corridorX(bz)+side*N.LANE),z-bz))
    }}
   }
   const toBox=zs=>({len:+zs.len.toFixed(1),n:zs.n,x:+(zs.maxX-zs.minX).toFixed(1),z:+(zs.maxZ-zs.minZ).toFixed(1)})
   out.zones=Object.fromEntries(Object.entries(zoneStats).map(([k,v])=>[k,toBox(v)]))
   for(const a of g.shop.anchors){for(const p of D.paths)for(const q of p.pts)if(Math.hypot(q.x-a.x,q.z-a.z)<a.radius+.4)out.anchorBad.push([a.type,p.name]);if(N.blocked(a.x,a.z,.38))out.anchorBad.push([a.type,'vehicleAtAnchor'])}
   for(const a of g.peds){const d=Math.hypot(a.m.position.x-291.96,a.m.position.z-556.5);if(a.zone==='school'&&a.idle&&d<20)out.schoolIdleNear++;const db=Math.hypot(a.m.position.x-426.3,a.m.position.z-130.8);if(a.zone==='bell'&&a.idle&&db<50)out.bellIdleNear++;const dd=Math.hypot(a.m.position.x-420.8,a.m.position.z-245.5);if(a.zone==='drum'&&a.idle&&dd<100)out.drumIdleNear++}
   out.minRace=+out.minRace.toFixed(2);out.minBike=+out.minBike.toFixed(2)
   return out
  })
  assert.deepEqual(cov.bad,[],'district path clearance: '+JSON.stringify(cov.bad));assert(cov.minRace>=3,'path too close to 11-point race line: '+cov.minRace);assert(cov.minBike>=1.2,'new path enters NPC e-bike lane: '+cov.minBike);assert.deepEqual(cov.anchorBad,[])
  assert(cov.zones.zhazi.x>=120,'zhazi path x coverage '+cov.zones.zhazi.x);assert(cov.zones.zhazi.len>=100);assert(cov.zones.school.len>=20);assert(cov.zones.drum.len>=80);assert(cov.zones.bell.len>=100)
  assert(cov.schoolIdleNear>=2,'school entrance idle residents: '+cov.schoolIdleNear);assert(cov.drumIdleNear>=1&&cov.bellIdleNear>=2,'tower idle visitors '+JSON.stringify([cov.drumIdleNear,cov.bellIdleNear]))
  ok('district paths by zone: '+JSON.stringify(cov.zones)+'; path-wall/road bad 0; min race clearance '+cov.minRace+' m; min distance to NPC bike lane '+cov.minBike+' m; shopping anchors clear; school idle '+cov.schoolIdleNear+', tower idle '+cov.drumIdleNear+'/'+cov.bellIdleNear)

  // --- priority road centres: no new wall intrusion; road ribbon present (raycast) ---
  const roads=await page.evaluate(()=>{
   const {w}=test,C=XuanhuaCity,T=THREE
   const ids=new Set([401948442,401948450,401948444,1160853760,704182464,262730865,569315233,205935790,426235551])
   const inZone=(id,e)=>{const mx=(e.ax+e.bx)/2,mz=(e.az+e.bz)/2
    if(id===401948442)return mx>60&&mx<392;if(id===401948450)return mz>438&&mz<700;if(id===401948444)return mx>178&&mx<390
    if(id===1160853760)return mx>68&&mx<382;if(id===704182464)return mx>438&&mx<580;if(id===262730865)return (mx>332&&mx<398)||(mx>448&&mx<535)
    if(id===569315233)return mz>300&&mz<430;if(id===205935790)return mz>150&&mz<206;if(id===426235551)return mx>440&&mx<584;return false}
   const roadMeshes=w.cells.filter(c=>c.g.material?.name==='OSM road');for(const c of roadMeshes)c.g.visible=true
   const rm=roadMeshes.map(c=>c.g),ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));let n=0,miss=0,blocked=0,bad=[];const hitIds={}
   for(const e of C.edges){const rw=C.roads[e.wi];if(!rw||e.virtual||!ids.has(rw.id)||!inZone(rw.id,e))continue
    const k=Math.max(1,Math.ceil(e.len/1.6));for(let i=0;i<=k;i++){const t=i/k,x=e.ax+(e.bx-e.ax)*t,z=e.az+(e.bz-e.az)*t;n++;ray.ray.origin.set(x,1,z);if(!ray.intersectObjects(rm,false).length){miss++;if(bad.length<8)bad.push(['gap',rw.id,+x.toFixed(1),+z.toFixed(1)])}
     const h=w.wallHit(x,z,.5);if(h){blocked++;if(bad.length<8)bad.push(['blocked',rw.id,+x.toFixed(1),+z.toFixed(1),h.type])}hitIds[rw.id]=(hitIds[rw.id]||0)+1}}
   // infill centre clearance from every road
   let infMin=99;for(const b of w.walls.filter(b=>b.type==='infill')){let d=99;for(const e of C.edges){const rw=C.roads[e.wi];if(!rw)continue;d=Math.min(d,C.segNearest(b.x,b.z,e.ax,e.az,e.bx,e.bz).d-rw.width/2)}infMin=Math.min(infMin,d)}
   return {n,miss,blocked,bad,hitIds,infMin:+infMin.toFixed(2)}
  })
  assert(roads.n>500,'priority road samples '+roads.n);assert.equal(roads.miss,0,'road ribbon gaps: '+JSON.stringify(roads.bad));assert.equal(roads.blocked,0,'wall intrudes on priority road: '+JSON.stringify(roads.bad));assert(roads.infMin>2.4,'infill close to road centre: '+roads.infMin)
  ok('priority road centres: '+roads.n+' samples over '+Object.keys(roads.hitIds).length+' roads → road-ribbon gaps '+roads.miss+', wall intrusions '+roads.blocked+'; new infill centre clearance ≥ '+roads.infMin+' m from carriageway')

  // --- real road-graph continuity from the south gate to school / drum / bell ---
  const reach=await page.evaluate(()=>{
   const {w}=test,C=XuanhuaCity;const from={x:C.L.gate.x,z:C.L.gate.z},out={}
   const add=(name,goal,extra)=>{const sp=C.shortestPath(from,goal);if(!sp){out[name]={ok:false};return}let n=0,bad=[];
    for(const e of sp.edges){const k=Math.max(1,Math.ceil(e.len/1.2));for(let i=0;i<=k;i++){const t=i/k;let x=e.ax+(e.bx-e.ax)*t,z=e.az+(e.bz-e.az)*t
      // road-centre x≈404 passes through a stone ball; the actual gate/ball-row gap is centred on gate.x=403.08 (the race line does this too)
      if(z>692&&z<724)x=C.L.gate.x
      n++;const h=w.wallHit(x,z,.4);if(h&&bad.length<5)bad.push([+x.toFixed(1),+z.toFixed(1),h.type])}}
    if(extra){for(const [x,z] of extra){n++;const h=w.wallHit(x,z,.38);if(h&&bad.length<5)bad.push([+x.toFixed(1),+z.toFixed(1),h.type])}}
    out[name]={ok:bad.length===0,len:+sp.length.toFixed(1),nodes:sp.nodes.length,samples:n,bad,goal:[sp.nodes[sp.nodes.length-1][0],sp.nodes[sp.nodes.length-1][1]]}}
   add('school',{x:291.96,z:526.0}); // road-graph node on 炸子市街 just north of the school (goal ≈289.91,524.37)
   add('drum',{x:C.L.drum.x,z:C.L.drum.z});add('bell',{x:C.L.bell.x,z:C.L.bell.z})
   // school continuation: zhazi road centre → north sidewalk → gate walk (x≈292) → north gate / name wall
   const gs=out.school.goal;let more=0,badMore=[],cLen=0;const pts=[[gs[0],gs[1]],[292.0,529.2],[292.0,535.0],[292.0,541.0],[292.0,547.0],[292.0,552.0],[292.0,557.0]]
   for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);cLen+=l;const k=Math.max(1,Math.ceil(l/1));for(let j=0;j<=k;j++){const t=j/k,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;more++;const h=w.wallHit(x,z,.38);if(h&&badMore.length<5)badMore.push([+x.toFixed(1),+z.toFixed(1),h.type])}}
   out.school.continuation={samples:more,bad:badMore,len:+cLen.toFixed(1)};out.school.ok=out.school.ok&&badMore.length===0;out.school.len=+(out.school.len+cLen).toFixed(1)
   return out
  })
  for(const k of ['school','drum','bell']){assert(reach[k].ok,'no continuous collision-free route gate→'+k+': '+JSON.stringify(reach[k]));assert(reach[k].len>150)}
  console.log('REACH',JSON.stringify(reach))
  ok('south-gate road-graph reach: school '+reach.school.len+' m via 炸子市街 north sidewalk/gate walk ('+reach.school.samples+'+'+reach.school.continuation.samples+' samples), drum '+reach.drum.len+' m ('+reach.drum.samples+'), bell '+reach.bell.len+' m ('+reach.bell.samples+'); wall-clear at walking radius (0 failures)')

  // --- 4 new districts: live 2-D walking (incl. horizontal zhazi), idle dwell, coverage ---
  const start=await page.evaluate(()=>{const g=test.game;return g.peds.map(a=>({x:a.m.position.x,z:a.m.position.z,zone:a.zone,path:!!a.path,idle:a.idle}))})
  await sleep(1700)
  const after=await page.evaluate(()=>{const g=test.game;return g.peds.map(a=>({x:a.m.position.x,z:a.m.position.z,zone:a.zone,path:!!a.path,idle:a.idle}))})
  const moved={},xMoved={};for(let i=0;i<start.length;i++){const a=start[i],b=after[i];if(!a.path)continue;const dx=Math.abs(b.x-a.x),dz=Math.abs(b.z-a.z);moved[a.zone]=(moved[a.zone]||0)+((dx+dz)>.35?1:0);if(a.zone==='zhazi'&&dx>.35)xMoved.zhazi=(xMoved.zhazi||0)+1}
  for(const z of ['street','zhazi','school','drum','bell'])assert(moved[z]>0,'no live path movement in '+z+': '+JSON.stringify(moved))
  assert(xMoved.zhazi>0,'zhazi pedestrians must walk horizontally along the street')
  ok('live 1.7 s walk: '+JSON.stringify(moved)+' moved; zhazi horizontal x-movers '+xMoved.zhazi)

  // --- north-facing school gate: whole entrance/gate/name wall/sign + footprint, and north walk ---
  const north=await page.evaluate(()=>{
   const {w,game:g}=test,C=XuanhuaCity,D=w.districts,sg=D.schoolGate,T=THREE
   const out={sg:JSON.parse(JSON.stringify(sg||null))}
   out.walls=w.walls.filter(b=>['school','school-gate','school-wall'].includes(b.type)).map(b=>({type:b.type,x:+b.x.toFixed(2),z:+b.z.toFixed(2),w:+(b.r-b.l).toFixed(2),d:+(b.b-b.t).toFixed(2)}))
   out.oldSignSpotClear=!w.wallHit(294.72,561.05,.3)             // old east-facing sign position is no longer a wall
   // central gate opening: side pillars close, the opening clear
   out.pillars=[[283.11,549.61],[300.71,549.61]].map(([x,z])=>w.wallHit(x,z,.3)?.type||null)
   out.gateOpening=true;for(let x=285.5;x<=298.5;x+=.5)if(w.wallHit(x,sg.gateZ,.38))out.gateOpening=false
   out.northOfWallClear=!w.wallHit(sg.centerX,sg.signZ-.6,.38)&&!!w.wallHit(sg.centerX,sg.signZ+.5,.38)
   // walk from the real 炸子市街 south sidewalk through the north gate to the sign wall
   let bad=[],roadMin=99,samples=0;for(let z=sg.walk.fromZ;z<=sg.walk.toZ+.01;z+=.25){samples++;const h=w.wallHit(sg.centerX,z,.38);if(h&&bad.length<6)bad.push([+z.toFixed(1),h.type]);const nr=C.nearestRoad(sg.centerX,z,40);if(nr&&nr.road)roadMin=Math.min(roadMin,nr.dist-nr.road.width/2)}
   const sr=C.nearestRoad(sg.centerX,sg.walk.fromZ,40)
   out.walk={samples,bad,minRoadMargin:+roadMin.toFixed(2),startRoad:sr?.road?.id,startRoadName:sr?.road?.name||'',startDist:sr?+sr.dist.toFixed(2):null}
   const gp=D.paths.find(p=>p.name==='school-gate-walk');out.path=gp?{zone:gp.zone,len:gp.len,n:gp.pts.length,start:gp.pts[0],end:gp.pts[gp.pts.length-1]}:null
   // locate the actual batched 13.4×1.22 letter plane by geometry bounds; yaw was baked into its normals
   const findSign=()=>{let s=null;w.statics.traverse(o=>{if(o.isMesh&&o.material?.map&&o.material?.isMeshBasicMaterial){o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;if(Math.abs((b.max.x-b.min.x)-13.4)<.2&&Math.abs((b.max.y-b.min.y)-1.22)<.2&&Math.abs(b.max.z-sg.signZ)<.8&&b.min.x<sg.centerX&&b.max.x>sg.centerX)s=o}});return s}
   const sign=findSign()
   let normalZ=0;if(sign&&sign.geometry.attributes.normal){const na=sign.geometry.attributes.normal;for(let i=0;i<na.count;i++)normalZ+=na.getZ(i)}normalZ=sign&&sign.geometry.attributes.normal?normalZ/sign.geometry.attributes.normal.count:0
   out.sign=sign?{minX:+sign.geometry.boundingBox.min.x.toFixed(2),maxX:+sign.geometry.boundingBox.max.x.toFixed(2),y:+sign.geometry.boundingBox.max.y.toFixed(2),z:+sign.geometry.boundingBox.max.z.toFixed(2),normalZ:+normalZ.toFixed(2),side:sign.material.side}:null
   const ray=(o,d)=>{const r=new T.Raycaster(new T.Vector3(...o),new T.Vector3(...d).normalize());return r.intersectObject(w.statics,true).filter(h=>h.object.isMesh)}
   out.northRay=sign?ray([sg.centerX,1.72,sg.signZ-10],[0,0,1]).slice(0,3).map(h=>({first:h.object===sign,d:+h.distance.toFixed(2),z:+h.point.z.toFixed(2),y:+h.point.y.toFixed(2)})):[]
   out.southRayHitsSign=sign?ray([sg.centerX,1.72,sg.signZ+10],[0,0,-1]).filter(h=>h.object===sign).length:0
   return out
  })
  const sg=north.sg;assert(sg&&sg.facing==='north'&&sg.normal[0]===0&&sg.normal[2]===-1,'gate normal must be north: '+JSON.stringify(sg));assert(Math.abs(sg.nameWallYaw-Math.PI)<.01)
  assert(north.sign,'school name sign mesh not found');assert(north.sign.normalZ<-.5,'school sign baked normal must point north (−Z): '+JSON.stringify(north.sign));assert(Math.abs(north.sign.z-sg.signZ)<.3&&north.sign.minX<sg.centerX&&north.sign.maxX>sg.centerX)
  assert(north.northRay.length>0&&north.northRay[0].first===true,'north ray must hit the school sign first: '+JSON.stringify(north.northRay));assert.equal(north.southRayHitsSign,0,'sign front must not face south')
  assert(north.northOfWallClear,'name wall north side must be open and south side solid');assert(north.gateOpening,'central north gate opening blocked');assert.deepEqual(north.pillars,['school-gate','school-gate']);assert(north.oldSignSpotClear,'old east-facing sign wall collision still at old spot')
  assert.equal(north.walk.bad.length,0,'north approach hits a solid: '+JSON.stringify(north.walk));assert(north.walk.minRoadMargin>=.15,'north walk leaves sidewalk: '+(north.walk.minRoadMargin));assert(north.walk.startRoad===401948442,'north approach must start from 炸子市街: '+JSON.stringify(north.walk));assert(north.walk.startDist>2.3&&north.walk.startDist<7.2,'start on zhazi south sidewalk: '+north.walk.startDist)
  assert(north.path&&north.path.zone==='school'&&north.path.start.z<531&&north.path.end.z>555&&Math.abs(north.path.start.x-292)<.4&&Math.abs(north.path.end.x-292)<.4,'north gate walk path '+JSON.stringify(north.path))
  const bw=north.walls.find(b=>b.type==='school'&&b.w>20);assert(bw&&Math.abs(bw.w-27)<.2&&Math.abs(bw.d-11.4)<.2&&Math.abs(bw.z-(sg.schoolZ+7.8))<.2,'north-facing teaching block footprint '+JSON.stringify(bw));const nw=north.walls.find(b=>b.type==='school'&&b.w>10&&b.w<20);assert(nw&&Math.abs(nw.w-14.2)<.1&&Math.abs(nw.d-.62)<.1&&Math.abs(nw.z-sg.nameWallZ)<.1,'north name-wall collision '+JSON.stringify(nw))
  ok('north-facing school: sign normal −Z / front ray from north hits sign, south ray blocked; name wall '+sg.nameWallZ+', gate '+sg.gateZ+', teaching block 27×11.4 at z '+bw.z+'; old east sign spot clear')
  ok('north approach from 炸子市街 (road '+north.walk.startRoad+'): '+north.walk.samples+' samples from sidewalk z='+sg.walk.fromZ+' through gate to z='+sg.walk.toZ+' → 0 solids, min road margin '+north.walk.minRoadMargin+' m; school-gate-walk path '+north.path.start.z+'→'+north.path.end.z+' at x≈'+north.path.start.x)

  // --- public north gate: gate-pillar route to the forecourt and back ---------
  const passage=await page.evaluate(()=>{
   const {w}=test,C=XuanhuaCity,D=w.districts,sg=D.schoolGate
   const gp=D.paths.find(p=>p.name==='school-gate-forecourt')
   const sample=(pts,dir)=>{let n=0,bad=[],gateXs=[],len=0;const seq=dir<0?pts.slice().reverse():pts
    for(let i=1;i<seq.length;i++){const a=seq[i-1],b=seq[i],l=Math.hypot(b.x-a.x,b.z-a.z);len+=l;const k=Math.max(1,Math.ceil(l/.15))
     for(let j=0;j<=k;j++){const t=j/k,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;n++;if(Math.abs(z-sg.gateZ)<.12)gateXs.push(x);const h=w.wallHit(x,z,.4);if(h&&bad.length<5)bad.push([+x.toFixed(2),+z.toFixed(2),h.type])}}
    return {n,bad,gateXs,len:+len.toFixed(2)}}
   const forward=gp?sample(gp.pts,1):null,back=gp?sample(gp.pts,-1):null
   // Grid BFS at normal walking radius: north sidewalk -> forecourt, limited to the
   // mapped school frontage so it proves public reachability rather than a teleport.
   const x0=279,x1=304,z0=532,z1=562.5,st=.15,nx=Math.ceil((x1-x0)/st)+1,nz=Math.ceil((z1-z0)/st)+1
   const open=new Uint8Array(nx*nz),seen=new Uint8Array(nx*nz),q=new Int32Array(nx*nz)
   const idx=(i,j)=>j*nx+i, at=(i,j)=>({x:x0+i*st,z:z0+j*st})
   for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const p=at(i,j);if(!w.wallHit(p.x,p.z,.4))open[idx(i,j)]=1}
   const near=(px,pz)=>{let bi=0,bj=0,bd=1e9;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const p=at(i,j),d=(p.x-px)**2+(p.z-pz)**2;if(d<bd){bd=d;bi=i;bj=j}}return [bi,bj]}
   const [si,sj]=near(sg.centerX,533.2),[ti,tj]=near(sg.centerX,561.2)
   let reachable=false,steps=0,head=0,tail=0
   const s=idx(si,sj);if(open[s]){seen[s]=1;q[tail++]=s}
   while(head<tail){const cur=q[head++];if(cur===idx(ti,tj)){reachable=true;break}const ci=cur%nx,cj=(cur-ci)/nx
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const ni=ci+di,nj=cj+dj;if(ni<0||ni>=nx||nj<0||nj>=nz)continue;const n=idx(ni,nj);if(!seen[n]&&open[n]){seen[n]=1;q[tail++]=n}}
    steps++}
   return {sg:{zGap:sg.sidePassages.zGap,west:sg.sidePassages.west,east:sg.sidePassages.east,gateZ:sg.gateZ},forward,back,reachable,steps,startClear:!!gp&&!w.wallHit(gp.pts[0].x,gp.pts[0].z,.4),endClear:!!gp&&!w.wallHit(gp.pts[gp.pts.length-1].x,gp.pts[gp.pts.length-1].z,.4),pathLen:gp?.len}
  })
  assert(passage.forward&&passage.forward.n>80,'school-gate-forecourt path missing')
  assert.equal(passage.forward.bad.length,0,'gate-pillar route hits a solid: '+JSON.stringify(passage.forward.bad));assert.equal(passage.back.bad.length,0,'return route hits a solid: '+JSON.stringify(passage.back.bad))
  assert(passage.forward.gateXs.length>0&&passage.forward.gateXs.every(x=>x>283.37&&x<300.45),'route does not pass between the north-gate pillars: '+JSON.stringify(passage.forward.gateXs))
  assert(passage.sg.zGap>=2.4,'name-wall side passage still too narrow: '+passage.sg.zGap);assert(passage.sg.west.clear>=2&&passage.sg.east.clear>=2,'side lane clear widths '+JSON.stringify([passage.sg.west,passage.sg.east]))
  assert(passage.reachable,'no public walking route from 炸子市街 to the school forecourt: '+JSON.stringify(passage));assert(passage.startClear&&passage.endClear,'gate route endpoints blocked')
  ok('school north gate public route: pillars at x=283.11/300.71, route x∈['+Math.min(...passage.forward.gateXs).toFixed(2)+','+Math.max(...passage.forward.gateXs).toFixed(2)+'] at gate z='+passage.sg.gateZ+'; name-wall passage gap '+passage.sg.zGap+' → clear lanes '+passage.sg.west.clear+'/'+passage.sg.east.clear+'; forecourt route '+passage.forward.len+' → '+passage.back.len+' with 0 solids both ways; grid BFS reaches the forecourt ('+passage.steps+' cells)')

  // --- north in-game camera view: sign readable/upright and unobstructed from the street side ---
  await page.evaluate(()=>{const g=test.game;g.start(true)});await page.waitForFunction(()=>test.game.mode==='play',null,{timeout:5000})
  await page.evaluate(()=>window.poseMe(291.96,540.0,Math.PI));await sleep(900)
  const view=await page.evaluate(()=>{const g=test.game,cam=test.camera,sg=test.w.districts.schoolGate,T=THREE;let sign=null;test.w.statics.traverse(o=>{if(o.isMesh&&o.material?.map&&o.material?.isMeshBasicMaterial){o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;if(Math.abs((b.max.x-b.min.x)-13.4)<.2&&Math.abs((b.max.y-b.min.y)-1.22)<.2&&Math.abs(b.max.z-sg.signZ)<.8&&b.min.x<sg.centerX&&b.max.x>sg.centerX)sign=o}});const b=sign.geometry.boundingBox,cx=(b.min.x+b.max.x)/2,cy=(b.min.y+b.max.y)/2,cz=b.max.z,mx=Math.abs(cx-sg.centerX)<.1?sg.centerX:cx;const v=new T.Vector3(mx,1.72,cz).project(cam);let box=[9,-9,9,-9];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y]){const q=new T.Vector3(x,y,cz).project(cam);box=[Math.min(box[0],q.x),Math.max(box[1],q.x),Math.min(box[2],q.y),Math.max(box[3],q.y)]}const dir=new T.Vector3(mx,1.72,cz).sub(cam.position).normalize();const ray=new T.Raycaster(cam.position.clone(),dir);const hits=ray.intersectObject(test.w.statics,true).filter(h=>h.object.isMesh);return {cam:cam.position.toArray().map(v=>+v.toFixed(1)),ndc:[+v.x.toFixed(2),+v.y.toFixed(2)],box:box.map(v=>+v.toFixed(2)),firstHit:!!hits.length&&hits[0].object===sign,dist:hits[0]?+hits[0].distance.toFixed(1):null,car:[+g.car.position.x.toFixed(1),+g.car.position.z.toFixed(1)]}})
  await page.screenshot({path:path.resolve(__dirname,'..','build','refine','north-gate-game.jpg'),quality:92})
  assert(view.firstHit===true,'north in-game view sign is occluded: '+JSON.stringify(view));assert(Math.abs(view.ndc[0])<.35,'north sign not centred: '+JSON.stringify(view));assert(view.box[1]-view.box[0]>.35&&view.box[3]-view.box[2]>.05,'north sign too small/unreadable in view: '+JSON.stringify(view));assert(view.box[0]>-1&&view.box[1]<1&&view.box[2]>-1&&view.box[3]<1,'north sign clipped by viewport: '+JSON.stringify(view));assert(view.dist>15&&view.dist<40,'north camera distance '+view.dist);assert(view.car[1]<543,'camera/player must be north of gate: '+JSON.stringify(view))
  ok('north in-game view screenshot build/refine/north-gate-game.jpg: camera at z '+view.cam[2]+' looking south; sign NDC '+JSON.stringify(view.ndc)+', projected box '+JSON.stringify(view.box)+', first static hit = sign at '+view.dist+' m, baked normal −Z / readable from north')

  // --- path facing: both horizontal directions must face their real movement vector ---
  await page.evaluate(()=>{const g=test.game;g.start(false);g.p.position.x=330;g.p.position.z=525.6})
  await sleep(520)
  const facing0=await page.evaluate(()=>test.game.peds.map((a,i)=>({i,zone:a.zone,path:!!a.path,idle:!!a.idle,vis:a.m.visible,x:a.m.position.x,z:a.m.position.z,yaw:a.m.rotation.y,speed:a.speed,pause:a.pause||0})).filter(a=>a.zone==='zhazi'&&a.path&&!a.idle&&a.vis))
  await sleep(620)
  const facing1=await page.evaluate(()=>test.game.peds.map((a,i)=>({i,x:a.m.position.x,z:a.m.position.z,yaw:a.m.rotation.y,speed:a.speed,pause:a.pause||0})))
  const fmap=new Map(facing1.map(a=>[a.i,a]));const dirs={fwd:[],rev:[]};let facedBad=[]
  for(const a of facing0){const b=fmap.get(a.i);if(!b)continue;if(a.speed*b.speed<=0)continue;const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<.22)continue
   const fx=-Math.sin(a.yaw),fz=-Math.cos(a.yaw);const dot=(dx*fx+dz*fz)/d
   const key=a.speed>0?'fwd':'rev';dirs[key].push(+dot.toFixed(2));if(dot<.55)facedBad.push([key,+dot.toFixed(2),a.i,+a.x.toFixed(1),+a.z.toFixed(1)])}
  assert(dirs.fwd.length>=3,'forward horizontal samples '+JSON.stringify(dirs));assert(dirs.rev.length>=3,'reverse horizontal samples '+JSON.stringify(dirs));assert.equal(facedBad.length,0,'pedestrians facing opposite to movement: '+JSON.stringify(facedBad))
  assert(Math.min(...dirs.fwd)>0.55&&Math.min(...dirs.rev)>0.55,'facing dots fwd '+JSON.stringify(dirs.fwd)+' rev '+JSON.stringify(dirs.rev))
  ok('path facing forward/reverse: forward x'+dirs.fwd.length+' dots '+JSON.stringify(dirs.fwd)+'; reverse x'+dirs.rev.length+' dots '+JSON.stringify(dirs.rev)+' (all face real movement; nothing walks backwards)')

  // --- end-of-path turnaround: speed flips, yaw turns around, walker faces the new direction ---
  const tr=await page.evaluate(()=>{const g=test.game;const a=g.peds.find(a=>a.zone==='zhazi'&&a.path&&!a.idle&&a.m.visible&&a.speed>0&&!a.pause);if(!a)return null
   window.__turnPed=a;a.s=Math.max(0,a.path.len-.55);a.speed=Math.abs(a.speed)+.25;a.pause=0;const last=a.path.pts[a.path.pts.length-1];a.m.position.x=last.x;a.m.position.z=last.z;return {len:a.path.len,name:a.path.name,yaw:a.m.rotation.y,speed:a.speed}})
  assert(tr,'no visible forward zhazi walker for turnaround');await page.waitForFunction(()=>window.__turnPed&&window.__turnPed.speed<0,null,{timeout:6000});await sleep(420)
  const t0=await page.evaluate(()=>{const a=window.__turnPed;return {x:a.m.position.x,z:a.m.position.z,yaw:a.m.rotation.y,speed:a.speed,pause:a.pause||0}});await sleep(340)
  const t1=await page.evaluate(()=>{const a=window.__turnPed;return {x:a.m.position.x,z:a.m.position.z,yaw:a.m.rotation.y,speed:a.speed,pause:a.pause||0}})
  const tdx=t1.x-t0.x,tdz=t1.z-t0.z,td=Math.hypot(tdx,tdz),tfx=-Math.sin(t1.yaw),tfz=-Math.cos(t1.yaw),tdot=(tdx*tfx+tdz*tfz)/(td||1)
  assert(t1.speed<0,'turn speed should be negative after endpoint: '+JSON.stringify(t1));assert(td>.1,'turn walker did not move back: '+td.toFixed(2));assert(tdot>.55,'turn walker faces old direction after reversing: dot '+tdot.toFixed(2));assert(Math.abs(t1.yaw-t0.yaw)<2.4)
  ok('turnaround at path end: '+tr.name+' speed '+tr.speed.toFixed(2)+' → '+t1.speed.toFixed(2)+', moved back '+td.toFixed(2)+' m, facing dot '+tdot.toFixed(2))

  // --- mobile 90 = same total, compact redistribution, paths intact ---
  const mp=await browser.newPage({...require('playwright').devices['Pixel 7'],isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:2,offline:true});mp.setDefaultTimeout(25000);  await mp.goto(url);await mp.waitForFunction(()=>window.test&&document.getElementById('loading').hidden,null,{timeout:30000});await sleep(300)
  const mi=await mp.evaluate(()=>{const {w,game:g}=test,D=w.districts;const count=(a,k)=>a.reduce((o,x)=>{const v=typeof k==='function'?k(x):x[k];o[v]=(o[v]||0)+1;return o},{})
   return {seedN:w.crowdSeeds.length,pedN:g.peds.length,seedZones:count(w.crowdSeeds,'zone'),pedZones:count(g.peds,'zone'),invalid:D.invalid,paths:D.paths.length,pathZones:count(D.paths,'zone'),buildings:D.buildings,sw:D.sidewalkMeshes,idle:D.idleByZone}})
  assert.equal(mi.seedN,90);assert.equal(mi.pedN,90);assert.deepEqual(mi.seedZones,{street:52,zhazi:15,school:7,drum:9,bell:7},'mobile zone redistribution '+JSON.stringify(mi.seedZones));assert.deepEqual(mi.pedZones,mi.seedZones);assert.deepEqual(mi.invalid,[]);assert.equal(mi.paths,info.d.paths)
  console.log('MOBILE DISTRICT INFO',JSON.stringify(mi))
  await mp.close()
  ok('mobile 90 = street 52 + zhazi 15 + school 7 + drum 9 + bell 7; path walkers land on all zones; 32 valid paths unchanged')
  console.log('DISTRICTS PASS '+passed+' groups')
 }catch(e){console.error('DISTRICTS FAIL',e.stack||e);process.exitCode=1}
 finally{await browser.close()}
})()
