// Xuanhua old-city data bridge: one uniform gameplay scale for every map layer,
// a road graph for routing, and a small spatial index so the full city can be
// collided against without scanning every building for every query.
;(()=>{
const M=window.XUANHUA_MAP, S=M.scale, TAU=Math.PI*2
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
// Gameplay widths in game units. The source map supplies centre lines, not widths;
// these are documented game approximations. The pedestrian 清远路 (南大街) is widened
// on purpose to make room for the commercial-street tree pits and shop frontage.
const widths={trunk:13,primary:11,secondary:9,tertiary:7,residential:4.6,service:2.7,unclassified:4.2,pedestrian:4.8,living_street:3.6,footway:2,cycleway:2,path:1.7,steps:2.6}
function roadWidth(name,highway){
 if(name==='清远路'&&highway==='pedestrian')return 17
 return widths[highway]||4.2
}
const roadClass=highway=>(highway==='trunk'||highway==='primary'||highway==='secondary'||highway==='tertiary')?'major':(highway==='pedestrian'?'walk':'minor')
// ---- landmarks -------------------------------------------------------------
const landmarks={}
for(const l of M.landmarks){
 let key=l.name.replace(/（.*$/,'')
 landmarks[key]=Object.assign({},l)
}
function landmark(part){
 if(landmarks[part])return landmarks[part]
 for(const [k,v] of Object.entries(landmarks))if(k.includes(part)||v.name.includes(part))return v
 return null
}
// ---- road graph ------------------------------------------------------------
const nodeMap=new Map()
for(const [id,x,z] of M.nodes)nodeMap.set(id,[x,z])
const edges=[],adj=new Map(),roads=[]
function addAdj(a,b,ei){let l=adj.get(a);if(!l)adj.set(a,l=[]);l.push(ei)}
for(let wi=0;wi<M.roads.length;wi++){
 const [id,name,highway,oneway,ids,flat]=M.roads[wi]
 const pts=[]
 for(let i=0;i<flat.length;i+=2)pts.push([flat[i],flat[i+1]])
 const road={id,name,highway,oneway,ids,pts,width:roadWidth(name,highway),klass:roadClass(highway),index:wi}
 roads.push(road)
 for(let i=0;i+1<ids.length;i++){
  const a=ids[i],b=ids[i+1],pa=nodeMap.get(a),pb=nodeMap.get(b)
  if(!pa||!pb)continue
  const len=Math.hypot(pb[0]-pa[0],pb[1]-pa[1])
  if(len<1e-4)continue
  const ei=edges.length
  edges.push({a,b,ax:pa[0],az:pa[1],bx:pb[0],bz:pb[1],len,name,highway,oneway,wi,virtual:false})
  addAdj(a,b,ei);addAdj(b,a,ei)
 }
}
// Connected components of the real OSM graph. Intentionally disconnected fragments
// are kept as mapped; only tiny near-gaps at busy gates get a clearly-labelled virtual link.
const parent=new Map()
function find(a){while(parent.get(a)!==a){parent.set(a,parent.get(parent.get(a)));a=parent.get(a)}return a}
function union(a,b){a=find(a);b=find(b);if(a!==b)parent.set(a,b)}
for(const [id] of nodeMap)parent.set(id,id)
for(const e of edges)union(e.a,e.b)
const compCounts={}
for(const [id] of nodeMap){const r=find(id);compCounts[r]=(compCounts[r]||0)+1}
const mainRoot=Object.entries(compCounts).sort((a,b)=>b[1]-a[1])[0][0]
const virtualLinks=[]
for(const root of Object.keys(compCounts)){
 if(root===mainRoot)continue
 const small=[...nodeMap.keys()].filter(id=>find(id)==root),main=[...nodeMap.keys()].filter(id=>find(id)==mainRoot)
 let best=null
 for(const a of small){const pa=nodeMap.get(a);for(const b of main){const pb=nodeMap.get(b),d=Math.hypot(pa[0]-pb[0],pa[1]-pb[1]);if(!best||d<best.d)best={d,a,b}}}
 // Only bridge gaps that are effectively a missing junction (<= 12 game units).
 if(best&&best.d<=12){
  const pa=nodeMap.get(best.a),pb=nodeMap.get(best.b),len=best.d,ei=edges.length
  edges.push({a:best.a,b:best.b,ax:pa[0],az:pa[1],bx:pb[0],bz:pb[1],len,oneway:0,wi:-1,virtual:true})
  addAdj(best.a,best.b,ei);addAdj(best.b,best.a,ei);union(best.a,best.b)
  virtualLinks.push({a:pa,b:pb,len,reason:'missing gate junction, game-only link'})
 }
}
const comps={}
for(const [id] of nodeMap){const r=find(id);comps[r]=(comps[r]||0)+1}
const connected={nodes:Object.values(comps).reduce((s,n)=>s+(n>=20?n:0),0),components:Object.values(comps).length,main:Math.max(...Object.values(comps))}
// A* over road nodes. Distances are game units at the uniform map scale.
const heap=[],score=new Map(),prevE=new Map()
function hpush(f,g,id){heap.push([f,g,id]);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}}
function hpop(){const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){let l=i*2+1,r=l+1,m=i;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m}}return top}
function nearestNode(x,z){let id=null,d=Infinity;for(const [nid,p] of nodeMap){const q=(p[0]-x)**2+(p[1]-z)**2;if(q<d){d=q;id=nid}}return id}
function shortestPath(from,to,exact){
 const start=from.id??nearestNode(from.x,from.z),goal=to.id??nearestNode(to.x,to.z)
 if(start==null||goal==null)return null
 heap.length=0;score.clear();prevE.clear();score.set(start,0);hpush(0,0,start)
 while(heap.length){
  const [f,gu,u]=hpop();if(gu>score.get(u)+1e-9)continue
  if(u===goal)break
  for(const ei of adj.get(u)||[]){
   const e=edges[ei],v=e.a===u?e.b:e.a
   const g=gu+e.len
   if(g<(score.get(v)??Infinity)){score.set(v,g);prevE.set(v,ei);const pv=nodeMap.get(v),pg=nodeMap.get(goal);hpush(g+Math.hypot(pv[0]-pg[0],pv[1]-pg[1]),g,v)}
  }
 }
 if(!score.has(goal))return null
 const nodes=[],ids=[],seq=[]
 let cur=goal
 while(cur!==start){const ei=prevE.get(cur);if(ei==null)return null;const e=edges[ei];seq.push(e);nodes.push(nodeMap.get(cur));ids.push(cur);cur=e.a===cur?e.b:e.a}
 nodes.push(nodeMap.get(start));ids.push(start);nodes.reverse();ids.reverse();seq.reverse()
 let len=0;for(const e of seq)len+=e.len
 return {ids,nodes,length:len,edges:seq.concat()}
}
// ---- simple spatial index for road centre lines (nearest-road queries) -----
const segCell=36,segGrid=new Map(),segKey=(i,j)=>i+','+j
for(let ei=0;ei<edges.length;ei++){const e=edges[ei];const minX=Math.floor(Math.min(e.ax,e.bx)/segCell),maxX=Math.floor(Math.max(e.ax,e.bx)/segCell),minZ=Math.floor(Math.min(e.az,e.bz)/segCell),maxZ=Math.floor(Math.max(e.az,e.bz)/segCell);for(let i=minX;i<=maxX;i++)for(let j=minZ;j<=maxZ;j++){const k=segKey(i,j);let l=segGrid.get(k);if(!l)segGrid.set(k,l=[]);l.push(ei)}}
function nearestRoad(x,z,maxR=80){
 const cx=Math.floor(x/segCell),cz=Math.floor(z/segCell),maxC=Math.ceil(Math.max(maxR,1)/segCell)
 let best=null,bd=maxR*maxR
 for(let ring=0;ring<=maxC;ring++){
  for(let i=cx-ring;i<=cx+ring;i++)for(let j=cz-ring;j<=cz+ring;j++){
   if(Math.max(Math.abs(i-cx),Math.abs(j-cz))!==ring)continue
   const l=segGrid.get(segKey(i,j));if(!l)continue
   for(const ei of l){const e=edges[ei],vx=e.bx-e.ax,vz=e.bz-e.az,l2=vx*vx+vz*vz
    let t=l2?((x-e.ax)*vx+(z-e.az)*vz)/l2:0;t=clamp(t,0,1)
    const px=e.ax+vx*t,pz=e.az+vz*t,d=(px-x)**2+(pz-z)**2
    if(d<bd){bd=d;best={x:px,z:pz,dist:Math.sqrt(d),edge:e,t,road:roads[e.wi],virtual:e.virtual}}
   }
  }
  if(best&&Math.sqrt(bd)<(ring)*segCell)break
 }
 return best
}
function areaAt(x,z){
 const nr=nearestRoad(x,z,30)
 if(nr&&nr.road&&nr.road.name&&nr.dist<14)return nr.road.name
 for(const l of M.landmarks){const d=Math.hypot(l.x-x,l.z-z);if(d<26)return l.name.replace(/（.*$/,'')}
 return '宣化古城'
}
// ---- collision helpers ------------------------------------------------------
function polyBBox(pts){let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;for(let i=0;i<pts.length;i+=2){const x=pts[i],z=pts[i+1];if(x<l)l=x;if(x>r)r=x;if(z<t)t=z;if(z>b)b=z}return {l,r,t,b}}
function finishCollider(c){if(c.pts&&c.pts.length){const b=polyBBox(c.pts);c.l=b.l;c.r=b.r;c.t=b.t;c.b=b.b}else if(c.radius){c.l=c.x-c.radius;c.r=c.x+c.radius;c.t=c.z-c.radius;c.b=c.z+c.radius}return c}
function buildIndex(walls,cell=24){
 const grid=new Map(),seen=new Int32Array(walls.length);let stamp=0
 const key=(i,j)=>i+','+j
 for(let n=0;n<walls.length;n++){
  const b=walls[n]
  const seenCells=new Set()
  const i0=Math.floor(b.l/cell),i1=Math.floor(b.r/cell),j0=Math.floor(b.t/cell),j1=Math.floor(b.b/cell)
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const k=key(i,j);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(n)}
 }
 function query(x,z,r){
  const out=[],i0=Math.floor((x-r)/cell),i1=Math.floor((x+r)/cell),j0=Math.floor((z-r)/cell),j1=Math.floor((z+r)/cell)
  stamp++
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const l=grid.get(key(i,j));if(!l)continue;for(const n of l){if(seen[n]===stamp)continue;seen[n]=stamp;out.push(walls[n])}}
  return out
 }
 return {query,walls,cell}
}
function pointInPoly(x,z,pts){let inside=false;for(let i=0,j=pts.length-2;i<pts.length;j=i,i+=2){const xi=pts[i],zi=pts[i+1],xj=pts[j],zj=pts[j+1];if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))inside=!inside}return inside}
function segNearest(x,z,ax,az,bx,bz){const vx=bx-ax,vz=bz-az,l2=vx*vx+vz*vz;let t=l2?((x-ax)*vx+(z-az)*vz)/l2:0;t=clamp(t,0,1);const px=ax+vx*t,pz=az+vz*t;return {d:Math.hypot(x-px,z-pz),px,pz}}
// Returns penetration depth and an outward unit normal, or null when clear.
function penetrate(x,z,r,b){
 if(b.bridges)for(const e of b.bridges){
  if(segNearest(x,z,e.ax,e.az,e.bx,e.bz).d<=roads[e.wi].width/2-r)return null
 }
 if(b.radius>0){
  const dx=x-b.x,dz=z-b.z,len=Math.hypot(dx,dz),gap=r+b.radius-len
  if(gap<=1e-7)return null
  return {depth:gap,nx:len>1e-7?dx/len:0,nz:len>1e-7?dz/len:1}
 }
 if(b.pts&&b.pts.length){
  const p=b.pts;let md=Infinity,px=0,pz=0
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const n=segNearest(x,z,p[j],p[j+1],p[i],p[i+1]);if(n.d<md){md=n.d;px=n.px;pz=n.pz}}
  if(pointInPoly(x,z,p)){
   const depth=r+md
   if(md<1e-7)return {depth,nx:0,nz:1}
   return {depth,nx:(px-x)/md,nz:(pz-z)/md}
  }
  if(md>=r)return null
  if(md<1e-7)return {depth:r,nx:1,nz:0}
  return {depth:r-md,nx:(x-px)/md,nz:(z-pz)/md}
 }
 // axis-aligned rectangle
 const dx=x-clamp(x,b.l,b.r),dz=z-clamp(z,b.t,b.b),len=Math.hypot(dx,dz),gap=r-len
 if(gap<=1e-7)return null
 if(len>1e-7)return {depth:gap,nx:dx/len,nz:dz/len}
 const out=Math.min(x-b.l,b.r-x,z-b.t,b.b-z)
 if(out===x-b.l)return {depth:r+out,nx:-1,nz:0}
 if(out===b.r-x)return {depth:r+out,nx:1,nz:0}
 if(out===z-b.t)return {depth:r+out,nx:0,nz:-1}
 return {depth:r+out,nx:0,nz:1}
}
// ---- geometry builders used by the world and tests --------------------------
function bounds(){let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;const add=(x,z)=>{if(x<l)l=x;if(x>r)r=x;if(z<t)t=z;if(z>b)b=z}
 for(const rd of roads)for(const p of rd.pts)add(p[0],p[1])
 for(const w of M.walls)for(let i=0;i<w[3].length;i+=2)add(w[3][i],w[3][i+1])
 for(const bd of M.buildings){add(bd[0]-bd[2]/2,bd[1]-bd[3]/2);add(bd[0]+bd[2]/2,bd[1]+bd[3]/2)}
 for(const p of M.parks)for(let i=0;i<p[2].length;i+=2)add(p[2][i],p[2][i+1])
 return {minX:l,maxX:r,minZ:t,maxZ:b}
}
function nearestLandmark(part){return landmark(part)}
// 11 checkpoints for the re-anchored race and the 4 postcard spots are shared with
// play.js through this export so map, routing, minimap and timing cannot drift.
const L={
 gate:landmark('拱极楼'),drum:landmark('镇朔楼'),bell:landmark('清远楼'),museum:landmark('宣化博物馆'),
 chicken:landmark('怪合味'),daxin:landmark('大新门'),nw:landmark('西北角楼'),ne:landmark('东北角楼'),gaoyuan:landmark('高远门'),school:landmark('炸子市街小学')
}
// The zone inside the real 清远路 loop around 镇朔楼. The loop centre is taken from
// the OSM loop ways; the ellipse is a game approximation kept inside the carriageway.
const island={x:419.6,z:244.2,rx:12.2,ry:21.6,norm(x,z){return Math.hypot((x-this.x)/this.rx,(z-this.z)/this.ry)}}
const route={
 home:{x:L.gate.x,z:748.5},
 points:[
  {name:'拱极楼',tag:'昌平门',x:L.gate.x,z:745,range:18,at:{x:L.gate.x,z:753,yaw:0},view:[L.gate.x+2.8,3.7,L.gate.z+42,L.gate.x-1,10.1,L.gate.z,53],line:'从南门启程，穿过拱形门洞就到了南大街。'},
  {name:'南大街',tag:'老城商街',x:406.2,z:601,range:26,at:{x:406.2,z:605,yaw:0},view:[407.5,2.65,605,405.5,3.9,565,66],line:'玻璃立面、灰砖树池和电动车，是依据公开资料做的游戏近似。'},
  {name:'镇朔楼',tag:'鼓楼',x:420,z:285.5,range:22,at:{x:420,z:292,yaw:0},view:[415.63,3.25,289.46,421.83,11.9,245.46,53],line:'沿清远路的真实环岛绕到鼓楼背面，找一找「神京屏翰」四个字。'},
  {name:'清远楼',tag:'钟楼',x:426,z:148,range:22,at:{x:426,z:156,yaw:0},view:[430.22,3.1,175.8,426.32,11.1,130.8,52],line:'在清远楼下转个弯，各个方向的街巷都接在整城路网上。'}
 ],
 race:[
  [403.08,719.4,'拱极楼北口',4.2],[403.08,680.5,'南大街 · 西草市街',4.6],[406.45,600,'南大街中段',4.8],
  [407,536,'南大街 · 炸子市街',4.8],[409.6,452,'南大街 · 宣府大街',4.8],[420,285.5,'鼓楼前街 · 环岛南口',4.8],
  [435,250,'环岛东侧',4.8],[433.5,225.5,'环岛东北',4.6],[422.5,219,'环岛北口',4.4],
  [424,170,'清远路北行',4.8],[L.bell.x,L.bell.z,'清远楼终点',4.2]
 ].map(([x,z,name,range])=>({x,z,name,range}))
}
window.XuanhuaCity={MAP:M,SCALE:S,widths,roadWidth,roadClass,roads,edges,nodeMap,adj,landmarks,L,route,virtualLinks,connected,
 shortestPath,nearestNode,nearestRoad,areaAt,island,
 polyBBox,finishCollider,buildIndex,pointInPoly,segNearest,penetrate,
 bounds:bounds(),outOfBounds(x,z,r,b){b=b||bounds();return x<b.minX+r||x>b.maxX-r||z<b.minZ+r||z>b.maxZ-r}}
})()
