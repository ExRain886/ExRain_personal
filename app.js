const $=s=>document.querySelector(s);
const modal=$('dialog'),panel=$('article'),main=$('main');

const planetButtons=[];
let screenBodies=[];
let paused=false, clean=location.hash==='#wallpaper';
let yaw=0,pitch=0,zoom=1,targetX=0,targetY=0,targetZoom=1,spin=0,time=0;
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const number=n=>String(n).padStart(2,'0');
function clock(){
  const date=new Date();
  $('time').textContent=number(date.getHours())+':'+number(date.getMinutes());
  $('#day').textContent=date.toLocaleDateString('en-US',{weekday:'long'});
  $('#date').textContent=[date.getFullYear(),number(date.getMonth()+1),number(date.getDate())].join('-');
}
clock();setInterval(clock,1000);

// Three suns plus the low-mass planet. Use a fixed step so refresh rate does not change the orbits.
const initial=[
  [-.42,.53,-.73,.135,-.11,-.04],
  [.09,-.72,.74,-.105,-.032,-.12],
  [.61,.11,-.24,-.036,.14,.16],
  [-.47,-.14,.25,.042,.09,-.07]
];
const bodies=initial.map(([x,y,z,vx,vy,vz],i)=>({x,y,z,vx,vy,vz,m:i===3 ? .001:1}));
const axes=['x','y','z'];
function center(){
  for(const k of ['x','y','z','vx','vy','vz']){
    const shift=bodies.reduce((s,p)=>s+p[k]*p.m,0)/3.001;
    for(const p of bodies)p[k]-=shift;
  }
}
center();
function kick(dt){
  for(let i=0;i<4;i++){
    const a=bodies[i];
    for(let j=i+1;j<4;j++){
      const b=bodies[j],r2=(a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2;
      const force=.025*dt/(r2+.036)**1.5;
      for(const k of axes){
        const dv=(b[k]-a[k])*force;
        a['v'+k]+=b.m*dv;b['v'+k]-=a.m*dv;
      }
    }
    const r=Math.hypot(a.x,a.y,a.z);
    const confine=.16*dt*Math.max(0,r-.91)**2/Math.max(.01,r);
    for(const k of axes)a['v'+k]-=a[k]*confine;
  }
}
function step(dt){
  kick(dt/2);
  for(const body of bodies)for(const k of axes)body[k]+=dt*body['v'+k];
  center();
  kick(dt/2);
}

const music=$('#music'),listen=$('#listen'),track=$('#track');
const wave=$('#wave'),wg=wave.getContext('2d');
const title=track.textContent;
wave.width=960;wave.height=180;
const volume=$('#volume'),mute=$('#mute');
let lastAudible=60;
function changeVolume(n){
  if(n>0)lastAudible=n;
  music.volume=n/100;
  volume.value=n;
  volume.setAttribute('aria-valuetext',n+'%');
  $('.rail').style.setProperty('--level',n+'%');
  $('#level').textContent=n+'%';
  mute.title=n?'静音':'恢复音量';
  mute.setAttribute('aria-label',mute.title);
  mute.classList.toggle('muted',n===0);
  signal();
}
changeVolume(60);
volume.oninput=()=>changeVolume(Number(volume.value));
mute.onclick=()=>changeVolume(Number(volume.value)?0:lastAudible);
$('.player').addEventListener('pointermove',e=>e.stopPropagation());
function musicUI(){
  listen.setAttribute('aria-pressed',String(!music.paused));
  listen.setAttribute('aria-label',(music.paused?'播放':'暂停')+'配乐《'+title+'》');
  track.textContent=title;
  signal();
}
let waitingForGesture=false;
async function playMusic(){
  try{await music.play()}
  catch(err){
    if(err.name==='NotAllowedError')waitingForGesture=true;
    else if(err.name!=='AbortError')track.textContent='播放失败，点击重试';
  }
}
listen.onclick=()=>music.paused?playMusic():music.pause();
music.onplay=()=>{waitingForGesture=false;musicUI()};
music.onpause=musicUI;
function startAfterGesture(e){
  if(!waitingForGesture||e.target.closest('#listen,video,.play-demo'))return;
  if(e.type==='keydown'&&(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.key.toLowerCase()==='m'||e.target.closest('button')))return;
  if(panel.querySelector('video')?.paused===false)return;
  waitingForGesture=false;
  playMusic();
}
document.addEventListener('click',startAfterGesture);
document.addEventListener('keydown',startAfterGesture);
let disposeGallery;
function stopGallery(){
  disposeGallery?.();
  disposeGallery=null;
  restoreMusic();
}
let interrupted=null;
function restoreMusic(){
  if(!interrupted)return;
  interrupted=null;
  playMusic();
}
function watchDemo(video){
  video.onplay=()=>{
    // Opening a project can be the gesture that first grants audio playback.
    if(!music.paused||waitingForGesture){
      interrupted=video;
      waitingForGesture=false;
      music.pause();
    }
  };
  video.onpause=()=>{if(interrupted===video)restoreMusic()};
}
function signal(){
  const t=music.currentTime;
  const f=t*20,frames=amplitudes.length/3;
  wg.clearRect(0,0,960,180);
  for(let j=0;j<3;j++){
    const index=Math.floor(f)%frames;
    const a=amplitudes.charCodeAt(3*index+j), b=amplitudes.charCodeAt(3*((index+1)%frames)+j);
    const energy=music.paused ? .16 : (a+(b-a)*(f%1))/255*Math.sqrt(music.volume);
    const phase=1.55*j+t*(1.2+.45*j);
    wg.beginPath();
    for(let x=0;x<=960;x+=2){
      const u=x/480-1,fade=(1-u*u)**3;
      const s=Math.sin(u*(18+9*j)+phase)*Math.cos(u*6-phase)+.26*Math.sin(73*u+phase);
      wg.lineTo(x,90+(10+62*energy)*fade*s);
    }
    wg.strokeStyle=['#fff7edb0','#e6dace8c','#e6ddd77a'][j];
    wg.lineWidth=2;wg.stroke();
  }
  wg.save();
  wg.globalCompositeOperation='destination-out';
  wg.fillStyle='rgba(0,0,0,.73)';
  wg.fillRect(960*music.volume,0,960,180);
  wg.restore();
}
musicUI();
playMusic();
function textElement(type,txt,parent=panel){
  const el=document.createElement(type);
  el.textContent=txt;parent.append(el);return el;
}
function link(url,name){
  if(!url)return;
  const a=textElement('a',name);
  a.href=url;a.rel='noopener';a.target='_blank';
}

function releaseButtons(game,host){
  const entries=[{label:'前往游戏发布页',url:game.platform},...(game.downloads||[]).map(file=>({
    label:'下载'+file.label,url:file.url
  }))].filter(item=>/^https?:\/\//i.test(item.url?.trim()));
  if(!entries.length)return;
  const group=textElement('div','',host);
  group.className='downloads';
  for(const item of entries){
    const a=textElement('a',item.label,group);
    a.href=item.url.trim();
    a.rel='noopener noreferrer';
    a.target='_blank';
    a.className='download';
    textElement('i','↗',a).setAttribute('aria-hidden','true');
  }
}

function galleryFor(game,host){
  const images=game.images||[];
  const multiple=images.length>1;
  if(!images.length&&!game.video)return;
  const stage=textElement('div','',host);
  stage.className='media-stage';
  const strip=textElement('div','',host);strip.className='gallery';
  const label=textElement('div','',host);label.className='caption-art';
  const caption=i=>game.captions?.[i]||game.title+' · 截图 '+(i+1);
  const viewer=$('#viewer');
  let current=-1;
  let demo;
  let timer;
  function scheduleSlide(){
    clearTimeout(timer);
    if(!demo||current<0||!multiple||viewer.open||!host.isConnected)return;
    timer=setTimeout(()=>select((current+1)%images.length),4000);
  }
  if(game.video){
    demo=document.createElement('video');
    demo.controls=true;demo.playsInline=true;demo.preload='none';
    demo.src=game.video;
    demo.poster=game.poster||images[0]||"";
    demo.setAttribute('aria-label',game.title+' 游戏演示');
    demo.volume=music.volume;
    watchDemo(demo);
    demo.onended=()=>{
      if(interrupted===demo)restoreMusic();
      if(images.length)select(0);
    };
    disposeGallery=()=>{
      clearTimeout(timer);
      demo.onplay=demo.onpause=demo.onended=null;
      demo.pause();
      demo.removeAttribute('src');
      demo.load();
    };
  }
  function enlarge(){
    const [prev,next,close]=viewer.querySelectorAll('button');
    prev.hidden=next.hidden=!multiple;
    function update(index){
      select((index+images.length)%images.length);
      const img=viewer.querySelector('img');
      img.src=images[current];img.alt=caption(current);
      const count=multiple?(current+1)+' / '+images.length+'　':'';
      viewer.querySelector('span').textContent=count+caption(current);
    }
    prev.onclick=()=>update(current-1);
    next.onclick=()=>update(current+1);
    close.onclick=()=>viewer.close();
    viewer.onclick=e=>{if(e.target===viewer)viewer.close()};
    viewer.onkeydown=e=>{
      if(!multiple)return;
      if(e.key==='ArrowLeft')prev.click();
      if(e.key==='ArrowRight')next.click();
    };
    viewer.onclose=()=>{
      if(!viewer.open){
        stage.querySelector('button')?.focus({preventScroll:true});
        scheduleSlide();
      }
    };
    update(current);
    clearTimeout(timer);
    viewer.showModal();
    close.focus({preventScroll:true});
  }
  function select(index){
    clearTimeout(timer);
    if(demo&&!demo.paused)demo.pause();
    stage.replaceChildren();
    current=index;
    for(const el of strip.children)el.setAttribute('aria-pressed',Number(el.dataset.index)===index);
    if(index<0){
      label.textContent='宣传视频';
      stage.append(demo);
      demo.currentTime=0;
      demo.play().catch(error=>{
        if(error.name==='NotAllowedError'&&current<0){
          demo.muted=true;
          demo.play().catch(()=>{label.textContent='点击播放宣传视频'});
        }
      });
    }else{
      const button=textElement('button','',stage);
      button.className='enlarge';
      button.setAttribute('aria-label','放大查看 '+caption(index));
      const img=textElement('img','',button);
      img.src=images[index];img.alt=caption(index);
      img.style.aspectRatio='auto '+(images[index].includes('/shot-')?'16/10':'16/9');

      button.onclick=enlarge;
      label.replaceChildren();
      if(multiple)textElement('span',number(index+1)+' / '+number(images.length),label);
      textElement('span',caption(index),label);
      const expand=textElement('button','放大',label);
      expand.onclick=enlarge;
      scheduleSlide();
    }
  }
  function thumb(src,index){
    const button=textElement('button','',strip);
    button.className='thumb';
    button.dataset.index=index;
    const img=textElement('img','',button);
    if(index<0)button.classList.add('video-thumb');
    img.src=src;img.alt=index<0?'播放宣传视频':caption(index);
    img.loading='lazy';
    button.onclick=()=>select(index);
  }
  if(demo&&images.length)thumb(game.poster||images[0],-1);
  if(multiple||demo)images.forEach(thumb);
  select(demo?-1:0);
}
function about(){
  finishOpening();
  stopGallery();
  panel.replaceChildren();
  modal.style.removeProperty('--rim-at');
  modal.dataset.view='profile';
  $('#folio-label').textContent='PROFILE';
  textElement('h2',profile.name||'关于我').id='heading';
  textElement('small',profile.role);
  if(!modal.open)modal.showModal();
  $('#close').focus();
  panel.scrollTop=0;
  const fields=textElement('dl','');
  fields.className='profile-fields';
  function field(label,value,url){
    if(!value)return;
    textElement('dt',label,fields);
    const cell=textElement('dd',url?'':value,fields);
    if(url){
      const anchor=textElement('a',value,cell);
      anchor.href=url;
      anchor.target='_blank';
      anchor.rel='noopener noreferrer';
    }
  }
  field('院校',profile.school);
  field('年级',profile.grade);
  field('专业',profile.major);
  field('邮箱',profile.email,'mailto:'+profile.email);
  field('B 站',profile.bilibili?'个人主页 ↗':'',profile.bilibili);
  link(profile.resume,'查看简历');
  link('CREDITS.txt','摄影署名与授权');
}
const chapters=$('#chapters'), pivot=$('#pivot'), stage=$('#stage'), worldCanvas=$('#worlds'),auras=$('.auras');
const reduceTravel=matchMedia('(prefers-reduced-motion: reduce)');
const compact=matchMedia('(max-width:820px), (max-aspect-ratio:11/10)');
const pinIcons={
  game:'M3 18l2-10 4-2 3 2 3-2 4 2 2 10-2 1-4-4H9l-4 4Z M7 11h4m-2-2v4m6-2h.1m2 2h.1',
  type:'M12 3 2 8l10 5 10-5Z M2 12l10 5 10-5M2 16l10 5 10-5',
  engine:'M12 2 3 7v10l9 5 9-5V7Z M3 7l9 5 9-5m-9 5v10',
  date:'M3 6h18v15H3ZM7 3v6m10-6v6M3 11h18m-12 5h6',
  pc:'M3 5l8-1v8H3ZM14 4l7-1v9h-7ZM3 14h8v7l-8-1ZM14 14h7v8l-7-1Z'
};
let atlasGPU,activeEntry=0,scrollAt=0,travelFrom=0,travelStart=0,launchTime=0;
let origin=[],worldClock=0,px=0,py=0,aimX=0,aimY=0,drag=null,lastWheel=0,wheelSum=0;
const offsets=games.map(()=>0),tilts=games.map(()=>0);
function setupWorlds(){
  try{atlasGPU=createWorlds(worldCanvas)}
  catch(error){console.error(error);atlasGPU=null}
  stage.classList.toggle('no-gpu',!atlasGPU);
}
worldCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();atlasGPU=null;stage.classList.add('no-gpu')});
worldCanvas.addEventListener('webglcontextrestored',setupWorlds);

