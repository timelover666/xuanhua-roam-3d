// North–south landmark pavilions of Xuanhua. Metres. South is local +Z.
(() => {
  'use strict';
  const {PI, sin, cos, round, abs, max, floor, pow, hypot} = Math;
  const sides = [0, 1, 2, 3], pair = [-1,1];
  const slate=0x293233, ridge=0x3f6257, dark=0x1e1c23,
    vermilion=0x9e4031, red=0x823025, wood=0x5f3028, shade=0x36242a,
    jade=0x265663, green=0x3a8276, cobalt=0x1f3860, gilt=0xbb9358,
    ivory=0xdad0b3, limestone=0xa29a8b, grey=0x766f65, shadow=0x4a4441;
  let maps;
  function materials() {
    if (maps) return maps;
    // Procedural tile, brick and lattice finishes; all work off-line.
    function surface(fn,roughness=.9){
      const n=512, buf=new Uint8Array(n*n*4);
      for(let j=0,i=0;j<n;j++)for(let k=0;k<n;k++){
        const [base,s=1]=fn(k,n-1-j);
        for(let shift of [16,8,0])buf[i++]=Math.max(0,Math.min(255,round(((base>>shift)&255)*s)));
        buf[i++]=255;
      }
      const tex=new THREE.DataTexture(buf,n,n,THREE.RGBAFormat);
      tex.colorSpace=THREE.SRGBColorSpace;
      tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
      tex.generateMipmaps=true;
      tex.magFilter=THREE.LinearFilter;
      tex.minFilter=THREE.LinearMipmapLinearFilter;
      tex.anisotropy=4;
      tex.needsUpdate=true;
      return new THREE.MeshStandardMaterial({map:tex,roughness});
    }
    const rand=(u,v)=>{let q=Math.imul(275604541,u+1123)+Math.imul(114415319,v+73);q=Math.imul(q^(q>>>15),0x45d9f3b);return ((q^(q>>>16))&255)/255};
    function bricks(x,y){
      const r=y>>4, q=(x+(r%2)*32)%512, c=q>>6, u=q%64,v=y%16;
      const h=rand(c,r), grit=rand(x,y);
      const weather=.07*sin(x*PI/128+cos(y*PI/64))+.06*sin(y*PI/32+.6*cos(x*PI/64));
      const grain=.912+.083*h+.144*grit+.082*rand(x>>2,y>>2)+weather*.41;
      if(v<2||!u)return [0x423e3c,grain];
      const b=h<.12?0x736e65:h<.3?0x807972:h<.7?0x77746f:0x7c766d;
      return [b,grain+((v===2||u===1)? .24:0)-(v===15? .10:0)];
    }
    maps={
      brick:surface(bricks),
      vault:surface((x,y)=>{const [c,a]=bricks(x,y);return [c,a*.55]}),
      tile:surface((x,y)=>{
        const u=x%32,v=y%32;
        const f=Math.cos((u-8)*PI/16);
        return [v<2?0x1a1a1a:0x393e41,.84+.35*f+.3*Math.exp(-((u-7)**2)/5)+.08*rand(x,y)+(v===2? .15:0)];
      },.59),
      lattice:surface((x,y)=>{
        const X=x%32,Y=y%32;
        if(X<6||Y<6||x%128<9||y%128<9)return [0x752e25];
        if(X<8||Y<8)return [0xb7654a];
        return [0x27212a,.99+.21*rand(x>>5,y>>5)];
      }),
      beam:surface((x,y)=>{
        const a=Math.abs(x-256),b=Math.abs(y-256)*.2;
        const e=Math.max(a+b*.83-109,b-21);
        if(b>47)return [0x202141];
        if(b>42||abs(e)<2)return [0xc6b28c];
        if(b>37||abs(e-6)<3)return [0x4b978a];
        if(e<0)return [0x213e7b];
        if(e>8&&e<12)return [0x214260];
        if(e>15&&abs((a-b+33)%36-15)<5)return [0x78ad98];
        return [0x2b6694];
      })
    };
    return maps;
  }
  function makeTower(kind) {
    const gate=kind==='拱极楼', bell=kind==='清远楼';
    const W=gate?16:bell?14:15, D=bell?13:9, H=gate?9:8;
    const root=new THREE.Group();
    root.name=kind;
    const mat=materials();
    const box=(...v)=>G.box(root,...v);
    const cyl=(...v)=>G.cyl(root,...v);
    // A face frame has its own tangent x and outward normal z.
    function point(s,x,y,z){
      switch(s%4){
        case 1:return [z,y,-x];
        case 2:return [-x,y,-z];
        case 3:return [-z,y,x];
        default:return [x,y,z];
      }
    }
    const block=(s,x,y,z,w,h,d,c,rz=0,rx=0)=>box(...point(s,x,y,z),w,h,d,c,s%4*PI/2,rz,rx);
    // Emit interleaved surfaces by material. Every outward-facing patch
    // uses counterclockwise winding and includes UVs for downstream batching.
    const batches=new Map();
    function quad(c,a,b,d,e,u0=0,v0=0,u1=1,v1=1,vB=v0){
      let buf=batches.get(c);
      if(!buf){buf={p:[],t:[]};batches.set(c,buf)}
      buf.p.push(...a,...b,...d,...a,...d,...e);
      buf.t.push(u0,v0,u1,vB,u1,v1,u0,v0,u1,v1,u0,v1);
    }
    function strip(c,a,b,h){
      quad(c,a,b,[b[0],b[1]+h,b[2]],[a[0],a[1]+h,a[2]]);
    }
    function band(s,from,to,y,z,h,c){
      quad(c,point(s,from,y,z),point(s,to,y,z),point(s,to,y+h,z),point(s,from,y+h,z),
        0,0,(to-from)/3.5,h/4.6);
    }
    const line=(a,b,c,w,h=w)=>{
      const X=b[0]-a[0],Y=b[1]-a[1],Z=b[2]-a[2];
      const len=hypot(X,Y,Z);
      box((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,
        len+.035,h,w,c,-Math.atan2(Z,X),Math.atan2(Y,hypot(X,Z)));
    };
    const drum=!bell&&!gate;
    function plaque(s,y,z,w,h,text,stone=false) {
      const f=stone? .055:.17;
      block(s,0,y,z,w+f*2,h+f*2,.15,stone?grey:wood);
      block(s,0,y,z+.08,w+f,h+f,.05,stone?0x898074:dark);
      const label=[...text].reverse().join('');
      const p=point(s,0,y,z+.112);
      const fg=stone?'#413832':'#1e2027', bg=stone?'#c2b49c':'#e5ddc4';
      if(typeof document==='undefined'||!G.texture){
        G.sign(root,label,...p,w,h,fg,bg,s*PI/2);return;
      }
      const tex=G.texture(768,Math.round(768*h/w),(c,W,H)=>{
        c.fillStyle=bg;c.fillRect(0,0,W,H);
        for(let j=0;j<11000;j++){
          c.fillStyle=j%2?'#5334180e':'#fffbeb16';
          c.fillRect((j*113.47)%W,(j*95.98)%H,4,2);
        }
        c.fillStyle=c.strokeStyle=fg;
        c.textAlign='center';c.textBaseline='middle';
        const inscription=bell&&!stone&&s===0;
        const d=(inscription? .65:.86)*W/text.length;
        c.font='bold '+floor(Math.min(H*.84,d*.94))+'px "Kaiti SC",STKaiti,KaiTi,"Songti SC",serif';
        c.lineWidth=1.6;
        [...label].forEach((ch,i)=>{
          const X=W*(inscription? .60:.5)+(i-(text.length-1)*.5)*d;
          c.fillText(ch,X,H*.53);c.strokeText(ch,X,H*.53);
        });
        if(inscription){
          c.fillStyle='#762e1e'; c.fillRect(W*.05,H*.67,24,24);
          c.fillStyle='#685844';
          for(let i=0;i<3;i++)for(let j=0;j<20-3*i;j++)c.fillRect(W*(.19-i*.044),H*(.11+.039*j),7,5);
        }
      });
      const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tex,roughness:1}));
      m.position.set(...p);m.rotation.y=s*PI/2;root.add(m);
    }
    // Tapered bastion. Brick courses continue through the recessed gate
    // opening. The passage is deliberately wider than the historic door.
    const batter=gate? .47:.69;
    function portal(s){
      const z=s%2?W:D,w=s%2?D:W;
      const outer=(y)=>z-batter*y/H;
      const T=(x,y,off=0)=>point(s,x,y,outer(y)+off);
      const r=3.5, spring=1.56, tunnel=3.65, n=36;
      const inset=drum?0:.56;
      const face=z-batter-inset;
      const inner=drum?H:H-(gate?1.05:.91);
      const P=(a,R,q)=>point(s,R*sin(a),spring+R*cos(a),q);
      const arc=(a,R)=>P(a,R,(drum?outer(spring+R*cos(a)):face)+.034);
      const front=(x,y)=>point(s,x,y,drum?outer(y):face);
      const walls=(l,b,h,c)=>{
        const span=3.41;
        quad(mat.brick,l,b,h,c,l[s%2?2:0]/span,l[1]/4.16,b[s%2?2:0]/span,h[1]/4.16);
      };
      const gutter=gate&&s%2;
      if(gutter){
        walls(T(-w,0),T(w,0),T(w-batter,H),T(-w+batter,H));
      }else{
        for(let i=0;i<n;i++){
          const a=PI*(i/n-.5),b=a+PI/n,xa=r*sin(a),xb=r*sin(b);
          const ya=spring+r*cos(a),yb=spring+r*cos(b);
          const ZA=gate?0:abs(tunnel*sin(a)),ZB=gate?0:abs(tunnel*sin(b));
          quad(mat.brick,front(xa,ya),front(xb,yb),front(xb,inner),front(xa,inner),
              xa/3.41,ya/4.16,xb/3.41,inner/4.16,yb/4.16);
          quad(mat.vault,P(a,tunnel,ZA),P(b,tunnel,ZB),P(b,tunnel,face-.23),P(a,tunnel,face-.23),
              i*.083,0,(i+1)*.083,face/4);
          quad(shadow,P(a,tunnel,face-.23),P(b,tunnel,face-.23),arc(b,r),arc(a,r));
        }
        const M=drum?5.18:r+.22;
        for(const k of pair){
          const near=gate?0:tunnel;
          const ca=front(k*M,0), cb=front(k*M,inner),da=T(k*M,0),db=T(k*M,inner);
          const r0=T(w,0),r1=T(w-batter,H),l0=T(-w,0),l1=T(-w+batter,H);
          if(k<0){
            walls(l0,da,T(-M,H),l1);
            quad(mat.brick,da,ca,cb,db,0,0,.26,inner/4.16);
            walls(ca,front(-r,0),front(-r,inner),cb);
          }else{
            walls(da,r0,r1,T(M,H));
            quad(mat.brick,ca,da,db,cb,0,0,.26,inner/4.16);
            walls(front(r,0),ca,cb,front(r,inner));
          }
          block(s,k*(tunnel+.055),spring*.5,(face+near)/2-.1,.11,spring,face-near-.2,mat.vault);
          if(drum){
            const a0=point(s,k*r,0,face-.3),a1=point(s,k*r,spring,face-.3);
            const b0=front(k*r,0),b1=front(k*r,spring);
            if(k>0)quad(mat.vault,a0,b0,b1,a1);
            else quad(mat.vault,b0,a0,a1,b1);
          }else block(s,k*(r+.09),spring*.5,face-.129,.18,spring,.352,shadow);
          for(let j=0;j<3;j++){
            const y=.165+j*.349;
            const L=(drum?r:M)+.02,R=w-batter*y/H;
            const seam=(R-L)/Math.max(1,round((R-L)/1.07));
            for(let u=L;u<R-.06;u+=seam){
              block(s,k*(u+seam*.5),y,outer(y)-.062,seam-.019,.332,.19,
                [0x71685f,0x807464,0x83796e,0x6c655f][(floor(u*17)+3*j)%4]);
            }
          }
        }
        if(!drum){
          walls(T(-M,inner),T(M,inner),T(M,H),T(-M,H));
          quad(shadow,front(-M,inner),front(M,inner),T(M,inner),T(-M,inner));
          plaque(s,6.54+(gate? .52:0),face+.005,gate?2.11:1.94,gate? .82:.86,
            gate?'昌平門':['昌平','安定','廣靈','大新'][s],true);
        }
        // Radiating courses of wedge-shaped bricks around each arch.
        const ranks=drum?4:3;
        const shades=drum?[0xb0a69a,0xb8aea4,0xbeb4a8,0xaaa49c]:
          gate?[0x68605b,0x75675c,0x786960,0x6d5f54]:
               [0x987d67,0xa78970,0x8c7664,0x9c8266];
        for(let j=0;j<ranks;j++){
          const stone=drum? .353:.291;
          const ra=r+stone*j,rb=ra+stone;
          const num=62+2*j;
          for(let i=0;i<num;i++){
            const a=PI*(i/num-.5),b=a+PI/num;
            quad(shades[(i*47+j*103+floor(17*cos(i*3.3)))&3],arc(a+.0019,ra+.009),arc(b-.0019,ra+.009),arc(b-.0019,rb-.009),arc(a+.0019,rb-.009));
          }
        }
        if(s===0&&bell){
          // A modest dark marker to the right of the southern entrance.
          const yy=2.86,xx=6.58,zz=outer(yy)+.047;
          block(s,xx,yy,zz,1.56,1.07,.15,0xb7a895,0,-.079);
          block(s,xx,yy,zz+.036,1.485,.99,.14,0x332e2b,0,-.079);
          G.sign(root,'清 远 楼',xx,yy+.052,zz+.124,1.32,.46,'#b5aa93','#332e2b');
          for(let n=0;n<2;n++)block(s,xx,yy-.22-.061*n,zz+.146,.83-.12*n,.013,.007,0x9a8f7e);
        }
        // The rectangular recess clips the outer rings of the arch.
        // Its straight returns also conceal a pair of open gate leaves.
        if(gate)for(const k of pair){
          const side=k>0?3:1,shift=k*(s===0?1:-1)*(face-2.9);
          block(side,shift,1.5,-3.594,5.2,3,.086,wood);
          for(let j=0;j<12;j++){
            block(side,shift+(j-5.5)*.426,1.5,-3.557,.412,2.99,.035,red);
            for(let l=0;l<4;l++)block(side,shift+(j-5.5)*.426,.47+l*.69,-3.532,.075,.075,.031,gilt);
          }
        }
        for(let t=face-1.35;t>3.7;t-=3.8){
          for(let i=0;i<24;i++){
            const a=PI*(i/24-.5),b=a+PI/24;
            quad(grey,P(a,r,t),P(b,r,t),P(b,r,t+.23),P(a,r,t+.23));
            quad(grey,P(a,r,t+.23),P(b,r,t+.23),P(b,tunnel,t+.23),P(a,tunnel,t+.23));
            quad(grey,P(a,r,t),P(a,tunnel,t),P(b,tunnel,t),P(b,r,t));
          }
        }
      }
      // Low brick coping, with narrow projecting string courses.
      const top=w-batter;
      block(s,0,H+.18,z-batter-.23,2*top,.52,.52,grey);
      quad(mat.brick,point(s,-top,H,z-batter+.035),point(s,top,H,z-batter+.035),
        point(s,top,H+.39,z-batter+.035),point(s,-top,H+.39,z-batter+.035),
        0,0,top*.58,.099);
      for(const [y,h,d,c] of [[-.46,.085,.12,grey],[.39,.13,.17,grey],[.49,.091,.19,limestone]]){
        block(s,0,H+y,z-batter-.18,2*top+d,h,.42+d,c);
      }
      if(gate&&s===2){
        for(let j=-7;j<=7;j++)block(s,j*2,H+.87,z-batter-.3,1.44,.77,.54,grey);
      }else if(gate){
        block(s,0,H+1.07,z-batter-.35,2*top,.045,.055,slate);
        for(let j=0;j<14;j++)block(s,(j/7-1)*top,H+.77,z-batter-.35,.034,.62,.034,slate);
      }
    }
    for(const s of sides)portal(s);
    box(0,H-.075,0,2*(W-batter),.15,2*(D-batter),grey);
    // The Qingyuan hall and both galleries have a cruciform footprint.
    // A face has a projecting centre and two returns on the adjacent arms.
    // Side panels are built in the same local frame as front panels.
    function faces(s,A,B,X,Z,fn){
      const w=s%2?B:A,d=s%2?A:B;
      const x=s%2?Z:X,z=s%2?X:Z;
      if(!bell)fn(-w,w,d,0);
      else{
        fn(-w,-x,z,-1);
        fn(-x,x,d,0);
        fn(x,w,z,1);
      }
    }
    function plate(A,B,X,Z,y,thick,pad,color){
      box(0,y,0,2*(A+pad),thick,2*((bell?Z:B)+pad),color);
      if(bell)box(0,y+.008,0,2*(X+pad),thick,2*(B+pad),color);
    }
    function bracket(s,x,y,z,small){
      // Layered bearing blocks with blue-green interlocking cantilevers.
      const arm=(xx,yy,zz,w,h,d,c)=>block(s,x+xx,y+yy,z+zz,w,h,d,c);
      arm(0,-1.01,.05,.34,.17,.4,cobalt);
      arm(0,-.87,.27,.19,.17,.86,green);
      arm(0,-.76,.52,.76,.14,.22,jade);
      for(const k of pair){
        arm(k*.29,-.64,.53,.20,.17,.35,green);
        if(!small){
          arm(k*.37,-.5,.68,.16,.16,.72,cobalt);
          arm(k*.37,-.385,.91,.5,.14,.19,jade);
          arm(k*.48,-.28,.92,.18,.14,.24,green);
        }
      }
      arm(0,-.53,.45,.25,.16,1.14,cobalt);
      arm(0,-.534,1.025,.125,.081,.027,0x759581);
      if(!small){
        arm(0,-.89,.692,.111,.091,.045,0x427482);
        arm(0,-.653,.706,.54,.065,.036,0x305470);
        arm(0,-.68,.743,.096,.095,.051,0x99a696);
      }
      arm(0,-.45,.96,.29,.12,.18,green);
      arm(0,-.29,.76,.19,.19,1.02,jade);
      arm(0,-.16,1.08,.67,.15,.21,green);
    }
    function hall(y,ceiling,A,B,X,Z,storey){
      const top=storey===(bell?2:1),ground=storey===0;
      const height=ceiling-y, setback=ground?1.31:top?(gate? .78:.13):1.02;
      const core=ground?mat.brick:shade;
      plate(A,B,X,Z,y+.09,.18,ground? .42:.35,ground?limestone:wood);
      plate(A,B,X,Z,y+height*.49,height*.97,-setback,core);
      plate(A,B,X,Z,ceiling-.14,.22,1.02,shade);
      if(!ground&&!top)plate(A,B,X,Z,y+.10,.33,.37,red);
      const posts=new Set();
      for(const s of sides)faces(s,A,B,X,Z,(left,right,z,wing)=>{
        const width=right-left,center=(left+right)/2;
        const n=bell?(wing?(s%2?1:2):3):s%2?3:5;
        const wide=bell&&!wing&&s%2===0;
        const part=i=>{
          if(wide)return left+[0,.19,.81,1][i]*width;
          if(n===5)return left+[0,.185,.38,.62,.815,1][i]*width;
          return left+i*width/n;
        };
        const P=(l,r,b,h,dist,m,u=1,v=1)=>quad(m,point(s,l,b,dist),point(s,r,b,dist),
          point(s,r,b+h,dist),point(s,l,b+h,dist),0,0,u,v);
        const trim=(yy,off,h,d,c,pad=.05)=>block(s,center,yy,z+off,width+pad*2,h,d,c);
        trim(y+.18,.13,ground? .1:.34,.34,ground?grey:vermilion);
        trim(y+.34,.16,.06,.34,ground?limestone:0xc68c66);
        const pz=z-setback+.018;
        const soffit=ceiling-(gate? .88:1.52);
        if(ground){
          const u=left+(wing===1?-setback:setback),v=right+(wing===-1?setback:-setback);
          P(u,v,y+.12,height-.15,pz,mat.brick,(v-u)/3.41,height/4.16);
        }
        if(!ground&&(!top||gate||drum)){
          trim(y+1.03,.22,.071,.104,vermilion,.19);
          trim(y+.66,.22,.064,.076,red,.19);
        }
        for(let i=0;i<n;i++){
          const l=part(i),r=part(i+1);
          const a=l+(i===0&&wing!==1?setback:0);
          const b=r-(i===n-1&&wing!==-1?setback:0);
          const mid=.5*(a+b),span=b-a-.11;
          if(!ground&&span>.11){
            const open=gate||bell&&!top;
            const h=soffit-y-.36, grille=bell&&top? .72:gate? .96:h*.69;
            const base=soffit-grille-.07;
            block(s,mid,y+.32+h*.5,pz,span,h+.07,.105,open?0x33212a:red);
            if(span>.33&&!open){
              P(a+.12,b-.12,base,grille,pz+.063,mat.lattice,Math.max(.24,span/1.55),grille/1.68);
              block(s,mid,base-.04,pz+.09,span,.081,.105,vermilion);
              const panels=max(2,round(span/.81));
              for(let q=1;q<panels;q++)
                block(s,a+(b-a)*q/panels,base+grille*.5,pz+.102,.061,grille,.087,vermilion);
              if(drum){
                for(let q=0;q<panels;q++)
                  block(s,a+(b-a)*(q+.5)/panels,y+.55,pz+.061,(b-a)/panels-.11,.33,.05,wood);
              }
            }
          }
          if(ground&&!wing&&i===(n-1)/2&&s%2===0){
            const h=soffit-y-.22;
            block(s,mid,y+.21+h*.5,pz+.08,span,h,.21,wood);
            for(let m=0;m<14;m++){
              const at=mid+span*((m+.5)/14-.5);
              block(s,at,y+.21+h*.5,pz+.194,span/14-.014,h,.045,red);
            }
            for(const k of pair){
              block(s,mid+.048*k,y+.21+h*.5,pz+.23,.056,h,.055,wood);
              block(s,mid+.22*k,y+1.39,pz+.24,.109,.19,.076,gilt);
            }
          }
          if(!ground&&(!top||gate||drum)){
            block(s,l,y+.72,z+.21,.095,.79,.107,red);
            if(drum||gate)block(s,(l+r)*.5,y+.71,z+.22,.072,.65,.084,red);
          }
          const beamY=soffit-.02;
          P(l,r,beamY,.41,z+.174,mat.beam);
          if(!gate){
            const inter=Math.max(1,round((r-l)/1.76));
            for(let q=0;q<inter;q++)bracket(s,l+q*(r-l)/inter,ceiling,z,q>0);
          }
        }
        for(let i=0;i<=n;i++){
          const x=part(i),[u,,v]=point(s,x,0,z);
          const id=round(u*100)+','+round(v*100);
          if(posts.has(id))continue;
          posts.add(id);
          const r=ground? .162:top? .144:.124;
          cyl(u,y+height*.5,v,r,r+.026,height-.08,vermilion,9);
          cyl(u,y+.26,v,r+.036,r+.093,.17,ground?grey:wood,7);
          cyl(u,soffit-.066,v,r+.037,r+.04,.134,jade,7);
        }
        trim(soffit+.143,0,.47,.327,jade,.18);
        trim(soffit+.387,.076,.066,.32,green,.19);
        trim(soffit-.063,.083,.05,.236,cobalt,.12);
        trim(ceiling-.266,.77,.17,.31,wood,.58);
        if(!gate){
          trim(ceiling-.092,1.142,.128,.19,cobalt,.84);
          trim(ceiling-.192,1.181,.057,.148,0x385a67,.84);
        }
        if(top&&!wing&&(bell||!(s%2))){
          const text=bell?['清遠樓','聳峙岩疆','聲通天籟','震靖邊氛'][s]:
              gate?'拱極樓':s===2?'神京屏翰':'鎮朔樓';
          if(!gate||s===2)plaque(s,ceiling-(bell?1.47:gate? .93:1.7),z+(gate? .48:1.16),
            bell?4.49:gate?3.18:5.18,bell?1.32:gate? .84:1.75,text);
        }
      });
    }
    // The four end gables meet at a single apex on Qingyuan. Sweep each
    // wing from its ridge into the valley, so there are no intersecting
    // rectangular roofs or duplicate eaves on the stepped plan.
    function roof(eave,h,A,B,X,Z,a,b,x,z,main){
      const pitch=.483;
      const edge=gate?0x56534c:0x44685d;
      const lip=gate?0x817765:0x699181;
      function summit(t){return eave+h*pow(1-t,1.56)}
      function ridgeLine(p,q,w=.18){line(p,q,edge,w,w*1.09)}
      function figure(p,s,dir,size=1){
        const [u,v,w]=p;
        const pose=(dx,dy,dz)=>[u+dx*size,v+dy*size,w+dz*size];
        const [i,,j]=point(s,dir*.09,0,.076);
        line(pose(-i,.035,-j),pose(i,.27,j),edge,.121*size,.131*size);
        line(pose(i*.4,.29,j*.4),pose(i*1.73,.27,j*1.73),ridge,.122*size,.12*size);
      }
      for(const s of sides)faces(s,A,B,X,Z,(L,R,D,wing)=>{
        const gable=main&&!wing&&(bell||s%2);
        const endWidth=s%2?Z:X;
        const total=s%2?B:A;
        
        const crownWidth=s%2?b:a;
        const crownDepth=s%2?a:b;
        const inset=s%2?z:x, central=s%2?x:z;
        const wingWidth=bell?endWidth:0;
        const hip=bell?D-2.34:a;
        const ridgeEnd=bell?total-2.34:a;
        const flare=bell? .83:drum? .62:.50;
        function calc(t,u,v=0){
          let left,right,depth;
          if(!main){
            const o=crownWidth+(total-crownWidth)*t;
            const m=inset+(wingWidth-inset)*t;
            const d=wing?central:crownDepth;
            left=wing<0?-o:wing>0?m:bell?-m:-o;
            right=wing>0?o:wing<0?-m:bell?m:o;
            depth=d+(D-d)*t;
          }else if(gable){
            const outer=bell?endWidth:B;
            left=-outer*t;right=outer*t;
            depth=hip+(D-hip)*(t-pitch)/(1-pitch);
          }else{
            const out=ridgeEnd+(total-ridgeEnd)*max(0,(t-pitch)/(1-pitch));
            left=wing<0?-out:wing>0?endWidth*t:-out;
            right=wing>0?out:wing<0?-endWidth*t:out;
            depth=D*t;
          }
          const k=wing?u*wing:abs(u);
          const rise=flare*pow(max(0,(k-(wing? .17:.58))/(wing? .83:.42)),2.8)*pow(t,3);
          return point(s,(left+right)*.5+(right-left)*u*.5,summit(t)+rise+v,depth);
        }
        const slices=wing?8:bell?16:24;
        const steps=main?8:5;
        const tw=(R-L)/3.38,th=main?(gable? .86:1.72):.57;
        const t=j=>!main?j/steps:gable?pitch+(1-pitch)*j/steps:
                    j<=4?pitch*j/4:pitch+(1-pitch)*(j-4)/4;
        for(let i=0;i<slices;i++){
          const u=2*i/slices-1,v=2*(i+1)/slices-1;
          for(let j=0;j<steps;j++){
            const t0=t(j),t1=t(j+1);
            const uL=(u+1)*tw/2,uR=(v+1)*tw/2;
            quad(mat.tile,calc(t1,u),calc(t1,v),calc(t0,v),calc(t0,u),uL,th*(1-t1),uR,th*(1-t0));
            if(t1>.25)quad(shade,calc(t0,u,-.27),calc(t0,v,-.27),calc(t1,v,-.27),calc(t1,u,-.27));
          }
          for(const [y,dy,c] of [[-.103,.114,edge],[-.155,.055,lip],[-.207,.056,wood],[-.29,.086,red]]){
            strip(c,calc(1,u,y),calc(1,v,y),dy);
          }
          // Exposed rafters and glazed round antefixes at the edge.
          const n=max(1,round((R-L)/slices/.255));
          for(let j=0;j<n;j++){
            const m=u+(v-u)*(j+.5)/n;
            const p=calc(1,m,0);
            const Q=(xx,yy,zz)=>{const [dx,,dz]=point(s,xx,0,zz);return [p[0]+dx,p[1]+yy,p[2]+dz]};
            const aa=Q(-.082,-.099,.016),bb=Q(.082,-.099,.016),cc=Q(.082,.005,.02),dd=Q(-.082,.005,.02);
            quad(lip,aa,bb,cc,dd);
            quad(0x355346,Q(-.049,-.076,.031),Q(.049,-.076,.031),Q(.049,.001,.031),Q(-.049,.001,.031));
            quad(0x9d9a79,Q(-.021,-.053,.035),Q(.021,-.053,.035),Q(.021,-.012,.035),Q(-.021,-.012,.035));
            quad(edge,dd,cc,Q(.044,.043,.018),Q(-.044,.043,.018));
            quad(0x908b70,Q(-.043,-.259,.016),Q(.043,-.259,.016),Q(.043,-.20,.016),Q(-.043,-.20,.016));
          }
          line(calc(1,u,-.288),calc(gable? .72:.67,u,-.29),wood,.099,.101);
          if(!gate){
            const base=main? .941:.91;
            quad(edge,calc(1,u,.012),calc(1,v,.012),calc(base,v,.022),calc(base,u,.022));
            line(calc(base,u,.022),calc(base,v,.022),lip,.066,.057);
          }
        }
        if(gable){
          const end=bell?endWidth:B;
          const xG=end*pitch;
          function g(u,dy=0,dz=0){
            return point(s,u*xG,summit(abs(u)*pitch)+flare*pow(abs(u)*pitch,3)+dy,hip+dz);
          }
          for(let i=0;i<16;i++){
            const u=i/8-1,v=(i+1)/8-1;
            quad(red,calc(pitch,u),calc(pitch,v),g(v),g(u));
            line(g(u,-.14,.045),g(v,-.14,.045),wood,.164,.185);
            ridgeLine(g(u,.1),g(v,.1),.23);
          }
          block(s,0,summit(pitch)+.25,hip+.08,xG*1.32,.11,.104,wood);
          block(s,0,summit(pitch)+.86,hip+.074,.12,1.28,.138,wood);
          block(s,0,summit(pitch)+.73,hip+.135,.21,.21,.08,red,.785);
          block(s,0,eave+h+.28,hip,.17,.66,.21,edge);
          for(let j=0;j<4;j++){
            const y=eave+h+.35+j*.087;
            block(s,0,y,hip,.135-.025*j,.104,.18-.029*j,ridge);
          }
        }
        // Outer corners: one raised ridge per corner, miniature animal
        // silhouettes on ceramic plinths, curled terminals and wind bells.
        if((!wing&&bell)||(!bell&&s%2)){
          for(const k of pair){
            for(let j=0;j<steps;j++){
              ridgeLine(calc(t(j),k,.088),calc(t(j+1),k,.088));
            }
            for(let j=0;j<(gate?3:5);j++){
              const f=1-(j+1)*(main? .062:.095);
              figure(calc(f,k,.189),s,k,.76+j*.046);
            }
            const tip=calc(1,k,.14);
            function offset(x,y,z){
              const [dx,,dz]=point(s,x*k,0,z);
              return [tip[0]+dx,tip[1]+y,tip[2]+dz];
            }
            ridgeLine(tip,offset(.161,.22,.161),.162);
            ridgeLine(offset(.161,.22,.161),offset(.153,.41,.124),.122);
            const [cx,cy,cz]=tip;
            cyl(cx,cy-.51,cz,.011,.015,.27,slate,5);
            cyl(cx,cy-.687,cz,.041,.094,.164,0x716144,7);
          }
        }
      });
      if(main){
        const c=eave+h;
        if(bell){
          box(0,c+.059,0,2*(A-2.34),.245,.314,edge);
          box(0,c+.062,0,.314,.245,2*(B-2.34),edge);
          cyl(0,c+.26,0,.16,.27,.29,ridge,9);
          cyl(0,c+.64,0,.031,.16,.57,edge,9);
        }else{
          box(0,c+.1,0,2*a+.18,.34,.39,edge);
          box(0,c+.292,0,2*a+.21,.079,.45,lip);
          for(const k of pair){
            box(k*a,c+.28,0,.43,.625,.41,edge);
            box(k*(a+.087),c+.55,0,.22,.65,.25,edge,0,-k*.47);
            box(k*(a-.25),c+.37,0,.21,.38,.35,ridge,0,k*.72);
            box(k*(a+.14),c+.79,0,.26,.165,.295,edge,0,-k*.34);
            figure([k*(a-.48),c+.292,0],0,-k);
          }
        }
      }
    }

    if(bell){
      hall(8.02,12.45,10.17,9.6,3.52,5.28,0);
      roof(12.45,1.58,12.02,11.54,5.28,7.13,8.59,8.1,2.93,4.67,false);
      hall(13.91,17.83,8.79,8.32,3.16,4.87,1);
      roof(17.83,1.27,10.73,10.18,4.85,6.58,8.13,7.62,2.88,4.41,false);
      hall(18.97,22.24,8.36,7.87,3.12,4.72,2);
      roof(22.24,2.86,10.29,9.89,4.96,6.55,0,0,0,0,true);
    }else if(gate){
      hall(9.03,13.8,9.74,4.12,0,0,0);
      roof(13.8,1.61,11.71,6.02,0,0,8.67,3.56,0,0,false);
      hall(15.28,18.62,8.89,3.72,0,0,1);
      roof(18.62,3.54,10.83,5.67,0,0,7.77,0,0,0,true);
    }else{
      hall(8.03,12.83,10.77,5.04,0,0,0);
      roof(12.83,1.72,12.72,7.01,0,0,8.68,4.21,0,0,false);
      hall(14.39,19.85,8.96,4.47,0,0,1);
      roof(19.85,4.22,10.93,6.39,0,0,7.36,0,0,0,true);
    }
    for(const [c,buf] of batches){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(buf.p,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(buf.t,2));
      geo.computeVertexNormals();
      root.add(new THREE.Mesh(geo,G.mat(c)));
    }
    return root;
  }
  window.makeTower=makeTower;
})();

