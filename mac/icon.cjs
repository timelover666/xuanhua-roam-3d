// The icon uses the same offline Three.js models as the playable game.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..');
const set=path.join(root,'build','Game.iconset');
fs.mkdirSync(set,{recursive:true});
process.chdir(root);
if(!process.env.NODE_PATH){
  process.env.NODE_PATH=path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
  require('node:module').Module._initPaths();
}
const read=f=>fs.readFileSync(f,'utf8');
const lib=read('vendor/three.mjs');
const names=lib.split('export{').pop().split('}')[0].split(',').map(item=>{
  const [key,alias]=item.trim().split(' as ');return (alias||key)+':'+key;
});
const engine=';(()=>{'+lib.slice(0,lib.lastIndexOf('export{'))+'window.THREE={'+names.join(',')+'}})();';
const models=['geometry','actors','towers'].map(n=>read('src/'+n+'.js')).join('\n;\n');

function draw(){
  const T=THREE;
  const surface=(width,height=width)=>Object.assign(document.createElement('canvas'),{width,height});
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setClearColor(0,0);
  renderer.setSize(1840,1840,false);
  function render(model,isCar){
    const scene=new T.Scene();
    const camera=new T.PerspectiveCamera(isCar?36:34,1,.1,300);
    if(isCar){
      model.rotation.y=Math.PI-.715;
      camera.position.set(0,3.22,8.04);camera.lookAt(0,.73,0);
      const glass=new T.MeshStandardMaterial({color:0x163455,roughness:.28,metalness:.18});
      const paint=new T.MeshStandardMaterial({color:0x0bd2d9,roughness:.24,metalness:.25});
      model.traverse(m=>{
        if(!m.isMesh)return;
        const key=m.material.color.getHex();
        if(key===0x16aab0)m.material=paint;
        if(key===0x284661)m.material=glass;
        if(key===0xfff6ce)m.material=new T.MeshBasicMaterial({color:0xfffadd});
      });
      scene.add(model);
    }else{
      model.rotation.y=-.245;
      camera.position.set(0,10,65);camera.lookAt(0,14,0);
      scene.add(G.batch(model,false));
    }
    scene.add(new T.HemisphereLight(0xfff1e3,0xf69573,isCar?1.2:1.67));
    function sun(x,y,z,color,power){
      const d=new T.DirectionalLight(color,power);
      d.position.set(x,y,z);scene.add(d);
    }
    sun(-5,7,3,0xffe3b1,isCar?2.29:2.76);
    sun(5,3,1,0xa5dfff,isCar?1.77:.66);
    sun(-3,5,-6,0xffb057,4.5);
    renderer.render(scene,camera);
    const tmp=surface(1840),p=tmp.getContext('2d');
    p.drawImage(renderer.domElement,0,0);
    const rgba=p.getImageData(0,0,1840,1840).data;
    let l=1840,t=l,r=0,b=0;
    for(let j=3;j<rgba.length;j+=4)if(rgba[j]>46){
      const x=(j>>2)%1840,y=((j>>2)/1840)|0;
      if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;
    }
    const cut=surface(r-l+1,b-t+1);
    cut.getContext('2d').drawImage(tmp,-l,-t);
    return cut;
  }
  const tower=render(makeTower('清远楼'),false);
  const car=render(makeCar(),true);
  renderer.dispose();
  const cv=surface(2048),c=cv.getContext('2d');
  c.scale(2,2);
  function frame(d=0){
    c.beginPath();
    for(let i=0;i<=640;i++){
      const a=i*Math.PI/320,f=v=>512+(415-d)*Math.sign(v)*Math.pow(Math.abs(v),.445);
      c.lineTo(f(Math.cos(a)),f(Math.sin(a)));
    }
    c.closePath();
  }
  function fade(y0,y1,stops){
    const fill=c.createLinearGradient(0,y0,0,y1);
    stops.forEach(([a,col])=>fill.addColorStop(a,col));return fill;
  }
  function poly(color,...pts){
    c.fillStyle=color;c.beginPath();
    for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.closePath();c.fill();
  }
  function disc(x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function glow(x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,'rgba(255,178,39,0)');
    disc(x,y,r,g);
  }
  c.save();c.shadowColor='rgba(35,16,52,.38)';c.shadowOffsetY=22;c.shadowBlur=35;
  frame(2);c.fill();c.restore();
  c.save();frame();c.clip();
  c.fillStyle=fade(96,660,[[0,'#ec5e41'],[.31,'#ff9948'],[.63,'#ffd575'],[1,'#fc7261']]);
  c.fillRect(0,0,1024,1024);
  glow(285,303,230,'#fffca3');
  disc(286,300,104,'#fff5bb');
  for(const [x,y,w] of [[35,282,206],[39,327,302],[696,241,176],[593,312,400],[129,408,393]]){
    poly('#fff4be9f',x,y,x+w*.2,y-4,x+w*.4,y-3,x+w*.53,y-9,x+w*.73,y-7,x+w*.76,y-3,x+w,y,x+w*.66,y+6,x+w*.32,y+4);
  }
  for(let band=0;band<3;band++){
    c.beginPath();c.moveTo(0,700);
    for(let x=0;x<=1030;x+=8){
      const y=428+band*65+41*Math.sin(x*.014+band*.61)+8*Math.sin(x*.047+band)+11*Math.cos(x*.067);
      c.lineTo(x,y);
    }
    c.lineTo(1024,700);c.closePath();c.fillStyle=['#ef8264','#ce5250','#9e4051'][band];c.fill();
  }
  for(const [x,y,w] of [[794,219,22],[818,194,12],[853,245,14]]){
    c.beginPath();c.moveTo(x-w,y-6);c.quadraticCurveTo(x-w*.28,y-6,x,y);c.quadraticCurveTo(x+w*.29,y-13,x+w,y-12);
    c.quadraticCurveTo(x+w*.29,y-6,x,y+5);c.quadraticCurveTo(x-w*.47,y-4,x-w,y-6);c.fillStyle='#883a37';c.fill();
  }
  c.save();
  c.filter='saturate(1.15) contrast(1.05)';
  const tw=685;
  c.drawImage(tower,531-tw/2,122,tw,tw*tower.height/tower.width);
  c.restore();
  c.fillStyle=fade(470,640,[[0,'#ff983800'],[.72,'#ff8c50ce'],[1,'#eb5d46']]);
  c.fillRect(0,470,1024,170);
  c.fillStyle=fade(573,951,[[0,'#b14045'],[.32,'#532549'],[.71,'#252248'],[1,'#111a31']]);
  c.fillRect(0,594,1024,446);
  for(const [y,h,color] of [[597,21,'#fb7652'],[617,6,'#ffda84'],[641,32,'#df5140'],[685,9,'#e36148'],[735,9,'#ad3843'],[788,35,'#f97339'],[828,8,'#ffa952'],[903,15,'#692c4e']]){
    poly(color,0,y,1024,y-47,1024,y-39,0,y+h);
  }
  c.save();c.translate(478,742);c.rotate(-.297);c.scale(1,.27);
  const shadow=c.createRadialGradient(0,0,66,0,0,414);
  shadow.addColorStop(0,'#0c1121');shadow.addColorStop(.73,'#101429fa');shadow.addColorStop(1,'#150f2a00');
  disc(0,0,415,shadow);c.restore();
  const w=746,h=w*car.height/car.width;
  c.save();c.translate(507,641);c.rotate(-.082);
  c.save();c.shadowBlur=35;c.shadowColor='#22121c99';c.shadowOffsetY=12;
  c.drawImage(car,-w/2,-h/2,w,h);
  c.restore();
  c.filter='saturate(1.23) contrast(1.09) brightness(1.075)';
  c.drawImage(car,-w/2,-h/2,w,h);
  c.restore();
  c.save();c.globalCompositeOperation='screen';
  for(const [x,y] of [[164,715],[329,764]]){
    glow(x,y,67,'#ffb646cf');
    poly('#ffd78f61',x-70,y-1,x,y-4,x+60,y+3,x,y+3);
  }
  for(const [x,y,r] of [[418,471,27],[351,772,14],[762,520,9]]){
    glow(x,y,2*r,'#ffe562df');
    poly('#fff8db',x,y-r,x+3,y-3,x+r,y,x+3,y+3,x,y+r,x-3,y+3,x-r,y,x-3,y-3);
  }
  c.restore();
  c.restore();
  frame(2);c.lineWidth=4;
  c.strokeStyle=fade(97,926,[[0,'#fffbdcae'],[.55,'#ffeacb36'],[1,'#a3bfe85c']]);c.stroke();
  let previous=cv;
  const sizes={};
  for(let size=1024;size>=16;size/=2){
    const img=surface(size),d=img.getContext('2d');
    d.imageSmoothingEnabled=true;d.imageSmoothingQuality='high';
    d.drawImage(previous,0,0,size,size);
    sizes[size]=img.toDataURL('image/png').split(',')[1];
    previous=img;
  }
  return sizes;
}

require('../tests/driver.cjs')(async p=>{
  await p.addScriptTag({content:engine+'\n;'+models});
  const images=await p.evaluate(draw);
  for(const pt of [16,32,128,256,512])for(const mult of [1,2]){
    const name='icon_'+pt+'x'+pt+(mult===2?'@2x':'')+'.png';
    fs.writeFileSync(path.join(set,name),Buffer.from(images[pt*mult],'base64'));
  }
  execFileSync('/usr/bin/iconutil',['-c','icns','-o',path.join(__dirname,'Game.icns'),set]);
}).catch(e=>{console.error(e);process.exitCode=1;});
