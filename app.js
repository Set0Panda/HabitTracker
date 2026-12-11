const KEY="habitjournal.v3";
const DEF_HABITS=[
 {id:"cold",name:"Cold exp",red:0},{id:"ex",name:"Exercise",red:0},{id:"jour",name:"Journal",red:0},
 {id:"alone",name:"Alone time",red:0},{id:"soc",name:"Socials (waking)",red:0},{id:"str",name:"Stretching",red:0},
 {id:"read",name:"Read 5+",red:0},{id:"spk",name:"Speak to stranger",red:0},
 {id:"cof",name:"Coffee",red:1},{id:"sau",name:"Sauna",red:1},{id:"med",name:"Meditation",red:1}];
const freshState=()=>({habits:structuredClone(DEF_HABITS),mantras:{},days:{},_t:0});
let S=load();
let view="today", cur=new Date(), sel=new Date();
cur.setDate(1);
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const dk=(y,m,d)=>`${y}-${pad(m+1)}-${pad(d)}`;
const dkDate=d=>dk(d.getFullYear(),d.getMonth(),d.getDate());
const MONTHS=["JANUARY","FEBRUARY","MARCH","APRIL","MAY","JUNE","JULY","AUGUST","SEPTEMBER","OCTOBER","NOVEMBER","DECEMBER"];
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.habits)return s}catch(e){}return freshState()}
function cache(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const peek=k=>S.days[k];
const day=k=>S.days[k]||(S.days[k]={w:"",h:{},s:"",sc:"",m:"",_t:0});

// ================= sync (Supabase) =================
const CFG=window.HT_CONFIG||{};
let sb=null,user=null,chan=null,flushing=false,authErr="";
let dirty=[];try{dirty=JSON.parse(localStorage.getItem(KEY+".dirty")||"[]")}catch(e){}
const saveDirty=()=>{try{localStorage.setItem(KEY+".dirty",JSON.stringify(dirty))}catch(e){}};
const cloudConfigured=!!(CFG.SUPABASE_URL&&CFG.SUPABASE_ANON_KEY&&window.supabase);
function setSync(t){$("sync").textContent=t}
function status(){
  if(!cloudConfigured)return setSync("● local only");
  if(!user)return setSync("○ sign in to sync");
  if(!navigator.onLine)return setSync("◌ offline");
  setSync(dirty.length?"↻ syncing…":"☁ synced");
}
function markDirty(k){if(!dirty.includes(k)){dirty.push(k);saveDirty()}clearTimeout(markDirty.t);markDirty.t=setTimeout(flush,400);status()}
function pushDay(k){S.days[k]._t=Date.now();cache();markDirty(k)}
function pushConfig(){S._t=Date.now();cache();markDirty("cfg")}
async function flush(){
  if(!sb||!user||flushing||!navigator.onLine||!dirty.length)return;
  flushing=true;
  try{
    const keys=[...dirty];
    const rows=keys.filter(k=>k!=="cfg"&&S.days[k]).map(k=>({user_id:user.id,day:k,data:S.days[k],updated_at:new Date().toISOString()}));
    if(rows.length){
      const r=await sb.from("journal_days").upsert(rows);
      if(r.error){
        // one bad row (e.g. over the size limit) must not block the rest: retry one by one
        let failed=false;
        for(const row of rows){
          const x=await sb.from("journal_days").upsert(row);
          if(x.error){if(x.error.code==="23514"){dirty=dirty.filter(k=>k!==row.day);saveDirty();toast("A day was too large to sync and was skipped")}else failed=true}
        }
        if(failed)throw r.error;
      }
    }
    if(keys.includes("cfg")){const r=await sb.from("journal_config").upsert({user_id:user.id,habits:S.habits,mantras:{...S.mantras,_t:S._t},updated_at:new Date().toISOString()});if(r.error)throw r.error}
    dirty=dirty.filter(k=>!keys.includes(k));saveDirty();
  }catch(e){toast("Couldn't sync — will retry")}
  flushing=false;status();
  if(dirty.length&&navigator.onLine)setTimeout(flush,5000);
}
async function pull(){
  if(!sb||!user)return;
  try{
    const [c,d]=await Promise.all([sb.from("journal_config").select("*").maybeSingle(),sb.from("journal_days").select("day,data")]);
    if(c.error||d.error)throw(c.error||d.error);
    let changed=false;
    if(c.data){
      const rt=(c.data.mantras&&c.data.mantras._t)||0;
      if(rt>(S._t||0)){S.habits=c.data.habits;const m={...c.data.mantras};delete m._t;S.mantras=m;S._t=rt;changed=true}
      else if((S._t||0)>rt)markDirty("cfg");
    }else markDirty("cfg");
    const remote={};
    for(const r of d.data){remote[r.day]=r.data;
      if(!S.days[r.day]||(r.data._t||0)>(S.days[r.day]._t||0)){S.days[r.day]=r.data;changed=true}}
    for(const k in S.days)if(!remote[k]||(S.days[k]._t||0)>(remote[k]._t||0))markDirty(k);
    cache();if(changed)remoteChanged();
  }catch(e){toast("Couldn't reach the cloud")}
  status();flush();
}
function subscribe(){
  if(chan){sb.removeChannel(chan);chan=null}
  if(!user)return;
  chan=sb.channel("journal-"+user.id)
   .on("postgres_changes",{event:"*",schema:"public",table:"journal_days",filter:`user_id=eq.${user.id}`},p=>{
      const r=p.new;if(!r||!r.day)return;
      if(!S.days[r.day]||(r.data._t||0)>(S.days[r.day]._t||0)){S.days[r.day]=r.data;cache();remoteChanged()}})
   .on("postgres_changes",{event:"*",schema:"public",table:"journal_config",filter:`user_id=eq.${user.id}`},p=>{
      const r=p.new;if(!r)return;const rt=(r.mantras&&r.mantras._t)||0;
      if(rt>(S._t||0)){S.habits=r.habits;const m={...r.mantras};delete m._t;S.mantras=m;S._t=rt;cache();remoteChanged()}})
   .subscribe();
}
async function initSync(){
  status();
  if(!cloudConfigured)return;
  sb=supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
  const {data}=await sb.auth.getSession();
  user=data.session?data.session.user:null;
  sb.auth.onAuthStateChange((ev,session)=>{
    const u=session?session.user:null;const changed=(u&&u.id)!==(user&&user.id);user=u;
    if(changed){subscribe();status();if(user)setTimeout(pull,0)}
  });
  subscribe();status();if(user)pull();
}
window.addEventListener("online",()=>{status();pull()});
window.addEventListener("offline",status);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)pull()});

