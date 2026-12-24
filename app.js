// Reloj del viaje, pestañas, mensajes, carta y taller secreto
{
const $=id=>document.getElementById(id),H=3600e3,KEY='papanoel-viaje',KEYR='papanoel-radio',KEYS='papanoel-leidos';
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const set=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t},pad=n=>String(n).padStart(2,'0');
const hhmm=t=>new Date(t).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}),nf=new Intl.NumberFormat('es-ES',{useGrouping:'always'});

// ---- Configuración. Por defecto llega el 25 de diciembre a las 00:00 en España (23:00 UTC del 24)
const christmas=()=>Date.UTC(new Date().getFullYear(),11,24,23);
const clean=d=>{
  const arrival=Number.isFinite(d?.arrival)?d.arrival:christmas(),ok=Number.isFinite(d?.anchorAt)&&Number.isFinite(d?.anchorP);
  let message=typeof d?.message==='string'?d.message.trim():'';if(/^Queridas niñas:\s+Ya he pasado por vuestra casa/.test(message))message='';
  return{arrival,anchorAt:ok?d.anchorAt:arrival-TRIP*H,anchorP:ok?d.anchorP:0,place:typeof d?.place==='string'?d.place:'Vigo',kids:Array.isArray(d?.kids)?d.kids.filter(k=>typeof k==='string'&&k.trim()).slice(0,6):[],message};
};
let cfg=clean(load(KEY)),demo=null,ref=null,radioRef=null,shared=false,extra=load(KEYR)||[],read=new Set(load(KEYS)||[]);
const live=()=>demo||cfg,joinN=a=>a.length>1?a.slice(0,-1).join(', ')+' y '+a.at(-1):a[0]||'niñas';
// «Ana e Inés», no «y Inés»
const all=()=>joinN(live().kids).replace(/ y (?=h?i(?!e))/i,' e ');
const say=t=>{const k=live().kids;return t.replaceAll('{N}',all()).replaceAll('{A}',k[0]||'Pequeña').replaceAll('{B}',k[1]||k[0]||'Peque')};
const letterText=()=>say(live().message||MESSAGE);
const progress=(c,t)=>t>=c.arrival?1:Math.max(0,Math.min(1,c.anchorP+(1-c.anchorP)*(t-c.anchorAt)/(c.arrival-c.anchorAt)));
const angle=(a,b)=>{const r=Math.PI/180,[x,y]=a,[u,v]=b;return Math.acos(Math.min(1,Math.sin(y*r)*Math.sin(v*r)+Math.cos(y*r)*Math.cos(v*r)*Math.cos((x-u)*r)))};
function where(p){
  const h=TRIP*(1-p);let i=STOPS.findIndex(s=>s.h<=h);if(i<1)i=1;
  const a=STOPS[i-1],b=STOPS[i],f=(a.h-h)/(a.h-b.h),fly=Math.max(0,(f-.25)/.75),e=fly*fly*(3-2*fly);
  const home=STOPS.at(-1).at,km=((1-e)*angle(a.at,home)+e*angle(b.at,home))*6371;
  return{h,p,i,a,b,e,flying:fly>0,km};
}

// ---- Escena 3D (si el móvil no puede, el resto sigue funcionando)
let scene=null;try{scene=crearEscena($('map'),STOPS,STOPS.at(-1).at)}catch(e){console.warn('Sin 3D:',e);$('view').hidden=true}
$('view').onclick=()=>{set('view',scene.toggle()?'Ver el planeta':'Seguir al trineo');$('bubble').hidden=true};
$('plus').onclick=()=>scene?.zoom(.7);$('minus').onclick=()=>scene?.zoom(1/.7);
let bubT;function bubble(a,b){$('bubble').hidden=true;void $('bubble').offsetWidth;const[x,y]=$('bubble').children;x.textContent=a;y.textContent=b;$('bubble').hidden=false;clearTimeout(bubT);bubT=setTimeout(()=>$('bubble').hidden=true,8000)}
$('bubble').onclick=()=>$('bubble').hidden=true;
let taps=0;if(scene)scene.onTap=i=>{
  if(i>=0){const q=STOPS[i],s=where(progress(live(),Date.now())),nm=q.name[0].toUpperCase()+q.name.slice(1);return bubble(i===STOPS.length-1?'Vuestra casa':nm,i<s.i?`${q.hi}. ${q.fact}`:i===STOPS.length-1?'¡Aquí os espera Papá Noel esta noche!':'Papá Noel aún no ha pasado por aquí. ¡Estad atentas!')}
  bells(4);const ids=Object.keys(clips).filter(k=>/^toque/.test(k)),id=ids[taps++%ids.length];if(id)clip(id);bubble('Papá Noel',id?clips[id]:'¡Ho, ho, ho!');
};

