// Pure-node road-network consistency test. No browser, no dependencies.
// Verifies the embedded city data against the latest map-reference JSON, the
// single uniform scale, landmark/tower distances, routing and the 4+11 anchors.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const src=JSON.parse(fs.readFileSync('map-reference/宣化古城-游戏地图数据-城市骨架版.json','utf8'))
global.window=global.window||{}
vm.runInThisContext(fs.readFileSync('src/mapdata.js','utf8'),{filename:'mapdata.js'})
vm.runInThisContext(fs.readFileSync('src/city.js','utf8'),{filename:'city.js'})
const C=window.XuanhuaCity,M=C.MAP,S=C.SCALE

// --- counts from the source snapshot and the embedded runtime -------------
assert.equal(src.roads.length,191)
assert.equal(src.roads.reduce((n,w)=>n+w.points_xz_m.length-1,0),1198)
assert.equal(src.city_wall_geometry.length,18)
assert.equal(src.parks.length,4)
assert.equal(src.public_generic_footprints.length,13)
assert.equal(src.procedural_residential_buildings.length,1281)
assert.equal(src.water_polygons.length,1)
const srcStats={roads:src.roads.length,roadEdges:src.roads.reduce((n,w)=>n+w.points_xz_m.length-1,0),wallSegments:src.city_wall_geometry.length,parks:src.parks.length,publicFootprints:src.public_generic_footprints.length,generatedResidential:src.procedural_residential_buildings.length,waterBodies:src.water_polygons.length}
for(const k of Object.keys(srcStats))assert.equal(M.stats[k],srcStats[k],'stats '+k)
assert.equal(M.roads.length,191);assert.equal(M.walls.length,18);assert.equal(M.parks.length,4)
assert.equal(M.footprints.length,13);assert.equal(M.buildings.length,1281)
assert.equal(C.edges.filter(e=>!e.virtual).length,1198)

// --- every embedded coordinate is the same uniform scale of its source ----
let worst=0
for(let i=0;i<src.roads.length;i++){
 const sour=src.roads[i].points_xz_m,mine=M.roads[i][5]
 assert.equal(M.roads[i][0],src.roads[i].osm_id)
 assert.equal(mine.length,sour.length*2)
 for(let k=0;k<sour.length;k++){
  worst=Math.max(worst,Math.abs(mine[2*k]-sour[k][0]*S),Math.abs(mine[2*k+1]-sour[k][1]*S))
 }
}
assert(worst<.012,'road scale drift '+worst)
for(let i=0;i<src.procedural_residential_buildings.length;i++){
 const a=src.procedural_residential_buildings[i],b=M.buildings[i]
 assert(Math.abs(b[0]-a.center_xz_m[0]*S)<.02&&Math.abs(b[1]-a.center_xz_m[1]*S)<.02)
 assert(Math.abs(b[2]-a.width_m*S)<.02&&Math.abs(b[3]-a.depth_m*S)<.02)
}
assert.equal(C.SCALE,.5,'map scale must stay a single constant')

// --- tower real distances (source metres) ---------------------------------
const real=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)/S
const gateDrum=real(C.L.gate,C.L.drum),drumBell=real(C.L.drum,C.L.bell)
assert(Math.abs(gateDrum-968)<2.5,'拱极楼→镇朔楼 '+gateDrum)
assert(Math.abs(drumBell-230)<2.5,'镇朔楼→清远楼 '+drumBell)

// --- routing over the real OSM graph --------------------------------------
assert.equal(C.edges.length,1200)                    // 1198 real + 2 documented gate links
assert.equal(C.virtualLinks.length,2)
assert(C.virtualLinks.every(v=>v.len<=12&&v.reason.includes('game-only')))
assert.equal(C.connected.components,6)               // 8 source groups - 2 tiny joined gaps
assert.equal(C.connected.main,1057)
const p1=C.shortestPath(C.L.gate,C.L.drum),p2=C.shortestPath(C.L.drum,C.L.bell),p3=C.shortestPath(C.L.gate,C.L.bell)
assert(p1&&p2&&p3)
assert(p1.length>gateDrum*S*.98&&p1.length<gateDrum*S*1.2,'gate→drum graph length '+p1.length)
assert(p2.length>drumBell*S*.9&&p2.length<drumBell*S*1.6,'drum→bell graph length '+p2.length)
for(const n of Object.keys(C.landmarks))assert(C.landmarks[n],'landmark '+n)
for(const n of ['gate','drum','bell','museum','chicken','daxin','nw','ne','gaoyuan','school'])assert(C.L[n],'landmark alias '+n)
assert(C.L.school.address.includes('炸子市街38号'))
assert(C.L.school.status.includes('approx'))
assert(C.L.chicken.name.includes('怪合味'))
const cx=C.L.chicken.x-C.L.gate.x,cz=C.L.chicken.z-C.L.gate.z
assert(cx<0&&cz<0,'corrected shop must be north-west of the gate')
assert(Math.abs(Math.hypot(cx,cz)/S-60)<8,'corrected shop ~60 m from gate: '+Math.hypot(cx,cz)/S)

// --- priority district roads are all present ------------------------------
const ids=new Set(C.roads.map(r=>r.id))
for(const id of src.priority_districts[0].road_osm_ids)assert(ids.has(id),'district road '+id)
for(const name of ['炸子市街','石头巷','玉皇庙街','西草市街'])assert(C.roads.some(r=>r.name===name),name)

// --- 4 postcards + 11 race checkpoints are tied to the same network -------
assert.equal(C.route.points.length,4)
assert.equal(C.route.race.length,11)
let straight=0
for(const cp of C.route.race){
 const hit=C.nearestRoad(cp.x,cp.z,30)
 assert(hit&&hit.dist<10,'race checkpoint off road: '+cp.name+' '+hit?.dist)
}
let prev=C.route.home
for(const cp of C.route.race){straight+=Math.hypot(cp.x-prev.x,cp.z-prev.z);prev=cp}
assert(straight>590&&straight<700,'race is ~620 game units / ~1.24 km real: '+straight)
let guard={x:C.route.home.x,z:C.route.home.z}
for(const cp of C.route.race){assert(C.shortestPath(guard,cp),'no path to '+cp.name);guard=cp}
for(const pt of C.route.points){
 assert(Number.isFinite(pt.x)&&Number.isFinite(pt.z)&&pt.range>0&&pt.view.length===7)
 assert(pt.view.every(Number.isFinite))
 assert(Math.hypot(pt.at.x-pt.x,pt.at.z-pt.z)<=pt.range,'travel anchor outside photo range: '+pt.name)
}
assert(Math.abs(C.route.race[10].x-C.L.bell.x)<.01&&Math.abs(C.route.race[10].z-C.L.bell.z)<.01)

// --- geometry counts the world relies on ----------------------------------
assert.equal(M.landuse.length,33)
assert.equal(M.water.length%2,0)
assert(C.pointInPoly(168,778,M.parks[1][2])&&M.parks.length===4)

console.log('MAP PASS',JSON.stringify({roads:M.stats.roads,edges:M.stats.roadEdges,walls:M.stats.wallSegments,parks:M.stats.parks,footprints:M.stats.publicFootprints,buildings:M.stats.generatedResidential,water:M.stats.waterBodies,gateDrumM:+gateDrum.toFixed(2),drumBellM:+drumBell.toFixed(2),scale:S,virtualGateLinks:C.virtualLinks.length,connectedNodes:C.connected.main,race:11,postcards:4}))