let pending=false;
const modalOpen=()=>$("ov").classList.contains("show");
function busy(){const a=document.activeElement;return !!(a&&a.matches&&a.matches("input,textarea,[contenteditable]"))}
function remoteChanged(){if(busy()||modalOpen())pending=true;else render()}
document.addEventListener("focusout",()=>setTimeout(()=>{if(pending&&!busy()&&!modalOpen()){pending=false;render()}},50));


// ================= theme =================
function applyTheme(){
  const t=localStorage.getItem(KEY+".theme")||"auto";
  if(t==="auto")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;
}
try{applyTheme()}catch(e){}

// ================= game layer =================
function dayXP(e){
  if(!e)return 0;let x=0,n=0;
  for(const h of S.habits)if(e.h&&e.h[h.id]){x+=10;n++}
  if(S.habits.length&&n===S.habits.length)x+=25;
  if(e.w!==""&&e.w!=null)x+=5; if(e.s!==""&&e.s!=null)x+=5; if(e.sc!==""&&e.sc!=null)x+=3; if(e.m)x+=5;
  return x;
}
const totalXP=()=>Object.values(S.days).reduce((a,e)=>a+dayXP(e),0);
const lvlFor=xp=>Math.floor(Math.sqrt(xp/60))+1;
const xpAt=l=>(l-1)*(l-1)*60;
let lastLevel=null;
function renderHUD(celebrate){
  const xp=totalXP(),l=lvlFor(xp),a=xpAt(l),b=xpAt(l+1);
  $("lvl").textContent="Lv "+l;
  $("xpfill").style.width=((xp-a)/(b-a)*100)+"%";
  $("xptxt").textContent=`${xp} XP · ${b-xp} to Lv ${l+1}`;
  if(celebrate&&lastLevel!==null&&l>lastLevel){toast(`🎉 Level up! You're Lv ${l}`);burst(innerWidth/2,90)}
  lastLevel=l;
}
function streak(id){
  const d=new Date();
  if(!(peek(dkDate(d))&&peek(dkDate(d)).h[id]))d.setDate(d.getDate()-1);
  let n=0;
  while(peek(dkDate(d))&&peek(dkDate(d)).h[id]){n++;d.setDate(d.getDate()-1)}
  return n;
}
function toast(t){const e=$("toast");e.textContent=t;e.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("show"),2400)}
function haptic(){try{navigator.vibrate&&navigator.vibrate(12)}catch(e){}}
function burst(x,y){
  if(matchMedia("(prefers-reduced-motion:reduce)").matches)return;
  const em=["⭐","✨","🎉","🔥","💛"];
  for(let i=0;i<16;i++){
    const s=document.createElement("span");s.className="burst";s.textContent=em[i%em.length];
    const a=Math.random()*Math.PI*2,r=60+Math.random()*110;
    s.style.cssText=`left:${x}px;top:${y}px;--dx:${Math.cos(a)*r}px;--dy:${Math.sin(a)*r-40}px;--rot:${(Math.random()-.5)*240}deg`;
    document.body.appendChild(s);setTimeout(()=>s.remove(),1100);
  }
}
const doneCount=k=>{const e=peek(k);return e?S.habits.filter(h=>e.h&&e.h[h.id]).length:0};
const pctOf=k=>S.habits.length?doneCount(k)/S.habits.length:0;
function toggle(k,id){
  const e=day(k);if(e.h[id])delete e.h[id];else e.h[id]=1;
  pushDay(k);haptic();
  return e.h[id]&&S.habits.length&&S.habits.every(x=>e.h[x.id]);
}