// ---- Sonido: cajita de música con villancicos populares
let ac=null;const wake=()=>{ac??=new(window.AudioContext||window.webkitAudioContext)();return ac.resume()};
function note(f,dur=.5,when=0,vol=.08){
  if(!ac||ac.state!=='running')return;const t=ac.currentTime+when;
  for(const[m,v]of[[1,1],[3,.22],[6.2,.07]]){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f*m;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol*v,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+dur+.05)}
}
const bells=n=>{for(let i=0;i<n;i++)for(const f of[2637,3520])note(f,.2,i*.25,.03)};
const P={C:523.25,D:587.33,E:659.25,F:698.46,G:783.99,A:880,B:987.77,c:1046.5,d:1174.66,e:1318.5,f:1396.9,g:392};
const SONGS=[
  [.27,'E1E1E2E1E1E2E1G1C1.5D.5E4F1F1F1.5F.5F1E1E1E1E1D1D1E1D2G2E1E1E2E1E1E2E1G1C1.5D.5E4F1F1F1.5F.5F1E1E1E1G1G1F1D1C4'],
  [.42,'G1.5A.5G1E3G1.5A.5G1E3d2d1B3c2c1G3A2A1c1.5B.5A1G1.5A.5G1E3A2A1c1.5B.5A1G1.5A.5G1E3d2d1f1.5d.5B1c3e3c1G1E1G1.5F.5D1C6']];
let playing=0,song=0;
function playSong(){const[beat,s]=SONGS[song++%2];let t=.1;for(const[,n,l]of s.matchAll(/([A-Gc-g])([\d.]+)/g)){const d=+l*beat;note(P[n],Math.max(.6,d*1.6),t,.06);note(P[n]/2,.9,t,.018);t+=d}playing=setTimeout(playSong,(t+2)*1000)}
$('music').onclick=async()=>{
  if(playing){clearTimeout(playing);playing=0;ac.close();ac=null;wake().catch(()=>{})}else{try{await wake()}catch{return}playSong()}
  set('music',playing?'Quitar música':'Poner música');$('music').setAttribute('aria-pressed',!!playing);
};
document.addEventListener('pointerdown',()=>{try{wake().catch(()=>{})}catch{}},{once:true});
// Voz de Papá Noel: grabaciones de la carpeta voz/, buscadas por el texto exacto que dicen
let clips={},urls={},player=new Audio(),onEnd=null;
const setClips=j=>{clips=j;radioKey='';if(tab==='radio')drawRadio(true)};
fetch('voz/voces.json').then(r=>r.ok&&r.json()).then(j=>j&&setClips(j)).catch(()=>{});
const clipOf=t=>Object.keys(clips).find(k=>clips[k]===t);
function hush(){player.pause();onEnd?.();onEnd=null}
function clip(id,end){if(!clips[id])return false;hush();onEnd=end||null;player.src=urls[id]||`voz/${id}.mp3`;player.play().catch(()=>{onEnd?.();onEnd=null});return true}
player.onended=()=>{onEnd?.();onEnd=null};
// Botón que lee un texto y se convierte en «Parar» mientras suena; se oculta si no hay grabación
function reader(b,text){const id=clipOf(text);b.hidden=!id;b.textContent='Escuchar a Papá Noel';let on=false;b.onclick=()=>{if(on)return hush();on=clip(id,()=>{on=false;b.textContent='Escuchar a Papá Noel'});if(on)b.textContent='Parar'}}

// ---- Pestañas
let tab='scene';const games=window.crearJuegos?.($('play'),{nombres:()=>live().kids,nota:note});
if(!games)document.querySelector('[data-t=play]').hidden=true;
function go(t){
  if(tab==='play'&&t!=='play')games?.stop();if(tab==='radio'&&t!=='radio')hush();tab=t;
  for(const s of['trip','radio','play'])$(s).hidden=s!==t;for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.dataset.t===t);
  document.querySelector('header').hidden=$('moon').hidden=t!=='scene';
  if(t==='play')games?.start();
  if(t==='trip'){tripKey='';drawTrip(where(progress(live(),Date.now())));$('stops').querySelector('.now,.next')?.scrollIntoView({block:'center'})}
  if(t==='radio'){$('toast').hidden=true;drawRadio(true)}
}
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.t)};

