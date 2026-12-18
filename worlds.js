// Scene units are radii. Geometry, oceans and haze are generated locally.
function createWorlds(canvas){
  const gpu=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true});
  if(!gpu)return null;
  const tau=Math.PI*2, degree=tau/360, {sin,cos,sqrt,abs,max,min}=Math;
  const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
  const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const mix=(a,b,t)=>add(mul(a,1-t),b,t);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/(sqrt(dot(a,a))||1));
  const polar=(lo,lat)=>[cos(lat)*sin(lo),sin(lat),cos(lat)*cos(lo)];
  const point=(x,y)=>polar(x*degree,y*degree);
  function basis(n){
    const u=unit(cross([0,1,0],n)),v=cross(n,u);
    return (r,a)=>add(mul(u,r*cos(a)),v,r*sin(a));
  }
  let seed;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const ramp=x=>max(0,min(1,x));
  const paint=(hex,k=1)=>mul([hex>>16,(hex>>8)&255,hex&255],k/255);

  // Continuous 3-D value noise stays seamless at the poles and the date line.
  seed=4762;
  const hash=Float32Array.from({length:65536},()=>random()*2-1);
  function noise(n,f){
    const x=n[0]*f,y=n[1]*f,z=n[2]*f;
    const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
    const curve=t=>t*t*(3-2*t);
    const u=curve(x-i),v=curve(y-j),w=curve(z-k);
    const h=i+j*337+k*2789;
    function row(m){return (1-u)*hash[m&65535]+u*hash[(m+1)&65535]}
    function plane(m){return (1-v)*row(m)+v*row(m+337)}
    return (1-w)*plane(h)+w*plane(h+2789);
  }

  function model(night){
    seed=night?6732:1409;
    // Chains of islands are deliberate waypoints for the traversable bridges.
    const chain=[
      [-42,12,17],[-11,3,12],[21,10,13],[48,30,16],[13,45,12],[-24,40,13],[-59,51,10],
      [-75,-9,14],[-44,-25,13],[-6,-33,15],[23,-22,9],[56,-11,12],
      [86,7,17],[108,34,12],[150,40,20],[-148,32,15],[-110,14,14],[-88,25,10],
      [143,8,16],[165,-21,10],[-166,-7,13],[-134,-23,16],[-116,-54,19],[27,-65,16],[95,-29,15]
    ].map(([x,y,size])=>({n:point(x,y),radius:1-cos(size*degree)}));
    for(let i=0;i<42;i++)chain.push({n:polar(random()*tau,Math.asin(random()*2-1)),radius:.002+random()*.006});
    function heightAt(n){
      let q=-2;
      for(const site of chain)q=max(q,1-(1-dot(n,site.n))/site.radius);
      return q+.53*noise(n,8)+.36*noise(n,19)+.24*noise(n,41)+.12*noise(n,93);
    }
    function altitude(h){
      return 1+(night ? .056:.037)*ramp(h*1.9)+max(h-.5,0)*(night ? .125:.05);
    }
    // Interleaved position, normal, albedo and material. Negative material carries bathymetry.
    const stride=10, vertices=[],indices=[],lights=[];
    function vertex(p,n,c,m){vertices.push(...p,...n,...c,m)}
    const rows=176, cols=352;
    for(let j=0;j<=rows;j++){
      for(let i=0;i<cols;i++){
        const n=polar(i*tau/cols,(j/rows-.5)*Math.PI);
        const h=heightAt(n),t=ramp((h-.135)*6);
        let c;
        if(night){
          c=mix(paint(0x5276a6),paint(0x17263e),t);
          if(h>.56)c=mix(c,paint(0x425e85),ramp(h-.56));
        }else{
          c=mix(paint(0xffe3a0),paint(0x99c845),t);
          c=mix(c,paint(0x137453),ramp((h-.23)*1.5));
          c=mix(c,paint(0x34485b),ramp((h-.94)*2));
        }
        vertex(mul(n,altitude(h)),n,mul(c,.98+.19*noise(n,38)),min(.24,h));
        if(j){
          const a=(j-1)*cols+i,b=(j-1)*cols+(i+1)%cols;
          indices.push(a,b,b+cols,a,b+cols,a+cols);
        }
      }
    }
    const read=k=>vertices.slice(k*stride,k*stride+3);
    for(let j=1;j<rows;j++)for(let i=0;i<cols;i++){
      const id=j*cols+i;
      const tangent=add(read(i===cols-1?id+1-cols:id+1),read(i?id-1:id-1+cols),-1);
      const normal=unit(cross(tangent,add(read(id+cols),read(id-cols),-1)));
      for(let k=0;k<3;k++)vertices[id*stride+3+k]=normal[k];
    }
    const offset=vertices.length/stride;
    function tri(a,b,c,color,material=1){
      const normal=unit(cross(add(b,a,-1),add(c,a,-1)));
      vertex(a,normal,color,material);vertex(b,normal,color,material);vertex(c,normal,color,material);
    }
    function quad(a,b,c,d,color,m){
      tri(a,b,c,color,m);tri(a,c,d,color,m);
    }
    function ring(p,plane,r,k,turn=0){return Array.from({length:k},(_,i)=>add(p,plane(r,turn+i*tau/k)))}
    function band(a,b,c,m=1){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        quad(a[i],a[j],b[j],b[i],typeof c==='function'?c(i):c,m);
      }
    }
    function pole(a,b,r,s,c,k=5,m=1){
      const axis=unit(add(b,a,-1));
      const plane=basis(axis);
      const base=ring(a,plane,r,k),top=ring(b,plane,s,k);
      band(base,top,c,m);
      if(s>0)for(let i=0;i<k;i++)tri(top[i],top[(i+1)%k],b,c,m);
    }
    function stone(p,n,r,h,c){
      const plane=basis(n),k=5+Math.floor(random()*3);
      const peak=add(add(p,n,h),plane(r*.32,random()*tau));
      const bottom=ring(add(p,n,-r*.8),plane,r,k);
      const middle=ring(add(p,n,h*.61),plane,r*.84,k,.22);
      const top=ring(peak,plane,r*(.19+.38*random()),k,.43);
      band(bottom,middle,mul(c,.65));band(middle,top,c);
      for(let i=0;i<k;i++)tri(top[i],top[(i+1)%k],peak,mul(c,1.24));
      return peak;
    }
    function palm(p,n,size){
      size*=.83;
      const plane=basis(n),tilt=plane(size*.35,random()*tau);
      const mid=add(add(p,n,size*.46),tilt,.73),crown=add(add(p,n,size),tilt);
      pole(p,mid,size*.071,size*.052,paint(0x915834));
      pole(mid,crown,size*.054,size*.035,paint(0xc68c53));
      for(let i=0;i<11;i++){
        const a=i*2.4, reach=size*(.44+random()*.31), w=plane(size*.095,a+1.57);
        const stem=add(add(crown,plane(reach*.49,a)),n,size*(.15+i*.021));
        const tip=add(add(crown,plane(reach,a)),n,size*(-.36+i*.046));
        const c=paint([0x94bd25,0x379831,0x72bc24,0x157439][i%4]);
        for(const sign of [-1,1]){
          const edge=add(add(stem,w,sign),n,-size*.082);
          tri(crown,edge,stem,c);tri(stem,edge,tip,mul(c,.78));
        }
      }
    }
    function balloon(n,s){
      const p=mul(n,1.21+random()*.09),plane=basis(n);
      const bright=paint(random()>.5?0xff6032:0x02c8ba);
      const profile=[[-.96,.29],[-.31,.86],[.24,1],[.72,.79],[1,.36],[1.04,0]];
      let last;
      for(const [y,x] of profile){
        const b=ring(add(p,n,y*s),plane,x*s,16);
        if(last)band(last,b,i=>i%2?paint(0xffefc5):bright,4);
        last=b;
      }
      for(let i=0;i<4;i++)pole(add(add(p,n,-s),plane(s*.28,i*1.57)),add(add(p,n,-1.48*s),plane(s*.15,i*1.57)),.001,.001,paint(0xe1b777),3,4);
      pole(add(p,n,-1.74*s),add(p,n,-1.43*s),s*.18,s*.23,paint(0xb26329),6,4);
    }
    const glow=paint(0xff501a),gold=paint(0xdaa665),red=paint(0xbe2421),slate=paint(0x253853);
    // Local X and Y follow the bridge's tangent plane. Z is the nose of the lion.
    function guardian(n,size){
      const plane=basis(n),base=mul(n,1.226);
      const right=plane(size,0),up=plane(size,tau/4);
      const at=(x,y,z)=>add(add(add(base,right,x),up,y),n,z*size);
      const ink=0x160e18, vermilion=0xc5261b, wine=0x780f18, brass=0xe09a46;
      const cream=0xffecd2, pearl=0xe5be9f, black=0x090815;
      // Profiles of revolution. Eyes have their own raised lacquer, brass and enamel rims.
      function lathe(x,y,z,profile,axis='z',steps=16){
        let last;
        for(const [h,r,color,ratio=1] of profile){
          const row=Array.from({length:steps},(_,k)=>{
            const dx=r*cos(tau*k/steps),dy=r*sin(tau*k/steps)*ratio;
            return axis==='z'?at(x+dx,y+dy,z+h):at(x+dx,y+h,z+dy);
          });
          if(last)band(last,row,paint(color),3);
          last=row;
        }
      }
      function oval(x,y,z,w,h,d,tint,k=12){
        const arcs=[[-1,0],[-.78,.62],[-.34,.94],[.23,1],[.74,.67],[1,0]];
        lathe(x,y,z,arcs.map(([a,b])=>[a*d,b*w,tint,h/w]),'z',k);
      }
      // Tapered curved tufts have their own silhouettes, including in profile.
      function sweep(side,path,tint,depth=1){
        let prev;
        path.forEach(([x,y,z,r],k)=>{
          const a=path[Math.max(0,k-1)], b=path[Math.min(path.length-1,k+1)];
          const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
          const row=Array.from({length:9},(_,j)=>{
            const v=r*cos(j*tau/9);
            return at(side*(x-sin(angle)*v),y+cos(angle)*v,z+r*depth*sin(j*tau/9));
          });
          if(prev)band(prev,row,paint(tint),3);
          prev=row;
        });
      }
      function fur(side,path){
        sweep(side,path.map(([x,y,z,r])=>[x,y-.03,z-.048,r*1.09]),ink);
        sweep(side,path,cream);
        for(let i=1;i<path.length-1;i++){
          const [x,y,z,r]=path[i], [nx,ny]=path[i+1];
          sweep(side,[[x,y,z+.38*r,.69*r],[x*.58+nx*.42,y*.75+ny*.25+.24*r,z+.61*r,r*.49],
            [nx,ny+r*.81,z+.54*r,0]],i%2?0xfff2da:0xf5dabc,.65);
        }
      }
      // Scalloped shell and layered lower jaw.
      oval(0,.04,-.02,1.025,.855,.72,wine,24);
      oval(0,.12,.04,1.0,.775,.694,vermilion,24);
      oval(0,-.53,.34,.60,.37,.37,ink);
      oval(0,-.547,.49,.52,.326,.29,cream);
      oval(0,-.506,.62,.454,.279,.25,wine);
      oval(0,-.46,.68,.408,.26,.22,black);
      oval(0,-.623,.83,.252,.092,.073,0xb23033);
      for(let k=-2;k<=2;k++)oval(k*.1,-.731+.01*k*k,.863,.052,.036,.041,pearl,8);
      for(const s of [-1,1]){
        // Pointed ears, cheek flounces and temple rosettes.
        fur(s,[[.78,.31,.055,.08],[1,.48,.035,.206],[1.12,.685,.01,.127],[1.166,.927,0,0]]);
        sweep(s,[[.89,.3,.12,.102],[1.12,.35,.16,.095],[1.26,.485,.12,0]],pearl);
        fur(s,[[.65,-.6,.03,.14],[.94,-.45,.07,.166],[1.06,-.3,.08,.08],[1.09,-.14,.02,0]]);
        oval(s*.994,.335,.352,.177,.223,.143,wine);
        for(let k=0;k<7;k++){
          const a=k*tau/7;
          oval(s*(1+.115*sin(a)),.35+.116*cos(a),.446,.073,.081,.079,k%2?0xa81318:vermilion,8);
        }
        oval(s*1.01,.35,.495,.125,.145,.09,0xb61e1a);
        // Concentric eye rings and a slightly inward gaze.
        lathe(s*.535,.051,.29,[
          [-.12,.318],[.117,.493,wine],[.223,.474,ink],[.259,.445,brass],
          [.296,.417,wine],[.331,.391,ink],[.376,.363,cream],[.412,.322,cream],
          [.428,.295,black],[.448,.261,0xeeac52],[.465,.239,0x9f1516],[.47,0,0x59111b]
        ],'z',32);
        oval(s*.485,.044,.765,.204,.218,.058,0x0a0a17,24);
        oval(s*.484-.056,.116,.822,.057,.057,.022,0xfff9db);
        oval(s*.487+.055,-.069,.821,.023,.023,.013,0xb9cad5,8);
        // The inner brows dip into the eyes, the outer tips turn up.
        const brow=[[.17,.074,.86,.024],[.267,.185,.86,.129],[.433,.415,.83,.174],
          [.655,.586,.75,.188],[.824,.667,.58,.156],[.921,.613,.484,.106],[1.02,.484,.446,0]];
        sweep(s,[[.155,.048,.813,0],[.267,.132,.804,.12],[.454,.334,.75,.146],
          [.72,.52,.645,.149],[.94,.499,.516,.097],[1,.33,.524,0]],ink);
        sweep(s,[[.073,.581,.56,.012],[.197,.564,.526,.021],[.31,.605,.476,.017],
          [.327,.694,.384,.024],[.249,.702,.442,.016],[.238,.658,.483,.012],[.296,.647,.46,0]],brass);
        fur(s,brow);
        // White moustache divided at the nose, with upswept tips.
        fur(s,[[0,-.247,.942,.105],[.174,-.27,.921,.123],[.382,-.372,.854,.133],
          [.609,-.459,.781,.137],[.805,-.414,.682,.112],[.915,-.27,.565,0]]);
        oval(s*.23,-.157,.895,.104,.071,.054,brass);
        oval(s*.219,-.142,.945,.052,.034,.018,wine);
        oval(s*.15,-.007,.84,.069,.075,.07,vermilion);
        // Brass bells and the individual tapering silk strands hanging from them.
        lathe(s*1.045,-.142,.369,[
          [-.17,0],[-.147,.067,wine],[-.065,.128,brass],[-.015,.147,0xf8b95b],
          [.012,.15,ink],[.037,.146,0xffdb87],[.116,.103,brass],[.149,0,0xffdf96]
        ],'y');
        oval(s*1.045,-.325,.36,.065,.068,.074,vermilion);
        for(let k=-2;k<=2;k++){
          sweep(s,[[1.045,-.356,.355,.029],[1.077+.029*k,-.563,.426,.053],
            [1.12+.055*k,-.922+.013*abs(k),.44-.023*abs(k),.036],
            [1.119+.063*k,-1.007+.023*abs(k),.417,0]], [wine,0xe04229,0xb81218,0x92131a,wine][k+2]);
        }
      }
      // Turquoise forehead jewel, small nose and the red silk crown.
      oval(0,-.069,.864,.116,.101,.115,vermilion);
      lathe(0,.375,.739,[[-.09,.16],[.01,.209,wine],[.049,.18,brass],[.079,.124,0x733610],
        [.101,.094,0x98c8bb],[.132,.054,0xc9e6d2],[.138,0,cream]],'z',20);
      for(let j=0;j<10;j++)oval(.169*sin(j*tau/10),.375+.169*cos(j*tau/10),.794,.042,.042,.035,0xffcf73,8);
      lathe(0,.788,.081,[[-.027,.389],[.039,.403,wine],[.091,.345,brass],[.137,.284,ink],
        [.177,.336,0xffbd5c],[.218,.285,0x913015],[.38,.199,vermilion],[.409,.204,brass],[.444,0,wine]],'y',20);
      oval(0,1.253,.105,.149,.145,.162,0xd2231a,16);
      for(let j=0;j<8;j++)oval(.123*sin(j*tau/8),1.254+.114*cos(j*tau/8),.131,.052,.053,.059,0xb61817,8);
      lathe(0,-.92,.61,[[-.14,0],[-.073,.104,brass],[-.006,.126,0xffc76b],
        [.019,.127,ink],[.082,.096,0xffdc95],[.146,0,brass]],'y');
      oval(0,-1.066,.609,.048,.05,.052,vermilion);
      for(const s of [-1,1])sweep(s,[[0,-1.1,.61,.02],[.021,-1.19,.62,.043],
        [.043,-1.36,.64,.039],[.056,-1.43,.65,0]],s<0?vermilion:wine);
    }
    function lamp(p,n,s){
      s*=1.34;
      lights.push([add(p,n,s*.68),s*4]);
      pole(p,add(p,n,s*1.55),s,s*.88,glow,6,2);
      pole(add(p,n,s*1.55),add(p,n,s*1.89),s*1.12,s*.57,gold);
      pole(p,add(p,n,-s),s*.19,s*.13,red,4);
    }
    function obstacle(n,axis){
      const p=mul(n,1.055),hinge=mul(n,1.285),plane=basis(n);
      const bronze=paint(0xb76a35),iron=paint(0x53443b);
      for(const sign of [-1,1]){
        const post=add(hinge,axis,sign*.103);
        pole(add(p,axis,sign*.103),post,.009,.007,bronze,7);
        pole(post,add(post,n,.016),.013,.011,gold);
      }
      pole(add(hinge,axis,-.12),add(hinge,axis,.12),.009,.009,iron);
      const ball=add(add(hinge,n,-.125),axis,.035);
      pole(hinge,ball,.003,.003,gold);
      const stripes=[iron,paint(0x39c4bf),bronze,paint(0xffce3d),iron,gold,bronze,paint(0x39c4bf),iron];
      let prev;
      for(let k=0;k<=stripes.length;k++){
        const row=Array.from({length:20},(_,i)=>{
          const zig=k>=3&&k<=6?(i%2?-.135:.135):0;
          const a=k*Math.PI/stripes.length+zig;
          return add(add(ball,n,.054*cos(a)),plane(.054*sin(a),i*tau/20));
        });
        if(prev)band(prev,row,stripes[k-1]);
        prev=row;
      }
    }
    function pagoda(p,n,s,tiers){
      const plane=basis(n);
      pole(add(p,n,-s*.41),add(p,n,s*.23),s*.84,s*.74,slate,8);
      let base=add(p,n,s*.23);
      for(let floor=0;floor<tiers;floor++){
        const brim=add(base,n,s*.62);
        pole(base,brim,s*.64,s*.59,paint(0x65212a),6);
        for(let i=0;i<6;i++){
          const q=plane(s*.66,i*tau/6);
          pole(add(base,q),add(brim,q),s*.058,s*.05,red);
          lamp(add(add(base,n,s*.22),plane(s*.69,(i+.5)*tau/6)),n,s*.088);
        }
        const corners=ring(brim,plane,s*1.17,6).map(x=>add(x,n,s*.17));
        const eaves=[];
        for(let i=0;i<6;i++){
          const a=corners[i],b=corners[(i+1)%6];
          eaves.push(a,add(mix(a,b,.5),n,-s*.21));
          if(!floor)lamp(add(a,n,-s*.34),n,s*.1);
        }
        const under=eaves.map(x=>add(x,n,-s*.07));
        band(under,eaves,gold);
        band(under,ring(add(brim,n,-s*.22),plane,s*.48,12),red);
        base=add(brim,n,s*.44);
        band(eaves,ring(base,plane,s*(floor===tiers-1 ? .09:.46),12),paint(0x344e6e));
        s*=.825;
      }
      pole(base,add(base,n,s*1.15),s*.14,0,gold);
    }
    // Cable walkways on the archipelago, stone viaducts with open arches in the ruins.
    function bridge(i,j){
      const a=chain[i].n,b=chain[j].n,side=unit(cross(a,b));
      if(!night&&[0,4,9,13,18].includes(i))obstacle(unit(add(a,b)),side);
      const steps=night?24:18;
      function at(t,w,h){
        const n=unit(mix(a,b,t));
        return add(mul(n,(night?1.155:1.086)-sin(Math.PI*t)*(night ? .012:.053)+h),side,w);
      }
      const wood=paint(0xa76438),rope=paint(0xe6b471),r=night ? .033:.044;
      for(let k=0;k<steps;k++){
        const t=k/steps,u=(k+1)/steps,v=(k+.91)/steps;
        quad(at(t,-r,0),at(night?u:v,-r,0),at(night?u:v,r,0),at(t,r,0),night?paint(0x6581a2):mul(wood,.8+random()*.47));
        for(const sign of [-1,1]){
          const x=sign*r;
          if(night){
            const arch=m=>-.023-.107*(1-Math.sqrt(1-((m%8)/4-1)**2));
            quad(at(t,x,0),at(u,x,0),at(u,x,arch(k+1)),at(t,x,arch(k)),slate);
            if(k%8===0)pole(at(t,x,-.19),at(t,x,.023),.022,.014,slate,5);
          }else{
            if(k%3===0)pole(at(t,x,-.015),at(t,x,.047),.005,.004,wood);
            pole(at(t,x,.04),at(u,x,.04),.0027,.0027,rope,3);
            pole(at(t,x,-.008),at(u,x,-.008),.004,.004,wood,3);
          }
        }
      }
    }
    for(const pair of [[0,1],[1,2],[2,3],[4,5],[7,8],[9,10],[11,12],[13,14],[15,16],[18,19],[20,21]])bridge(...pair);
    for(let i=0;i<chain.length;i++){
      const {n,radius}=chain[i],plane=basis(n),main=i<25;
      const extent=sqrt(radius*2);
      for(let k=0;k<(main?13:3);k++){
        const dir=unit(add(n,plane(extent*(.48+.56*random()),random()*tau)));
        const h=heightAt(dir);
        if(h<-.16)continue;
        const foot=mul(dir,altitude(h)-.008);
        if(night){
          const high=(.04+.18*random()**2)*(main?1:.56);
          const peak=stone(foot,dir,.022+random()*.05,high,paint(0x314966));
          if(k%4===0)lamp(peak,dir,.008);
          if(k%5===1){
            pole(peak,add(peak,dir,.052),.006,.002,paint(0x412236));
            for(let z=0;z<4;z++)stone(add(add(peak,dir,.048),plane(.022,z*1.57)),dir,.028,.011,z===1?paint(0xe0471e):red);
          }
        }else if(k%4===0&&main)palm(foot,dir,.09+random()*.092);
        else{
          const rock=h<.23||k%3===0;
          stone(foot,dir,.014+random()*.046,rock ? .02+.064*random():.015+.04*random(),rock?paint(0x758382):paint(0x409f34));
        }
      }
      if(!main)continue;
      const base=mul(n,altitude(heightAt(n)));
      if(night){
        if(i===1||i===18)guardian(n,.202);
        else if([0,2,4,5,7,10,12,14,16,20,23].includes(i))pagoda(base,n,i%4===0||i===5 ? .092:.07,i%4===0||i===5?4:2);
        else{
          for(const d of [-1,1]){
            const p=add(base,plane(.064*d,0));
            pole(add(p,n,-.09),add(p,n,.144),.013,.011,red,6);
            lamp(add(add(p,n,.08),plane(.031*d,0)),n,.012);
          }
          for(const h of [.108,.144]){
            const p=add(base,n,h);
            pole(add(p,plane(-.111,0)),add(p,plane(.111,0)),.012,.012,h>.12?slate:red);
          }
        }
      }else if(i%3!==0)palm(base,n,.145);
    }
    if(!night){
      for(const [lon,lat,size] of [[-49,32,.078],[32,23,.068],[12,-18,.043],[68,55,.06],[110,-15,.082],[160,23,.063],[-145,7,.075],[-88,-28,.06]])balloon(point(lon,lat),size);
    }
    const lightStart=vertices.length/stride;
    // Lantern light is additively blended and depth-tested against the mountains.
    for(const [p,r] of lights){
      for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
        vertex(p,[x,y,r],paint(0xff782e),5);
      }
    }
    const mesh=gpu.createBuffer(),elements=gpu.createBuffer();
    gpu.bindBuffer(gpu.ARRAY_BUFFER,mesh);
    gpu.bufferData(gpu.ARRAY_BUFFER,new Float32Array(vertices),gpu.STATIC_DRAW);
    gpu.bindBuffer(gpu.ELEMENT_ARRAY_BUFFER,elements);
    gpu.bufferData(gpu.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gpu.STATIC_DRAW);
    return {mesh,elements,offset,count:indices.length,props:lightStart-offset,lightStart,lightCount:lights.length*6};
  }
  const program=gpu.createProgram();
  function shader(type,source){
    const s=gpu.createShader(type);
    gpu.shaderSource(s,'precision highp float;\n'+source);
    gpu.compileShader(s);
    if(!gpu.getShaderParameter(s,gpu.COMPILE_STATUS))throw Error(gpu.getShaderInfoLog(s));
    gpu.attachShader(program,s);
  }
  shader(gpu.VERTEX_SHADER,`
    attribute vec3 pos,normal,color;
    attribute float material;
    uniform vec4 spin,frame;
    uniform float clock;
    varying vec3 p,n,albedo,local;
    varying float mat;
    vec3 rotate(vec3 v){
      vec3 a=vec3(spin.x*v.x+spin.y*v.z,v.y,spin.x*v.z-spin.y*v.x);
      return vec3(a.x,spin.z*a.y-spin.w*a.z,spin.w*a.y+spin.z*a.z);
    }
    void main(){
      local=pos;p=rotate(pos);n=rotate(normal);mat=material;albedo=color;
      if(material>4.5){
        p.xy+=normal.xy*normal.z;
        p.z+=normal.z*.34;
        n=normal;
      }else if(material>3.5){
        p*=1.+.012*sin(clock*1.22);
      }
      float w=1.-.105*p.z;
      gl_Position=vec4(frame.xy*w+frame.zw*p.xy,-.5*p.z,w);
    }`);
  shader(gpu.FRAGMENT_SHADER,`
    varying vec3 p,n,albedo,local;
    varying float mat;
    uniform float night,clock;
    float hash(vec3 p){
      p=fract(p*.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float noise(vec3 p){
      vec3 a=floor(p),u=fract(p);
      u=u*u*(3.-2.*u);
      vec3 x=vec3(1,0,0),y=x.yxy,z=x.yyx;
      return mix(mix(mix(hash(a),hash(a+x),u.x),mix(hash(a+y),hash(a+y+x),u.x),u.y),
                 mix(mix(hash(a+z),hash(a+z+x),u.x),mix(hash(a+y+z),hash(a+y+z+x),u.x),u.y),u.z);
    }
    void main(){
      if(mat>4.5){
        float d=dot(n.xy,n.xy);
        gl_FragColor=vec4(albedo*(.43*exp(-5.*d)+.57*exp(-31.*d)),0.);
        return;
      }
      vec3 N=normalize(n),V=normalize(vec3(0.,0.,9.52)-p),S=normalize(p);
      if(dot(N,V)<0.)N=-N;
      vec3 L=normalize(vec3(-.74,.71,.38-night*.27));
      float day=dot(S,L), rim=pow(1.-clamp(dot(S,V),0.,1.),3.);
      vec3 tint=mix(vec3(.21,.73,1.),vec3(.37,.56,.71),night);
      vec3 base=albedo;
      float cloud=0.,spark=0.;
      if(mat<.5){
        vec3 uv=normalize(local);
        float detail=noise(uv*89.)*.45+noise(uv*234.)*.55;
        if(mat<0.){
          float coast=smoothstep(-1.8,.0,mat+detail*.22);
          float foam=1.-smoothstep(.02,.15,-mat+detail*.1-.06);
          vec3 deep=mix(vec3(.014,.22,.46),vec3(.022,.055,.092),night);
          vec3 shallow=mix(vec3(.045,.94,.88),vec3(.19,.34,.44),night);
          base=mix(deep,shallow,coast*coast);
          base*=.89+detail*.2+noise(uv*24.)*.1;
          base=mix(base,vec3(.94,1.,.97),foam*(.62+.32*detail)*(1.-night*.7));
          float spec=dot(S,normalize(L+V));
          spark=pow(max(.001,spec),34.)*(.17+smoothstep(.61,.91,detail)*1.48);
          spark+=smoothstep(.79,.96,detail)*.54;
        }else base*=.77+.46*detail;
        vec3 q=uv*5.+clock*.007;
        q.y*=1.8;
        float f=.48*noise(q)+.26*noise(q*2.3)+.15*noise(q*5.)+.08*noise(q*11.)+.03*detail;
        cloud=smoothstep(.56,.77,f)*(.86+detail*.14);
      }
      float shade=smoothstep(-.35,.65,day);
      float direct=max(0.,dot(N,L));
      float ao=mat<.5?1.:.75+.25*smoothstep(1.,1.13,length(p));
      vec3 sunny=vec3(.092,.16,.26)+vec3(.35,.38,.42)*shade+vec3(.69,.64,.51)*direct;
      vec3 lunar=vec3(.14,.19,.26)+vec3(.24,.29,.31)*shade+vec3(.37,.46,.52)*direct;
      vec3 col=base*mix(sunny,lunar,night)*ao;
      col+=vec3(1.,.95,.83)*spark*(.2+shade*.8)*(1.-night*.81);
      if(night>.5){
        col+=vec3(.08,.16,.215)*smoothstep(.81,1.,day);
        col+=vec3(.17,.27,.34)*pow(max(0.,1.-abs(length(p)-1.02)*6.),3.)*(.18+.54*shade);
        if(mat>2.5){
          float key=max(0.,dot(N,normalize(vec3(-.38,.55,.76))));
          float spec=pow(max(0.,dot(N,normalize(vec3(-.26,.31,.91)))),18.);
          col=base*(.41+.53*key+.16*direct+.11*max(0.,N.z));
          col+=vec3(1.,.78,.44)*spec*.23*base.r;
        }
        else if(mat>1.5)col=vec3(1.3,.37,.055)*(.95+.12*sin(1.6*clock+local.x*10.));
        else if(base.r>.53&&base.b<.25)col+=base*vec3(.34,.13,.08);
      }
      vec3 mist=mix(vec3(.99,.99,1.),vec3(.29,.45,.55),night);
      col=mix(col,mist*(.10+shade*.9),cloud*(.75-.36*night));
      vec3 edge=mix(tint,vec3(1.,.83,.57),smoothstep(.54,.91,day)*(1.-night*.75));
      col+=edge*(rim*(.23+shade*.76)+pow(rim,4.)*.36)*(1.-smoothstep(1.01,1.18,length(p)))*(1.-night*.35);
      col+=tint*.032;
      gl_FragColor=vec4(col,1.);
    }`);
  gpu.linkProgram(program);
  if(!gpu.getProgramParameter(program,gpu.LINK_STATUS))throw Error(gpu.getProgramInfoLog(program));
  const slots=['pos','normal','color','material'].map(k=>gpu.getAttribLocation(program,k));
  const uniform=k=>gpu.getUniformLocation(program,k);
  const frame=uniform('frame'),spin=uniform('spin'),night=uniform('night'),clock=uniform('clock');
  const meshes=[];
  function prepare(i){if(i<2&&!meshes[i])meshes[i]=model(i===1)}
  function render(w,h,worlds,t){
    const d=Math.min(devicePixelRatio,2,Math.sqrt(3400000/(w*h)));
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    }
    gpu.viewport(0,0,canvas.width,canvas.height);
    gpu.clear(gpu.COLOR_BUFFER_BIT|gpu.DEPTH_BUFFER_BIT);
    gpu.enable(gpu.DEPTH_TEST);
    gpu.useProgram(program);
    gpu.uniform1f(clock,t);
    for(const {i,x,y,r,yaw,tilt} of worlds){
      if(i>1||y+r*1.4<0||y-r*1.4>h)continue;
      prepare(i);
      const data=meshes[i];
      gpu.bindBuffer(gpu.ARRAY_BUFFER,data.mesh);
      gpu.bindBuffer(gpu.ELEMENT_ARRAY_BUFFER,data.elements);
      slots.forEach((slot,k)=>{
        gpu.enableVertexAttribArray(slot);
        gpu.vertexAttribPointer(slot,k===3?1:3,gpu.FLOAT,false,40,k*12);
      });
      gpu.uniform4f(frame,2*x/w-1,1-2*y/h,2*r/w,2*r/h);
      gpu.uniform4f(spin,cos(yaw),sin(yaw),cos(tilt),sin(tilt));
      gpu.uniform1f(night,i);
      gpu.drawElements(gpu.TRIANGLES,data.count,gpu.UNSIGNED_SHORT,0);
      gpu.drawArrays(gpu.TRIANGLES,data.offset,data.props);
      if(data.lightCount){
        gpu.enable(gpu.BLEND);
        gpu.blendFunc(gpu.ONE,gpu.ONE);
        gpu.depthMask(false);
        gpu.drawArrays(gpu.TRIANGLES,data.lightStart,data.lightCount);
        gpu.depthMask(true);
        gpu.disable(gpu.BLEND);
      }
    }
  }
  return {render,prepare};
}