// ================= today =================
let tipGone=false;try{tipGone=!!localStorage.getItem(KEY+".tip")}catch(e){}
function mini(p){
  const r=10,c=2*Math.PI*r;
  return `<svg class="mini" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="4"/><circle cx="14" cy="14" r="${r}" fill="none" stroke="${p>=1?"#2e7d32":"#e67e22"}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-p)}" transform="rotate(-90 14 14)"/></svg>`;
}
function changeDay(n){sel.setDate(sel.getDate()+n);renderToday()}
function renderToday(){
  const k=dkDate(sel),e=peek(k)||{h:{},w:"",s:"",sc:"",m:""};
  const now=new Date(),todayK=dkDate(now),isT=k===todayK;
  const done=doneCount(k),total=S.habits.length,p=total?done/total:0;
  // week strip (Mon–Sun)
  const mon=new Date(sel);mon.setDate(mon.getDate()-((mon.getDay()+6)%7));
  let wk="";
  for(let i=0;i<7;i++){
    const d=new Date(mon);d.setDate(mon.getDate()+i);const dkk=dkDate(d);
    wk+=`<button class="wd ${dkk===k?"sel":""} ${dkk===todayK?"tdy":""} ${dkk>todayK?"future":""}" data-go="${dkk}" aria-label="${d.toDateString()}"><span>${d.toLocaleDateString(undefined,{weekday:"narrow"})}</span><b>${d.getDate()}</b>${mini(pctOf(dkk))}</button>`;
  }
  const hr=now.getHours(),greet=hr<5?"Still up?":hr<12?"Good morning":hr<18?"Good afternoon":"Good evening";
  const diff=Math.round((new Date(todayK)-new Date(k))/864e5);
  const sub=isT?sel.toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"}):
    `${sel.toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"})} · ${diff>0?diff+" day"+(diff>1?"s":"")+" ago":"in "+(-diff)+" day"+(diff<-1?"s":"")}`;
  const msg=!total?"Add some habits to begin":done===total?"Perfect day! ⭐":done?`${total-done} to go`:"Tap a habit to tick it off";
  const R=32,C=2*Math.PI*R;
  let h=`<div class="week">${wk}</div>`;
  if(!tipGone&&!Object.keys(S.days).length)h+=`<div class="tip"><span>👋</span><div><b>Welcome!</b> Tap a habit to tick it. Swipe left or right to change day. Change your habits under <b>More → Habits</b>.</div><button id="tipx" aria-label="Dismiss">×</button></div>`;
  h+=`<div class="head"><div class="txt"><h1>${isT?esc(greet):esc(sel.toLocaleDateString(undefined,{weekday:"long"}))}</h1><p>${esc(sub)}</p><p><b>${esc(msg)}</b></p></div>
   <div class="ring ${total&&done===total?"full":""}"><svg viewBox="0 0 80 80"><circle class="bg" cx="40" cy="40" r="${R}"/><circle class="fg" cx="40" cy="40" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-p)}"/></svg><div class="num">${done}/${total}</div></div></div>`;
  h+=`<div class="habits">`+S.habits.map(x=>{const st=streak(x.id);return `<button class="hb ${x.red?"red":""} ${e.h&&e.h[x.id]?"done":""}" data-id="${esc(x.id)}" aria-pressed="${e.h&&e.h[x.id]?"true":"false"}"><span class="chk">✕</span><span class="nm"><b>${esc(x.name)}</b><small>${st?"🔥 "+st+" day"+(st>1?"s":""):"No streak yet"}</small></span></button>`}).join("")+`</div>`;
  if(!total)h+=`<div class="card" style="text-align:center">No habits yet. <button class="btn pri" id="addfirst">Add habits</button></div>`;
  h+=`<div class="card" style="margin-top:14px"><h2>Daily log</h2><div class="log">
    <div><label for="fw">Weight (kg)</label><input id="fw" type="number" step="0.1" inputmode="decimal" value="${esc(e.w)}"></div>
    <div><label for="fs">Sleep (hours)</label><input id="fs" type="number" step="0.25" inputmode="decimal" value="${esc(e.s)}"></div>
    <div><label for="fsc">Sleep score</label><input id="fsc" type="number" inputmode="numeric" value="${esc(e.sc)}"></div></div>
    <div class="mom"><label for="fm">Memorable moment</label><textarea id="fm" maxlength="500" placeholder="What made today worth remembering?">${esc(e.m)}</textarea></div>
    <div class="chips"><span class="chip">+${dayXP(peek(k))} XP</span>${e.s?`<span class="chip">😴 ${esc(e.s)}h</span>`:""}${e.w?`<span class="chip">⚖️ ${esc(e.w)} kg</span>`:""}</div></div>`;
  $("vToday").innerHTML=h;
  $("vToday").querySelectorAll(".wd").forEach(b=>b.onclick=()=>{const[y,m,d]=b.dataset.go.split("-");sel=new Date(+y,+m-1,+d);renderToday()});
  if($("tipx"))$("tipx").onclick=()=>{tipGone=true;try{localStorage.setItem(KEY+".tip","1")}catch(e){}renderToday()};
  if($("addfirst"))$("addfirst").onclick=()=>habitsModal();
  $("vToday").querySelectorAll(".hb").forEach(b=>b.onclick=()=>{
    const perfect=toggle(k,b.dataset.id);renderHUD(true);
    const r=b.getBoundingClientRect();renderToday();
    if(perfect){toast("⭐ Perfect day! +25 XP");burst(r.left+r.width/2,r.top+r.height/2)}
  });
  const f=(id,key)=>$(id).onchange=()=>{day(k)[key]=$(id).value;pushDay(k);renderHUD(true);renderToday()};
  f("fw","w");f("fs","s");f("fsc","sc");f("fm","m");
}
// swipe + keyboard between days
(function(){
  let sx=0,sy=0,tgt=null;
  const v=$("vToday");
  v.addEventListener("touchstart",e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY;tgt=e.target},{passive:true});
  v.addEventListener("touchend",e=>{
    if(tgt&&tgt.closest&&tgt.closest("input,textarea"))return;
    const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;
    if(Math.abs(dx)>70&&Math.abs(dy)<50)changeDay(dx<0?1:-1);
  },{passive:true});
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&modalOpen()){closeModal();return}
    if(view==="today"&&!busy()&&!modalOpen()){if(e.key==="ArrowLeft")changeDay(-1);if(e.key==="ArrowRight")changeDay(1)}
  });
})();

