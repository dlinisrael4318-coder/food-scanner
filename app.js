{
const $=id=>document.getElementById(id),{foods,names,ui,tags}=DATA,K=foods.length,byId=Object.fromEntries(foods.map(f=>[f.id,f]));
const LANGS={ru:'Русский',en:'English',uk:'Українська',es:'Español',de:'Deutsch',fr:'Français',he:'עברית',ar:'العربية'};
const LEVEL=s=>s>=9?['great','#17693a','#fff']:s>=7?['good','#3f7d20','#fff']:s>=5?['ok','#ffd23f','#1d1a08']:s>=3?['bad','#e8590c','#1b0a00']:['awful','#b3172b','#fff'];
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const own=(navigator.languages||[]).map(l=>l.slice(0,2).replace('iw','he')).find(l=>LANGS[l]);
let lang=LANGS[store.get('lang')]?store.get('lang'):own||'en';
// mode: start | live | frozen | photo;  shown: food id on the card;  manual: picked by the person
let mode='start',shown=null,manual=false,alts=[],avg=null,stream=null,busy=false,seq=0,modelState='loading',progress=0,err='',lastTick=0,sawNothing=false;
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};

function chip(id,score){
  const b=el('button',{type:'button',onclick:()=>pick(id)},names[lang][id]);
  if(score)b.append(el('b',{},String(byId[id].s)));
  return b;
}
function pick(id){shown=id;manual=true;if(mode=='live')freeze();render();$('body').scrollTop=0}

function bar(){$('bar').style.visibility=modelState=='loading'?'':'hidden';$('bar').firstChild.style.width=progress*100+'%'}
function render(){
  const t=ui[lang],T=tags[lang],f=shown&&byId[shown],root=document.documentElement;
  root.lang=lang;root.dir=lang=='he'||lang=='ar'?'rtl':'ltr';document.title=t.app;
  $('lang').setAttribute('aria-label',t.lang);$('aboutBtn').textContent=t.about;
  $('freeze').textContent=mode=='photo'?t.back:mode=='frozen'?t.resume:t.freeze;$('photo2').textContent=t.photo;
  $('tools').hidden=mode=='start';$('art').style.display=mode=='start'?'':'none';$('frame').hidden=mode=='photo';
  const[key,bg,fg]=f?LEVEL(f.s):[null,'#12372a','#fff'];
  $('head').style.setProperty('--v',bg);$('head').style.setProperty('--vi',fg);
  $('frame').style.setProperty('--c',f?`color-mix(in srgb,${bg} 65%,white)`:'#fff');
  $('score').hidden=!f;if(f)$('score').replaceChildren(String(f.s),el('small',{},'/10'));
  $('name').textContent=f?names[lang][f.id]:mode=='start'?t.app:modelState=='loading'?`${t.loading} ${Math.round(progress*100)}%`:mode=='photo'&&busy?t.looking:t.point;
  $('verdict').textContent=f?t[key]:mode=='start'?t.point:'';
  bar();
  const B=$('body');B.replaceChildren();
  if(err||modelState=='error')B.append(el('div',{className:'note err'},modelState=='error'?t.noModel:t[err]));
  if(mode=='start'){
    B.append(el('div',{className:'big'},el('button',{type:'button',id:'start',onclick:start},t.start),el('button',{type:'button',onclick:()=>$('file').click()},t.photo)));
  }
  if(!f){B.append(el('p',{},t.privacy));return}
  const list=(h,xs,d,c)=>el('div',{className:c},el('h2',{},h),el('ul',{},...xs.map(x=>el('li',{},d[x]))));
  const cols=el('div',{className:'cols'});
  if(f.g.length)cols.append(list(t.pros,f.g,T.g,'g'));
  if(f.b.length)cols.append(list(t.cons,f.b,T.b,'b'));
  B.append(cols,el('h2',{},t.tip),el('p',{},T.t[f.t]));
  if(f.w.length)B.append(el('h2',{},t.swap),el('div',{className:'chips'},...f.w.map(i=>chip(i,true))));
  if(f.m)B.append(el('div',{className:'note'},el('b',{},t.guide),T.m[f.m]));
  const o=alts.filter(i=>i!=f.id);
  if(o.length)B.append(el('h2',{},t.other),el('div',{className:'chips'},...o.map(i=>chip(i))));
}

