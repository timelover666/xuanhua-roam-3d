// Priority-district streetscape infill for the old city. Game-only approximations:
// blank/unlabelled shop bands and generic low-rise facades (no invented store names),
// grey-brick sidewalks/curbs, school approach, and walkable paths for the crowd.
// Uses the world's shared cached materials, batched rows and distance-culled cells.
(()=>{
'use strict'
window.makeDistricts=function(ctx){
 const {T,C,G,statics,cells,group,box,mat,freeze,vacant,free,pave,solid,solidPoly,obb,Street,tile,paving,random,school,cullRange,add}=ctx
 const PI=Math.PI,rnd=G.rand(57291),r=.405
 const stats={buildings:0,rows:0,sidewalkMeshes:0,props:{lamps:0,bins:0,beds:0,trees:0},paths:[],idleSpots:[],invalid:[],zones:{},variants:{},variantZones:{},lodBuildings:0}
 const wallsList=ctx.walls
 const wallCols=[0xc9c0af,0xbbb19f,0xb4aa99,0xd0c8b7,0xa99f8e,0xc1b59f,0xada495,0x9f988a]
 const brickCols=[0xb0896f,0xa7856f,0xb89c82,0x978c7d]
 const roofCols=[0x5d5b55,0x56544f,0x65615a], trim=0xd8d1c2, base=0x89857c
 const glassCols=[0x2d3e46,0x3a4f58,0x4b646c,0x33464c,0x586e72], litGlass=0x7b6e59
 const signCols=[0x3d4849,0x524b43,0x494642,0x5a4d42,0x3f4c50]
 // Generated low-res facade atlases (shared by all new buildings, merged per row):
 // grey/warm brick and pale plaster; no photos/textures are copied from anywhere.
 function brickMat(pal,mort){const t=G.texture(256,256,(c,w,h)=>{c.fillStyle=mort;c.fillRect(0,0,w,h);const R=14,N=8,bw=w/N,bh=h/R;for(let r=0;r<R;r++)for(let k=-1;k<=N;k++){const x=k*bw+(r%2?bw*.5:0),y=r*bh;c.fillStyle=pal[(k*5+r*3+pal.length)%pal.length];c.fillRect(x+1,y+1,bw-2,bh-2);c.fillStyle='#ffffff1c';c.fillRect(x+1,y+1,bw-2,1.1);c.fillStyle='#00000024';c.fillRect(x+1,y+bh-2,bw-2,1.1)}});t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2.5,2.7);t.needsUpdate=true;return new T.MeshStandardMaterial({map:t,roughness:.92})}
 function plasterMat(baseCol,tones){const t=G.texture(256,256,(c,w,h)=>{c.fillStyle=baseCol;c.fillRect(0,0,w,h);for(let i=0;i<220;i++){c.fillStyle=tones[i%tones.length];c.fillRect((i*73)%w,(i*37)%h,10+((i*19)%27),1+((i*13)%4))}for(let i=0;i<160;i++){c.fillStyle=i%2?'#ffffff18':'#00000010';c.fillRect((i*53)%w,(i*97)%h,2+((i*11)%5),2)}for(let i=0;i<9;i++){c.fillStyle='#0000000c';c.fillRect((i*29)%w,0,1.0,h)}});t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2.2,2.2);t.needsUpdate=true;return new T.MeshStandardMaterial({map:t,roughness:.95})}
 const wallMats=[
  brickMat(['#9b9b93','#a5a49b','#93928b','#aeaba1','#9a988f'],'#696b67'),
  brickMat(['#b29a80','#a98f77','#bca68c','#a38a72'],'#7e7063'),
  plasterMat('#d9d3c4',['#e4ded0','#d0c8b7','#ded6c6','#c9c0ad']),
  plasterMat('#cfc5b1',['#d9cfbd','#c6bba6','#d2c8b5','#beb29c'])
 ]

 function road(id){return C.roads.find(x=>x.id===id)}
 function zAtX(id,x){const p=road(id).pts;for(let i=0;i+1<p.length;i++){const a=p[i],b=p[i+1];if((a[0]-x)*(b[0]-x)<=0&&Math.abs(b[0]-a[0])>1e-6){const t=(x-a[0])/(b[0]-a[0]);return {z:a[1]+(b[1]-a[1])*t,d:(b[1]-a[1])/(b[0]-a[0])}}}return null}
 function xAtZ(id,z){const p=road(id).pts;for(let i=0;i+1<p.length;i++){const a=p[i],b=p[i+1];if((a[1]-z)*(b[1]-z)<=0&&Math.abs(b[1]-a[1])>1e-6){const t=(z-a[1])/(b[1]-a[1]);return {x:a[0]+(b[0]-a[0])*t,d:(b[0]-a[0])/(b[1]-a[1])}}}return null}
 function curveH(id,x0,x1,side,off,step=3){const a=Math.min(x0,x1),b=Math.max(x0,x1),out=[];for(let x=a;x<=b+1e-6;x+=step){const q=zAtX(id,Math.min(x,b));if(!q)continue;const l=Math.hypot(1,q.d);out.push({x:x+side*(-q.d/l)*off,z:q.z+side*(1/l)*off})}return out}
 function curveV(id,z0,z1,side,off,step=3){const a=Math.min(z0,z1),b=Math.max(z0,z1),out=[];for(let z=a;z<=b+1e-6;z+=step){const q=xAtZ(id,Math.min(z,b));if(!q)continue;const l=Math.hypot(1,q.d);out.push({x:q.x+side*(1/l)*off,z:z+side*(-q.d/l)*off})}return out}
 function pathLen(p){let n=0;for(let i=1;i<p.length;i++)n+=Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z);return n}
 function onCarriage(x,z){for(const e of C.edges){const w=C.roads[e.wi];if(!w)continue;if(C.segNearest(x,z,e.ax,e.az,e.bx,e.bz).d<w.width/2+r+.12)return true}return false}
 function pathReason(p){if(pathLen(p)<5)return 'too-short';for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],l=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(l/1.2));for(let k=0;k<=n;k++){const t=k/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;const w=wallsList.find(w=>C.penetrate(x,z,r,w));if(w)return 'wall '+w.type+'@'+x.toFixed(1)+','+z.toFixed(1)+' ['+[w.x,w.z,w.w,w.d].map(v=>+(v||0).toFixed(1)).join(',')+']';for(const e of C.edges){const rw=C.roads[e.wi];if(!rw)continue;if(C.segNearest(x,z,e.ax,e.az,e.bx,e.bz).d<rw.width/2+r+.12)return 'road '+rw.id+'@'+x.toFixed(1)+','+z.toFixed(1)}}}return ''}
 function makePath(zone,name,pts){const p={zone,name,pts:pts.map(q=>({x:+q.x.toFixed(2),z:+q.z.toFixed(2)}))};p.len=+pathLen(p.pts).toFixed(2);const bad=pathReason(p.pts);if(bad){stats.invalid.push({zone,name,bad});return null}stats.paths.push(p);return p}
 function nearOther(x,z,selfId,pad=1.1){for(const e of C.edges){const w=C.roads[e.wi];if(!w||w.id===selfId)continue;if(C.segNearest(x,z,e.ax,e.az,e.bx,e.bz).d<w.width/2+pad)return true}return false}

 // ---------- shared grey-brick sidewalk + curb ribbons -----------------------
 const walkMat=paving.clone();walkMat.side=T.DoubleSide;walkMat.name='district sidewalk'
 const curbMat=new T.MeshStandardMaterial({color:0xa29e94,roughness:.93,side:T.DoubleSide})
 function addRibbon(g,ptsA,ptsB,y,material,uvScale){
  if(ptsA.length!==ptsB.length||ptsA.length<2)return 0
  const pos=[],uv=[],idx=[];let n=0
  for(let i=0;i<ptsA.length-1;i++){
   const a=ptsA[i],b=ptsA[i+1],c=ptsB[i],d=ptsB[i+1]
   const mx=(a.x+b.x+c.x+d.x)/4,mz=(a.z+b.z+c.z+d.z)/4
   if(nearOther(mx,mz,g.userData.roadId,1.15))continue
   for(const [p,q] of [[a,b,c],[b,d,c]]){pos.push(p.x,y,p.z,q.x,y,q.z,c.x,y,c.z);uv.push(p.x/uvScale,p.z/uvScale,q.x/uvScale,q.z/uvScale,c.x/uvScale,c.z/uvScale);idx.push(n,n+1,n+2);n+=3}
  }
  if(!idx.length)return 0
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(pos.length).map((_,i)=>i%3===1?1:0),3));geo.setIndex(idx);geo.computeBoundingSphere()
  const m=new T.Mesh(geo,material);m.receiveShadow=true;g.add(m);return pos.length/9
 }
 function addSidewalks(id,axis,a0,a1,halfW,inner,outer){
  const g=group(statics);g.name='district sidewalk '+id;g.userData.roadId=id
  const cur=axis==='x'?curveH:curveV
  for(const side of [-1,1]){
   const A=cur(id,a0,a1,side,inner,4),B=cur(id,a0,a1,side,outer,4)
   const C1=cur(id,a0,a1,side,inner-.02,4),C2=cur(id,a0,a1,side,inner+.18,4)
   addRibbon(g,A,B,.019,walkMat,3.1);addRibbon(g,C1,C2,.037,curbMat,2)
  }
  if(g.children.length){freeze(g,cullRange()+70);stats.sidewalkMeshes+=g.children.length}else g.removeFromParent()
 }

 // ---------- generic low-rise infill: blank bands only, never named shops ------
 function addClassicBuilding(parent,{w,d,h,kind}){
  const g=group(parent),sh=kind==='shop',front=d/2
  const gc=()=>rnd()<.14?litGlass:glassCols[Math.floor(rnd()*glassCols.length)]
  // Front window: light frame, glass, two mullions, optional half-drawn blind, sill.
  function win(x,y,ww,hh){
   box(g,x,y,front+.02,ww+.27,hh+.27,.07,0xcac2b2)
   box(g,x,y,front+.085,ww,hh,.08,gc())
   box(g,x,y,front+.131,.065,hh,.035,trim)
   box(g,x,y,front+.131,ww,.055,.035,trim)
   if(rnd()<.32){const bh=hh*(.22+rnd()*.3);box(g,x,y+hh/2-bh/2-.035,front+.14,ww*.86,bh,.03,rnd()<.5?0xbeb49e:0xa9a798)}
   box(g,x,y-hh/2-.1,front+.105,ww+.32,.1,.24,trim)
  }
  function sideWin(sx,y,zc){
   box(g,sx*(w/2+.022),y,zc,.09,1.56,1.29,trim)
   box(g,sx*(w/2+.075),y,zc,.07,1.33,1.06,gc())
   box(g,sx*(w/2+.117),y,zc,.03,1.33,.055,trim)
   box(g,sx*(w/2+.117),y,zc,.03,.05,1.06,trim)
   box(g,sx*(w/2+.1),y-.79,zc,.22,.1,1.31,trim)
   if(rnd()<.28){const bh=.42;box(g,sx*(w/2+.125),y+1.33/2-bh/2-.02,zc,.03,bh,1.02,rnd()<.5?0xbeb49e:0xa9a798)}
  }
  const wallMat=wallMats[Math.floor(rnd()*wallMats.length)]
  box(g,0,h/2,0,w,h,d,wallMat)
  // stone plinth wraps street front and both gable ends
  box(g,0,.42,front+.05,w*.94,.84,.16,base)
  for(const sx of [-1,1])box(g,sx*(w/2+.024),.42,0,.14,.84,d*.94,base)
  box(g,0,3.36,front+.045,w-.62,.56,.14,signCols[Math.floor(rnd()*signCols.length)])
  box(g,0,3.69,front+.11,w-.35,.085,.2,trim)
  box(g,0,3.02,front+.07,w-.7,.08,.2,trim)
  for(const s of [-1,1])box(g,s*(w/2-.16),h/2,front+.045,.24,h,.15,trim)
  const floors=Math.max(2,Math.floor((h-3.3)/2.75))
  if(sh){
   const bandGlass=gc()
   box(g,0,1.64,front+.08,w*.84,2.28,.12,bandGlass)
   const m=Math.max(2,Math.round(w/2.6))
   for(let k=0;k<=m;k++)box(g,-w*.42+(w*.84)*k/m,1.64,front+.14,.095,2.34,.12,trim)
   box(g,0,2.79,front+.1,w*.88,.1,.24,trim);box(g,0,2.24,front+.12,w*.9,.07,.16,0xd7d0c2)
   // recessed entrance, its frame, handle, small flat canopy on brackets, threshold + step
   const dx=-w*.22
   box(g,dx,1.28,front+.135,1.28,2.42,.07,0xbcb4a4)
   box(g,dx,1.22,front+.18,1.01,2.2,.07,0x28353a)
   box(g,dx+.34,1.16,front+.222,.055,.34,.04,0xc5a66a)
   box(g,dx,2.9,front+.47,w*.34,.12,.94,0x4d5150)
   for(const s of [-1,1])box(g,dx+s*w*.13,2.73,front+.48,.06,.42,.06,0x4d5150)
   box(g,0,.11,front+.42,w*.86,.18,.62,base)
   box(g,0,.045,front+.57,w*.9,.09,.3,0xa9a396)
  }else{
   const door=-w*.24
   box(g,door,1.2,front+.03,1.3,2.46,.07,trim)
   box(g,door,1.17,front+.09,1.02,2.3,.09,0x473b32)
   box(g,door+.32,1.16,front+.15,.055,.34,.035,0xba9c68)
   box(g,door,2.52,front+.28,1.72,.14,.74,0x848176)
   box(g,door,2.4,front+.62,.08,.24,.08,0x848176)
   box(g,door,.1,front+.44,1.56,.16,.8,base)
   for(const sx of [1,2])win(sx*w*.25,1.68,1.2,1.35)
  }
  // side face windows detail the gable ends so row ends do not read as one flat wall
  for(const sx of [-1,1]){
   for(let fl=1;fl<floors;fl++){const y=4.35+(fl-1)*2.76+1.2;sideWin(sx,y,d*.21);sideWin(sx,y,-d*.21)}
   sideWin(sx,1.85,0)
  }
  for(let fl=1;fl<floors;fl++){
   const y=4.35+(fl-1)*2.76,bays=Math.max(1,Math.floor((w-1.1)/2.45)),step=(w-1.5)/bays
   for(let k=0;k<bays;k++){const x=-w/2+.75+step*(k+.5);win(x,y+1.2,1.28,1.54)}
   box(g,0,y+.12,front+.04,w-.16,.12,.19,trim);box(g,0,y+2.16,front+.03,w-.32,.09,.16,0xb2a994)
  }
  // brackets under the cornice + stone capitals on the pilasters
  for(const k of [-.37,-.12,.12,.37])box(g,k*w,h-.68,front+.15,.25,.56,.3,trim)
  for(const sx of [-1,1])for(let k=0;k<3;k++)box(g,sx*(w/2-.16),.7+k*1.25,front+.12,.36,.22,.32,trim)
  box(g,0,h-.12,0,w+.26,.26,d+.26,0x655f54);box(g,0,h+.16,0,w*.92,.18,d*.9,roofCols[Math.floor(rnd()*roofCols.length)])
  box(g,0,h+.11,front+.07,w-.38,.26,.2,roofCols[Math.floor(rnd()*roofCols.length)])
  if(rnd()<.55){const x=(rnd()-.5)*w*.5;box(g,x,h+.55,-d*.22,1.25,.55,.8,0xada99f);box(g,x,h+.88,-d*.22,1.38,.13,.9,0x726e64)}
  return g
 }
 // ---------- five visibly different street-building types -------------------
 // 0 classic flat-roof mixed frontage (above)
 // 1 grey-brick roller-shutter townhouse
 // 2 single-storey courtyard house: pitched roof, compound wall and gate
 // 3 three-storey pale block with a set-back top floor and roof terrace
 // 4 warm-brick mixed-use house with shopfront, awning and balcony
 // All are unlabelled, generic approximations; no brand names or colours are invented.
 const pyrGeo=new T.ConeGeometry(1,1,4,1)
 function vGlass(){return rnd()<.14?litGlass:glassCols[Math.floor(rnd()*glassCols.length)]}
 function winFace(g,x,y,ww,hh,zc,glass,lod=false){
  if(lod){box(g,x,y,zc,ww,hh,.06,glass);return}
  box(g,x,y,zc+.01,ww+.24,hh+.24,.06,0xcac2b2)
  box(g,x,y,zc+.055,ww,hh,.075,glass)
  box(g,x,y,zc+.105,.065,hh,.03,trim)
  box(g,x,y,zc+.105,ww,.055,.03,trim)
  box(g,x,y-hh/2-.09,zc+.075,ww+.3,.1,.22,trim)
 }
 function sideWinFace(g,sx,xSide,y,zc,ww,hh,glass,lod=false){
  if(lod){box(g,sx*(xSide+.02),y,zc,.05,hh,ww,glass);return}
  box(g,sx*(xSide+.015),y,zc,.07,hh+.22,ww+.22,0xcac2b2)
  box(g,sx*(xSide+.06),y,zc,.065,hh,ww,glass)
  box(g,sx*(xSide+.1),y,zc,.03,hh,.055,trim)
  box(g,sx*(xSide+.1),y,zc,.03,.055,ww,trim)
  box(g,sx*(xSide+.08),y-hh/2-.09,zc,.18,.1,ww+.2,trim)
 }
 function acUnit(g,x,y,z,ry=0,lod=false){
  const p=group(g,x,y,z,ry)
  box(p,0,0,0,.62,.43,.29,0xc7cbc8)
  if(!lod)for(let k=-2;k<=2;k++)box(p,k*.1,.045,.155,.035,.28,.02,0x8d9493)
  box(p,0,.245,0,.7,.04,.35,0x6d7372)
  box(p,0,-.27,0,.52,.07,.36,0x666c6b)
 }
 function rollerShutter(g,x,y,z,sw,sh,lod=false,col=0xa9a79d){
  box(g,x,y,z,sw+.26,sh+.26,.11,0x737673)
  box(g,x,y,z+.06,sw,sh,.07,col)
  if(!lod){
   for(let yy=y-sh/2+.28;yy<y+sh/2-.08;yy+=.27)box(g,x,yy,z+.1,sw-.07,.035,.025,0x9c9990)
   box(g,x,y-sh/2-.07,z+.1,sw+.18,.09,.17,0x7e817e)
   box(g,x,y+sh/2+.07,z+.07,sw+.2,.08,.17,0x8b8d88)
  }
 }
 function addGreyBrickTownhouse(parent,{w,d,h,kind,lod=false}){
  const g=group(parent),front=d/2
  box(g,0,h/2,0,w,h,d,wallMats[0])
  box(g,0,.36,front+.05,w*.96,.72,.15,base)
  for(const sx of [-1,1])box(g,sx*(w/2+.025),.36,0,.14,.72,d*.94,base)
  box(g,0,2.98,front+.06,w-.72,.44,.13,signCols[Math.floor(rnd()*signCols.length)])
  box(g,0,3.27,front+.12,w-.42,.08,.19,trim)
  const n=w>13.2?2:1,usable=w-1.05,sw=(usable-(n-1)*.35)/n
  const shutterCols=[0xaaa79d,0x9fa39d,0xb5ad9d]
  for(let i=0;i<n;i++){
   const sx=-usable/2+sw/2+i*(sw+.35)
   rollerShutter(g,sx,1.55,front+.075,sw,2.32,lod,shutterCols[Math.floor(rnd()*shutterCols.length)])
  }
  const bays=Math.max(2,Math.floor((w-1.2)/2.55)),step=(w-1.7)/bays
  for(let k=0;k<bays;k++)winFace(g,-w/2+.85+step*(k+.5),4.55,1.2,1.5,front+.04,vGlass(),lod)
  box(g,0,3.36,front+.03,w-.2,.09,.17,trim)
  box(g,0,h-.09,0,w+.2,.2,d+.2,0x5b5852)
  box(g,0,h+.11,0,w-.38,.16,d-.32,roofCols[Math.floor(rnd()*roofCols.length)])
  for(const s of [-1,1])for(let k=0;k<2;k++)box(g,s*(w/2-.14),.8+k*1.5,front+.1,.24,.28,.25,trim)
  // Outdoor air-conditioning units: one at each shopfront shoulder and one on a gable.
  acUnit(g,-w*.35,3.5,front+.23,0,lod)
  acUnit(g,w*.35,5.2,front+.23,0,lod)
  if(!lod)acUnit(g,w/2+.22,4.8,-d*.22,PI/2,false)
  for(const sx of [-1,1])for(const zc of [d*.2,-d*.2]){sideWinFace(g,sx,w/2,4.55,zc,1.18,1.45,vGlass(),lod);sideWinFace(g,sx,w/2,1.75,zc,1.08,1.3,vGlass(),lod)}
  return g
 }
 function addCourtyardHouse(parent,{w,d,h,kind,lod=false}){
  const g=group(parent),front=d/2
  const yardD=Math.min(4.3,Math.max(2.8,d*.42)),houseD=Math.max(4.6,d-yardD)
  const hw=Math.max(5.6,w-1.0),hh=Math.max(2.9,Math.min(h,3.5))
  const houseZ=-yardD/2,houseFront=front-yardD,sideGap=Math.max(.5,(w-hw)/2)
  const mat=wallMats[2+Math.floor(rnd()*2)],roofC=roofCols[Math.floor(rnd()*roofCols.length)]
  box(g,0,hh/2,houseZ,hw,hh,houseD,mat)
  box(g,0,.28,houseZ,hw+.06,.56,houseD+.06,base)
  box(g,0,hh+.06,houseZ,hw+.35,.14,houseD+.35,0x77736a)
  // Low-poly hipped tile roof, deliberately unlike the flat shop roofs.
  const roof=add(g,pyrGeo,G.mat(roofC),0,hh+.47,houseZ)
  roof.scale.set((hw/2+.36)/.7071,.94,(houseD/2+.36)/.7071);roof.rotation.y=PI/4
  box(g,0,hh+.96,houseZ,.28,.12,.28,0x4f4d48)
  const fz=houseFront+.05
  if(lod){
   box(g,-hw*.2,1.2,fz,.95,2.1,.08,0x5b3d2c)
   box(g,hw*.25,1.45,fz,1.35,1.2,.07,0x41535d)
  }else{
   box(g,-hw*.2,1.22,fz,.92,2.2,.09,trim);box(g,-hw*.2,1.16,fz+.06,.78,2.02,.08,0x5b3d2c)
   winFace(g,hw*.25,1.45,1.3,1.1,fz+.02,vGlass(),false)
   box(g,hw*.25,.66,fz+.06,1.45,.12,.22,base)
  }
  // Compound wall along the street and both sides, leaving a roofed gate.
  const wallH=1.15,wallT=.2,xL=-w/2+.12,xR=w/2-.12,gx=-w*.14,gateW=1.55,zWall=front-.12
  for(const [x0,x1] of [[xL,gx-gateW/2],[gx+gateW/2,xR]])if(x1-x0>.15){
   box(g,(x0+x1)/2,wallH/2,zWall,x1-x0,wallH,wallT,wallMats[0])
   box(g,(x0+x1)/2,wallH+.06,zWall,x1-x0+.1,.1,wallT+.1,0x6d6860)
  }
  for(const sx of [-1,1]){
   const len=zWall-houseFront
   if(len>.2){box(g,sx*(w/2-.12),wallH/2,(zWall+houseFront)/2,wallT,wallH,len,wallMats[0]);box(g,sx*(w/2-.12),wallH+.06,(zWall+houseFront)/2,wallT+.1,.1,len+.1,0x6d6860)}
  }
  box(g,gx-gateW/2,wallH/2+.05,zWall,.24,wallH+.1,.26,0x8b7867)
  box(g,gx+gateW/2,wallH/2+.05,zWall,.24,wallH+.1,.26,0x8b7867)
  box(g,gx,wallH/2-.05,zWall+.01,gateW-.22,wallH-.18,.08,0x5f4331)
  // Gate canopy.
  const cap=add(g,pyrGeo,G.mat(0x55524c),gx,wallH+.33,zWall)
  cap.scale.set((gateW/2+.25)/.7071,.38,.52/.7071);cap.rotation.y=PI/4
  // Small yard planting strip and a service door, visible above the compound wall.
  box(g,0,.09,houseFront-yardD*.45,w-.7,.18,Math.max(.6,yardD*.45),0x7e7c72)
  for(const sx of [-1,1])sideWinFace(g,sx,hw/2,hh*.55,houseZ+houseD*.18,1.1,1.0,vGlass(),lod)
  return g
 }
 function addSetbackBlock(parent,{w,d,h,kind,lod=false}){
  const g=group(parent),front=d/2
  const lowH=Math.max(5.9,Math.min(6.5,h-3.2)),upperH=Math.max(2.6,h-lowH)
  const upperD=Math.max(4.2,d-2.8),upperW=Math.max(6.2,w*.78),setBack=1.4
  const upperZ=front-setBack-upperD/2,mat=wallMats[2+Math.floor(rnd()*2)]
  const sh=kind==='shop'
  box(g,0,lowH/2,0,w,lowH,d,mat)
  box(g,0,lowH+.1,0,w+.12,.2,d+.12,0x8f8c83)
  box(g,0,lowH+upperH/2,upperZ,upperW,upperH,upperD,mat)
  box(g,0,lowH+upperH+.12,upperZ,upperW+.18,.22,upperD+.18,roofCols[Math.floor(rnd()*roofCols.length)])
  box(g,0,3.0,front+.06,w-.72,.44,.13,signCols[Math.floor(rnd()*signCols.length)])
  box(g,0,3.3,front+.12,w-.42,.08,.19,trim)
  if(sh){
   box(g,0,1.6,front+.07,w*.82,2.2,.12,vGlass())
   const m=Math.max(2,Math.round(w/2.5))
   for(let k=0;k<=m;k++)box(g,-w*.41+w*.82*k/m,1.6,front+.13,.09,2.28,.12,trim)
   box(g,0,2.78,front+.09,w*.86,.1,.24,trim)
   box(g,-w*.2,1.2,front+.15,1.1,2.3,.1,0x39474c);box(g,-w*.2,2.6,front+.3,1.7,.13,.66,0x505654)
  }else{
   box(g,-w*.24,1.2,front+.04,1.28,2.42,.08,trim);box(g,-w*.24,1.17,front+.1,1.0,2.26,.09,0x473b32)
   box(g,-w*.24,2.5,front+.28,1.7,.14,.74,0x848176)
   for(const k of [1,2])winFace(g,k*w*.24,1.7,1.2,1.3,front+.04,vGlass(),lod)
  }
  const lowerBays=Math.max(2,Math.floor((w-1.2)/2.6)),lstep=(w-1.7)/lowerBays
  for(let k=0;k<lowerBays;k++)winFace(g,-w/2+.85+lstep*(k+.5),4.55,1.2,1.5,front+.04,vGlass(),lod)
  const upperFront=upperZ+upperD/2+.05
  const upBays=Math.max(2,Math.floor((upperW-1)/2.1)),ustep=(upperW-1.2)/upBays
  for(let k=0;k<upBays;k++)winFace(g,-upperW/2+.6+ustep*(k+.5),lowH+upperH*.55,1.1,1.35,upperFront,vGlass(),lod)
  box(g,0,lowH+upperH*.2,upperFront-.02,upperW-.1,.08,.18,trim)
  for(const sx of [-1,1])for(let k=0;k<2;k++){sideWinFace(g,sx,w/2,4.55,(k?-.22:.22)*d,1.15,1.4,vGlass(),lod);sideWinFace(g,sx,w/2,1.75,(k?-.22:.22)*d,1.08,1.28,vGlass(),lod);sideWinFace(g,sx,upperW/2,lowH+upperH*.55,upperZ+(k?-.22:.22)*upperD,1.0,1.15,vGlass(),lod)}
  // Roof-terrace railing along the front and returns; simpler in LOD.
  const railC=0x4a4f4e,railZ=front-.16,railY=lowH+.58,span=w-.36
  box(g,0,railY,railZ,span,.07,.07,railC)
  const posts=lod?4:Math.max(4,Math.round(span/1.25))
  for(let k=0;k<=posts;k++)box(g,-span/2+span*k/posts,railY-.25,railZ,.06,.5,.06,railC)
  for(const sx of [-1,1]){
   box(g,sx*span/2,railY,(railZ+front-setBack)/2,.06,.07,setBack+.02,railC)
   box(g,sx*span/2,railY-.25,(railZ+front-setBack)/2,.06,.5,.06,railC)
  }
  acUnit(g,w*.44,lowH+.35,front-.72,0,lod)
  if(!lod)acUnit(g,w*.36,lowH+upperH*.25,upperFront+.12,0,false)
  return g
 }
 function addWarmBrickMixed(parent,{w,d,h,kind,lod=false}){
  const g=group(parent),front=d/2,sh=kind==='shop'||rnd()<.55
  box(g,0,h/2,0,w,h,d,wallMats[1])
  box(g,0,.36,front+.05,w*.96,.72,.15,base)
  for(const sx of [-1,1])box(g,sx*(w/2+.025),.36,0,.14,.72,d*.94,base)
  box(g,0,3.24,front+.06,w-.72,.42,.13,signCols[Math.floor(rnd()*signCols.length)])
  box(g,0,3.5,front+.12,w-.42,.08,.19,trim)
  if(sh){
   box(g,w*.12,1.55,front+.07,w*.55,2.2,.12,vGlass())
   for(let k=0;k<=3;k++)box(g,w*.12-w*.275+w*.55*k/3,1.55,front+.13,.09,2.26,.12,trim)
   box(g,-w*.28,1.2,front+.05,1.18,2.4,.08,trim);box(g,-w*.28,1.17,front+.11,.95,2.22,.09,0x3d4c51)
   box(g,w*.1,2.79,front+.34,w*.5,.1,.84,0x4f5b52)
  }else{
   box(g,-w*.22,1.2,front+.04,1.28,2.42,.08,trim);box(g,-w*.22,1.17,front+.1,1.0,2.26,.09,0x473b32)
   winFace(g,w*.2,1.7,1.35,1.35,front+.04,vGlass(),lod)
   box(g,-w*.22,2.52,front+.28,1.72,.14,.74,0x848176)
  }
  const bays=Math.max(2,Math.floor((w-1.2)/2.6)),step=(w-1.7)/bays
  for(let k=0;k<bays;k++)winFace(g,-w/2+.85+step*(k+.5),4.75,1.18,1.42,front+.04,vGlass(),lod)
  // Balcony on the upper floor, clear of the blank sign band.
  const balX=-w*.12,balW=Math.max(2.6,w*.34),balZ=front+.36
  box(g,balX,3.62,balZ,balW,.13,.76,0x77736a)
  box(g,balX,4.35,balZ+.34,balW,.06,.06,0x3e4443)
  for(const sx of [-1,1]){
   box(g,balX+sx*balW/2,4.05,balZ,.06,.6,.06,0x3e4443)
   box(g,balX+sx*balW/2,4.35,balZ+.18,.06,.06,.4,0x3e4443)
  }
  if(!lod){
   for(let k=1;k<5;k++)box(g,balX-balW/2+balW*k/5,4.05,balZ+.34,.04,.55,.04,0x3e4443)
   winFace(g,balX,4.72,1.15,1.4,front+.05,vGlass(),false)
  }
  box(g,0,3.03,front+.03,w-.2,.09,.17,trim)
  for(const s of [-1,1])for(let k=0;k<2;k++)box(g,s*(w/2-.14),.8+k*1.5,front+.1,.24,.28,.25,trim)
  box(g,0,h-.09,0,w+.2,.2,d+.2,0x5b5852)
  box(g,0,h+.11,0,w-.38,.16,d-.32,roofCols[Math.floor(rnd()*roofCols.length)])
  if(!lod){acUnit(g,w/2+.22,4.9,-d*.22,PI/2,false);acUnit(g,-w*.36,3.72,front+.23,0,false)}
  for(const sx of [-1,1])for(const zc of [d*.2,-d*.2]){sideWinFace(g,sx,w/2,4.75,zc,1.15,1.4,vGlass(),lod);sideWinFace(g,sx,w/2,1.75,zc,1.05,1.28,vGlass(),lod)}
  return g
 }
 function addFlatLod(parent,{w,d,h,kind}){
  const g=group(parent),front=d/2,sh=kind==='shop'
  box(g,0,h/2,0,w,h,d,wallMats[2+Math.floor(rnd()*2)])
  box(g,0,.34,front+.05,w*.95,.68,.14,base)
  box(g,0,h-.09,0,w+.2,.2,d+.2,0x5b5852)
  box(g,0,h+.1,0,w-.38,.16,d-.32,roofCols[Math.floor(rnd()*roofCols.length)])
  box(g,0,3.02,front+.06,w-.7,.42,.13,signCols[Math.floor(rnd()*signCols.length)])
  if(sh){box(g,-w*.2,1.5,front+.07,w*.42,2.2,.09,vGlass());box(g,w*.24,1.5,front+.07,w*.36,2.2,.09,0x39474c)}
  else{box(g,-w*.22,1.2,front+.04,1.2,2.3,.08,0x473b32);winFace(g,w*.18,1.65,1.25,1.25,front+.04,vGlass(),true)}
  for(let k=0;k<2;k++)winFace(g,-w*.23+k*w*.44,4.55,1.15,1.4,front+.04,vGlass(),true)
  if(!sh)winFace(g,w*.25,4.55,1.15,1.4,front+.04,vGlass(),true)
  for(const sx of [-1,1])for(const zc of [d*.2,-d*.2]){sideWinFace(g,sx,w/2,1.7,zc,1.05,1.2,vGlass(),true);sideWinFace(g,sx,w/2,4.55,zc,1.05,1.35,vGlass(),true)}
  return g
 }
 function addBuilding(parent,opts){
  const variant=opts.variant||0
  let g
  if(opts.lod&&variant===0)g=addFlatLod(parent,opts)
  else if(variant===1)g=addGreyBrickTownhouse(parent,opts)
  else if(variant===2)g=addCourtyardHouse(parent,opts)
  else if(variant===3)g=addSetbackBlock(parent,opts)
  else if(variant===4)g=addWarmBrickMixed(parent,opts)
  else g=addClassicBuilding(parent,opts)
  stats.variants[variant]=(stats.variants[variant]||0)+1
  if(opts.lod)stats.lodBuildings++
  if(opts.zone){const z=stats.variantZones[opts.zone]||(stats.variantZones[opts.zone]={});z[variant]=(z[variant]||0)+1}
  return g
 }
 // Deterministic variant cycle; every row gets all five types in turn.
 const variantPlan=[2,0,1,4,3,1,0,2,4,3,2,1,4,0,3]
 let variantCursor=0
 function nextVariant(){return variantPlan[variantCursor++%variantPlan.length]}
 function variantSize(v,d,h){
  if(v===1)return {d,h:6.8+Math.floor(rnd()*1.4)}
  if(v===2)return {d:Math.max(d,9.4),h:3.35+rnd()*.2}
  if(v===3)return {d:d+1.2,h:9.2+Math.floor(rnd()*1.4)}
  if(v===4)return {d,h:7.2+Math.floor(rnd()*1.3)}
  return {d,h}
 }
 // Low-poly tree used by the new peripheral school-side green courts (LOD).
 const liteTrunkGeo=new T.CylinderGeometry(.1,.17,1,6),liteCrownGeo=new T.IcosahedronGeometry(1,0)
 const liteCrownMats=[G.mat(0x4e6537),G.mat(0x5c7241),G.mat(0x556b36)]
 function liteTree(g,x,z,h,index,zone){
  const trunk=add(g,liteTrunkGeo,G.mat(0x5b4634),x,h*.27,z);trunk.scale.set(1,h*.54,1)
  const c1=add(g,liteCrownGeo,liteCrownMats[index%3],x,h*.62,z);c1.scale.set(h*.34,h*.28,h*.34);c1.rotation.y=index*.7
  const c2=add(g,liteCrownGeo,liteCrownMats[(index+1)%3],x+h*.1,h*.78,z-h*.06);c2.scale.set(h*.24,h*.2,h*.24);c2.rotation.y=index*.4
  Street.groundShade(g,x,z,h*.62,h*.62)
  const col=solid(x,z,.42,.42,h,'tree');if(zone)col.zone=zone;stats.props.trees++
 }
 // Keep row corners out of the full sidewalk corridor of every OTHER road,
 // not just its carriageway. Without this, a building corner can be legal for
 // the road-width test while sitting on the cross-street pavement/path.
 function rowClear(id,cx,cz,fw,fd,rot){
  const c=Math.cos(rot),s=Math.sin(rot)
  for(let ix=-1;ix<=1;ix++)for(let iz=-1;iz<=1;iz++){
   const lx=ix*fw/2,lz=iz*fd/2,x=cx+lx*c+lz*s,z=cz-lx*s+lz*c
   for(const e of C.edges){
    const rw=C.roads[e.wi];if(!rw||rw.id===id)continue
    if(C.segNearest(x,z,e.ax,e.az,e.bx,e.bz).d<rw.width/2+4.32)return false
   }
  }
  return true
 }
 function rowh(id,zone,x0,x1,side,opts={}){
  const rg=group(statics),setback=opts.setback||6.6;let x=x0,p=0
  while(x<x1-5){
   if(opts.skip&&x>=opts.skip[0]-.01&&x<opts.skip[1]){x=opts.skip[1];continue}
   let w=Math.min(x1-x,10.6+Math.floor(rnd()*5.1))
   if(opts.skip&&x<opts.skip[0]&&x+w>opts.skip[0])w=opts.skip[0]-x
   if(w<5){x=opts.skip?opts.skip[1]:x+w;continue}
   const q=zAtX(id,x+w/2);if(!q){x+=w;continue}
   const v=opts.variants?nextVariant():0
   let d=7.6+Math.floor(rnd()*2.4),h=6.9+Math.floor(rnd()*3.4)
   if(v){const sz=variantSize(v,d,h);d=sz.d;h=sz.h}
   const ang=-Math.atan(q.d),rot=side<0?ang:ang+PI
   const cz=q.z+side*(setback+d/2),cx=x+w/2,hw=Math.abs(Math.cos(rot))*w/2+Math.abs(Math.sin(rot))*d/2,hd=Math.abs(Math.sin(rot))*w/2+Math.abs(Math.cos(rot))*d/2
   if(!rowClear(id,cx,cz,w-.16,d,rot)||!vacant(cx,cz,hw,hd)){x+=w*.7;continue}
   const g=addBuilding(rg,{w:w-.16,d,h,kind:opts.kind==='resid'?'resid':(rnd()<.52?'shop':'resid'),variant:v,lod:!!opts.lod,zone})
   g.position.set(cx,0,cz);g.rotation.y=rot
   const col=solidPoly(obb(cx,cz,w-.16,d,rot),h,'infill');if(zone)col.zone=zone;p++;x+=w+(rnd()<.2?.4:0)
  }
  if(p){freeze(rg,window.compactScene?102:156);stats.buildings+=p;stats.rows++;stats.zones[zone]=(stats.zones[zone]||0)+p}else statics.remove(rg)
  return p
 }
 function rowv(id,zone,z0,z1,side,opts={}){
  const rg=group(statics),setback=opts.setback||6.6;let z=z0,p=0
  while(z<z1-5){const w=Math.min(z1-z,10.6+Math.floor(rnd()*5.1));const q=xAtZ(id,z+w/2);if(!q){z+=w;continue}
   const v=opts.variants?nextVariant():0
   let d=7.6+Math.floor(rnd()*2.4),h=6.9+Math.floor(rnd()*3.4)
   if(v){const sz=variantSize(v,d,h);d=sz.d;h=sz.h}
   const base=Math.atan(q.d),rot=side>0?-PI/2+base:PI/2+base
   const cx=q.x+side*(setback+d/2),cz=z+w/2,hw=Math.abs(Math.cos(rot))*w/2+Math.abs(Math.sin(rot))*d/2,hd=Math.abs(Math.sin(rot))*w/2+Math.abs(Math.cos(rot))*d/2
   if(!rowClear(id,cx,cz,w-.16,d,rot)||!vacant(cx,cz,hw,hd)){z+=w*.7;continue}
   const g=addBuilding(rg,{w:w-.16,d,h,kind:opts.kind==='resid'?'resid':(rnd()<.48?'shop':'resid'),variant:v,lod:!!opts.lod,zone})
   g.position.set(cx,0,cz);g.rotation.y=rot
   const col=solidPoly(obb(cx,cz,w-.16,d,rot),h,'infill');if(zone)col.zone=zone;p++;z+=w+(rnd()<.2?.4:0)
  }
  if(p){freeze(rg,window.compactScene?102:156);stats.buildings+=p;stats.rows++;stats.zones[zone]=(stats.zones[zone]||0)+p}else statics.remove(rg)
  return p
 }
 // fixed-edge row facing a courtyard/line (no road): axis is the facing axis
 function rowLine(zone,axis,face,sideSign,a0,a1,opts={}){
  const rg=group(statics),setback=opts.setback||0,set=setback;let a=a0,p=0
  while(a<a1-5){const w=Math.min(a1-a,10.6+Math.floor(rnd()*5.1));const v=opts.variants?nextVariant():0
   let d=7.6+Math.floor(rnd()*2.4),h=6.9+Math.floor(rnd()*3.4)
   if(v){const sz=variantSize(v,d,h);d=sz.d;h=sz.h}
   let cx,cz
   if(axis==='x'){cx=face+sideSign*(set+d/2);cz=a+w/2}else{cx=a+w/2;cz=face+sideSign*(set+d/2)}
   const rot=axis==='x'?(sideSign>0?-PI/2:PI/2):(sideSign>0?PI:0)
   if(!rowClear(null,cx,cz,w-.16,d,rot)||!vacant(cx,cz,axis==='x'?d/2:w/2,axis==='x'?w/2:d/2)){a+=w*.7;continue}
   const g=addBuilding(rg,{w:w-.16,d,h,kind:opts.kind==='resid'?'resid':(rnd()<.42?'shop':'resid'),variant:v,lod:!!opts.lod,zone})
   g.position.set(cx,0,cz);g.rotation.y=rot
   const col=solid(cx,cz,axis==='x'?d:w-.16,axis==='x'?w-.16:d,h,'infill');if(zone)col.zone=zone;p++;a+=w+(rnd()<.2?.4:0)
  }
  if(p){freeze(rg,window.compactScene?102:156);stats.buildings+=p;stats.rows++;stats.zones[zone]=(stats.zones[zone]||0)+p}else statics.remove(rg)
  return p
 }

 // ============================================================================
 // 1) 炸子市街: continuous west continuation + sidewalks/curbs
 // ============================================================================
 addSidewalks(401948442,'x',58,393,2.3,2.52,6.62)
 rowh(401948442,'zhazi',62,238,-1,{kind:'shop',variants:true});rowh(401948442,'zhazi',62,238,1,{variants:true})
 rowh(401948442,'zhazi',242,390,-1,{variants:true});rowh(401948442,'zhazi',242,390,1,{skip:[277,306.5],variants:true})   // north-facing school gate gap

 // 2) 小学入口: approach + road frontage + 义圣宫路 (unnamed 401948450)
 addSidewalks(401948450,'z',438,612,2.3,2.52,6.62)
 addSidewalks(401948450,'z',618,702,2.3,2.52,6.62)
 rowv(401948450,'school',446,540,-1,{kind:'resid',variants:true});rowv(401948450,'school',580,612,-1,{kind:'shop',variants:true})
 rowv(401948450,'school',530,612,1,{variants:true})
 rowv(401948450,'school',618,700,1,{kind:'resid',variants:true})
 {
  const g=group(statics);g.name='school north gate approach'
  // North-facing school frontage: continuous tile from the zhazi south sidewalk to the
  // teaching block / north-side yards, plus a pale paving walk aligned to x=school.x.
  // The whole entrance is reached from 炸子市街 (z≈524.6 at x≈292), never from the east road.
  pave(g,school.x,539.2,31.0,18.4,tile,.012)       // frontage from sidewalk (z531) to gate, meets flanking rows
  pave(g,school.x,544.8,14.16,27.6,paving,.014)    // north entrance walk (x284.88..299.04)
  pave(g,school.x,553.5,14.6,10.8,tile,.013)       // gated courtyard
  pave(g,school.x,561.2,27.6,4.3,tile,.013)        // forecourt in front of teaching block
  pave(g,school.x,569.0,28.0,12.6,tile,.012)       // under/around block
  pave(g,306.1,568.2,2.2,18.6,tile,.012)           // east side yard → 义圣宫路 sidewalk
  // gate: pillars + beam at z = z−11.44 across the north frontage (north of the name wall)
  for(const px of [283.11,300.71]){
   box(g,px,1.25,549.61,.52,2.5,.52,0x8d4a3c);box(g,px,2.58,549.61,.68,.16,.68,0xbdad91)
   solid(px,549.61,.52,.52,2.6,'school-gate')
  }
  box(g,291.96,2.75,549.61,18.2,.26,.34,0x713e31)
  // East/west courtyard low walls. They stop well north of the name wall so the
  // two public side passages are real walkable routes (the old 0.43-unit slot
  // between the wall end and the name wall was impassable at player radius).
  // Z is south-positive: the wall ends at school.z-7.35, leaving a 4.64-unit
  // gap to the name-wall north face (school.z-2.71).
  const wallZ0=school.z-16.14,wallZ1=school.z-7.35,wallCZ=(wallZ0+wallZ1)/2,wallD=wallZ1-wallZ0
  for(const px of [284.76,299.16]){
   box(g,px,1.05,wallCZ,.24,.68,wallD,0x8b6c5a)
   box(g,px,1.43,wallZ1,.4,.14,.4,0xbdad91)
   solid(px,wallCZ,.24,wallD,1.4,'school-wall')
  }
  // Clear lane boundaries outside both name-wall ends. Each lane is 2.20 units
  // clear, framed by the name wall on one side and a capped low wall on the other.
  const laneZ0=school.z-7.15,laneZ1=school.z+1.55,laneCZ=(laneZ0+laneZ1)/2,laneD=laneZ1-laneZ0
  for(const [px,lx] of [[282.55,283.76],[301.37,300.16]]){
   box(g,px,.52,laneCZ,.22,1.04,laneD,0x8f7a69)
   box(g,px,1.1,laneCZ,.32,.12,laneD+.14,0xab8e78)
   solid(px,laneCZ,.22,laneD,1.1,'school-wall')
   // tile lane around the name-wall end, tying the north gate court to the forecourt
   pave(g,lx,558.35,2.2,laneD+.2,tile,.015)
  }
  stats.schoolGate={facing:'north',normal:[0,0,-1],centerX:school.x,schoolZ:school.z,nameWallZ:school.z-2.4,signZ:school.z-2.76,nameWallYaw:PI,gateZ:school.z-11.44,spanHalf:8.8,walk:{x:school.x,fromZ:school.z-31.8,toZ:school.z-4.1},sidePassages:{zGap:+(school.z-2.71-wallZ1).toFixed(2),zFrom:+laneZ0.toFixed(2),zTo:+laneZ1.toFixed(2),west:{xFrom:282.66,xTo:284.86,clear:2.2},east:{xFrom:299.06,xTo:301.26,clear:2.2}}}
  freeze(g,130)
 }

 // ============================================================================
 // School-side back lots: the open fields west and east of the school, between
 // the real 炸子市街 and 玉皇庙街 frontages. These are game-only low-LOD
 // courtyards and shade courts, not verified buildings. They add no road edges
 // and leave the school forecourt, every OSM centreline and all existing
 // vehicle/shop anchors untouched.
 // ============================================================================
 rowLine('school','z',556,-1,214,274,{kind:'resid',variants:true,lod:true})
 rowLine('school','z',574,1,214,274,{kind:'resid',variants:true,lod:true})
 rowLine('school','z',556,-1,330,392,{kind:'resid',variants:true,lod:true})
 rowLine('school','z',574,1,330,392,{kind:'resid',variants:true,lod:true})
 {
  const g=group(statics);g.name='school-side shade courts'
  let n=0
  for(const [x0,x1] of [[218,272],[332,390]])for(const z of [562.5,568.5])for(let x=x0+4;x<x1-2;x+=13){
   const tx=x+((n%3)-1)*2.2,tz=z+((n%2)?.7:-.7)
   if(vacant(tx,tz,1.15,1.15)){liteTree(g,tx,tz,6.1+((n*1.7)%1.4),n)}
   n++
  }
  freeze(g,cullRange()+90)
 }

 // small paved alley mouth between two zhazi shop buildings (was a bare green notch)
 {const g=group(statics);pave(g,120,509.2,9.2,8.0,paving,.013);freeze(g,114)}

 // 3) 西草市街 / 东草市街 side arms of the south gate
 for(const [id,x0,x1] of [[1160853760,66,382],[704182464,435,584]]){
  addSidewalks(id,'x',x0,x1,2.3,2.52,6.62)
  rowh(id,'street',x0,x1,-1);rowh(id,'street',x0,x1,1)
 }
 // short gate-flanking frontage from the last shop block (z=700) to the forecourt edge.
 // Faces the Nandajie approach instead of leaving an open green gap beside 拱极楼.
 rowLine('street','x',424,1,702,728,{kind:'shop'})
 rowLine('street','x',382,-1,702,728,{kind:'shop'})
 {const g=group(statics);pave(g,384.8,714,6.8,27,paving,.012);pave(g,421.2,714,6.8,27,paving,.012);freeze(g,120)}
 // 4) 玉皇庙街: visual connector between Nandajie and the school block
 addSidewalks(401948444,'x',176,390,2.3,2.52,6.62)
 rowh(401948444,'zhazi',179,388,-1,{variants:true});rowh(401948444,'zhazi',179,388,1,{variants:true})

 // 5) 镇朔楼: frame the court outside the loop; 鼓楼前街 frontage
 addSidewalks(262730865,'x',333,397,3.5,3.72,6.6)
 addSidewalks(262730865,'x',447,535,3.5,3.72,6.6)
 rowh(262730865,'drum',334,397,-1);rowh(262730865,'drum',334,397,1)
 rowh(262730865,'drum',447,535,-1);rowh(262730865,'drum',447,535,1)
 rowLine('drum','x',461,1,212,280,{kind:'resid'})   // east edge facing the court
 rowLine('drum','x',379,-1,212,280,{kind:'resid'})    // west edge facing the court
 {
  const g=group(statics)
  pave(g,460,244,3.6,58,paving,.013);pave(g,380,244,3.2,58,paving,.013)
  freeze(g,126)
 }

 // 6) 清远楼: court edge rows + 灵官庙街
 rowLine('bell','x',447,1,113,151,{kind:'resid'})   // east of bell forecourt (front faces west)
 rowLine('bell','x',405,-1,113,151,{kind:'resid'})    // west edge (front faces east)
 addSidewalks(426235551,'x',438,586,2.3,2.52,6.62)
 rowh(426235551,'bell',438,586,-1);rowh(426235551,'bell',438,586,1)
 addSidewalks(205935790,'z',150,205,3.5,3.72,6.6)
 rowh(205935790,'bell',152,204,-1);rowh(205935790,'bell',152,204,1)
 {
  const g=group(statics);g.name='bell court low walls'
  // The east wall stays continuous. The west wall keeps a clear gap where the
  // real OSM residential way 1116466405 enters the bell-tower forecourt; the old
  // full-length wall silently crossed that mapped road.
  for(const [x,z0,z1] of [[447.7,114,151],[403.9,114,132.0],[403.9,141.2,151]]){
   box(g,x,1.05,(z0+z1)/2,.32,2.1,z1-z0,0xa59c8b)
   solid(x,(z0+z1)/2,.32,z1-z0,2.1,'bell-wall')
  }
  freeze(g,126)
 }

 // ============================================================================
 // 宣府大街 and 拱极楼 exterior: low-LOD streetscape approximations. These are
 // generic, unlabelled game scenery; no real shop names, brands or historical
 // claims are added. Real OSM carriageways, the mapped parks/water and the
 // established 南大街 frontage are untouched.
 // ============================================================================
 {
  // 宣府大街 is mapped as two real carriageways. Sidewalks/curbs are only kept
  // on their outer edges because addRibbon() skips the median near the other way.
  addSidewalks(1156490964,'x',40,760,4.5,4.72,8.82)
  addSidewalks(1156490949,'x',40,760,4.5,4.72,8.82)
  rowh(1156490964,'xuanfu',180,760,-1,{setback:9.8,variants:true,lod:true})
  rowh(1156490949,'xuanfu',180,760,1,{setback:9.8,variants:true,lod:true})
  // Low-LOD back lots 34 units behind the frontage close the visible empty fields
  // without inventing any street or road link. Existing OSM cross streets remain
  // open because rowClear() still checks every other road's full sidewalk corridor.
  rowh(1156490964,'xuanfu',180,760,-1,{setback:34,variants:true,lod:true,kind:'resid'})
  rowh(1156490949,'xuanfu',180,760,1,{setback:34,variants:true,lod:true,kind:'resid'})
  // The north side of 万字会街 closes the southern field from the east side;
  // its sidewalks stop before the validated 南大街 shopfront corridor.
  addSidewalks(1160853755,'x',450,760,2.3,2.52,6.62)
  rowh(1160853755,'xuanfu',450,760,-1,{setback:6.6,variants:true,lod:true,kind:'resid'})
  {
   const g=group(statics);g.name='xuanfu street trees';let n=0
   for(const [id,side] of [[1156490964,-1],[1156490949,1]]){
    for(let x=48;x<=752;x+=23){
     const q=zAtX(id,x);if(!q)continue
     const l=Math.hypot(1,q.d),tx=x+side*(-q.d/l)*7.6,tz=q.z+side*(1/l)*7.6
     if(!vacant(tx,tz,1.16,1.16))continue
     liteTree(g,tx,tz,6.2+((n%6)*.24),n,'xuanfu');n++
    }
    for(let x=64;x<=736;x+=27){
     const q=zAtX(id,x);if(!q)continue
     const l=Math.hypot(1,q.d),tx=x+side*(-q.d/l)*23,tz=q.z+side*(1/l)*23
     if(!vacant(tx,tz,1.16,1.16))continue
     liteTree(g,tx,tz,6.0+((n%5)*.24),n,'xuanfu');n++
    }
   }
   freeze(g,cullRange()+100)
  }
 }
 {
  // The open land east of 拱极楼 is beside the public park/sports-ground side of
  // the city. Keep the field itself as low-poly public green + a simple oval
  // recreation ground instead of inventing buildings on it. A low-LOD row is
  // placed only on the built-up north side of 府城南大街.
  addSidewalks(1156490966,'x',430,570,4.5,4.72,8.82)
  addSidewalks(1116466407,'z',744,850,4.5,4.72,8.82)
  rowh(1156490966,'gate',440,745,-1,{setback:9.8,variants:true,lod:true,kind:'resid'})
  {
   const g=group(statics);g.name='gate-south public green (game approximation)'
   const cx=494,cz=775,rx=43,rz=19.5
   const ring=(r0,r1,color,y)=>{const m=add(g,new T.RingGeometry(r0,r1,72),G.mat(color),cx,y,cz);m.rotation.x=-PI/2;m.scale.set(rx,rz,1);return m}
   ring(1,1.045,0xb4afa2,.020)          // low kerb/apron
   ring(.84,1,0xa96b4d,.028)            // running track
   ring(.905,.918,0xd9ccb1,.031)        // one painted lane line
   const lawn=add(g,new T.CircleGeometry(.84,64),G.mat(0x5e7d4e),cx,.030,cz);lawn.rotation.x=-PI/2;lawn.scale.set(rx,rz,1)
   box(g,cx,.033,cz,.11,.012,rz*1.5,0xe2d8c0)
   const cc=add(g,new T.RingGeometry(.86,1,40),G.mat(0xe2d8c0),cx,.034,cz);cc.rotation.x=-PI/2;cc.scale.set(2.0,2.0,1)
   for(const px of [470,518])pave(g,px,749.2,2.1,19.2,paving,.026) // public access walks
   freeze(g,cullRange()+90)
   stats.gateGreen={x:cx,z:cz,rx,rz,trackInset:.84,kind:'public green / simple sports ground, game approximation'}
  }
  {
   const g=group(statics);g.name='gate-south shade trees';let n=0
   const cx=494,cz=775,rx=43,rz=19.5
   for(let x=434;x<=556;x+=15.5){
    const q=zAtX(1156490966,x);if(!q)continue
    const l=Math.hypot(1,q.d),tx=x-q.d/l*10.6,tz=q.z+10.6/l
    if(vacant(tx,tz,1.18,1.18)){liteTree(g,tx,tz,6.2+((n%5)*.22),n,'gate');n++}
   }
   for(let z=758;z<=836;z+=16){
    const q=xAtZ(1116466407,z);if(!q)continue
    const l=Math.hypot(1,q.d),tx=q.x-10.6/l,tz=z+q.d/l*10.6
    if(vacant(tx,tz,1.18,1.18)){liteTree(g,tx,tz,6.2+((n%5)*.22),n,'gate');n++}
   }
   // Sparse shade trees around the recreation ground, outside the track.
   for(let k=0;k<10;k++){
    const a=(k/10)*PI*2+.35,x=cx+Math.cos(a)*(rx+2.8),z=cz+Math.sin(a)*(rz+2.8)
    if(!vacant(x,z,1.18,1.18))continue
    liteTree(g,x,z,6.0+((n%5)*.22),n,'gate');n++
   }
   freeze(g,cullRange()+96)
  }
 }

 // ============================================================================
 // Small real-world-style street furniture. Shared materials + one frozen
 // batch per street (not individual draw calls); kept sparse and clear of paths.
 // ============================================================================
 {
  const pg={},bushGeo=new T.IcosahedronGeometry(1,0)
  const pgrp=z=>pg[z]||(pg[z]=group(statics))
  function lamp(z,x,zz){Street.light(pgrp(z),x,zz,0,solid);stats.props.lamps++}
  function bin(z,x,zz){const g=pgrp(z);box(g,x,.42,zz,.47,.84,.47,0x3d4945);box(g,x,.86,zz,.52,.08,.52,0x4d5751);box(g,x,.92,zz,.3,.05,.3,0x2d3532);for(const k of [-1,0,1])box(g,x,.42,zz+k*.15,.5,.05,.035,0x2c3834);solid(x,zz,.48,.48,.95,'bin');stats.props.bins++}
  function bed(z,x,zz,w=2.1,d=.72,rot=0){const g=pgrp(z);box(g,x,.27,zz,w,.54,d,0x9a958a);box(g,x,.51,zz,w+.1,.09,d+.1,0xb1aca1);box(g,x,.56,zz,w-.22,.08,d-.16,0x5a4c3d)
   for(const [k,sc,cc] of [[-.28,.30,0x4f6639],[0,.35,0x5d7443],[.28,.28,0x475d34]]){const m=add(g,bushGeo,cc,x+k*w,.69,zz);m.scale.set(sc,sc*.8,sc);m.rotation.y=k*5.1}
   for(let i=0;i<6;i++)box(g,x+(i-2.5)*w*.14,.86,zz+((i%2)?.11:-.09),.11,.11,.11,[0xc7915d,0xb05852,0xd6bd69,0xd8d4c0][i%4])
   solidPoly(obb(x,zz,w,d,rot),.62,'flowerbed');stats.props.beds++}
  const lampH=(id,zone,x,side,off=2.95)=>{const q=zAtX(id,x);if(q)lamp(zone,x,q.z+side*off)}
  const binH=(id,zone,x,side,off=5.9)=>{const q=zAtX(id,x);if(q)bin(zone,x,q.z+side*off)}
  const bedH=(id,zone,x,side,off=5.95,w=2.1,d=.72)=>{const q=zAtX(id,x);if(q)bed(zone,x,q.z+side*off,w,d,-Math.atan(q.d||0))}
  const lampV=(id,zone,zz,side,off=2.95)=>{const q=xAtZ(id,zz);if(q)lamp(zone,q.x+side*off,zz)}
  const binV=(id,zone,zz,side,off=5.9)=>{const q=xAtZ(id,zz);if(q)bin(zone,q.x+side*off,zz)}
  // 炸子市街: curb-side lamps, two bins by shop fronts, low shrubs/flowers by the fronts
  for(const [x,s] of [[92,1],[166,-1],[264,1],[340,-1]])lampH(401948442,'zhazi',x,s)
  binH(401948442,'zhazi',124,1);binH(401948442,'zhazi',295,-1)
  bedH(401948442,'zhazi',82,-1);bedH(401948442,'zhazi',210,1);bedH(401948442,'zhazi',350,-1)
  // school: east-road lamps/bin kept, plus north-gate lamps and 4 low flowerbeds on the north forecourt
  lampV(401948450,'school',590,1);lampV(401948450,'school',660,-1)
  lampH(401948442,'school',279.2,1);lampH(401948442,'school',304.6,1)
  binV(401948450,'school',548,1)
  bed('school',286.2,546.4,2.0,.72);bed('school',297.8,546.4,2.0,.72)
  bed('school',287.0,556.2,2.0,.72);bed('school',296.9,556.2,2.0,.72)
  // gate side arms
  lampH(1160853760,'street',150,-1);lampH(704182464,'street',525,1)
  binH(1160853760,'street',222,1);bedH(704182464,'street',470,1,5.95,2.0)
  // 镇朔楼 approach: two lamps, bin + flowerbed on the 鼓楼前街 sidewalks
  lampH(262730865,'drum',355,1,4.0);lampH(262730865,'drum',490,-1,4.0)
  binH(262730865,'drum',478,1,6.08);bedH(262730865,'drum',350,-1,5.95,2.0)
  // 清远楼 / 灵官庙街
  lampH(426235551,'bell',470,1);lampH(426235551,'bell',560,-1)
  binH(426235551,'bell',520,1);bedH(426235551,'bell',455,-1,5.95,2.0)
  for(const k in pg){pg[k].name='street furniture '+k;freeze(pg[k],112)}
 }

 // ============================================================================
 // Crowd paths & natural stopping spots. All path points are validated off
 // carriageways and out of every wall; paths follow real OSM road shoulders or
 // the paved school/bell forecourts.
 // ============================================================================
 const P=(zone,name,p)=>makePath(zone,name,p)
 // street: gate side arms (2 each)
 P('street','west-arm-n',curveH(1160853760,82,292,-1,4.2));P('street','west-arm-n2',curveH(1160853760,328,380,-1,4.2))
 P('street','west-arm-s',curveH(1160853760,82,292,1,4.2));P('street','west-arm-s2',curveH(1160853760,328,380,1,4.2))
 P('street','east-arm-n',curveH(704182464,438,482,-1,4.2));P('street','east-arm-n2',curveH(704182464,514,580,-1,4.2))
 P('street','east-arm-s',curveH(704182464,438,482,1,4.2));P('street','east-arm-s2',curveH(704182464,514,580,1,4.2))
 // zhazi: both sides, split at 石头巷 and 义圣宫路 crossings
 P('zhazi','zhazi-n-w',curveH(401948442,72,150,-1,4.2));P('zhazi','zhazi-n-w2',curveH(401948442,172,236,-1,4.2))
 P('zhazi','zhazi-s-w',curveH(401948442,72,236,1,4.2))
 P('zhazi','zhazi-n-e',curveH(401948442,244,298,-1,4.2));P('zhazi','zhazi-n-e2',curveH(401948442,330,390,-1,4.2))
 P('zhazi','zhazi-s-e',curveH(401948442,244,298,1,4.2));P('zhazi','zhazi-s-e2',curveH(401948442,330,390,1,4.2))
 // school: road shoulders + entrance apron + short west continuation
 P('school','school-road-w',curveV(401948450,535,604,-1,4.0));P('school','school-road-e',curveV(401948450,535,604,1,4.0))
 P('school','school-gate-walk',[{x:292.0,z:529.2},{x:292.0,z:535.0},{x:292.0,z:541.0},{x:292.0,z:547.0},{x:292.0,z:552.0},{x:292.0,z:557.0}])
 // Public route: north sidewalk -> through the gate pillars -> around the name wall
 // -> forecourt. The same route is reversible, so visitors can walk in and back out.
 P('school','school-gate-forecourt',[{x:292.0,z:529.2},{x:292.0,z:535.0},{x:292.0,z:541.0},{x:292.0,z:547.0},{x:292.0,z:552.0},{x:292.0,z:554.6},{x:289.5,z:554.7},{x:285.2,z:554.8},{x:284.0,z:556.0},{x:284.0,z:560.0},{x:285.6,z:561.2},{x:289.0,z:561.6},{x:291.96,z:561.2}])
 P('school','school-road-nw',curveV(401948450,632,668,-1,4.0))
 // drum: 清远路 approach both sides + 鼓楼前街 south/north shoulders, split at side lanes
 P('drum','drum-south-w',curveV(569315233,300,346,-1,5.3));P('drum','drum-south-w2',curveV(569315233,374,430,-1,5.3))
 P('drum','drum-south-e',curveV(569315233,300,346,1,5.3));P('drum','drum-south-e2',curveV(569315233,374,430,1,5.3))
 P('drum','drum-street-w',curveH(262730865,338,347,1,5.3));P('drum','drum-street-w2',curveH(262730865,369,398,1,5.3))
 P('drum','drum-street-e',curveH(262730865,451,532,1,5.3));P('drum','drum-street-en',curveH(262730865,451,532,-1,5.3))
 // bell: 清远路 both sides + 灵官庙街 both sides + east forecourt
 P('bell','bell-road-w',curveV(205935790,152,204,-1,5.3));P('bell','bell-road-e',curveV(205935790,152,204,1,5.3))
 P('bell','bell-lgb-s',curveH(426235551,440,584,1,4.0));P('bell','bell-lgb-n',curveH(426235551,440,584,-1,4.0))
 P('bell','bell-court-e',[{x:441.0,z:118},{x:441.4,z:130},{x:441.2,z:144},{x:441.0,z:150}])

 function idleOK(x,z){if(wallsList.some(w=>C.penetrate(x,z,.5,w)))return false;for(const e of C.edges){const w=C.roads[e.wi];if(!w)continue;if(C.segNearest(x,z,e.ax,e.az,e.bx,e.bz).d<w.width/2+.5)return false}for(const p of stats.paths)for(const q of p.pts)if(Math.hypot(q.x-x,q.z-z)<1.05)return false;for(const s of stats.idleSpots)if(Math.hypot(s.x-x,s.z-z)<1.3)return false;return true}
 function idle(zone,x,z,yaw=0){
  for(const dz of [0,.8,-.8,1.6,-1.6,2.4,-2.4])for(const dx of [0,.8,-.8,1.6,-1.6])if(idleOK(x+dx,z+dz)){stats.idleSpots.push({zone,x:+(x+dx).toFixed(2),z:+(z+dz).toFixed(2),yaw});return true}
  return false
 }
 // zhazi idle spots near blank shop bands
 for(const [x,side] of [[120,-1],[176,1],[266,1],[334,-1]]){const q=zAtX(401948442,x);if(q)idle('zhazi',x,q.z+side*5.2,side>0?PI:0)}
 // school entrance: moved to the NORTH gate/courtyard (first four are the nearby ones chosen by addIdle)
 idle('school',287.2,553.9,-.2);idle('school',296.7,553.7,.3);idle('school',286.4,540.0,0);idle('school',297.6,540.2,0);idle('school',290.0,544.2,0);idle('school',312.5,590.5,0);idle('school',307.4,594.0,0)
 // drum: promenade / street shoulders
 for(const [x,z,y] of [[366,292.2,-.6],[458,293.6,.5],[405,324.8,.2],[414,372.5,0],[450,310,.4],[402,300,.2],[448,330,-.3]])idle('drum',x,z,y)
 // bell forecourt corners + 灵官庙街
 for(const [x,z,y] of [[409.6,116.5,.7],[440.0,146.8,-.7],[446,215.6,.3],[548,215.4,-.3]])idle('bell',x,z,y)

 stats.pathsByZone={};for(const p of stats.paths)(stats.pathsByZone[p.zone]=stats.pathsByZone[p.zone]||[]).push(p.name)
 stats.idleByZone={};for(const s of stats.idleSpots)stats.idleByZone[s.zone]=(stats.idleByZone[s.zone]||0)+1
 return stats
}
})()
