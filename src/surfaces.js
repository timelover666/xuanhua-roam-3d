;(()=>{
const T=THREE, textures={}
window.loadSurfaces=async()=>{
  await Promise.all(Object.entries(window.art||{}).map(async([key,url])=>{
    const img=new Image()
    img.src=url
    await img.decode()
    let data=img
    if(window.compactScene && img.width>512){
      data=document.createElement('canvas')
      data.width=key==='day'?1280:512;data.height=Math.round(data.width*img.height/img.width)
      data.getContext('2d').drawImage(img,0,0,data.width,data.height)
    }
    const t=new T.Texture(data)
    if(!key.endsWith('nor_gl')&&!key.endsWith('Rough'))t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=key==='day'?1:6
    t.needsUpdate=true;textures[key]=t
  }))
}
function stone(name,color,roughness,amt){
  const m=new T.MeshStandardMaterial({color,roughness})
  if(textures[name+'_Diffuse']){
    m.map=textures[name+'_Diffuse'];m.roughnessMap=textures[name+'_Rough'];m.normalMap=textures[name+'_nor_gl']
    m.normalScale.setScalar(amt)
  }
  return m
}
function atmosphere(scene){
 const sky=textures.day
 if(sky&&!window.compactScene){
   // A separate reflection sampler lets the window glass reflect the sky, even indoors.
   const reflection=sky.clone()
   reflection.mapping=T.EquirectangularReflectionMapping;reflection.needsUpdate=true
   scene.environment=reflection;scene.environmentIntensity=.42
 }
 const backdrop=new T.Mesh(new T.SphereGeometry(780,40,20),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{photo:{value:sky||null},dusk:{value:0},hasSky:{value:!!sky}},
   vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 dir;
    uniform sampler2D photo;
    uniform float dusk;
    uniform bool hasSky;
    void main(){
      vec3 d=normalize(dir);
      float elev=asin(clamp(d.y,-1.,1.));
      vec2 uv=vec2(atan(d.z,d.x)*.15915494+.49, .5+max(0.,elev)*.31831);
      vec3 c=hasSky?texture2D(photo,uv).rgb:vec3(.18,.47,.82);
      vec3 horizon=mix(vec3(.78,.83,.85),vec3(1.,.59,.37),dusk);
      vec3 light=normalize(vec3(.64,mix(.83,.25,dusk),.54));
      float a=max(dot(d,light),0.);
      vec3 day=pow(c,vec3(1.12,1.04,.96));
      vec3 night=mix(vec3(.95,.34,.15),vec3(.026,.056,.18),smoothstep(-.11,.72,d.y))*(.7+c);
      vec3 shade=mix(horizon,mix(day,night,dusk),smoothstep(-.04,.22,d.y));
      shade+=vec3(1.,.80,.45)*(.45*pow(a,19.)+1.2*pow(a,1400.));
      gl_FragColor=vec4(shade,1.);
      #include <colorspace_fragment>
    }`
 }))
 backdrop.renderOrder=-100;scene.add(backdrop)
 const hills=G.group(scene)
 for(let n=0;n<3;n++){
   const p=[],colors=[],col=new T.Color(),r=540-n*55
   const sample=x=>29+(2-n)*13+11*Math.sin(x*8+n)+7*Math.cos(x*19)+4*Math.sin(x*43)+2*Math.sin(x*113)+1.1*Math.sin(x*304)
   const push=(x,y)=>{p.push(Math.cos(x)*r,y,Math.sin(x)*r);col.set([0xc0c8cf,0xadbcc7,0x97a9b5][n]);col.lerp(new T.Color(0xcfd2d5),Math.max(0,1-y/65)*.77);colors.push(col.r,col.g,col.b)}
   for(let i=0;i<768;i++){
     const x=i*Math.PI/384,v=(i+1)*Math.PI/384
     push(x,-3);push(x,sample(x));push(v,sample(v))
     push(v,sample(v));push(v,-3);push(x,-3)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   hills.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide})))
 }
 const hemi=new T.HemisphereLight(0xe1edff,0xd3c4b5,1.54),sun=new T.DirectionalLight(0xfff3df,2.71)
 scene.add(sun,hemi,sun.target);sun.castShadow=true
 sun.shadow.mapSize.setScalar(window.compactScene?1024:3072)
 Object.assign(sun.shadow.camera,{left:-61,right:61,bottom:-61,top:61,near:.5,far:400})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.000132;sun.shadow.normalBias=.0285
 const dir=new T.Vector3(83,121,86)
 scene.fog=new T.Fog(0xcdd7df,38,window.compactScene?220:310)
 let cx=-2000,cz=-2000
 function follow(cam,target){
   backdrop.position.copy(cam.position)
   hills.position.set(cam.position.x*.92,0,cam.position.z*.94)
   if(Math.hypot(target.x-cx,target.z-cz)>9){
     cx=Math.round(target.x);cz=Math.round(target.z)
     sun.target.position.set(cx,4,cz);sun.position.copy(sun.target.position).add(dir)
   }
 }
 function light(dusk){
  backdrop.material.uniforms.dusk.value=Number(dusk)
  hemi.color.set(dusk?0xffc7b6:0xe1edff);hemi.groundColor.set(dusk?0x8c84a3:0xd3c4b5);hemi.intensity=dusk?1.09:1.54
  dir.set(83,dusk?47:121,86);cx=-2000
  sun.color.set(dusk?0xffa356:0xfff3df);scene.fog.color.set(dusk?0xfbb18f:0xcdd7df)
  scene.environmentIntensity=dusk?.23:.42
  for(let l of hills.children)l.material.color.set(dusk?0xdeaaa4:0xffffff)
 }
 return {light,follow,sun}
}
window.Surfaces={atmosphere,stone}
})()
