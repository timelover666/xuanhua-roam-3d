;(()=>{
 const T=THREE
 async function boot(){
  await loadSurfaces()
  const renderer=new T.WebGLRenderer({canvas:document.getElementById('screen'),antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const camera=new T.PerspectiveCamera(61,innerWidth/innerHeight,.065,1100),scene=new T.Scene()
  function resize(){
    const scale=Math.min(devicePixelRatio,1.5,Math.sqrt(2200000/(innerWidth*innerHeight)))
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    renderer.setPixelRatio(scale);renderer.setSize(innerWidth,innerHeight,false)
  }
  resize();addEventListener('resize',resize)
  let ui
  const w=makeWorld(scene),game=makePlay(scene,w,camera,(...args)=>ui?.feedback(...args))
  ui=makeUI(game,w,scene,camera,renderer)
  let last=performance.now(),prev='',sw=0,sh=0
  function frame(ts){
    const dt=Math.min(.09,Math.max(0,(ts-last)/1000));last=ts
    if(game.mode==='play'||game.mode==='home'||prev!==game.mode||sw!==innerWidth||sh!==innerHeight){
     let left=dt
     while(left>0){const h=Math.min(left,1/75);game.update(h);left-=h}
     game.frame()
     renderer.render(scene,camera)
     sw=innerWidth;sh=innerHeight;prev=game.mode
     ui.update(dt)
    }
    requestAnimationFrame(frame)
  }
  frame(last+16);document.getElementById('loading').hidden=true
 }
 boot().catch(error=>{
   console.error(error)
   document.getElementById('loadingText').textContent='无法加载场景，请使用支持 WebGL 2 的新版浏览器。'+error.message
 })
})()