// ---- Álbum de paradas
const COL=['#d3222b','#2c8aa0','#3aa865','#d98a1c','#c24b86'],NS='http://www.w3.org/2000/svg';
const svg=(tag,at,txt)=>{const e=document.createElementNS(NS,tag);for(const k in at)e.setAttribute(k,at[k]);if(txt)e.textContent=txt;return e};
function stamp(s,i,done){
  const c=done?COL[i%5]:'#3b5966',g=svg('svg',{viewBox:'0 0 80 80','aria-hidden':'true'});let d='';for(let k=0;k<20;k++){const a=k*Math.PI/10;g.append(svg('circle',{cx:40+Math.cos(a)*35,cy:40+Math.sin(a)*35,r:5,fill:done?'#fbf5e6':'#17323f'}))}
  g.append(svg('circle',{cx:40,cy:40,r:35,fill:done?'#fbf5e6':'#17323f'}),svg('circle',{cx:40,cy:40,r:30,fill:'none',stroke:c,'stroke-width':2.5,'stroke-dasharray':done?'none':'4 5'}));
  g.append(svg('use',{href:'#i-gift',x:0,y:0,transform:'translate(40 36) scale(.95)',fill:c,opacity:done?1:.4}));
  g.append(svg('text',{x:40,y:62,'text-anchor':'middle','font-size':9.5,'font-weight':800,fill:done?c:'#8fb0bb'},done?'VISTO':'PRONTO'));return g;
}
let tripKey='';
function drawTrip(s){
  const arrived=s.p>=1,key=[s.i,s.flying,arrived].join();if(key===tripKey)return;tripKey=key;
  $('stops').replaceChildren(...STOPS.map((q,i)=>{
    const now=!arrived&&!s.flying&&i===s.i-1||arrived&&i===STOPS.length-1,next=!arrived&&s.flying&&i===s.i,done=arrived||i<s.i,li=el('li',now?'now':next?'next':done?'':'far'),t=el('div','txt');
    t.append(el('h3','',q.name.replace(/^el /,'').replace(/^las i/,'I')));if(now||next)t.append(el('p','hi',now?(arrived?'¡Aquí está!':'Está aquí ahora'):'Va volando hacia aquí'));else if(done)t.append(el('p','hi',q.hi));
    t.append(el('p','',done||next?q.fact:'Cuando pase por aquí, se descubre el secreto de esta parada.'));li.append(stamp(q,i,done),t);return li}));
}

// ---- Mensajes: los del viaje y los que mandan los padres
let radioKey='',lastIds=null,toastT;
// Hora a la que el trineo pasó por un punto. Antes del último cambio de hora se supone un viaje a ritmo constante desde la salida
const timeAt=h=>{const c=live(),p=1-h/TRIP;if(p>=c.anchorP)return c.anchorAt+(p-c.anchorP)/(1-c.anchorP)*(c.arrival-c.anchorAt);const start=Math.min(christmas()-TRIP*H,c.anchorAt-H);return start+p/c.anchorP*(c.anchorAt-start)};
const ago=t=>{const m=Math.floor((Date.now()-t)/60e3);return m<1?'ahora mismo':m<60?`hace ${m} min`:m<1440?`hace ${Math.floor(m/60)} h${m%60?` y ${m%60} min`:''}`:'hace '+(m<2880?'un día':Math.floor(m/1440)+' días')};
const SKY={
  nieve:[['path',{d:'M7 15a5 5 0 0 1 1-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8Z',fill:'#8fb3c4'}],...[8,14,20].map((x,i)=>['circle',{cx:x,cy:i%2?25:20,r:2.2,fill:'#4d9cc0'}])],
  sol:[['circle',{cx:14,cy:14,r:6.5,fill:'#f2a51e'}],['path',{d:'M14 1v4M14 23v4M1 14h4M23 14h4M5 5l3 3M20 20l3 3M5 23l3-3M20 8l3-3',stroke:'#f2a51e','stroke-width':2.5,'stroke-linecap':'round'}]],
  luna:[['path',{d:'M18 3a11 11 0 1 0 7 15A9 9 0 0 1 18 3Z',fill:'#5b6fb5'}],['path',{d:'m23 4 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z',fill:'#e0a526'}]],
  nube:[['path',{d:'M7 21a5 5 0 0 1 1-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8Z',fill:'#8fa9b5'}]],
  viento:[['path',{d:'M2 10h15a3.500 3.500 0 1 0-3-5M2 15h21a3.500 3.500 0 1 1-3 5M2 20h10',stroke:'#4d8fa8','stroke-width':2.6,'stroke-linecap':'round',fill:'none'}]],
  niebla:[['path',{d:'M3 8h17M7 13h18M3 18h15M9 23h14',stroke:'#8fa9b5','stroke-width':2.8,'stroke-linecap':'round'}]]};
