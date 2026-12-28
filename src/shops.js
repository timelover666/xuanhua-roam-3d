// 南大街 · 以宣化老商号与地方风物为灵感的街景。模型在自己的局部坐标里朝 +Z。
;(() => {
  'use strict'
  const T=window.THREE, PI=Math.PI, cache=new Map()
  const names=[
    '朝阳楼饭庄','宣化白牛奶葡萄','吴德裕茶庄','新明照相馆','塞外莜面馆','永胜园糕点',
    '宣府书局','柴沟堡熏肉','大北街烧饼','口蘑山货','老城布庄','宣府铜锅',
    '京西客栈','宣化剪纸','宣府醋坊','老街钟表','塞上花房','北口皮具',
    '燕北杂货铺','古城邮局','手工糖葫芦','蔚州剪纸','察哈尔奶茶','杏林药铺',
    '德胜园饭庄','南街鞋店','宣府文房','坝上羊肉','老城馅饼','和记点心',
    '钟楼照相馆','张家口特产','南门咖啡','宣府面坊','古城书屋','榆木小馆',
    '葡萄小院','南街百货','塞北旅舍','宣府铜器','宣化老窖','手作陶坊',
    '九镇茶社','山城眼镜','北地小厨','宣府手工坊','花鸟鱼虫','老街粮行',
    '府城饭店','南门茶楼','宣府刀剪','宣化鲜果','老街文具','京西小吃',
    '京西旅社','宣化剪纸馆','古城药房','长城照相馆','清远书画','胡同小面',
    '老街花店','葡萄鲜酿','塞外食府','新华书店','老城理发','燕山茶铺',
    '北方饭馆','宣府客舍','南街点心','老城火烧','钟楼书社','宣府皮货',
    '京北糖坊','御街香油','口北山珍','清远面馆','老街酒楼','南街商行',
    '五谷杂粮','宣府饼铺','宣化糕点','街角花房','塞北烤肉','宣化饭庄',
    '宣府鞋帽','京西老醋','老城铜锅','南街茶馆','边城书屋','老街烘焙'
  ]
  // 木构、砖木、近代商号与现代店面使用同一组北方街景色阶。
  const styles=[
    [0x983f31,0x572728,0xba9e73,0x27665c,0xf5d58a,0x692023], // 朱柱
    [0x774439,0x442f31,0xe8d7ac,0x526d53,0xffe9ad,0x31573d], // 葡萄园
    [0x714532,0x3d2d27,0x9f9280,0x355755,0xf4db90,0x153d3e], // 茶楼
    [0x945a40,0x5b3932,0xe8c79a,0x6f4231,0xfcedbe,0x354657], // 洋楼
    [0x9d4427,0x5a3026,0xd6b586,0x3c7073,0xfce2a4,0x84281f],
    [0x6e392a,0x392824,0xc7b592,0x715140,0xffde97,0x54301d],
    [0x425f65,0x273e43,0xdbd6bf,0x476a65,0xffffff,0x2d6262],
    [0x8c4535,0x4a3231,0xf4dec0,0xaa7444,0xffe8ca,0x9b3a2e]
  ]
  const profiles=[0,1,2,3,4,5,2,6,0,3,1,4,5,7,2,1,6,3,0,4,7,2,3,5,1,4,6,0,2,7,3]
  const noise=(i,j=0)=>{const v=Math.sin(i*91.243+j*111.51+6.12)*44297.341;return v-Math.floor(v)}
  // 所有画布只绘制一次。UV 平铺用于砖墙、窗格和彩绘梁枋。
  function paint(key,w,h,draw,glow=0){
    if(cache.has(key))return cache.get(key)
    const c=document.createElement('canvas')
    const scale=window.compactScene?Math.min(.75,448/Math.max(w,h)):1
    c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale)
    const ctx=c.getContext('2d');ctx.scale(c.width/w,c.height/h)
    const rect=(x,y,a,b,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,a,b)}
    const grad=(a,b,c,d,top,bottom)=>{const g=ctx.createLinearGradient(a,b,c,d);g.addColorStop(0,top);g.addColorStop(1,bottom);return g}
    draw(rect,grad,ctx)
    const tex=new T.CanvasTexture(c)
    tex.colorSpace=T.SRGBColorSpace
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=4
    const mat=new T.MeshStandardMaterial({map:tex,roughness:.86,side:T.DoubleSide})
    if(glow){mat.emissiveMap=tex;mat.emissive.setHex(0xffffff);mat.emissiveIntensity=glow}
    cache.set(key,mat);return mat
  }
  function brick(k){
    return paint('b'+k,256,256,(r,g)=>{
      const tones=[['#9e9991','#737375','#716e6a','#807d79'],['#bfb09e','#995c46','#965840','#a96a50'],['#aaa59c','#85817b','#928c81','#898885']][k]
      r(0,0,256,256,tones[0])
      for(let y=0;y<16;y++)for(let x=-1;x<6;x++){
        const a=51.2*x+25.6*(y%2),b=y*16
        r(a,b,50.1,14.9,tones[1+Math.floor(noise(x%5,y)*3)])
        r(a,b,50,1,'#ffffff23');r(a,b+13.8,50,1.1,'#241c2347')
      }
      for(let i=0;i<500;i++)r(noise(i)*256,noise(i,3)*256,1+noise(i,5)*4,.8,'#ffffff12')
    })
  }
  function tile(){
    return paint('tile',128,128,(r,g)=>{
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        const x=32*i,y=32*j
        r(x,y,32,32,g(x,y,x,y+32,'#27363f','#64727b'))
        r(x,y+28,32,4,'#22303a')
        r(x,y,10,32,g(x,y,x+10,y,'#929b9d','#3d474f'))
        r(x,y,1,32,'#2e3941')
        r(x,y,10,2,'#252c39')
      }
    })
  }
  function frieze(){
    return paint('frieze',256,64,(r,g,c)=>{
      r(0,0,256,64,'#224444')
      r(0,5,256,54,'#39716e')
      r(0,8,256,48,'#213a4a')
      for(const y of [3,59])r(0,y,256,2,'#e4b761')
      for(let n=0;n<4;n++){
        const x=n*64+32
        c.save();c.translate(x,32);c.rotate(Math.PI/4)
        for(const [w,col] of [[17,'#e0b062'],[15,'#357779'],[11,'#6e3631'],[4,'#edc67c']])r(-w,-w,2*w,2*w,col)
        c.restore()
        for(const a of [-32,22])r(x+a,26,10,12,'#6ea39d')
      }
    })
  }
  function windowMat(style){
    return paint('pane'+style,256,256,(r,g,c)=>{
      const shop=style===2||style===3,modern=style>=3
      r(0,0,256,256,g(0,0,0,256,modern?'#385168':'#282128',style===0?'#e4b878':shop?'#b68457':'#879099'))
      if(shop){
        // 橱窗内的层架、礼盒、陶罐与灯光。
        for(let i=0;i<3;i++){
          const x=30+i*95
          r(x,0,2,55,'#291e1c')
          r(x-10,53,20,7,'#e6a643');r(x-6,60,12,4,'#ffe59b')
        }
        for(let j=0;j<3;j++){
          const y=140+j*44
          r(0,y,256,7,'#492e27')
          for(let i=0;i<10;i++){
            const x=i*25+2,h=13+noise(i,j)*20
            const col=['#d29f4a','#b05236','#496f68','#efcc91','#89552e'][Math.floor(noise(i+4,j)*5)]
            r(x,y-h,20,h,col);r(x+1,y-h,18,3,'#f3c481');r(x+5,y-h*.64,10,h*.35,'#fff1b76b')
          }
        }
      }
      if(style===5){
        r(0,0,256,256,'#2827298a')
        for(let j=0;j<13;j++){
          r(14*j,0,14,256,g(14*j,0,14*j+14,0,'#9d9788','#d6c9b6'))
        }
      }else if(style===6){
        r(0,0,256,256,'#27252952')
        for(let j=0;j<36;j++)r(0,j*4,256,3,'#b7b8b2b2')
      }
      c.save();c.transform(1,0,-.46,1,75,0)
      for(const x of [0,150]){r(x,0,39,256,'#fff1c31a');r(x+43,0,7,256,'#ffffff18')}
      c.restore()
      const trim=modern?'#36454d':'#502b25',light=modern?'#bfbdb2':'#a86e41'
      const bar=(x,y,w,h)=>{r(x,y,w,h,trim);r(x,y,w>h?w:1.4,w>h?1.6:h,light)}
      if(!modern){
        for(let x=0;x<=256;x+=32)bar(x,0,4,51)
        for(const y of [13,38,51])bar(0,y,256,5)
        for(let x=0;x<256;x+=64)bar(x,50,6,206)
        if(!shop)for(const y of [91,128,165,202])bar(0,y,256,4)
      }else{
        bar(0,52,256,5);bar(83,0,5,256);bar(168,0,5,256)
      }
      for(const x of [0,248])bar(x,0,8,256)
      for(const y of [0,248])bar(0,y,256,8)
      r(0,0,256,72,g(0,0,0,72,'#160d1670','#1a0b1600'))
    },(style===2||style===3)?.21:.12)
  }
  function balcony(){
    return paint('rail',128,64,(r,g)=>{
      r(0,0,128,64,'#412325');r(1,0,126,60,'#844232')
      for(let i=0;i<4;i++){
        const x=32*i
        r(x+3,4,26,52,'#4a2928');r(x+7,9,18,42,'#b87840')
        r(x+8,10,16,40,'#854332');r(x+13,15,6,30,'#512421')
      }
    })
  }
  function canvasShade(red){
    return paint('awning'+red,128,128,(r,g)=>{
      r(0,0,128,128,'#f3ddad')
      r(0,0,64,128,red?'#a9442d':'#30655a')
      r(0,0,128,128,g(0,0,0,128,'#2a162640','#ffffff05'))
      r(0,116,128,4,'#f2c680')
    })
  }
  // Grid is defined from lower left to upper right, with smooth normals for curved eaves.
  function grid(group,material,n,m,uvx,uvy,sample,flip=false){
    const pos=[],uv=[],ix=[]
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m
      pos.push(...sample(u,v));uv.push(u*uvx,v*uvy)
      if(i&&j){
        const a=(j-1)*(n+1)+i-1,b=a+1,c=a+n+1,d=c+1
        if(flip)ix.push(a,c,b,b,c,d)
        else ix.push(a,b,c,b,d,c)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(ix);geo.computeVertexNormals()
    group.add(new T.Mesh(geo,material))
  }
  function panel(p,x,y,z,w,h,mat,u=1,v=1){
    grid(p,mat,1,1,u,v,(i,j)=>[x+(i-.5)*w,y+(j-.5)*h,z])
  }
  function roof(p,w,d,y,z,rise,curled,shade,half=false){
    const lift=curled?.53:.15
    const span=u=>(u*2-1)
    const ridge=(u,t)=>Math.pow(Math.abs(span(u)),8)*lift*(1-.6*t)
    const surf=(u,t,dir)=>[
      span(u)*(w/2-Math.min(w*.095,d*.31)*t),
      y+rise*(t*.39+t*t*.61)+ridge(u,t),
      z+dir*d*(1-t)
    ]
    const steps=curled?14:8
    for(const dir of half?[1]:[1,-1]){
      grid(p,tile(),steps,4,w/.85,d/1.1,(u,t)=>surf(u,t,dir),dir<0)
      for(const [dy,h,col] of [[0,.10,0x36454b],[-.1,.055,shade]]){
        grid(p,G.mat(col),steps,1,1,1,(u,t)=>{
          const a=surf(u,0,dir)
          a[1]+=dy-h+h*t
          return a
        },dir<0)
      }
    }
    if(!half){
      for(const side of [0,1]){
        grid(p,tile(),6,4,d*2/.85,2.6,(u,t)=>{
          const a=surf(side,t,1);a[2]=z+span(u)*d*(1-t);return a
        },side===1)
      }
      G.box(p,0,y+rise+.03,z,w-2*Math.min(w*.095,d*.31),.23,.27,0x46515b)
      for(const sign of [-1,1]){
        const x=sign*(w/2-Math.min(w*.095,d*.31))
        G.box(p,x,y+rise+.25,z,.76,.2,.28,0x4c575a,0,sign*.62)
        G.box(p,x+sign*.25,y+rise+.49,z,.19,.3,.23,0x3c474f)
      }
    }
  }
  function lantern(p,x,y,z){
    G.cyl(p,x,y+.39,z,.018,.018,.31,0x5e2a20,5)
    G.cyl(p,x,y+.26,z,.125,.125,.09,0xeaa53b,8)
    G.cyl(p,x,y+.11,z,.135,.268,.24,0xe14323,10)
    G.cyl(p,x,y-.13,z,.268,.138,.24,0xce2b18,10)
    G.cyl(p,x,y-.28,z,.126,.126,.08,0xefaa30,8)
    G.cyl(p,x,y-.43,z,.025,.05,.24,0xba321b,5)
  }
  function blade(text){
    for(const [pattern,word] of [[/茶/,'茗茶'],[/葡萄|果/,'鲜果'],[/影|照/,'照相'],[/莜面|面馆|面坊|小面/,'面馆'],[/肉|铜锅/,'羊肉'],[/药/,'药房'],[/饼|糕|点心/,'糕点'],[/客栈|旅/,'客栈'],[/书|文/,'书局'],[/咖啡/,'咖啡'],[/饭|酒|食|餐|厨/,'酒家']]){
      if(pattern.test(text))return word
    }
    return ''
  }
  // 南大街。参考街景中的商厦铝板、玻璃幕墙、沿街小店与住宅楼。
  // 贴图全部在本地按建筑用途绘制，商场分块共用玻璃与橱窗材质。
  const street=[
    // 立面类型，檐高，主体招牌，辅助招牌，底商
    ['glass',18.2,'光大购物中心','GUANGDA   SHOPPING   CENTER',['光大名品','商场入口','黄金珠宝']],
    ['gold',17.6,'光大金店','珠宝首饰 · 黄金典藏',['光大金店','名表维修']],
    ['block',14.3,'','',['朝阳楼饭庄','吴德裕茶庄']],
    ['silver',15.9,'万汇源阳光商厦','一楼  珠宝数码     二楼  时尚男女装',['时尚女装','商场入口','恒上金店']],
    ['ribbon',14.1,'巅峰手机城','智能数码   ·   手机配件',['荣耀体验店','华为专卖店']],
    ['residential',11.1,'','',['手机维修','同仁眼镜','合歌琴行']],
    ['brick',12.7,'','',['光明眼镜','老街照相馆']],
    ['residential',11.1,'','',['洋洋美发厅','大牌女装','刻章复印']],
    ['black',10.8,'特步','运动时尚   /   SPORTS',['特步运动','酸奶大麻花']],
    ['ribbon',14.9,'宣府百货','南大街店',['北方鞋城','宣化特产']],
    ['tower',19.9,'老凤祥银楼','老凤祥珠宝',['老凤祥银楼','珠宝定制']],
    ['red',17.7,'千佳汇','服装超市',['意尔康','地下美食城']],
    ['dark',18.4,'金投汇','休闲娱乐  ·  电影城',['电影院入口','宣府茶社']],
    ['ribbon',15.8,'新华书店','XINHUA   BOOKSTORE',['新华书店','文具用品']],
    ['block',14.6,'','',['宣化白牛奶葡萄','永胜园糕点']],
    ['residential',11.1,'','',['大药房','京都小吃','杭州小笼包']],
    ['brick',12.7,'','',['张家口银行','自助银行']],
    ['silver',15.1,'宣府商厦','日用百货    男女服装    鞋帽箱包',['商厦入口','老城钟表']],
    ['residential',11.1,'','',['莜面馆','复印打字','水果店']],
    ['block',12.6,'','',['柴沟堡熏肉','老街布庄']]
  ]
  const grey=0xb4b1ac,pearl=0xe6e2d6,metal=0x949598,frame=0x333b43
  const colors=[
    ['#f9dc99','#82212a'],['#fff9eb','#282d32'],['#fff4cc','#ae2225'],
    ['#fac03e','#a22620'],['#f3f3e8','#21548d'],['#b61322','#f3f1e8'],
    ['#faf2da','#2a5147'],['#26272b','#e1dbcd']
  ]
  function stoneSkin(type){
    return paint('skin'+type,384,384,(r,g)=>{
      const col=['#ccc7bc','#dadadc','#54565a','#aba498','#dcd5c2'][type]
      const tile=type===3, ny=tile?24:6,nx=tile?10:4
      r(0,0,384,384,tile?'#868582':'#53565b')
      for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
        const x=i*384/nx,y=j*384/ny,w=384/nx-1,h=384/ny-1
        r(x,y,w,h,col)
        r(x,y,w,h,'rgba(54,48,47,'+noise(i,j)*.09+')')
        r(x,y,w,h,g(0,y,0,y+h,'#ffffff1a','#2e221a0f'))
        r(x,y,w,.8,'#ffffff66')
        for(let k=0;k<5;k++)r(x+noise(k,j+i)*w,y,noise(k+i)*5+1,noise(k,j)*h,'#22160c06')
      }
      for(let i=0;i<2200;i++)r(noise(i,9)*384,noise(i,8)*384,noise(i,1)*1.5,.82,'#0f0d1e1c')
    })
  }
  function glazing(style){
    const mat=paint('curtain'+style,768,512,(r,g,c)=>{
      // 天空、沿街树冠、对街楼群在幕墙上的分层倒影。
      const bright=style===1
      r(0,0,768,512,g(0,0,0,512,bright?'#96b3c5':'#45618b',bright?'#d3d7d0':'#a0b9c4'))
      for(let j=0;j<9;j++){
        const x=noise(j,5)*768,y=27+noise(j,2)*103
        r(x,y,140,11,'#fdfbef12')
      }
      for(let j=0;j<9;j++){
        const x=j*96-18,y=133+noise(j,9)*180
        r(x,y,95,512-y,'#2d3b5266');r(x,y+4,96,4,'#b7bdc844')
        for(let l=0;l<6;l++)for(let b=0;b<5;b++){
          r(x+6+b*17,y+19+41*l,11,22,noise(l,j+b)<.2?'#b0c0d141':'#1626355f')
        }
      }
      for(let j=0;j<190;j++){
        c.beginPath();c.arc(noise(j,7)*768,495+noise(j,2)*56+Math.sin(j*.8)*59,16+noise(j,5)*26,0,2*PI)
        c.fillStyle='#17273044';c.fill()
      }
      for(let i=0;i<12;i++)for(let j=0;j<6;j++){
        const x=i*64,y=j*512/6
        r(x,y,64,85.4,'rgba(20,41,64,'+(.06+noise(i,j)*.18)+')')
        r(x,y,64,85.4,g(0,y,0,y+85,'#10223538','#9fc1d010'))
        r(x,y,64,1,'#243441');r(x,y,1,86,'#253747')
        r(x+1,y,1,86,'#cce1ed7a')
      }
    },.15)
    mat.roughness=.25;mat.metalness=.17
    return mat
  }
  function display(kind){
    return paint('view'+kind,512,384,(r,g,c)=>{
      r(0,0,512,384,g(0,0,0,384,'#1b1d21','#534137'))
      for(let j=0;j<4;j++){
        const x=56+j*128
        r(x-19,25,38,4,'#fff7d0');r(x-15,60,29,3,'#e5cb94')
        const bloom=c.createRadialGradient(x,25,3,x,25,50)
        bloom.addColorStop(0,'#ffe5ae6b');bloom.addColorStop(1,'#ffe5ae00')
        r(x-50,0,100,84,bloom)
      }
      for(let i=0;i<7;i++){
        const x=i*75
        r(x,108,66,146,g(0,108,0,254,'#6e4b35','#a78767'))
        for(let j=0;j<4;j++){
          r(x,128+j*31,66,5,'#332c2b')
          for(let k=0;k<5;k++)r(x+4+k*12,111+j*31,8,16,['#c09054','#b3c6bc','#a74731','#5a4136'][Math.floor(noise(k*i+1,j)*4)])
        }
      }
      if(kind===0){
        // 服装橱窗中的模特和台阶。
        for(let i=0;i<3;i++){
          const x=83+i*163,y=i===1?95:112
          r(x-66,332,131,19,'#d2c5b3')
          for(let s of [-1,1]){
            r(x-9+s*16,y+101,18,331-y-101,'#252930')
            r(x-10+s*17,323,26,10,'#141922')
          }
          c.fillStyle='#e8cdb5';c.beginPath();c.ellipse(x,y-14,16,22,0,0,2*PI);c.fill()
          r(x-8,y,16,23,'#ead7ba')
          c.fillStyle=['#d9c3ab','#ae3733','#e9e4d7'][i];c.beginPath()
          for(const [a,b] of [[-35,19],[-9,8],[9,8],[35,19],[53,101],[38,105],[24,45],[33,140],[-33,140],[-24,45],[-38,105],[-53,101]])c.lineTo(x+a,y+b)
          c.fill();r(x-2,y+19,3,119,'#291c2564')
        }
      }else if(kind===2){
        // 大门透出的商场通道。
        r(0,85,512,286,'#212527')
        const wall=(pts,col)=>{
          c.fillStyle=col;c.beginPath()
          for(const [x,y] of pts)c.lineTo(x,y)
          c.closePath();c.fill()
        }
        wall([[0,384],[183,193],[329,193],[512,384]],g(0,193,0,384,'#343332','#b7a18a'))
        for(let i=0;i<4;i++){
          const off=82*i
          for(let j=0;j<4;j++)r(off+j*6+77,90+j*15,57-j*11,3,'#fffce1')
          for(let j=0;j<3;j++)r(17+i*137,329+j*11,88,2,'#efdaac49')
        }
        for(let x of [22,115,373,461]){
          const h=x===22||x===461?205:133
          r(x,103,28,h,'#c7bda8');r(x+22,103,6,h,'#7e7363')
          r(x,119,28,30,'#ab3028')
        }
      }else if(kind===3){
        r(0,93,512,259,g(0,93,0,352,'#332823','#a48159'))
        for(let j=0;j<5;j++){
          const x=15+j*100
          r(x,111,82,95,'#d7a760');r(x+3,114,76,90,'#6a2118')
          c.fillStyle='#fbe6bf';c.beginPath();c.ellipse(x+41,145,32,22,0,0,PI*2);c.fill()
          for(let k=0;k<14;k++){
            c.fillStyle=['#c57131','#893621','#66802c'][k%3]
            c.beginPath();c.arc(x+14+noise(k,j)*53,139+noise(k,j*3)*12,6,0,2*PI);c.fill()
          }
          r(x+12,182,58,6,'#f2d38e');r(x+12,193,38,3,'#edca9e')
        }
        for(let x of [26,280]){
          r(x,247,216,16,'#b67842')
          for(let s of [x+10,x+190])r(s,263,10,72,'#3f261d')
          for(let s of [x+29,x+122]){
            r(s,238,62,16,'#573228');r(s,282,62,8,'#332420')
            for(let dx of [2,49])r(s+dx,243,9,98,'#412a1f')
          }
        }
      }else if(kind===4){
        r(0,94,512,176,'#c3cccf');r(0,95,512,25,'#e7eef0')
        for(let i=0;i<5;i++){
          const x=14+100*i
          r(x,130,85,109,'#445966')
          c.save();c.translate(x+43,188);c.rotate(.21)
          r(-22,-42,44,84,'#19232d')
          r(-19,-38,38,76,g(0,-38,0,38,i%2?'#ffa69a':'#cedcff','#254b7e'))
          c.restore()
        }
        r(0,261,512,72,'#e1dace');r(0,261,512,5,'#fcf8e0')
      }else{
        for(let i=0;i<3;i++){
          const x=1+i*171
          r(x,240,165,98,'#5f4636');r(x,245,165,41,'#c5b08d')
          for(let j=0;j<4;j++){
            r(x+6+j*40,253,30,22,'#fff5d5');r(x+11+j*40,258,19,11,'#ad7145')
          }
          r(x,242,165,3,'#fffadf');r(x,283,165,4,'#eac47c')
        }
      }
      r(0,0,512,384,g(0,0,0,384,'#26344450','#9db4bf30'))
      if(kind===5){
        r(0,0,512,384,g(0,0,0,384,'#111b254d','#16212bc5'))
        r(0,324,512,60,'#a9b3b243')
      }
      for(let k=0;k<10;k++){
        let y=119+noise(k,2)*76
        r(k*53,y,51,338-y,'#24334438')
        for(let j=0;j<3;j++)r(k*53+8+13*j,y+17,7,15,'#111a273b')
      }
      for(let k=0;k<3;k++){
        r(k*170,0,4,384,'#212328');r(k*170+4,0,2,384,'#b0b2b3')
      }
    },.23)
  }
  function acMat(){
    return paint('ac',160,100,(r,g,c)=>{
      r(0,0,160,100,g(0,0,0,100,'#e3e0d6','#aca89c'))
      c.fillStyle='#363539';c.beginPath();c.arc(53,50,43,0,2*PI);c.fill()
      for(let j=3;j<=43;j+=3){
        c.beginPath();c.arc(53,50,j,0,2*PI);c.strokeStyle='#b2ada2';c.stroke()
      }
      for(let j=0;j<9;j++)r(108,47+j*4,41,1,'#6c6963')
      r(114,12,32,9,'#754640')
    })
  }
  function lettering(text,sub,w,h,bg,fg,ad=false){
    const ratio=w/h,H=Math.min(ad?640:320,Math.ceil(1120/ratio)),W=Math.round(H*ratio)
    return paint([text,sub,W,H,bg,fg].join('/'),W,H,(r,g,c)=>{
      r(0,0,W,H,bg)
      r(0,0,W,H,g(0,0,0,H,'#ffffff1f','#00000028'))
      if(ad){
        const x=W*.23,y=H*.5
        const halo=c.createRadialGradient(x,y,3,x,y,W*.36)
        halo.addColorStop(0,'#fff9c23a');halo.addColorStop(1,'#ffd98b00');r(0,0,W,H,halo)
        // 金饰广告画面的两枚金环。
        if(text==='电影时光'){
          r(x-W*.089,y-H*.19,W*.178,H*.38,'#261f25')
          for(let j=0;j<11;j++)r(x-W*.089+W*.016*j,y-H*.184,W*.011,H*.032,'#ffffff')
          c.beginPath();c.moveTo(x-W*.031,y-H*.094);c.lineTo(x+W*.037,y);c.lineTo(x-W*.031,y+H*.094)
          c.fillStyle='#fff3e8';c.fill()
        }else if(text==='珠宝臻选'){
          c.strokeStyle='#e9faff';c.lineWidth=W*.006
          for(let i=0;i<12;i++){
            const a=i*PI/6
            c.beginPath();c.moveTo(x,y+H*.246);c.lineTo(x+W*.128*Math.cos(a),y-H*.11+H*.078*Math.sin(a))
            c.lineTo(x+W*.085*Math.cos(a),y-H*.208+H*.045*Math.sin(a));c.stroke()
          }
        }else for(let k=0;k<2;k++){
          c.beginPath();c.ellipse(x+(k-.5)*W*.107,y,W*.091,H*.289,k?.47:-.58,0,2*PI)
          c.strokeStyle=g(0,y-H*.27,0,y+H*.27,'#fff5bf','#b97b35')
          c.lineWidth=W*.016;c.stroke()
        }
        for(let j=0;j<H;j+=4)r(0,j,W,.6,'#00000056')
      }else{
        for(let j=0;j<W;j+=H*.95)r(j,0,.85,H,'#0000001c')
        r(0,0,W,3,'#efefea4d');r(0,H-4,W,4,'#170e1888')
      }
      const vertical=H>W*1.35,dx=ad?.67:.5
      c.textAlign='center';c.textBaseline='middle'
      function line(str,y,h,col,weight){
        const n=[...str].length,space=vertical?H*.9:W*(ad?.56:.91)
        const px=Math.floor(Math.min(h,space/n*.98))
        const step=Math.min(space/n,px*1.28)
        c.font=weight+' '+px+'px "PingFang SC","Microsoft YaHei",sans-serif'
        c.fillStyle=col
        for(let j=0;j<n;j++){
          const u=(j-(n-1)/2)*step,x=W*dx+(vertical?0:u),v=y+(vertical?u:0)
          if(weight===900){
            c.fillStyle='#171314ab';c.fillText(str[j],x+px*.041,v+px*.057)
            c.fillStyle=col
          }
          c.fillText(str[j],x,v)
        }
      }
      line(text,H*(sub?.403:.518),vertical?W*.82:ad?H*.23:sub?H*.56:H*.724,fg,900)
      if(sub)line(sub,H*(ad?.676:.804),ad?H*.092:H*.162,fg,600)
    },.31)
  }
  function cityShop(i,w,d,variant,local){
    const [type,h,title,subtitle,tenants]=street[variant]
    const p=new T.Group(),f=d*.5,z=f-.49,a=w/2
    const b=(...args)=>G.box(p,...args)
    const face=(x,y,z,w,h,mat,u,v)=>panel(p,x,y,z,w,h,mat,u,v)
    const ad=(x,y,z,w,h,text,sub,bg,fg,poster=false)=>{
      b(x,y,z-.07,w+.075,h+.075,.13,0x383635)
      face(x,y,z,w,h,lettering(text,sub,w,h,bg,fg,poster))
    }
    const small=type==='residential'||type==='brick'||type==='block'
    const cladding=small?3:type==='black'||type==='dark'?2:type==='silver'?1:type==='gold'?4:0
    const glass=glazing(type==='gold'||type==='ribbon'?1:0)
    const stone=stoneSkin(cladding)
    p.name=(i<20?'南大街':i<40?'鼓楼北街':'沿街商铺')+' · '+(local||title||tenants.join(' / '))
    b(0,h/2,-.25,w-.17,h,d-.52,grey)
    face(0,h/2,z,w-.17,h,stone,w/5.2,h/5)
    // 立面两侧的收边、勒脚和巷口侧窗。
    for(let s of [-1,1]){
      grid(p,stone,1,1,d/5,h/5,(u,v)=>[s*(a-.078),v*h,u*(d-.53)-f+.01],s===1)
      for(let k=0;k<3;k++){
        const sz=(k-1)*2.62-.21
        for(let j=0;j<Math.floor((h-4)/3.52);j++){
          let sy=5.98+j*3.52
          grid(p,windowMat(4),1,1,1,1,(u,v)=>[s*(a-.059),sy+(v-.5)*1.89,sz+(u-.5)*1.65],s===1)
          b(s*(a-.056),sy-1,sz,.1,.113,1.77,metal)
        }
      }
      b(s*(a-.141),h*.5,z+.176,.255,h,.36,small?grey:pearl)
      b(s*(a-.146),.31,z+.22,.28,.62,.41,frame)
    }
    b(0,.115,f-.235,w-.175,.23,.895,0x807c79)
    b(0,.20,f-.226,w-.142,.074,.90,0xbab7b0)
    b(0,1.61,z+.025,w-.33,2.86,.044,frame)
    const brands=local?[local]:tenants,unit=(w-.4)/brands.length
    for(let k=0;k<brands.length;k++){
      const x=(k-(brands.length-1)/2)*unit,text=brands[k],u=unit-.062
      let [fg,bg]=colors[(3*i+k+5)%colors.length]
      if(/珠宝|金店|凤祥/.test(text))[fg,bg]=['#ffdf76','#76442b']
      if(/维修|特步|意尔康/.test(text))[fg,bg]=['#faf9f2','#262527']
      if(/张家口银行|自助银行/.test(text))[fg,bg]=['#f5f2e5','#8a2528']
      if(/商场入口|商厦入口/.test(text))[fg,bg]=['#edb827','#27292e']
      const door=Math.min(2.45,u*.51),nx=u>=6.1?2:1
      const cx=x+(k%2?1:-1)*(u-door-.28)*(nx===2?0:.49)
      const kind=/服装|鞋|装|时尚|特步|意尔康|运动|名品/.test(text)?0:
        /饭|吃|食|笼|麻花|面馆|肉|点|烧|膳|厨|莜/.test(text)?3:
        /手机|荣耀|华为|维修|银行|影|相馆|复印/.test(text)?4:/入口/.test(text)?2:1
      const glassBox=(gx,gw)=>{
        if(gw<.24)return
        b(gx,1.625,z+.16,gw,2.726,.148,frame)
        face(gx,1.658,z+.243,gw-.096,2.492,display(kind),Math.max(1,Math.round(gw/4)))
        b(gx,.365,z+.261,gw,.189,.174,metal)
        b(gx,.437,z+.297,gw,.03,.15,pearl)
        const panes=Math.max(1,Math.round(gw/1.56))
        for(let n=1;n<panes;n++)b(gx+gw*(n/panes-.5),1.681,z+.268,.043,2.44,.06,0x4b5055)
      }
      const left=x-u*.5,right=x+u*.5
      const cutL=cx-door/2-.068,cutR=cx+door/2+.068
      glassBox((left+cutL)/2,cutL-left)
      glassBox((right+cutR)/2,right-cutR)
      // 玻璃双扇门，腰线、拉手、门楣和灯箱。
      face(cx,1.614,z+.058,door,2.719,display(kind===2||(i+k)%3===0?2:5))
      b(cx,2.563,z+.127,door,.071,.142,metal)
      b(cx,1.423,z+.08,.044,2.363,.07,metal)
      b(cx,1.23,z+.101,door,.073,.049,i%3?0x94242c:0xc79a49)
      for(let s of [-1,1]){
        b(cx+s*door*.5,1.621,z+.14,.098,2.797,.211,metal)
        b(cx+s*.094,1.296,z+.181,.032,.605,.048,pearl)
        b(x+s*u*.5,1.632,z+.206,.069,2.80,.351,grey)
        b(x+s*u*.5,1.632,z+.395,.085,2.80,.03,metal)
      }
      const dh=small?1.023:1.241
      b(x,2.993+dh/2,f-.121,u,dh+.067,.702,frame)
      ad(x,2.993+dh/2,f+.314,u-.071,dh-.022,text,'',bg,fg)
      b(x,2.965,f+.136,u,.061,.51,0x303238)
      b(x,2.924,f+.252,u-.2,.026,.052,0xffebbd)
      for(let j=0;j<Math.round(unit/2);j++)b(left+unit*(j+.5)/Math.round(unit/2),2.922,f+.123,.14,.042,.119,0xfff9d9)
    }
    const low=small?4.09:4.31
    b(0,low,f-.123,w-.1,.11,1.037,metal)
    b(0,low+.066,f+.334,w-.084,.047,.167,pearl)
    if(small){
      const rows=2,step=(h-low)/rows,n=Math.max(4,Math.round(w/2.78)),dx=(w-.64)/n
      const red=type==='brick'
      for(let j=0;j<rows;j++){
        const y=low+(j+.537)*step
        b(0,y-step*.5,z+.076,w-.28,.112,.174,red?0x7e4c41:grey)
        for(let k=0;k<n;k++){
          const x=dx*(k-(n-1)*.5),ww=dx*(red?.688:.581),hh=step*.558
          b(x,y,z+.053,ww+.122,hh+.132,.095,0x575a58)
          face(x,y,z+.11,ww,hh,windowMat(4+Math.floor(noise(i+k,j)*3)))
          b(x,y-hh/2-.091,z+.131,ww+.256,.111,.286,pearl)
          b(x,y+hh/2+.053,z+.112,ww+.156,.087,.172,grey)
          b(x,y+hh*.26,z+.128,ww,.06,.067,pearl)
          b(x-ww*.139,y,z+.12,.063,hh,.081,pearl)
          if((i+k+j)%3!==0){
            const ax=x+.278,ay=y-hh/2-.454
            b(ax,ay,z+.271,.826,.545,.438,0xc7c0b1)
            face(ax,ay,z+.497,.811,.527,acMat())
            b(ax,ay-.29,z+.255,.886,.065,.513,frame)
            b(ax+.432,ay+.326,z+.249,.051,.697,.05,0x8c8880)
          }
        }
      }
      if(red)for(let k=0;k<=n;k++)b(dx*(k-n*.5),(h+low)*.5,z+.141,.242,h-low,.293,0x8d5d52)
      if(type==='block'){
        for(let k=0;k<n;k+=2){
          const x=dx*(k-(n-1)*.5)
          b(x,low+step*.318,z+.395,dx*.77,.102,.862,metal)
          for(let b0=0;b0<=7;b0++)b(x+dx*.74*(b0/7-.5),low+step*.318+.357,z+.78,.026,.717,.034,frame)
          b(x,low+step*.318+.709,z+.78,dx*.779,.036,.058,frame)
        }
      }
      b(0,h-.131,f-.064,w-.048,.122,.96,0x66615c)
      b(0,h-.023,f-.064,w-.049,.119,1.272,pearl)
      roof(p,w-.06,d*.5+.23,h+.084,.311,1.14,false,0x5b5752)
      return p
    }
    const tall=type==='tower',silver=type==='silver',black=type==='black'
    const glassWall=type==='glass'||type==='gold'||tall||type==='dark'
    const up=h-low
    if(glassWall){
      const curved=tall?1:0,width=w-(curved?2.91:.665),columns=Math.round(width/(type==='glass'?.889:1.45))
      const dist=u=>z+.111+curved*.603*(1-(u*2-1)**2)
      grid(p,glass,columns,1,1,1,(u,v)=>[(u-.5)*width,low+v*up,dist(u)])
      for(let j=0;j<=columns;j++){
        let u=j/columns
        b((u-.5)*width,low+up*.5,dist(u)+.095,.079,up,.278,type==='glass'?0xc5cacc:0x555e6a)
      }
      if(!tall)for(let j=1;j<6;j++)b(0,low+j*up/6,z+.141,width,.062,.092,0x4f5b68)
      if(tall){
        for(let s of [-1,1])ad(s*(a-.812),low+up/2,f+.024,1.114,up-.48,s<0?'老凤祥银楼':'黄金珠宝','','#232c36','#ffe38e')
      }
      const gold=type==='gold',dark=type==='dark'
      ad(0,low+up*(gold?.788:.205),f+.608,w-(tall?3.31:1.01),gold?1.826:2.017,title,tall?'':subtitle,gold?'#d4ae70':dark?'#852734':'#243749','#ffda73')
      ad(0,low+up*(gold?.408:.576),f+.624,w*(tall?.602:.727),up*(gold?.437:.393),gold?'金秋礼遇':dark?'电影时光':tall?'珠宝臻选':'璀璨金秋',gold?'黄金  ·  珠宝  ·  翡翠':'南大街    宣化店',gold?'#8d572b':dark?'#781823':'#191b2c','#fff1c1',true)
      if(type==='glass'){
        const ht=2.64
        grid(p,glass,1,1,1,.35,(u,v)=>[(u-.5)*w*.67,h+.09+v*ht*(1-u*.918),z-.66])
        for(let j=0;j<=9;j++){
          const u=j/9,dy=ht*(1-u*.918)
          b((u-.5)*w*.67,h+.09+dy*.5,z-.54,.093,dy,.112,pearl)
        }
      }
    }else if(silver){
      ad(0,h-2.62,f+.037,w-.65,3.317,title,'','#d3d2cf','#f5d777')
      const lh=up-4.7
      for(let j=0;j<=2;j++)b(0,low+.118+j*lh*.5,f-.096,w-.28,.158,.525,metal)
      ad(0,low+.193+lh*.75,f+.183,w-.69,lh/2-.298,variant===3?'巅峰手机城':'宣化老字号','','#cbcccb','#20395f')
      ad(0,low+.12+lh*.25,f+.181,w-.69,lh/2-.314,subtitle,'','#e4e1d7','#ba7713')
      for(let j=0;j<4;j++)b((j-1.5)*w*.232,h-.329,f+.12,.329,.174,.492,frame)
    }else if(type==='ribbon'){
      for(let j=0;j<3;j++){
        const y=low+up*(j+.528)/3
        b(0,y,z+.16,w-.48,up*.184,.244,frame)
        face(0,y,z+.29,w-.542,up*.175,glass,1,.49)
        for(let n=0;n<=10;n++)b((n/10-.5)*(w-.51),y,z+.313,.049,up*.182,.068,metal)
        b(0,y-up*.099,z+.178,w-.249,.162,.494,pearl)
      }
      ad(0,h-2.225,f+.249,w*.794,2.764,title,subtitle,variant===13?'#981e21':'#282e37','#fff7e6')
    }else{
      const red=type==='red'
      ad(0,low+up*.448,f+.165,w*(red?.638:.842),up*.688,title,subtitle,red?'#962733':'#292929',red?'#ffe3b5':'#df3931')
      if(red)for(let s of [-1,1])ad(s*w*.415,low+up*.447,f+.291,w*.139,up*.721,s<0?'服装超市':'品牌服饰','','#962331','#fff3d9')
      for(let j=0;j<6;j++)b(w*(j-2.5)/6,h-.45,f-.223,.286,.14,.705,frame)
    }
    // 雨棚的铝合金吊杆和夹胶玻璃顶。
    if(!black){
      const cw=w*.59
      b(0,2.92,f+.226,cw,.073,1.235,0x85959d)
      for(let n=0;n<=5;n++){
        const x=cw*(n/5-.5)
        b(x,2.893,f+.226,.069,.12,1.297,frame)
        b(x,3.38,f+.591,.034,.035,1.019,metal,0,0,.997)
      }
      b(0,2.895,f+.856,cw+.13,.11,.064,metal)
    }
    b(0,h+.044,0,w-.041,.138,d-.066,metal)
    b(0,h+.144,z+.12,w-.136,.175,.457,pearl)
    b(-w*.187,h+.642,-.286,3.632,1.087,2.64,grey)
    b(-w*.187,h+1.23,-.286,3.852,.103,2.799,metal)
    if(tall||type==='red'){
      const tw=w*.793,hh=tall?19.3:15.6
      b(0,h+hh*.5,-1,tw,hh,d-.2-2,0xd4c7aa)
      const tf=f-2.093
      for(let s of [-1,1]){
        grid(p,stoneSkin(4),1,1,2,hh/5,(u,v)=>[s*(tw*.5+.01),h+v*hh,u*(d-2.2)-f+.1],s===1)
        for(let k=0;k<6;k++)for(let j=0;j<3;j++){
          let y=h+(k+.53)*hh/6,sz=-1+(j-1)*2.206
          grid(p,windowMat(4),1,1,1,1,(u,v)=>[s*(tw*.5+.026),y+(v-.5)*1.82,sz+(u-.5)*1.36],s===1)
        }
      }
      face(0,h+hh*.5,tf,tw*.365,hh-.7,glass)
      for(let s of [-1,1]){
        b(s*tw*.189,h+hh/2,tf,.123,hh,.392,pearl)
        for(let k=0;k<6;k++)for(let j=0;j<2;j++){
          const y=h+(k+.537)*hh/6,x=s*tw*(.269+.139*j)
          b(x,y,tf,tw*.112,hh*.103,.097,frame)
          face(x,y,tf+.057,tw*.109,hh*.101,windowMat(4))
        }
      }
      b(0,h+hh-.164,-1,tw+.212,.322,d-2.064,pearl)
    }
    return p
  }
  window.makeShop=(index,width,depth)=>{
    const p=new T.Group(),i=Math.abs(index|0),front=depth*.5
    const name=names[i%names.length]
    if(i<20)return cityShop(i,width,depth,i)
    if((i<40&&[1,3,6].includes(i%7))||(i>=40&&i%3!==2)){
      return cityShop(i,width,depth,[2,5,6,15,19][(i*3)%5],name)
    }
    const style=profiles[(i+Math.floor(i/31)*7)%profiles.length]
    const [wood,dark,plaster,accent,fg,bg]=styles[style]
    const urban=style===6||style===7,west=style===3
    const classic=!urban&&!west,ornate=style===0||style===2
    const floors=[3,2,2,3,2,2][i]||(urban?3+Number(noise(i,1)>.55):west?3:ornate&&noise(i,2)>.52?3:2)
    const h=4.38,level=(urban?3.14:2.98)+noise(i,4)*.29
    const top=h+level*(floors-1),end=.5*width,wall=front-.29
    const bays=width>=14?5:3,pitch=(width-.96)/bays
    const stone=urban?0x938d87:0x77716c,trim=west?0xf6ddb3:urban?0xeee5d4:0xd4ae6d
    const b=(...a)=>G.box(p,...a),c=(...a)=>G.cyl(p,...a)
    p.name=(i<40?'鼓楼北街':'沿街商铺')+' · '+name
    // Wall shell, plinth and flank returns.
    b(0,top/2,-.125,width-.5,top,depth-.33,plaster)
    b(0,.19,-.02,width-.24,.38,depth-.06,stone)
    const masonry=brick(west?1:style%2?2:0)
    if(!urban){
      if(style!==1&&style!==4)panel(p,0,top*.5,wall+.008,width-.5,top,masonry,width/2.24,top/2.24)
      for(const s of [-1,1]){
        grid(p,masonry,1,1,depth/2.24,top/2.24,(u,v)=>[s*(end-.242),v*top,(u-.5)*(depth-.34)-.12],s===1)
      }
    }
    for(const s of [-1,1]){
      const x=s*(end-.37)
      b(x,top*.5,wall+.10,.46,top,.37,west?trim:urban?plaster:stone)
      if(classic)panel(p,x,top*.5,wall+.289,.46,top,masonry,.23,top/2.24)
      b(x,.37,wall+.15,.55,.74,.46,stone)
      b(x,top-.25,wall+.16,.62,.25,.47,trim)
      b(x,top-.08,wall+.15,.70,.14,.52,dark)
      // Window returns on cross streets, below the upper cornice.
      const sx=s*(end-.18),sy=h+level*.54
      b(sx,h-.24,-.135,.23,.25,depth-.33,classic?stone:trim)
      b(sx,top-.27,-.135,.24,.24,depth-.33,classic?dark:trim)
      for(const dz of [-1,1]){
        const sz=dz*depth*.225
        b(sx,sy,sz,.115,2.03,2.11,classic?wood:trim)
        grid(p,windowMat(classic?1:4),1,1,1,1,(u,v)=>[s*(end-.104),sy+(v-.5)*1.8,sz+(u-.5)*1.9],s===1)
        b(s*(end-.14),sy-1.05,sz,.23,.12,2.33,classic?stone:trim)
      }
    }
    // The front row of display cases and the recessed double entrance.
    const doorway=urban&&i%2?1:Math.floor(bays*.5)
    b(0,1.67,wall+.026,width-1.0,2.83,.05,dark)
    for(let k=0;k<bays;k++){
      const x=(k-(bays-1)*.5)*pitch,w=pitch-.25
      if(k===doorway){
        const dw=Math.min(w,2.34),dz=wall+.08
        b(x,1.46,dz,dw+.2,2.85,.045,wood)
        for(const s of [-1,1]){
          const a=x+s*dw*.25
          panel(p,a,1.66,dz+.036,dw*.5-.045,2.16,windowMat(urban?4:0))
          b(a,.39,dz+.045,dw*.5-.04,.53,.04,wood)
          b(x+s*.1,1.21,dz+.124,.045,.47,.08,0xedc773)
        }
        b(x,.08,wall+.24,dw+.40,.16,.53,0xbdb0a1)
        b(x,2.84,dz+.11,dw+.22,.16,.19,wood)
      }else{
        b(x,1.71,wall+.077,w+.12,2.42,.11,wood)
        panel(p,x,1.75,wall+.139,w,2.11,windowMat(urban?3:2),w>3.55?2:1)
        b(x,.59,wall+.19,w+.16,.11,.20,urban?trim:wood)
        b(x,.37,wall+.13,pitch-.04,.21,.24,dark)
      }
    }
    b(0,2.97,wall+.17,width-1.02,.22,.30,dark)
    for(let k=0;k<=bays;k++){
      const x=(k-bays*.5)*pitch
      if(ornate){
        c(x,2.02,front+.04,.118,.138,3.41,wood,8)
        b(x,.34,front+.03,.36,.52,.33,stone)
        b(x,.62,front+.04,.30,.095,.30,trim)
        b(x,2.91,front+.04,.34,.17,.33,trim)
      }else b(x,1.68,wall+.18,.21,2.98,.28,urban?trim:wood)
    }
    // Fascia, framed overhead sign and street-facing two-sided blade.
    b(0,3.60,wall+.13,width-1.04,1.13,.29,urban?bg:dark)
    const signWidth=Math.min(width-2.63,name.length*(urban?1.20:1.06)+.88)
    b(0,3.56,front+.069,signWidth+.24,1.17,.16,wood)
    G.sign(p,name,0,3.56,front+.157,signWidth,1.02,fg,bg)
    for(const y of [3.02,4.105])b(0,y,front+.158,signWidth+.12,.045,.05,trim)
    const label=blade(name)
    if(label&&(i<6||i%3!==0)){
      const x=(i%2?1:-1)*(end-.5),z=front+.46
      b(x,4.28,z-.08,.08,.09,.95,dark)
      b(x,3.39,z,.116,1.66,.69,dark)
      for(const s of [-1,1])G.sign(p,label,x+s*.067,3.39,z,.64,1.57,0xffe8a1,0x922d26,s*PI/2)
      b(x,2.53,z,.17,.07,.74,trim)
    }
    const shade=style===1||style===3||style===7||style===4
    if(shade){
      for(let k=0;k<bays;k++){
        if(k===doorway&&style!==3)continue
        const x=(k-(bays-1)/2)*pitch,w=pitch-.11
        const mat=canvasShade(style===4||style===7)
        grid(p,mat,1,1,4,1,(u,v)=>[x+(u-.5)*w,2.55+v*.4,front+.834-v*.94])
        panel(p,x,2.445,front+.831,w,.215,mat,4,1)
        for(const s of [-1,1])b(x+s*(w/2-.05),2.43,front+.33,.035,.038,1.04,dark,0,0,-.21)
      }
    }
    if(classic){
      b(0,4.23,front+.03,width-.77,.26,.45,wood)
      panel(p,0,4.23,front+.264,width-.78,.205,frieze(),Math.round(width/1.13))
      if(!ornate)roof(p,width-.12,1.19,4.31,wall-.06,.46,style===5,trim,true)
      else b(0,4.39,front+.23,width-.63,.14,.86,dark)
      const dx=Math.min(end-1.29,signWidth/2+.67)
      for(const side of [-1,1])lantern(p,side*dx,3.59,front+.50)
    }else{
      b(0,4.27,front+.02,width-.22,.24,.75,trim)
      b(0,4.405,front+.10,width-.19,.07,.87,dark)
    }
    // Upper storeys, continuous galleries and projecting masonry cornices.
    for(let l=1;l<floors;l++){
      const y=h+(l-1)*level
      const spans=urban?Math.floor(width/2.57):bays
      const step=(width-1.12)/spans
      for(let k=0;k<spans;k++){
        const x=(k-(spans-1)*.5)*step
        const win=step*(west?.64:urban?.75:.87),wy=y+level*.52,ht=level*(urban?.54:.63)
        b(x,wy,wall+.035,win+.14,ht+.18,.12,classic?wood:trim)
        panel(p,x,wy,wall+.105,win,ht,windowMat(classic?Number((k+i+l)%3===0):4),classic&&win>3.4?2:1)
        b(x,wy-ht/2-.11,wall+.16,win+.31,.15,.3,classic?dark:trim)
        if(west){
          b(x,wy+ht/2+.19,wall+.15,win+.31,.16,.29,trim)
          b(x,wy+ht/2+.25,wall+.22,.33,.27,.27,0xe1b77d)
        }
      }
      if(ornate){
        b(0,y+.065,front+.177,width-.81,.15,1.02,wood)
        panel(p,0,y+.54,front+.62,width-1.04,.54,balcony(),Math.floor(width/1.7))
        for(const h0 of [.23,.875])b(0,y+h0,front+.62,width-.93,.11,.105,wood)
        for(let k=0;k<=bays;k++){
          const x=(k-bays*.5)*pitch
          b(x,y+level*.5,front+.295,.17,level,.18,wood)
          b(x,y+.54,front+.62,.102,.89,.12,dark)
          b(x,y+.985,front+.62,.135,.095,.135,trim)
          b(x,y+level-.36,front+.3,.52,.14,.39,accent)
          b(x,y+level-.24,front+.3,.74,.13,.54,wood)
        }
        b(0,y+level-.10,front+.118,width-.5,.23,.86,dark)
        panel(p,0,y+level-.1,front+.56,width-.77,.19,frieze(),Math.round(width/1.15))
        if(l<floors-1)roof(p,width-.15,1.19,y+level-.035,wall-.06,.44,true,trim,true)
      }else{
        b(0,y+level-.16,wall+.155,width-.4,.18,.42,classic?wood:trim)
        if(classic||west)for(let k=0;k<=spans;k++){
          b((k-spans*.5)*step,y+level*.5,wall+.105,west?.20:.15,level,.25,classic?wood:trim)
        }
      }
    }
    if(classic){
      b(0,top+.035,0,width-.24,.18,depth-.05,dark)
      roof(p,width-.055,depth/2+.33,top+.13,.39,ornate?1.86:1.55,ornate||style===5,trim)
      if(!ornate)for(const s of [-1,1])b(s*(end-.3),top+.19,-.04,.44,.45,depth-.17,stone)
    }else{
      b(0,top,0,width-.075,.26,depth-.05,trim)
      b(0,top+.22,-.09,width-.36,.25,depth-.41,stone)
      b(0,top+.45,wall+.01,width-.34,.63,.27,plaster)
      b(0,top+.805,wall+.02,width-.22,.12,.4,trim)
      if(west){
        b(0,top+.95,wall+.04,width*.4,.70,.35,plaster)
        b(0,top+1.34,wall+.025,width*.42,.13,.48,trim)
        b(0,top+1.075,wall+.26,width*.29,.13,.075,wood)
        for(const s of [-1,1])b(s*width*.18,top+.96,wall+.15,.17,.62,.39,trim)
      }else{
        b(.21*width,top+1.01,-1.75,3.45,1.44,2.85,plaster)
        b(.21*width,top+1.78,-1.75,3.67,.16,3.01,stone)
        for(const s of [-1,1])b(-.22*width+s*.65,top+.68,-.4,1.08,.77,1.04,0xb7b7ad)
      }
    }
    return p
  }
})()
