;(()=>{
 const T=THREE
 const mobile=navigator.maxTouchPoints>0||matchMedia('(pointer: coarse)').matches
 const light=mobile&&(navigator.deviceMemory||4)<=4
 document.documentElement.classList.toggle('touchMode',mobile)
 window.compactScene=mobile
 async function boot(){
  await loadSurfaces()
  const renderer=new T.WebGLRenderer({canvas:document.getElementById('screen'),antialias:!light,alpha:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=mobile?T.PCFShadowMap:T.PCFSoftShadowMap
  const camera=new T.PerspectiveCamera(61,innerWidth/innerHeight,.065,1100),scene=new T.Scene()
  let quality=1
  function resize(){
    const pixels=mobile?(light?650000:960000):2200000
    const scale=Math.min(devicePixelRatio,mobile?1.8:1.5,Math.sqrt(pixels/Math.max(1,innerWidth*innerHeight)))*quality
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    renderer.setPixelRatio(scale);renderer.setSize(innerWidth,innerHeight,false)
  }
  resize();addEventListener('resize',resize)
  if(mobile&&window.visualViewport)visualViewport.addEventListener('resize',resize)
  let ui
  const w=makeWorld(scene),game=makePlay(scene,w,camera,(...args)=>ui?.feedback(...args))
  const shop=makeShopping(game,w,scene,camera,renderer);game.shop=shop
  ui=makeUI(game,w,scene,camera,renderer)
  let samples=0,budget=0
  let last=performance.now(),prev='',sw=0,sh=0
  function frame(ts){
    const dt=Math.min(.09,Math.max(0,(ts-last)/1000));last=ts
    if(game.arcade&&game.arcade.phase!=='closed'){prev='';requestAnimationFrame(frame);return}
    if(mobile&&game.mode==='play'&&dt>0){
     samples++;budget+=dt
     if(samples>=50){
       if(quality>.72&&budget/samples>.042){quality=Math.max(.72,quality-.14);resize()}
       samples=budget=0
     }
    }
    const live=game.mode==='play'||game.mode==='home'||game.mode==='market'
    if(live||prev!==game.mode||sw!==innerWidth||sh!==innerHeight){
     let left=dt
     while(left>0){
      const h=Math.min(left,1/75)
      if(game.mode==='market')shop.update(h);else game.update(h)
      left-=h
     }
     if(game.mode==='market')shop.frame();else game.frame()
     game.field.frame(dt)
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
