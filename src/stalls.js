// 南大街手推车。+Z 为迎客面，轮胎与两只支脚落在 y=0。
;(()=>{
  'use strict'
  const T=THREE,{box,cyl,sign,add}=G, PI=Math.PI
  const wood=0x854527,oak=0xbb7540,edge=0x573025,cream=0xffecc1,gold=0xe7aa50
  const themes=[
    ['宣化白牛奶葡萄',0x478f66,0x214f43,'本地鲜果'],
    ['老街冰糖葫芦',0xd93e30,0x981f22,'现蘸山楂'],
    ['南街小花铺',0xe68b84,0x923d57,'今日鲜花'],
    ['宣府大碗茶',0x388697,0x163e51,'热茶']
  ]
  const ico=new T.IcosahedronGeometry(1), bud=new T.OctahedronGeometry(1)
  const wheel=new T.TorusGeometry(.314,.04,5,16)
  const handle=new T.TorusGeometry(.181,.022,5,12,PI)
  function oval(g,x,y,z,a,b,c,color,shape=ico){
    const m=add(g,shape,color,x,y,z)
    m.scale.set(a,b,c)
    return m
  }
  function stick(g,x,y,z,X,Y,Z,d,c){
    const delta=new T.Vector3(X-x,Y-y,Z-z)
    const m=box(g,(x+X)/2,(y+Y)/2,(z+Z)/2,d,delta.length(),d,c)
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize())
  }
  // 连续弯曲的布面，每道色条两头都裁出圆弧形下摆。
  const cloth=new Map(), bands=13, sw=2.8/bands
  function awningMesh(){
    const pts=[],faces=[]
    for(const [y,z] of [[2.39,-.9],[2.51,-.51],[2.76,0],[2.51,.51],[2.39,.9]]){
      const n=pts.length/3
      pts.push(-sw/2,y,z,sw/2,y,z)
      if(n)faces.push(n-2,n,n-1,n-1,n,n+1)
    }
    for(const side of [-1,1]){
      const n=pts.length/3
      pts.push(-sw/2,2.39,side*.9,sw/2,2.39,side*.9)
      for(let j=0;j<=6;j++){
        const a=PI*j/6
        pts.push(sw/2*Math.cos(a),2.287-.063*Math.sin(a),side*.9)
        faces.push(n,n+j+1,n+j+2)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    return geo
  }
  const fabric=awningMesh()
  function canopy(g,name,accent,base){
    for(let i=0;i<bands;i++){
      const c=i%2?cream:accent
      if(!cloth.has(c))cloth.set(c,new T.MeshStandardMaterial({color:c,side:T.DoubleSide,roughness:1}))
      add(g,fabric,cloth.get(c),(i-6)*sw,0,0)
    }
    box(g,0,2.706,0,2.73,.064,.06,wood)
    for(const s of [-1,1]){
      box(g,0,2.363,s*.85,2.77,.05,.052,wood)
      for(const r of [-1,1]){
        const x=1.071*s,z=.455*r
        box(g,x,1.679,z,.059,1.67,.059,wood)
        for(const y of [1.027,2.289])box(g,x,y,z,.071,.079,.071,gold)
        stick(g,x,2.05,z,x,2.344,.85*r,.045,wood)
        stick(g,x,2.333,.85*r,x,2.482,.506*r,.05,wood)
        stick(g,x,2.482,.506*r,x,2.696,0,.05,wood)
      }
    }
    for(const s of [-1,1]){
      box(g,s*.527,2.25,.81,.027,.23,.027,gold)
      box(g,s*1.126,2.16,.821,.018,.365,.018,edge)
      oval(g,s*1.126,2.058,.821,.079,.112,.079,0xf25029)
      cyl(g,s*1.126,1.939,.821,.023,.048,.112,gold,6)
    }
    box(g,0,2.074,.811,1.59,.315,.06,edge)
    sign(g,name,0,2.074,.845,1.535,.276,cream,base)
  }
  function cart(g,accent,base,label){
    box(g,0,.612,0,2.23,.405,1.008,base)
    box(g,0,.429,0,2.294,.077,1.063,edge)
    box(g,0,.797,0,2.355,.092,1.108,wood)
    box(g,0,.852,0,2.386,.044,1.14,oak)
    cyl(g,-.678,.354,0,.052,.052,1.359,edge,8).rotation.x=PI/2
    for(const s of [-1,1]){
      const z=s*.613
      add(g,wheel,0x38272a,-.678,.354,z)
      for(let j=0;j<4;j++)box(g,-.678,.354,z,.62,.037,.042,oak,0,j*PI/4)
      cyl(g,-.678,.354,z,.084,.084,.115,wood,10).rotation.x=PI/2
      cyl(g,-.678,.354,s*.675,.045,.045,.022,gold,8).rotation.x=PI/2
      box(g,.941,.2,.418*s,.084,.4,.081,wood)
      box(g,.941,.036,.418*s,.102,.072,.1,edge)
      box(g,1.255,.711,.428*s,.287,.068,.068,wood)
      box(g,0,.713,.51*s,2.2,.023,.017,gold)
      for(const x of [-1.06,-.293,.272,1.06])box(g,x,.614,.515*s,.046,.294,.036,oak)
      box(g,1.119*s,.609,0,.018,.19,.844,accent)
    }
    box(g,.668,.607,.52,.688,.254,.039,oak)
    sign(g,label,.668,.607,.543,.65,.217,base,cream)
  }
  function tray(g,x,y,z,w,h,d,c){
    box(g,x,y+.012,z,w-.046,.024,d-.046,wood)
    for(const s of [-1,1]){
      box(g,x,y+h/2,z+s*(d-.023)/2,w,h,.023,c)
      box(g,x+s*(w-.023)/2,y+h/2,z,.023,h,d-.046,c)
    }
  }
  function leaf(g,x,y,z,s,c=0x4e8d3e){
    const m=oval(g,x,y,z,.107,.043,.064,c,bud)
    m.rotation.z=s*.49
  }
  function grapes(g){
    function bunch(x,y,z,k){
      const colors=[0xb9d55b,0xf7ec93,0xdfe872,0x9ecb57,0xe4f39a]
      for(let j=0;j<4;j++){
        const n=[4,4,3,1][j]
        for(let i=0;i<n;i++){
          const angle=2*PI*i/n+.68*j+k
          const r=[.074,.071,.052,0][j]
          oval(g,x+r*Math.cos(angle),y-j*.079,z+r*Math.sin(angle),.059,.077,.059,colors[(2*i+j+k)%5])
        }
      }
      leaf(g,x+.081,y+.089,z,1)
      leaf(g,x-.08,y+.078,z,-1,0x659435)
    }
    for(let i=0;i<3;i++){
      const x=(i-1)*.665
      tray(g,x,.874,.077,.65,.135,.77,0xda984b)
      box(g,x,1.023,-.096,.581,.224,.293,0x819534)
      for(const s of [-1,1])bunch(x+s*.142,1.158,.235,i+(s+1))
      bunch(x,1.353,-.09,2*i)
    }
    // 葡萄藤搭在横杆上，串果从两侧垂下。
    box(g,0,1.959,-.454,2.13,.048,.045,wood)
    for(const s of [-1,1]){
      stick(g,s*.691,1.967,-.454,s*.786,1.747,-.407,.024,0x727636)
      bunch(s*.786,1.73,-.407,s+1)
      for(let j=0;j<4;j++)leaf(g,s*(.944-j*.191),1.94-.047*(j%2),-.388,s,0x53963e)
    }
  }
  function candy(g){
    // 草靶上向外展开的山楂串。
    const bamboo=0xffcb7e
    cyl(g,-.44,1.029,-.06,.149,.235,.31,0x992222,10)
    cyl(g,-.44,1.252,-.06,.205,.129,.205,0xd69844,12)
    for(const y of [1.017,1.164,1.284])cyl(g,-.44,y,-.06,.197,.197,.034,y>1.2?0xb7231e:gold,12)
    for(let i=-4;i<=4;i++){
      const a=i*.184, h=.638-.034*(i%2===0),x=-.44+i*.039,z=.02+(i%2===0?.044:-.13)
      stick(g,x,1.295,z,x+h*Math.sin(a),1.295+h*Math.cos(a),z,.015,bamboo)
      for(let j=0;j<5;j++){
        const l=.158+j*.098,X=x+l*Math.sin(a),Y=1.295+l*Math.cos(a)
        oval(g,X,Y,z,.056,.058,.056,j===2&&i%3===0?0xffb129:j%2?0xe52518:0xff4930)
        oval(g,X+.016,Y+.02,z+.042,.011,.012,.008,0xffcb8e,bud)
      }
    }
    tray(g,.564,.874,.129,.897,.081,.72,0xa32c24)
    box(g,.564,.942,.129,.827,.03,.654,cream)
    for(let i=0;i<6;i++){
      const x=.226+.133*i
      box(g,x,.982,.127,.013,.013,.632,bamboo)
      for(let j=0;j<4;j++)oval(g,x,1.014,.182-.102*j,.054,.054,.054,i%3===0?0xffa223:j%2?0xb81911:0xfd3924)
    }
    // 红纸包的备用竹签。
    cyl(g,.798,1.062,-.332,.106,.078,.376,0xbd2721,9)
    cyl(g,.798,1.21,-.332,.111,.111,.025,gold,9)
    for(let i=-3;i<=3;i++)stick(g,.798+i*.021,1.23,-.33,.798+i*.037,1.466+.032*(i%2),-.338,.02,bamboo)
  }
  function flowers(g){
    const palettes=[[0xff7452,0xf74251],[0xffefeb,0xff9cbc],[0xffb122,0xffe54a],[0xbf8be1,0xf6d2fa],[0xffdfaa,0xff6478]]
    for(let i=0;i<5;i++){
      const x=(i-2)*.395, z=i%2?-.218:.212, h=i%2?.389:.289
      const rim=.874+h
      cyl(g,x,.874+h/2,z,.167,.123,h,i%2?0x67958e:0xf3ce98,10)
      cyl(g,x,rim,z,.178,.177,.042,i%2?0x285c5c:0xc48250,10)
      cyl(g,x,rim+.022,z,.152,.152,.01,0x385839,9)
      for(let j=-2;j<=2;j++){
        const X=x+j*.104, Y=rim+.238+(i%2?.181:0)-.048*Math.abs(j)+.083*((i+j+2)%2), Z=z+(j%2===0?-.06:.086)
        stick(g,x+j*.039,rim,z,X,Y,Z,.018,0x396d39)
        leaf(g,X+(j%2===0?.056:-.056),Y-.103,Z,j%2===0?1:-1)
        for(let k=0;k<5;k++){
          const a=2*k*PI/5+.3*i+j
          const petal=oval(g,X+.063*Math.cos(a),Y+.054*Math.sin(a),Z-.029*Math.sin(a),.076,.052,.043,palettes[i][j%2===0?0:1],bud)
          petal.rotation.set(-.484,0,a)
        }
        oval(g,X,Y+.022,Z+.036,.048,.048,.038,i===2?0x874225:0xffba28)
      }
    }
  }
  function tea(g){
    const clay=0xa24823,porcelain=0xfff5d5,blue=0x2c6382,copper=0xd17535
    // 炉上的提梁铜壶与壶嘴。
    const x=-.662,z=-.053
    cyl(g,x,1.008,z,.248,.208,.268,0x3b3943,12)
    for(const y of [.918,1.136])cyl(g,x,y,z,.257,.257,.041,0x75615a,12)
    for(let j=-2;j<=2;j++){
      const a=j*.323
      box(g,x+.233*Math.sin(a),1.007,z+.233*Math.cos(a),.038,.071,.02,0xef7528,a)
    }
    cyl(g,x,1.21,z,.286,.195,.127,copper,16)
    cyl(g,x,1.352,z,.235,.286,.16,copper,16)
    cyl(g,x,1.463,z,.148,.235,.068,0xb2642f,16)
    cyl(g,x,1.512,z,.124,.182,.036,gold,12)
    cyl(g,x,1.557,z,.043,.03,.06,edge,8)
    add(g,handle,edge,x,1.424,z).scale.set(1.14,1.68,1)
    cyl(g,x+.306,1.365,z,.058,.095,.272,copper,9).rotation.z=-1.024
    cyl(g,x+.446,1.466,z,.041,.061,.146,gold,9).rotation.z=-.537
    cyl(g,x+.484,1.53,z,.034,.034,.005,edge,9).rotation.z=-.537
    // 后排茶叶罐，前排青花茶碗。
    for(let i=0;i<3;i++){
      const x=.106+i*.347,y=1.27+(i%2)*.152
      cyl(g,x,(y+.874)/2,-.269,.152,.139,y-.874,[clay,blue,0x30735e][i],12)
      cyl(g,x,.91,-.269,.148,.148,.026,gold,12)
      cyl(g,x,y,-.269,.156,.156,.052,gold,12)
      cyl(g,x,y+.068,-.269,.05,.031,.086,wood,8)
      box(g,x,y-.186,-.118,.106,.106,.018,cream,0,PI/4)
      box(g,x,y-.186,-.107,.054,.054,.009,clay,0,PI/4)
    }
    tray(g,.39,.874,.253,1.229,.06,.49,edge)
    for(let i=0;i<4;i++){
      const x=-.036+.282*i
      cyl(g,x,.915,.26,.126,.1,.033,blue,10)
      cyl(g,x,.991,.26,.126,.057,.119,porcelain,10)
      cyl(g,x,1.049,.26,.129,.127,.022,blue,10)
      cyl(g,x,1.061,.26,.118,.118,.006,porcelain,10)
      cyl(g,x,1.066,.26,.106,.106,.006,0xab5219,10)
    }
  }
  const goods=[grapes,candy,flowers,tea]
  window.makeStall=(index=0)=>{
    const k=((index|0)%4+4)%4, [name,accent,base,label]=themes[k],g=new T.Group()
    g.name=name
    cart(g,accent,base,label)
    canopy(g,name,accent,base)
    goods[k](g)
    return g
  }
})()
