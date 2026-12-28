;(()=>{
const T=THREE, mats=new Map(),signs=new Map(),cyls=new Map()
const boxGeom=new T.BoxGeometry(1,1,1),flat=new T.PlaneGeometry(1,1)
function mat(color){
  if(color?.isMaterial)return color
  if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.86}))
  return mats.get(color)
}
function add(group,geometry,material,x,y,z){
  let m=new T.Mesh(geometry,mat(material))
  m.position.set(x,y,z);group.add(m);return m
}
function box(g,x,y,z,w,h,d,c,ry=0,rz=0,rx=0){
 const m=add(g,boxGeom,c,x,y,z)
 m.scale.set(w,h,d);m.rotation.set(rx,ry,rz,'YXZ');return m
}
function cyl(g,x,y,z,a,b,h,c,n=12){
 const k=[a,b,n].join('|')
 if(!cyls.has(k))cyls.set(k,new T.CylinderGeometry(a,b,1,n))
 const m=add(g,cyls.get(k),c,x,y,z);m.scale.y=h;return m
}
function texture(w,h,fn){
 const c=document.createElement('canvas')
 const ratio=window.compactScene?Math.min(1,512/Math.max(w,h)):1
 c.width=Math.ceil(w*ratio);c.height=Math.ceil(h*ratio)
 const ctx=c.getContext('2d');ctx.scale(c.width/w,c.height/h)
 fn(ctx,w,h)
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=window.compactScene?2:4
 return t
}
function sign(g,text,x,y,z,w,h,fg='#fff4d4',bg='#173c42',ry=0){
 const ratio=Math.round(w/h*10)/10,key=[text,fg,bg,ratio].join('/')
 if(!signs.has(key)){
  const width=Math.min(1024,Math.max(96,Math.round(150*ratio))),height=Math.min(1024,Math.round(width/ratio))
  const color=c=>typeof c==='number'?'#'+c.toString(16).padStart(6,'0'):c
  const map=texture(width,height,(ctx,W,H)=>{
    ctx.fillStyle=color(bg);ctx.fillRect(0,0,W,H)
    ctx.strokeStyle=color(fg);ctx.lineWidth=Math.max(1,Math.min(W,H)*.018)
    let p=ctx.lineWidth*2.1
    ctx.strokeRect(p,p,W-p*2,H-p*2)
    ctx.fillStyle=color(fg);ctx.textAlign='center';ctx.textBaseline='middle'
    let str=[...String(text)],vertical=H>1.1*W&&str.length>1,n=str.length
    const font=Math.floor(Math.min((vertical?W:H)*.74,(vertical?H:W)*.87/n))
    ctx.font='900 '+font+'px "PingFang SC", "Microsoft YaHei", sans-serif'
    const span=Math.min((vertical?H:W)*.86/n,font*1.27)
    str.forEach((ch,i)=>{let d=(i-(n-1)/2)*span;ctx.fillText(ch,W*.5+(vertical?0:d),H*.54+(vertical?d:0))})
  })
  signs.set(key,new T.MeshBasicMaterial({map}))
 }
 const m=add(g,flat,signs.get(key),x,y,z);m.scale.set(w,h,1);m.rotation.y=ry;return m
}
function group(parent,x=0,y=0,z=0,ry=0){
 const g=new T.Group();g.position.set(x,y,z);g.rotation.y=ry;parent?.add(g);return g
}
const vertex=new T.MeshStandardMaterial({vertexColors:true,roughness:.84})
const double=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide})
const luminous=new T.MeshBasicMaterial({vertexColors:true})
const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.28})
function batch(root,recurse=false,cast=true){
 // Collapse rigid surfaces to indexed buffers. Keep local matrices for animation pivots.
 if(recurse)for(const c of root.children.slice())if(c.isGroup)batch(c,true,cast)
 root.updateWorldMatrix(true,true)
 const inv=root.matrixWorld.clone().invert(),all=new Map(),remove=[]
 function scan(o){
  if(o.userData.dynamic||!o.visible)return
  if(o.isMesh&&!o.isInstancedMesh&&!Array.isArray(o.material)&&o.geometry.attributes.normal){
   let m=o.material,f=m
   if(!m.isMeshPhysicalMaterial&&!(m.metalness>.12)&&!m.userData.glass&&!m.map&&!m.transparent&&!m.wireframe&&!m.alphaMap&&!m.normalMap&&!m.emissiveMap&&!m.emissive?.getHex()&&!m.flatShading&&!m.polygonOffset&&m.side!==T.BackSide){
     if(m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial)f=m.side===T.DoubleSide?double:m.metalness>.12?metal:vertex
     else if(m.isMeshBasicMaterial&&m.side===T.FrontSide)f=luminous
   }
   if(!all.has(f))all.set(f,[])
   all.get(f).push(o);remove.push(o)
  }
  if(!recurse||o===root)for(const c of o.children)scan(c)
 }
 scan(root)
 const v=new T.Vector3(),matrix=new T.Matrix4(),normal=new T.Matrix3()
 for(const [target,items] of all){
   let count=0,num=0
   for(const {geometry:g} of items){count+=g.attributes.position.count;num+=g.index?.count||g.attributes.position.count}
   if(!count)continue
   const pos=new Float32Array(count*3),nor=new Float32Array(count*3),col=target.vertexColors?new Float32Array(count*3):null,uv=target.map?new Float32Array(count*2):null
   const idx=count<65536?new Uint16Array(num):new Uint32Array(num)
   let n=0,k=0
   for(const o of items){
     const geo=o.geometry,a=geo.attributes,cc=o.material.color||{r:1,g:1,b:1}
     matrix.multiplyMatrices(inv,o.matrixWorld);normal.getNormalMatrix(matrix)
     const base=n
     for(let j=0;j<a.position.count;j++,n++){
       v.fromBufferAttribute(a.position,j).applyMatrix4(matrix).toArray(pos,3*n)
       v.fromBufferAttribute(a.normal,j).applyNormalMatrix(normal).toArray(nor,3*n)
       if(uv&&a.uv){uv[2*n]=a.uv.getX(j);uv[2*n+1]=a.uv.getY(j)}
       if(col){
        const c=o.material.vertexColors?a.color:null
        col[3*n]=cc.r*(c?c.getX(j):1);col[3*n+1]=cc.g*(c?c.getY(j):1);col[3*n+2]=cc.b*(c?c.getZ(j):1)
       }
     }
     const flip=matrix.determinant()<0
     for(let j=0,len=geo.index?.count||a.position.count;j<len;j++){
       const vtx=flip?j+(j%3===0?1:j%3===1?-1:0):j
       idx[k++]=base+(geo.index?geo.index.getX(vtx):vtx)
     }
   }
   const geo=new T.BufferGeometry()
   function set(name,a,n=3){if(a)geo.setAttribute(name,new T.BufferAttribute(a,n))}
   set('position',pos);set('normal',nor);set('color',col);set('uv',uv,2)
   geo.setIndex(new T.BufferAttribute(idx,1))
   const mesh=new T.Mesh(geo,target)
   mesh.receiveShadow=!target.isMeshBasicMaterial;mesh.castShadow=cast&&!target.transparent&&!target.isMeshBasicMaterial
   root.add(mesh)
 }
 for(let o of remove)o.removeFromParent()
 return root
}
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
function rand(seed){return ()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}}
window.G={mat,group,box,cyl,sign,texture,add,batch,clamp,rand}
})()