// ================= year =================
let yr=new Date().getFullYear(),yHabit="all";
function renderYear(){
  const now=new Date(),todayK=dkDate(now);
  const jan1=new Date(yr,0,1),dec31=new Date(yr,11,31);
  const start=new Date(jan1);start.setDate(start.getDate()-((start.getDay()+6)%7));
  const isOn=k=>{const e=peek(k);if(!e)return 0;return yHabit==="all"?(S.habits.some(h=>e.h&&e.h[h.id])?1:0):(e.h&&e.h[yHabit]?1:0)};
  const level=k=>{
    if(yHabit!=="all")return isOn(k)?4:0;
    const p=pctOf(k);return p<=0?0:p<.34?1:p<.67?2:p<1?3:4};
  let cells="",months="",weeks=0,todayWeek=-1;
  for(const d=new Date(start);d<=dec31||((d.getDay()+6)%7)!==0;d.setDate(d.getDate()+1)){
    const wd=(d.getDay()+6)%7;
    if(wd===0){weeks++;months+=`<div>${d.getFullYear()===yr&&d.getDate()<=7?d.toLocaleDateString(undefined,{month:"short"}):""}</div>`}
    if(d.getFullYear()!==yr){cells+=`<span></span>`;continue}
    const k=dkDate(d);if(k===todayK)todayWeek=weeks-1;
    cells+=`<button class="cell l${level(k)} ${k>todayK?"fut":""} ${k===todayK?"tdy":""}" data-k="${k}" aria-label="${d.toDateString()}${isOn(k)?", done":""}"></button>`;
  }
  // stats
  let ticks=0,active=0,best=0,run=0,perfect=0,elapsed=0;
  for(const d=new Date(jan1);d<=dec31;d.setDate(d.getDate()+1)){
    const k=dkDate(d);if(k>todayK)break;elapsed++;
    const e=peek(k);if(e)ticks+=yHabit==="all"?S.habits.filter(h=>e.h&&e.h[h.id]).length:(e.h&&e.h[yHabit]?1:0);
    if(isOn(k)){active++;run++;best=Math.max(best,run)}else run=0;
    if(yHabit==="all"&&S.habits.length&&doneCount(k)===S.habits.length)perfect++;
  }
  let cur2=0;{const d=new Date();if(!isOn(dkDate(d)))d.setDate(d.getDate()-1);while(isOn(dkDate(d))){cur2++;d.setDate(d.getDate()-1)}}
  const daysInYear=Math.round((dec31-jan1)/864e5)+1,den=yr<now.getFullYear()?daysInYear:yr>now.getFullYear()?1:elapsed;
  let h=`<div class="ynav"><button class="ibtn" id="yp" aria-label="Previous year">‹</button><b>${yr}</b><button class="ibtn" id="yn" aria-label="Next year">›</button></div>
   <select class="sel-habit" id="ysel" aria-label="Habit"><option value="all">All habits</option>${S.habits.map(x=>`<option value="${esc(x.id)}" ${x.id===yHabit?"selected":""}>${esc(x.name)}</option>`).join("")}</select>
   <div class="card"><div class="heat" id="heat"><div class="mrow">${months}</div><div class="grid">${cells}</div></div>
   <div class="legend">Less <span class="cell"></span><span class="cell l1"></span><span class="cell l2"></span><span class="cell l3"></span><span class="cell l4"></span> More</div></div>
   <div class="card"><h2>${yHabit==="all"?"The year so far":"Habit stats"}</h2><div class="stats">
    <div class="stat"><b>${ticks}</b><span>✕ marked</span></div>
    <div class="stat"><b>${active}</b><span>days active (${Math.round(active/den*100)}%)</span></div>
    <div class="stat"><b>🔥 ${best}</b><span>best streak</span></div>
    <div class="stat"><b>${cur2}</b><span>current streak</span></div>
    ${yHabit==="all"?`<div class="stat"><b>⭐ ${perfect}</b><span>perfect days</span></div><div class="stat"><b>Lv ${lvlFor(totalXP())}</b><span>${totalXP()} XP total</span></div>`:""}
   </div></div>`;
  if(yHabit==="all"&&S.habits.length){
    h+=`<div class="card"><h2>By habit</h2><div class="bars">`+S.habits.map(x=>{
      let n=0;for(const d=new Date(jan1);d<=dec31;d.setDate(d.getDate()+1)){const k=dkDate(d);if(k>todayK)break;const e=peek(k);if(e&&e.h&&e.h[x.id])n++}
      const pc=Math.round(n/den*100);
      return `<div class="bar ${x.red?"red":""}"><span class="hand" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.name)}</span><div class="t"><i style="width:${pc}%"></i></div><em>${pc}%</em></div>`}).join("")+`</div></div>`;
  }
  $("vYear").innerHTML=h;
  $("yp").onclick=()=>{yr--;renderYear()};
  $("yn").onclick=()=>{yr++;renderYear()};
  $("ysel").onchange=()=>{yHabit=$("ysel").value;renderYear()};
  $("heat").querySelectorAll(".cell[data-k]").forEach(c=>c.onclick=()=>{const[y,m,d]=c.dataset.k.split("-");sel=new Date(+y,+m-1,+d);setView("today")});
  const heat=$("heat");if(todayWeek>=0)heat.scrollLeft=Math.max(0,todayWeek*16-heat.clientWidth/2);
}