function drawLabels(game){
  pivot.replaceChildren();
  const entries=[
    ['type',game.type],['engine',game.engine],['pc',game.devPlatform],
    ['date',game.completed||game.team||('2026 年 '+game.started+'立项')],['game',game.status]
  ];
  for(const [icon,label] of entries){
    const pin=textElement('div','',pivot);
    pin.className='pin '+icon;
    pin.innerHTML='<svg viewBox="0 0 24 24"><path d="'+pinIcons[icon]+'"/></svg>';
    textElement('span',label,pin);
    textElement('i','',pin);
  }
  if(activeEntry<2)textElement('div','',pivot).className='equator';
}
function drawStory(game){
  stopGallery();
  panel.replaceChildren();
  panel.scrollTop=0;
  const story=textElement('div','');
  story.className='story';
  const serial=textElement('div',number(activeEntry+1),story);
  serial.className='serial';
  serial.dataset.period='2026 年 '+game.started+'立项 — '+(game.completed.replace('2026 年 ','')||game.status);
  textElement('span',' / '+number(games.length),serial);
  const heading=textElement('h2',game.title,story);
  heading.id='heading';
  if(game.title.length>5)heading.classList.add('long');
  textElement('div',game.subtitle,story).className='subtitle';
  textElement('p',game.intro,story).className='intro';
  if(game.images?.length||game.video){
    const media=textElement('figure','',story);
    galleryFor(game,media);
  }
  const actions=textElement('div','',story);
  actions.className='actions';
  releaseButtons(game,actions);
  const notes=textElement('details','',actions);
  const summary=textElement('summary',game.completed?'玩法说明':'开发手记',notes);
  const copy=textElement('div','',notes);
  copy.className='copy';
  for(const [heading,description] of game.notes||[]){
    textElement('h3',heading,copy);
    textElement('p',description,copy);
  }
  notes.ontoggle=()=>{
    if(notes.open&&summary.getBoundingClientRect().bottom>height)summary.scrollIntoView({block:'end'});
  };
  drawLabels(game);
  $('#up').hidden=activeEntry===0;
  $('#down').hidden=activeEntry===games.length-1;
  stage.classList.toggle('unbuilt',activeEntry>1);
  chapters.querySelectorAll('button').forEach((b,i)=>{
    const diff=i-activeEntry;
    b.hidden=Math.abs(diff)>1;
    b.style.setProperty('--row',diff);
    if(diff===0)b.setAttribute('aria-current','location');
    else b.removeAttribute('aria-current');
  });
  const current=chapters.children[activeEntry];
  if(chapters.contains(document.activeElement)&&document.activeElement.hidden)current.focus({preventScroll:true});
}
function goToEntry(index){
  index=clamp(index,0,games.length-1);
  if(index===activeEntry)return;
  drag=null;
  travelFrom=scrollAt;
  travelStart=performance.now();
  activeEntry=index;
  // Start each visit facing the featured crossing, regardless of time spent elsewhere.
  if(index<2)offsets[index]=-worldClock*spinRate(index);
  tilts[index]=0;
  drawStory(games[index]);
}
function detail(index){
  finishOpening();
  activeEntry=scrollAt=travelFrom=index;
  travelStart=0;
  origin=screenBodies.slice();
  px=py=aimX=aimY=0;
  worldClock=0;
  offsets.fill(0);
  tilts.fill(0);
  modal.dataset.view='detail';
  modal.setAttribute('aria-labelledby','heading');
  if(atlasGPU===undefined)setupWorlds();
  chapters.replaceChildren();
  auras.replaceChildren();
  games.forEach((game,i)=>{
    const jump=textElement('button','',chapters);
    jump.onclick=()=>goToEntry(i);
    textElement('span',number(parseInt(game.started))+' / 2026',jump).className='month';
    textElement('strong',game.title,jump);
    const period=textElement('span','',jump);
    period.className='period';
    textElement('span',game.started+'立项',period);
    const finish=game.completed.replace('2026 年 ','');
    textElement('span',finish?finish+'完成':'开发中',period);
    const aura=textElement('div','',auras);
    aura.className=['isles','temple','pending','pending'][i]||'pending';
    if(i>1){
      textElement('span','敬请期待',aura);
      textElement('small','COMING SOON',aura);
    }
  });
  drawStory(games[index]);
  modal.showModal();
  $('#return').focus({preventScroll:true});
  atlasGPU?.prepare(index);
  launchTime=performance.now();
  lastWheel=wheelSum=0;
}
function spinRate(i){return i===1 ? .032:.044}
function animateAtlas(now,dt){
  const reduced=reduceTravel.matches;
  if(!reduced)worldClock+=dt;
  const ease=reduced?1:1-Math.exp(-dt*5.6);
  px+=((reduced?0:aimX)-px)*ease;
  py+=((reduced?0:aimY)-py)*ease;
  const travel=reduced?1:smooth((now-travelStart)/780);
  const reveal=reduced?1:smooth((now-launchTime)/960);
  scrollAt=travelFrom+(activeEntry-travelFrom)*travel;
  // Use the same spherical panorama and star field as the home scene.
  const heading=.12+px*.062+.018*scrollAt;
  const angle=spin+yaw;
  const a=angle+Math.atan2(Math.sin(heading-angle),Math.cos(heading-angle))*reveal;
  const b=pitch+(-.08+py*.046-scrollAt*.062-pitch)*reveal;
  renderSpace({cx:Math.cos(b),sx:Math.sin(b),cy:Math.cos(a),sy:Math.sin(a),yaw:a,pitch:b,f:height*focal*(zoom+(.92-zoom)*reveal)},worldClock);
  const mobile=compact.matches;
  const top=mobile?52:0;
  const sceneH=mobile?Math.min(width*.9,height*.47):height;
  const x=width*(mobile ? .403:.53)+px*width*.007;
  const y=top+sceneH*(mobile ? .5:.46)+py*sceneH*.008;
  const r=mobile?Math.min(sceneH*.296,width*.238):Math.min(width*.163,height*.282);
  const step=mobile?sceneH*1.16:height*.385+r*1.31;
  const nodes=[];
  for(let i=0;i<games.length;i++){
    const diff=i-scrollAt;
    const start=origin[i]||{x:width/2,y:height/2};
    const dx=start.x*(1-reveal)+x*reveal;
    const dy=start.y*(1-reveal)+(y+diff*step)*reveal;
    const radius=r*(.035+.965*reveal)*(1-.12*Math.min(1,Math.abs(diff)));
    const aura=auras.children[i];
    aura.style.transform='translate3d('+dx+'px,'+dy+'px,0) translate(-50%,-50%) scale('+(radius/r)+')';
    aura.style.opacity=reveal;
    nodes.push({i,x:dx,y:dy,r:radius,yaw:offsets[i]+worldClock*spinRate(i)+px*.103+(i===1 ? .097:0),tilt:(i===1 ? .16:.24)+tilts[i]+py*.1});
  }
  stage.style.setProperty('--r',r+'px');
  stage.style.setProperty('--cx',x+'px');
  stage.style.setProperty('--cy',y+'px');
  pivot.style.setProperty('--show',smooth((Math.min(travel,reveal)-.53)/.47));
  atlasGPU?.render(width,height,nodes,worldClock);
}
$('#profile').onclick=about;
$('#projects').onclick=()=>detail(0);
$('#close').onclick=$('#return').onclick=()=>modal.close();
$('#down').onclick=()=>goToEntry(activeEntry+1);
$('#up').onclick=()=>goToEntry(activeEntry-1);
$('#mark-toggle').onclick=e=>{
  const hidden=stage.classList.toggle('unmarked');
  pivot.setAttribute('aria-hidden',String(hidden));
  e.currentTarget.setAttribute('aria-checked',String(!hidden));
};
modal.onclose=()=>{
  if(modal.open)return;
  drag=null;
  stillFrame='';
  chapters.replaceChildren();
  auras.replaceChildren();
  stopGallery();
  panel.replaceChildren();
  awake();
};
modal.addEventListener('wheel',e=>{
  if(modal.dataset.view!=='detail'||e.ctrlKey||Math.abs(e.deltaY)<Math.abs(e.deltaX))return;
  if(panel.contains(e.target)&&panel.scrollHeight-panel.clientHeight>2){
    if(e.deltaY>0?panel.scrollTop<panel.scrollHeight-panel.clientHeight-1:panel.scrollTop>1)return;
  }
  e.preventDefault();
  const now=performance.now();
  const gap=now-lastWheel;
  lastWheel=now;
  // Ignore the fading tail of a trackpad gesture. A sustained wheel can keep travelling.
  const delta=e.deltaY*(e.deltaMode?35:1);
  if(gap>160||delta*wheelSum<0)wheelSum=0;
  if(travelStart&&now-travelStart<(reduceTravel.matches?200:680))return;
  if(gap<100&&Math.abs(delta)<5&&wheelSum===0)return;
  wheelSum+=delta;
  if(Math.abs(wheelSum)>=35){
    goToEntry(activeEntry+Math.sign(wheelSum));
    wheelSum=0;
  }
},{passive:false});
modal.addEventListener('pointerdown',e=>{
  if(modal.dataset.view!=='detail')return;
  const notes=$('article details[open]');
  if(notes&&!notes.contains(e.target))notes.open=false;
  if(!stage.contains(e.target)||e.target.closest('button')||e.button!==0)return;
  if(e.pointerType!=='touch'&&e.target.closest('.pin'))return;
  stage.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,lon:offsets[activeEntry],lat:tilts[activeEntry],id:e.pointerId};
});
modal.addEventListener('pointermove',e=>{
  if(modal.dataset.view!=='detail')return;
  if(drag&&drag.id===e.pointerId){
    const unit=Math.min(width*.22,height*.29);
    offsets[activeEntry]=drag.lon+(e.clientX-drag.x)/unit;
    if(e.pointerType!=='touch')tilts[activeEntry]=clamp(drag.lat+(e.clientY-drag.y)/unit,-1.25,1.05);
  }else if(e.pointerType!=='touch'){
    aimX=e.clientX*2/width-1;
    aimY=e.clientY*2/height-1;
  }
});
stage.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dy=e.clientY-drag.y;
  if(e.pointerType==='touch'&&Math.abs(dy)>Math.max(38,Math.abs(e.clientX-drag.x))){
    offsets[activeEntry]=drag.lon;
    goToEntry(activeEntry-Math.sign(dy));
  }
  drag=null;
};
stage.onlostpointercapture=()=>drag=null;
const reflectRim=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
modal.addEventListener('pointermove',e=>{
  if(modal.dataset.view==='detail'||e.pointerType==='touch'||!reflectRim.matches)return;
  const r=modal.getBoundingClientRect();
  // Only the 1px border is exposed. Skip painting while the pointer is in the middle.
  if(Math.min(e.clientX-r.left,r.right-e.clientX,e.clientY-r.top,r.bottom-e.clientY)>190){
    modal.style.removeProperty('--rim-at');
    return;
  }
  modal.style.setProperty('--rim-at',Math.round(e.clientX-r.left)+'px '+Math.round(e.clientY-r.top)+'px');
});
modal.onclick=e=>{
  if(e.target!==modal)return;
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
};
games.slice(0,4).forEach((game,i)=>{
  const b=textElement('button','',main);b.className='body';
  textElement('span',number(i+1)+'　'+game.title,b);
  b.onclick=()=>detail(i);
  planetButtons.push(b);
});