/* recognition */
const c1=el('canvas',{width:448,height:448}),c2=el('canvas',{width:224,height:224}),x1=c1.getContext('2d'),x2=c2.getContext('2d',{willReadFrequently:true});
x1.imageSmoothingQuality=x2.imageSmoothingQuality='high';
let worker;
function shot(src,w,h){
  const s=Math.min(w,h);
  x1.fillStyle='#fff';x1.fillRect(0,0,448,448);x1.drawImage(src,(w-s)/2,(h-s)/2,s,s,0,0,448,448);x2.drawImage(c1,0,0,224,224);
  const d=x2.getImageData(0,0,224,224).data;busy=true;worker?.postMessage({id:++seq,rgba:d},[d.buffer]);
}
function result(p){
  if(manual||mode=='start')return;
  avg=avg&&mode!='photo'?avg.map((v,i)=>v*.45+p[i]*.55):p; // smooth over frames so the card does not flicker
  let none=0;for(let i=K;i<avg.length;i++)none+=avg[i];
  const order=[...foods.keys()].sort((a,b)=>avg[b]-avg[a]),top=order[0],cur=foods.findIndex(f=>f.id==shown),before=shown+alts.join();
  if(none>.5||avg[top]<.22){
    if(none>.5||sawNothing||mode=='photo'){shown=null;alts=[]}
    sawNothing=true;
  }else{
    sawNothing=false;if(cur<0||avg[top]>avg[cur]+.08)shown=foods[top].id;
    alts=order.slice(0,5).filter(i=>avg[i]>.01).map(i=>foods[i].id);
  }
  if(before!=shown+alts.join()||mode=='photo')render();
}
function boot(){
  worker=new Worker('worker.js');
  worker.onerror=()=>{modelState='error';render()};
  worker.onmessage=({data:m})=>{
    if('progress'in m){progress=m.progress;bar();if(!shown&&mode!='start')$('name').textContent=`${ui[lang].loading} ${Math.round(progress*100)}%`;return}
    if(m.error){console.error(m.error);modelState='error';render();return}
    if(m.ready){modelState='ready';render();return}
    if(m.id!=seq)return;
    busy=false;
    if(m.fail){console.error(m.fail);return}
    document.documentElement.dataset.ms=Math.round(m.ms);result(m.p);
  };
}
function loop(now){
  const v=$('video');
  if(mode=='live'&&modelState=='ready'&&!busy&&now-lastTick>250&&v.readyState>=2){lastTick=now;shot(v,v.videoWidth,v.videoHeight)}
  requestAnimationFrame(loop);
}

/* camera and photos */
const stop=()=>{stream?.getTracks().forEach(t=>t.stop());stream=null};
function fresh(){shown=null;manual=false;alts=[];avg=null;seq++;busy=false;sawNothing=false}
async function start(){
  err='';const v=$('video');
  try{
    stop();stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}});
    v.srcObject=stream;await v.play();fresh();mode='live';v.hidden=false;$('pic').hidden=true;
  }catch(e){console.warn(e);stop();err='noCam';mode='start';fresh();v.hidden=true;$('pic').hidden=true}
  render();
}
function freeze(){mode='frozen';$('video').pause()}
function photo(file){
  const p=$('pic'),u=URL.createObjectURL(file);
  p.onload=()=>{stop();fresh();err='';mode='photo';$('video').hidden=true;p.hidden=false;busy=true;render();shot(p,p.naturalWidth,p.naturalHeight);URL.revokeObjectURL(u)};
  p.onerror=()=>URL.revokeObjectURL(u);p.src=u;
}
$('freeze').onclick=()=>{if(mode=='live'){freeze();render()}else start()};
$('photo2').onclick=()=>$('file').click();
$('file').onchange=e=>{const f=e.target.files[0];if(f)photo(f);e.target.value=''};
document.addEventListener('visibilitychange',()=>{if(mode=='live')document.hidden?stop():start()});

for(const[k,v]of Object.entries(LANGS))$('lang').append(el('option',{value:k},v));
$('lang').value=lang;
$('lang').onchange=e=>{lang=e.target.value;store.set('lang',lang);render()};
$('aboutBtn').onclick=()=>{
  const t=ui[lang],d=$('about'),[a,b]=d.querySelectorAll('p'),c=d.querySelector('button');
  d.querySelector('h2').textContent=t.about;a.textContent=t.aboutText;b.textContent=t.privacy;c.textContent=t.close;c.onclick=()=>d.close();d.showModal();
};

(async()=>{
  render();
  // The service worker adds isolation headers (several CPU threads); they need one reload on the first visit.
  if('serviceWorker'in navigator&&!window.crossOriginIsolated){
    let tried;try{tried=sessionStorage.getItem('iso');sessionStorage.setItem('iso','1')}catch{tried=1}
    if(!tried)try{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;location.reload();return}catch(e){console.warn(e)}
  }
  boot();requestAnimationFrame(loop);
})();
}