// ================= month (journal spread) =================
function renderJournal(){
  const y=cur.getFullYear(),m=cur.getMonth(),n=new Date(y,m+1,0).getDate();
  const now=new Date(),isNow=now.getFullYear()===y&&now.getMonth()===m,td=now.getDate();
  $("mtitle").textContent=MONTHS[m]+" "+y;
  const mk=`${y}-${pad(m+1)}`;
  $("mantra").textContent=S.mantras[mk]||"Stay present";
  let h="";
  for(let d=1;d<=n;d++){const e=peek(dk(y,m,d)),t=isNow&&d===td?"tdy":"";
    h+=`<span class="${t}" data-go="${d}" title="Open this day">${d}</span><input data-d="${d}" maxlength="200" class="${t}" value="${esc(e?e.m:"")}" aria-label="Memorable moment, day ${d}">`}
  $("mm").innerHTML=h;
  $("mm").querySelectorAll("span").forEach(s=>s.onclick=()=>{sel=new Date(y,m,+s.dataset.go);setView("today")});
  $("mm").querySelectorAll("input").forEach(i=>i.onchange=()=>{const k=dk(y,m,+i.dataset.d);day(k).m=i.value;pushDay(k);renderHUD(true);renderQuests()});
  let t="<thead><tr><th><div>Weight (kg)</div></th>";
  for(const hb of S.habits)t+=`<th class="${hb.red?"red":""}"><div>${esc(hb.name)}</div></th>`;
  t+=`<th><div>Sleep (h)</div></th><th class="red"><div>Sleep score</div></th></tr><tr class="line"><th></th>${S.habits.map(()=>"<th></th>").join("")}<th></th><th></th></tr></thead><tbody>`;
  for(let d=1;d<=n;d++){
    const k=dk(y,m,d),e=peek(k)||{h:{}},hl=isNow&&d===td?"rowhl":"";
    t+=`<tr class="${hl}"><td class="num"><input type="number" step="0.1" data-k="${k}" data-f="w" value="${esc(e.w)}" aria-label="Weight, day ${d}"></td>`;
    for(const hb of S.habits)t+=`<td class="${hb.red?"red":""} ${e.h&&e.h[hb.id]?"x":""}" data-k="${k}" data-h="${esc(hb.id)}"></td>`;
    t+=`<td class="num sep"><input type="number" step="0.25" data-k="${k}" data-f="s" value="${esc(e.s)}" aria-label="Sleep hours, day ${d}"></td>`;
    t+=`<td class="num"><input type="number" data-k="${k}" data-f="sc" value="${esc(e.sc)}" aria-label="Sleep score, day ${d}"></td></tr>`;
  }
  t+="</tbody><tfoot><tr><td></td>"+S.habits.map(hb=>`<td title="current streak">🔥${streak(hb.id)}</td>`).join("")+"<td></td><td></td></tr></tfoot>";
  $("tbl").innerHTML=t;
  $("tbl").querySelectorAll("td[data-h]").forEach(c=>c.onclick=()=>{const perfect=toggle(c.dataset.k,c.dataset.h);c.classList.toggle("x");renderHUD(true);renderQuests();if(perfect)toast("⭐ Perfect day! +25 XP")});
  $("tbl").querySelectorAll("input").forEach(i=>i.onchange=()=>{day(i.dataset.k)[i.dataset.f]=i.value;pushDay(i.dataset.k);renderHUD(true);drawSleep();renderQuests()});
  drawSleep();renderQuests();
}
function drawSleep(){
  const y=cur.getFullYear(),m=cur.getMonth(),n=new Date(y,m+1,0).getDate(),R=25,W=180,mx=10;
  const svg=$("sleepsvg");svg.setAttribute("height",n*R+6);
  let s="";
  for(let i=0;i<=mx;i+=2)s+=`<line x1="${i/mx*W}" y1="0" x2="${i/mx*W}" y2="${n*R}" stroke="#e3ded0"/><text x="${i/mx*W+2}" y="10" font-size="9" fill="#777">${i}</text>`;
  for(let d=0;d<=n;d++)s+=`<line x1="0" y1="${d*R}" x2="${W}" y2="${d*R}" stroke="#e3ded0"/>`;
  const pts=[];
  for(let d=1;d<=n;d++){const e=peek(dk(y,m,d));if(e&&e.s!==""&&e.s!=null){const v=Math.min(mx,+e.s);pts.push([v/mx*W,(d-.5)*R,+e.s])}}
  if(pts.length>1)s+=`<polyline points="${pts.map(p=>p[0]+","+p[1]).join(" ")}" fill="none" stroke="#23211d" stroke-width="1.5"/>`;
  for(const p of pts)s+=`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${p[2]>=7?"#2e7d32":p[2]>=6?"#23211d":"#c0392b"}"/>`;
  svg.innerHTML=s;
}
function renderQuests(){
  const y=cur.getFullYear(),m=cur.getMonth(),n=new Date(y,m+1,0).getDate();
  let done=0,poss=0,perfect=0,logged=0,sl=0,sn=0;
  const now=new Date(),last=(now.getFullYear()===y&&now.getMonth()===m)?now.getDate():(new Date(y,m+1,0)<now?n:0);
  for(let d=1;d<=last;d++){const e=peek(dk(y,m,d));poss+=S.habits.length;
    if(e){const c=S.habits.filter(h=>e.h&&e.h[h.id]).length;done+=c;if(c&&c===S.habits.length)perfect++;if(c)logged++;if(e.s!==""&&e.s!=null){sl+=+e.s;sn++}}}
  const pc=poss?Math.round(done/poss*100):0;
  const best=S.habits.map(h=>[h.name,streak(h.id)]).sort((a,b)=>b[1]-a[1])[0];
  $("quests").innerHTML=`<b>This month</b><br>Completion: ${pc}% (${done}/${poss})<br>⭐ Perfect days: ${perfect}<br>Days logged: ${logged}/${last}`+
   (sn?`<br>Avg sleep: ${(sl/sn).toFixed(1)}h`:"")+(best&&best[1]?`<br>Best streak: ${esc(best[0])} 🔥${best[1]}`:"")+
   `<br><b>Quests</b> ${pc>=80?"✅":"⬜"} 80% completion · ${perfect>=7?"✅":"⬜"} 7 perfect days · ${logged>=20?"✅":"⬜"} log 20 days`;
}