let idleTimer;
function awake(){
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer=setTimeout(()=>document.body.classList.add('idle'),3500);
}
function mode(){
  document.body.classList.toggle('clean',clean);
  $('#mode').textContent=clean?'返回作品集':'纯净模式';
  $('#mode').setAttribute('aria-pressed',clean);
  $('#pause').textContent=paused?'继续运动':'暂停运动';
  awake();
}
function reset(){
  finishOpening();
  yaw=((spin+yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
  targetX=targetY=spin=0;targetZoom=1;
}
const arrival=$('#arrival');
const skip=$('#skip');
const flightDuration=2.45;
const launchInterval=flightDuration*.83;
const openingDuration=launchInterval*(planetButtons.length-1)+flightDuration;
let opening=false;
let elapsed=0;
let stillFrame='';
function finishOpening(){
  opening=false;
  skip.hidden=true;
  arrival.textContent='';
  document.body.classList.remove('opening');
  planetButtons.forEach(button=>button.hidden=false);
  stillFrame='';
}
function startOpening(){
  elapsed=0;
  opening=true;
  paused=false;
  mode();
  document.body.classList.add('opening');
  skip.hidden=false;
  planetButtons.forEach(button=>button.hidden=true);
  function prepareNext(index){
    if(!opening||index>=planetButtons.length)return;
    arrivalDiscs[index]??=makeDisc(index);
    if(window.requestIdleCallback){
      window.requestIdleCallback(()=>prepareNext(index+1),{timeout:900});
    }
  }
  prepareNext(0);
}
skip.onclick=finishOpening;
$('#replay').onclick=startOpening;
$('#pause').onclick=()=>{paused=!paused;mode()};
$('#mode').onclick=()=>{clean=!clean;mode()};
$('#reset').onclick=reset;
if(matchMedia('(pointer:coarse)').matches)$('#hint').textContent='滑动环视　·　轻触星体查看作品';
startOpening();
let touch=null,cursor=null;
function aim(x,y){
  targetX=clamp(x,-1,1)*90*rad;
  targetY=clamp(y,-1,1)*17*rad;
}
addEventListener('pointermove',e=>{
  if(modal.open)return;
  awake();
  if(e.pointerType==='touch'){
    if(touch)aim(touch.x+2*(e.clientX-touch.px)/width,touch.y-2*(e.clientY-touch.py)/height);
  }else{
    cursor={x:e.clientX,y:e.clientY};
    aim(2*e.clientX/width-1,1-2*e.clientY/height);
  }
});
let press=null;
function nearest(x,y){
  let min=23,index=-1;
  screenBodies.forEach((p,i)=>{
    if(p.hidden)return;
    const distance=Math.hypot(p.x-x,p.y-y);
    if(distance<min||distance<p.radius){min=distance;index=i}
  });
  return index;
}
main.onpointerdown=e=>{
  press={x:e.clientX,y:e.clientY,index:nearest(e.clientX,e.clientY)};
  if(e.pointerType==='touch')touch={px:e.clientX,py:e.clientY,x:targetX/(90*rad),y:targetY/(17*rad)};
};
main.addEventListener('click',e=>{
  if(!e.detail||!press)return;
  e.stopPropagation();
  if(Math.hypot(press.x-e.clientX,press.y-e.clientY)<9){
    if(clean){clean=false;mode()}
    else if(press.index>=0&&games[press.index])detail(press.index);
  }
  press=null;
},true);
addEventListener('pointerup',()=>touch=null);
addEventListener('pointercancel',()=>touch=null);
document.documentElement.onpointerleave=()=>{cursor=null;if(!modal.open)aim(0,0)};
main.addEventListener('wheel',e=>{
  targetZoom=clamp(targetZoom*Math.exp(-e.deltaY*.00085),.75,2.3);
},{passive:true});
document.addEventListener('keydown',e=>{
  if(modal.open){
    if(modal.dataset.view==='detail'&&!$('#viewer').open&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
      if(e.key==='Escape'&&$('article details[open]')){
        e.preventDefault();
        $('article details').open=false;
      }
      if(e.target.closest('video'))return;
      const delta={ArrowUp:-1,ArrowDown:1,ArrowRight:1,ArrowLeft:-1,PageDown:1,PageUp:-1,Home:-games.length,End:games.length}[e.key];
      if(delta){e.preventDefault();if(!e.repeat)goToEntry(activeEntry+delta)}
    }
    return;
  }
  if(e.repeat)return;
  if(opening&&e.key==='Escape'){finishOpening();return}
  if(e.key==='Escape'&&clean){clean=false;mode()}
  if(e.key.toLowerCase()==='h')$('#mode').click();
  if(e.key.toLowerCase()==='m'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)listen.click();
  if(e.key.toLowerCase()==='r')reset();
  if(e.code==='Space'&&e.target===document.body){e.preventDefault();$('#pause').click()}
  awake();
});
let last=performance.now(),acc=0,prevWave=-1;
function smooth(t){
  const v=clamp(t,0,1);
  return v*v*(3-2*v);
}
function flyIn(positions){
  const unit=Math.min(width,height);
  positions.forEach((target,i)=>{
    const age=elapsed-i*launchInterval;
    const u=age/flightDuration;
    target.hidden=age<0;
    planetButtons[i].hidden=target.hidden;
    if(age<0||u>=1)return;

    // A continuous perspective retreat with a curved approach to the moving orbit.
    const side=i%2===0?-1:1;
    const near=(1-u)**10;
    const remaining=1-smooth(u**2.5);
    const offset=width*(.295-.19*u)+unit*1.06*near;
    const arc=height*(.15*near-.088*Math.sin(Math.PI*u)+.045*u);
    const x=target.x+(width/2+side*offset-target.x)*remaining;
    const y=target.y+(height/2+arc-target.y)*remaining;
    const radius=unit*(.115-.042*u+.51*near)*remaining;
    positions[i]={...target,x,y,radius,age,blend:smooth((u-.75)/.25)};

    // During the overlap only the departing planet owns the caption.
    if(u<.17&&i>0)return;
    const label=games[i].title;
    if(arrival.textContent!==label)arrival.textContent=label;
    const margin=Math.min(width/2,arrival.offsetWidth/2+10);
    arrival.style.left=clamp(x,margin,width-margin)+'px';
    arrival.style.top=(y+radius+Math.max(18,height*.048))+'px';
    arrival.style.opacity=smooth((u-.17)/.16)*(1-smooth((u-.62)/.2));
  });
}
function animate(now){
  const dt=clamp((now-last)/1000,0,.08);last=now;
  requestAnimationFrame(animate);
  if(modal.open){if(modal.dataset.view==='detail')animateAtlas(now,dt);return}
  if(opening&&!paused){
    elapsed+=dt;
    if(elapsed>=openingDuration)finishOpening();
  }
  if(!paused){
    time+=dt;spin+=dt*3*rad;
    acc+=dt;
    while(acc>=1/120){step(1/120);acc-=1/120}
  }
  const ease=1-Math.exp(-dt*1.67);
  yaw+=(targetX-yaw)*ease;pitch+=(targetY-pitch)*ease;
  zoom+=(targetZoom-zoom)*(1-Math.exp(-dt*6));
  const angle=spin+yaw;
  const c={cy:Math.cos(angle),sy:Math.sin(angle),cx:Math.cos(pitch),sx:Math.sin(pitch),
    f:height*focal*zoom,yaw:angle,pitch};
  // Keep the mouse active while paused, but let an unchanged frame sleep.
  const frame=paused?[angle.toFixed(6),pitch.toFixed(6),zoom.toFixed(6),width,height,!!panorama,gl?.isContextLost()].join('/'):'';
  const redraw=!paused||frame!==stillFrame;
  stillFrame=frame;
  if(redraw)renderSpace(c,time);
  const positions=bodies.map(p=>project(p,c));
  if(opening)flyIn(positions);
  screenBodies=positions;
  if(redraw)positions.map((p,i)=>i).sort((a,b)=>positions[b].depth-positions[a].depth)
    .forEach(i=>{
      const p=positions[i];
      if(!p.hidden&&!p.radius)renderBody(p,i,time,positions);
    });
  if(redraw&&opening)positions.forEach((p,i)=>{
    if(!p.radius)return;
    pen.save();
    pen.globalAlpha=p.blend;
    renderBody(p,i,time,positions);
    pen.restore();
    renderArrival(p,i,p.age);
  });
  const closest=cursor&&!clean?nearest(cursor.x,cursor.y):-1;
  planetButtons.forEach((b,i)=>{
    const p=positions[i];
    b.classList.toggle('near',i===closest);
    if(!redraw)return;
    b.style.transform='translate3d('+(p.x-19)+'px,'+(p.y-19)+'px,0)';
  });
  if(!clean&&!music.paused&&now-prevWave>=1000/30){signal();prevWave=now}
}
requestAnimationFrame(animate);