function drawRadio(open){
  const h=where(progress(live(),Date.now())).h,trip=RADIO.filter(m=>m.h>=h),n=trip.length;
  // Un mensaje de los padres se coloca tras los del viaje que ya habían llegado
  const list=trip.map((m,i)=>({id:m.id,text:say(m.text),o:i+1,t:timeAt(m.h),place:m.place,sky:m.sky,icon:m.icon})).concat(extra.map(m=>({id:'x'+m.t,text:m.text,t:m.t,o:(Number.isFinite(m.n)?m.n:n)+.5+(m.t%1e9)/1e10}))).sort((a,b)=>b.o-a.o);
  const ids=list.map(m=>m.id),fresh=ids.filter(i=>!read.has(i));
  if(lastIds===null){if(!read.size)ids.slice(1).forEach(i=>read.add(i))}
  else if(ids.some(i=>!lastIds.has(i))&&!demo&&tab!=='radio'&&Date.now()<live().arrival){$('toast').hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').hidden=true,12000);bells(5);try{navigator.vibrate?.(200)}catch{}}
  lastIds=new Set(ids);
  const key=ids.join()+all()+live().anchorAt;
  if((open||tab==='radio')&&(open||key!==radioKey)){
    radioKey=key;$('msgs').replaceChildren(...list.map(m=>{const a=el('article',read.has(m.id)?'':'new'),f=svg('svg',{class:'face',viewBox:'0 0 100 100','aria-hidden':'true'});f.append(svg('use',{href:'#face'}));const b=el('div','say'),w=el('div','when'),c=el('span','clk',hhmm(m.t)),g=el('span','ago');g.dataset.t=m.t;w.append(c,g);b.append(w);
      if(m.place){const l=el('div','sky');if(SKY[m.icon]){const i=svg('svg',{viewBox:'0 0 28 28','aria-hidden':'true'});for(const[tag,at]of SKY[m.icon])i.append(svg(tag,at));l.append(i)}l.append(el('span','',m.place+(m.sky?', '+m.sky:'')));b.append(l)}
      b.append(el('p','',m.text));const s=el('button');s.type='button';reader(s,m.text);b.append(s);a.append(f,b);return a}));
    if(!list.length)$('msgs').append(el('p','','Papá Noel aún está cargando el trineo. En cuanto despegue, os escribirá aquí.'));
    ids.forEach(i=>read.add(i));store(KEYS,[...read]);
  }
  if(tab==='radio')for(const g of $('msgs').querySelectorAll('.ago')){const x=ago(+g.dataset.t);if(g.textContent!==x)g.textContent=x}
  const left=ids.filter(i=>!read.has(i)).length;$('badge').hidden=!left;set('badge',String(left||''));
}
$('toast').onclick=()=>go('radio');

// ---- Textos y reloj
let wasIn=null,seen=false,letterT;
function words(s,t){
  const c=live(),arrived=t>=c.arrival,left=Math.max(0,Math.ceil((c.arrival-t)/1000)),names=c.kids.length?all():'';
  set('title',arrived?(names?`¡${names}, ya estoy aquí!`:'¡Papá Noel ya está aquí!'):left<=25?'¡Mirad! ¡Está llegando a Vigo!':names?`¡${names}, Papá Noel ya viene!`:'¡Papá Noel ya viene hacia Vigo!');
  set('now',arrived?'El trineo ha aterrizado en '+(c.place||'Vigo'):left<=25?'Preparando el aterrizaje…':s.p<=0?'Preparando el trineo en el Polo Norte':s.flying?'Volando hacia '+s.b.name:'Repartiendo regalos en '+s.a.name);
  $('clock').hidden=arrived;set('ch',pad(Math.floor(left/3600)));set('cm',pad(Math.floor(left/60)%60));set('cs',pad(left%60));
  set('facts',arrived?'¡Hay una carta para vosotras!':left<=25?'':`Faltan ${nf.format(Math.round(s.km))} km`);
  const big=!arrived&&left<=10?String(left):'';$('final').hidden=!big;
  if(big&&$('final').textContent!==big){$('final').textContent=big;$('final').classList.remove('go');void $('final').offsetWidth;$('final').classList.add('go');note(left>3?523.25:783.99,.9,0,.12)}
  $('open').hidden=!arrived;$('tools').hidden=arrived;$('view').hidden=!scene||left<=25;$('zoom').hidden=!scene||left<=25;if(left<=25)$('bubble').hidden=true;
  if(!arrived&&left<=25&&tab!=='scene')go('scene');
  if(arrived&&!seen){
    seen=true;const now=wasIn===false;if(now){go('scene');bells(16);clip('llegada');[523.25,659.25,783.99,1046.5].forEach((f,i)=>note(f,1.8,i*.14,.09));try{navigator.vibrate?.([200,100,200,100,400])}catch{}}
    clearTimeout(letterT);letterT=setTimeout(()=>{if(Date.now()>=live().arrival&&$('panel').hidden)showLetter()},now?11000:3500);
  }
  if(!arrived){seen=false;$('letter').hidden=true}
  wasIn=arrived;
}
const page=document.querySelector('#letter article');
function showLetter(){set('text',letterText());reader($('readit'),letterText());page.hidden=true;$('envelope').hidden=false;$('letter').hidden=false;$('envelope').focus({preventScroll:true})}
$('envelope').onclick=()=>{$('envelope').hidden=true;page.hidden=false;$('letter').scrollTop=0;[783.99,987.77,1174.66,1567.98].forEach((f,i)=>note(f,1.4,i*.1))};
$('open').onclick=()=>{go('scene');showLetter()};
$('close').onclick=()=>{hush();$('letter').hidden=true;if(demo){demo=null;wasIn=null;openPanel()}};

let last=performance.now(),tick=0;
function frame(n){
  requestAnimationFrame(frame);const dt=Math.min(.1,(n-last)/1000);if(dt<.028)return;last=n;
  const t=Date.now(),s=where(progress(live(),t));
  if(tab==='scene'&&$('panel').hidden&&scene){try{scene.frame(s,(live().arrival-t)/1000,dt)}catch(e){console.warn(e);scene=null}}
  words(s,t);if(n-tick>1000){tick=n;if(tab==='trip')drawTrip(s);drawRadio()}
}

// ---- Taller secreto: mantener pulsada la luna 3 segundos
const local=t=>{const d=new Date(t);return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`};
const status=()=>set('status',shared?'Lo que guardes llega también a los otros dispositivos.':'Sin conexión compartida: los cambios solo valen en este móvil.');
const F=['arrival','kids','place','message','live'];
function openPanel(){$('arrival').value=local(cfg.arrival);$('kids').value=cfg.kids.join(', ');$('place').value=cfg.place;$('message').value=letterText();status();$('letter').hidden=true;$('panel').hidden=false}
let hold;const moon=$('moon');
moon.onpointerdown=()=>{hold=setTimeout(openPanel,3000)};moon.onpointerup=moon.onpointerleave=moon.onpointercancel=()=>clearTimeout(hold);moon.oncontextmenu=e=>e.preventDefault();
$('exit').onclick=()=>$('panel').hidden=true;
$('quick').onclick=e=>{const m=+e.target.dataset.m,t=new Date($('arrival').value).getTime();if(m&&t)$('arrival').value=local(t+m*60e3)};
const fields=()=>{const m=$('message').value.trim(),kids=$('kids').value.split(',').map(k=>k.trim()).filter(Boolean);return{place:$('place').value.trim(),kids,message:m===say(MESSAGE).trim()?'':m}};
async function save(arrival){
  const t=Date.now(),next={arrival,...fields()};
  // Al cambiar la hora, el trineo sigue desde donde está y ajusta la velocidad
  if(Math.floor(arrival/60e3)===Math.floor(cfg.arrival/60e3)){next.arrival=cfg.arrival;next.anchorAt=cfg.anchorAt;next.anchorP=cfg.anchorP}
  else{let p=progress(cfg,t);if(p>=1)p=1-.5/TRIP;if(p>0&&arrival>t){next.anchorAt=t;next.anchorP=p}}
  const c=clean(next);set('status','Guardando…');
  try{if(ref)await ref.set(c)}catch(e){set('status','No se ha podido guardar. Comprueba la conexión y prueba otra vez.');$('panel').scrollTop=0;return false}
  cfg=c;demo=null;store(KEY,c);games?.refresh?.();$('arrival').value=local(c.arrival);$('message').value=letterText();
  set('status',`Guardado: llega a las ${hhmm(c.arrival)}${shared?' en todos los dispositivos.':' (solo en este móvil).'}`);$('panel').scrollTop=0;return true;
}
$('form').onsubmit=e=>{e.preventDefault();const t=new Date($('arrival').value).getTime();if(t)save(t)};
$('soon').onclick=async()=>{if(await save(Date.now()+60e3))$('panel').hidden=true};
$('demo').onclick=()=>{const t=Date.now();demo={...cfg,...fields(),arrival:t+45e3,anchorAt:t,anchorP:1-.12/TRIP};wasIn=false;seen=false;$('panel').hidden=true;go('scene')};
$('send').onclick=async()=>{
  const text=$('live').value.trim();if(!text)return;const t=Date.now(),n=RADIO.filter(m=>m.h>=where(progress(cfg,t)).h).length,items=[...extra,{t,n,text}].slice(-20);
  try{if(radioRef)await radioRef.set({items})}catch{set('status','No se ha podido mandar. Prueba otra vez.');$('panel').scrollTop=0;return}
  extra=items;store(KEYR,items);$('live').value='';set('status',shared?'Mensaje mandado a todos los dispositivos.':'Mensaje mandado (solo en este móvil).');$('panel').scrollTop=0;
};

// ---- Datos compartidos entre dispositivos
const applyCfg=d=>{cfg=clean(d);store(KEY,cfg);games?.refresh?.();if(!$('panel').hidden&&/^Sin/.test($('status').textContent))status()};
const applyRadio=i=>{if(Array.isArray(i)){extra=i.filter(m=>m&&typeof m.text==='string'&&Number.isFinite(m.t));store(KEYR,extra)}};
// a) Como artefacto de Claude: su base de datos
(async()=>{try{
  const db=await window.claude?.use?.('db');if(!db)return;const a=db.doc('config/viaje'),b=db.doc('config/radio');
  a.onSnapshot(s=>{ref=a;shared=true;if(s.exists)applyCfg(s.data())},()=>{shared=false});
  b.onSnapshot(s=>{radioRef=b;applyRadio(s.exists?s.data().items:null)},()=>{});
}catch{}})();
// b) En una web pública: privado.js descifra los nombres y las voces con la clave del enlace, y lleva los cambios cifrados
window.abrirPrivado?.({
  datos(d){if(!load(KEY)?.kids?.length)applyCfg({...cfg,...d.cfg});setClips(d.clips)},
  voz(id,url){urls[id]=url},
  viaje:applyCfg,
  hora:v=>applyCfg({...cfg,...v}),
  mensaje(m){if(!extra.some(x=>x.t===m.t))applyRadio([...extra,m].slice(-20))},
  estado(ok){shared=ok;if(!$('panel').hidden&&/^(Sin|Lo que)/.test($('status').textContent))status()}
}).then(p=>{if(!p)return;ref={set:p.viaje};radioRef={set:d=>p.mensaje(d.items.at(-1))}}).catch(e=>console.warn('Privado:',e));
// Pantalla completa, sin la barra del navegador
const root=document.documentElement,full=$('full');full.hidden=!!window.claude||!root.requestFullscreen||matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches;
full.onclick=()=>document.fullscreenElement?document.exitFullscreen():root.requestFullscreen({navigationUI:'hide'}).catch(()=>{full.hidden=true});
document.addEventListener('fullscreenchange',()=>set('full',document.fullscreenElement?'Salir de pantalla completa':'Pantalla completa'));
// Mantener la pantalla encendida, si el navegador lo permite
const awake=()=>{if(document.visibilityState==='visible')navigator.wakeLock?.request('screen').catch(()=>{})};
awake();document.addEventListener('visibilitychange',awake);document.addEventListener('pointerdown',awake,{once:true});
// Conservar el formulario si la página se actualiza
const hot=window.claude?.hot;hot?.snapshot?.(()=>$('panel').hidden?{}:{f:F.map(i=>$(i).value)});
hot?.ready?.(d=>{if(d?.f){openPanel();F.forEach((i,n)=>$(i).value=d.f[n]??'')}});
requestAnimationFrame(frame);
}