// ================= sheets =================
let lastFocus=null;
function openModal(html){lastFocus=document.activeElement;$("modal").innerHTML=html;$("ov").classList.add("show");const f=$("modal").querySelector("input,button");if(f&&!matchMedia("(pointer:coarse)").matches)f.focus()}
function closeModal(){$("ov").classList.remove("show");pending=false;render();if(lastFocus&&lastFocus.focus&&document.contains(lastFocus))try{lastFocus.focus()}catch(e){}}
$("ov").onclick=e=>{if(e.target===$("ov"))closeModal()};

function moreModal(){
  const th=localStorage.getItem(KEY+".theme")||"auto";
  openModal(`<h2>More</h2><div class="menu">
   <button id="mh"><span>⚙️</span><div>Habits<small>Add, rename, reorder or recolour</small></div></button>
   <button id="ma"><span>☁️</span><div>${user?"Account & sync":"Sign in & sync"}<small>${user?esc(user.email):cloudConfigured?"Keep your journal on all your devices":"Sync isn't set up on this copy"}</small></div></button>
   <button id="mt"><span>${th==="dark"?"🌙":th==="light"?"☀️":"🌗"}</span><div>Theme: ${th[0].toUpperCase()+th.slice(1)}<small>Tap to switch auto → light → dark</small></div></button>
   <button id="mb"><span>💾</span><div>Backup<small>Copy or restore your data as text</small></div></button></div>
   <div class="rowm"><button class="btn pri" id="mc">Close</button></div>`);
  $("mc").onclick=closeModal;
  $("mh").onclick=()=>habitsModal();
  $("ma").onclick=()=>accountModal("",user?null:"in");
  $("mb").onclick=()=>dataModal();
  $("mt").onclick=()=>{const n={auto:"light",light:"dark",dark:"auto"}[th];try{localStorage.setItem(KEY+".theme",n)}catch(e){}applyTheme();moreModal()};
}
function habitsModal(confirmId){
  let h=`<h2>Your habits</h2><p>Tap the dot to switch between black and red. Removing a habit hides it; your past ticks aren't deleted.</p>`;
  S.habits.forEach((x,i)=>{
    h+=`<div class="hrow"><button class="dot ${x.red?"red":""}" data-c="${i}" aria-label="Toggle colour"></button>
    <input type="text" data-n="${i}" value="${esc(x.name)}" maxlength="30" aria-label="Habit name">
    <button class="btn" data-u="${i}" aria-label="Move up" ${i?"":"disabled"}>↑</button><button class="btn" data-d="${i}" aria-label="Move down" ${i<S.habits.length-1?"":"disabled"}>↓</button>
    <button class="btn ${confirmId===x.id?"danger":""}" data-x="${i}" aria-label="Remove">${confirmId===x.id?"Sure?":"✕"}</button></div>`});
  h+=`<div class="rowm sp"><button class="btn" id="hadd">+ Add habit</button><button class="btn pri" id="hdone">Done</button></div>`;
  openModal(h);
  const m=$("modal"),redo=c=>{pushConfig();habitsModal(c)};
  m.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{const x=S.habits[+b.dataset.c];x.red=x.red?0:1;redo()});
  m.querySelectorAll("[data-n]").forEach(i=>i.onchange=()=>{const v=i.value.trim();if(v){S.habits[+i.dataset.n].name=v;pushConfig()}});
  m.querySelectorAll("[data-u]").forEach(b=>b.onclick=()=>{const i=+b.dataset.u;[S.habits[i-1],S.habits[i]]=[S.habits[i],S.habits[i-1]];redo()});
  m.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{const i=+b.dataset.d;[S.habits[i+1],S.habits[i]]=[S.habits[i],S.habits[i+1]];redo()});
  m.querySelectorAll("[data-x]").forEach(b=>b.onclick=()=>{const x=S.habits[+b.dataset.x];
    if(confirmId===x.id){S.habits.splice(+b.dataset.x,1);redo()}else habitsModal(x.id)});
  $("hadd").onclick=()=>{S.habits.push({id:"h"+Date.now().toString(36),name:"New habit",red:0});pushConfig();habitsModal();
    const ins=$("modal").querySelectorAll("[data-n]");const l=ins[ins.length-1];l.focus();l.select()};
  $("hdone").onclick=closeModal;
}
function dataModal(msg){
  openModal(`<h2>Backup</h2><p>Copy this text to back up, or paste a backup here and tap Restore.${msg?`<br><b>${esc(msg)}</b>`:""}</p>
  <textarea id="dt" aria-label="Backup data">${esc(JSON.stringify({habits:S.habits,mantras:S.mantras,days:S.days}))}</textarea>
  <div class="rowm"><button class="btn" id="dcopy">Copy</button><button class="btn" id="drest">Restore from text</button><button class="btn pri" id="dclose">Close</button></div>`);
  $("dcopy").onclick=()=>{$("dt").select();try{navigator.clipboard.writeText($("dt").value).then(()=>toast("Copied"),()=>toast("Press Ctrl/Cmd+C to copy"))}catch(e){toast("Press Ctrl/Cmd+C to copy")}};
  $("drest").onclick=()=>{try{const d=JSON.parse($("dt").value);if(!d.habits||!d.days)throw 0;
    S={habits:d.habits,mantras:d.mantras||{},days:d.days,_t:Date.now()};
    for(const k in S.days){S.days[k]._t=Date.now();S.days[k].h=S.days[k].h||{}}
    cache();markDirty("cfg");Object.keys(S.days).forEach(markDirty);toast("Restored");closeModal()}catch(e){dataModal("That doesn't look like a valid backup.")}};
  $("dclose").onclick=closeModal;
}
function accountModal(msg,mode){
  if(!cloudConfigured){
    openModal(`<h2>Sync</h2><p>Cloud sync isn't set up on this copy of the app, so your journal is saved only on this device.</p><div class="rowm"><button class="btn pri" id="aclose">OK</button></div>`);
    $("aclose").onclick=closeModal;return;
  }
  if(user){
    openModal(`<h2>Account</h2><p>Signed in as <b>${esc(user.email)}</b>.<br>Your journal syncs between your devices and only you can read it.</p><div class="err" id="aerr">${esc(msg||"")}</div>
    <div class="rowm sp"><button class="btn" id="anow">Sync now</button><button class="btn" id="aout">Sign out</button></div>
    <div class="rowm sp" style="margin-top:20px"><button class="btn danger" id="adel">Delete my cloud data</button><button class="btn pri" id="aclose">Close</button></div>
    <p>Deleting removes your journal from the cloud (not from this device). To delete the account itself, contact the app owner.</p>`);
    $("aclose").onclick=closeModal;
    $("anow").onclick=async()=>{await pull();toast("Synced")};
    $("aout").onclick=async()=>{await flush();await sb.auth.signOut();S=freshState();cache();dirty=[];saveDirty();user=null;closeModal();status();toast("Signed out")};
    let armed=false;
    $("adel").onclick=async()=>{
      if(!armed){armed=true;$("adel").textContent="Tap again to delete";return}
      const a=await sb.from("journal_days").delete().eq("user_id",user.id),b=await sb.from("journal_config").delete().eq("user_id",user.id);
      if(a.error||b.error){accountModal("Couldn't delete — try again.")}else{dirty=[];saveDirty();toast("Cloud data deleted");accountModal("Cloud data deleted.")}};
    return;
  }
  const up=mode==="up";
  openModal(`<h2>${up?"Create account":"Sign in"}</h2><p>${up?"Make an account to sync your journal between your phone and computer.":"Sign in to sync your journal."} Anything already on this device will be uploaded to your account.</p>
  <input id="aem" type="email" placeholder="Email" autocomplete="email" aria-label="Email">
  <input id="apw" type="password" placeholder="Password" autocomplete="${up?"new-password":"current-password"}" aria-label="Password">
  <div class="err" id="aerr">${esc(msg||"")}</div>
  <div class="rowm sp"><button class="btn" id="aalt">${up?"I have an account":"Create account"}</button><button class="btn pri" id="ago">${up?"Sign up":"Sign in"}</button></div>
  <div class="rowm sp">${up?"<span></span>":'<button class="btn" id="afg">Forgot password</button>'}<button class="btn" id="aclose">Keep using locally</button></div>`);
  $("aclose").onclick=closeModal;
  $("aalt").onclick=()=>accountModal("",up?"in":"up");
  const go=async()=>{
    const email=$("aem").value.trim(),password=$("apw").value;
    if(!email||password.length<6){$("aerr").textContent="Enter an email and a password of 6+ characters.";return}
    $("ago").disabled=true;$("aerr").textContent="Working…";
    const r=up?await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}}):await sb.auth.signInWithPassword({email,password});
    if(r.error){accountModal(r.error.message,mode);return}
    if(up&&!r.data.session){accountModal("Check your email to confirm your account, then sign in.","in");return}
    closeModal();toast("Signed in");
  };
  $("ago").onclick=go;
  $("apw").onkeydown=e=>{if(e.key==="Enter")go()};
  if($("afg"))$("afg").onclick=async()=>{const email=$("aem").value.trim();if(!email){$("aerr").textContent="Type your email first.";return}
    const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
    $("aerr").textContent=r.error?r.error.message:"If that email has an account, a reset link is on its way."};
}

// ================= wiring =================
const VIEWS={today:["vToday","tToday"],month:["vMonth","tMonth"],year:["vYear","tYear"]};
function setView(v){
  view=v;
  for(const k in VIEWS){$(VIEWS[k][0]).classList.toggle("show",k===v);$(VIEWS[k][1]).classList.toggle("on",k===v)}
  render();scrollTo({top:0})
}
function render(){
  renderHUD(false);
  if(view==="today")renderToday();else if(view==="month")renderJournal();else renderYear();
}
$("tToday").onclick=()=>setView("today");
$("tMonth").onclick=()=>setView("month");
$("tYear").onclick=()=>{yr=new Date().getFullYear();setView("year")};
$("tMore").onclick=moreModal;
$("sync").onclick=()=>accountModal("",user?null:"in");
$("prev").onclick=()=>{cur.setMonth(cur.getMonth()-1);render()};
$("next").onclick=()=>{cur.setMonth(cur.getMonth()+1);render()};
$("mantra").onblur=()=>{S.mantras[`${cur.getFullYear()}-${pad(cur.getMonth()+1)}`]=$("mantra").textContent.trim();pushConfig()};
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});
render();
initSync();
