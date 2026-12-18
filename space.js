// The observer looks down -Z. Both the GPU and the selectable bodies use this projection.
const rad = Math.PI / 180;
const focal = .5 / Math.tan(25 * rad);
const cameraDistance = 10.7;
const sky = document.querySelector('#sky');
const lights = document.querySelector('#lights');
const pen = lights.getContext('2d');
const gl = sky.getContext('webgl', {alpha:false, depth:false, antialias:false, powerPreference:'low-power'});
let width, height, ratio, panorama, renderer;
function project(p, c) {
  const y = c.cx*p.y - c.sx*p.z, z = c.sx*p.y + c.cx*p.z;
  const x = c.cy*p.x + c.sy*z;
  const depth = cameraDistance + c.sy*p.x - c.cy*z;
  const scale = c.f / depth;
  return {x:width/2+x*scale,y:height/2-y*scale,scale,depth};
}
function createRenderer() {
  if (!gl) return;
  function program(vs,fs,vertices,stride,names){
    const program = gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,'precision highp float;\n'+code);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    const locations=Object.fromEntries(names.map(name=>[name,gl.getUniformLocation(program,name)]));
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    const index=gl.getAttribLocation(program,'a');
    return function(){
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index,stride,gl.FLOAT,false,0,0);
      return locations;
    };
  }
  const sphere=program(
    'attribute vec2 a; varying vec2 uv; void main(){uv=a; gl_Position=vec4(a,0.,1.);}',
    `uniform sampler2D sky;
    uniform vec4 angle;
    uniform vec2 view;
    varying vec2 uv;
    void main(){
      vec3 ray=normalize(vec3(uv*view,-1.));
      vec3 r=vec3(angle.z*ray.x-angle.w*ray.z,ray.y,angle.w*ray.x+angle.z*ray.z);
      float y=angle.x*r.y+angle.y*r.z;
      float z=-angle.y*r.y+angle.x*r.z;
      // Tilt the galactic plane so that the core sits clear of the project stars.
      vec3 p=normalize(vec3(0.951*r.x+0.309*y,0.951*y-0.309*r.x+0.19,z));
      vec2 st=vec2(fract(0.427+atan(p.x,-p.z)*0.15915494),0.5-asin(clamp(p.y,-1.,1.))*.31830989);
      vec3 milky=texture2D(sky,st).rgb;
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 col=max(vec3(.008,.012,.02),milky*vec3(.40,.43,.49)-vec3(.012,.010,.003));
      col+=max(vec3(0.),milky-.42)*.22;
      col*=1.0-0.27*dot(uv,uv);
      gl_FragColor=vec4(col+grain*.014,1.);
    }`, [-1,-1,3,-1,-1,3],2,['angle','view']);
  // A volume of foreground dust, not a screen-space layer attached to the cursor.
  const particles=[];
  let seed=332;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  for(let i=0;i<26000;i++){
    const a=rand()*2*Math.PI, v=2*rand()-1, r=4+rand()*36, d=r*Math.sqrt(1-v*v);
    particles.push(d*Math.cos(a),r*v,d*Math.sin(a),rand());
  }
  const dust=program(
    `attribute vec4 a; uniform vec4 angle; uniform vec4 view; uniform float time;
    varying vec3 light;
    void main(){
      vec3 p=a.xyz;
      float y=angle.x*p.y-angle.y*p.z;
      float z=angle.y*p.y+angle.x*p.z;
      float x=angle.z*p.x+angle.w*z;
      float depth=view.z+angle.w*p.x-angle.z*z;
      gl_Position=vec4(x*view.x,y*view.y,0.,depth);
      float q=pow(a.w,9.);
      float s=clamp(20./max(.1,depth),.6,3.);
      float flicker=.87+.13*sin(time*1.1+170.*a.w);
      light=mix(vec3(.82,.84,1.),vec3(1.,.89,.77),fract(a.w*179.))*(.12+q*.79)*flicker*smoothstep(.5,4.,depth);
      gl_PointSize=clamp(view.w*(1.05+q*2.)*s,1.2,7.);
    }`,
    `varying vec3 light;void main(){
      vec2 d=gl_PointCoord-.5;
      gl_FragColor=vec4(light*exp(-dot(d,d)*16.),1.);
    }`,particles,4,['angle','view','time']);
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  // The 6000 × 3000 JPEG is not power-of-two. Longitude wraps in the shader.
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([12,13,15,255]));
  let last;
  return (c,t)=>{
    if(panorama && last!==panorama){
      let source=panorama;
      const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
      if(source.width>limit){
        source=document.createElement('canvas');
        source.width=limit;source.height=limit/2;
        source.getContext('2d').drawImage(panorama,0,0,limit,limit/2);
      }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      last=panorama;
    }
    gl.viewport(0,0,sky.width,sky.height);
    gl.disable(gl.BLEND);
    let u=sphere();
    gl.uniform4f(u.angle,c.cx,c.sx,c.cy,c.sy);
    gl.uniform2f(u.view,width/(2*c.f),height/(2*c.f));
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE);
    u=dust();
    gl.uniform4f(u.angle,c.cx,c.sx,c.cy,c.sy);
    gl.uniform4f(u.view,2*c.f/width,2*c.f/height,cameraDistance,ratio);
    gl.uniform1f(u.time,t);
    gl.drawArrays(gl.POINTS,0,particles.length/4);
  };
}
renderer=createRenderer();
sky.addEventListener('webglcontextlost',e=>e.preventDefault());
sky.addEventListener('webglcontextrestored',()=>{renderer=createRenderer()});
function setPanorama(src){
  const img=new Image();
  img.onload=()=>{panorama=img};
  img.src=src;
}
function sizeSpace(){
  width=innerWidth;height=innerHeight;
  ratio=Math.min(devicePixelRatio,2,Math.sqrt(5200000/(width*height)));
  for(const el of [sky,lights]){
    el.width=Math.round(width*ratio);el.height=Math.round(height*ratio);
  }
  pen.setTransform(ratio,0,0,ratio,0,0);
}
sizeSpace();
addEventListener('resize',sizeSpace);
function renderSpace(c,t){
  pen.clearRect(0,0,width,height);
  if(renderer&&!gl.isContextLost())return renderer(c,t);
  // Retain the spherical motion and live project alignment on machines without WebGL.
  if(!panorama)return;
  const w=2*Math.PI*c.f,h=w/2;
  const center=(.427+c.yaw/(2*Math.PI)+100)%1;
  let x=width/2-center*w;
  while(x>0)x-=w;
  pen.save();
  pen.globalAlpha=.43;
  for(;x<width;x+=w)pen.drawImage(panorama,x,height/2-h*.44-c.pitch*c.f,w,h);
  pen.restore();
}
const tints=['#fff6ed','#ffce8e','#ff9263','#a4c9da'];
function bloom(index){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d'), im=ctx.createImageData(512,512);
  const color=[[1,.88,.77],[1,.609,.275],[1,.31,.126]][index];
  for(let k=0;k<512*512;k++){
    const x=k%512-255.5,y=(k>>9)-255.5,r=Math.hypot(x,y),a=Math.atan2(y,x);
    const cross=Math.exp(-Math.abs(x)*.55)+Math.exp(-Math.abs(y)*.60);
    const fine=(Math.sin(a*54+Math.sin(a*22)*3)*.5+.5)**8;
    const rays=(.92*cross*Math.exp(-r/59)+.22*fine*Math.exp(-r/37));
    const glow=1.3*Math.exp(-r/14)+.245*Math.exp(-r/47)+.048*Math.exp(-r/125);
    for(let j=0;j<3;j++){
      const disc=Math.max(0,Math.min(1,14-r))*(j===2?[.98,.64,.29][index]:1);
      im.data[4*k+j]=255*(disc+color[j]*(glow+rays))*Math.min(1,(256-r)/64);
    }
    const alpha=Math.max(im.data[4*k],im.data[4*k+1],im.data[4*k+2]);
    im.data[4*k+3]=alpha;
    if(alpha)for(let j=0;j<3;j++)im.data[4*k+j]*=255/alpha;
  }
  ctx.putImageData(im,0,0);
  return canvas;
}
const blooms=[0,1,2].map(bloom);
// Cache the lit hemispheres so each flight only needs one scaled draw per frame.
const arrivalDiscs=[];
function makeDisc(index){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  const pixels=ctx.createImageData(512,512);
  const color=[[202,215,238],[246,177,97],[248,104,64],[99,176,218]][index];
  const sign=index%2===0?1:-1;
  for(let n=0;n<512*512;n++){
    const x=(n%512-255.5)/256,y=((n>>9)-255.5)/256;
    const square=1-x*x-y*y;
    if(square<=0)continue;
    const z=Math.sqrt(square);
    const lon=Math.atan2(x,z),lat=Math.asin(y);
    const wave=lat*20+3*Math.sin(lon*2+lat*5+index)+Math.sin(9*lon+lat*15);
    const bands=Math.sin(wave)+.45*Math.sin(3*wave+Math.cos(lon*19))+.22*Math.sin(9*wave);
    const light=Math.max(0,sign*x*.78-y*.51-z*.16);
    const rim=(1-z)**3;
    const intensity=(.052+light**.72)*(.91+.12*bands);
    for(let k=0;k<3;k++){
      pixels.data[n*4+k]=color[k]*(intensity+rim*(.22+light))+rim*light*110+4;
    }
    pixels.data[n*4+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  return canvas;
}
function renderArrival({x,y,radius:r,blend},index,t){
  if(r<.5)return;
  const disc=arrivalDiscs[index]??=makeDisc(index);
  pen.save();
  pen.translate(x,y);
  pen.rotate((index%2?1:-1)*(.16+.15*(t)));
  pen.globalAlpha=1-blend;
  pen.shadowColor=tints[index];
  pen.shadowBlur=Math.min(40,r*.26);
  pen.drawImage(disc,-r,-r,r*2,r*2);
  pen.restore();
}
function renderBody(pos,index,t,positions){
  const {x,y,scale}=pos;
  pen.save();
  pen.translate(x,y);
  if(index<3){
    const size=scale*[1.54,1.16,.89][index]*(1+.022*Math.sin(t*2+index));
    pen.globalCompositeOperation='lighter';
    pen.drawImage(blooms[index],-size/2,-size/2,size,size);
  }else{
    const r=Math.max(1.7,scale*.017);
    pen.rotate(Math.atan2(positions[0].y-y,positions[0].x-x));
    const fill=pen.createRadialGradient(r*.87,0,.02*r,r*.53,0,1.38*r);
    fill.addColorStop(0,'#f5ede0');fill.addColorStop(.36,'#8ea7b7');fill.addColorStop(.72,'#273542');fill.addColorStop(1,'#0d0f14');
    pen.shadowColor='#83bbef';pen.shadowBlur=5;
    pen.fillStyle=fill;
    pen.beginPath();pen.arc(0,0,r,0,2*Math.PI);pen.fill();
  }
  pen.restore();
}
