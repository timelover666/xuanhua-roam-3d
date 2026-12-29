// Xuanhua old-city world, phase 1. Every map layer comes from the scaled
// map-reference data (roads, walls, parks, water, public footprints,
// procedural massing). Game-only additions (shop frontage, bollards, stalls,
// e-bikes, park pond and simplified gates) are marked as approximations in
// the repository notes. All coordinates are game units: X east, Z south.
;(()=>{
const T=THREE,{group,box,cyl,sign,add,mat,texture,batch,rand,clamp}=G
const C=XuanhuaCity,M=C.MAP,pi=Math.PI,half=pi/2
const random=rand(8276)
const CHUNK=220
const cullRange=()=>window.compactScene?185:255

function makeWorld(scene){
 const env=Surfaces.atmosphere(scene),statics=group(scene),walls=[],cells=[]
 const B=C.bounds
 // ---------- collider helpers (shared shape vocabulary with play.js) ----------
 const addWall=b=>{C.finishCollider(b);walls.push(b);return b}
 function solid(x,z,w,d,h=16,type='block'){return addWall({x,z,w,d,h,type,l:x-w/2,r:x+w/2,t:z-d/2,b:z+d/2})}
 function solidCircle(x,z,radius,h=4,type='bollard'){return addWall({x,z,radius,h,type})}
 function solidPoly(pts,h,type,extra){const bb=C.polyBBox(pts);return addWall(Object.assign({pts,x:(bb.l+bb.r)/2,z:(bb.t+bb.b)/2,w:bb.r-bb.l,d:bb.b-bb.t,l:bb.l,r:bb.r,t:bb.t,b:bb.b,h,type},extra||{}))}
 function obb(cx,cz,w,d,ry){const c=Math.cos(ry),s=Math.sin(ry),out=[];for(const [x,z] of [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]])out.push(cx+x*c+z*s,cz-x*s+z*c);return out}
 function freeze(g,view=cullRange()){
   batch(g);g.updateMatrixWorld(true)
   const b=new T.Box3().setFromObject(g)
   if(!isFinite(b.min.x))return g
   const cx=(b.min.x+b.max.x)/2,cz=(b.min.z+b.max.z)/2
   cells.push({g,x:cx,z:cz,range:view+Math.hypot(b.max.x-b.min.x,b.max.z-b.min.z)/2})
   return g
 }
 function ring(flat){const a=flat.slice();if(a.length>4&&Math.abs(a[0]-a[a.length-2])<1e-5&&Math.abs(a[1]-a[a.length-1])<1e-5)a.length-=2;return a}
 function polyFace(flat,y){const vs=[];for(let i=0;i<flat.length;i+=2)vs.push(new T.Vector2(flat[i],flat[i+1]));const faces=T.ShapeUtils.triangulateShape(vs,[]),pos=[];for(const f of faces)for(const k of f)pos.push(vs[k].x,y,vs[k].y);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g}
 function extrudeFace(flat,y,h){const vs=[];for(let i=0;i<flat.length;i+=2)vs.push(new T.Vector2(flat[i],flat[i+1]));const faces=T.ShapeUtils.triangulateShape(vs,[]),pos=[];for(const f of faces){pos.push(vs[f[0]].x,y+h,vs[f[0]].y,vs[f[1]].x,y+h,vs[f[1]].y,vs[f[2]].x,y+h,vs[f[2]].y);pos.push(vs[f[0]].x,y,vs[f[0]].y,vs[f[1]].x,y,vs[f[1]].y,vs[f[2]].x,y,vs[f[2]].y)}for(let i=0;i<vs.length;i++){const a=vs[i],b=vs[(i+1)%vs.length];pos.push(a.x,y,a.y,b.x,y,b.y,b.x,y+h,b.y,a.x,y, a.y,b.x,y+h,b.y,a.x,y+h,a.y)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g}
 function gmat(c,extra){return new T.MeshStandardMaterial(Object.assign({color:c,roughness:.9,side:T.DoubleSide},extra||{}))}

 // ---------- ground, residential land-use floor and city blocks ----------
 const W=B.maxX-B.minX+520,D=B.maxZ-B.minZ+520
 const ground=add(statics,new T.PlaneGeometry(W,D),new T.MeshStandardMaterial({color:0x7c8878,roughness:1}),(B.minX+B.maxX)/2,-.055,(B.minZ+B.maxZ)/2)
 ground.rotation.x=-half;ground.receiveShadow=true
 {
  const g=group(statics),cols=[0xa3a696,0x9ca091,0xa8a999]
  for(const u of M.landuse){const f=ring(u);if(f.length<6)continue;add(g,polyFace(f,.004),cols[Math.floor(random()*cols.length)],0,0,0)}
  freeze(g,120)
 }
 for(const p of M.parks){const f=ring(p[2]);if(f.length<6)continue;const m=add(statics,polyFace(f,.018),gmat(0x587a50),0,0,0);m.receiveShadow=true}
 // The mapped water polygon is 柳川河 west of the city. 人民公园's pond is not in
 // the OSM extract, so a smaller pond is placed inside the park as a labelled
 // game approximation based on the public map-reference notes.
 add(statics,polyFace(ring(M.water),.03),gmat(0x4c7f98,{roughness:.32}),0,0,0)
 const parkPond={x:168,z:778,rx:38,rz:23}
 {
  const pts=[];for(let i=0;i<44;i++){const a=i*2*pi/44;pts.push(parkPond.x+Math.cos(a)*parkPond.rx,parkPond.z+Math.sin(a)*parkPond.rz)}
  add(statics,polyFace(pts,.034),gmat(0x5f8ea6,{roughness:.28}),0,0,0)
  const walk=add(statics,new T.RingGeometry(1.06,1.24,48),gmat(0xbfb39c),parkPond.x,.038,parkPond.z)
  walk.rotation.x=-half;walk.scale.set(parkPond.rx,parkPond.rz,1)
  solidPoly(pts,.5,'water')
 }
 // Only source ways tagged bridge=yes carry elevated decks. Keep the river solid on either bank.
 const bridgeIds=new Set([506024841,506024845,594852058,952183644])
 const bridges=C.edges.filter(e=>!e.virtual&&bridgeIds.has(C.roads[e.wi].id))
 solidPoly(ring(M.water),.5,'water',{bridges})

 // ---------- road ribbons
 const roadBuf=new Map()
 function rb(key){let b=roadBuf.get(key);if(!b)roadBuf.set(key,b={p:[],c:[],n:[],uv:[]});return b}
 function quad(buf,x1,z1,x2,z2,w,y,col){
  const dx=x2-x1,dz=z2-z1,l=Math.hypot(dx,dz);if(l<1e-5)return
  const nx=-dz/l*w/2,nz=dx/l*w/2
  const ax=x1+nx,az=z1+nz,bx=x1-nx,bz=z1-nz,cx=x2+nx,cz=z2+nz,dx2=x2-nx,dz2=z2-nz
  const P=[ax,y,az,cx,y,cz,bx,y,bz,bx,y,bz,cx,y,cz,dx2,y,dz2]
  for(let i=0;i<P.length;i+=3){buf.uv.push(P[i]/5,-P[i+2]/5);buf.p.push(P[i],P[i+1],P[i+2]);buf.c.push(col.r,col.g,col.b);buf.n.push(0,1,0)}
 }
 const trims=group(statics)
 const lineColor=new T.Color(0xf3e5c3)
 const roadColors={major:new T.Color(0xd4d9e2),minor:new T.Color(0xd4d3cd),walk:new T.Color(0xe6dac7),pave:new T.Color(0xeee7d9)}
 for(const e of C.edges){
  if(e.virtual)continue
  const road=C.roads[e.wi],w=road.width,bridge=bridgeIds.has(road.id)
  const y=bridge?.046:road.klass==='major'?.022:road.klass==='walk'?.016:.013
  const ux=(e.bx-e.ax)/e.len,uz=(e.bz-e.az)/e.len
  if(bridge)for(const s of [-1,1]){
   const x=(e.ax+e.bx)/2-s*uz*(w/2+.23),z=(e.az+e.bz)/2+s*ux*(w/2+.23)
   const angle=Math.atan2(ux,uz)
   box(trims,x,.28,z,.3,.54,e.len,0xc4bcad,angle)
   box(trims,x,.65,z,.32,.11,e.len,0x655e54,angle)
   solidPoly(obb(x,z,.3,e.len,angle),.71,'rail')
  }
  const col=roadColors[road.klass]
  // Only the two OSM ways around 镇朔楼. Keep the southern spur out of the fan.
  const loop=road.id===569315287||road.id===205935789
  if(loop){
   const {x,z}=C.island,b=rb(Math.floor(e.ax/CHUNK)+','+Math.floor(e.az/CHUNK))
   // Use the ribbon's world UVs and winding, including the outside of every bend.
   function tri(ax,az,bx,bz,cx,cz){
    if((bx-ax)*(cz-az)>(bz-az)*(cx-ax))[bx,bz,cx,cz]=[cx,cz,bx,bz]
    for(const [u,v] of [[ax,az],[bx,bz],[cx,cz]]){
     b.p.push(u,y,v);b.uv.push(u/5,-v/5);b.n.push(0,1,0);b.c.push(col.r,col.g,col.b)
    }
   }
   if(Math.max(e.az,e.bz)<z+C.island.ry+w)tri(x,z,e.ax,e.az,e.bx,e.bz)
   for(let i=0;i<16;i++){
    const a=i*pi/8,t=a+pi/8,r=w/2
    tri(e.ax,e.az,e.ax+r*Math.cos(a),e.az+r*Math.sin(a),e.ax+r*Math.cos(t),e.az+r*Math.sin(t))
   }
  }
  const parts=Math.max(1,Math.ceil(e.len/55))
  for(let k=0;k<parts;k++){
   const t0=k/parts,t1=(k+1)/parts
   const x1=e.ax+(e.bx-e.ax)*t0,z1=e.az+(e.bz-e.az)*t0,x2=e.ax+(e.bx-e.ax)*t1,z2=e.az+(e.bz-e.az)*t1
   const key=Math.floor((x1+x2)/2/CHUNK)+','+Math.floor((z1+z2)/2/CHUNK)
   if(!loop&&!bridge&&road.klass!=='minor')quad(rb(key),x1,z1,x2,z2,w+3.2,.009,roadColors.pave)
   quad(rb(key),x1-ux*.17,z1-uz*.17,x2+ux*.17,z2+uz*.17,w,y,col)
   if(road.klass==='major'&&road.oneway===0){
    for(let d=5;d<e.len/parts-4;d+=6){
     const x=x1+ux*d,z=z1+uz*d
     quad(rb(key),x,z,x+ux*2.55,z+uz*2.55,.115,y+.002,lineColor)
    }
   }
  }
 }
 const roadMat=Surfaces.stone('tar',0xffffff,.88,.38)
 roadMat.vertexColors=true;roadMat.name='OSM road'
 for(const [key,b] of roadBuf){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));geo.setAttribute('color',new T.Float32BufferAttribute(b.c,3));geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
  const m=new T.Mesh(geo,roadMat);m.receiveShadow=true;statics.add(m)
  const [cx,cz]=key.split(',').map(Number);cells.push({g:m,x:(cx+.5)*CHUNK,z:(cz+.5)*CHUNK,range:cullRange()+CHUNK*.95})
 }

 // ---------- mapped city walls
 // Cut the west wall on BOTH faces where service way 521493979 crosses.
 // The same two capped outlines drive rendering and collision.
 function westGate(f){
  const cuts=[]
  for(let i=0;i<f.length;i+=2){
   const j=(i+2)%f.length
   if(f[i]<-740&&f[j]<-740&&Math.min(f[i+1],f[j+1])<-8&&Math.max(f[i+1],f[j+1])>-2)cuts.push(i)
  }
  if(cuts.length!==2)throw Error('West wall geometry changed')
  const [a,b]=cuts
  const at=(i,z)=>[f[i]+(f[i+2]-f[i])*(z-f[i+1])/(f[i+3]-f[i+1]),z]
  const north=[...f.slice(0,a+2),...at(a,-8),...at(b,-8),...f.slice(b+2)]
  const south=[...at(a,-2),...f.slice(a+2,b+2),...at(b,-2)]
  box(trims,-754.2,4,-5,9.6,1.35,6.1,0x79756c)
  box(trims,-754.2,4.8,-5,10,.28,6.5,0x504e48)
  return [north,south]
 }
 const wallMats=[gmat(0x8b8377),gmat(0x80796d)]
 {
  const g=group(statics)
  for(const [oid,name,closed,flat] of M.walls){
   const f=ring(flat)
   if(closed){for(const part of oid===488875073?westGate(f):[f]){add(g,extrudeFace(part,0,4.3),wallMats[oid%2],0,0,0);solidPoly(part,4.3,'wall')}}
   else{
    for(let i=0;i+3<f.length;i+=2){
     const ax=f[i],az=f[i+1],bx=f[i+2],bz=f[i+3],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz);if(l<1e-4)continue
     const nx=-dz/l*1.55,nz=dx/l*1.55
     const q=[ax+nx,az+nz,bx+nx,bz+nz,bx-nx,bz-nz,ax-nx,az-nz]
     add(g,extrudeFace(q,0,4.0),wallMats[1],0,0,0);solidPoly(q,13,'wall')
    }
   }
  }
  freeze(g,100);freeze(trims)
 }
 // The gate is cut into the wall mesh and collision polygon.

 // ---------- procedural residential massing
 const bChunks=new Map()
 for(const [x,z,w,d,h,rot,type] of M.buildings){
  const key=Math.floor(x/CHUNK)+','+Math.floor(z/CHUNK)
  let c=bChunks.get(key);if(!c)bChunks.set(key,c={m:[],l:[],minX:1e9,maxX:-1e9,minZ:1e9,maxZ:-1e9})
  const it={x,z,w,d,h,rot}; (type==='l'?c.l:c.m).push(it)
  c.minX=Math.min(c.minX,x-w/2);c.maxX=Math.max(c.maxX,x+w/2);c.minZ=Math.min(c.minZ,z-d/2);c.maxZ=Math.max(c.maxZ,z+d/2)
  // eight-corner footprint polygon; Three's rotation.y = -rotation_rad matches the
  // source JSON (verified against footprint_xz_m in tools/make-map-data.cjs notes)
  const cs=Math.cos(rot),sn=Math.sin(rot),pts=[]
  for(const [lx,lz] of [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]])pts.push(x+lx*cs-lz*sn,z+lx*sn+lz*cs)
  solidPoly(pts,h,'building')
 }
 const boxGeo=new T.BoxGeometry(1,1,1);boxGeo.translate(0,.5,0)
 const midMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.86,side:T.DoubleSide})
 const lowMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.93,side:T.DoubleSide})
 const midPalette=[0xc9beac,0xb8b1a6,0xd1c5ae,0xbfc3bd,0xaeb7be,0xc5b8a7,0xd5ccba]
 const lowPalette=[0xa99e8c,0xb8ab97,0xc5b8a3,0x9d978d,0xb2a493,0xbfb3a2]
 let bi=0
 for(const [key,c] of bChunks){
  for(const [kind,mat,list,palette] of [['m',midMat,c.m,midPalette],['l',lowMat,c.l,lowPalette]]){
   if(!list.length)continue
   const im=new T.InstancedMesh(boxGeo,mat,list.length),m4=new T.Matrix4(),q=new T.Quaternion(),s=new T.Vector3(),p=new T.Vector3(),col=new T.Color()
   for(let i=0;i<list.length;i++){
    const it=list[i];q.setFromAxisAngle(new T.Vector3(0,1,0),-it.rot);p.set(it.x,0,it.z);s.set(it.w,it.h,it.d);m4.compose(p,q,s);im.setMatrixAt(i,m4)
    col.set(palette[Math.floor(random()*palette.length)]);im.setColorAt(i,col)
   }
   im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true
   im.castShadow=true;im.receiveShadow=true;statics.add(im)
   const cx=(c.minX+c.maxX)/2,cz=(c.minZ+c.maxZ)/2
   cells.push({g:im,x:cx,z:cz,range:cullRange()+Math.hypot(c.maxX-c.minX,c.maxZ-c.minZ)/2})
  }
  bi++
 }

 // ---------- 13 public building footprints
 {
  const g=group(statics)
  for(const [oid,name,flat] of M.footprints){
   if(name==='拱极楼'||name==='大新门')continue
   const f=ring(flat);if(f.length<6)continue
   const bb=C.polyBBox(f),h=clamp(Math.min(bb.r-bb.l,bb.b-bb.t)*.32,5,13)
   add(g,extrudeFace(f,0,h),gmat(0xa9a79d),0,0,0);solidPoly(f,h,'public')
  }
  freeze(g,120)
 }

 // ============================================================================
 // makeTower uses half-extents (16,9) etc. Use the same scale for the vault and solids.
 const TOWER_SCALE=.7
 const towers=[],towerDims={'拱极楼':[16,9],'镇朔楼':[15,9],'清远楼':[14,13]}
 function tower(key,model){
  const l=C.L[key],g=group(statics,l.x,0,l.z)
  const m=makeTower(model);m.scale.set(TOWER_SCALE,.9,TOWER_SCALE);g.add(m)
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
  freeze(g,cullRange()+36)
  const d=towerDims[model]
  return {name:model,x:l.x,z:l.z,halfW:d[0]*TOWER_SCALE,halfD:d[1]*TOWER_SCALE}
 }
 towers.push(tower('gate','拱极楼'))
 towers.push(tower('drum','镇朔楼'))
 towers.push(tower('bell','清远楼'))
 // 拱极楼: two solid bastion halves leave the modelled arch tunnel walkable.
 {
  const l=C.L.gate,halfW=16*TOWER_SCALE,gapHalf=3.44*TOWER_SCALE,halfD=9*TOWER_SCALE
  for(const s of [-1,1])solid(l.x+s*(gapHalf+(halfW-gapHalf)/2),l.z,halfW-gapHalf,halfD*2,26,'tower')
 }
 // 镇朔楼 sits inside the real 清远路 loop; the interior is one elliptical island
 // collider (kept inside the OSM carriageway) and the tower model on top.
 {
  const isl=C.island,pts=[],n=44
  for(let i=0;i<n;i++){const a=i*2*pi/n;pts.push(isl.x+Math.cos(a)*isl.rx,isl.z+Math.sin(a)*isl.ry)}
  solidPoly(pts,28,'island',{island:true})
  const pad=add(statics,polyFace(pts,.05),gmat(0x8f958c),0,0,0);pad.receiveShadow=true
  const ringM=add(statics,new T.RingGeometry(1,1.034,56),gmat(0xc6b37d),isl.x,.055,isl.z);ringM.rotation.x=-half;ringM.scale.set(isl.rx,isl.ry,1)
 }
 // 清远楼: four corner bastions keep the old cross-shaped tunnel passage open.
 {
  const l=C.L.bell,halfW=14*TOWER_SCALE,halfD=13*TOWER_SCALE,gap=3.44*TOWER_SCALE
  const bw=halfW-gap,bd=halfD-gap
  for(const sx of [-1,1])for(const sz of [-1,1])solid(l.x+sx*(gap+bw/2),l.z+sz*(gap+bd/2),bw,bd,26,'tower')
 }
 // Same stone family as the original high street. Separate paving from road paint.
 const paving=Surfaces.stone('square',0xdbebff,.68,.58)
 const tile=Surfaces.stone('slab',0xdbe6ee,.88,.62)
 function pave(g,x,z,width,depth,mat,y,repeat=4.55,angle=0){
  const geom=new T.PlaneGeometry(width,depth),uv=geom.attributes.uv
  for(let i=0;i<4;i++)uv.setXY(i,uv.getX(i)*width/repeat,uv.getY(i)*depth/repeat)
  const m=add(g,geom,mat,x,y,z);m.rotation.set(-half,angle,0,'YXZ');m.receiveShadow=true
 }
 {
  const forecourt=group(statics)
  for(const t of [towers[0],towers[2]]){
   const gate=t===towers[0]
   pave(forecourt,t.x,t.z+(gate?8:0),gate?30:40,gate?70:41,paving,.008)
   for(const s of [-1,1]){
    const x=t.x+s*(gate?13:16)
    box(forecourt,x,.012,t.z+(gate?8:0),.17,.006,gate?67:38,0x676461)
    Street.light(forecourt,x,t.z+(gate?18:17),0,solid)
   }
  }
  pave(forecourt,383.4,709.2,22,18,tile,.006)
  freeze(forecourt,155)
 }
 // A low outer band and inset curb define the oval without encroaching on the ride line.
 {
  const island=C.island,g=group(statics)
  for(let i=0;i<48;i++){
   const angle=i*pi/24,next=angle+pi/24
   const dx=(Math.cos(next)-Math.cos(angle))*(island.rx-.17)
   const dz=(Math.sin(next)-Math.sin(angle))*(island.ry-.17)
   const x=island.x+Math.cos(angle)*(island.rx-.17)+dx/2
   const z=island.z+Math.sin(angle)*(island.ry-.17)+dz/2
   box(g,x,.126,z,.31,.21,Math.hypot(dx,dz),i%4<2?0x56504c:0xe7ddcb,Math.atan2(dx,dz))
  }
  for(const s of [-1,1])for(const k of [-1,1]){
   const x=island.x+s*5.8,z=island.z+k*14
   box(g,x,.33,z,4.4,.56,2.5,0x8e7362)
   box(g,x,.74,z,4.1,.42,2.2,0x607744)
   for(let i=0;i<9;i++)box(g,x-1.72+i*.43,1,z,.36,.21,1.48,i%3?0xd09232:0xb44730)
  }
  freeze(g,125)
 }

 // ============================================================================
 // 南大街 (清远路 pedestrian street): the old commercial corridor re-anchored on
 // the real centre line. Shops, tree pits, stalls, e-bikes and bollards are
 // deliberately game additions — OSM gives the street, not its furniture.
 // ============================================================================
 const coreRoad=C.roads.find(r=>r.id===569315296)
 const corridor=coreRoad.pts.slice().sort((a,b)=>a[1]-b[1])
 function corridorX(z){
  if(z<=corridor[0][1])return corridor[0][0]
  for(let i=1;i<corridor.length;i++)if(z<=corridor[i][1]){const a=corridor[i-1],b=corridor[i];return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])}
  return corridor[corridor.length-1][0]
 }
 const core={corridor,width:17,corridorX,blocks:[]}
 {
  // Grey-brick paving: a textured ribbon following the real pedestrian centre line.
  const pos=[],uv=[],nor=[],ind=[],W=17/2
  let run=0
  for(let i=0;i<corridor.length;i++){
   const a=corridor[Math.max(0,i-1)],b=corridor[Math.min(corridor.length-1,i+1)],tx=b[0]-a[0],tz=b[1]-a[1],l=Math.hypot(tx,tz)||1
   const nx=-tz/l*W,nz=tx/l*W,p=corridor[i]
   if(i)run+=Math.hypot(p[0]-corridor[i-1][0],p[1]-corridor[i-1][1])
   pos.push(p[0]+nx,.024,p[1]+nz,p[0]-nx,.024,p[1]-nz)
   uv.push(0,run/3.6,17/3.6,run/3.6);nor.push(0,1,0,0,1,0)
  }
  for(let i=0;i+1<corridor.length;i++){const k=i*2;ind.push(k,k+2,k+1,k+1,k+2,k+3)}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ind)
  const brick=paving,mesh=new T.Mesh(geo,brick);mesh.receiveShadow=true;statics.add(mesh)
  cells.push({g:mesh,x:407,z:584,range:cullRange()+170})
 }
 // bollard row just north of the gate arch, with a narrow central passage
 const ballMat=G.mat(0x9d9d98),ballGeo=new T.SphereGeometry(.36,18,12),ballBase=new T.CylinderGeometry(.31,.34,.11,14)
 const ballRow={z:706,cx:(C.L.gate.x+corridorX(706))/2,pitch:1.98,first:1.245,countSide:4,radius:.36,xs:[]}
 {
  const g=group(statics)
  for(const s of [-1,1])for(let i=0;i<ballRow.countSide;i++){
   const x=ballRow.cx+s*(ballRow.first+ballRow.pitch*i)
   add(g,ballBase,ballMat,x,.05,ballRow.z);add(g,ballGeo,ballMat,x,.407,ballRow.z)
   ballRow.xs.push(x);solidCircle(x,ballRow.z,ballRow.radius,.8,'bollard')
  }
  freeze(g,190)
 }
 core.ballRow=ballRow

 // 拱极楼北口旧街景，门宽和点位为游戏近似，不代表现营业。局部 +X 在西侧向北、东侧向南。
 function gateShops(m,w,east,panes){
  const white='#fff9eb',red='#bf2028',coal='#393b40'
  const shops=east?[
   ['百灵音像',18,red,white],['闽峰茶庄',17,white,'#19603f'],['美容美发用品',16,red,white],
   ['尚客优快捷酒店',20,white,'#7d2030'],['诺基亚手机专卖',17,white,'#17499a'],['',12,white,coal]
  ]:[
   ['事诚网络会所',22,white,coal],['意尔康',16,white,red],['新视听音像',19,'#ff9834',coal],
   ['辣妹子火锅城',26,'#ff4840','#633a26'],['波司登',17,white,'#121214']
  ]
  const span=w-.42,h=east?1:1.21,plane=new T.PlaneGeometry()
  let edge=-span/2
  for(const [i,[name,weight]] of shops.entries()){
   const width=span*weight/100,x=edge+width/2,d=i%2?-1:1
   box(m,edge,1.61,5.08,.09,2.78,.18,0x949796)
   for(const s of [-1,1]){
    const door=s===d
    add(m,plane,panes[(2*i+(door?1:0))%panes.length]||0x506270,x+s*width*.24,1.61,5.06)
     .scale.set(width*.46,2.63,1)
    if(door)box(m,x+s*width*.09,1.42,5.14,.035,.53,.05,0xebdfc7)
   }
   box(m,x,1.61,5.1,.048,2.73,.09,0x475057)
   if(name==='尚客优快捷酒店'){
    box(m,x,4.13,5.53,width+.12,.11,.72,0x444445,0,0,.34)
    for(let k=-7;k<=7;k++)box(m,x+k*width/15,4.18,5.53,.065,.07,.73,0x777676,0,0,.34)
   }
   if(name==='辣妹子火锅城')box(m,x,4.24,5.55,width,.13,.41,0xef7725)
   edge+=width
  }
  // One atlas per side. Leave the unverified southernmost east sign blank.
  const map=texture(1536,144,c=>{
   let left=0
   c.textAlign='center';c.textBaseline='middle'
   for(const [name,weight,fg,bg] of shops){
    const size=15.36*weight,mid=left+size/2
    c.fillStyle=bg;c.fillRect(left,0,size+1,144)
    c.fillStyle='#181818';c.fillRect(left,0,4,144)
    if(bg===coal)for(let y=6;y<144;y+=11){c.fillStyle='#52555a';c.fillRect(left+4,y,size-4,3)}
    const text=(s,y,px,color)=>{c.font='800 '+px+'px "PingFang SC","Microsoft YaHei",sans-serif';c.fillStyle=color;c.fillText(s,mid,y,size-19)}
    if(name==='辣妹子火锅城'){
     text('香艺人',23,33,white);text(name,70,55,fg)
     c.fillStyle='#171514';c.fillRect(left+6,101,size-12,42)
     text('1日3餐',123,39,'#ffae42')
    }else if(name==='诺基亚手机专卖'){
     text(name,57,55,fg);text('历史街景',114,29,white)
    }else if(name)text(name,74,name.length<4?78:60,fg)
    left+=size
   }
  })
  add(m,new T.PlaneGeometry(span,h),new T.MeshBasicMaterial({map}),0,3+h/2,5.6)
 }
 // 拱极楼北望。历史街景风格的游戏近似，保留底商朝向与原碰撞。
 function southFront(g,x,z,w,side,j,near,angle){
  const east=side>0,low=near&&east
  const m=makeShop(low?5:0,w-.15,10.5)
  m.name='南大街 · 游戏近似'
  // Keep the procedural displays, doors, canopy and (on the east corner) AC units.
  const glass=m.children.find(o=>o.material?.map&&o.material.metalness>.12)?.material
  const panes=[]
  for(const part of m.children.slice()){
   const b=new T.Box3().setFromObject(part)
   if(near&&b.min.z>4.7&&b.min.y>.23&&b.max.y<3.01){
    if(part.material.map)panes.push(part.material)
    m.remove(part)
   }else if((near&&b.max.z>5.8&&b.max.y<4)||(!low&&b.max.y>4.5)||(part.material.map&&b.min.z>5.5))m.remove(part)
  }
  if(near)gateShops(m,w,east,panes)
  else sign(m,['鞋帽箱包','商场入口','服饰内衣'][j-2],0,3.6,5.59,w-.44,1.21,'#ffe3a0',east?'#94282a':'#252d35')
  if(low)return m
  box(m,0,2.16,-.34,w-.32,4.32,9.76,0x767777)
  if(near)box(m,0,.065,5.25,w-.38,.13,.58,0xa6a39d)
  if(!near&&j!==3)return m
  // One continuous upper facade across three shops, clear of the cross street.
  const p=group(g,x,0,z,angle-side*half),span=(near?w:3*w)-.45
  const n=near?8:east?12:24,floors=near?2:4,H=near?7:east?12:14,y=4.36+H/2
  const trim=east?0xe0cfaf:0xc2c9cd,step=span/n
  box(p,0,y,-.29,span,H,9.9,trim)
  const skin=glass?glass.clone():new T.MeshStandardMaterial()
  skin.color.setHex(near?0x87969e:east?0x74efc1:0x9ccaff)
  const face=new T.PlaneGeometry(span,H,n,1),v=face.attributes.position
  const bow=i=>4.78+(near?.22:1.18)*(1-(2*i/n-1)**2)
  for(let i=0;i<v.count;i++)v.setZ(i,bow(i%(n+1)))
  face.computeVertexNormals();add(p,face,skin,0,y,0)
  for(const s of [-1,1]){
   const end=add(p,new T.PlaneGeometry(8,H-1),skin,s*(span/2+.02),y,0)
   end.rotation.y=s*half
   for(let k=1;k<=floors;k++)box(p,s*span/2,4.36+k*H/floors,-.24,.23,east?.46:.14,10,trim)
  }
  for(let i=0;i<=n;i++){
   const u=i*step-span/2,a=bow(i),rib=!east&&!near&&i%2===0
   box(p,u,y,a+.08,rib?.29:.078,H+(rib?.64:0),rib?.64:.24,rib?trim:0x53636b)
   if(i===n)break
   const dz=bow(i+1)-a,rot=-Math.atan2(dz,step),len=Math.hypot(step,dz)+.04
   const reach=a+dz/2-4.55
   for(const h of [4.36,4.36+H])box(p,u+step/2,h,4.55+reach/2,step,.14,reach,trim)
   for(let k=0;k<=floors;k++){
    const rim=k===0||k===floors
    box(p,u+step/2,4.36+k*H/floors,a+dz/2+.09,len,rim?.36:east?.48:.09,rim?.75:east?.52:.17,trim,rot)
   }
  }
  return m
 }
 // Separate the blocks at every mapped cross street. Keep larger glass fronts on the east.
 const blocks=[[623,675],[688,700],[543,607],[457,526]]
 core.blocks=blocks
 const streetSoundSources=[]
 const panels=[[0,1,2,3,4],[12],[4,5,6,7,8],[17,18,19,0,1]]
 for(let bi=0;bi<blocks.length;bi++){
  const [lo,hi]=blocks[bi],len=hi-lo,count=panels[bi].length,w=len/count
  for(const side of [-1,1]){
   const g=group(statics),mid=(lo+hi)/2,cx=corridorX(mid)
   const angle=Math.atan2(corridorX(hi)-corridorX(lo),len)
   const border=group(g,cx,0,mid,angle)
   pave(border,side*8.45,0,6.9,len,tile,.026)
   for(let i=0;i<2;i++)box(border,side*(5.02+i*.26),.032,0,.22,.013,len,i?0x847d72:0x655e57)
   for(let t=-len/2+1;t<len/2;t+=2.35)box(border,side*5.28,.041,t,.14,.008,.14,0xd7c8ae,pi/4)
   for(let j=0;j<count;j++){
    const z=lo+w*(j+.5),x=corridorX(z)+side*15.15
    const id=bi===3&&j%2===0?40+j+(side>0?5:0):(panels[bi][j]+(side>0?10:0))%20
    const front=bi===1||(bi===0&&j>=2)
    const m=front?southFront(g,x,z,w,side,j,bi===1,angle):makeShop(id,w-.15,10.5)
    m.rotation.y=-side*half;m.position.set(x,0,z);g.add(m)
    // Simulated announcements attach to house fronts actually present in the authored game.
    if(!front){
     const category=[0,1,3,10].includes(id)?'jewelry':[8,9,11,13].includes(id)?'clothing':null
     if(category)streetSoundSources.push({category,x:x-side*6.0,z,name:category==='jewelry'?'珠宝店广播（游戏模拟）':'服装店广播（游戏模拟）'})
    }
    solidPoly(obb(x,z,w-.15,10.5,-side*half),22,'shop')
    if(j===0||j===count-1){
     for(const end of [-1,1]){
      if(end<0&&j!==0||end>0&&j!==count-1)continue
      const face=z+end*(w/2+.02)
      box(g,x,1.57,face,9.7,2.92,.14,0x3f494e)
      for(let b=-3;b<=3;b++)box(g,x+b*1.34,1.65,face+end*.1,1.23,2.36,.08,0x69818b)
      box(g,x,3.12,face+end*.25,10,.18,.65,0xb8a991)
     }
    }
   }
   for(let z=lo+4;z<hi-2;z+=26){
    const x=corridorX(z)+side*8.4
    if(bi>1){Street.light(g,x,z,0,solid);continue}
    const pole=group(g,x,0,z,-side*half),steel=0x394047
    box(pole,0,.38,0,.3,.76,.3,steel)
    box(pole,0,3.45,0,.16,6.9,.16,steel)
    box(pole,0,6.83,.53,.19,.15,1.32,steel)
    box(pole,0,6.7,1,.38,.14,.74,steel)
    box(pole,0,6.62,1,.32,.034,.65,0xffefd0)
    solid(x,z,.31,.31,3,'light')
   }
   freeze(g,window.compactScene?108:169)
  }
 }
 core.shops=panels.flat().length*2


 // street trees in squared grey-brick pits, alternated left/right and avoiding
 // the bollard line and (below) the stalls / e-bike racks.
 {
  const g=group(statics);let n=0
  for(const [lo,hi] of blocks){for(let z=lo+7;z<hi-4;z+=13.5){
   if(Math.abs(z-ballRow.z)<4)continue
   const side=(n++%2)?1:-1,x=corridorX(z)+side*7.35
   Street.tree(g,x,z,6.4+random()*1.7,1+n%3,solid,true)
  }}
  freeze(g,150)
 }
 // Distribute stands and parked vehicles across blocks, away from crossings.
 const stalls=[],placed=[]
 const free=(x,z,hw,hd)=>!walls.some(b=>x+hw>b.l&&x-hw<b.r&&z+hd>b.t&&z-hd<b.b&&
  (!b.pts||C.penetrate(x,z,Math.hypot(hw,hd),b)))
 const market=group(statics)
 for(const [z,side] of [[665,-1],[650,1],[595,-1],[580,1],[558,-1],[513,1],[486,-1],[466,1]]){
  for(let dz of [0,3,-3,6,-6,9,-9]){
   const p=z+dz,x=corridorX(p)+side*6.95
   if(!blocks.some(([a,b])=>p>a+2&&p<b-2)||!free(x,p,1.17,1.74))continue
   const kind=stalls.length%4,m=makeStall(kind)
   m.position.set(x,.036,p);m.rotation.y=-side*half;market.add(m)
   solid(x,p,1.85,2.85,2.74,'stall');stalls.push({x,z:p,side,kind});break
  }
 }
 freeze(market,110)
 // The 4×4 curbside scooter racks stay recorded here; their meshes and colliders
 // are created by makeVehicleFleet() as 16 individual interactive vehicles.
 for(const [start,side] of [[640,-1],[591,1],[555,1],[493,-1]]){
  for(let t=-9;t<12;t+=1.1){
   const z=start+t,cx=corridorX(z)+side*7.29
   if(!blocks.some(([a,b])=>z>a+1&&z<b-4)||!free(cx,z+1.485,1.25,2.25))continue
   placed.push({x:cx,z,side});break
  }
 }
 core.stalls=stalls;core.bikes=placed
 // street name boards
 {
  const g=group(statics)
  // West/east arms. 宣府大街 uses its westbound/eastbound carriageways.
  for(const pair of [[1160853760,704182464],[401948444,1160853756],[401948442,1160853755],
                     [1156490964,1156490949],[70667737,1156490966]]){
   for(const side of [-1,1]){
    const road=C.roads.find(r=>r.id===pair[side<0?0:1])
    const gap=([x,z])=>Math.abs(x-corridorX(z))
    const [,mouth]=road.pts.reduce((a,b)=>gap(a)<gap(b)?a:b)
    const end=corridor[corridor.length-1][1]
    const z=clamp(mouth,corridor[0][1],end)+(mouth>end?-1:1)*(road.width/2+1.5)
    const x=corridorX(z)+side*(core.width/2+.7),cx=x-side*1.94
    cyl(g,x,1.94,z,.055,.08,3.88,0x3f4a50,8)
    solidCircle(x,z,.08,3.88,'signpost')
    box(g,cx,3.4,z,4.1,.92,.12,0x35484b)
    for(const face of [1,-1]){
     const text=side*face<0?'←'+road.name:road.name+'→'
     sign(g,text,cx,3.4,z+face*.068,4,.84,'#f7f4d9','#185159',face===1?0:pi)
    }
   }
  }
  freeze(g,150)
 }
 // ---------- 炸子市街小学（校门/校名墙朝正北；用户实地纠正：校门口是正北）
 // POI (C.L.school) and the adjacent roads are untouched; the whole entrance /
 // teaching-block frontage is built in the local east-facing frame and rotated
 // +90° so local +X (old facade front) becomes world −Z (north).
 const school={x:C.L.school.x,z:C.L.school.z}
 {
  const {x,z}=school,g=group(statics)
  // Generated pale-plaster wall atlas (shared across the teaching block), subtle trowel marks.
  const sTex=texture(256,256,(c,w,h)=>{c.fillStyle='#e8e2d2';c.fillRect(0,0,w,h);for(let i=0;i<210;i++){c.fillStyle=['#f0ebde','#ddd6c6','#e3dccd','#d4ccba'][i%4];c.fillRect((i*61)%w,(i*43)%h,12+((i*17)%26),1+((i*11)%4))}for(let i=0;i<130;i++){c.fillStyle=i%2?'#ffffff20':'#00000010';c.fillRect((i*47)%w,(i*89)%h,2+((i*13)%4),2)}for(let i=0;i<22;i++){c.fillStyle='#00000012';c.fillRect((i*19)%w,0,1.1,h)}})
  sTex.wrapS=sTex.wrapT=T.RepeatWrapping;sTex.repeat.set(2.8,2.3)
  const sWall=new T.MeshStandardMaterial({map:sTex,roughness:.9})
  // rotate-east-to-north helper: local (lx,lz) about the school POI, old +X → world −Z
  const B=(lx,y,lz,w,h,d,c)=>box(g,x+lz,y,z-lx,d,h,w,c)
  // Dark-red stone name wall, now across the north edge (world z = z−2.4), facing north (−Z).
  // Sign plane is at z−2.76 with ry=π so text reads left-to-right from the north/street side.
  B(2.4,1.5,0,.62,3,14.2,0x5c2928)
  B(2.72,2.98,0,.8,.16,14.5,0x3d1e1f)
  sign(g,'宣化区炸子市街小学',x,1.72,z-2.76,13.4,1.22,'#e7e9ee','#572624',pi)
  sign(g,'炸子市街38号',x,.72,z-2.77,4.1,.5,'#d9dbe0','#4d2222',pi)
  // light-coloured north-facing teaching block (27 m wide × 11.4 m deep), blue decoration columns
  B(-7.8,4.3,0,11.4,8.6,27,sWall)
  B(-2.08,.42,0,.18,.84,27,0x9e988a)                    // stone plinth
  for(const yy of [3.02,5.78,8.52])B(-1.94,yy,0,.17,.16,27,0xf0ece0) // rendered string courses
  B(-7.8,8.78,0,11.7,.34,27.3,0xd9d3c4)                 // roof cap
  B(-7.8,9.02,0,11.86,.2,27.46,0xb9b3a7)
  B(-1.95,4.6,0,.16,4.7,11.4,0x7798ab)
  for(let k=-3;k<=3;k++)B(-1.83,4.3,k*4.15,.55,8.6,.55,0x2b6d9c)
  B(-1.98,9.0,0,.9,.42,16.4,0x8ca2b1)
  B(-1.6,1.6,-8.4,1.35,3.2,3.4,0x35556c)
  // window frame + varied blue-grey glass + mullions; a few half-lowered light blinds
  for(let floor=0;floor<3;floor++)for(let col=-3;col<3;col++){
   const y=1.55+floor*2.76,lz=(col+.5)*4.15
   B(-2.035,y,lz,.15,1.96,3.59,0xe2e4df)
   B(-2.01,y,lz,.21,1.64,3.25,[0x53798e,0x64899c,0x456b7f,0x7898a8][(floor*2+col+8)%4])
   B(-1.86,y,lz,.08,1.67,.085,0xe1e6e4)
   B(-1.855,y,lz,.075,.075,3.25,0xe1e6e4)
   B(-1.89,y-.88,lz,.38,.11,3.37,0xd3d8d4)
   if((floor+col+8)%5===0)B(-1.9,y+.3,lz,.04,.46,2.85,0xd5d9d9)
   if((floor+col+8)%7===0)B(-1.9,y-.3,lz,.04,.3,2.85,0xcdd2d3)
  }
  // north-facade entrance (west end of the former east wall), porch canopy, posts, 4 steps
  B(-1.25,3.58,-8.4,2.45,.18,4.3,0x667a84)
  B(-1.25,3.47,-8.4,2.2,.1,4.0,0xd8dcd8)
  for(const dz of [-2.0,2.0])B(-1.6,1.76,-8.4+dz,.13,3.5,.13,0x5d717b)
  B(-0.9,.18,-8.4,1.0,.36,4.2,0xbab5a9)
  B(-0.3,.12,-8.4,1.8,.24,4.6,0xc5c0b4)
  B(.75,.06,-8.4,2.6,.12,5.0,0xcdc8bc)
  B(-1.2,.34,-8.4,1.9,.08,3.5,0x4f6069)
  // side (east/west gable) windows on the rotated block: its end walls now face 义圣宫路 / west yard
  for(const sx of [-1,1])for(let ci=0;ci<3;ci++)for(let fi=0;fi<3;fi++){
   const zc=z+4.25+ci*3.55,yy=1.55+fi*2.76,xx=x+sx*13.52
   box(g,xx,yy,zc,.10,1.9,1.4,0xe2e4df)
   box(g,xx+sx*.055,yy,zc,.07,1.62,1.15,[0x53798e,0x64899c,0x456b7f,0x7898a8][(ci+fi+4)%4])
   box(g,xx+sx*.10,yy,zc,.03,.06,1.15,0xe1e6e4)
   box(g,xx+sx*.09,yy-.89,zc,.22,.1,1.42,0xd3d8d4)
  }
  // rotated collision: name wall across x at z−2.4; teaching block 27(x)×11.4(z) behind forecourt
  solid(x,z-2.4,14.2,.62,3,'school');solid(x,z+7.8,27,11.4,8.6,'school')
  freeze(g,160)
 }
 // ---------- 怪合味
 const chicken={x:C.L.chicken.x,z:C.L.chicken.z}
 {
  const {x,z}=chicken,g=group(statics)
  box(g,x-2.85,2.25,z,5.7,4.5,7.9,0x5f5b55)
  box(g,x-2.85,4.62,z,6.1,.32,8.3,0x3c3a37)
  box(g,x+.02,1.95,z,.12,2.6,5.2,0x89a9b5)
  for(let k=-1;k<=1;k++)box(g,x+.09,1.82,z+k*1.72,.08,2.2,.07,0x304b57)
  box(g,x+.2,3.15,z,.6,.14,6.8,0x8e2a21)
  sign(g,'怪合味香酥鸡鸭',x+.14,4.02,z,6.6,1.15,'#fff0c4','#70241b',half)
  sign(g,'清远路店 · 南大街93号14号底商 · 虚拟门头',x+.15,3.36,z,6.4,.44,'#ffe6a7','#4c1d18',half)
  // small forecourt connecting the storefront to the pedestrian street
  pave(g,x+7,z,14,8,paving,.012)
  solid(x-2.85,z,5.7,7.9,4.5,'shop')
  freeze(g,150)
 }
 // Local infill is game scenery only. Do not move, join or invent road centrelines.
 // Reject each plot against the mapped rights of way, including diagonal streets.
 function vacant(x,z,hw,hd){
  if(!free(x,z,hw,hd))return false
  for(const e of C.edges){
   const pad=(C.roads[e.wi]?.width||2)/2+1
   if(Math.min(e.ax,e.bx)>x+hw+pad||Math.max(e.ax,e.bx)<x-hw-pad||
      Math.min(e.az,e.bz)>z+hd+pad||Math.max(e.az,e.bz)<z-hd-pad)continue
   const dx=e.bx-e.ax,dz=e.bz-e.az
   if(Math.abs(dx*(z-e.az)-dz*(x-e.ax))<Math.abs(dx)*(hd+pad)+Math.abs(dz)*(hw+pad))return false
  }
  return true
 }
 // Smaller blocks along the approach to the loop, then the Bell Tower.
 for(const [lo,hi] of [[296,350],[369,430],[155,198]])for(const side of [-1,1]){
  const g=group(statics),n=Math.round((hi-lo)/15)
  for(let i=0;i<n;i++){
   const span=(hi-lo)/n,z=lo+span*(i+.5)
   const axis=z>260?419.97-(z-285.67)*.0605:425.92-(z-139.71)*.0482
   const x=axis+side*16
   if(!vacant(x,z,5.1,span/2))continue
   const m=makeShop((i+(side>0?11:2)+n)%20,span-.25,10)
   m.rotation.y=-side*half;m.position.set(x,0,z);g.add(m)
   solid(x,z,10,span-.25,14,'shop')
   pave(g,axis+side*7.25,z,7.6,span,tile,.012)
   if(i%2)Street.light(g,axis+side*8,z,0,solid)
   else Street.tree(g,axis+side*8,z,6.5,1+i,solid,true)
  }
  freeze(g,window.compactScene?93:152)
 }
 // 炸子市街 old flat mixed frontage block was replaced by makeDistricts() below
 // (detailed, textured low-rise rows at x≈242–390; same road edges, no extra massing).
 // ---------- state-approximated gates
 function simpleGate(label,x,z){
  const g=group(statics)
  box(g,x,2.9,z,9.5,5.8,5.4,0x857c70)
  box(g,x,6.2,z,11.2,.5,6.6,0x5e554b)
  box(g,x,7.25,z,6.2,1.6,3.8,0x7d4938)
  box(g,x,8.25,z,8.2,.42,5.1,0x4a423c)
  sign(g,label,x,4.45,z+2.73,6.4,1.02,'#f9eecb','#353d43',0)
  for(const s of [-1,1])box(g,x+s*11.4,2.1,z,13.2,4.2,3.2,0x8b8377)
  solid(x,z,9.5,5.4,6,'gate')
  freeze(g,150)
 }
 simpleGate('大新门（约）',C.L.daxin.x,C.L.daxin.z)
 simpleGate('高远门（约）',C.L.gaoyuan.x,C.L.gaoyuan.z)
 // ---------- remaining landmark
 {
  const g=group(statics)
  const labels=[['宣化博物馆（约）',C.L.museum.x,C.L.museum.z,24],['西北角楼（约）',C.L.nw.x,C.L.nw.z,1],['东北角楼（约）',C.L.ne.x,C.L.ne.z,1],['宣化人民公园',-10,716,0],['万柳公园',-860,-375,0]]
  for(const [text,x,z] of labels){sign(g,text,x,5.4,z,text.length*2.05+.9,.85,'#fcf3d6','#25424a',0)}
  freeze(g,100)
 }

 // ---------- park trees
 {
  const pts=[]
  for(let i=0;i<M.parks.length;i++){
   const f=ring(M.parks[i][2]),bb=C.polyBBox(f),area=(bb.r-bb.l)*(bb.b-bb.t)*.42
   const count=Math.max(3,Math.min(95,Math.round(area/620)))
   for(let k=0;k<count;k++){
    for(let tries=0;tries<30;tries++){
     const x=bb.l+random()*(bb.r-bb.l),z=bb.t+random()*(bb.b-bb.t)
     if(!C.pointInPoly(x,z,f))continue
     if(i===1&&Math.hypot((x-parkPond.x)/parkPond.rx,(z-parkPond.z)/parkPond.rz)<1.45)continue
     pts.push([x,z,.72+random()*.62]);solidCircle(x,z,.46,4.5,'tree');break
    }
   }
  }
  const trunkG=new T.CylinderGeometry(.16,.25,1,5),crownG=new T.IcosahedronGeometry(1,1)
  const trunkM=new T.MeshStandardMaterial({color:0x5b4634,roughness:.95}),crownM=new T.MeshStandardMaterial({color:0xffffff,roughness:.94})
  const trunk=new T.InstancedMesh(trunkG,trunkM,pts.length),crown=new T.InstancedMesh(crownG,crownM,pts.length)
  const m4=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),sc=new T.Vector3(),col=new T.Color()
  for(let i=0;i<pts.length;i++){
   const [x,z,s]=pts[i];q.setFromAxisAngle(new T.Vector3(0,1,0),random()*6.28)
   v.set(x,1.9*s,z);sc.set(s,3.8*s,s);m4.compose(v,q,sc);trunk.setMatrixAt(i,m4)
   v.set(x,5.0*s,z);sc.set(2.35*s,2.6*s,2.35*s);m4.compose(v,q,sc);crown.setMatrixAt(i,m4)
   col.setHSL(.27+random()*.05,.32+random()*.18,.24+random()*.10);crown.setColorAt(i,col)
  }
  trunk.castShadow=true;crown.castShadow=true;statics.add(trunk,crown)
 }

 // ============================================================================
 // Priority-district streetscape infill (炸子市街 / school / drum / bell / gate arms)
 // + validated crowd paths. Game-only generic facades: no invented shop names.
 // ============================================================================
 const districts=makeDistricts({T,C,G,statics,cells,walls,group,box,mat,freeze,vacant,free,pave,solid,solidPoly,obb,Street,tile,paving,random,school,cullRange,corridorX,corridor,core,add})
 // ============================================================================
 // Crowd seeds: total stays 156 desktop / 90 mobile; distribution now covers
 // 南大街, 炸子市街, 小学入口, 镇朔楼 and 清远楼. Path seeds use w.crowdSeeds[].path.
 // ============================================================================
 const seeds=[]
 {
  const compact=!!window.compactScene
  const cnt=compact?{z:34,gate:6,idle:12,zhaziW:13,zhaziI:2,schoolW:5,schoolI:2,drumW:7,drumI:2,bellW:5,bellI:2}
                   :{z:64,gate:10,idle:18,zhaziW:22,zhaziI:4,schoolW:8,schoolI:4,drumW:10,drumI:4,bellW:8,bellI:4}
  // 南大街 z-walkers first: existing walker interaction tests expect the first
  // non-idle and first idle resident to be these simple axis walkers.
  for(let i=0;i<cnt.z;i++){
   const z=455+random()*(715-455),side=i%2?1:-1
   const x=corridorX(z)+side*(3.9+random()*2.4),lo=Math.max(453,z-(15+random()*25)),hi=Math.min(718,z+(15+random()*25))
   seeds.push({kind:1+i%6,x,z,lo,hi,speed:(.67+.6*random())*(random()>.5?1:-1),step:random()*6,scale:1,yaw:0,idle:false,zone:'street'})
  }
  function pathSeed(zone,p,s0,speedSign){
   const s=Math.max(.8,Math.min(p.len-.8,s0)),pts=p.pts;let d=s,x=pts[0].x,z=pts[0].z
   for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],l=Math.hypot(b.x-a.x,b.z-a.z);if(d<=l||i===pts.length-2){const t=l?clamp(d/l,0,1):0;x=a.x+(b.x-a.x)*t;z=a.z+(b.z-a.z)*t;break}d-=l}
   return {kind:1+Math.floor(random()*6),x,z,lo:0,hi:p.len,speed:(.64+.52*random())*speedSign,step:random()*6,scale:compact?.93+random()*.1:.94+random()*.15,yaw:0,idle:false,path:p,s0:s,len:p.len,zone}
  }
  function addPathWalkers(zone,total){
   const ps=districts.paths.filter(p=>p.zone===zone);if(!ps.length)return 0
   const buckets=ps.map(()=>0);for(let i=0;i<total;i++)buckets[i%ps.length]++
   let made=0
   for(let k=0;k<ps.length;k++){const p=ps[k],n=buckets[k];for(let j=0;j<n;j++){const s0=p.len*((j+.5)/n)+(random()-.5)*Math.min(1.8,p.len*.12);seeds.push(pathSeed(zone,p,s0,(j+k)%2?-1:1));made++}}
   return made
  }
  function addIdle(zone,total){
   const spots=districts.idleSpots.filter(s=>s.zone===zone);let made=0
   for(let i=0;i<Math.min(total,spots.length);i++){const s=spots[i];seeds.push({kind:1+Math.floor(random()*6),x:s.x,z:s.z,lo:s.z-1.4,hi:s.z+1.4,speed:0,step:0,scale:compact?.9+random()*.1:.9+random()*.13,yaw:s.yaw||random()*6.28,idle:true,zone});made++}
   if(made<total)console.warn('district idle shortfall',zone,made,total)
   return made
  }
  addPathWalkers('street',cnt.gate)
  for(let i=0;i<cnt.idle;i++){
   const z=455+random()*(715-455),side=i%2?1:-1,x=corridorX(z)+side*(4.0+random()*2.3)
   seeds.push({kind:1+i%6,x,z,lo:453,hi:718,speed:0,step:0,scale:.9+random()*.12,yaw:random()*6.28,idle:true,zone:'street'})
  }
  addPathWalkers('zhazi',cnt.zhaziW);addIdle('zhazi',cnt.zhaziI)
  addPathWalkers('school',cnt.schoolW);addIdle('school',cnt.schoolI)
  addPathWalkers('drum',cnt.drumW);addIdle('drum',cnt.drumI)
  addPathWalkers('bell',cnt.bellW);addIdle('bell',cnt.bellI)
 }

 // Reserve the whole width of the cross streets for through movement (南大街
 // z-walkers only; path seeds are already validated and placed along sidewalks).
 for(const v of seeds){
  if(v.path||v.zone!=='street')continue
  for(const cut of [536,614,682]){
   if(v.z<cut){v.hi=Math.min(v.hi,cut-4);v.z=Math.min(v.z,v.hi-1.2)}
   else{v.lo=Math.max(v.lo,cut+4);v.z=Math.max(v.z,v.lo+1.2)}
  }
  // Leave turning space across the fronts of stalls and bicycle racks.
  for(const b of walls){
   if((b.type!=='stall'&&b.type!=='scooter')||Math.abs(v.x-b.x)>4.4)continue
   const lo=b.t-1,hi=b.b+1
   if(v.lo>=hi||v.hi<=lo)continue
   if(v.z<lo||v.z<=hi&&lo-v.lo>=v.hi-hi)v.hi=lo
   else v.lo=hi
   v.z=clamp(v.z,v.lo+1.2,v.hi-1.2)
  }
 }
 // 镇朔楼步道、树池、住宅立面均为游戏近似。沿用现有住宅轮廓与碰撞。
 {
  const g=group(statics),{x,z}=C.island
  g.name='drum-court'
  pave(g,x,z+2,76,78,tile,.011)
  const stone=0x696864
  for(const side of [-1,1]){
   pave(g,x+side*27,z,7,64,paving,.015)
   for(const d of [23.5,30.5])box(g,x+side*d,.016,z,.15,.006,64,stone)
  }
  const leaf=new T.IcosahedronGeometry(1,0)
  for(const [u,v,h] of [[397,245,7],[400,267,0],[442,256,6.5],[410,274,0],[431,274,0]]){
   if(!vacant(u,v,1.7,1.2))continue
   const bed=group(g,u,0,v)
   box(bed,0,.23,0,3.2,.44,1.9,stone)
   box(bed,0,.46,0,3.32,.1,2,0xb9b3a6)
   for(const s of [-1,1])box(bed,0,.55,s*.85,3.32,.1,.26,0x925936)
   for(let k=-3;k<=3;k++){
    const l=add(bed,leaf,k%2?0x758637:0x496336,k*.42,.67,.15*Math.sin(k))
    l.scale.set(.45,.31+.08*Math.cos(k),.55)
   }
   if(h)Street.tree(g,u,v,h,1,()=>{})
   solid(u,v,3.32,2,h||1,'drum-bed')
  }
  const pane=new T.PlaneGeometry()
  for(const [u,v,w,d,h,a] of M.buildings){
   if(Math.hypot(u-x,v-z)>40)continue
   const home=group(g,u,0,v,-a)
   box(home,0,.53,0,w+.06,1,d+.06,stone)
   box(home,0,h-.21,0,w+.16,.27,d+.16,0x554c45)
   box(home,0,h+.12,0,w-.3,.24,d-.3,0x777975)
   for(let j=0;j<4;j++){
    const face=group(home,0,0,0,j*half),span=j%2?d:w,out=(j%2?w:d)/2
    const bays=Math.max(1,Math.floor(span/3)),pitch=span/bays
    for(let row=0;row<h/3;row++){
     box(face,0,row*3+.14,out,span,.16,.13,0x95897a)
     for(let k=0;k<bays;k++){
      const cx=(k+.5)*pitch-span/2,cy=row*3+1.65
      const door=!row&&!j&&k===Math.floor(bays/2)
      add(face,pane,0xeee5d2,cx,door?1.25:cy,out+.035).scale.set(1.86,door?2.5:1.55,1)
      for(const s of [-1,1])add(face,pane,(row+k)%4?0x415362:0x829398,cx+s*.42,door?1.2:cy,out+.065).scale.set(.76,door?2.36:1.32,1)
      box(face,cx,door?2.6:cy-.79,out+.08,door?2.45:2,.12,door?.46:.2,door?0x803b2b:stone)
     }
    }
   }
  }
  freeze(g,105)
 }
 // ---------- finish: spatial index
 const index=C.buildIndex(walls,26)
 const cityBounds=B
 function nearWalls(x,z,r){return index.query(x,z,r)}
 function wallHit(x,z,r){
  if(C.outOfBounds(x,z,r,cityBounds))return {type:'bounds'}
  for(const b of index.query(x,z,r))if(C.penetrate(x,z,r,b))return b
  return null
 }
 function update(eye,target){
  env.follow(eye,target)
  const ex=eye.position.x,ez=eye.position.z
  for(const c of cells){const dx=ex-c.x,dz=ez-c.z;c.g.visible=dx*dx+dz*dz<c.range*c.range}
 }
 return {env,walls,cells,statics,corridor,core,streetSoundSources,school,chicken,island:C.island,towers,bounds:cityBounds,districts,
  nearWalls,wallHit,index,seeds,crowdSeeds:seeds,parks:M.parks,pond:parkPond,
  plots:[],residents:[],update,
  areaAt:C.areaAt,nearestRoad:C.nearestRoad,path:C.shortestPath}
}
window.makeWorld=makeWorld
})()
