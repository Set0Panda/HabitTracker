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
function renderHUD(){
  const xp=totalXP(),l=lvlFor(xp),a=xpAt(l),b=xpAt(l+1);
  $("lvl").textContent="Lv "+l;
  $("xpfill").style.width=((xp-a)/(b-a)*100)+"%";
  $("xptxt").textContent=`${xp} XP · ${b-xp} to Lv ${l+1}`;
  if(lastLevel!==null&&l>lastLevel)toast(`🎉 Level up! You're Lv ${l}`);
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
function toggle(k,id){
  const e=day(k);if(e.h[id])delete e.h[id];else e.h[id]=1;
  pushDay(k);
  if(e.h[id]&&S.habits.every(x=>e.h[x.id]))toast("⭐ Perfect day! +25 XP");
}

// ================= today view =================
function renderToday(){
  const k=dkDate(sel),e=peek(k)||{h:{},w:"",s:"",sc:"",m:""};
  const isT=k===dkDate(new Date());
  const nm=sel.toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"});
  let h=`<div class="dnav"><button id="dp">‹</button><b>${esc(nm)}${isT?" · today":""}</b><button id="dn">›</button></div>`;
  h+=`<div class="habits">`+S.habits.map(x=>`<button class="hb ${x.red?"red":""} ${e.h&&e.h[x.id]?"done":""}" data-id="${esc(x.id)}">${esc(x.name)}<small>🔥 ${streak(x.id)} day streak</small></button>`).join("")+`</div>`;
  if(!S.habits.length)h+=`<p style="font-family:system-ui">No habits yet — tap ⚙ Habits to add some.</p>`;
  h+=`<div class="fields"><div><label>Weight (kg)</label><input id="fw" type="number" step="0.1" inputmode="decimal" value="${esc(e.w)}"></div>
   <div><label>Sleep (hours)</label><input id="fs" type="number" step="0.25" inputmode="decimal" value="${esc(e.s)}"></div>
   <div><label>Sleep score</label><input id="fsc" type="number" inputmode="numeric" value="${esc(e.sc)}"></div></div>
   <div class="mom"><label>Memorable moment</label><textarea id="fm" maxlength="500">${esc(e.m)}</textarea></div>
   <span class="chip">+${dayXP(peek(k))} XP today</span><span class="chip">${S.habits.filter(x=>e.h&&e.h[x.id]).length}/${S.habits.length} habits</span>`;
  $("today").innerHTML=h;
  $("dp").onclick=()=>{sel.setDate(sel.getDate()-1);renderToday()};
  $("dn").onclick=()=>{sel.setDate(sel.getDate()+1);renderToday()};
  $("today").querySelectorAll(".hb").forEach(b=>b.onclick=()=>{toggle(k,b.dataset.id);renderHUD();renderToday()});
  const f=(id,key)=>$(id).onchange=()=>{day(k)[key]=$(id).value;pushDay(k);renderHUD();renderToday()};
  f("fw","w");f("fs","s");f("fsc","sc");f("fm","m");
}

// ================= month view =================
function renderJournal(){
  const y=cur.getFullYear(),m=cur.getMonth(),n=new Date(y,m+1,0).getDate();
  const now=new Date(),isNow=now.getFullYear()===y&&now.getMonth()===m,td=now.getDate();
  $("mtitle").textContent=MONTHS[m]+" "+y;
  const mk=`${y}-${pad(m+1)}`;
  $("mantra").textContent=S.mantras[mk]||"Stay present";
  let h="";
  for(let d=1;d<=n;d++){const e=peek(dk(y,m,d)),t=isNow&&d===td?"tdy":"";
    h+=`<span class="${t}" data-go="${d}" title="Open this day">${d}</span><input data-d="${d}" maxlength="200" class="${t}" value="${esc(e?e.m:"")}">`}
  $("mm").innerHTML=h;
  $("mm").querySelectorAll("span").forEach(s=>s.onclick=()=>{sel=new Date(y,m,+s.dataset.go);setView("today")});
  $("mm").querySelectorAll("input").forEach(i=>i.onchange=()=>{const k=dk(y,m,+i.dataset.d);day(k).m=i.value;pushDay(k);renderHUD();renderQuests()});
  let t="<thead><tr><th><div>Weight (kg)</div></th>";
  for(const hb of S.habits)t+=`<th class="${hb.red?"red":""}"><div>${esc(hb.name)}</div></th>`;
  t+=`<th><div>Sleep (h)</div></th><th class="red"><div>Sleep score</div></th></tr><tr class="line"><th></th>${S.habits.map(()=>"<th></th>").join("")}<th></th><th></th></tr></thead><tbody>`;
  for(let d=1;d<=n;d++){
    const k=dk(y,m,d),e=peek(k)||{h:{}},hl=isNow&&d===td?"rowhl":"";
    t+=`<tr class="${hl}"><td class="num"><input type="number" step="0.1" data-k="${k}" data-f="w" value="${esc(e.w)}"></td>`;
    for(const hb of S.habits)t+=`<td class="${hb.red?"red":""} ${e.h&&e.h[hb.id]?"x":""}" data-k="${k}" data-h="${esc(hb.id)}"></td>`;
    t+=`<td class="num sep"><input type="number" step="0.25" data-k="${k}" data-f="s" value="${esc(e.s)}"></td>`;
    t+=`<td class="num"><input type="number" data-k="${k}" data-f="sc" value="${esc(e.sc)}"></td></tr>`;
  }
  t+="</tbody><tfoot><tr><td></td>"+S.habits.map(hb=>`<td title="current streak">🔥${streak(hb.id)}</td>`).join("")+"<td></td><td></td></tr></tfoot>";
  $("tbl").innerHTML=t;
  $("tbl").querySelectorAll("td[data-h]").forEach(c=>c.onclick=()=>{toggle(c.dataset.k,c.dataset.h);c.classList.toggle("x");renderHUD();renderQuests()});
  $("tbl").querySelectorAll("input").forEach(i=>i.onchange=()=>{day(i.dataset.k)[i.dataset.f]=i.value;pushDay(i.dataset.k);renderHUD();drawSleep();renderQuests()});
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
  const pct=poss?Math.round(done/poss*100):0;
  const best=S.habits.map(h=>[h.name,streak(h.id)]).sort((a,b)=>b[1]-a[1])[0];
  $("quests").innerHTML=`<b>This month</b><br>Completion: ${pct}% (${done}/${poss})<br>⭐ Perfect days: ${perfect}<br>Days logged: ${logged}/${last}`+
   (sn?`<br>Avg sleep: ${(sl/sn).toFixed(1)}h`:"")+(best&&best[1]?`<br>Best streak: ${esc(best[0])} 🔥${best[1]}`:"")+
   `<br><b>Quests</b> ${pct>=80?"✅":"⬜"} 80% completion · ${perfect>=7?"✅":"⬜"} 7 perfect days · ${logged>=20?"✅":"⬜"} log 20 days`;
}

// ================= modals =================
function openModal(html){$("modal").innerHTML=html;$("ov").classList.add("show")}
function closeModal(){$("ov").classList.remove("show");pending=false;render()}
$("ov").onclick=e=>{if(e.target===$("ov"))closeModal()};

function habitsModal(confirmId){
  let h=`<h2>Your habits</h2><p>Tap the dot to switch black/red. Removing a habit hides it; your past ticks aren't deleted.</p>`;
  S.habits.forEach((x,i)=>{
    h+=`<div class="hrow"><button class="dot ${x.red?"red":""}" data-c="${i}" title="colour"></button>
    <input type="text" data-n="${i}" value="${esc(x.name)}" maxlength="30">
    <button data-u="${i}" ${i?"":"disabled"}>↑</button><button data-d="${i}" ${i<S.habits.length-1?"":"disabled"}>↓</button>
    <button data-x="${i}">${confirmId===x.id?"Sure?":"✕"}</button></div>`});
  h+=`<div class="rowm" style="justify-content:space-between"><button id="hadd">+ Add habit</button><button id="hdone" class="on">Done</button></div>`;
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
  <textarea id="dt">${esc(JSON.stringify({habits:S.habits,mantras:S.mantras,days:S.days}))}</textarea>
  <div class="rowm"><button id="dcopy">Copy</button><button id="drest">Restore from text</button><button id="dclose" class="on">Close</button></div>`);
  $("dcopy").onclick=()=>{$("dt").select();try{navigator.clipboard.writeText($("dt").value).then(()=>toast("Copied"),()=>toast("Press Ctrl/Cmd+C to copy"))}catch(e){toast("Press Ctrl/Cmd+C to copy")}};
  $("drest").onclick=()=>{try{const d=JSON.parse($("dt").value);if(!d.habits||!d.days)throw 0;
    S={habits:d.habits,mantras:d.mantras||{},days:d.days,_t:Date.now()};
    for(const k in S.days){S.days[k]._t=Date.now();S.days[k].h=S.days[k].h||{}}
    cache();markDirty("cfg");Object.keys(S.days).forEach(markDirty);toast("Restored");closeModal()}catch(e){dataModal("That doesn't look like a valid backup.")}};
  $("dclose").onclick=closeModal;
}
function accountModal(msg,mode){
  if(!cloudConfigured){
    openModal(`<h2>Sync</h2><p>Cloud sync isn't set up on this copy of the app, so your journal is saved only on this device. The owner can turn it on by adding Supabase details to <code>config.js</code>.</p><div class="rowm"><button id="aclose" class="on">OK</button></div>`);
    $("aclose").onclick=closeModal;return;
  }
  if(user){
    openModal(`<h2>Account</h2><p>Signed in as <b>${esc(user.email)}</b>.<br>Your journal syncs between your devices and only you can read it.</p><div class="err" id="aerr">${esc(msg||"")}</div>
    <div class="rowm" style="justify-content:space-between"><button id="anow">Sync now</button><button id="aout">Sign out</button></div>
    <div class="rowm" style="justify-content:space-between;margin-top:18px"><button id="adel" class="danger">Delete my cloud data</button><button id="aclose" class="on">Close</button></div>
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
  <input id="aem" type="email" placeholder="Email" autocomplete="email">
  <input id="apw" type="password" placeholder="Password (min 6 characters)" autocomplete="${up?"new-password":"current-password"}">
  <div class="err" id="aerr">${esc(msg||"")}</div>
  <div class="rowm" style="justify-content:space-between"><button id="aalt">${up?"I have an account":"Create account"}</button><button id="ago" class="on">${up?"Sign up":"Sign in"}</button></div>
  <div class="rowm" style="justify-content:space-between">${up?"<span></span>":'<button id="afg">Forgot password</button>'}<button id="aclose">Keep using locally</button></div>`);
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
function setView(v){view=v;$("vToday").classList.toggle("show",v==="today");$("vJournal").classList.toggle("show",v==="journal");
  $("tToday").classList.toggle("on",v==="today");$("tJournal").classList.toggle("on",v==="journal");render()}
function render(){renderHUD();if(view==="today")renderToday();else renderJournal()}
$("tToday").onclick=()=>setView("today");
$("tJournal").onclick=()=>setView("journal");
$("bHabits").onclick=()=>habitsModal();
$("bData").onclick=()=>dataModal();
$("sync").onclick=()=>accountModal("",user?null:"in");
$("prev").onclick=()=>{cur.setMonth(cur.getMonth()-1);render()};
$("next").onclick=()=>{cur.setMonth(cur.getMonth()+1);render()};
$("mantra").onblur=()=>{S.mantras[`${cur.getFullYear()}-${pad(cur.getMonth()+1)}`]=$("mantra").textContent.trim();pushConfig()};
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});
render();
initSync();
