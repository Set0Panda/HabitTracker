const KEY="habitjournal.v3";
const DEF_HABITS=[
 {id:"cold",name:"Cold exp",red:0},{id:"ex",name:"Exercise",red:0},{id:"jour",name:"Journal",red:0},
 {id:"alone",name:"Alone time",red:0},{id:"soc",name:"Socials (waking)",red:0},{id:"str",name:"Stretching",red:0},
 {id:"read",name:"Read 5+",red:0},{id:"spk",name:"Speak to stranger",red:0},
 {id:"cof",name:"Coffee",red:1},{id:"sau",name:"Sauna",red:1},{id:"med",name:"Meditation",red:1}];
const freshState=()=>({habits:structuredClone(DEF_HABITS),plans:{},opts:null,mantras:{},days:{},_t:0});
let _sk,_skS,_ins=null,_insK="",_insS=null,pulledAt=0,_wT=0,wTaking=false;   // startK() and insights() memos, reset by cache()
let S=load();
let view="home", cur=new Date(), sel=new Date();
cur.setDate(1);
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const dk=(y,m,d)=>`${y}-${pad(m+1)}-${pad(d)}`;
const dkDate=d=>dk(d.getFullYear(),d.getMonth(),d.getDate());
const cap1=s=>s&&LANG!=="ka"?s[0].toLocaleUpperCase(LOC)+s.slice(1):s;   // Georgian has no capital letters (uppercasing gives the all-caps Mtavruli form)
const MONTHS=[...Array(12)].map((_,i)=>cap1(new Date(2026,i,1).toLocaleDateString(LOC,{month:"long"})));
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
// one set of line icons for the app's own buttons (habit emoji are the user's own and stay)
const ICONS={
  home:'<path d="M4 11.2 12 4.5l8 6.7"/><path d="M6.2 9.8V19.5h11.6V9.8"/><path d="M10 19.5v-5h4v5"/>',
  today:'<circle cx="12" cy="12" r="8.5"/><path d="m8.2 12.4 2.6 2.6 5-5.4"/>',
  month:'<path d="M12 6.6C10 5.1 7 4.7 4 5.1v13.2c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5.1c-3-.4-6 0-8 1.5z"/><path d="M12 6.6v13.2"/>',
  year:'<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M4 9.4h16M4 14.6h16M9.4 4v16M14.6 4v16"/>',
  more:'<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  pen:'<path d="M5 19.2 6 15 15.8 5.2a2 2 0 0 1 2.9 2.9L9 17.9z"/><path d="m14 7 3 3"/>',
  cal:'<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10.2h16M8.5 3.5v4M15.5 3.5v4"/>',
  prefs:'<path d="M4.5 7h9M17.5 7h2M4.5 17h2M10.5 17h9"/><circle cx="15.5" cy="7" r="2"/><circle cx="8.5" cy="17" r="2"/>',
  phone:'<rect x="7" y="3.5" width="10" height="17" rx="2.5"/><path d="M11 17.4h2"/>',
  cloud:'<path d="M7.4 18.5a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17.4 9a4.75 4.75 0 0 1 .1 9.5z"/>',
  bell:'<path d="M6.2 16.5V11a5.8 5.8 0 0 1 11.6 0v5.5l1.6 1.6H4.6z"/><path d="M10 20.4a2.3 2.3 0 0 0 4 0"/>',
  font:'<path d="M4.5 18.5 9 6h1.2l4.5 12.5M6.2 14h6.8"/><path d="M15.8 12.6a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8zM18.2 11.8v6.7"/>',
  watch:'<rect x="6.5" y="7" width="11" height="10" rx="3"/><path d="m9 7 .6-3.5h4.8L15 7M9 17l.6 3.5h4.8L15 17M12 10v2.2l1.4 1"/>',
  theme:'<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor" stroke="none"/>',
  data:'<rect x="4" y="4.5" width="16" height="4.5" rx="1.2"/><path d="M5.5 9v10.5h13V9M10 13h4"/>',
  flag:'<path d="M6 20.5V4"/><path d="M6 4.6h11.5l-2.2 4.1 2.2 4.1H6"/>',
  image:'<rect x="4" y="5" width="16" height="14" rx="2.5"/><circle cx="9.2" cy="10" r="1.6"/><path d="m4.6 17.2 5-4.6 4 3.6 2.4-2 3.4 3"/>',
  eye:'<path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.7"/>',
  history:'<path d="M4.6 12a7.4 7.4 0 1 0 2.2-5.3L4.6 9"/><path d="M4.6 4.6V9H9"/><path d="M12 8.2v4l2.8 1.7"/>',
  trash:'<path d="M5 7h14M9.8 7V4.6h4.4V7M6.6 7l1 12.9h8.8l1-12.9"/>',
  up:'<path d="m6 14.5 6-6 6 6"/>',
  down:'<path d="m6 9.5 6 6 6-6"/>',
  pause:'<path d="M9.5 6.5v11M14.5 6.5v11"/>',
  back:'<path d="M15 5.5 8.5 12l6.5 6.5"/>',
  spark:'<path d="M12 4.5 13.6 10.4 19.5 12 13.6 13.6 12 19.5 10.4 13.6 4.5 12 10.4 10.4z"/>',
  moon:'<path d="M18.8 14.2A7.2 7.2 0 0 1 9.8 5.2a7.2 7.2 0 1 0 9 9z"/>',
  lock:'<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  chev:'<path d="m9.5 6 6 6-6 6"/>',
  globe:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5s1.2-6.2 3.6-8.5z"/>'
};
const ic=(n,cls="")=>`<svg class="ic${cls?" "+cls:""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]||""}</svg>`;
document.querySelectorAll("[data-ic]").forEach(el=>el.insertAdjacentHTML("afterbegin",ic(el.dataset.ic)));
const MAX_HABITS=30;   // per month: keeps the habit list well inside the database size cap and the screens usable
function isObj(o){return !!o&&typeof o==="object"&&!Array.isArray(o)}   // a function declaration, so load() (line 8) can use it before this line runs
// Check a backup's shape before it replaces anything; a malformed one must never be saved (it could stop the app opening).
function cleanBackup(d){
  if(!isObj(d)||!Array.isArray(d.habits)||!isObj(d.days))throw new Error("shape");
  const habits=d.habits.filter(h=>isObj(h)&&h.id!=null&&typeof h.name==="string").map(h=>({...h,id:String(h.id),name:h.name.slice(0,60)}));
  if(d.habits.length&&!habits.length)throw new Error("habits");
  const days={};for(const k of Object.keys(d.days))if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&isObj(d.days[k]))days[k]=d.days[k];
  const plans={};if(isObj(d.plans))for(const k of Object.keys(d.plans))if(/^\d{4}-\d{2}$/.test(k)&&Array.isArray(d.plans[k]))plans[k]=d.plans[k];
  return{habits,days,plans,opts:isObj(d.opts)?d.opts:null,mantras:isObj(d.mantras)?d.mantras:{}};
}
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&Array.isArray(s.habits)){s.plans=isObj(s.plans)?s.plans:{};s.days=isObj(s.days)?s.days:{};s.mantras=isObj(s.mantras)?s.mantras:{};return s}}catch(e){}return freshState()}
function cache(){_sk=undefined;_ins=null;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}widgetSync()}
const peek=k=>S.days[k];
const day=k=>S.days[k]||(S.days[k]={w:"",h:{},s:"",sc:"",m:"",_t:0});

// ================= end-to-end encryption =================
// Every day and the settings are encrypted on the device (AES-GCM) before they're uploaded, so the database only
// holds scrambled data. The data key is random; journal_keys stores it locked with the person's password and, separately,
// with a recovery key that is shown to them once. Neither is ever sent to the server, so the database owner can't unlock it.
// This device keeps its own copy of the data key, next to the journal it already keeps in plain form for offline use.
const E2E={st:"off",dek:null,raw:null,row:null,priv:null};   // st: off (no cloud) · check · none (not set up yet) · locked · ready · na (database not updated)
const DEK_KEY=KEY+".dek",PW_ITER=310000,RC_ITER=100000,BOX_INFO="habit-tracker-inbox-v1";
const te=new TextEncoder(),td=new TextDecoder();
const b64=u=>{let s="";for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const ub64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const e2eOn=()=>E2E.st==="ready";
const syncBlocked=()=>!!user&&(E2E.st==="check"||E2E.st==="none"||E2E.st==="locked");
async function aesKey(raw,use){return crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,use||["encrypt","decrypt"])}
async function pwKey(secret,salt,iter){
  const k=await crypto.subtle.importKey("raw",te.encode(secret),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:iter},k,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function seal(key,bytes,aad){const iv=rnd(12),ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:te.encode(aad)},key,bytes));const o=new Uint8Array(12+ct.length);o.set(iv);o.set(ct,12);return b64(o)}
async function unseal(key,s,aad){const u=ub64(s);return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:u.subarray(0,12),additionalData:te.encode(aad)},key,u.subarray(12)))}
async function squeeze(bytes,way){
  const s=new Blob([bytes]).stream().pipeThrough(way==="z"?new CompressionStream("deflate-raw"):new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
const canZip=typeof CompressionStream==="function";
// a value as it's stored on the server: {_t, e:"z:…"} (compressed then encrypted) or "r:…" (encrypted only, older browsers)
async function encVal(obj,aad,t){
  let b=te.encode(JSON.stringify(obj)),tag="r";
  if(canZip){try{b=await squeeze(b,"z");tag="z"}catch(e){}}
  return{_t:t||0,e:tag+":"+await seal(E2E.dek,b,aad)};
}
async function decVal(v,aad){
  if(!v||typeof v.e!=="string")return v;          // not encrypted (written before encryption was switched on)
  const tag=v.e[0];let b=await unseal(E2E.dek,v.e.slice(2),aad);
  if(tag==="z")b=await squeeze(b,"u");
  return JSON.parse(td.decode(b));
}
const isEnc=v=>!!v&&typeof v.e==="string";
const aadDay=k=>user.id+"|day|"+k,aadCfg=()=>user.id+"|cfg";
async function kidOf(raw){return b64(new Uint8Array(await crypto.subtle.digest("SHA-256",raw)).subarray(0,9))}
// recovery key: 20 random bytes written as 32 easy-to-copy letters and digits, in groups of four
const RC_ABC="ABCDEFGHJKMNPQRSTVWXYZ0123456789";
function newRecovery(){const b=rnd(20);let bits=0,v=0,s="";for(const x of b){v=(v<<8)|x;bits+=8;while(bits>=5){s+=RC_ABC[(v>>(bits-5))&31];bits-=5}}return s.match(/.{4}/g).join("-")}
const normRc=s=>String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,"").replace(/O/g,"0").replace(/[IL]/g,"1");
const normPw=s=>String(s||"").normalize("NFKC");
function saveDek(){try{localStorage.setItem(DEK_KEY,JSON.stringify({u:user.id,k:b64(E2E.raw)}))}catch(e){}}
function forgetDek(){E2E.dek=E2E.raw=E2E.priv=E2E.row=E2E.rcShow=null;E2E.st="off";try{localStorage.removeItem(DEK_KEY)}catch(e){}}
async function useDek(raw,row){
  E2E.raw=raw;E2E.dek=await aesKey(raw);E2E.row=row;
  E2E.priv=null;
  try{const pk=await unseal(E2E.dek,row.wpriv,user.id+"|priv");E2E.priv=await crypto.subtle.importKey("pkcs8",pk,{name:"ECDH",namedCurve:"P-256"},false,["deriveBits"])}catch(e){}
  E2E.st="ready";saveDek();
}
// Look up this account's keys and decide: ready (this device has the key), locked (needs the password or recovery key),
// none (encryption not set up yet) or na (the database hasn't been updated for it: sync carries on unencrypted).
async function e2eCheck(){
  if(!sb||!user){E2E.st="off";return E2E.st}
  E2E.st="check";status();
  const r=await sb.from("journal_keys").select("*").maybeSingle();
  if(r.error){E2E.st=/journal_keys|schema cache|does not exist|PGRST205/i.test(r.error.message||"")?"na":"check";return E2E.st}
  if(!r.data){E2E.st="none";return E2E.st}
  let mine=null;try{mine=JSON.parse(localStorage.getItem(DEK_KEY)||"null")}catch(e){}
  if(mine&&mine.u===user.id){const raw=ub64(mine.k);if(await kidOf(raw)===r.data.kid){await useDek(raw,r.data);return E2E.st}}
  E2E.row=r.data;E2E.st="locked";return E2E.st;
}
async function lockWith(secret,salt,iter,aad){return seal(await pwKey(secret,salt,iter),E2E.raw,aad)}
// First time: make the data key and the background-sync key pair, lock them, store them.
async function e2eSetup(password){
  const raw=rnd(32),rc=newRecovery(),salt=rnd(16),rsalt=rnd(16);
  E2E.raw=raw;E2E.dek=await aesKey(raw);
  const kp=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
  const pub=new Uint8Array(await crypto.subtle.exportKey("spki",kp.publicKey)),pk=new Uint8Array(await crypto.subtle.exportKey("pkcs8",kp.privateKey));
  const row={user_id:user.id,v:1,kid:await kidOf(raw),salt:b64(salt),iter:PW_ITER,wpw:await lockWith(normPw(password),salt,PW_ITER,user.id+"|pw"),
    rsalt:b64(rsalt),wrc:await lockWith(normRc(rc),rsalt,RC_ITER,user.id+"|rc"),pub:b64(pub),wpriv:await seal(E2E.dek,pk,user.id+"|priv"),updated_at:new Date().toISOString()};
  const r=await sb.from("journal_keys").insert(row);
  if(r.error){forgetDek();if(r.error.code==="23505"){await e2eCheck();return{again:true}}throw r.error}
  await useDek(raw,row);
  return{rc};
}
async function e2eUnlockPw(password){
  const row=E2E.row;
  try{const raw=await unseal(await pwKey(normPw(password),ub64(row.salt),row.iter),row.wpw,user.id+"|pw");await useDek(raw,row);return true}catch(e){return false}
}
async function e2eUnlockRc(rc){
  const row=E2E.row;
  try{const raw=await unseal(await pwKey(normRc(rc),ub64(row.rsalt),RC_ITER),row.wrc,user.id+"|rc");await useDek(raw,row);return true}catch(e){return false}
}
// lock the data key with a new password (after a password change, or after unlocking with the recovery key)
async function e2eRelockPw(password){
  if(!E2E.raw)return false;
  const salt=rnd(16),wpw=await lockWith(normPw(password),salt,PW_ITER,user.id+"|pw");
  const r=await sb.from("journal_keys").update({salt:b64(salt),iter:PW_ITER,wpw,updated_at:new Date().toISOString()}).eq("user_id",user.id);
  if(r.error)return false;Object.assign(E2E.row,{salt:b64(salt),iter:PW_ITER,wpw});return true;
}
async function e2eNewRecovery(){
  const rc=newRecovery(),rsalt=rnd(16),wrc=await lockWith(normRc(rc),rsalt,RC_ITER,user.id+"|rc");
  const r=await sb.from("journal_keys").update({rsalt:b64(rsalt),wrc,updated_at:new Date().toISOString()}).eq("user_id",user.id);
  if(r.error)throw r.error;Object.assign(E2E.row,{rsalt:b64(rsalt),wrc});return rc;
}
// Lost both the password lock and the recovery key: wipe the server copy and start a new encrypted journal from this device's copy.
async function e2eStartOver(password){
  for(const t of ["journal_inbox","journal_days","journal_config","journal_keys"]){const r=await sb.from(t).delete().eq("user_id",user.id);if(r.error&&t!=="journal_inbox")throw r.error}
  E2E.row=null;const s=await e2eSetup(password);
  if(s.rc){Object.keys(S.days).forEach(k=>markDirty(k));markDirty("cfg")}
  return s;
}
// open a sealed box from the phone's background sync: ephemeral P-256 public key (SPKI) · IV · AES-GCM, key from ECDH + HKDF-SHA256
async function openBox(s){
  const u=ub64(s),n=u[0]*256+u[1],epk=u.subarray(2,2+n),iv=u.subarray(2+n,14+n),ct=u.subarray(14+n);
  const pub=await crypto.subtle.importKey("spki",epk,{name:"ECDH",namedCurve:"P-256"},false,[]);
  const bits=await crypto.subtle.deriveBits({name:"ECDH",public:pub},E2E.priv,256);
  const hk=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);
  const k=await crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:new Uint8Array(0),info:te.encode(BOX_INFO)},hk,{name:"AES-GCM",length:256},false,["decrypt"]);
  return JSON.parse(td.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv},k,ct)));
}
// The same rules the server used to apply when background sync wrote straight into the journal.
function applyBgDays(days,today){
  let n=0;
  for(const k in days){
    const v=days[k];if(!/^\d{4}-\d{2}-\d{2}$/.test(k)||!isObj(v))continue;
    const d=JSON.parse(JSON.stringify(peek(k)||{w:"",h:{},s:"",sc:"",m:""}));
    if(!isObj(d.h))d.h={};
    const hs=isObj(d.hs)?d.hs:{},str=x=>x==null?"":String(x);let ch=false;
    const st=str(v.st);
    if(/^\d{1,6}$/.test(st)&&+st>0&&str(d.st)!==st&&(str(hs.st)!=="2"||(k===today&&+st>(+d.st||0)))){d.st=+st;ch=true}
    for(const f of ["s","w","sc"]){const x=str(v[f]);
      if(/^\d{1,3}(\.\d{1,2})?$/.test(x)&&(str(d[f])===""||str(hs[f])==="1")&&str(d[f])!==x){d[f]=x;hs[f]=1;ch=true}}
    if(isObj(v.h))for(const id in v.h){const nv=v.h[id];
      if(!/^[A-Za-z0-9_-]{1,40}$/.test(id)||typeof nv!=="number"||nv<1||nv>9999)continue;
      const ov=typeof d.h[id]==="number"?d.h[id]:d.h[id]===true?1:0;
      if(ov<nv){d.h[id]=nv;ch=true}}
    // unticks come only from the home-screen widget (never from the watch): a tap on a ticked plain habit there
    if(isObj(v.u))for(const id in v.u){const x=habitById(id);
      if(!/^[A-Za-z0-9_-]{1,40}$/.test(id)||(x&&x.n>1)||!d.h[id])continue;
      delete d.h[id];ch=true}
    if(ch){d.hs=hs;S.days[k]=d;pushDay(k);n++}
  }
  return n;
}
// a downloaded day, decrypted if needed (null if this device's key can't open it)
async function openDay(r){if(!isEnc(r.data))return r.data;if(!E2E.dek)return null;try{const v=await decVal(r.data,aadDay(r.day));v._t=r.data._t;return v}catch(e){return null}}
async function unpackAny(row){
  if(!isEnc(row.mantras))return unpackCfg(row);
  if(!E2E.dek)throw new Error("locked");
  const p=await decVal(row.mantras,aadCfg());unpackCfg({habits:p.h,mantras:{...p.m,_t:row.mantras._t}});
}
// After signing in (or opening the app signed in): make sure the journal can be encrypted before anything syncs.
// pw is the password just typed into Sign in, when there is one; it unlocks, or sets up, without asking again.
async function e2eAfterUser(pw){
  if(!user)return;
  await e2eCheck();
  if(E2E.st==="check"){status();setTimeout(()=>e2eAfterUser(pw),15000);return}   // couldn't reach the server: try again shortly
  if(E2E.st==="none"&&pw){try{const s=await e2eSetup(pw);if(s.again)return e2eAfterUser(pw);if(s.rc)recoveryModal(s.rc,true)}catch(e){E2E.st="none"}}
  else if(E2E.st==="locked"&&pw&&!(await e2eUnlockPw(pw))){if(!E2E.recov)setTimeout(()=>unlockModal("",pw),300)}
  else if((E2E.st==="none"||E2E.st==="locked")&&!E2E.recov)setTimeout(()=>unlockModal(),300);
  status();
  if(e2eOn()||E2E.st==="na"){pull();bgRefresh()}
}
let inboxBusy=false;
async function processInbox(){
  if(!e2eOn()||!E2E.priv||inboxBusy)return 0;
  inboxBusy=true;let n=0;
  try{
    const r=await sb.from("journal_inbox").select("id,box,created_at").order("id").limit(300);
    if(r.error||!r.data||!r.data.length)return 0;
    const done=[];
    for(const row of r.data){
      try{const p=await openBox(row.box);n+=applyBgDays(isObj(p.days)?p.days:{},dkDate(new Date(row.created_at)))}catch(e){}
      done.push(row.id);   // a box that can't be opened (sealed for an older key) is dropped too
    }
    if(done.length)await sb.from("journal_inbox").delete().in("id",done);
    if(n){cache();remoteChanged()}
  }finally{inboxBusy=false}
  return n;
}
// ================= sync (Supabase) =================
const CFG=window.HT_CONFIG||{};
let sb=null,user=null,chan=null,flushing=false,authErr="",failN=0;   // failN = consecutive failed syncs (drives the retry delay and the warning chip)
let dirty=[];try{dirty=JSON.parse(localStorage.getItem(KEY+".dirty")||"[]")}catch(e){}
const saveDirty=()=>{try{localStorage.setItem(KEY+".dirty",JSON.stringify(dirty))}catch(e){}};
const cloudConfigured=!!(CFG.SUPABASE_URL&&CFG.SUPABASE_ANON_KEY&&window.supabase);
// the chip's look follows its state: data-s = cta (sign in) | ok | busy | warn | off
function setSync(t,kind,tip){const el=$("sync");el.textContent=t;el.dataset.s=kind||"off";el.setAttribute("aria-label",tip||t)}
function status(){
  if(!cloudConfigured)return setSync("● Local only","off","Saved on this device only");
  if(!user)return setSync("Sign in","cta","Sign in to sync your journal between devices");
  if(E2E.st==="locked"||E2E.st==="none")return setSync("🔒 Locked","warn","Unlock your journal to sync it");
  if(!navigator.onLine)return setSync("◌ Offline","off","Offline. Changes sync when you're back online");
  if(dirty.length)return failN?setSync("⚠ Retry sync","warn","Couldn't sync. Tap to retry"):setSync("↻ Syncing…","busy","Syncing your changes");
  setSync("☁ Synced","ok","Everything is synced. Tap to sync now");
}
function markDirty(k){if(!dirty.includes(k)){dirty.push(k);saveDirty()}clearTimeout(markDirty.t);markDirty.t=setTimeout(flush,400);status()}
function pushDay(k){S.days[k]._t=Date.now();cache();markDirty(k);if(typeof remSoon==="function")remSoon()}
function pushConfig(){S._t=Date.now();cache();markDirty("cfg")}
async function flush(){
  if(!sb||!user||flushing||!navigator.onLine||!dirty.length||syncBlocked())return;
  flushing=true;
  try{
    const keys=[...dirty].slice(0,300);   // upload in batches, so a big history import goes up in manageable pieces
    // remember which version of each day we sent: anything edited while the upload is on its way stays queued for the next one
    const verOf=k=>k==="cfg"?S._t:(S.days[k]&&S.days[k]._t),sent={};keys.forEach(k=>sent[k]=verOf(k));
    const rows=[];
    for(const k of keys){if(k==="cfg"||!S.days[k])continue;
      rows.push({user_id:user.id,day:k,data:e2eOn()?await encVal(S.days[k],aadDay(k),S.days[k]._t):S.days[k],updated_at:new Date().toISOString()})}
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
    if(keys.includes("cfg")){const r=await sb.from("journal_config").upsert(e2eOn()?{user_id:user.id,habits:[],mantras:await encVal({h:S.habits,m:packCfg()},aadCfg(),S._t),updated_at:new Date().toISOString()}:{user_id:user.id,habits:S.habits,mantras:packCfg(),updated_at:new Date().toISOString()});if(r.error)throw r.error}
    dirty=dirty.filter(k=>!(keys.includes(k)&&verOf(k)===sent[k]));saveDirty();failN=0;
  }catch(e){failN++;if(failN===1)toast("Couldn't sync — will keep retrying")}
  flushing=false;status();
  if(dirty.length&&navigator.onLine)setTimeout(flush,failN?Math.min(300000,5000*2**(failN-1)):400);   // edits made mid-upload go right after; failures retry 5s, 10s, 20s … up to 5 min
}
async function pull(){
  if(!sb||!user)return;
  if(syncBlocked()){status();return}
  try{
    // the server hands back at most 1000 rows a request, so read the days in pages (years of imported history is well over that)
    const c=await sb.from("journal_config").select("*").maybeSingle(),d={data:[],error:null};
    for(let i=0;i<60;i++){const p=await sb.from("journal_days").select("day,data").order("day").range(i*1000,i*1000+999);if(p.error){d.error=p.error;break}d.data.push(...p.data);if(p.data.length<1000)break}
    if(c.error||d.error)throw(c.error||d.error);
    let changed=false;
    if(c.data){
      const rt=(c.data.mantras&&c.data.mantras._t)||0;
      if(rt>(S._t||0)){await unpackAny(c.data);changed=true}
      else if((S._t||0)>rt)markDirty("cfg");
      if(e2eOn()&&!isEnc(c.data.mantras))markDirty("cfg");   // written before encryption: upload it again, encrypted
      setObDone();
    }else markDirty("cfg");
    const remote={};
    for(const r of d.data){remote[r.day]=r.data;
      if(!S.days[r.day]||(r.data._t||0)>(S.days[r.day]._t||0)){const v=await openDay(r);if(v){S.days[r.day]=v;changed=true}}
      if(e2eOn()&&!isEnc(r.data))markDirty(r.day)}
    for(const k in S.days)if(!remote[k]||(S.days[k]._t||0)>(remote[k]._t||0))markDirty(k);
    cache();if(changed)remoteChanged();
    await processInbox();pulledAt=Date.now();
  }catch(e){toast("Couldn't reach the cloud")}
  status();flush();
}
function subscribe(){
  if(chan){sb.removeChannel(chan);chan=null}
  if(!user)return;
  chan=sb.channel("journal-"+user.id)
   .on("postgres_changes",{event:"*",schema:"public",table:"journal_days",filter:`user_id=eq.${user.id}`},p=>{
      const r=p.new;if(!r||!r.day)return;
      if(syncBlocked())return;
      if(!S.days[r.day]||(r.data._t||0)>(S.days[r.day]._t||0))openDay(r).then(v=>{if(v&&(!S.days[r.day]||(v._t||0)>(S.days[r.day]._t||0))){S.days[r.day]=v;cache();remoteChanged()}})})
   .on("postgres_changes",{event:"*",schema:"public",table:"journal_config",filter:`user_id=eq.${user.id}`},p=>{
      const r=p.new;if(!r)return;const rt=(r.mantras&&r.mantras._t)||0;
      if(syncBlocked())return;
      if(rt>(S._t||0))unpackAny(r).then(()=>{cache();remoteChanged()}).catch(()=>{})})
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"journal_inbox",filter:`user_id=eq.${user.id}`},()=>{processInbox()})
   .subscribe();
}
let linkErr=false;
async function initSync(){
  status();
  if(!cloudConfigured){maybeOnboard();return}
  let recov=false;   // the "forgot password" email link: read it before the client swallows the address
  try{const hp=new URLSearchParams(location.hash.slice(1));recov=hp.get("type")==="recovery";
    if(hp.get("error_description")||hp.get("error_code")){linkErr=true;history.replaceState(null,"",location.pathname+location.search)}}catch(e){}
  sb=supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
  const {data}=await sb.auth.getSession();
  user=data.session?data.session.user:null;
  sb.auth.onAuthStateChange((ev,session)=>{
    const u=session?session.user:null;const changed=(u&&u.id)!==(user&&user.id);user=u;
    if(changed){subscribe();if(user)setTimeout(()=>{const p=E2E.pw;E2E.pw=null;e2eAfterUser(p)},0);else forgetDek();status()}
    // the "forgot password" email link signs the person in; let them choose a new password right away
    if(ev==="PASSWORD_RECOVERY"){E2E.recov=true;setTimeout(()=>passwordModal(),400)}
  });
  subscribe();status();
  if(recov)E2E.recov=true;
  if(user){setObDone();e2eAfterUser()}else{maybeOnboard();if(isNativeApp()&&bgOn())bgDisable()}
  // the recovery event can fire before the listener above is attached, so also check the link itself
  if(recov&&user&&!(document.getElementById("np1")))setTimeout(()=>{if(!document.getElementById("np1"))passwordModal()},500);
  else if(recov&&!user&&!linkErr)setTimeout(()=>accountModal("That reset link didn't sign you in. It may have been used already: tap “Forgot password” for a fresh one.","in"),500);
  // an expired or already-used email link used to land on a blank page with the error only in the address bar
  if(linkErr)setTimeout(()=>accountModal("That email link is invalid or has expired. Sign in below, or tap “Forgot password” for a fresh one.",user?null:"in"),500);
}
window.addEventListener("online",()=>{status();pull()});
window.addEventListener("offline",status);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)pull()});

let pending=false;
const modalOpen=()=>$("ov").classList.contains("show");
function busy(){const a=document.activeElement;return !!(a&&a.matches&&a.matches("input,textarea,[contenteditable]"))}
function remoteChanged(){if(busy()||modalOpen())pending=true;else render()}
document.addEventListener("focusout",()=>setTimeout(()=>{if(pending&&!busy()&&!modalOpen()){pending=false;render()}},50));


// ================= settings, plans (habits per month) =================
const DEF_OPTS={unit:"kg",goal:7,f:{w:1,s:1,sc:1,m:1}};
function opts(){const o=S.opts||{};return{unit:o.unit||"kg",goal:o.goal||7,...(o.since?{since:o.since}:{}),f:{...DEF_OPTS.f,...(o.f||{})}}}
const mkOf=k=>k.slice(0,7);
const MON=[...Array(12)].map((_,i)=>cap1(new Date(2026,i,1).toLocaleDateString(LOC,{month:"short"}).replace(".","")));
const mkLabel=mk=>{const[y,m]=mk.split("-");return MON[+m-1]+" "+y};
const mkShift=(mk,n)=>{const[y,m]=mk.split("-").map(Number);const d=new Date(y,m-1+n,1);return `${d.getFullYear()}-${pad(d.getMonth()+1)}`};
// A month uses its own plan if it has one, otherwise the nearest earlier plan, otherwise the starting habits.
function planKeyFor(mk,strict){let best=null;for(const k in S.plans)if((strict?k<mk:k<=mk)&&(best===null||k>best))best=k;return best}
function habitsFor(mk){const k=planKeyFor(mk);return k?S.plans[k]:S.habits}
function inheritedFor(mk){const k=planKeyFor(mk,true);return k?S.plans[k]:S.habits}
const habitsForDay=k=>habitsFor(mkOf(k));
// ---- how often, and how much ----
// x.f  schedule: none = every day · {d:[1,3,5]} = only those weekdays (0 = Sunday) · {w:3} = any 3 days a week
// x.n  a number habit (8 glasses): a day stores the count and the habit is done once it reaches x.n · x.u its unit
const tgtOf=x=>x&&x.n>1?Math.min(999,Math.round(x.n)):1;
const isNum=x=>!!(x&&x.n>1);
const isWk=x=>!!(x&&x.f&&x.f.w>=1&&x.f.w<=6);
const wkDays=x=>x&&x.f&&Array.isArray(x.f.d)&&x.f.d.length&&x.f.d.length<7?x.f.d:null;
const valOf=(e,x)=>{const v=e&&e.h&&e.h[x.id];return v===true?1:(+v>0?+v:0)};
const hitOf=(e,x)=>valOf(e,x)>=tgtOf(x);
const wdOf=k=>{const[y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d).getDay()};
// paused habits: S.pz[id] = [[from, to]] (to "" = until resumed). A paused day is like a day the habit isn't due:
// never a miss, never breaks a streak, and left out of percentages.
const dateOfK=k=>{const[y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d)};
const pauseOf=(x,k)=>{const r=S.pz&&x&&S.pz[x.id];return Array.isArray(r)?r.find(([a,b])=>k>=a&&(!b||k<=b))||null:null};
// The first day that counts towards someone's habits: the day they set the app up, or their earliest ticked or rest day if that's
// earlier (filling in older days counts them). Days before someone started never count as missed. Watch history alone doesn't move it.
function startK(){if(_skS===S&&_sk!==undefined)return _sk;_skS=S;let m=(S.opts&&S.opts.since)||"";for(const k in S.days){const e=S.days[k];if(e&&(e.rest||(e.h&&Object.keys(e.h).length))&&(!m||k<m))m=k}return _sk=m}
const schedOn=(x,k)=>{if(pauseOf(x,k))return false;const w=wkDays(x);return !w||w.includes(wdOf(k))};   // its schedule and pauses only
const dueOn=(x,k)=>k>=startK()&&schedOn(x,k);   // ...and only from the day someone started
const monOf=k=>{const[y,m,d]=k.split("-").map(Number);const t=new Date(y,m-1,d);t.setDate(d-((t.getDay()+6)%7));return t};
function weekHits(x,k){const m=monOf(k);let n=0;for(let i=0;i<7;i++){const d=new Date(m);d.setDate(m.getDate()+i);if(hitOf(peek(dkDate(d)),x))n++}return n}
function weekPaused(x,k){const m=monOf(k);for(let i=0;i<7;i++){const d=new Date(m);d.setDate(m.getDate()+i);if(pauseOf(x,dkDate(d)))return true}return false}
// What a day is judged on: daily habits, weekday habits that are due that day, and weekly-target habits only on the
// days you did them (a bonus, never a miss: they're judged by the week instead).
const countedFor=k=>{const e=peek(k);return habitsForDay(k).filter(x=>dueOn(x,k)&&(!isWk(x)||hitOf(e,x)))};
const WD=[...Array(7)].map((_,i)=>cap1(new Date(2026,0,4+i).toLocaleDateString(LOC,{weekday:"short"}).replace(".","")));   // Sunday first (4 Jan 2026 is a Sunday)
function schedText(x){const w=wkDays(x);return isWk(x)?`${x.f.w}× a week`:w?[1,2,3,4,5,6,0].filter(i=>w.includes(i)).map(i=>WD[i]).join(" "):"Every day"}
// copy-on-write: edits go into this month's own plan, earlier months are never touched
// habit colour label: red holds 0 none, 1 red, 2 yellow, 3 green (older versions only knew 0 and 1, so red habits stay red)
const COLS=["","red","yellow","green"],colCls=x=>COLS[(x&&x.red|0)%4]||"",colName=x=>colCls(x)||"no colour";
// colour order for sorting: green, no colour, yellow, red ("keep an eye on") last
const colRank=x=>({3:0,0:1,2:2,1:3})[(x&&x.red|0)%4],byColour=l=>[...l].sort((a,b)=>colRank(a)-colRank(b));
function planFor(mk){if(!S.plans[mk])S.plans[mk]=structuredClone(habitsFor(mk));return S.plans[mk]}
function normalizePlan(mk){if(S.plans[mk]&&JSON.stringify(S.plans[mk])===JSON.stringify(inheritedFor(mk)))delete S.plans[mk]}
// every habit that has ever existed (newest definition wins) so history is never lost
function allHabits(){
  const m=new Map();const add=l=>l.forEach(h=>m.set(h.id,{...(m.get(h.id)||{}),...h}));
  add(S.habits);Object.keys(S.plans).sort().forEach(k=>add(S.plans[k]));
  return [...m.values()];
}
// compact form for syncing (plans + preferences travel inside the existing config row)
function packCfg(){
  const p={};for(const k in S.plans)p[k]=S.plans[k].map(h=>{const a=[h.id,h.name,h.red|0,h.e||""];if(h.f||h.n>1)a.push(h.f||0,h.n>1?h.n:0,h.u||"");return a});
  return{...S.mantras,_t:S._t,_o:S.opts||null,_p:p,_z:S.pz||{}};
}
function unpackCfg(row){
  const m={...row.mantras},rt=m._t||0,o=m._o,p=m._p||{};
  delete m._t;delete m._o;delete m._p;S.pz=isObj(m._z)?m._z:{};delete m._z;
  S.habits=row.habits;S.mantras=m;S.opts=o||S.opts;
  S.plans={};for(const k in p)S.plans[k]=p[k].map(a=>({id:a[0],name:a[1],red:(a[2]|0)%4,...(a[3]?{e:a[3]}:{}),...(isObj(a[4])?{f:a[4]}:{}),...(a[5]>1?{n:a[5]}:{}),...(a[6]?{u:a[6]}:{})}));
  S._t=rt;
  applyUi();
}

// ================= theme =================
function applyTheme(){
  const t=localStorage.getItem(KEY+".theme")||"auto";
  if(t==="auto")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;
}
try{applyTheme()}catch(e){}

// ================= look: font and text size (saved on this device only, since fonts differ per device) =================
const FONTS={
  hand:["Handwriting",'"Segoe Print","Bradley Hand","Comic Sans MS",cursive'],
  clean:["Clean",'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'],
  round:["Rounded",'"HT Rounded",ui-rounded,"SF Pro Rounded",system-ui,sans-serif'],
  serif:["Serif",'Georgia,"Iowan Old Style","Times New Roman",serif'],
  mono:["Typewriter",'ui-monospace,"SF Mono","Cascadia Mono","Courier New",monospace'],
};
const SIZES=[["Small",.9],["Normal",1],["Large",1.15],["Extra large",1.3]];
const UI_DEFAULT='system-ui,-apple-system,"Segoe UI",sans-serif';
function look(){try{return{f:"hand",all:0,s:1,...JSON.parse(localStorage.getItem(KEY+".look")||"{}")}}catch(e){return{f:"hand",all:0,s:1}}}
function saveLook(L,quiet){try{localStorage.setItem(KEY+".look",JSON.stringify(L))}catch(e){}applyLook();if(!quiet)setUi("lk",L)}
// look, theme and reminder time travel with your account (S.opts.ui) so phone and computer match.
// Reminders stay on or off per device, since each device has its own notification permission.
function setUi(k,v){S.opts=S.opts||{};S.opts.ui={...(S.opts.ui||{}),[k]:v};pushConfig()}
function applyUi(){
  const u=S.opts&&S.opts.ui;if(!u)return;
  try{
    if(u.lk&&JSON.stringify(u.lk)!==JSON.stringify(look()))saveLook(u.lk,true);
    if(u.lg&&u.lg!==langPref()&&setLang(u.lg,true))return;   // another device picked a different language: switch to it
    if(u.th&&u.th!==(localStorage.getItem(KEY+".theme")||"auto")){localStorage.setItem(KEY+".theme",u.th);applyTheme()}
    if(u.rt&&typeof remCfg==="function"){const r=remCfg();if(r.t!==u.rt){r.t=u.rt;localStorage.setItem(KEY+".rem",JSON.stringify(r));if(r.on)scheduleReminders()}}
  }catch(e){}
}
function applyLook(){
  const L=look(),r=document.documentElement.style,f=(FONTS[L.f]||FONTS.hand)[1];
  r.setProperty("--hand",f);r.setProperty("--ui",L.all?f:UI_DEFAULT);r.setProperty("--fs",String(L.s||1));
}
try{applyLook()}catch(e){}

// ================= game layer =================
const isRest=k=>!!(peek(k)&&peek(k).rest);
function dayXP(e,k){
  if(!e)return 0;let x=0;const hs=habitsForDay(k),cs=countedFor(k);
  for(const h of hs)if(hitOf(e,h))x+=10;
  if(cs.length&&cs.every(h=>hitOf(e,h)))x+=25;
  if(e.w!==""&&e.w!=null)x+=5; if(e.s!==""&&e.s!=null)x+=5; if(e.sc!==""&&e.sc!=null)x+=3; if(e.m)x+=5;
  return x;
}
const totalXP=()=>{let t=0;for(const k in S.days)t+=dayXP(S.days[k],k);return t};
const lvlFor=xp=>Math.floor(Math.sqrt(xp/60))+1;
const xpAt=l=>(l-1)*(l-1)*60;
let lastLevel=null;
function renderHUD(celebrate){
  const xp=totalXP(),l=lvlFor(xp),a=xpAt(l),b=xpAt(l+1);
  $("lvl").textContent="Lv "+l;
  $("xpfill").style.width=((xp-a)/(b-a)*100)+"%";
  $("xptxt").textContent=`${(b-xp).toLocaleString(LOC)} XP to Lv ${l+1}`;
  $("xpwrap").setAttribute("aria-label",`Level ${l}. ${xp.toLocaleString(LOC)} XP in total, ${(b-xp).toLocaleString(LOC)} to level ${l+1}. Tap for details`);
  $("xpwrap").dataset.xp=xp;
  if(celebrate&&lastLevel!==null&&l>lastLevel){toast(`🎉 Level up! You're Lv ${l}`);burst(innerWidth/2,90)}
  lastLevel=l;
}
$("xpwrap").onclick=()=>toast(`${(+$("xpwrap").dataset.xp).toLocaleString(LOC)} XP in total · +10 per habit, +25 for a perfect day, small bonuses for logging`);
$("xpwrap").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$("xpwrap").click()}};
// streak: unticked rest days neither add to nor break a streak
// days a habit isn't due (Mon/Wed/Fri habits on a Tuesday) are skipped the same way.
// Weekly-target habits count weeks: this week joins the streak once it's met, and an unfinished week never breaks it.
function habitById(id){return habitsForDay(dkDate(new Date())).find(x=>x.id===id)||allHabits().find(x=>x.id===id)||{id}}
// Streaks follow "never miss twice": one missed day (or week, for weekly habits) keeps the streak but adds
// nothing to it; a second miss in a row ends it. Rest days, paused days and days a habit isn't due are skipped.
// streakInfo(x) -> {n: days (or weeks) done in the streak, risk: the last due day was missed, so today ends it if missed too}
function streakInfo(id){
  const x=typeof id==="object"?id:habitById(id);
  if(isWk(x)){
    const m=monOf(dkDate(new Date()));let n=weekHits(x,dkDate(m))>=x.f.w?1:0,miss=false,risk=false,first=true;
    for(let i=0;i<520;i++){
      m.setDate(m.getDate()-7);const mk=dkDate(m);
      if(mk<dkDate(monOf(startK()||mk)))break;
      if(weekHits(x,mk)>=x.f.w){n++;miss=false}
      else if(weekPaused(x,mk)){}
      else{if(miss)break;miss=true;if(first)risk=true}
      first=false;
    }
    if(miss&&n===0)risk=false;
    return{n,risk:risk&&n>0&&!(weekHits(x,dkDate(new Date()))>=x.f.w)};
  }
  const d=new Date(),todayK=dkDate(d),doneToday=hitOf(peek(todayK),x);
  if(!doneToday)d.setDate(d.getDate()-1);
  let n=0,miss=false,risk=false,seenDue=false;
  for(let i=0;i<4000;i++){
    const k=dkDate(d),e=peek(k);
    if(k<startK())break;
    if(hitOf(e,x)){n++;miss=false;seenDue=true}
    else if((e&&e.rest)||!dueOn(x,k)){}
    else{if(miss)break;miss=true;if(!seenDue&&!doneToday)risk=true;seenDue=true}
    d.setDate(d.getDate()-1);
  }
  return{n,risk:risk&&n>0};
}
const streak=id=>streakInfo(id).n;
// mode 1: no warning (a past week's review); mode 2: a short "⚠" (habit cards, where space is tight). The warning only shows
// for a streak worth saving (2+).
const streakTxt=(x,mode)=>{const s=streakInfo(x),u=isWk(x)?"week":"day",w=s.risk&&s.n>1&&mode!==1;
  return s.n?`🔥 ${s.n} ${u}${s.n>1?"s":""}`+(w?(mode===2?" ⚠":" · "+tr(isWk(x)?"⚠ don't miss this week":"⚠ don't miss today")):""):"No streak yet"};
function toast(t,label,fn,ms){
  const e=$("toast");e.textContent=t;e.classList.toggle("act",!!fn);
  if(fn){const b=document.createElement("button");b.textContent=label;b.onclick=()=>{e.classList.remove("show");fn()};e.appendChild(b)}
  e.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("show"),ms||(fn?5000:2400));
}
// most recent logged value of a field before day k (used as a hint in empty boxes)
function lastVal(f,k){let best=null;for(const kk in S.days){const e=S.days[kk];if(kk<k&&e&&e[f]!==""&&e[f]!=null&&isFinite(+e[f])&&(best===null||kk>best[0]))best=[kk,e[f]]}return best?best[1]:""}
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
const doneCount=k=>{const e=peek(k);return e?countedFor(k).filter(h=>hitOf(e,h)).length:0};
const pctOf=k=>{const n=countedFor(k).length;return n?doneCount(k)/n:0};
const isPerfect=k=>{const cs=countedFor(k),e=peek(k);return cs.length>0&&cs.every(h=>hitOf(e,h))};
// tap a habit: a tick habit flips; a number habit goes up one (step -1 takes one off)
// returns true when this tap completed a perfect day
function toggle(k,id,step){
  const x=habitsForDay(k).find(q=>q.id===id)||habitById(id),e=day(k),was=isPerfect(k);
  if(isNum(x)){const v=Math.max(0,Math.min(9999,valOf(e,x)+(step||1)));if(v)e.h[id]=v;else delete e.h[id]}
  else if(e.h[id])delete e.h[id];else e.h[id]=1;
  pushDay(k);haptic();
  return !was&&isPerfect(k);
}
// what the small line under a habit says: progress, schedule and streak
function hbSub(x,k,e){
  const bits=[];
  if(isNum(x))bits.push(`${valOf(e,x)}/${tgtOf(x)}${x.u?" "+esc(x.u):""}`);
  const pz=pauseOf(x,k);
  if(pz)bits.push("⏸ Paused"+(pz[1]?" until "+shortDate(dateOfK(pz[1])):""));
  else if(isWk(x)){const w=weekHits(x,k);bits.push(w>=x.f.w?`✓ week done (${w}/${x.f.w})`:`${w}/${x.f.w} this week`)}
  else if(!schedOn(x,k))bits.push("Not due today · "+schedText(x));
  if(streak(x.id))bits.push(streakTxt(x,2));   // no "No streak yet" on every card: an empty line says the same
  return bits.join(" · ");
}


// ================= daily lines & mantras (Ted Lasso spirit) =================
// Written for this app in the spirit of the show's warmth, not copied from it.
const LINES=[
  "Believe.","Be a goldfish: forget the miss, play the next play.","Forget yesterday. Show up for today.",
  "Stay curious, skip the judging.","Small wins add up to a big season.","You don't need perfect. You need to show up.",
  "Trust the process, then trust yourself.","Today's job: one more good rep.","Be kind to everyone, yourself included.",
  "Every day is a new match. Lace up.","Be the teammate your future self thanks.","Missed a day? Shake it off, take the next kick.",
  "Hope is a habit too.","Progress is a team sport and you're the captain.","Keep showing up. That's the whole trick.",
  "Make today's version of you proud.","A good day is a few good habits in a row.","Warm heart, steady feet.",
  "Your streak is just belief with a calendar.","Rest is part of the game plan.","Be the energy you want in the locker room.",
  "Biscuits optional, consistency mandatory.","Play for the long season, not the single match.","Doing your best beats being the best.",
];
const dayNum=k=>{const[y,m,d]=k.split("-").map(Number);return Math.floor(Date.UTC(y,m-1,d)/864e5)};
const lineFor=k=>tr(LINES[((dayNum(k)%LINES.length)+LINES.length)%LINES.length]);
const mantraFor=mk=>S.mantras[mk]||tr(LINES[(((+mk.slice(0,4))*12+(+mk.slice(5,7))-1)*7)%LINES.length]);

// ================= today =================
function mini(p){
  const r=10,c=2*Math.PI*r;
  return `<svg class="mini" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="4"/><circle cx="14" cy="14" r="${r}" fill="none" stroke="${p>=1?"#2e7d32":"#e67e22"}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-p)}" transform="rotate(-90 14 14)"/></svg>`;
}
function changeDay(n){sel.setDate(sel.getDate()+n);renderToday()}
// One habit card. Number habits get a progress bar and a small − button beside the card (a button can't sit inside a button).
// Cards for habits that aren't due today, or weekly ones already met, are dimmed but still tappable.
function hbHTML(x,k,e,i){
  const hit=hitOf(e,x),v=valOf(e,x),t=tgtOf(x),num=isNum(x),off=!hit&&(!schedOn(x,k)||(isWk(x)&&weekHits(x,k)>=x.f.w));
  const st=(()=>{const s=stepsTarget(x);return s&&e.st>0?` · 👟 ${kfmt(e.st)}/${kfmt(s)}`:""})();
  const lab=num?` aria-label="${esc(x.name)}: ${v} of ${t}${x.u?" "+esc(x.u):""}${hit?", done":""}. Tap to add one"`:"";
  const b=`<button class="hb ${colCls(x)} ${hit?"done":""} ${off?"off":""}" ${i!=null&&i<10?`data-n="${(i+1)%10}"`:""} data-id="${esc(x.id)}" aria-pressed="${hit}"${lab}><span class="chk${num&&!hit?" cnt":""}">${num&&!hit?(v||"+"):"✓"}</span><span class="nm"><b>${x.e?`<span class="em">${esc(x.e)}</span> `:""}${esc(x.name)}</b><small>${hbSub(x,k,e)}${st}</small></span>${num&&v&&!hit?`<i class="pbar" style="width:${Math.round(v/t*100)}%"></i>`:""}</button>`;
  return num?`<div class="hbx">${b}<button class="hbm" data-m="${esc(x.id)}" aria-label="One less: ${esc(x.name)}"${v?"":" disabled"}>−</button></div>`:b;
}
// the line under the date once something is ticked: what's left, and a little push
const leftMsg=(n,f)=>n===1?"Just 1 habit left for a perfect day! ⭐":f>=.5?`Over halfway! ${n} habits left for a perfect day 🔥`:`Nice start! ${n} habits left for a perfect day`;
function renderToday(){
  const k=dkDate(sel),e=peek(k)||{h:{},w:"",s:"",sc:"",m:""},O=opts();
  const hs=habitsForDay(k),rest=!!e.rest;
  const now=new Date(),todayK=dkDate(now),isT=k===todayK;
  const done=doneCount(k),total=countedFor(k).length,p=total?done/total:0;
  const mon=new Date(sel);mon.setDate(mon.getDate()-((mon.getDay()+6)%7));
  let wk="";
  for(let i=0;i<7;i++){
    const d=new Date(mon);d.setDate(mon.getDate()+i);const dkk=dkDate(d);
    const ind=isRest(dkk)&&!doneCount(dkk)?`<span class="mini rs">${ic("moon")}</span>`:mini(pctOf(dkk));
    wk+=`<button class="wd ${dkk===k?"sel":""} ${dkk===todayK?"tdy":""} ${dkk>todayK?"future":""}" data-go="${dkk}" aria-label="${esc(d.toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long",year:"numeric"}))}"><span>${d.toLocaleDateString(LOC,{weekday:"narrow"})}</span><b>${d.getDate()}</b>${ind}</button>`;
  }
  const diff=Math.round((new Date(todayK)-new Date(k))/864e5);
  const sub=isT?sel.toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long"}):
    `${sel.toLocaleDateString(LOC,{day:"numeric",month:"long"})} · ${diff>0?diff+" day"+(diff>1?"s":"")+" ago":"in "+(-diff)+" day"+(diff<-1?"s":"")}`;
  const msg=!hs.length?"Add some habits to begin":!total?"Nothing due today":done===total?"Perfect day! ⭐":rest&&!done?"Rest day — your streaks are safe":done?leftMsg(total-done,done/total):"Tap a habit to tick it off";
  let h=(isT?"":`<div class="tdyrow"><button class="btn" id="gotoday">↩ Back to today</button></div>`)+`<div class="week">${wk}</div>`;
  // Home already greets, shows the quote, the ring and reminders: Today just says which day it is and how it's going
  h+=`<div class="head"><div class="txt"><h1>${isT?esc(tr("Today")):esc(cap1(sel.toLocaleDateString(LOC,{weekday:"long"})))}</h1><p>${esc(sub)}</p><p><b>${esc(total?done+"/"+total+" · ":"")}${esc(msg)}</b></p></div></div>`;
  // same as yesterday
  const yd=new Date(sel);yd.setDate(yd.getDate()-1);const yk=dkDate(yd);
  if(!done&&hs.length&&k<=todayK&&hs.some(x=>valOf(peek(yk),x)>0))h+=`<div class="tdyrow" style="justify-content:flex-start;margin:-4px 0 10px"><button class="btn" id="sameyd">↻ Same as yesterday</button></div>`;
  h+=`<div class="habits">`+hs.map((x,i)=>hbHTML(x,k,e,i)).join("")+`</div>`;
  if(!hs.length)h+=`<div class="card" style="text-align:center">No habits planned for ${esc(mkLabel(mkOf(k)))}. <button class="btn pri" id="addfirst">Plan habits</button></div>`;
  const fld=[];
  if(O.f.w)fld.push(`<div><label for="fw">⚖️ Weight (${O.unit})</label><input id="fw" type="number" step="0.1" inputmode="decimal" placeholder="${esc(lastVal("w",k))}" value="${esc(e.w)}"></div>`);
  if(O.f.s)fld.push(`<div><label for="fs">😴 Sleep (hours)</label><input id="fs" type="number" step="0.25" inputmode="decimal" placeholder="${esc(lastVal("s",k))}" value="${esc(e.s)}"></div>`);
  if(O.f.sc)fld.push(`<div><label for="fsc">💤 Sleep score${e.hs&&e.hs.sc===2?" (Samsung)":e.hs&&e.hs.sc?" (est.)":""}</label><input id="fsc" type="number" inputmode="numeric" value="${esc(e.sc)}"></div>`);
  h+=`<div class="card" style="margin-top:14px"><div class="chead"><h2>Daily log</h2><button class="btn ${rest?"pri":""}" id="restbtn" aria-pressed="${rest}">😴 Rest day</button></div>
    ${fld.length?`<div class="log" style="grid-template-columns:repeat(${fld.length},1fr)">${fld.join("")}</div>`:""}
    ${O.f.m?`<div class="mom"><label for="fm">Memorable moment</label><textarea id="fm" maxlength="500" placeholder="What made today worth remembering?">${esc(e.m)}</textarea></div>`:""}
    ${e.st?`<div class="chips"><span class="chip">👟 ${(+e.st).toLocaleString(LOC)} steps</span></div>`:""}</div>`;
  $("vToday").innerHTML=h;
  $("vToday").querySelectorAll(".wd").forEach(b=>b.onclick=()=>{const[y,m,d]=b.dataset.go.split("-");sel=new Date(+y,+m-1,+d);renderToday()});
  if($("addfirst"))$("addfirst").onclick=()=>habitsModal(mkOf(k));
  if($("gotoday"))$("gotoday").onclick=()=>{sel=new Date();renderToday()};
  if($("sameyd"))$("sameyd").onclick=()=>{
    const ye=peek(yk),dd=day(k);hs.forEach(x=>{const v=valOf(ye,x);if(v)dd.h[x.id]=isNum(x)?v:1});pushDay(k);haptic();renderHUD(true);renderToday();
    if(isPerfect(k)){toast("⭐ Perfect day! +25 XP");burst(innerWidth/2,200)}
  };
  $("restbtn").onclick=()=>{const dd=day(k);if(dd.rest)delete dd.rest;else dd.rest=1;pushDay(k);renderToday();toast(dd.rest?"Rest day on — streaks are safe":"Rest day off")};
  $("vToday").querySelectorAll(".hb").forEach(b=>b.onclick=()=>{
    if(k>todayK){toast("That day hasn't happened yet");return}
    const id=b.dataset.id,x=hs.find(q=>q.id===id)||{id},was=hitOf(peek(k),x),nm=x.name||"Habit";
    const perfect=toggle(k,id);renderHUD(true);
    const r=b.getBoundingClientRect();renderToday();
    if(perfect){toast("⭐ Perfect day! +25 XP");burst(r.left+r.width/2,r.top+r.height/2)}
    else if(isNum(x)){const v=valOf(peek(k),x);toast(`${nm}: ${v}/${tgtOf(x)}${x.u?" "+x.u:""}${!was&&v>=tgtOf(x)?" ✓":""}`,"Undo",()=>{toggle(k,id,-1);renderHUD(true);renderToday()})}
    else if(was)toast(nm+" unticked","Undo",()=>{toggle(k,id);renderHUD(true);renderToday()});
  });
  $("vToday").querySelectorAll(".hbm").forEach(b=>b.onclick=()=>{toggle(k,b.dataset.m,-1);renderHUD(false);renderToday()});
  // a short "✓ Saved" beside the label each time a box is saved, so it is clear nothing more is needed
  const saved=id=>{const box=$(id)&&$(id).parentNode;if(!box)return;let s=box.querySelector(".sv");
    if(!s){s=document.createElement("span");s.className="sv";s.setAttribute("role","status");box.appendChild(s)}s.innerHTML=`✓<i> ${esc(tr("Saved"))}</i>`;s.classList.remove("go");void s.offsetWidth;s.classList.add("go")};
  const f=(id,key)=>{
    const el=$(id);if(!el)return;let t;
    const mark=()=>el.classList.toggle("on",el.value.trim()!=="");mark();el.addEventListener("input",mark);
    // sensible limits so a typo (75 instead of 7.5 hours) can't wreck the charts and averages
    const lim=key==="w"?(O.unit==="lb"?[40,900]:[20,400]):key==="s"?[0,24]:key==="sc"?[0,100]:null;
    const what={w:"Weight",s:"Sleep",sc:"Sleep score"}[key];
    const bad=v=>lim&&v!==""&&!(+v>=lim[0]&&+v<=lim[1]);
    if(lim){el.min=lim[0];el.max=lim[1]}
    el.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{if(bad(el.value))return;setField(k,key,el.value);pushDay(k);renderHUD(false);saved(id)},600)};
    el.onchange=()=>{clearTimeout(t);
      if(bad(el.value)){const was=peek(k);el.value=was&&was[key]!=null?was[key]:"";toast(`${what} should be between ${lim[0]} and ${lim[1]}${key==="s"?" hours":key==="w"?" "+O.unit:""}`);return}
      setField(k,key,el.value);pushDay(k);renderHUD(true);renderToday();saved(id)};
  };
  f("fw","w");f("fs","s");f("fsc","sc");f("fm","m");
}
// swipe + keyboard between days
(function(){
  let sx=0,sy=0,tgt=null;
  const v=$("vToday");
  v.addEventListener("touchstart",e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY;tgt=e.target},{passive:true});
  v.addEventListener("touchend",e=>{
    if(tgt&&tgt.closest&&tgt.closest("input,textarea"))return;
    if(sx<28||sx>innerWidth-28)return; // leave the phone's edge-swipe "back" gesture alone
    const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;
    if(Math.abs(dx)>70&&Math.abs(dy)<50)changeDay(dx<0?1:-1);
  },{passive:true});
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&modalOpen()){closeModal();return}
    if(view==="today"&&!busy()&&!modalOpen()&&!$("ob").classList.contains("show")){
      if(e.key==="ArrowLeft")changeDay(-1);if(e.key==="ArrowRight")changeDay(1);
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.key==="t"||e.key==="T"){sel=new Date();renderToday()}
      // 1-9 tick the first nine habits, 0 the tenth
      if(/^[0-9]$/.test(e.key)){const b=document.querySelectorAll("#vToday .hb")[e.key==="0"?9:+e.key-1];if(b)b.click()}
    }
  });
})();

// ================= home (overview) =================
function latestVal(f){const t=dkDate(new Date());let b=null;for(const k in S.days){const e=S.days[k];if(k<=t&&e&&e[f]!==""&&e[f]!=null&&+e[f]>0&&(!b||k>b[0]))b=[k,+e[f]]}return b}
const agoText=k=>{const n=Math.round((new Date(dkDate(new Date()))-new Date(k))/864e5);return n<=0?"today":n===1?"yesterday":n+" days ago"};
// weight change compared with about a week before the latest weigh-in
function weightDelta(k0,v0){
  const base=new Date(k0);let best=null;
  for(const k in S.days){
    const e=S.days[k];if(!e||e.w===""||e.w==null||!(+e.w>0)||k>=k0)continue;
    const gap=Math.round((base-new Date(k))/864e5);if(gap<4||gap>10)continue;
    if(!best||Math.abs(gap-7)<Math.abs(best[1]-7))best=[+e.w,gap];
  }
  return best?v0-best[0]:null;
}
function renderHome(){
  const now=new Date(),todayK=dkDate(now),hs=habitsForDay(todayK),e=peek(todayK)||{h:{}},O=opts();
  const done=doneCount(todayK),total=countedFor(todayK).length,rest=isRest(todayK),p=total?done/total:0;
  const hr=now.getHours(),greet=hr<5?"Still up?":hr<12?"Good morning":hr<18?"Good afternoon":"Good evening";
  const msg=!hs.length?"Plan some habits to begin":!total?"Nothing due today":done===total?"Perfect day! ⭐":rest&&!done?"Rest day — your streaks are safe":done?leftMsg(total-done,done/total):"Tap a habit to tick it off";
  const R=32,C=2*Math.PI*R;
  let h=`<div class="head"><div class="txt"><h1>${esc(greet)}</h1><p>${esc(now.toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long"}))}</p><p><b>${esc(msg)}</b></p></div>
   <div class="ring ${total&&done===total?"full":""}"><svg viewBox="0 0 80 80"><circle class="bg" cx="40" cy="40" r="${R}"/><circle class="fg" cx="40" cy="40" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-p)}"/></svg><div class="num">${rest&&!done?"Rest":done+"/"+total}</div></div></div>`;
  h+=`<div class="qline">${esc(lineFor(todayK))}</div>`;
  // at most one prompt above the habits, the most useful first: yesterday left empty, the weekly review, last month's
  // recap, the daily check-in
  const prompts=[];
  // in the first week of a month: last month's recap, until it's been opened or dismissed
  const pmk=mkShift(mkOf(todayK),-1);
  if(now.getDate()<=7&&localStorage.getItem(KEY+".recap")!==pmk&&startK()&&startK()<=pmk+"-31"&&monthStats(pmk))prompts[2]=`<div class="card" style="margin:0 0 12px;padding:12px 14px;display:flex;gap:10px;align-items:center"><span style="font-size:24px;color:var(--accent-t)">${ic("flag")}</span><div style="flex:1"><b>Your ${esc(mkLabel(pmk))} recap is ready</b><br><small style="color:var(--muted)">How last month went, in one card</small></div><button class="btn pri" id="hrecap">See it</button><button class="btn" id="hrecapx" aria-label="Dismiss recap">✕</button></div>`;
  // weekly review: Sundays (this week) and Mondays (the week just gone), until it's been opened or dismissed
  const rw=reviewWeek(),wd=now.getDay();
  if((wd===0||wd===1)&&localStorage.getItem(KEY+".wrev")!==rw&&startK()&&startK()<=weekKeys(rw)[6]&&rangeStats(weekKeys(rw),3))prompts[1]=`<div class="card" style="margin:0 0 12px;padding:12px 14px;display:flex;gap:10px;align-items:center"><span style="font-size:24px;color:var(--accent-t)">${ic("spark")}</span><div style="flex:1"><b>Your week in review</b><br><small style="color:var(--muted)">${esc(weekLabel(rw))}</small></div><button class="btn pri" id="hweek">See it</button><button class="btn" id="hweekx" aria-label="Dismiss weekly review">✕</button></div>`;
  const rc=remCfg();
  if(total&&rc.on&&pastRemTime(rc)&&!loggedToday())prompts[3]=`<div class="card" style="margin:0 0 12px;padding:12px 14px;display:flex;gap:10px;align-items:center"><span style="font-size:22px;color:var(--accent-t)">${ic("bell")}</span><div><b>Daily check-in</b><br><small style="color:var(--muted)">You haven't logged today yet. Tick what you've done below.</small></div></div>`;
  const yd=new Date(now);yd.setDate(yd.getDate()-1);const yk=dkDate(yd);
  if(total&&!doneCount(yk)&&!isRest(yk)&&habitsForDay(yk).length&&Object.keys(S.days).some(x=>x<yk&&doneCount(x)>0))
    prompts[0]=`<div class="tdyrow" style="justify-content:flex-start;margin:-4px 0 10px"><button class="btn" id="hfill">${ic("pen")}Yesterday is empty — fill it in</button></div>`;
  h+=prompts.find(Boolean)||"";
  // habits still to do today, tickable right here
  // still to do today: due and not done (weekly ones only while the week's target isn't met yet)
  const todo=hs.filter(x=>dueOn(x,todayK)&&!hitOf(e,x)&&!(isWk(x)&&weekHits(x,todayK)>=x.f.w));
  if(!hs.length)h+=`<div class="card" style="text-align:center">No habits planned for ${esc(mkLabel(mkOf(todayK)))}. <button class="btn pri" id="hplan">Plan habits</button></div>`;
  else if(todo.length){
    h+=`<div class="chead" style="margin:4px 2px 8px"><h2>Next up</h2><button class="btn" id="hall">All habits ›</button></div><div class="habits">`+
      todo.map(x=>hbHTML(x,todayK,e)).join("")+`</div>`;
  }else h+=`<div class="card" style="text-align:center"><b>${rest&&!done?"Rest day. Nothing to do":!total?"Nothing due today":"All "+total+" habits done. Nice work."}</b></div>`;
  // best streaks right now
  const ss=hs.map(x=>[x,streak(x)]).filter(([x,n])=>n>=(isWk(x)?1:2)).sort((a,b)=>(b[1]*(isWk(b[0])?7:1))-(a[1]*(isWk(a[0])?7:1))).slice(0,3);
  if(ss.length)h+=`<div class="card"><div class="chead"><h2>Streaks</h2></div><div class="chips">${ss.map(([x])=>`<span class="chip">${streakTxt(x)} · ${esc(x.name)}</span>`).join("")}</div></div>`;
  h+=insightsCard(1,"home");
  // snapshot of the latest weight, sleep and steps
  const tiles=[],lw=O.f.w?latestVal("w"):null,ls=O.f.s?latestVal("s"):null,lst=latestVal("st");
  if(lw){const d=weightDelta(lw[0],lw[1]);tiles.push(`<div><b>${lw[1]} ${O.unit}</b><span>weight · ${d==null?agoText(lw[0]):(d>0?"▲ ":"▼ ")+Math.abs(d).toFixed(1)+" in a week"}</span></div>`)}
  if(ls){const sc=peek(ls[0]).sc;tiles.push(`<div><b>${ls[1]}h</b><span>sleep · ${ls[0]===todayK?"last night":agoText(ls[0])}${sc?" · score "+esc(sc):""}</span></div>`)}
  if(lst){tiles.push(`<div><b>${Math.round(lst[1]).toLocaleString(LOC)}</b><span>steps · ${lst[0]===todayK?"today":agoText(lst[0])} · goal ${kfmt(stepGoal())}</span></div>`)}
  // one card for the numbers: this week's completion, then the latest weight, sleep and steps
  const mon=new Date(now);mon.setDate(mon.getDate()-((mon.getDay()+6)%7));
  h+=weekCard(mon,todayK,tiles);
  $("vHome").innerHTML=h;
  const go=v=>()=>setView(v);
  if($("hplan"))$("hplan").onclick=()=>habitsModal(mkOf(todayK));
  if($("hall"))$("hall").onclick=()=>{sel=new Date();setView("today")};
  if($("hlog"))$("hlog").onclick=()=>{sel=new Date();setView("today")};
  if($("hmonth"))$("hmonth").onclick=()=>{cur=new Date();cur.setDate(1);setView("month")};
  if($("hfill"))$("hfill").onclick=()=>{sel=yd;setView("today")};
  if($("hweek")){$("hweek").onclick=()=>weekReviewModal(rw);$("hweekx").onclick=()=>{try{localStorage.setItem(KEY+".wrev",rw)}catch(e){}renderHome()}}
  if($("hins"))$("hins").onclick=()=>{setView("year");setTimeout(()=>{const c=document.querySelector("#vYear .ins");if(c)c.closest(".card").scrollIntoView({behavior:"smooth",block:"start"})},60)};
  if($("hrecap")){$("hrecap").onclick=()=>recapModal(pmk);$("hrecapx").onclick=()=>{try{localStorage.setItem(KEY+".recap",pmk)}catch(e){}renderHome();toast("Find it any time under More → Month recap")}}
  $("vHome").querySelectorAll(".hb").forEach(b=>b.onclick=()=>{
    const id=b.dataset.id,x=hs.find(q=>q.id===id)||{id},nm=x.name||"Habit",r=b.getBoundingClientRect();
    const perfect=toggle(todayK,id);renderHUD(true);renderHome();
    if(perfect){toast("⭐ Perfect day! +25 XP");burst(r.left+r.width/2,r.top+r.height/2)}
    else if(isNum(x)){const v=valOf(peek(todayK),x);toast(`${nm}: ${v}/${tgtOf(x)}${x.u?" "+x.u:""}${v>=tgtOf(x)?" ✓":""}`,"Undo",()=>{toggle(todayK,id,-1);renderHUD(true);renderHome()})}
    else toast(nm+" ✓","Undo",()=>{toggle(todayK,id);renderHUD(true);renderHome()});
  });
  $("vHome").querySelectorAll(".hbm").forEach(b=>b.onclick=()=>{toggle(todayK,b.dataset.m,-1);renderHUD(false);renderHome()});
}

// ================= year =================
let yr=new Date().getFullYear(),yHabit="all";
function renderYear(){
  const now=new Date(),todayK=dkDate(now);
  const jan1=new Date(yr,0,1),dec31=new Date(yr,11,31);
  const start=new Date(jan1);start.setDate(start.getDate()-((start.getDay()+6)%7));
  const yx=yHabit==="all"?null:habitById(yHabit);
  const isOn=k=>{const e=peek(k);if(!e)return 0;return yx?(hitOf(e,yx)?1:0):(habitsForDay(k).some(h=>hitOf(e,h))?1:0)};
  const level=k=>{
    if(yHabit!=="all")return isOn(k)?4:0;
    const p=pctOf(k);return p<=0?0:p<.34?1:p<.67?2:p<1?3:4};
  let cells="",months="",weeks=0,todayWeek=-1;
  for(const d=new Date(start);d<=dec31||((d.getDay()+6)%7)!==0;d.setDate(d.getDate()+1)){
    const wd=(d.getDay()+6)%7;
    if(wd===0){weeks++;let f1=null;for(let i=0;i<7;i++){const x=new Date(d);x.setDate(d.getDate()+i);if(x.getDate()===1&&x.getFullYear()===yr){f1=x;break}}months+=`<div>${f1?f1.toLocaleDateString(LOC,{month:"short"}):""}</div>`}   // label the week column that holds the 1st
    if(d.getFullYear()!==yr){cells+=`<span></span>`;continue}
    const k=dkDate(d);if(k===todayK)todayWeek=weeks-1;
    const rs=isRest(k)&&!isOn(k);
    cells+=`<button class="cell l${level(k)} ${rs?"rest":""} ${k>todayK?"fut":""} ${k===todayK?"tdy":""}" data-k="${k}" aria-label="${esc(d.toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long",year:"numeric"}))}${isOn(k)?", done":rs?", rest day":""}"></button>`;
  }
  let ticks=0,active=0,best=0,run=0,perfect=0,elapsed=0,miss=false;   // streaks: never miss twice (see streakInfo)
  for(const d=new Date(jan1);d<=dec31;d.setDate(d.getDate()+1)){
    const k=dkDate(d);if(k>todayK)break;if(k>=startK())elapsed++;
    const e=peek(k),hs=habitsForDay(k);
    if(e)ticks+=yx?(hitOf(e,yx)?1:0):hs.filter(h=>hitOf(e,h)).length;
    if(isOn(k)){active++;run++;miss=false;best=Math.max(best,run)}else if(k>=startK()&&!isRest(k)&&!(yx&&!dueOn(yx,k))){if(miss)run=0;miss=true}
    if(!yx&&isPerfect(k))perfect++;
  }
  let cur2=0;{const d=new Date();if(!isOn(dkDate(d)))d.setDate(d.getDate()-1);
    let ms=false;for(let i=0;i<4000;i++){const k=dkDate(d);if(k<startK())break;if(isOn(k)){cur2++;ms=false}else if(!isRest(k)&&!(yx&&!dueOn(yx,k))){if(ms)break;ms=true}d.setDate(d.getDate()-1)}}
  if(yx)cur2=streak(yx);
  const daysInYear=Math.round((dec31-jan1)/864e5)+1,den=yr<now.getFullYear()?daysInYear:yr>now.getFullYear()?1:elapsed;
  const AH=allHabits();
  const nowY=new Date().getFullYear();let h=`<div class="ynav"><button class="ibtn" id="yp" aria-label="Previous year">‹</button><b>${yr}</b><button class="ibtn" id="yn" aria-label="Next year">›</button></div>${yr!==nowY?`<div style="text-align:center;margin:-4px 0 10px"><button class="planbtn" id="ynow">↩ Back to ${nowY}</button></div>`:""}
   <select class="sel-habit" id="ysel" aria-label="Habit"><option value="all">All habits</option>${AH.map(x=>`<option value="${esc(x.id)}" ${x.id===yHabit?"selected":""}>${esc((x.e?x.e+" ":"")+x.name)}</option>`).join("")}</select>
   <div class="card"><div class="heat" id="heat"><div class="mrow">${months}</div><div class="grid">${cells}</div></div>
   <div class="legend"><span class="cell rest"></span> <span>rest day</span> &nbsp; <span>Less</span> <span class="cell"></span><span class="cell l1"></span><span class="cell l2"></span><span class="cell l3"></span><span class="cell l4"></span> <span>More</span></div></div>
   ${trendsHTML()}
   ${yHabit==="all"?insightsCard(8,"year"):""}
   ${!active&&!ticks?`<div class="card"><h2>${yHabit==="all"?"The year so far":"Habit stats"}</h2><p class="note" style="margin:0">Your stats fill in as you tick off habits.</p></div>`:`<div class="card"><h2>${yHabit==="all"?"The year so far":"Habit stats"}</h2><div class="stats">
    <div class="stat"><b>${ticks}</b><span>✕ marked</span></div>
    <div class="stat"><b>${active}</b><span>days active (${Math.round(active/den*100)}%)</span></div>
    <div class="stat"><b>🔥 ${best}</b><span>${yx&&isWk(yx)?"longest run of days":"best streak"}</span></div>
    <div class="stat"><b>${cur2}</b><span>current streak${yx&&isWk(yx)?" (weeks)":""}</span></div>
    ${yHabit==="all"?`<div class="stat"><b>⭐ ${perfect}</b><span>perfect days</span></div>`:""}
   </div></div>`}`;
  if(yHabit==="all"&&AH.length&&(active||ticks)){
    const rows=AH.map(x=>{
      // daily / weekday habits: share of due days done. Weekly ones: days done against the weekly target
      // (finished weeks count in full; this week only counts what you've done so far, so it can't drag the number down)
      let n=0,dn=0;for(const d=new Date(jan1);d<=dec31;d.setDate(d.getDate()+1)){const k=dkDate(d);if(k>todayK)break;
        const px=habitsForDay(k).find(q=>q.id===x.id);if(!px)continue;
        if(isWk(px)){if(((d.getDay()+6)%7===6||k===todayK)&&!weekPaused(px,k)){const w=weekHits(px,k);n+=Math.min(w,px.f.w);dn+=k===todayK?Math.min(w,px.f.w):px.f.w}}
        else if(dueOn(px,k)){dn++;if(hitOf(peek(k),px))n++}}
      return dn?`<div class="bar ${colCls(x)}"><span class="hand bn">${esc((x.e?x.e+" ":"")+x.name)}</span><div class="t"><i style="width:${Math.round(n/dn*100)}%"></i></div><em>${Math.round(n/dn*100)}%</em></div>`:"";
    }).join("");
    if(rows)h+=`<div class="card"><h2>By habit</h2><div class="bars">${rows}</div><p class="note">Each habit is measured only over the months it was on your plan.</p></div>`;
  }
  $("vYear").innerHTML=h;
  bindTrends();
  $("yp").onclick=()=>{yr--;renderYear()};
  $("yn").onclick=()=>{yr++;renderYear()};
  if($("ynow"))$("ynow").onclick=()=>{yr=new Date().getFullYear();renderYear()};
  $("ysel").onchange=()=>{yHabit=$("ysel").value;renderYear()};
  $("heat").querySelectorAll(".cell[data-k]").forEach(c=>c.onclick=()=>{const[y,m,d]=c.dataset.k.split("-");showDay(new Date(+y,+m-1,+d))});
  const heat=$("heat");fitHeat();if(todayWeek>=0)heat.scrollLeft=Math.max(0,heat.scrollWidth*(todayWeek/weeks)-heat.clientWidth/2);
}

// Size the heatmap squares so the whole year fills the card. Phones can't fit 53 weeks at a
// tappable size, so there it stays scrollable (and opens at today).
function fitHeat(){const h=$("heat");if(!h||!h.offsetParent)return;const wk=h.querySelector(".mrow").children.length||53,g=3;
  const min=matchMedia("(pointer:coarse)").matches?15:10;h.style.setProperty("--c",Math.max(min,Math.min(22,Math.floor((h.clientWidth-g*(wk-1))/wk)))+"px")}

// ================= trends (weight + sleep + steps) =================
let trendRange=90,trendW=0;   // trendW: the charts' real width in pixels, measured after the first draw
function seriesOf(field){
  const today=new Date();today.setHours(0,0,0,0);
  const ok=e=>e&&e[field]!==""&&e[field]!=null&&isFinite(+e[field])&&+e[field]>0;
  let first=null;for(const k in S.days)if(ok(S.days[k])&&(!first||k<first))first=k;
  if(!first)return{pts:[],days:1,from:today,clipped:false};
  const[fy,fm,fd]=first.split("-"),firstD=new Date(+fy,+fm-1,+fd);
  let from,clipped=false;
  if(trendRange===0)from=firstD;
  else{from=new Date(today);from.setDate(today.getDate()-trendRange+1);
    // don't draw weeks of empty chart before your first entry: start a couple of days before it instead
    const lead=new Date(firstD);lead.setDate(firstD.getDate()-2);if(lead>from){from=lead;clipped=true}}
  const days=Math.max(2,Math.round((today-from)/864e5)+1),pts=[];
  for(let i=0;i<days;i++){
    const d=new Date(from);d.setDate(from.getDate()+i);const k=dkDate(d),e=peek(k);
    if(ok(e))pts.push({i,k,d,v:+e[field]});
  }
  return{pts,days,from,clipped};
}
const movAvg=pts=>pts.map(p=>{const w=pts.filter(q=>q.i<=p.i&&q.i>p.i-7);return{i:p.i,v:w.reduce((a,q)=>a+q.v,0)/w.length}});
const shortDate=d=>d.toLocaleDateString(LOC,{day:"numeric",month:"short"});
// the start of the Trends range, with its year, so a range that reaches back into last year says so
function trendFromLabel(){let d=new Date();d.setHours(0,0,0,0);if(trendRange===0){let f=null;for(const k in S.days)if(!f||k<f)f=k;if(f){const[a,b,c]=f.split("-");d=new Date(+a,+b-1,+c)}}else d.setDate(d.getDate()-trendRange+1);return d.toLocaleDateString(LOC,{day:"numeric",month:"short",year:"numeric"})}
// Daily steps goal: the number in a "10,000 steps"-style habit, else 10,000.
const stepGoal=()=>{let g=0;for(const h of allHabits()){const t=stepsTarget(h);if(t>g)g=t}return g||10000};
const kfmt=n=>n>=1000?(Math.round(n/100)/10)+"k":String(Math.round(n));
// a "nice" step (1, 2, 2.5, 5 × 10ⁿ) so the axis reads 76.0 · 76.5 · 77.0 rather than 76.4 · 76.8
function niceStep(span,n){const raw=span/n,p=Math.pow(10,Math.floor(Math.log10(raw))),f=raw/p;return(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p}
// the line over a chart: a 7-day average when there are enough readings; with fewer (and always on 7D) weight gets a straight trend line through them instead
function lineMode(kind,s){const tK=dkDate(new Date()),ap=kind==="steps"?s.pts.filter(p=>p.k!==tK):s.pts;if(ap.length>=5&&s.days>8)return "avg";return kind==="weight"&&ap.length>=2?"trend":""}
function fitLine(a){const n=a.length,mx=a.reduce((t,p)=>t+p.i,0)/n,my=a.reduce((t,p)=>t+p.v,0)/n;let sxy=0,sxx=0;for(const p of a){sxy+=(p.i-mx)*(p.v-my);sxx+=(p.i-mx)*(p.i-mx)}const b=sxx?sxy/sxx:0;return x=>my+b*(x-mx)}
const keyLine=(kind,s)=>{const m=lineMode(kind,s);return m==="avg"?`<span class="kk"><i class="k-av"></i>7-day average</span>`:m==="trend"?`<span class="kk"><i class="k-av"></i>trend</span>`:""};
function chartSVG(kind,s){
  // drawn at its real on-screen width, so text and lines stay the same size on a phone and on a big monitor
  const W=Math.round(trendW||340),H=W>520?200:170,L=kind==="steps"?38:34,R=10,T=10,B=24,pw=W-L-R,ph=H-T-B,O=opts(),goal=kind==="steps"?stepGoal():O.goal;
  const vs=s.pts.map(p=>p.v);
  let lo,hi,step;
  if(kind==="steps"){lo=0;step=niceStep(Math.max(goal*1.1,...vs),4);hi=Math.ceil(Math.max(goal*1.1,...vs)/step)*step}
  else if(kind==="sleep"){lo=0;step=2;hi=Math.max(10,Math.ceil(Math.max(...vs)/2)*2)}
  else{const mn=Math.min(...vs),mx=Math.max(...vs),pad=Math.max(.4,(mx-mn)*.15);step=niceStep(mx-mn+pad*2,4);lo=Math.floor((mn-pad)/step)*step;hi=Math.ceil((mx+pad)/step)*step}
  const bar=kind!=="weight",X=i=>bar?L+pw/s.days*(i+.5):L+i/(s.days-1)*pw,Y=v=>T+ph-(v-lo)/(hi-lo)*ph;   // bars sit in the middle of their day, so the first one clears the axis numbers
  const dec=kind!=="weight"||step>=1?0:Math.abs(Math.round(step*10)-step*10)<1e-9?1:2;
  let g="";
  for(let v=lo;v<=hi+1e-9;v+=step){const y=Y(v);g+=`<line class="gl" x1="${L}" x2="${W-R}" y1="${y}" y2="${y}"/><text x="${L-6}" y="${y+3.5}" text-anchor="end">${kind==="steps"?kfmt(v):(+v.toFixed(2)).toFixed(dec)}</text>`}
  // date labels: as many as fit (about one per 90px), first and last always shown
  const wk=s.days<=8,nl=Math.max(2,Math.min(s.days,Math.floor(pw/(wk?40:90))+1));
  for(let j=0;j<nl;j++){const i=Math.round(j*(s.days-1)/(nl-1)),d=new Date(s.from);d.setDate(d.getDate()+i);
    g+=`<text x="${X(i)}" y="${H-6}" text-anchor="${bar&&wk?"middle":j===0?"start":j===nl-1?"end":"middle"}">${j===nl-1?"Today":wk?d.toLocaleDateString(LOC,{weekday:"short"}):shortDate(d)}</text>`}
  const unit=kind==="sleep"?"h":kind==="steps"?" steps":" "+O.unit;
  // today's steps are still counting, so today is drawn faded and left out of the average line
  const tK=dkDate(new Date()),live=p=>kind==="steps"&&p.k===tK,ap=s.pts.filter(p=>!live(p));
  const path=a=>a.map((p,j)=>(j&&p.i-a[j-1].i<=7?"L":"M")+X(p.i).toFixed(1)+" "+Y(p.v).toFixed(1)).join(" ");   // a gap of more than a week breaks the line rather than drawing straight across it
  const mode=lineMode(kind,s),showAvg=mode==="avg",avPath=showAvg?path(movAvg(ap)):"";
  let trPath="";if(mode==="trend"){const f=fitLine(ap),a=ap[0].i,b=ap[ap.length-1].i,cy=x=>Y(Math.max(lo,Math.min(hi,f(x)))).toFixed(1);trPath=`M${X(a).toFixed(1)} ${cy(a)} L${X(b).toFixed(1)} ${cy(b)}`}
  const tip=p=>esc(p.d.toLocaleDateString(LOC,{weekday:"short",day:"numeric",month:"short"})+" · "+(kind==="steps"?Math.round(p.v).toLocaleString(LOC):p.v)+unit+(live(p)?" so far today":"")+(kind!=="steps"&&peek(p.k)&&peek(p.k).hs&&peek(p.k).hs[kind==="sleep"?"s":"w"]?" · from watch":kind!=="steps"?" · typed":""));
  if(kind==="sleep"||kind==="steps"){
    const cw=pw/s.days,bw=Math.max(2,Math.min(16,cw*.72));
    g+=`<line class="tgt" x1="${L}" x2="${W-R}" y1="${Y(goal)}" y2="${Y(goal)}"/>`;
    for(const p of s.pts)g+=`<rect class="${live(p)?"bt":p.v>=goal?"bg":p.v>=(kind==="steps"?goal*.7:goal-1)?"bn":"br"}" x="${(X(p.i)-bw/2).toFixed(1)}" y="${Y(Math.min(p.v,hi)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0,Y(lo)-Y(Math.min(p.v,hi))).toFixed(1)}" rx="${Math.min(3,bw/3).toFixed(1)}"/>`;
    if(showAvg)g+=`<path class="avg" d="${avPath}"/>`;
    for(const p of s.pts)g+=`<rect class="hit" data-t="${tip(p)}" x="${(X(p.i)-Math.max(cw,10)/2).toFixed(1)}" y="${T}" width="${Math.max(cw,10).toFixed(1)}" height="${ph}"/>`;
  }else{
    if(s.pts.length>1)g+=`<path class="ln" d="${path(s.pts)}"/>`;
    if(showAvg)g+=`<path class="avg" d="${avPath}"/>`;
    if(trPath)g+=`<path class="avg" d="${trPath}"/>`;
    for(const p of s.pts)g+=`<circle class="pt" cx="${X(p.i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${s.pts.length>60?2:3.2}"/><circle class="hit" data-t="${tip(p)}" cx="${X(p.i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="10"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${kind} trend chart">${g}</svg>`;
}
function trendsHTML(){
  const O=opts();
  const st=seriesOf("st");
  if(!O.f.w&&!O.f.s&&!st.pts.length)return "";
  const rng=[[7,"7D"],[30,"30D"],[90,"90D"],[365,"1Y"],[0,"All"]];
  const chips=`<div class="rng">${rng.map(([v,l])=>`<button data-r="${v}" class="${trendRange===v?"on":""}">${l}</button>`).join("")}</div>`;
  const w=seriesOf("w"),s=seriesOf("s");
  const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
  let wh="",sh="";
  if(O.f.w){
    if(w.pts.length<2)wh=`<div class="empty">Log your weight on at least two days (Today → Daily log) to see your trend.</div>`;
    else{
      const v=w.pts.map(p=>p.v),first=v[0],last=v[v.length-1],ch=last-first;
      wh=`<div class="read" id="rd-w"></div><div class="tchart">${chartSVG("weight",w)}</div>
       <div class="tstats"><div><b>${last.toFixed(1)}</b><span>latest ${O.unit}</span></div><div><b>${ch>0?"+":""}${ch.toFixed(1)}</b><span>change</span></div><div><b>${Math.min(...v).toFixed(1)}</b><span>lowest</span></div><div><b>${Math.max(...v).toFixed(1)}</b><span>highest</span></div></div>
       <div class="key"><span class="kk"><i class="k-ln"></i>daily</span> ${keyLine("weight",w)}</div>`;
    }
    wh=`<div class="tsec"><h3 class="th">⚖️ Weight</h3>${wh}</div>`;
  }
  if(O.f.s){
    if(!s.pts.length)sh=`<div class="empty">Log your sleep hours (Today → Daily log) to see your trend.</div>`;
    else{
      const v=s.pts.map(p=>p.v),good=v.filter(x=>x>=O.goal).length;
      sh=`<div class="read" id="rd-s"></div><div class="tchart">${chartSVG("sleep",s)}</div>
       <div class="tstats"><div><b>${avg(v).toFixed(1)}h</b><span>average</span></div><div><b>${Math.round(good/v.length*100)}%</b><span>nights ≥ ${O.goal}h</span></div><div><b>${Math.max(...v)}h</b><span>longest</span></div><div><b>${Math.min(...v)}h</b><span>shortest</span></div></div>
       <div class="key"><span class="kk"><i class="k-bg"></i>${O.goal}h+</span> <span class="kk"><i class="k-bn"></i>${O.goal-1}–${O.goal}h</span> <span class="kk"><i class="k-br"></i>under ${O.goal-1}h</span> ${keyLine("sleep",s)}</div>`;
    }
    sh=`<div class="tsec"><h3 class="th">😴 Sleep</h3>${sh}</div>`;
  }
  let th="";
  if(st.pts.length){   // steps only appear once the watch has synced some (they can't be typed in)
    const tK=dkDate(new Date()),done=st.pts.filter(p=>p.k!==tK),v=(done.length?done:st.pts).map(p=>p.v),g=stepGoal(),hit=v.filter(x=>x>=g).length;   // today is still counting, so it isn't in the stats
    th=`<div class="tsec"><h3 class="th">👟 Steps</h3>
      <div class="read" id="rd-t"></div><div class="tchart">${chartSVG("steps",st)}</div>
      <div class="tstats"><div><b>${Math.round(avg(v)).toLocaleString(LOC)}</b><span>daily average</span></div><div><b>${Math.round(hit/v.length*100)}%</b><span>days ≥ ${g.toLocaleString(LOC)}</span></div><div><b>${Math.max(...v).toLocaleString(LOC)}</b><span>best day</span></div><div><b>${Math.round(v.reduce((a,b)=>a+b,0)).toLocaleString(LOC)}</b><span>total</span></div></div>
      <div class="key"><span class="kk"><i class="k-bg"></i>${g.toLocaleString(LOC)}+</span> <span class="kk"><i class="k-bn"></i>70%+</span> <span class="kk"><i class="k-br"></i>under 70%</span> <span class="kk"><i class="k-bt"></i>today so far</span> ${keyLine("steps",st)}</div></div>`;
  }
  return `<div class="card"><h2>Trends</h2>${chips}<p class="thint"><b class="trng">${trendFromLabel()} – <span>Today</span></b><br><span>Tap a chart to see a day's value</span></p><div class="tgrid">${wh}${sh}${th}</div></div>`;
}
function bindTrends(){
  const root=$("vYear"),tc=root.querySelector(".tchart");
  if(tc){const w=tc.clientWidth;if(w&&Math.abs(w-trendW)>6){trendW=w;const card=tc.closest(".card");const t=document.createElement("div");t.innerHTML=trendsHTML();card.replaceWith(t.firstElementChild)}}
  root.querySelectorAll(".rng button").forEach(b=>b.onclick=()=>{trendRange=+b.dataset.r;renderYear()});
  for(const id of["rd-w","rd-s","rd-t"]){
    const rd=$(id);if(!rd)continue;
    rd.closest(".tsec").querySelectorAll(".tchart .hit").forEach(h=>h.onclick=()=>{rd.textContent=h.dataset.t;rd.classList.add("on")});
  }
}

// ================= weekly summary (Today screen) =================
function wkStats(start,n,todayK){
  let done=0,poss=0,perf=0,sl=0,sn=0,sp=0,spn=0;
  for(let i=0;i<n;i++){
    const d=new Date(start);d.setDate(start.getDate()+i);const k=dkDate(d);if(k>todayK)break;
    const hs=countedFor(k),c=doneCount(k),e=peek(k);
    if(isRest(k)&&!c)continue;                       // rest days don't count against you
    poss+=hs.length;done+=c;if(isPerfect(k))perf++;
    if(e&&e.s!==""&&e.s!=null&&+e.s>0){sl+=+e.s;sn++}
    if(e&&e.st>0){sp+=+e.st;spn++}
  }
  return{done,poss,perf,pct:poss?Math.round(done/poss*100):null,sl:sn?sl/sn:null,sp:spn?sp/spn:null};
}
function weekCard(mon,todayK,latest){
  // latest (Home only): tiles for the latest weight, sleep and steps, shown as a second row in place of the averages
  const lrow=latest&&latest.length?`<div class="tstats" style="margin-top:8px;grid-template-columns:repeat(${latest.length},1fr)">${latest.join("")}</div>`:"";
  // days of this week that have happened; last week is compared over the same number of days
  const dd=Math.round((new Date(todayK)-new Date(dkDate(mon)))/864e5);   // whole days since Monday (both sides parsed the same way, so no timezone/DST drift)
  const n=Math.max(0,Math.min(7,dd+1));
  if(!n)return lrow?`<div class="card" style="margin-top:14px">${lrow}</div>`:"";
  const cur=wkStats(mon,n,todayK),prevStart=new Date(mon);prevStart.setDate(mon.getDate()-7);
  const isCur=dd>=0&&dd<7,nc=isCur?n-1:n;   // today is still in progress, so the comparison only uses finished days
  const prev=nc?wkStats(prevStart,nc,todayK):{pct:null},curC=nc?wkStats(mon,nc,todayK):{pct:null};
  if(cur.pct==null&&cur.sl==null&&cur.sp==null)return lrow?`<div class="card" style="margin-top:14px">${lrow}</div>`:"";
  const diff=curC.pct!=null&&prev.pct!=null&&prev.done>0?curC.pct-prev.pct:null;   // no comparison against a week where nothing was ticked (new user / didn't use the app)
  const dchip=diff==null?"":`<span class="chip" style="color:${diff>=0?"var(--good-t)":"var(--red-t)"}">${diff>=0?"▲":"▼"} ${Math.abs(diff)} pts vs last week</span>`;
  const tile=(v,l)=>`<div><b>${v}</b><span>${l}</span></div>`;
  return `<div class="card" style="margin-top:14px"><div class="chead"><h2>${isCur?"This week":"Week of "+shortDate(mon)}</h2>${dchip}</div>
    <div class="tstats"${lrow?' style="grid-template-columns:repeat(2,1fr)"':""}>${tile(cur.pct==null?"–":cur.pct+"%","completion")}${tile(cur.perf,"perfect days")}${lrow?"":tile(cur.sl==null?"–":cur.sl.toFixed(1)+"h","avg sleep")+tile(cur.sp==null?"–":Math.round(cur.sp).toLocaleString(LOC),"avg steps")}</div>${lrow}</div>`;
}

// ================= month (journal spread) =================
// shrink the month name until it fits between the arrows (long months, big text or a wide font would otherwise be cut off)
// The month name sits in its own span, so we can measure the text itself. A ResizeObserver re-fits it whenever that
// width changes, which also catches a phone font that arrives after the first paint (Android loads some lazily).
function fitMTitle(){
  const t=$("mtitle"),s=t&&t.firstElementChild;if(!s||!t.offsetParent)return;
  t.style.fontSize="";t.style.letterSpacing="";
  const W=()=>s.getBoundingClientRect().width,box=t.getBoundingClientRect().width,avail=box-6*box/Math.max(1,t.clientWidth),base=parseFloat(getComputedStyle(t).fontSize);   // both sides measured the same way, so zoom can't skew it
  if(W()<=avail)return;
  t.style.letterSpacing="0";const w=W();if(w<=avail)return;
  t.style.fontSize=Math.max(10,Math.floor(base*avail/w*10)/10)+"px";
}
const titleRO=window.ResizeObserver?new ResizeObserver(()=>{if(view==="month")requestAnimationFrame(fitMTitle)}):null;
function setMTitle(txt){const t=$("mtitle");t.innerHTML=`<span class="mt">${esc(txt)}</span>`;if(titleRO){titleRO.disconnect();titleRO.observe(t);titleRO.observe(t.firstElementChild)}fitMTitle()}
addEventListener("resize",()=>{if(view==="month")fitMTitle()});
if(document.fonts){document.fonts.ready.then(()=>{if(view==="month")fitMTitle()});document.fonts.addEventListener&&document.fonts.addEventListener("loadingdone",()=>{if(view==="month")fitMTitle()})}
function renderJournal(){
  const y=cur.getFullYear(),m=cur.getMonth(),n=new Date(y,m+1,0).getDate(),O=opts();
  const now=new Date(),isNow=now.getFullYear()===y&&now.getMonth()===m,td=now.getDate();
  const mk=`${y}-${pad(m+1)}`,hs=habitsFor(mk);
  setMTitle(MONTHS[m]+" "+y);
  $("mantra").textContent=mantraFor(mk);
  let h="";
  // on a phone the list sits above the grid, so it's a short box you scroll through (CSS), opened at today
  for(let d=1;d<=n;d++){const e=peek(dk(y,m,d)),t=isNow&&d===td?"tdy":"";
    h+=`<span class="${t}" data-go="${d}" title="Open this day">${d}</span><input data-d="${d}" maxlength="200" class="${t}" value="${esc(e?e.m:"")}" title="${esc(e?e.m:"")}" aria-label="Memorable moment, day ${d}">`}
  $("mm").innerHTML=h;
  { const mm=$("mm"),t=mm.querySelector("span.tdy");if(mm.scrollHeight>mm.clientHeight+1)mm.scrollTop=t?Math.max(0,mm.scrollTop+t.getBoundingClientRect().top-mm.getBoundingClientRect().top-mm.clientHeight/2):0 }
  $("mm").querySelectorAll("span").forEach(s=>s.onclick=()=>{showDay(new Date(y,m,+s.dataset.go))});
  $("mm").querySelectorAll("input").forEach(i=>i.onchange=()=>{const k=dk(y,m,+i.dataset.d);day(k).m=i.value;pushDay(k);renderHUD(true);renderQuests()});
  document.querySelector(".page.right .sleep").style.display=O.f.s?"":"none";
  // steps come from the watch, so their column only appears in months that have some
  let hasSt=false;for(let d=1;d<=n&&!hasSt;d++){const e=peek(dk(y,m,d));if(e&&e.st>0)hasSt=true}
  let t='<thead><tr><th class="dcol"></th>'+(O.f.w?`<th><div><span class="he">⚖️</span> Weight (${O.unit})</div></th>`:"");
  for(const hb of hs)t+=`<th class="${colCls(hb)}"><div>${hb.e?`<span class="he">${esc(hb.e)}</span> `:""}${esc(hb.name)}</div></th>`;
  t+=(O.f.s?`<th><div><span class="he">😴</span> Sleep (h)</div></th>`:"")+(O.f.sc?`<th class="red"><div><span class="he">💤</span> Sleep score</div></th>`:"")+(hasSt?`<th><div><span class="he">👟</span> Steps</div></th>`:"")+`</tr><tr class="line"><th class="dcol"></th>${O.f.w?"<th></th>":""}${hs.map(()=>"<th></th>").join("")}${O.f.s?"<th></th>":""}${O.f.sc?"<th></th>":""}${hasSt?"<th></th>":""}</tr></thead><tbody>`;
  const goalSt=stepGoal();
  for(let d=1;d<=n;d++){
    const k=dk(y,m,d),e=peek(k)||{h:{}},hl=(isNow&&d===td?"rowhl ":"")+(e.rest?"restrow":"");
    t+=`<tr class="${hl}"><td class="dcol ${isNow&&d===td?"tdy":""}" data-go="${d}" title="Open this day">${d}</td>`+(O.f.w?`<td class="num"><input type="number" step="0.1" data-k="${k}" data-f="w" value="${esc(e.w)}" aria-label="Weight, day ${d}"></td>`:"");
    for(const hb of hs){const v=valOf(e,hb),hit=v>=tgtOf(hb);
      t+=`<td class="${colCls(hb)} ${hit?"x":""} ${dueOn(hb,k)?"":"nd"}" data-k="${k}" data-h="${esc(hb.id)}"${isNum(hb)?` title="${v}/${tgtOf(hb)}${hb.u?" "+esc(hb.u):""}"`:""}>${isNum(hb)&&v&&!hit?`<span class="cv">${v}</span>`:""}</td>`}
    t+=(O.f.s?`<td class="num sep"><input type="number" step="0.25" data-k="${k}" data-f="s" value="${esc(e.s)}" aria-label="Sleep hours, day ${d}"></td>`:"")+
       (O.f.sc?`<td class="num"><input type="number" data-k="${k}" data-f="sc" value="${esc(e.sc)}" aria-label="Sleep score, day ${d}"></td>`:"")+
       (hasSt?`<td class="stc ${e.st>=goalSt?"hit":""}" title="Steps from your watch">${e.st>0?(+e.st).toLocaleString(LOC):""}</td>`:"")+"</tr>";
  }
  t+='</tbody><tfoot><tr><td class="dcol"></td>'+(O.f.w?"<td></td>":"")+hs.map(hb=>`<td title="current streak${isWk(hb)?" (weeks)":""}">🔥${streak(hb)}${isWk(hb)?"w":""}</td>`).join("")+"</tr></tfoot>";
  $("tbl").innerHTML=t;
  $("tbl").querySelectorAll("td.dcol[data-go]").forEach(c=>c.onclick=()=>{showDay(new Date(y,m,+c.dataset.go))});
  // a tap in the grid marks a number habit as fully done (or clears it); the exact count is set on Today
  $("tbl").querySelectorAll("td[data-h]").forEach(c=>c.onclick=()=>{if(c.dataset.k>dkDate(new Date())){toast("That day hasn't happened yet");return}
    const k=c.dataset.k,x=hs.find(q=>q.id===c.dataset.h)||habitById(c.dataset.h);let perfect;
    if(isNum(x)){const was=isPerfect(k),dd=day(k);if(hitOf(dd,x))delete dd.h[x.id];else dd.h[x.id]=tgtOf(x);pushDay(k);haptic();perfect=!was&&isPerfect(k);c.innerHTML=""}
    else perfect=toggle(k,x.id);
    c.classList.toggle("x",hitOf(peek(k),x));renderHUD(true);renderQuests();if(perfect)toast("⭐ Perfect day! +25 XP")});
  $("tbl").querySelectorAll("input").forEach(i=>i.onchange=()=>{setField(i.dataset.k,i.dataset.f,i.value);pushDay(i.dataset.k);renderHUD(true);drawSleep();renderQuests()});
  $("planm").innerHTML=ic("cal")+esc("Plan "+MON[m]+" habits");
  requestAnimationFrame(()=>{const p=$("pane");if(p)document.querySelectorAll(".mhint").forEach(h=>h.classList.toggle("fits",p.scrollWidth<=p.clientWidth+2))});   // no swipe hint when every column already fits
  { const n=new Date();$("mnow").hidden=(n.getFullYear()===y&&n.getMonth()===m);$("mrecap").hidden=!(y<n.getFullYear()||(y===n.getFullYear()&&m<n.getMonth()))||!monthStats(`${y}-${pad(m+1)}`); }
  drawSleep();renderQuests();alignSleep();
  // on a phone the table is its own scroll pane: start it at today, once per visit, so you don't begin at the 1st
  if(jScrolled!==mk){
    jScrolled=mk;const pane=$("pane");
    const bounded=getComputedStyle(pane).maxHeight!=="none";        // only the phone layout has a scroll box; on desktop the page itself scrolls
    if(!bounded)pane.scrollTop=0;
    else if(isNow&&pane.scrollHeight>pane.clientHeight+1){
      const row=$("tbl").querySelector("tbody tr.rowhl"),head=$("tbl").tHead.offsetHeight;
      if(row)pane.scrollTop=Math.max(0,row.offsetTop-head-row.offsetHeight*2);
    }else pane.scrollTop=0;
  }
}
let jScrolled="";
// The graph's first row must start exactly where the table's first row does, however tall the habit names make the header.
function alignSleep(){
  const lab=document.querySelector(".sleep .lab"),th=$("tbl").tHead;
  if(lab&&th&&th.offsetHeight){lab.style.height=th.offsetHeight+"px";if(view==="month")drawSleep()}
  syncList();
}
// Two-page layout: make the day list on the left use the table's exact row heights and start line, so day 11 is level with row 11.
function syncList(){
  const mm=$("mm"),pane=$("pane"),trs=[...$("tbl").querySelectorAll("tbody tr")];
  mm.style.gridTemplateRows="";mm.style.marginTop="";pane.style.paddingTop="";
  if(!matchMedia("(min-width:981px)").matches||!trs.length||!trs[0].offsetHeight||!mm.firstElementChild)return;
  mm.style.gridTemplateRows=trs.map(t=>t.getBoundingClientRect().height+"px").join(" ");
  const gap=()=>trs[0].getBoundingClientRect().top-mm.firstElementChild.getBoundingClientRect().top;   // + : table starts lower than the list
  // Never pull the list UP (it would sit on top of the mantra when that wraps onto several lines).
  // List higher than the table: push the list down. List lower than the table: push the table down instead.
  // Margins can collapse with the heading above, so measure again and correct what is left over.
  if(gap()>=0){
    let m=0;
    for(let i=0;i<4;i++){const r=gap();if(Math.abs(r)<.2)break;m+=r;mm.style.marginTop=m+"px"}
  }else{
    let p=parseFloat(getComputedStyle(pane).paddingTop)||0;
    for(let i=0;i<4;i++){const r=gap();if(Math.abs(r)<.2)break;p-=r;pane.style.paddingTop=p+"px"}
  }
}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{try{alignSleep()}catch(e){}});
addEventListener("resize",()=>{try{alignSleep()}catch(e){}});
function drawSleep(){
  const y=cur.getFullYear(),m=cur.getMonth(),n=new Date(y,m+1,0).getDate(),R=25,W=180,mx=10,goal=opts().goal;
  // Row positions come from the table itself, so the graph lines up whatever font the phone uses (rows can differ by a pixel or two).
  const trs=[...$("tbl").querySelectorAll("tbody tr")];
  const live=trs.length===n&&trs.every(t=>t.offsetHeight>0),base=live?trs[0].offsetTop:0;
  const top=d=>live?trs[d-1].offsetTop-base:(d-1)*R;                 // top edge of day d's row
  const mid=d=>live?top(d)+trs[d-1].offsetHeight/2:(d-.5)*R;
  const H=live?top(n)+trs[n-1].offsetHeight:n*R;
  const svg=$("sleepsvg");svg.setAttribute("height",H+6);
  let s="";
  let ax="";
  for(let i=0;i<=mx;i+=2){s+=`<line class="gl" x1="${i/mx*W}" y1="0" x2="${i/mx*W}" y2="${H}"/>`;ax+=`<span style="left:${i/mx*W}px">${i}</span>`}
  const axe=$("sleepax");if(axe)axe.innerHTML=ax;
  for(let d=1;d<=n;d++)s+=`<line class="gl" x1="0" y1="${top(d)}" x2="${W}" y2="${top(d)}"/>`;
  s+=`<line class="gl" x1="0" y1="${H}" x2="${W}" y2="${H}"/>`;
  const pts=[];
  for(let d=1;d<=n;d++){const e=peek(dk(y,m,d));if(e&&e.s!==""&&e.s!=null){const v=Math.min(mx,+e.s);pts.push([v/mx*W,mid(d),+e.s])}}
  if(pts.length>1)s+=`<polyline points="${pts.map(p=>p[0]+","+p[1]).join(" ")}" fill="none" class="ln" stroke-width="1.5"/>`;
  // goal met: filled green dot; within an hour: hollow ring; short: red triangle pointing down (shapes, so it reads without colour)
  for(const p of pts)s+=p[2]>=goal?`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#2e7d32"/>`:p[2]>=goal-1?`<circle class="dm" cx="${p[0]}" cy="${p[1]}" r="3.2"/>`:`<polygon points="${p[0]-4.2},${p[1]-3} ${p[0]+4.2},${p[1]-3} ${p[0]},${p[1]+4.2}" fill="#c0392b"/>`;
  svg.innerHTML=s;
}
function renderQuests(){
  const y=cur.getFullYear(),m=cur.getMonth(),n=new Date(y,m+1,0).getDate(),mk=`${y}-${pad(m+1)}`,hs=habitsFor(mk);
  let done=0,poss=0,perfect=0,logged=0,sl=0,sn=0,rests=0,stp=0,stn=0;
  const now=new Date(),last=(now.getFullYear()===y&&now.getMonth()===m)?now.getDate():(new Date(y,m+1,0)<now?n:0);
  for(let d=1;d<=last;d++){const k=dk(y,m,d),e=peek(k);
    const c=doneCount(k);
    if(e&&e.rest&&!c){rests++;continue}
    poss+=countedFor(k).length;
    if(e){done+=c;if(isPerfect(k))perfect++;if(hs.some(h=>valOf(e,h)>0))logged++;if(e.s!==""&&e.s!=null){sl+=+e.s;sn++}if(e.st>0){stp+=+e.st;stn++}}}
  const pc=poss?Math.round(done/poss*100):0;
  const best=hs.filter(h=>!isWk(h)).map(h=>[h.name,streak(h)]).sort((a,b)=>b[1]-a[1])[0];
  const sk=startK(),qFrom=sk>mk+"-99"?last+1:sk.slice(0,7)===mk?+sk.slice(8):1;   // days before someone started don't count
  // the same number tiles as Home's "This week"; a tile only shows when it has something to say
  const tile=(v,l,c)=>`<div${c?` class="${c}"`:""}><b>${v}</b><span>${l}</span></div>`;
  const tiles=[tile(`${pc}%`,"completion"),tile(`⭐ ${perfect}`,"perfect days"),tile(`${logged}/${Math.max(0,last-qFrom+1)}`,"days logged")];
  if(rests)tiles.push(tile(`😴 ${rests}`,"rest days"));
  if(sn)tiles.push(tile(`${(sl/sn).toFixed(1)}h`,"avg sleep"));
  if(stn)tiles.push(tile(Math.round(stp/stn).toLocaleString(LOC),"avg steps"));
  if(tiles.length%3)tiles[tiles.length-1]=tiles[tiles.length-1].replace("<div","<div style=\"grid-column:span "+(4-tiles.length%3)+"\""); // no empty slot at the end of a row
  $("quests").innerHTML=last?`<h3>This month</h3><div class="mbar" role="img" aria-label="${pc}%"><i style="width:${pc}%"></i></div><div class="tstats qt">${tiles.join("")}`+
   (best&&best[1]?tile(`🔥 ${best[1]}`,`best streak · ${esc(best[0])}`,"wide"):"")+`</div>`:"";
  setFace(last?pc:null,perfect,logged,last);
}
// the face beside the monthly quote reacts to how the month is going, and picks a different one of its mood each day
const FACES=[[0,["🌱","🐣","🚀","🎬"],"Fresh start. Every tick counts from here."],[1,["😴","🫠","🥱","🐢"],"Slow going so far. One habit today turns it round."],
 [30,["😐","🙃","🤔","💪"],"Getting there. Keep stacking days."],[55,["🙂","😊","👍","🌤️"],"Solid month so far."],[75,["😄","😎","🤩","💫"],"Great month. Keep it rolling."],
 [90,["🔥","🏆","👑","🚀"],"On fire. This is a standout month."]];
function setFace(pc,perfect,logged,last){
  const f=document.querySelector(".mantra .face");if(!f)return;
  let tier,txt;
  if(pc==null){f.textContent="🗓️";f.title="This month hasn't started yet";f.setAttribute("aria-label",f.title);return}
  if(!logged)tier=FACES[0];else tier=[...FACES].reverse().find(t=>t[0]>0&&pc>=t[0])||FACES[1];
  const pick=tier[1][(new Date().getDate()+cur.getMonth())%tier[1].length];
  f.textContent=pick;txt=`${tr(tier[2])} (${tr(pc+"% so far")}${perfect?", "+tr(`${perfect} perfect day${perfect>1?"s":""}`):""})`;
  f.title=txt;f.setAttribute("aria-label",txt);f.setAttribute("role","img");
}

// ================= sheets =================
let lastFocus=null;
// While a sheet or the setup wizard is open, everything behind it is inert: Tab and screen readers stay inside it.
function setBackdrop(on){for(const s of [".hud","main",".nav"]){const e=document.querySelector(s);if(e)e.inert=on}}
// Sheets opened from More get a "‹ More" button, and the phone's Back returns to More; Done still closes everything.
let modalParent=null,wnOpen=false;
function openModal(html){
  wnSeen();   // another sheet replaces What's new: it was seen
  if(modalParent&&!html.includes("data-back>")){const pl=tr(modalParent.label||"More");html=`<button class="mback" id="mback" aria-label="${esc(tf("Back to {0}",pl))}">${ic("back")}<span>${esc(pl)}</span></button>`+html}
  if(typeof closeEmoji==="function")closeEmoji();
  // one history entry per open sheet, so the phone's Back button closes the sheet instead of leaving the app
  if(!modalOpen()){lastFocus=document.activeElement;try{history.pushState({m:1},"")}catch(e){}}
  $("modal").innerHTML=html;$("ov").classList.add("show");setBackdrop(true);
  const mh=$("modal").querySelector("h2");if(mh){mh.id="modaltitle";$("modal").setAttribute("aria-labelledby","modaltitle")}else $("modal").removeAttribute("aria-labelledby");
  if($("mback"))$("mback").onclick=()=>{const p=modalParent;if(p)p()};
  const f=$("modal").querySelector("input,button");if(f&&!matchMedia("(pointer:coarse)").matches)f.focus();
}
function doClose(){wnSeen();modalParent=null;setTimeout(rcGuard,0);if(typeof closeEmoji==="function")closeEmoji();$("ov").classList.remove("show");setBackdrop(typeof obOpen==="function"&&!!obOpen());pending=false;render();if(lastFocus&&lastFocus.focus&&document.contains(lastFocus))try{lastFocus.focus()}catch(e){}}
function rcGuard(){if(E2E.rcShow)setTimeout(()=>{if(E2E.rcShow&&!modalOpen())recoveryModal(E2E.rcShow.rc,E2E.rcShow.first)},80)}
function closeModal(){modalParent=null;if(history.state&&history.state.m)history.back();else doClose()}
// History stack: [root] [home = Home screen] [today/month/year view] [sheet]. So Back closes a sheet, then returns to Home,
// and from Home asks once more before leaving the app (the phone's Back otherwise just closes it).
let navBack=false,exitArmed=0;
window.addEventListener("popstate",()=>{
  if(navBack){navBack=false;return}
  // phone Back inside a sheet with its own Back button (habit options, delete, unit switch...): use it
  {const bk=modalOpen()&&document.querySelector("#modal [data-back]");if(bk){try{history.pushState({m:1},"")}catch(e){}bk.click();return}}
  if(modalOpen()&&modalParent){const p=modalParent;try{history.pushState({m:1},"")}catch(e){}p();return}   // phone Back inside a sheet from More: back to More
  if(modalOpen()){doClose();return}
  if(typeof ob!=="undefined"&&ob&&ob.step>0&&obOpen()){ob.step--;obRender();$("ob").scrollTo(0,0);return}
  if(typeof ob!=="undefined"&&obOpen())return;
  const s=history.state||{};
  if(s.root){
    if(exitArmed&&Date.now()-exitArmed<2500){exitArmed=0;const A=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.App;if(A)A.exitApp();else history.back();return}   // second press: really leave
    exitArmed=Date.now();try{history.pushState({home:1},"")}catch(e){}
    toast("Press Back again to exit");return;
  }
  if(drillFrom&&view==="today"){try{history.pushState({v:drillFrom.v},"")}catch(e){}undrill();return}
  if(view!=="home")setView("home",true);
});

// install as an app (Android/desktop Chrome prompt; iPhone needs the Share menu)
let deferredInstall=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e});
window.addEventListener("appinstalled",()=>{deferredInstall=null;toast("Installed 🎉")});
const isStandalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
function installModal(){
  openModal(`<h2>Add to Home Screen</h2><p>Open the Share button in Safari (the square with an arrow), scroll down and tap <b>Add to Home Screen</b>. The journal then opens full-screen like an app and works offline.</p><div class="rowm"><button class="btn pri" id="iclose">Got it</button></div>`);
  $("iclose").onclick=closeModal;
}
async function doInstall(){
  if(deferredInstall){const p=deferredInstall;deferredInstall=null;p.prompt();try{await p.userChoice}catch(e){}closeModal()}
  else installModal();
}
$("ov").onclick=e=>{if(e.target===$("ov"))closeModal()};
const viewMonthKey=()=>view==="month"?`${cur.getFullYear()}-${pad(cur.getMonth()+1)}`:mkOf(view==="today"?dkDate(sel):dkDate(new Date()));

function moreModal(){
  modalParent=null;
  const th=localStorage.getItem(KEY+".theme")||"auto",rem=remCfg(),rcLast=recapMonths()[0];
  // one row: icon, label, current value on the right, chevron
  const row=(id,icon,label,val)=>`<button id="${id}"><span>${ic(icon)}</span><b>${label}</b>${val?`<i>${val}</i>`:""}${ic("chev","chv")}</button>`;
  const grp=(title,rows)=>`<h3 class="mgh">${title}</h3><div class="mgl">${rows}</div>`;
  openModal(`<h2>More</h2><div class="mg">
   ${grp("Your habits",
     row("mh","cal","Plan habits","")+
     row("mr","bell","Daily reminder",rem.on?esc(rem.t):"")+
     row("mwr","history","Weekly review",esc(weekLabel(reviewWeek(),1)))+
     (rcLast?row("mrc","spark","Month recap",esc(mkLabel(rcLast))):""))}
   ${grp("Sync",
     row("ma","cloud",user?"Account & sync":"Sign in & sync",user?esc(user.email):"")+
     row("mw","watch","Watch sync","")+
     (!isStandalone()&&(deferredInstall||isIOS())?row("mi","phone","Install app",""):""))}
   ${grp("Appearance",
     row("mp","prefs","Preferences",esc(langPref()==="auto"?tf("Auto ({0})",LANGS[LANG]):LANGS[LANG]))+
     `<div class="mrow"><span>${ic(th==="dark"?"moon":"theme")}</span><b>Theme</b><div class="seg" role="group" aria-label="Theme">${["auto","light","dark"].map(k=>`<button data-th="${k}" aria-pressed="${k===th}">${{auto:"Auto",light:"Light",dark:"Dark"}[k]}</button>`).join("")}</div></div>`
   )}
   ${grp("About",
     row("mb","data","Your data","")+
     row("mab","spark","About",""))}
   </div>
   <div class="rowm"><button class="btn pri" id="mc">Close</button></div>`);
  $("mc").onclick=closeModal;
  const sub=f=>()=>{modalParent=moreModal;f()};
  $("mh").onclick=sub(()=>habitsModal(viewMonthKey()));
  $("mp").onclick=sub(()=>prefsModal());
  if($("mi"))$("mi").onclick=doInstall;
  $("ma").onclick=sub(()=>accountModal("",user?null:"in"));
  $("mb").onclick=sub(()=>dataModal());
  $("mab").onclick=sub(()=>aboutModal());
  $("mw").onclick=sub(()=>watchModal());
  $("mr").onclick=sub(()=>reminderModal());
  $("mwr").onclick=sub(()=>weekReviewModal());
  if($("mrc"))$("mrc").onclick=sub(()=>recapModal());
  document.querySelectorAll(".seg [data-th]").forEach(b=>b.onclick=()=>{
    const n=b.dataset.th;try{localStorage.setItem(KEY+".theme",n)}catch(e){}applyTheme();setUi("th",n);
    document.querySelectorAll(".seg [data-th]").forEach(x=>x.setAttribute("aria-pressed",x===b));
    b.closest(".mrow").querySelector("span").innerHTML=ic(n==="dark"?"moon":"theme");
  });
}
// Plain-English privacy notice; the same text is in PRIVACY.md in the repo.
function privacyModal(){
  openModal(`<h2>Privacy</h2><div class="priv">
   <h3>What's stored</h3>
   <ul><li>Your email and password. Sign-in is handled by Supabase, which keeps the password scrambled, so nobody can read it.</li>
   <li>Your habits, ticks, rest days, notes and mantras, plus weight, sleep, sleep score and steps, and your settings. All of it is <b>encrypted on your device</b> before it's uploaded, locked with your password.</li>
   <li>A recovery key, shown to you once, can also unlock it. Neither your password nor the recovery key is stored anywhere.</li>
   <li>A copy on this device, so the app works offline.</li></ul>
   <h3>Watch data (Android app)</h3>
   <ul><li>Only daily totals are uploaded: steps, sleep hours, sleep score and weight. No heart rate, location, workouts or minute-by-minute records.</li>
   <li>Background sync seals these totals on your phone so only your own devices can open them. Its device key can do nothing else, and signing out or turning it off removes it.</li></ul>
   <h3>Who can see it</h3>
   <ul><li>Other users can't. Each account can only read and change its own data.</li>
   <li>The app's owner can't either. The database only holds your journal encrypted. The owner can see your email, which days have entries and when they changed, but not what's in them.</li>
   <li>That also means nobody can rescue your journal if you forget your password <b>and</b> lose your recovery key.</li>
   <li>As with any web app, this relies on the app's code doing what it says. The code is public on GitHub for anyone to check.</li></ul>
   <h3>What the app doesn't do</h3>
   <ul><li>No ads, no tracking or analytics, no selling or sharing of your data.</li></ul>
   <h3>Outside services</h3>
   <ul><li>Supabase stores accounts and journals.</li>
   <li>Cloudflare Turnstile runs the "are you human?" check when you sign up, sign in or reset your password.</li>
   <li>GitHub Pages hosts the app's files.</li></ul>
   <h3>Your control</h3>
   <ul><li>More → Your data: download everything, or delete your account and all its data for good.</li>
   <li>Without an account, everything stays on this device only.</li></ul></div>
   <div class="rowm sp"><button class="btn" id="pvd">${ic("data")} Your data</button><button class="btn pri" id="pvc">Done</button></div>`);
  $("pvc").onclick=closeModal;
  $("pvd").onclick=()=>dataModal();
}
// ================= what's new =================
// Shown once after an update (newest first). Add an entry at the top for each release worth telling people about:
// a few short lines in plain words. People who have just installed don't see it; it's always in More → What's new.
// Each line is translated like any other text: add it to i18n.js (es, fr, de, pt) and to the end of every lang/*.js file.
const WHATS_NEW=[
 {v:"2027-01-01",items:[
  "New: Month recap is now under More, with arrows to look back at earlier months. Dismissing it on Home no longer hides it for good.",
 ]},
 {v:"2026-12-17.7",items:[
  "New: one tap sorts your habits by colour in the planner, with green first and red (\"keep an eye on\") last. New setups start sorted this way.",
 ]},
 {v:"2026-12-17.6",items:[
  "Easier for colour-blind eyes: the planner's colour dots have a shape (● green, ◆ yellow, ■ red), and charts no longer rely on red and green alone.",
 ]},
 {v:"2026-12-17.5",items:[
  "Home now says how many habits are left for a perfect day, and Month's \"This month\" is a set of tiles with a progress bar.",
 ]},
 {v:"2026-12-17.4",items:[
  "Clearer setup: the last step now covers backing up, the daily reminder, watch sync and the home-screen widget. Watch sync works with any watch or fitness app that shares with Health Connect, not just Samsung.",
 ]},
 {v:"2026-12-17.3",items:[
  "Insights reworked: days you didn't log no longer count as misses, so odd \"100% vs 0%\" patterns are gone. New ones follow each habit's last 2 weeks, sleep and steps, and weight, each with a small chart and a tip. Home shows a different one each day.",
 ]},
 {v:"2026-12-17.2",items:[
  "Daily log: each box shows ✓ Saved as soon as what you typed is saved, and filled boxes get a green edge. There's no button to press.",
 ]},
 {v:"2026-12-17",items:[
  "If background sync fails, the app now tells you once, with a button to see the details.",
 ]},
 {v:"2026-12-16.12",items:[
  "Android widget: tapping its title now always opens today's page, even if the app was left on another page. Install the newest Android app to get it.",
 ]},
 {v:"2026-12-16.11",items:[
  "Memorable moments on a phone: every day of the month is back, in a short list you scroll through, opened at today.",
 ]},
 {v:"2026-12-16.10",items:[
  "Less clutter: Today no longer repeats what Home shows, Month on a phone lists only days with a moment, and Trends has one tap hint instead of three.",
 ]},
 {v:"2026-12-16.9",items:[
  "Tidier Home: all of today's habits in one list, one reminder card at a time, and this week's numbers in a single card.",
  "Simpler More menu: fonts and language are now inside Preferences, and What's new and Privacy are under About.",
 ]},
 {v:"2026-12-16.8",items:[
  "Android widget: tap a ticked habit to untick it. Install the newest Android app to get it.",
 ]},
 {v:"2026-12-16.7",items:[
  "Android widget: the habit list now scrolls, so you can tick every habit due today. Install the newest Android app to get it.",
 ]},
 {v:"2026-12-16.6",items:[
  "Android app: a home-screen widget shows today's habits. Tap one to tick it off without opening the app. Install the new Android app, then add it from your home screen's widget list.",
 ]},
 {v:"2026-12-16.5",items:[
  "The monthly quote on the Month page has a softer, cleaner look.",
 ]},
 {v:"2026-12-16.4",items:[
  "Insights: patterns between your habits, sleep and steps, on Home and the Year page. Only patterns that are unlikely to be chance are shown.",
  "Weekly review: every Sunday, see how your week went and plan the next one. It's also under More.",
  "Never miss twice: missing one day keeps your streak going, missing two in a row ends it.",
 ]},
 {v:"2026-12-16.3",items:[
  "\"A new version is ready\" now only appears when your app really is out of date, and What's new stays until you close it, even if you reload."]},
 {v:"2026-12-16.2",items:[
  "Dates now always show in Georgian, Maltese and Irish when you use the app in those languages, even on devices that don't include them.",]},
 {v:"2026-12-16",items:[
  "The More menu is grouped into sections, with a quick theme switch and a ‹ More button to go back.",
  "Back goes where you'd expect: from a day opened on Month or Year it returns there, and in menus it steps back one page at a time.",
  "Your recovery key stays on screen until you've saved it, and you can email it to yourself."]},
 {v:"2026-12-15.2",items:[
  "Your journal is now end-to-end encrypted: it's locked on your device before it's uploaded, so only you can read it, not even the app's owner.",
  "You'll be asked for your password once to switch it on, then shown a recovery key. Save it somewhere safe: it's the only way back in if you forget your password.",
  "Android: install the latest app from the download page to keep background watch sync working."]},
 {v:"2026-12-15",items:[
  "Month page: a clearer grid, with the sleep hours above the chart.",
  "Privacy page: see what's stored and who can see it, in More → Privacy.",
  "Small fixes: no more number arrows in the Month boxes, and clearer lines in dark mode."]},
];
const WN_KEY=KEY+".wn";
function whatsNewModal(since){
  const list=WHATS_NEW.filter(e=>!since||e.v>since).slice(0,since?3:6);
  openModal(`<h2>What's new</h2>${list.map(e=>`<h3 class="wnd">${esc(new Date(e.v.slice(0,10)+"T12:00").toLocaleDateString(LOC,{day:"numeric",month:"long",year:"numeric"}))}</h3><ul class="wn">${e.items.map(i=>`<li>${esc(i)}</li>`).join("")}</ul>`).join("")}
   <div class="rowm"><button class="btn pri" id="wnok">Nice</button></div>`);
  $("wnok").onclick=closeModal;
  wnOpen=true;   // counted as seen once it is closed, so a reload while it is open doesn't lose it
}
function wnSeen(){if(!wnOpen)return;wnOpen=false;try{localStorage.setItem(WN_KEY,WHATS_NEW[0].v)}catch(e){}}
function maybeWhatsNew(tries){
  const latest=WHATS_NEW[0].v;let seen=null;try{seen=localStorage.getItem(WN_KEY)}catch(e){}
  if(seen===latest)return;
  let ob=false;try{ob=!!localStorage.getItem(KEY+".ob")}catch(e){}
  // brand new (still setting up, nothing logged): nothing is "new" to them yet
  if(!seen&&!ob&&!Object.keys(S.days).length){try{localStorage.setItem(WN_KEY,latest)}catch(e){}return}
  if(obOpen()||modalOpen()||busy()||(user&&E2E.st==="check")){if((tries||0)<20)setTimeout(()=>maybeWhatsNew((tries||0)+1),3000);return}
  whatsNewModal(seen);
}
function lookModal(){
  const L=look();
  openModal(`<h2>Fonts &amp; size</h2>
   <div class="card" style="margin:6px 0 12px"><b style="font-family:var(--hand);font-size:calc(20px*var(--fs))">Cold shower</b><br><span class="qline" style="display:block;text-align:left;margin:4px 0 0">Keep showing up. That's the whole trick.</span></div>
   <p style="margin:0 0 6px"><b>Font</b></p>
   <div class="pchips">${Object.entries(FONTS).map(([k,[n,css]])=>`<button class="pc ${L.f===k?"on":""}" data-fk="${k}" style="font-family:${esc(css)}">${n}</button>`).join("")}</div>
   <div class="optrow"><span>Use it for everything<br><small style="color:var(--muted)">Off: only habit names, quotes and the Month page</small></span><button class="tg ${L.all?"on":""}" id="lall" role="switch" aria-checked="${!!L.all}" aria-label="Use this font for everything"></button></div>
   <p style="margin:14px 0 6px"><b>Text size</b></p>
   <div class="seg" style="width:100%">${SIZES.map(([n,v])=>`<button data-sz="${v}" class="${L.s===v?"on":""}" style="flex:1;padding:8px 2px">${n}</button>`).join("")}</div>
   <p class="note">Syncs to your other devices. The Month grid keeps its size so the rows stay lined up.</p>
   <div class="rowm sp"><button class="btn" id="lreset">Reset</button><button class="btn pri" id="ldone">Done</button></div>`);
  $("modal").querySelectorAll("[data-fk]").forEach(b=>b.onclick=()=>{const x=look();x.f=b.dataset.fk;saveLook(x);lookModal()});
  $("modal").querySelectorAll("[data-sz]").forEach(b=>b.onclick=()=>{const x=look();x.s=+b.dataset.sz;saveLook(x);lookModal()});
  $("lall").onclick=()=>{const x=look();x.all=x.all?0:1;saveLook(x);lookModal()};
  $("lreset").onclick=()=>{saveLook({f:"hand",all:0,s:1});lookModal()};
  $("ldone").onclick=closeModal;
}
// Language: Auto follows the device. The choice travels with your account (S.opts.ui.lg) like the font does.
function setLang(v,fromSync){
  if(!LANGS[v]&&v!=="auto")return false;
  try{localStorage.setItem(LANG_KEY,v);if(localStorage.getItem(LANG_KEY)!==v)return false}catch(e){return false}   // can't store it: don't reload in a loop
  if(!fromSync)setUi("lg",v);
  setTimeout(()=>location.reload(),fromSync?0:150);   // the whole page is redrawn in the new language
  return true;
}
function langModal(){
  const p=langPref(),row=(k,label,sub)=>`<button data-lg="${k}" aria-pressed="${p===k}"${p===k?' class="on"':""}><span>${p===k?"✓":""}</span><div>${label}${sub?`<small data-nt>${esc(sub)}</small>`:""}</div></button>`;
  openModal(`<h2>Language</h2><p class="note" style="margin-top:0">Auto follows your phone or computer's language.</p>
   <div class="menu">${row("auto","Auto",LANGS[deviceLang()])}</div>
   <div class="menu lgrid">${Object.entries(LANGS).sort((a,b)=>a[1].localeCompare(b[1],"en")).map(([k,n])=>row(k,`<i data-nt lang="${k}" style="font-style:normal">${esc(n)}</i>`)).join("")}</div>
   <div class="rowm"><button class="btn pri" id="lgdone">Done</button></div>`);
  $("modal").querySelectorAll("[data-lg]").forEach(b=>b.onclick=()=>{if(b.dataset.lg===p){closeModal();return}setLang(b.dataset.lg)});
  $("lgdone").onclick=closeModal;
}
function prefsModal(){
  const O=opts();
  const row=(k,l)=>`<div class="optrow"><span>${l}</span><button class="tg ${O.f[k]?"on":""}" data-f="${k}" role="switch" aria-checked="${!!O.f[k]}" aria-label="${l}"></button></div>`;
  openModal(`<h2>Preferences</h2>
   <div class="optrow"><span>Weight unit</span><div class="seg"><button data-u="kg" class="${O.unit==="kg"?"on":""}">kg</button><button data-u="lb" class="${O.unit==="lb"?"on":""}">lb</button></div></div>
   <div class="optrow"><span>Sleep goal</span><div class="step"><button id="gm" aria-label="Less">−</button><b>${O.goal}h</b><button id="gp" aria-label="More">+</button></div></div>
   <div class="mg" style="margin:12px 0 4px"><div class="mgl">${navRow("pfont","font","Fonts & size","")}${navRow("plang","globe","Language",esc(langPref()==="auto"?tf("Auto ({0})",LANGS[LANG]):LANGS[LANG]))}</div></div>
   <p style="margin-top:14px"><b>Track</b></p>${row("w","Weight")}${row("s","Sleep hours")}${row("sc","Sleep score")}${row("m","Memorable moment")}
   <p>Turning something off only hides it. Everything you've logged is kept.</p>
   <div class="rowm"><button class="btn pri" id="pdone">Done</button></div>`);
  const save=()=>{S.opts={...O,ui:(S.opts&&S.opts.ui)||undefined};pushConfigOnly();prefsModal()};
  $("modal").querySelectorAll("[data-u]").forEach(b=>b.onclick=()=>{
    const nu=b.dataset.u;if(nu===O.unit)return;
    const n=Object.values(S.days).filter(e=>e&&e.w!==""&&e.w!=null&&isFinite(+e.w)).length;
    if(!n){O.unit=nu;save();return}
    // logged weights would silently be relabelled (80 kg -> "80 lb"), so ask
    openModal(`<h2>Switch to ${nu}?</h2><p>You've logged ${n} weight${n===1?"":"s"} in ${O.unit}. Convert ${n===1?"it":"them"} to ${nu}, or keep the numbers exactly as they are?</p>
     <div class="rowm sp"><button class="btn pri" id="ucv">Convert to ${nu}</button><button class="btn" id="ukp">Keep numbers</button></div>
     <div class="rowm"><button class="btn" id="ucn" data-back>Cancel</button></div>`);
    const f=nu==="lb"?2.20462:1/2.20462,fin=conv=>{
      if(conv)for(const k in S.days){const e=S.days[k];if(e&&e.w!==""&&e.w!=null&&isFinite(+e.w)){e.w=(+e.w*f).toFixed(1);pushDay(k)}}
      O.unit=nu;S.opts={...O,ui:(S.opts&&S.opts.ui)||undefined};pushConfigOnly();prefsModal();toast(conv?"Weights converted":"Unit changed")};
    $("ucv").onclick=()=>fin(true);$("ukp").onclick=()=>fin(false);$("ucn").onclick=()=>prefsModal();
  });
  $("modal").querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{O.f[b.dataset.f]=O.f[b.dataset.f]?0:1;save()});
  $("gm").onclick=()=>{O.goal=Math.max(5,O.goal-.5);save()};
  $("gp").onclick=()=>{O.goal=Math.min(10,O.goal+.5);save()};
  $("pdone").onclick=closeModal;
  const back=()=>{modalParent=moreModal;prefsModal()};back.label="Preferences";
  $("pfont").onclick=()=>{modalParent=back;lookModal()};
  $("plang").onclick=()=>{modalParent=back;langModal()};
}
const pushConfigOnly=()=>pushConfig();
// a menu row like More's: icon, label, current value, chevron
const navRow=(id,icon,label,val)=>`<button id="${id}"><span>${ic(icon)}</span><b>${label}</b>${val?`<i>${val}</i>`:""}${ic("chev","chv")}</button>`;
// About: what's new, privacy and the app version, one row in More
function aboutModal(){
  openModal(`<h2>About</h2><div class="mg"><div class="mgl">${navRow("anew","spark","What's new","")}${navRow("apriv","lock","Privacy","")}</div></div>
   <p class="note" style="text-align:center">Habit Tracker · v${esc(String(self.APP_VERSION||""))}</p>
   <div class="rowm"><button class="btn pri" id="adone">Done</button></div>`);
  const back=()=>{modalParent=moreModal;aboutModal()};back.label="About";
  $("anew").onclick=()=>{modalParent=back;whatsNewModal()};
  $("apriv").onclick=()=>{modalParent=back;privacyModal()};
  $("adone").onclick=closeModal;
}

// Plan habits for a given month. Changes apply from that month onward (until a month with its own plan);
// earlier months keep their habits and no ticks are ever deleted.
function habitsModal(mk,confirmId){
  mk=mk||viewMonthKey();
  // redrawing the same month (colour, move, remove…): keep the scroll spot and the button you tapped
  const same=modalOpen()&&$("hdone")&&habitsModal._mk===mk,keepTop=same?$("modal").scrollTop:0;
  const ae=same&&document.activeElement,keepSel=ae&&ae.attributes?[...ae.attributes].map(a=>a.name).find(n=>/^data-[cudxeo]$/.test(n)):null,keepSelV=keepSel?ae.getAttribute(keepSel):null;
  habitsModal._mk=mk;
  const L=habitsFor(mk),own=!!S.plans[mk],src=planKeyFor(mk,true);
  const inheritTxt=own?"This month has its own plan.":(planKeyFor(mk)?`Using the plan from ${mkLabel(planKeyFor(mk))}.`:"Using your starting habits.");
  const inL=new Set(L.map(x=>x.id)),gone=allHabits().filter(x=>!inL.has(x.id));
  let h=`<h2>Plan your habits</h2>
   <div class="ynav" style="margin:6px 0 4px"><button class="ibtn" id="pm" aria-label="Previous month">‹</button><b>${esc(mkLabel(mk))}</b><button class="ibtn" id="nm" aria-label="Next month">›</button></div>
   <p>${esc(inheritTxt)}</p><p>${esc("Changes start in "+mkLabel(mk)+". Earlier months keep their own habits, and nothing you've ticked is ever deleted.")}</p><p class="note">Tap a habit's dot to give it a colour. Tap the line under it to choose how often, or set a daily target.</p>`;
  const sorted=byColour(L);if(L.some((x,i)=>x!==sorted[i]))h+=`<button class="hopt" id="hsort" style="margin:0 0 10px">${ic("flag")}Sort by colour: green first, red last</button>`;
  L.forEach((x,i)=>{
    h+=`<div class="hrow"><button class="dot ${colCls(x)}" data-c="${i}" aria-label="Colour for ${esc(x.name)}: ${colName(x)}. Tap to change"></button>
    <button type="button" class="emo ${x.e?"":"none"}" data-e="${i}" aria-label="Emoji for ${esc(x.name)}: ${x.e?esc(x.e):"none"}. Tap to choose">${x.e?esc(x.e):"🙂"}</button>
    <input type="text" data-n="${i}" value="${esc(x.name)}" maxlength="30" aria-label="Habit name">
    <button class="btn ${confirmId===x.id?"danger":"rm"}" data-x="${i}" aria-label="Remove from this month">${confirmId===x.id?"Sure?":ic("trash")}</button></div>
    <div class="hsub"><button class="hopt" data-o="${i}" aria-label="How often and how much for ${esc(x.name)}: ${esc(optText(x))}. Tap to change">${ic("cal")}${esc(optText(x))} ›</button>
    <button class="btn mvb" data-u="${i}" aria-label="Move up" ${i?"":"disabled"}>${ic("up")}</button><button class="btn mvb" data-d="${i}" aria-label="Move down" ${i<L.length-1?"":"disabled"}>${ic("down")}</button></div>`});
  if(!L.length)h+=`<p>No habits in this month yet.</p>`;
  if(gone.length)h+=`<p style="margin-top:12px"><b>Used before</b> — tap to bring one back with its history:</p><div class="pchips">${gone.map(x=>`<button class="pc ${colCls(x)}" data-b="${esc(x.id)}">+ ${esc((x.e?x.e+" ":"")+x.name)}</button>`).join("")}</div><button class="hopt" id="hclean" style="margin:6px 0 0">${ic("trash")}Remove old habits for good…</button>`;
  h+=`<div class="rowm sp"><button class="btn" id="hadd">+ New habit</button>${own?`<button class="btn" id="hreset">Reset to previous plan</button>`:"<span></span>"}</div>
   <div class="rowm"><button class="btn pri" id="hdone">Done</button></div>`;
  openModal(h);
  if(same){$("modal").scrollTop=keepTop;const k=keepSel&&$("modal").querySelector(`[${keepSel}="${keepSelV}"]`);if(k)k.focus({preventScroll:true});else if(document.activeElement&&$("modal").contains(document.activeElement))document.activeElement.blur()}
  const m=$("modal"),redo=c=>{normalizePlan(mk);pushConfig();habitsModal(mk,c)};
  $("pm").onclick=()=>habitsModal(mkShift(mk,-1));
  $("nm").onclick=()=>habitsModal(mkShift(mk,1));
  m.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{const x=planFor(mk)[+b.dataset.c];x.red=x.red?x.red-1:3;redo()});
  m.querySelectorAll("[data-e]").forEach(b=>b.onclick=()=>{const x=planFor(mk)[+b.dataset.e];
    pickEmoji(b,x.e||"",v=>{if(v)x.e=v;else delete x.e;normalizePlan(mk);pushConfig();b.textContent=v||"🙂";b.classList.toggle("none",!v);b.setAttribute("aria-label",`Emoji for ${x.name}: ${v||"none"}. Tap to choose`)})});
  m.querySelectorAll("[data-n]").forEach(i=>i.onchange=()=>{const v=i.value.trim(),x=planFor(mk)[+i.dataset.n];if(v){x.name=v;normalizePlan(mk);pushConfig()}else{i.value=x.name;toast("A habit needs a name")}});
  m.querySelectorAll("[data-u]").forEach(b=>b.onclick=()=>{const p=planFor(mk),i=+b.dataset.u;[p[i-1],p[i]]=[p[i],p[i-1]];redo()});
  m.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{const p=planFor(mk),i=+b.dataset.d;[p[i+1],p[i]]=[p[i],p[i+1]];redo()});
  m.querySelectorAll("[data-x]").forEach(b=>b.onclick=()=>{const x=L[+b.dataset.x];
    if(confirmId===x.id){planFor(mk).splice(+b.dataset.x,1);redo()}else habitsModal(mk,x.id)});
  m.querySelectorAll("[data-b]").forEach(b=>b.onclick=()=>{const x=allHabits().find(q=>q.id===b.dataset.b);if(x){planFor(mk).push({...x});redo()}});
  if($("hsort"))$("hsort").onclick=()=>{const p=planFor(mk),s=byColour(p);p.splice(0,p.length,...s);redo();toast("Sorted by colour")};
  $("hadd").onclick=()=>{if(planFor(mk).length>=MAX_HABITS){toast("That's the maximum: "+MAX_HABITS+" habits in a month");return}planFor(mk).push({id:"h"+Date.now().toString(36),name:tr("New habit"),red:0});pushConfig();habitsModal(mk);
    const ins=$("modal").querySelectorAll("[data-n]");const l=ins[ins.length-1];l.focus();l.select()};
  m.querySelectorAll("[data-o]").forEach(b=>b.onclick=()=>habitOptsModal(mk,+b.dataset.o));
  if($("hclean"))$("hclean").onclick=()=>cleanupModal(mk);
  if($("hreset"))$("hreset").onclick=()=>{delete S.plans[mk];pushConfig();habitsModal(mk)};
  $("hdone").onclick=closeModal;
}
// Old habits (not on this month's plan) can be removed for good: out of the starting list and every month's plan,
// and their ticks deleted, so they stop showing under "Used before", in Year and in exports.
function cleanupModal(mk,confirmId){
  const inL=new Set(habitsFor(mk).map(x=>x.id));
  const old=allHabits().filter(x=>!inL.has(x.id)).map(x=>{let n=0;for(const k in S.days)if(valOf(S.days[k],x)>0)n++;return[x,n]});
  let h=`<h2>Remove old habits</h2>
   <p>These aren't on your ${esc(mkLabel(mk))} plan. Removing one takes it out of every month's plan and deletes its ticks, so it disappears from the app, Year and exports. Your current habits aren't affected. This can't be undone, so download a backup first (More → Your data) if you might want them later.</p>`;
  if(!old.length)h+=`<p><b>No old habits left.</b></p>`;
  for(const[x,n]of old)h+=`<div class="hrow"><span class="dot ${colCls(x)}" style="pointer-events:none"></span><span style="flex:1;min-width:0">${x.e?esc(x.e)+" ":""}${esc(x.name)}<br><small style="color:var(--muted)">${n?`ticked on ${n} day${n>1?"s":""}`:"never ticked"}</small></span>
    <button class="btn ${confirmId===x.id?"danger":""}" data-rm="${esc(x.id)}" aria-label="Remove ${esc(x.name)} for good">${confirmId===x.id?(n?`Delete ${n} tick${n>1?"s":""}?`:"Sure?"):"Remove"}</button></div>`;
  h+=`<div class="rowm sp">${old.length>1?`<button class="btn" id="rmall">${confirmId==="*"?"Sure? Remove all "+old.length:"Remove all"}</button>`:"<span></span>"}<button class="btn pri" id="cback" data-back>‹ Back</button></div>`;
  openModal(h);
  const gone=ids=>{
    S.habits=S.habits.filter(x=>!ids.has(x.id));
    for(const k in S.plans){S.plans[k]=S.plans[k].filter(x=>!ids.has(x.id))}
    for(const k in S.days){const e=S.days[k];if(e&&e.h&&Object.keys(e.h).some(i=>ids.has(i))){for(const i of ids)delete e.h[i];pushDay(k)}}
    Object.keys(S.plans).sort().forEach(k=>normalizePlan(k));
    if(ids.has(yHabit))yHabit="all";
    pushConfig();render();renderHUD(false);
  };
  $("modal").querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>{const id=b.dataset.rm;
    if(confirmId!==id){cleanupModal(mk,id);return}
    const nm=(old.find(([x])=>x.id===id)||[{}])[0].name;gone(new Set([id]));toast(`${nm} removed`);cleanupModal(mk)});
  if($("rmall"))$("rmall").onclick=()=>{if(confirmId!=="*"){cleanupModal(mk,"*");return}gone(new Set(old.map(([x])=>x.id)));toast(`${old.length} old habits removed`);cleanupModal(mk)};
  $("cback").onclick=()=>habitsModal(mk);
}
const optText=x=>schedText(x)+(isNum(x)?` · ${tgtOf(x)}${x.u?" "+x.u:""} a day`:"")+(pauseOf(x,dkDate(new Date()))?" · ⏸ paused":"");
// How often (every day / some weekdays / N times a week) and how much (tick, or count up to a number) for one habit.
function habitOptsModal(mk,i){
  const x=habitsFor(mk)[i];if(!x){habitsModal(mk);return}
  const mode=isWk(x)?"w":wkDays(x)?"d":"e",days=wkDays(x)||[1,3,5],per=isWk(x)?x.f.w:3;
  const seg=(id,on,txt)=>`<button class="btn ${on?"pri":""}" data-mode="${id}" aria-pressed="${on}">${txt}</button>`;
  openModal(`<h2>${x.e?esc(x.e)+" ":""}${esc(x.name)}</h2>
   <p style="margin:2px 0 10px">${esc("Applies from "+mkLabel(mk)+" onward, like the rest of the plan.")}</p>
   <h3 style="margin:8px 0 6px">How often?</h3>
   <div class="segs">${seg("e",mode==="e","Every day")}${seg("d",mode==="d","Set days")}${seg("w",mode==="w","Times a week")}</div>
   <div id="o_d" ${mode==="d"?"":"hidden"}><div class="wdpick">${[1,2,3,4,5,6,0].map(d=>`<button class="btn ${days.includes(d)?"pri":""}" data-wd="${d}" aria-pressed="${days.includes(d)}">${WD[d]}</button>`).join("")}</div>
     <p class="note">Days it isn't due don't count against you or break its streak.</p></div>
   <div id="o_w" ${mode==="w"?"":"hidden"}><div class="stepper"><button class="btn" id="wmin" aria-label="Fewer times">−</button><b id="wnum">${per}</b><span>times a week</span><button class="btn" id="wplus" aria-label="More times">+</button></div>
     <p class="note">Do it on any days you like. It's judged by the week (Monday to Sunday), its streak counts weeks, and days you skip never count as misses.</p></div>
   <h3 style="margin:16px 0 6px">How much?</h3>
   <div class="segs">${seg("t",!isNum(x),"Just tick it")}${seg("n",isNum(x),"Count up to a number")}</div>
   <div id="o_n" ${isNum(x)?"":"hidden"}><div class="numrow"><label>Target <input id="ntgt" class="fld" type="number" inputmode="numeric" min="2" max="999" value="${isNum(x)?tgtOf(x):8}"></label>
     <label>Unit <input id="nunit" class="fld" type="text" maxlength="12" placeholder="glasses" value="${esc(x.u||"")}"></label></div>
     <p class="note">Each tap on the habit adds one; the − button beside it takes one off. It's done once you reach the target.</p></div>
   <h3 style="margin:16px 0 6px">Take a break</h3>
   <div id="o_p"></div>
   <div class="rowm sp"><button class="btn" id="oback" data-back>‹ Back</button><button class="btn pri" id="odone">Save</button></div>`);
  const m=$("modal");let md=mode,pick=[...days],w=per,cnt=isNum(x);
  // pausing applies straight away (no Save needed) and isn't tied to a month's plan
  const drawPause=()=>{
    const t=dkDate(new Date()),pz=pauseOf(x,t),el=$("o_p");if(!el)return;
    if(pz){
      el.innerHTML=`<p style="margin:0 0 8px">${ic("pause")} ${esc(pz[1]?"Paused until "+shortDate(dateOfK(pz[1]))+".":"Paused until you resume it.")} Paused days don't count as misses or break its streak.</p>
        <div class="rowm"><button class="btn pri" id="presume">Resume now</button></div>`;
      $("presume").onclick=()=>{resumeHabit(x.id);drawPause();toast(`${x.name} resumed`)};
    }else{
      el.innerHTML=`<p class="note" style="margin:0 0 8px">Away, ill or injured? Pause it: paused days don't count as misses, don't break its streak, and are left out of percentages.</p>
        <div class="segs" style="display:grid;grid-template-columns:1fr 1fr">${[[3,"3 days"],[7,"1 week"],[14,"2 weeks"],[0,"Until I resume"]].map(([n,l])=>`<button class="btn" data-pz="${n}">${l}</button>`).join("")}</div>`;
      el.querySelectorAll("[data-pz]").forEach(b=>b.onclick=()=>{const n=+b.dataset.pz;pauseHabit(x.id,n);drawPause();
        toast(`${x.name} paused${n?" for "+b.textContent:""}`)});
    }
  };
  drawPause();
  const show=()=>{m.querySelectorAll("[data-mode]").forEach(b=>{const on=b.dataset.mode===md||(b.dataset.mode==="n"&&cnt)||(b.dataset.mode==="t"&&!cnt);b.classList.toggle("pri",on);b.setAttribute("aria-pressed",on)});
    $("o_d").hidden=md!=="d";$("o_w").hidden=md!=="w";$("o_n").hidden=!cnt;$("wnum").textContent=w};
  m.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{const v=b.dataset.mode;if(v==="t")cnt=false;else if(v==="n")cnt=true;else md=v;show()});
  m.querySelectorAll("[data-wd]").forEach(b=>b.onclick=()=>{const d=+b.dataset.wd;pick=pick.includes(d)?pick.filter(q=>q!==d):[...pick,d];b.classList.toggle("pri",pick.includes(d));b.setAttribute("aria-pressed",pick.includes(d))});
  $("wmin").onclick=()=>{w=Math.max(1,w-1);show()};$("wplus").onclick=()=>{w=Math.min(6,w+1);show()};
  $("oback").onclick=()=>habitsModal(mk);
  $("odone").onclick=()=>{
    if(md==="d"&&!pick.length){toast("Pick at least one day");return}
    const n=Math.round(+$("ntgt").value);
    if(cnt&&!(n>=2&&n<=999)){toast("The target should be between 2 and 999");return}
    const p=planFor(mk)[i],wasNum=isNum(p);
    if(md==="d"&&pick.length<7)p.f={d:pick.sort((a,b)=>a-b)};else if(md==="w")p.f={w};else delete p.f;
    if(cnt){p.n=n;const u=$("nunit").value.trim().slice(0,12);if(u)p.u=u;else delete p.u}else{delete p.n;delete p.u}
    // turning a tick habit into a number one: days already ticked stay done (a plain tick becomes the full target)
    if(cnt&&!wasNum)for(const k in S.days){const e=S.days[k];if(e&&e.h&&(e.h[p.id]===1||e.h[p.id]===true)){e.h[p.id]=n;pushDay(k)}}
    normalizePlan(mk);pushConfig();render();habitsModal(mk);toast(`${p.name}: ${optText(p)}`);
  };
}
// pause from today for n days (0 = until resumed); resume ends the pause yesterday (or removes one that started today)
function pauseHabit(id,n){
  const t=new Date(),from=dkDate(t),end=new Date(t);end.setDate(t.getDate()+n-1);
  S.pz=S.pz||{};const r=(S.pz[id]||[]).filter(([a,b])=>!(b===""||!b||b>=from));   // a new pause replaces any current or upcoming one
  r.push([from,n?dkDate(end):""]);S.pz[id]=r;pushConfig();render();
}
function resumeHabit(id){
  const from=dkDate(new Date()),y=new Date();y.setDate(y.getDate()-1);const yk=dkDate(y);
  if(!S.pz||!S.pz[id])return;
  S.pz[id]=S.pz[id].map(([a,b])=>(a<=from&&(!b||b>=from))?(a>=from?null:[a,yk]):[a,b]).filter(Boolean);
  if(!S.pz[id].length)delete S.pz[id];
  pushConfig();render();
}
// ================= weekly review =================
// Each Sunday (and on Monday for the week just gone): how the week went, your top streak and an insight,
// with a shortcut to adjust next week's habits. Also under More at any time.
const weekKeys=monK=>{const m=dateOfK(monK);return [...Array(7)].map((_,i)=>{const d=new Date(m);d.setDate(m.getDate()+i);return dkDate(d)})};
function reviewWeek(){const t=new Date(),m=monOf(dkDate(t));if(t.getDay()!==0)m.setDate(m.getDate()-7);return dkDate(m)}   // Sunday: this week; other days: last week
const weekLabel=(monK,short)=>{const ks=weekKeys(monK),a=dateOfK(ks[0]),b=dateOfK(ks[6]);
  return a.getMonth()===b.getMonth()?`${a.getDate()}–${b.toLocaleDateString(LOC,{day:"numeric",month:short?"short":"long"})}`:`${a.toLocaleDateString(LOC,{day:"numeric",month:"short"})} – ${b.toLocaleDateString(LOC,{day:"numeric",month:"short"})}`};
function weekRows(s,p){
  const O=opts(),nm=x=>(x.e?x.e+" ":"")+x.name,rows=[];
  const d=s.pct!=null&&p&&p.pct!=null?s.pct-p.pct:null;
  if(s.pct!=null)rows.push(["Completion",s.pct+"%",d==null?"":tf(d>=0?"▲ {0} pts vs last week":"▼ {0} pts vs last week",Math.abs(d))]);
  rows.push(["Perfect days",String(s.perf),s.logged+" days logged"]);
  rows.push(["XP earned",s.xp.toLocaleString(LOC),""]);
  if(s.best)rows.push(["Best habit",nm(s.best.x),Math.round(s.best.pct*100)+"% of due days"]);
  if(s.worst)rows.push(["Needs work",nm(s.worst.x),Math.round(s.worst.pct*100)+"% of due days"]);
  const top=habitsForDay(dkDate(new Date())).map(x=>[x,streakInfo(x)]).filter(([,i])=>i.n>=2).sort((a,b)=>b[1].n*(isWk(b[0])?7:1)-a[1].n*(isWk(a[0])?7:1))[0];
  if(top)rows.push(["Top streak",nm(top[0]),streakTxt(top[0],1)]);
  if(s.sleep!=null)rows.push(["Average sleep",s.sleep.toFixed(1)+"h",""]);
  if(s.steps!=null)rows.push(["Average steps",Math.round(s.steps).toLocaleString(LOC),"a day"]);
  if(s.wn>=2){const c=s.w1-s.w0;rows.push(["Weight",(c>0?"+":"")+c.toFixed(1)+" "+O.unit,s.w0.toFixed(1)+" → "+s.w1.toFixed(1)])}
  return rows;
}
function weekLine(s){
  if(s.pct==null)return"Every bit you logged counts.";
  return s.pct>=90?"Outstanding week. Keep that rhythm going.":s.pct>=70?"Strong week. A couple of habits away from great.":s.pct>=50?"Solid week. Pick one habit to lift next week.":"New week, fresh page. Start small and build.";
}
function weekReviewModal(monK){
  monK=monK||reviewWeek();
  const s=rangeStats(weekKeys(monK),3);if(!s){toast("Nothing logged that week");return}
  const pm=dateOfK(monK);pm.setDate(pm.getDate()-7);
  const p=rangeStats(weekKeys(dkDate(pm)),3),rows=weekRows(s,p),label=weekLabel(monK);
  try{localStorage.setItem(KEY+".wrev",monK)}catch(e){}
  // never a month that's already over (e.g. on 1 Jan the "next week" starts on 28 Dec)
  const nm=dateOfK(monK);nm.setDate(nm.getDate()+7);const nmk=mkOf(dkDate(nm)),tmk=mkOf(dkDate(new Date())),nextMk=nmk<tmk?tmk:nmk;
  openModal(`<h2>Your week</h2><p class="note" style="margin:-6px 0 10px">${esc(label)}</p>
   <div class="recap">${rows.map(([l,v,sub])=>`<div><span>${esc(l)}</span><b>${esc(v)}</b>${sub?`<small>${esc(sub)}</small>`:""}</div>`).join("")}</div>
   <p class="note">${esc(tr(weekLine(s)))}</p>
   <div class="rowm sp"><button class="btn" id="wimg">${ic("image")}Save as image</button><button class="btn" id="wplan">${ic("cal")}Plan next week</button><button class="btn pri" id="wclose">Close</button></div>
   <div id="wout"></div>`);
  $("wclose").onclick=closeModal;
  $("wplan").onclick=()=>habitsModal(nextMk);
  $("wimg").onclick=async()=>{
    const title=tf("Week of {0}",label),im=await recapImage(title,rows,tr(weekLine(s))),f=new File([im.blob],`habit-week-${monK}.png`,{type:"image/png"});
    try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title});return}}catch(e){if(e&&e.name==="AbortError")return}
    $("wout").innerHTML=`<img src="${im.url}" alt="${esc(title)}" style="width:100%;border-radius:12px;margin-top:10px"><p class="note">Press and hold the picture to save it, <a href="${im.url}" download="habit-week-${monK}.png">download it</a>, or take a screenshot.</p>`;
  };
}
// ================= insights =================
// Patterns between your habits, sleep and steps over the last 90 days (up to yesterday). Each one needs enough days
// on both sides and a difference too big to be likely chance: a two-sample test with a higher bar the more
// comparisons of that kind are made (many habit pairs and weekdays get checked, so each needs a bigger effect).
// Worked out on this device only, from the same data the rest of the app shows.
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const tStat=(a,b)=>{const ma=mean(a),mb=mean(b),va=a.reduce((s,v)=>s+(v-ma)**2,0)/Math.max(1,a.length-1),vb=b.reduce((s,v)=>s+(v-mb)**2,0)/Math.max(1,b.length-1),se=Math.sqrt(va/a.length+vb/b.length);return se?(ma-mb)/se:(ma===mb?0:99)};
const zStat=(h1,n1,h2,n2)=>{const p=(h1+h2)/(n1+n2),se=Math.sqrt(p*(1-p)*(1/n1+1/n2));return se?(h1/n1-h2/n2)/se:0};
const pc=v=>Math.round(v*100);
function insights(){
  const todayK=dkDate(new Date()),sig=todayK;
  if(_ins&&_insK===sig&&_insS===S)return _ins;_insS=S;
  const keys=[],d=new Date();
  for(let i=1;i<=90;i++){d.setDate(d.getDate()-1);const k=dkDate(d);if(startK()&&k<startK())break;keys.push(k)}
  keys.reverse();
  const out=[],O=opts();
  // A day only counts for habit patterns if something was logged on it. A day the app was never opened is unknown,
  // not "did nothing": counting it as 0% made most patterns just "days I logged vs days I didn't".
  // Watch data (steps, auto-ticked steps habits, synced sleep/weight) doesn't count as logging.
  const logged=k=>{const e=peek(k);if(!e)return false;
    if(e.rest||(e.m&&String(e.m).trim())||(e.w!==""&&e.w!=null&&!(e.hs&&e.hs.w)))return true;
    return habitsForDay(k).some(x=>!stepsTarget(x)&&hitOf(e,x))};
  const pctDay=k=>{const n=countedFor(k).length,c=doneCount(k);if(!n||(isRest(k)&&!c))return null;return c/n};
  const days=keys.filter(k=>logged(k)&&pctDay(k)!=null);
  const res={enough:!!startK()&&days.length>=14,list:out,days:days.length};
  if(!res.enough){_insK=sig;return _ins=res}
  const nextK=k=>{const t=dateOfK(k);t.setDate(t.getDate()+1);return dkDate(t)};
  const sleep=k=>{const e=peek(k);return e&&+e.s>0?+e.s:null},steps=k=>{const e=peek(k);return e&&+e.st>0?+e.st:null};
  const P=v=>pc(v)+"%",H=v=>v.toFixed(1)+"h",N=v=>(Math.round(v/100)*100).toLocaleString(LOC);
  const W=v=>(v>0.05?"+":v<-0.05?"−":"")+Math.abs(v).toFixed(1)+" "+O.unit;
  const wdLow=w=>new Date(2026,0,4+w).toLocaleDateString(LOC,{weekday:"long"}),wdCap=w=>cap1(wdLow(w));
  const ago=n=>dkDate(new Date(Date.now()-n*864e5));
  // bars: two [label, value, format] pairs drawn as a small chart under the sentence
  const add=(score,kind,text,bars,nudge)=>out.push({score:Math.abs(score),kind,text,bars,nudge:nudge||""});
  // 1. sleep and that day's habits (a day's sleep is the night before it)
  {const a=[],b=[];for(const k of days){const s=sleep(k);if(s==null)continue;(s>=O.goal?a:b).push(pctDay(k))}
   if(a.length>=5&&b.length>=5){const t=tStat(a,b),dd=mean(a)-mean(b);if(Math.abs(t)>=3&&Math.abs(dd)>=.1)
     add(t/3,"sleep",tf("After {0}h+ of sleep you do {1}% of your habits, vs {2}% after less.",O.goal,pc(mean(a)),pc(mean(b))),
       [[tf("{0}h+ sleep",O.goal),mean(a),P],[tr("Less sleep"),mean(b),P]],dd>0?tf("Aim for {0}h tonight.",O.goal):"")}}
  // 2. sleep and that day's steps (every day with both, logged or not: both come from the watch)
  {const a=[],b=[];for(const k of keys){const s=sleep(k),st=steps(k);if(s==null||st==null)continue;(s>=O.goal?a:b).push(st)}
   if(a.length>=5&&b.length>=5){const t=tStat(a,b),dd=mean(a)-mean(b);if(t>=3&&dd>=1000&&dd/mean(a)>=.15)
     add(t/3,"sleepsteps",tf("After less than {0}h of sleep you walk {1} fewer steps.",O.goal,N(dd)),
       [[tf("{0}h+ sleep",O.goal),mean(a),N],[tr("Less sleep"),mean(b),N]],tr("An earlier night helps tomorrow's walk."))}}
  // 3. the last 4 weeks against the 4 before
  {const a=days.filter(k=>k>=ago(28)).map(pctDay),b=days.filter(k=>k<ago(28)&&k>=ago(56)).map(pctDay);
   if(a.length>=10&&b.length>=10){const t=tStat(a,b),dd=pc(mean(a))-pc(mean(b));if(Math.abs(t)>=3&&Math.abs(dd)>=8)
     add(t/3*.8,"trend",tf(dd>0?"Over the last 4 weeks you've done {0}% of your habits, up {1} points on the 4 weeks before.":"Over the last 4 weeks you've done {0}% of your habits, down {1} points on the 4 weeks before.",pc(mean(a)),Math.abs(dd)),
       [[tr("Last 4 weeks"),mean(a),P],[tr("4 weeks before"),mean(b),P]],dd>0?tr("Keep it going."):"")}}
  // 4. weekday: the strongest day overall
  {const by=[[],[],[],[],[],[],[]];for(const k of days)by[wdOf(k)].push(pctDay(k));
   let best=null;for(let w=0;w<7;w++){if(by[w].length<4)continue;const rest=by.filter((_,j)=>j!==w).flat();if(rest.length<8)continue;const t=tStat(by[w],rest),dd=mean(by[w])-mean(rest);if(t>=3&&dd>=.15&&(!best||t>best.t))best={w,t,a:mean(by[w]),b:mean(rest)}}
   if(best)add(best.t/3,"wday",tf("Your strongest day is {0}: {1}% of habits done, vs {2}% on other days.",wdLow(best.w),pc(best.a),pc(best.b)),
     [[wdCap(best.w),best.a,P],[tr("Other days"),best.b,P]])}
  // 5. weight: weekly change in strong weeks (70%+ of habits) against the rest
  {const wk=[],mon=new Date();mon.setDate(mon.getDate()-1);mon.setDate(mon.getDate()-((mon.getDay()+6)%7));
   for(let i=0;i<13;i++){const m=new Date(mon);m.setDate(m.getDate()-7*i);const ks=weekKeys(dkDate(m)).filter(k=>keys.includes(k));
     const ws=ks.map(k=>{const e=peek(k);return e&&+e.w>0?+e.w:null}).filter(v=>v!=null),ps=ks.filter(k=>days.includes(k)).map(pctDay);
     wk.unshift({w:ws.length>=2?mean(ws):null,p:ps.length>=3?mean(ps):null})}
   const a=[],b=[];for(let i=1;i<wk.length;i++){const c=wk[i],p=wk[i-1];if(c.w==null||p.w==null||c.p==null)continue;(c.p>=.7?a:b).push(c.w-p.w)}
   if(a.length>=3&&b.length>=3&&a.length+b.length>=6){const t=tStat(b,a),dd=mean(b)-mean(a);if(t>=2.5&&dd>=(O.unit==="lb"?.6:.3))
     add(t/2.5*.8,"weight",tf("In weeks you do 70%+ of your habits, your weight changes by {0} a week on average, vs {1} in other weeks.",W(mean(a)),W(mean(b))),
       [[tr("Strong weeks"),mean(a),W],[tr("Other weeks"),mean(b),W]])}}
  // per habit
  const hs=new Map();for(const k of days)for(const x of habitsForDay(k))if(!hs.has(x.id))hs.set(x.id,x);
  const nm=x=>(x.e?x.e+" ":"")+x.name,daily=[...hs.values()].filter(x=>!isWk(x));
  const tick=x=>(x.e||x.name.slice(0,12))+" ✓",cross=x=>(x.e||x.name.slice(0,12))+" ✗";
  const doneOn=(x,k)=>hitOf(peek(k),x);
  const dueDays=x=>days.filter(k=>habitsForDay(k).some(h=>h.id===x.id)&&dueOn(x,k)&&!isRest(k));
  for(const x of hs.values()){
    const dk=isWk(x)?days.filter(k=>habitsForDay(k).some(h=>h.id===x.id)):dueDays(x);
    // 6. steps on days you do it (not for habits that are about steps)
    if(!stepsTarget(x)){const a=[],b=[];for(const k of dk){const s=steps(k);if(s!=null)(doneOn(x,k)?a:b).push(s)}
      if(a.length>=5&&b.length>=5){const t=tStat(a,b),dd=mean(a)-mean(b);if(Math.abs(t)>=3.3&&Math.abs(dd)>=1000&&Math.abs(dd)/mean(b)>=.15)
        add(t/3.3,"steps",tf(dd>0?"On days you do {0}, you walk {1} more steps on average.":"On days you do {0}, you walk {1} fewer steps on average.",nm(x),N(Math.abs(dd))),
          [[tick(x),mean(a),N],[cross(x),mean(b),N]])}}
    // 7. sleep the night after
    {const a=[],b=[];for(const k of dk){const s=sleep(nextK(k));if(s!=null)(doneOn(x,k)?a:b).push(s)}
      if(a.length>=5&&b.length>=5){const t=tStat(a,b),dd=mean(a)-mean(b);if(Math.abs(t)>=3.3&&Math.abs(dd)>=.4)
        add(t/3.3,"night",tf(dd>0?"On days you do {0}, you sleep {1}h longer that night.":"On days you do {0}, you sleep {1}h less that night.",nm(x),Math.abs(dd).toFixed(1)),
          [[tick(x),mean(a),H],[cross(x),mean(b),H]])}}
    if(isWk(x))continue;
    // 8. momentum: the last 2 weeks against the 4 before
    {const on=dk.filter(k=>k>=ago(14)),off=dk.filter(k=>k<ago(14)&&k>=ago(42));
     if(on.length>=7&&off.length>=10){const h1=on.filter(k=>doneOn(x,k)).length,h2=off.filter(k=>doneOn(x,k)).length,z=zStat(h1,on.length,h2,off.length),dd=h1/on.length-h2/off.length;
       if(Math.abs(z)>=3&&Math.abs(dd)>=.3)
         add(z/3,"momentum",tf(dd>0?"{0}: {1}% in the last 2 weeks, up from {2}%.":"{0}: {1}% in the last 2 weeks, down from {2}%.",nm(x),pc(h1/on.length),pc(h2/off.length)),
           [[tr("Last 2 weeks"),h1/on.length,P],[tr("Before"),h2/off.length,P]],tr(dd>0?"Keep it going.":"Pick one day this week to restart it."))}}
    // 9. the weekday it slips most
    {let worst=null;for(let w=0;w<7;w++){const on=dk.filter(k=>wdOf(k)===w),off=dk.filter(k=>wdOf(k)!==w);if(on.length<4||off.length<8)continue;
       const h1=on.filter(k=>doneOn(x,k)).length,h2=off.filter(k=>doneOn(x,k)).length,z=zStat(h1,on.length,h2,off.length),dd=h1/on.length-h2/off.length;
       if(z<=-3.3&&dd<=-.25&&(!worst||z<worst.z))worst={w,z,a:h1/on.length,b:h2/off.length}}
     if(worst)add(worst.z/3.3,"slip",tf("{0}: your weakest day is {1}, with {2}% done vs {3}% on other days.",nm(x),wdLow(worst.w),pc(worst.a),pc(worst.b)),
       [[wdCap(worst.w),worst.a,P],[tr("Other days"),worst.b,P]],tr("Try it earlier on that day, or make it a rest day."))}
  }
  // 10. habits that go together: only very clear pairs, now that unlogged days no longer inflate them
  const seenPair=new Set();
  for(const x of daily){let best=null;
    const dx=dueDays(x);
    for(const y of daily){if(y.id===x.id||seenPair.has(y.id+"|"+x.id))continue;
      const both=dx.filter(k=>dueOn(y,k)&&habitsForDay(k).some(h=>h.id===y.id)),on=both.filter(k=>doneOn(x,k)),off=both.filter(k=>!doneOn(x,k));
      if(on.length<7||off.length<7)continue;
      const h1=on.filter(k=>doneOn(y,k)).length,h2=off.filter(k=>doneOn(y,k)).length,z=zStat(h1,on.length,h2,off.length),dd=h1/on.length-h2/off.length;
      if(z>=4&&dd>=.35&&(!best||z>best.z))best={y,z,a:h1/on.length,b:h2/off.length}}
    if(best){seenPair.add(x.id+"|"+best.y.id);add(best.z/4*.8,"pair",tf("When you do {0}, you also do {1} {2}% of the time, vs {3}% otherwise.",nm(x),nm(best.y),pc(best.a),pc(best.b)),
      [[tick(x),best.a,P],[cross(x),best.b,P]],tr("Try doing them back to back."))}
  }
  out.sort((a,b)=>b.score-a.score);
  _insK=sig;return _ins=res;
}
function insightHTML(i){
  const mx=i.bars?Math.max(...i.bars.map(b=>Math.abs(b[1])))||1:1;
  return `<li>${ic("spark")}<div class="ib0"><span>${esc(i.text)}</span>`+
    (i.bars?`<div class="ibars">${i.bars.map(([l,v,f],j)=>`<div class="ib${j?" o":""}"><span>${esc(l)}</span><i><u style="width:${Math.max(3,Math.round(Math.abs(v)/mx*100))}%"></u></i><b>${esc(f(v))}</b></div>`).join("")}</div>`:"")+
    (i.nudge?`<small class="nudge">${esc(i.nudge)}</small>`:"")+`</div></li>`;
}
function insightsCard(n,where){
  const r=insights();
  if(!r.enough)return where==="year"?`<div class="card"><h2>Insights</h2><p class="note" style="margin:0">${esc(tr("Insights appear once you've logged about two weeks."))}</p></div>`:"";
  if(!r.list.length)return where==="year"?`<div class="card"><h2>Insights</h2><p class="note" style="margin:0">${esc(tr("No clear patterns in your last 90 days yet. Keep logging and they'll show up here."))}</p></div>`:"";
  // Home shows one a day, taking turns through the strongest few
  let pick=r.list;
  if(where==="home"){const top=r.list.slice(0,6),day=Math.round(dateOfK(dkDate(new Date())).getTime()/864e5);pick=[top[day%top.length]]}
  return `<div class="card"><div class="chead"><h2>Insights</h2>${where==="home"&&r.list.length>1?`<button class="btn" id="hins">${esc(tr("All insights"))} ›</button>`:""}</div><ul class="ins">${pick.slice(0,n).map(insightHTML).join("")}</ul>${where==="year"?`<p class="note" style="margin:8px 0 0">${esc(tr("From the days you logged in the last 90. Patterns, not proof."))}</p>`:""}</div>`;
}
// ================= month recap =================
// A look back at one month: completion (vs the month before), perfect days, XP, best habit, longest streak,
// the habit that needs work, sleep, steps and weight. Shown on Home in the first week of a month, and on past months.
function monthStats(mk){
  const[y,m]=mk.split("-").map(Number),n=new Date(y,m,0).getDate(),s=rangeStats([...Array(n)].map((_,i)=>`${mk}-${pad(i+1)}`));
  return s&&{...s,mk};
}
// the same numbers for any run of days (a month, a week)
function rangeStats(keys,minDue=5){   // minDue: due days a habit needs to be called best or needs-work
  const todayK=dkDate(new Date()),per={};
  let done=0,poss=0,perf=0,logged=0,xp=0;const sl=[],st=[],ws=[];
  for(const k of keys){
    if(k>todayK)break;const e=peek(k);
    if(e&&(Object.keys(e.h||{}).length||e.s||e.w||e.m))logged++;
    xp+=dayXP(e,k);
    const cs=countedFor(k),c=e?cs.filter(h=>hitOf(e,h)).length:0;
    if(!(isRest(k)&&!c)){poss+=cs.length;done+=c}
    if(isPerfect(k))perf++;
    if(e&&+e.s>0)sl.push(+e.s);if(e&&+e.st>0)st.push(+e.st);if(e&&+e.w>0)ws.push(+e.w);
    for(const x of habitsForDay(k)){
      if(isWk(x))continue;
      const p=per[x.id]=per[x.id]||{x,n:0,dn:0,run:0,best:0,miss:false};
      if(hitOf(e,x)){p.run++;p.miss=false;p.best=Math.max(p.best,p.run);if(dueOn(x,k)){p.dn++;p.n++}}
      else if(dueOn(x,k)){p.dn++;if(!(e&&e.rest)){if(p.miss)p.run=0;p.miss=true}}   // never miss twice
    }
  }
  if(!poss&&!sl.length&&!st.length&&!ws.length)return null;
  const ranked=Object.values(per).filter(p=>p.dn>=minDue).map(p=>({...p,pct:p.n/p.dn})).sort((a,b)=>b.pct-a.pct||b.n-a.n);
  const top=Object.values(per).sort((a,b)=>b.best-a.best)[0];
  const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
  return{pct:poss?Math.round(done/poss*100):null,perf,logged,xp,
    best:ranked[0]||null,worst:ranked.length>1&&ranked[ranked.length-1].pct<.6?ranked[ranked.length-1]:null,
    streak:top&&top.best>=2?top:null,sleep:avg(sl),steps:avg(st),w0:ws[0],w1:ws[ws.length-1],wn:ws.length};
}
function recapRows(s,p){
  const O=opts(),nm=x=>(x.e?x.e+" ":"")+x.name,rows=[];
  const d=s.pct!=null&&p&&p.pct!=null?s.pct-p.pct:null;
  if(s.pct!=null)rows.push(["Completion",s.pct+"%",d==null?"":(d>=0?"▲ ":"▼ ")+Math.abs(d)+" pts vs "+MON[+p.mk.slice(5)-1]]);
  rows.push(["Perfect days",String(s.perf),s.logged+" days logged"]);
  rows.push(["XP earned",s.xp.toLocaleString(LOC),""]);
  if(s.best)rows.push(["Best habit",nm(s.best.x),Math.round(s.best.pct*100)+"% of due days"]);
  if(s.streak)rows.push(["Longest streak",nm(s.streak.x),"🔥 "+s.streak.best+" days in a row"]);
  if(s.worst)rows.push(["Needs work",nm(s.worst.x),Math.round(s.worst.pct*100)+"% of due days"]);
  if(s.sleep!=null)rows.push(["Average sleep",s.sleep.toFixed(1)+"h",""]);
  if(s.steps!=null)rows.push(["Average steps",Math.round(s.steps).toLocaleString(LOC),"a day"]);
  if(s.wn>=2){const c=s.w1-s.w0;rows.push(["Weight",(c>0?"+":"")+c.toFixed(1)+" "+O.unit,s.w0.toFixed(1)+" → "+s.w1.toFixed(1)])}
  return rows;
}
// finished months that have a recap, newest first (up to 3 years back)
function recapMonths(){const out=[];let mk=mkShift(mkOf(dkDate(new Date())),-1);for(let i=0;i<36;i++){if(monthStats(mk))out.push(mk);mk=mkShift(mk,-1)}return out}
function recapModal(mk){
  const all=recapMonths();if(!mk)mk=all[0];
  const s=mk&&monthStats(mk);if(!s){toast("Nothing logged that month");return}
  const p=monthStats(mkShift(mk,-1)),rows=recapRows(s,p),title=mkLabel(mk),i=all.indexOf(mk),older=all[i+1],newer=i>0?all[i-1]:null;
  try{localStorage.setItem(KEY+".recap",mk)}catch(e){}
  openModal(`<h2>Month recap</h2>
   <div class="ynav"><button class="ibtn" id="rpm" aria-label="Previous month"${older?"":" disabled"}>‹</button><b>${esc(title)}</b><button class="ibtn" id="rnm" aria-label="Next month"${newer?"":" disabled"}>›</button></div>
   <div class="recap">${rows.map(([l,v,sub])=>`<div><span>${esc(l)}</span><b>${esc(v)}</b>${sub?`<small>${esc(sub)}</small>`:""}</div>`).join("")}</div>
   <p class="note">${esc(recapLine(s))}</p>
   <div class="rowm sp"><button class="btn" id="rimg">${ic("image")}Save as image</button><button class="btn pri" id="rclose">Close</button></div>
   <div id="rout"></div>`);
  $("rclose").onclick=closeModal;
  if(older)$("rpm").onclick=()=>recapModal(older);
  if(newer)$("rnm").onclick=()=>recapModal(newer);
  $("rimg").onclick=async()=>{
    const im=await recapImage(title,rows,recapLine(s)),blob=im.blob,f=new File([blob],`habit-recap-${mk}.png`,{type:"image/png"});
    try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:tf("{0} recap",title)});return}}catch(e){if(e&&e.name==="AbortError")return}
    // no share sheet here (desktop, or inside the Android app): show the picture with a download link; on a phone, press and hold it to save
    const url=im.url;
    $("rout").innerHTML=`<img src="${url}" alt="${esc(title)} recap" style="width:100%;border-radius:12px;margin-top:10px"><p class="note">Press and hold the picture to save it, <a href="${url}" download="habit-recap-${mk}.png">download it</a>, or take a screenshot.</p>`;
  };
}
function recapLine(s){
  if(s.pct==null)return"Every bit you logged counts.";
  return s.pct>=90?"Outstanding month. Keep that rhythm going.":s.pct>=70?"Strong month. A couple of habits away from great.":s.pct>=50?"Solid base. Pick one habit to lift next month.":"Every month is a fresh page. Start small and build.";
}
function recapImage(title,rows,line){
  const c=document.createElement("canvas"),W=1080,H=Math.max(1080,420+rows.length*150);c.width=W;c.height=H;
  const g=c.getContext("2d"),dark=document.documentElement.dataset.theme==="dark"||(!document.documentElement.dataset.theme&&matchMedia("(prefers-color-scheme:dark)").matches);
  const bg=dark?"#1d1b18":"#f4ecdf",ink=dark?"#f3ede4":"#2b2620",mut=dark?"#b5ab9c":"#6d6457",acc="#e67e22";
  g.fillStyle=bg;g.fillRect(0,0,W,H);
  g.fillStyle=acc;g.fillRect(0,0,W,14);
  g.fillStyle=mut;g.font="600 34px system-ui,sans-serif";g.fillText(tr("HABIT TRACKER · MONTH RECAP"),72,110);
  g.fillStyle=ink;g.font="800 76px system-ui,sans-serif";g.fillText(title,72,200);
  let y=300;
  for(const [l,v,sub] of rows){
    g.fillStyle=mut;g.font="500 34px system-ui,sans-serif";g.fillText(tr(l),72,y);
    g.fillStyle=ink;g.font="700 52px system-ui,sans-serif";const lim=sub?20:28,vv=v.length>lim?v.slice(0,lim-1)+"…":v;g.fillText(vv,72,y+60);
    if(sub){g.fillStyle=mut;g.font="400 32px system-ui,sans-serif";g.textAlign="right";g.fillText(tr(sub),W-72,y+56);g.textAlign="left"}
    g.strokeStyle=dark?"#3a352f":"#ddd1bf";g.lineWidth=2;g.beginPath();g.moveTo(72,y+95);g.lineTo(W-72,y+95);g.stroke();
    y+=150;
  }
  g.fillStyle=mut;g.font="italic 34px system-ui,sans-serif";g.fillText(tr(line),72,H-60);
  return new Promise(r=>c.toBlob(b=>r({blob:b,url:c.toDataURL("image/png")}),"image/png"));   // data: URL for the preview (the page only allows data: images)
}
// ================= emoji picker =================
// A web page can't open the phone's emoji keyboard, so the emoji boxes open this grid instead of a text keyboard.
const EMOJI=[["Move","🏃","🚶","🏋️","🧘","🚴","🏊","🤸","⚽","🎾","🥾","💪","👟"],
 ["Health","💧","🥗","🍎","🥦","💊","😴","🛌","🌅","☀️","🧊","🦷","⚖️"],
 ["Mind","📖","✍️","🧠","🙏","📝","🎧","🎨","🎸","🎹","💻","🌱","📚"],
 ["Life","📞","👪","❤️","🐶","🧹","🍳","💰","📵","🌳","🏠","🛒","🎮"],
 ["Keep an eye on","☕","🍺","🍷","🍬","🍔","🍟","🚬","📱","📺","🎰","🥤","🍫"]];
let emoPick=null;
function closeEmoji(){if(emoPick){emoPick.remove();emoPick=null}}
function pickEmoji(anchor,cur,onPick){
  closeEmoji();
  const d=document.createElement("div");d.className="emopick";d.setAttribute("role","dialog");d.setAttribute("aria-label","Choose an emoji");
  d.innerHTML=EMOJI.map(([t,...es])=>`<b>${esc(t)}</b><div>${es.map(e=>`<button type="button" data-emo="${e}" aria-label="${e}"${e===cur?' class="on" aria-current="true"':""}>${e}</button>`).join("")}</div>`).join("")
    +`<button type="button" class="btn" data-emo="">No emoji</button>`;
  document.body.appendChild(d);emoPick=d;d._a=anchor;openedAt=Date.now();   // on the page itself: inside a sheet, its slide-in animation would move the picker
  placeEmoji();
  d.onclick=e=>{const b=e.target.closest("[data-emo]");if(!b)return;e.stopPropagation();closeEmoji();onPick(b.dataset.emo);try{anchor.focus({preventScroll:true})}catch(_){}};
  if(!matchMedia("(pointer:coarse)").matches)(d.querySelector(".on")||d.querySelector("[data-emo]")).focus({preventScroll:true});
}
document.addEventListener("pointerdown",e=>{if(emoPick&&!emoPick.contains(e.target)&&!e.target.closest(".emo"))closeEmoji()},true);
document.addEventListener("keydown",e=>{if(emoPick&&e.key==="Escape"){e.stopImmediatePropagation();closeEmoji()}},true);
// Phones resize and scroll the screen on their own (the keyboard hiding after you typed a name, the address bar),
// so the picker follows its emoji box instead of closing. It only closes once the box has left the screen.
let openedAt=0;
function placeEmoji(){
  const d=emoPick;if(!d)return;const a=d._a;if(!a||!a.isConnected){closeEmoji();return}
  const vv=window.visualViewport,W=vv?vv.width:innerWidth,H=vv?vv.height:innerHeight,oy=vv?vv.offsetTop:0,ox=vv?vv.offsetLeft:0;
  const r=a.getBoundingClientRect(),pw=Math.min(300,W-16);d.style.width=pw+"px";
  if(Date.now()-openedAt>700&&(r.bottom<oy||r.top>oy+H)){closeEmoji();return}
  const ph=d.offsetHeight;let top=r.bottom+6;if(top+ph>oy+H-8)top=Math.max(oy+8,r.top-ph-6);
  d.style.left=Math.max(ox+8,Math.min(r.left,ox+W-pw-8))+"px";d.style.top=top+"px";
}
addEventListener("resize",placeEmoji);
if(window.visualViewport){visualViewport.addEventListener("resize",placeEmoji);visualViewport.addEventListener("scroll",placeEmoji)}
document.addEventListener("scroll",e=>{if(emoPick&&!emoPick.contains(e.target))placeEmoji()},true);
// ================= your data: export, restore, delete =================
const stamp=()=>dkDate(new Date());
const backupText=()=>JSON.stringify({habits:S.habits,plans:S.plans,opts:S.opts,mantras:S.mantras,days:S.days});
function csvText(){
  const q=v=>{v=String(v==null?"":v);return /[",\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v};
  const AH=allHabits(),rows=[["date","weight","sleep_hours","sleep_score","steps","rest_day","memorable_moment",...AH.map(x=>x.name)].map(q).join(",")];
  Object.keys(S.days).sort().forEach(k=>{const e=S.days[k];
    rows.push([k,e.w,e.s,e.sc,e.st,e.rest?1:"",e.m,...AH.map(x=>{const v=valOf(e,x);return v?(isNum(x)?v:1):""})].map(q).join(","))});
  return rows.join("\n");
}
// Save a text file. On a phone the share sheet (Save to Files / Drive) is the dependable way; on a computer a normal download.
async function saveFile(name,text,mime){
  try{
    const f=new File([text],name,{type:mime});
    if(matchMedia("(pointer:coarse)").matches&&navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});return "shared"}
  }catch(e){if(e&&e.name==="AbortError")return "cancelled"}
  try{
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:mime}));a.download=name;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return "downloaded"
  }catch(e){return "failed"}
}
const saveMsg=r=>r==="downloaded"?"Saved to your downloads":r==="shared"?"Saved":r==="cancelled"?"":"Couldn't save a file here — use Copy instead";
function dataModal(msg){
  openModal(`<h2>Your data</h2>${msg?`<p><b>${esc(msg)}</b></p>`:""}
  <p style="margin-top:0">Your journal is yours: take a copy any time, or erase it.</p>
  <p style="margin:14px 0 6px"><b>Export</b></p>
  <div class="rowm sp"><button class="btn pri" id="dfile">⬇ Backup file</button><button class="btn" id="dfcsv">⬇ Spreadsheet (CSV)</button></div>
  <details id="ddet" style="margin:12px 0"><summary style="cursor:pointer;padding:8px 0">Copy or restore</summary>
    <p style="margin:4px 0 8px">Copy your backup as text, or choose a backup file or paste one below to restore it. Restoring replaces everything.</p>
    <textarea id="dt" aria-label="Backup data">${esc(backupText())}</textarea>
    <div class="rowm"><button class="btn" id="dcopy">Copy</button><button class="btn" id="dcsv">Copy as CSV</button></div>
    <div class="rowm"><button class="btn" id="dpick">Choose backup file…</button><button class="btn" id="drest">Restore from text</button></div>
    <input type="file" id="dfin" accept=".json,application/json,text/plain" hidden>
  </details>
  <p style="margin:14px 0 6px"><b>Delete</b></p>
  <div class="rowm sp"><button class="btn danger" id="ddel">Delete data…</button><button class="btn pri" id="dclose">Close</button></div>`);
  $("dfile").onclick=async()=>{const r=await saveFile(`habit-tracker-backup-${stamp()}.json`,backupText(),"application/json");if(saveMsg(r))toast(saveMsg(r))};
  $("dfcsv").onclick=async()=>{const r=await saveFile(`habit-tracker-${stamp()}.csv`,csvText(),"text/csv");if(saveMsg(r))toast(saveMsg(r))};
  $("dcsv").onclick=()=>{const txt=csvText();
    try{navigator.clipboard.writeText(txt).then(()=>toast("Copied — paste into Excel or Sheets"),()=>{$("dt").value=txt;$("dt").select();toast("Press Ctrl/Cmd+C to copy")})}
    catch(e){$("dt").value=txt;$("dt").select();toast("Press Ctrl/Cmd+C to copy")}};
  $("dcopy").onclick=()=>{$("dt").select();try{navigator.clipboard.writeText($("dt").value).then(()=>toast("Copied"),()=>toast("Press Ctrl/Cmd+C to copy"))}catch(e){toast("Press Ctrl/Cmd+C to copy")}};
  $("dpick").onclick=()=>$("dfin").click();
  $("dfin").onchange=()=>{const f=$("dfin").files[0];if(!f)return;
    if(f.size>5*1024*1024){toast("That file is too large to be a backup");return}
    const r=new FileReader();r.onload=()=>{$("dt").value=String(r.result||"");toast("File loaded — tap Restore from text")};r.onerror=()=>toast("Couldn't read that file");r.readAsText(f)};
  let armed=false;
  $("drest").onclick=()=>{
    if(!armed){armed=true;$("drest").textContent="Replace everything? Tap again";$("drest").classList.add("danger");return}
    try{const d=cleanBackup(JSON.parse($("dt").value));
    S={habits:d.habits,plans:d.plans,opts:d.opts,mantras:d.mantras,days:d.days,_t:Date.now()};
    for(const k in S.days){S.days[k]._t=Date.now();S.days[k].h=S.days[k].h&&typeof S.days[k].h==="object"&&!Array.isArray(S.days[k].h)?S.days[k].h:{}}
    cache();markDirty("cfg");Object.keys(S.days).forEach(markDirty);toast("Restored");closeModal()}catch(e){dataModal("That doesn't look like a valid backup.")}};
  $("ddel").onclick=()=>deleteModal();
  $("dclose").onclick=closeModal;
}
let reloadPage=()=>location.reload();
// Erase everything this device holds (journal, settings, reminders) and start fresh. Signs out of this device only.
async function eraseDevice(){
  try{if(isNativeApp())await bgDisable()}catch(e){}
  try{if(user&&sb)await sb.auth.signOut({scope:"local"})}catch(e){}
  try{localStorage.removeItem(REM_KEY);if(typeof scheduleReminders==="function")await scheduleReminders()}catch(e){}
  try{Object.keys(localStorage).filter(k=>k.startsWith(KEY)).forEach(k=>localStorage.removeItem(k))}catch(e){}
  reloadPage();
}
function deleteModal(){
  const si=!!(user&&sb);
  openModal(`<h2>Delete data</h2>
  <p style="margin-top:0">Deleting can't be undone. If you might want your journal later, save a copy first.</p>
  <div class="rowm"><button class="btn" id="xbk">⬇ Download a backup first</button></div>
  <div class="delopt"><b>This device</b><small>Erases the journal, settings and reminders stored here.${si?" You'll be signed out. Your cloud copy stays safe and comes back when you sign in again.":""}</small><button class="btn danger" data-k="dev">Erase this device…</button></div>
  ${si?`<div class="delopt"><b>Cloud copy</b><small>Deletes your journal from the cloud. This device keeps its copy.</small><button class="btn danger" data-k="cloud">Delete cloud data…</button></div>
  <div class="delopt"><b>My account</b><small>Deletes your account and everything in the cloud, and erases this device.</small><button class="btn danger" data-k="acct">Delete my account…</button></div>`:""}
  <div class="rowm"><button class="btn pri" id="xback" data-back>Back</button></div>`);
  $("xbk").onclick=async()=>{const r=await saveFile(`habit-tracker-backup-${stamp()}.json`,backupText(),"application/json");if(saveMsg(r))toast(saveMsg(r))};
  $("xback").onclick=()=>dataModal();
  $("modal").querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>confirmDelete(b.dataset.k));
}
function confirmDelete(kind,msg){
  const T={dev:["Erase this device","Everything stored on this device will be erased and the app will start fresh."],
           cloud:["Delete cloud data","Your journal will be removed from the cloud. This device keeps its copy."],
           acct:["Delete my account","Your account and all your cloud data will be deleted for good, and this device will be erased."]}[kind];
  openModal(`<h2>${T[0]}</h2><p style="margin-top:0">${T[1]}</p>
  <div class="err" id="xerr">${esc(msg||"")}</div>
  <label for="xin" style="display:block;margin:8px 0 4px">Type DELETE to confirm</label>
  <input id="xin" class="fld" autocomplete="off" autocapitalize="characters" aria-label="Type DELETE to confirm">
  <div class="rowm sp" style="margin-top:14px"><button class="btn" id="xno" data-back>Cancel</button><button class="btn danger" id="xgo" disabled>${T[0]}</button></div>`);
  const inp=$("xin"),go=$("xgo");
  inp.oninput=()=>{go.disabled=inp.value.trim().toUpperCase()!=="DELETE"};
  $("xno").onclick=()=>deleteModal();
  go.onclick=async()=>{
    if(go.disabled)return;go.disabled=true;go.textContent="Deleting…";
    try{
      if(kind==="dev"){await eraseDevice();return}
      if(!sb||!user)throw new Error("not signed in");
      if(kind==="cloud"){
        const a=await sb.from("journal_days").delete().eq("user_id",user.id),b=await sb.from("journal_config").delete().eq("user_id",user.id);
        try{await sb.from("journal_inbox").delete().eq("user_id",user.id)}catch(e){}
        if(a.error||b.error)throw(a.error||b.error);
        dirty=[];saveDirty();toast("Cloud data deleted");dataModal("Cloud data deleted.");return}
      if(kind==="acct"){
        const r=await sb.rpc("delete_my_account");
        if(r.error){
          const missing=r.error.code==="PGRST202"||/could not find the function|does not exist/i.test(r.error.message||"");
          return confirmDelete("acct",missing?"Account deletion isn't switched on yet. Run supabase/schema.sql once in Supabase's SQL Editor, then try again. Nothing was deleted.":"Couldn't delete the account — nothing was deleted. Check your connection and try again.")}
        await eraseDevice()}
    }catch(e){confirmDelete(kind,"Couldn't delete — nothing was changed. Check your connection and try again.")}
  };
  setTimeout(()=>inp.focus(),50);
}
// ---- CAPTCHA (only used when a site key is in config.js and CAPTCHA is switched on in Supabase) ----
const CAP={provider:String(CFG.CAPTCHA_PROVIDER||"turnstile").toLowerCase(),key:CFG.CAPTCHA_SITE_KEY||""};
let capToken="",capLoading=null;
function capScript(){
  if(capLoading)return capLoading;
  const src=CAP.provider==="hcaptcha"?"https://js.hcaptcha.com/1/api.js?render=explicit":"https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  capLoading=new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.async=true;s.onload=ok;s.onerror=()=>{capLoading=null;no(new Error("blocked"))};document.head.appendChild(s)});
  return capLoading;
}
async function capRender(){
  capToken="";const box=$("cap");if(!CAP.key||!box)return;
  box.textContent="Loading security check…";
  try{
    await capScript();
    const api=CAP.provider==="hcaptcha"?window.hcaptcha:window.turnstile;
    const t=document.documentElement.dataset.theme,dark=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);
    box.textContent="";
    const fail=why=>{capToken="";box.innerHTML=`<div class="note" style="margin:0 0 6px">${esc(why)}</div><button type="button" class="btn" id="capretry">Try the security check again</button>`;$("capretry").onclick=capRender};
    api.render(box,{sitekey:CAP.key,theme:dark?"dark":"light",callback:tok=>{capToken=tok},"expired-callback":()=>{capToken=""},
      "timeout-callback":()=>{capToken=""},
      "error-callback":code=>{fail(tf("The security check couldn't run{0}. If this keeps happening, tell the app's owner this code.",code?" (code "+code+")":""));return true}});
  }catch(e){box.textContent="Couldn't load the security check. Check your connection and try again."}
}
const capNeeded=()=>CAP.key&&!capToken;
// plain words for the errors people actually hit when asking for a reset email
const resetErr=e=>{const m=String(e&&e.message||e);
  if(/rate limit|too many|429|security purposes/i.test(m))return"Too many reset emails were asked for. Wait a few minutes (up to an hour) and try again, then use the newest email.";
  if(/captcha/i.test(m))return CAP.key?"The security check expired. Tick it again, then tap Forgot password.":capErr(m);
  if(/not authorized|not allowed|smtp|sending/i.test(m))return"The reset email couldn't be sent ("+m+"). The app owner needs to check the email settings in Supabase.";
  return m};
const capErr=m=>/captcha/i.test(m||"")&&!CAP.key?"Sign-in protection (CAPTCHA) is switched on for this app, but this copy hasn't been set up for it yet. The owner needs to add the site key to config.js.":m;

function accountModal(msg,mode){
  if(!cloudConfigured){
    openModal(`<h2>Sync</h2><p>Cloud sync isn't set up on this copy of the app, so your journal is saved only on this device.</p><div class="rowm"><button class="btn pri" id="aclose">OK</button></div>`);
    $("aclose").onclick=closeModal;return;
  }
  if(user){
    openModal(`<h2>Account</h2><p>Signed in as <b>${esc(user.email)}</b>.<br>${e2eOn()?"🔒 End-to-end encrypted: your journal is locked with your password before it leaves this device, so only you can read it.":E2E.st==="na"?"Your journal syncs between your devices. Encryption isn't switched on for this database yet.":"🔒 Your journal is locked on this device. Unlock it to sync."}</p><div class="err" id="aerr">${esc(msg||"")}</div>
    <div class="rowm sp"><button class="btn" id="anow">Sync now</button><button class="btn" id="aout">Sign out</button></div>
    <div class="rowm sp"><button class="btn" id="achg">Change password</button>${e2eOn()?'<button class="btn" id="arc">New recovery key</button>':syncBlocked()?'<button class="btn pri" id="aunl">Unlock</button>':"<span></span>"}</div>
    <div class="rowm sp" style="margin-top:20px"><button class="btn danger" id="adel">Delete data…</button><button class="btn pri" id="aclose">Close</button></div>
    <p>Want a copy first? Export it, or delete your data or account, from More → Your data.</p>`);
    $("aclose").onclick=closeModal;
    $("anow").onclick=async()=>{await pull();toast("Synced")};
    $("achg").onclick=()=>passwordModal();
    if($("arc"))$("arc").onclick=()=>newRecoveryModal();
    if($("aunl"))$("aunl").onclick=()=>unlockModal();
    $("aout").onclick=async()=>{await flush();if(isNativeApp())await bgDisable();await sb.auth.signOut();forgetDek();S=freshState();cache();dirty=[];saveDirty();user=null;closeModal();status();toast("Signed out")};
    $("adel").onclick=()=>deleteModal();
    return;
  }
  const up=mode==="up";
  openModal(`<h2>${up?"Create account":"Sign in"}</h2><p>${up?"Make an account to sync your journal between your phone and computer.":"Sign in to sync your journal."} Anything already on this device will be uploaded to your account.</p>
  <input id="aem" class="fld" type="email" placeholder="Email" autocomplete="email" aria-label="Email">
  <input id="apw" class="fld" type="password" placeholder="Password" autocomplete="${up?"new-password":"current-password"}" aria-label="Password">
  <div style="margin:2px 0 4px"><button type="button" class="chip lnk" id="apt">${ic("eye")}Show password</button></div>
  ${CAP.key?`<div id="cap" style="margin:8px 0;min-height:70px"></div>`:""}
  <div class="err" id="aerr">${esc(capErr(msg)||"")}</div>
  <div class="rowm sp"><button class="btn" id="aalt">${up?"I have an account":"Create account"}</button><button class="btn pri" id="ago">${up?"Sign up":"Sign in"}</button></div>
  <div class="rowm sp">${up?"<span></span>":'<button class="btn" id="afg">Forgot password</button>'}<button class="btn" id="aclose">Keep using locally</button></div>`);
  $("aclose").onclick=closeModal;
  $("aalt").onclick=()=>accountModal("",up?"in":"up");
  const go=async()=>{
    const email=$("aem").value.trim(),password=$("apw").value;
    if(!email||password.length<6){$("aerr").textContent="Enter an email and a password of 6+ characters.";return}
    if(capNeeded()){$("aerr").textContent="Please complete the security check first.";return}
    $("ago").disabled=true;$("aerr").textContent="Working…";
    const captchaToken=capToken||undefined;
    E2E.pw=password;   // used once, right after signing in, to unlock (or set up) the journal's encryption
    const r=up?await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname,captchaToken}}):await sb.auth.signInWithPassword({email,password,options:{captchaToken}});
    if(r.error){E2E.pw=null;accountModal(r.error.message,mode);return}
    if(up&&!r.data.session){accountModal("Check your email to confirm your account, then sign in.","in");return}
    closeModal();toast("Signed in");
  };
  $("ago").onclick=go;
  $("apw").onkeydown=e=>{if(e.key==="Enter")go()};
  $("aem").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();$("apw").focus()}};
  $("apt").onclick=()=>{const p=$("apw"),s=p.type==="password";p.type=s?"text":"password";$("apt").innerHTML=ic("eye")+esc(tr(s?"Hide password":"Show password"))};
  if($("afg"))$("afg").onclick=async()=>{const email=$("aem").value.trim();if(!email){$("aerr").textContent="Type your email first.";return}
    if(capNeeded()){$("aerr").textContent="Please complete the security check first.";return}
    $("afg").disabled=true;$("aerr").textContent="Sending…";
    const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname,captchaToken:capToken||undefined});
    $("afg").disabled=false;
    $("aerr").textContent=r.error?resetErr(r.error):"If that email has an account, a reset link is on its way. Check your spam folder too, and open the newest email (older links stop working).";
    capRender(); // a token works only once, so get a fresh check
  };
  capRender();
}

function passwordModal(msg){
  if(!sb||!user){accountModal("","in");return}
  openModal(`<h2>Set a new password</h2><p>Choose a new password for <b>${esc(user.email||"your account")}</b>.</p>
   <input id="np1" class="fld" type="password" placeholder="New password (6+ characters)" autocomplete="new-password" aria-label="New password">
   <input id="np2" class="fld" type="password" placeholder="Repeat it" autocomplete="new-password" aria-label="Repeat new password">
   <div class="err" id="aerr">${esc(msg||"")}</div>
   <div class="rowm sp"><button class="btn" id="npx">Cancel</button><button class="btn pri" id="npgo">Save password</button></div>`);
  $("npx").onclick=closeModal;
  const go=async()=>{
    const a=$("np1").value,b=$("np2").value;
    if(a.length<6){$("aerr").textContent="Use at least 6 characters.";return}
    if(a!==b){$("aerr").textContent="The two passwords don't match.";return}
    $("npgo").disabled=true;$("aerr").textContent="Saving…";
    const r=await sb.auth.updateUser({password:a});
    if(r.error){passwordModal(r.error.message);return}
    const wasRecov=E2E.recov;E2E.recov=false;
    if(e2eOn()){if(!(await e2eRelockPw(a))){passwordModal("Your password changed, but the journal's lock couldn't be updated. Check your connection and save it again.");return}}
    else if(E2E.st==="locked"){toast("Password updated ✅");unlockModal(wasRecov?"Now enter your recovery key to open your journal.":"",a);return}
    else if(E2E.st==="none"){try{const s=await e2eSetup(a);toast("Password updated ✅");if(s.rc)recoveryModal(s.rc,true);else closeModal();pull();return}catch(e){}}
    closeModal();toast("Password updated ✅");if(e2eOn())pull();
  };
  $("npgo").onclick=go;$("np2").onkeydown=e=>{if(e.key==="Enter")go()};
}


// ================= encryption screens =================
// Unlock (locked) or switch on (none). pw: a password already known (just signed in or just changed) to lock the journal with.
function unlockModal(msg,pw,useRc){
  if(!sb||!user)return;
  const setup=E2E.st==="none";
  if(!setup&&E2E.st!=="locked"){closeModal();return}
  const rc=!setup&&!!useRc;
  openModal(`<h2>${setup?"Encrypt your journal":"Unlock your journal"}</h2>
   <p>${setup?"Your journal will be locked with your password before it leaves this device, so only you can read it, not even the app's owner. You'll also get a recovery key, in case you forget your password."
      :rc?"Enter the recovery key you saved when you set up encryption."+(pw?"":" Then enter your current password, so you can unlock with it next time.")
      :"Enter your password to open your journal on this device."}</p>
   ${rc?`<input id="ulrc" class="fld" type="text" placeholder="Recovery key (XXXX-XXXX-…)" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Recovery key">`:""}
   ${pw?"":`<input id="ulpw" class="fld" type="password" placeholder="${rc?"Current password":"Your account password"}" autocomplete="current-password" aria-label="Password">`}
   ${setup&&!pw?`<input id="ulpw2" class="fld" type="password" placeholder="Repeat it" autocomplete="current-password" aria-label="Repeat password">`:""}
   <div class="err" id="ulerr">${esc(msg||"")}</div>
   <div class="rowm sp"><button class="btn" id="ulno">Not now</button><button class="btn pri" id="ulgo">${setup?"Encrypt":"Unlock"}</button></div>
   ${setup?"":`<div class="rowm sp">${rc?'<button class="btn" id="ulpwb">Use password</button>':'<button class="btn" id="ulrcb">Use recovery key</button>'}<button class="btn danger" id="ulover">Start over…</button></div>`}
   <p class="note">${setup?"Until it's encrypted, nothing syncs. Your journal stays on this device.":"Until it's unlocked, nothing syncs on this device. Your journal here is still safe and usable."}</p>`);
  $("ulno").onclick=closeModal;
  if($("ulrcb"))$("ulrcb").onclick=()=>unlockModal("",pw,true);
  if($("ulpwb"))$("ulpwb").onclick=()=>unlockModal("",pw,false);
  if($("ulover"))$("ulover").onclick=()=>startOverModal(pw);
  const err=t=>{$("ulerr").textContent=t;$("ulgo").disabled=false};
  const go=async()=>{
    const p=pw||($("ulpw")?$("ulpw").value:"");
    if(!rc&&!p)return err("Enter your password.");
    if(setup&&!pw&&p!==$("ulpw2").value)return err("The two passwords don't match.");
    if(rc&&normRc($("ulrc").value).length!==32)return err("A recovery key is 32 letters and digits.");
    if(rc&&!p)return err("Enter your current password too.");
    $("ulgo").disabled=true;$("ulerr").textContent=setup?"Encrypting…":"Unlocking…";
    try{
      if(setup){
        const s=await e2eSetup(p);
        if(s.again)return unlockModal("Encryption was just switched on from another device. Unlock with your password.",pw);
        recoveryModal(s.rc,true);   // replaces this sheet in place: closing it first would also close the next one
      }else if(rc){
        if(!(await e2eUnlockRc($("ulrc").value)))return err("That recovery key doesn't match. Check it and try again.");
        await e2eRelockPw(p);closeModal();toast("🔓 Unlocked");
      }else{
        if(!(await e2eUnlockPw(p)))return err("That password doesn't open this journal. If you changed your password, use your recovery key.");
        closeModal();toast("🔓 Unlocked");
      }
      status();pull();bgRefresh();
    }catch(e){err("Couldn't reach the server. Check your connection and try again.")}
  };
  $("ulgo").onclick=go;
  for(const id of ["ulpw","ulpw2","ulrc"])if($(id))$(id).onkeydown=e=>{if(e.key==="Enter")go()};
  const f=$("ulrc")||$("ulpw");if(f)setTimeout(()=>f.focus(),50);
}
function startOverModal(pw){
  openModal(`<h2>Start over?</h2>
   <p>Without your password lock or your recovery key, nobody can open the journal stored in your account. Starting over <b>permanently deletes</b> it from the server and uploads this device's copy instead, encrypted with a new key.</p>
   <p>Anything only in your account (not on this device) will be lost. This can't be undone.</p>
   ${pw?"":`<input id="sopw" class="fld" type="password" placeholder="Your account password" autocomplete="current-password" aria-label="Password">`}
   <div class="err" id="soerr"></div>
   <div class="rowm sp"><button class="btn" id="sono" data-back>Back</button><button class="btn danger" id="sogo">Delete and start over</button></div>`);
  $("sono").onclick=()=>unlockModal("",pw);
  $("sogo").onclick=async()=>{
    const p=pw||$("sopw").value;if(!p){$("soerr").textContent="Enter your password.";return}
    $("sogo").disabled=true;$("soerr").textContent="Starting over…";
    try{const s=await e2eStartOver(p);if(s.rc)recoveryModal(s.rc,true);else closeModal();status();pull()}
    catch(e){$("sogo").disabled=false;$("soerr").textContent="Couldn't start over — nothing was changed. Check your connection and try again."}
  };
}
function recoveryModal(rc,first){
  E2E.rcShow={rc,first};   // until they confirm they saved it, nothing (Back, another sheet) can make this key disappear
  openModal(`<h2>${first?"🔒 Your journal is encrypted":"Your new recovery key"}</h2>
   <p>${first?"Save this recovery key somewhere safe, like a password manager or on paper. ":""}If you forget your password, it's the <b>only</b> way to open your journal. Nobody else can recover it, not even the app's owner.</p>
   <div class="rckey" id="rck">${esc(rc)}</div>
   <div class="rowm sp"><button class="btn" id="rccopy">Copy</button><button class="btn" id="rcsave">Download</button>${user&&user.email?'<button class="btn" id="rcmail">Email it to me</button>':""}</div>
   ${user&&user.email?'<p class="note">Email opens your own email app, so the key goes straight from this device to you. It never passes through the app\'s server.</p>':""}
   <label class="rcok"><input type="checkbox" id="rcok"> I've saved my recovery key</label>
   <div class="rowm"><button class="btn pri" id="rcdone" disabled>Done</button></div>`);
  $("rccopy").onclick=()=>{try{navigator.clipboard.writeText(rc).then(()=>toast("Copied"),()=>toast("Select the key and copy it"))}catch(e){toast("Select the key and copy it")}};
  $("rcsave").onclick=async()=>{const r=await saveFile("habit-tracker-recovery-key.txt",`Habit Tracker recovery key\n\n${rc}\n\nAccount: ${user?user.email:""}\nKeep this safe. It opens your encrypted journal if you forget your password.\n`,"text/plain");if(saveMsg(r))toast(saveMsg(r))};
  if($("rcmail"))$("rcmail").onclick=()=>{const b=`Your Habit Tracker recovery key:\n\n${rc}\n\nIt opens your encrypted journal if you forget your password. Keep this email somewhere safe, or save the key in a password manager and delete this email.`;location.href=`mailto:${encodeURIComponent(user.email)}?subject=${encodeURIComponent("Habit Tracker recovery key")}&body=${encodeURIComponent(b)}`};
  $("rcok").onchange=()=>{$("rcdone").disabled=!$("rcok").checked};
  $("rcdone").onclick=()=>{E2E.rcShow=null;closeModal()};
}
function newRecoveryModal(){
  openModal(`<h2>New recovery key</h2><p>This makes a new recovery key. Your old one will stop working.</p><div class="err" id="nrerr"></div>
   <div class="rowm sp"><button class="btn" id="nrno">Cancel</button><button class="btn pri" id="nrgo">Make a new key</button></div>`);
  $("nrno").onclick=closeModal;
  $("nrgo").onclick=async()=>{$("nrgo").disabled=true;try{const rc=await e2eNewRecovery();recoveryModal(rc,false)}catch(e){$("nrgo").disabled=false;$("nrerr").textContent="Couldn't reach the server. Try again."}};
}
// ================= first-run setup =================
const PRESETS=[
 ["Move",[["ex","Workout (30+ min)","💪"],["steps","10,000 steps","👟"],["gym","Gym session","🏋️"],["run","Run","🏃"],["str","Stretch (10 min)","🤸"],["yoga","Yoga","🧘‍♀️"],["cycle","Bike ride","🚴"],["swim","Swim","🏊"]]],
 ["Body & health",[["cold","Cold shower or plunge","🧊"],["water","Drink 2L+ water","💧"],["early","In bed by 11pm","🛏️"],["wake","Up by 7am","⏰"],["protein","Hit protein goal","🥩"],["veg","5 fruit & veg","🥗"],["sun","Sunlight in first hour","🌅"],["vit","Take vitamins/meds","💊"]]],
 ["Mind",[["med","Meditate (10 min)","🧘"],["read","Read 20 pages","📖"],["jour","Journal","✍️"],["grat","Write 3 gratitudes","🙏"],["learn","Learn something (30 min)","🧠"],["deep","Deep work (2 hrs)","🎯"],["plan","Plan tomorrow","🗓️"],["create","Create something","🎨"],["lang","Language practice","🗣️"]]],
 ["Life & people",[["soc","Quality time with people","🫶"],["spk","Talk to a stranger","👋"],["alone","Time alone (30 min)","🌿"],["call","Call a friend or family","📞"],["out","Outside 30+ min","☀️"],["nophone","No phone in bed","📵"],["tidy","Tidy up (10 min)","🧹"],["money","Check spending","💰"]]],
 ["Keep an eye on",[["cof","Coffee","☕",1],["alc","Alcohol","🍷",1],["sug","Sugar or sweets","🍬",1],["smoke","Smoking or vaping","🚬",1],["sau","Sauna","🧖",1],["junk","Junk food","🍟",1],["scroll","Doomscrolling (1h+)","📱",1],["late","Screens after 10pm","📺",1]]],
];
const STARTER_SET=["cold","ex","jour","alone","soc","str","read","spk","cof","sau","med"];
let ob=null;
const obOpen=()=>$("ob").classList.contains("show");
function setObDone(){try{localStorage.setItem(KEY+".ob","1")}catch(e){}if(obOpen())hideOb()}
function maybeOnboard(){
  let done=false;try{done=!!localStorage.getItem(KEY+".ob")}catch(e){}
  if(done||Object.keys(S.days).length||user)return;
  ob={step:0,picked:[],custom:[],opts:{unit:"kg",goal:7,f:{w:1,s:1,sc:0,m:1}}};
  $("ob").classList.add("show");setBackdrop(true);obRender();
}
function hideOb(){
  // remove the history entries the setup steps added, so Back from Today leaves the app normally
  const n=ob?ob.step:0;
  $("ob").classList.remove("show");setBackdrop(false);ob=null;render();
  if(n>0&&history.state&&history.state.ob)try{history.go(-n)}catch(e){}
}
function obNameOf(id){for(const[,l]of PRESETS){const x=l.find(a=>a[0]===id);if(x)return x}return null}
function obRender(){
  if(typeof closeEmoji==="function")closeEmoji();
  if(!ob)return;
  const s=ob.step,N=4;
  const dots=`<div class="dots">${[0,1,2,3].map(i=>`<i class="${i<=s?"on":""}"></i>`).join("")}</div>`;
  let body="",foot="";
  if(s===0){
    body=`<div class="hero">${ic("month")}</div><h1 style="text-align:center">Habit Tracker</h1>
     <p class="sub" style="text-align:center">A habit tracker that feels like a handwritten journal — with streaks, levels and a year-long view.</p>
     <div class="feat"><span>${ic("today")}</span><div><b>Tick off your day</b><br><small>A few taps each day. Swipe between days.</small></div></div>
     <div class="feat"><span>${ic("cal")}</span><div><b>Plan month by month</b><br><small>Life changes — so your habits can too, without losing any history.</small></div></div>
     <div class="feat"><span>${ic("year")}</span><div><b>See it add up</b><br><small>Streaks, heatmaps and weight &amp; sleep trends.</small></div></div>`;
    foot=`<button class="btn pri" id="obn">Get started</button>`+(cloudConfigured?`<button class="btn" id="oba">I already have an account</button>`:"");
  }else if(s===1){
    const sel=new Set(ob.picked);
    body=`<h1>Pick your habits</h1><p class="sub">Tap to choose. Every habit can be renamed later — make "10,000 steps" 12,000, say — and you can plan different habits each month while past months keep theirs.</p>
     <button class="btn" id="obv" style="margin-bottom:2px">${ic("spark")}Quick start: pick 11 popular habits for me</button>
     <p class="sub" style="font-size:calc(12px*var(--fs));margin:4px 0 0">${STARTER_SET.map(id=>esc(tr(obNameOf(id)[1]))).join(", ")}. You can untick any of them.</p>`+
     PRESETS.map(([g,l])=>`<div class="pgroup"><h3>${esc(g)}${g==="Keep an eye on"?" <span style='text-transform:none;letter-spacing:0'>(shown in red)</span>":""}</h3><div class="pchips">`+l.map(([id,nm,em,red])=>`<button class="pc ${red?"red":""} ${sel.has(id)?"on":""}" data-p="${id}">${em} ${esc(nm)}</button>`).join("")+`</div></div>`).join("")+
     `<div class="pgroup"><h3>Your own</h3><div class="pchips">${ob.custom.map((c,i)=>`<button class="pc on ${colCls(c)}" data-cx="${i}">${esc((c.e?c.e+" ":"")+c.name)} ✕</button>`).join("")}</div>
      <div class="hrow" style="margin-top:8px"><button type="button" class="emo ${ob.cem?"":"none"}" id="cem" aria-label="Emoji for your new habit: ${ob.cem||"none"}. Tap to choose">${ob.cem||"🙂"}</button><input type="text" id="cnm" maxlength="30" placeholder="Add your own…" aria-label="Habit name"><button class="btn" id="cad">Add</button></div></div>`;
    foot=`<button class="btn" id="obb">Back</button><button class="btn pri" id="obn" ${ob.picked.length+ob.custom.length?"":"disabled"}>${ob.picked.length+ob.custom.length?`Next · ${ob.picked.length+ob.custom.length} chosen`:"Pick at least one"}</button>`;
  }else if(s===2){
    const O=ob.opts,row=(k,l,sm)=>`<div class="optrow"><span>${l}<br><small style="color:var(--muted)">${sm}</small></span><button class="tg ${O.f[k]?"on":""}" data-f="${k}" role="switch" aria-checked="${!!O.f[k]}" aria-label="${l}"></button></div>`;
    body=`<h1>What else to log?</h1><p class="sub">Optional numbers for each day. Turn off anything you don't care about — you can change this later in More.</p>
     ${row("w","Weight","Daily weigh-in with a trend chart")}${row("s","Sleep hours","See how much you sleep")}${row("sc","Sleep score","From a watch or app, if you have one")}${row("m","Memorable moment","One line to remember each day")}
     <div class="optrow"><span>Weight unit</span><div class="seg"><button data-u="kg" class="${O.unit==="kg"?"on":""}">kg</button><button data-u="lb" class="${O.unit==="lb"?"on":""}">lb</button></div></div>
     ${O.f.s?`<div class="optrow"><span>Sleep goal</span><div class="step"><button id="gm" aria-label="Less">−</button><b>${O.goal}h</b><button id="gp" aria-label="More">+</button></div></div>`:""}`;
    foot=`<button class="btn" id="obb">Back</button><button class="btn pri" id="obn">Next</button>`;
  }else{
    const n=ob.picked.length+ob.custom.length;
    body=`<div class="hero">${ic("today")}</div><h1 style="text-align:center">You're all set</h1>
     <p class="sub" style="text-align:center">${n===1?"1 habit ready to go. Tap it on Home to tick it off.":n+" habits ready to go. Tap them on Home to tick them off."}</p>
     <div class="feat"><span>${ic("cal")}</span><div><b>Plan ahead</b><br><small>Open More → Plan habits to set up next month. Changes only affect that month onward.</small></div></div>
     ${cloudConfigured?`<div class="feat"><span>${ic("cloud")}</span><div><b>Back up and sync</b><br><small>Without an account, your journal is only on this device. Make a free account to keep it safe and use it on your phone and computer. Only you can read it.</small></div></div>`:""}
     <div class="feat"><span>${ic("bell")}</span><div><b>Daily reminder</b><br><small>Get a nudge each day at a time you pick: More → Daily reminder.</small></div></div>
     ${isNativeApp()?`<div class="feat"><span>${ic("watch")}</span><div><b>Connect your watch</b><br><small>More → Watch sync brings in steps, sleep and weight from Health Connect.</small></div></div>
     <div class="feat"><span>${ic("phone")}</span><div><b>Tick from your home screen</b><br><small>Long-press your home screen, tap Widgets and add Habit Tracker.</small></div></div>`:""}`;
    foot=`<button class="btn" id="obb">Back</button>`+(cloudConfigured?`<button class="btn" id="obs">Start tracking</button><button class="btn pri" id="obc">Create account</button>`:`<button class="btn pri" id="obs">Start tracking</button>`);
  }
  $("ob").innerHTML=`<div class="obin">${dots}${body}</div><div class="obfoot">${foot}</div>`;
  const g=id=>$(id);
  // each forward step is a history entry, so the phone's Back button goes back a step instead of closing the app
  if(g("obn"))g("obn").onclick=()=>{ob.step++;try{history.pushState({ob:1},"")}catch(e){}obRender();$("ob").scrollTo(0,0)};
  if(g("obb"))g("obb").onclick=()=>{if(history.state&&history.state.ob)history.back();else{ob.step--;obRender();$("ob").scrollTo(0,0)}};
  if(g("oba"))g("oba").onclick=()=>accountModal("","in");
  if(s===1){
    $("ob").querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>{const id=b.dataset.p,i=ob.picked.indexOf(id);if(i>=0)ob.picked.splice(i,1);else ob.picked.push(id);obRender()});
    $("ob").querySelectorAll("[data-cx]").forEach(b=>b.onclick=()=>{ob.custom.splice(+b.dataset.cx,1);obRender()});
    g("obv").onclick=()=>{ob.picked=[...STARTER_SET];obRender()};
    const add=()=>{const nm=g("cnm").value.trim();if(!nm)return;ob.custom.push({id:"h"+Date.now().toString(36)+ob.custom.length,name:nm,red:0,e:ob.cem||""});ob.cem="";obRender();g("cnm").focus()};
    g("cem").onclick=()=>pickEmoji(g("cem"),ob.cem||"",v=>{const typed=g("cnm").value;ob.cem=v;obRender();g("cnm").value=typed;g("cnm").focus()});
    g("cad").onclick=add;g("cnm").onkeydown=e=>{if(e.key==="Enter")add()};
  }
  if(s===2){
    $("ob").querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{ob.opts.f[b.dataset.f]=ob.opts.f[b.dataset.f]?0:1;obRender()});
    $("ob").querySelectorAll("[data-u]").forEach(b=>b.onclick=()=>{ob.opts.unit=b.dataset.u;obRender()});
    if(g("gm")){g("gm").onclick=()=>{ob.opts.goal=Math.max(5,ob.opts.goal-.5);obRender()};g("gp").onclick=()=>{ob.opts.goal=Math.min(10,ob.opts.goal+.5);obRender()}}
  }
  if(s===3){
    g("obs").onclick=()=>finishOb(false);
    if(g("obc"))g("obc").onclick=()=>finishOb(true);
  }
}
function finishOb(createAccount){
  const hs=[];
  for(const[,l]of PRESETS)for(const[id,nm,em,red]of l)if(ob.picked.includes(id))hs.push({id,name:tr(nm),red:red?1:0,e:em});
  // keep the order the person chose
  hs.sort((a,b)=>ob.picked.indexOf(a.id)-ob.picked.indexOf(b.id));
  for(const c of ob.custom)hs.push({id:c.id,name:c.name,red:0,...(c.e?{e:c.e}:{})});
  // then group by colour: green first, uncoloured, yellow, and red ("keep an eye on") last; the chosen order stays within each group
  hs.sort((a,b)=>colRank(a)-colRank(b));
  S.habits=hs;S.plans={};S.opts={...ob.opts,since:dkDate(new Date()),ui:(S.opts&&S.opts.ui)||undefined};
  try{localStorage.setItem(KEY+".ob","1")}catch(e){}
  pushConfig();
  hideOb();setView("home");
  toast("You're all set! 🎉");
  if(createAccount)setTimeout(()=>accountModal("","up"),250); // after the history clean-up has settled
}

// ================= watch sync (Android app, through Health Connect) =================
// Samsung watch -> Samsung Health -> Health Connect -> this app. Only works inside the Android app;
// in a browser the menu entry just explains how to get it.
const APK_URL="https://github.com/Set0Panda/HabitTracker/releases/download/android-latest/HabitTracker.apk";
const HS_KEY=KEY+".watch";
const isNativeApp=()=>{try{return !!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())}catch(e){return false}};
// ---- native crash guard (Android app) ----
// Every call into the phone's native code is noted before it starts and cleared when it answers. If the app closes
// mid-call (a crash in native code), the note is still there at the next start: that call is then skipped from now on,
// so the app keeps working, and Watch sync says which call it was (and shows the crash text, if one was recorded).
const NC_KEY=KEY+".ncall",ND_KEY=KEY+".ndead",NL_KEY=KEY+".nlast";
const jget=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
const jset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
(function nativeDeathCheck(){
  const inflight=jget(NC_KEY,[]);if(!inflight.length)return;
  const dead=new Set(jget(ND_KEY,[]));inflight.forEach(l=>dead.add(l));
  jset(ND_KEY,[...dead]);jset(NL_KEY,{calls:inflight,at:Date.now()});try{localStorage.removeItem(NC_KEY)}catch(e){}
})();
function guardPlugin(name,p){
  return new Proxy(p,{get:(t,m)=>{
    if(m==="then")return undefined;
    const f=t[m];if(typeof f!=="function")return f;
    return (...a)=>{
      const lab=name+"."+String(m);
      if(jget(ND_KEY,[]).includes(lab))return Promise.reject(new Error("skipped: "+lab+" closed the app last time"));
      const fl=jget(NC_KEY,[]);fl.push(lab);jset(NC_KEY,fl);
      const done=()=>{const x=jget(NC_KEY,[]),i=x.indexOf(lab);if(i>=0){x.splice(i,1);jset(NC_KEY,x)}};
      let r;try{r=f.apply(t,a)}catch(e){done();throw e}
      return Promise.resolve(r).finally(done);
    };
  }});
}
const nativeDeaths=()=>({dead:jget(ND_KEY,[]),last:jget(NL_KEY,null)});
function nativeRetry(){try{localStorage.removeItem(ND_KEY);localStorage.removeItem(NL_KEY)}catch(e){}}
let _health=null;
// When the Android shell opens a hosted website it gives the page only a small native bridge (no registerPlugin),
// so try the ways of reaching the plugin from most to least complete.
function health(){
  if(_health)return _health;
  const C=window.Capacitor;
  if(!C)throw new Error("native bridge not found");
  if(C.Plugins&&C.Plugins.Health)return _health=guardPlugin("Health",C.Plugins.Health);
  if(typeof C.nativePromise==="function")
    return _health=guardPlugin("Health",new Proxy({},{get:(_,m)=>opts=>C.nativePromise("Health",String(m),opts||{})}));
  if(typeof C.registerPlugin==="function")return _health=guardPlugin("Health",C.registerPlugin("Health"));
  throw new Error("native bridge has no way to call plugins");
}
const bridgeInfo=()=>{try{const C=window.Capacitor||{};return "bridge: "+Object.keys(C).slice(0,12).join(",")+(C.Plugins?" | plugins: "+Object.keys(C.Plugins).join(","):"")}catch(e){return ""}};
// "10,000 steps" -> 10000, "12k steps" -> 12000, "Walk 15K+ Steps" -> 15000 (so renaming the habit changes the goal)
function stepsTarget(h){
  const m=/(\d[\d,.\u00a0\u202f ]*)\s*(k)?\s*\+?\s*(?:daily\s+|de\s+)?(?:steps?|pasos|pas|passos|passi|pass|pași|paşi|schritte|stappen|steg|skridt|krok\p{L}*|korak\p{L}*|koraci|крок\p{L}*|шаг\p{L}*|крачк\p{L}*|ნაბიჯ\p{L}*|askel\p{L}*|samm\p{L}*|soļ\p{L}*|žingsn\p{L}*|βήμα\p{L}*|lépés\p{L}*|céim\p{L}*)(?!\p{L})/iu.exec(h.name||"");   // "steps" in any of the app's languages
  if(!m)return h.id==="steps"?10000:0;
  let n=parseFloat(m[1].replace(/[\s\u00a0\u202f]/g,"").replace(/[.,](?=\d{3}(\D|$))/g,"").replace(",","."));if(m[2])n*=1000;   // 10,000 · 10.000 · 10 000 · 12.5k
  return n>=100?n:0;
}
// setting a field by hand means it is no longer "from the watch"
function setField(k,f,v){const e=day(k);e[f]=v;if(e.hs)delete e.hs[f]}
// Turn the sleep records Health Connect returns into hours per night (the night is dated by the morning you woke up).
// Group the sleep records into nights: { "2026-12-11": {ms, start, end, deep, rem, light, awake} } (times in ms).
function sleepNights(samples){
  const seg=[];                                 // every piece of sleep data as [start, end, stage]
  for(const s of samples||[]){
    if(Array.isArray(s.stages)&&s.stages.length)for(const g of s.stages)seg.push([+new Date(g.startDate),+new Date(g.endDate),g.stage]);
    else seg.push([+new Date(s.startDate),+new Date(s.endDate),s.sleepState]);
  }
  const iv=seg.filter(g=>g[2]!=="awake"&&g[2]!=="inBed").map(g=>[g[0],g[1]]).sort((a,b)=>a[0]-b[0]);
  const U=[];                                   // union of overlapping records, so nothing is counted twice
  for(const [a,b] of iv){if(!(b>a))continue;const l=U[U.length-1];if(l&&a<=l.end)l.end=Math.max(l.end,b);else U.push({start:a,end:b})}
  const blocks=[];                              // short wake-ups (< 90 min) stay inside the same night
  for(const u of U){const l=blocks[blocks.length-1],len=u.end-u.start;
    if(l&&u.start-l.end<90*60000){l.end=u.end;l.ms+=len}else blocks.push({start:u.start,end:u.end,ms:len})}
  const best={};                                // the main sleep of each morning; naps are ignored
  for(const b of blocks){if(b.ms<30*60000)continue;const k=dkDate(new Date(b.end));if(!best[k]||b.ms>best[k].ms)best[k]=b}
  for(const k in best){                         // how long was spent in each stage during that night
    const b=best[k];b.deep=b.rem=b.light=b.awake=0;
    for(const [s,e,st] of seg){
      const len=Math.min(e,b.end)-Math.max(s,b.start);if(!(len>0))continue;
      if(st==="deep")b.deep+=len;else if(st==="rem")b.rem+=len;else if(st==="awake")b.awake+=len;else if(st!=="inBed")b.light+=len;
    }
  }
  return best;
}
function sleepHoursByDay(samples){
  const n=sleepNights(samples),out={};
  for(const k in n)out[k]=Math.round(n[k].ms/36e3)/100;
  return out;
}
// Health Connect has no "sleep score" (Samsung keeps its own score to itself), so this is an ESTIMATE from the stages:
// 50 points for enough hours (vs your goal), 30 for deep + REM share (40% = full marks), 20 for sleeping without long wake-ups.
// Needs stage data with deep or REM; otherwise it gives nothing rather than a made-up number.
function sleepScoresByDay(samples,goal){
  const n=sleepNights(samples),out={};
  for(const k in n){
    const b=n[k],asleep=b.deep+b.rem+b.light;
    if(!(b.deep+b.rem>0)||asleep<=0)continue;
    const dur=50*Math.min(1,(b.ms/36e5)/(goal||7)),rest=30*Math.min(1,((b.deep+b.rem)/asleep)/.4),cont=20*Math.min(1,(asleep/(asleep+b.awake))/.95);
    out[k]=Math.max(1,Math.min(100,Math.round(dur+rest+cont)));
  }
  return out;
}
// Put watch data into the journal. Fills empty fields or ones the watch filled before; never overwrites what you typed.
function mergeHealth(d){
  const O=opts(),res={steps:0,sleep:0,weight:0,score:0,scoreReal:0,ticks:0},todayK=dkDate(new Date());
  const keys=new Set([...Object.keys(d.steps||{}),...Object.keys(d.sleep||{}),...Object.keys(d.weight||{}),...Object.keys(d.score||{})]);
  for(const k of keys){
    if(k>todayK)continue;
    const e=peek(k)||{h:{}};let changed=false;
    // hs[field] says who filled it: 1 = the watch / an estimate, 2 = Samsung Health's own sleep score. Typing it yourself clears the mark.
    const fill=(f,v,src=1)=>{
      const empty=e[f]===""||e[f]==null,ours=e.hs&&e.hs[f];
      if(!(empty||ours))return false;
      if(ours&&ours>src)return false;                 // never replace Samsung's real score with an estimate
      if(String(e[f])===String(v)){if(ours&&ours!==src){const t=day(k);t.hs[f]=src;changed=true}return false}
      const t=day(k);t[f]=String(v);t.hs=t.hs||{};t.hs[f]=src;changed=true;return true;
    };
    // d.real.{s,w,st}[day] = the number came from Samsung Health itself (marked 2), so a Health Connect reading never replaces it
    const rl=f=>d.real&&d.real[f]&&d.real[f][k]?2:1;
    if(d.sleep&&d.sleep[k]>0&&fill("s",d.sleep[k],rl("s")))res.sleep++;
    if(d.score&&d.score[k]>0){const real=!!(d.scoreReal&&d.scoreReal[k]);if(fill("sc",d.score[k],real?2:1)){if(real)res.scoreReal++;else res.score++}}
    if(d.weight&&d.weight[k]>0){const w=O.unit==="lb"?d.weight[k]*2.20462:d.weight[k];if(fill("w",w.toFixed(1),rl("w")))res.weight++}
    let n=d.steps&&d.steps[k];
    if(n>0){
      const src=rl("st"),was=e.hs&&+e.hs.st||0;
      if(src<was&&!(k===todayK&&n>(+e.st||0)))n=+e.st||0;   // keep Samsung's count; only today's can still go up
      else if(e.st!==n||was!==src){const t=day(k);if(t.st!==n)res.steps++;t.st=n;if(src===2||was){t.hs=t.hs||{};t.hs.st=src}changed=true}
      for(const h of habitsForDay(k)){const t=stepsTarget(h);
        if(t&&n>=t&&!hitOf(e,h)){day(k).h[h.id]=tgtOf(h);changed=true;res.ticks++}}
    }
    if(changed)pushDay(k);
  }
  return res;
}
// ---- Samsung Health's own sleep score (optional; Android app only) ----
// Health Connect has no sleep score, so a small native plugin asks Samsung Health directly. It needs Samsung Health's
// "Developer mode for data read" switched on (Samsung only lets approved apps do this without it).
let _sh=null;
function shealth(){
  if(_sh)return _sh;
  const C=window.Capacitor;if(!C)throw new Error("native bridge not found");
  if(C.Plugins&&C.Plugins.ShealthSleep)return _sh=guardPlugin("ShealthSleep",C.Plugins.ShealthSleep);
  if(typeof C.nativePromise==="function")return _sh=guardPlugin("ShealthSleep",new Proxy({},{get:(_,m)=>o=>C.nativePromise("ShealthSleep",String(m),o||{})}));
  if(typeof C.registerPlugin==="function")return _sh=guardPlugin("ShealthSleep",C.registerPlugin("ShealthSleep"));
  throw new Error("native bridge has no way to call plugins");
}
const SH_KEY=KEY+".shs";
const shOn=()=>localStorage.getItem(SH_KEY)==="1";
// { "2026-12-11": 84, ... }: the score of each morning's main sleep (naps and unscored sessions are ignored)
async function readSamsungScores(days){
  const r=await shealth().readSleep({days:Math.min(3650,days+1)}),main={};
  for(const s of r.sessions||[]){
    if(!(s.minutes>=30))continue;
    if(!main[s.day]||s.minutes>main[s.day].minutes)main[s.day]=s;
  }
  const out={};
  for(const k in main)if(main[k].score>0)out[k]=Math.round(main[k].score);
  return out;
}
async function readHealth(days,types,until,noSamsung){   // until: read the days ending then (default now)
  const H=health(),endD=until?new Date(until):new Date(),start=new Date(endD);start.setHours(0,0,0,0);start.setDate(start.getDate()-(days-1));
  const end=endD.toISOString(),out={steps:{},sleep:{},weight:{},score:{},scoreReal:{},errors:[]};
  if(types.includes("steps"))try{
    const r=await H.queryAggregated({dataType:"steps",startDate:start.toISOString(),endDate:end,bucket:"day",aggregation:"sum"});
    for(const b of r.samples||[]){const k=dkDate(new Date(b.startDate));out.steps[k]=(out.steps[k]||0)+Math.round(b.value)}
  }catch(e){out.errors.push("steps: "+(e&&e.message||e))}
  if(types.includes("sleep"))try{
    const s0=new Date(start);s0.setDate(s0.getDate()-1);
    const r=await H.readSamples({dataType:"sleep",startDate:s0.toISOString(),endDate:end,limit:2000,ascending:true});
    const hrs=sleepHoursByDay(r.samples),sc=sleepScoresByDay(r.samples,opts().goal),from=dkDate(start);
    for(const k in hrs)if(k>=from)out.sleep[k]=hrs[k];
    for(const k in sc)if(k>=from)out.score[k]=sc[k];
  }catch(e){out.errors.push("sleep: "+(e&&e.message||e))}
  if(types.includes("weight"))try{
    const r=await H.readSamples({dataType:"weight",startDate:start.toISOString(),endDate:end,limit:1000,ascending:true});
    for(const s of r.samples||[])out.weight[dkDate(new Date(s.startDate))]=s.value; // ascending, so the last one of a day wins
  }catch(e){out.errors.push("weight: "+(e&&e.message||e))}
  if(shOn()&&!noSamsung){                                    // Samsung Health's own numbers win over Health Connect's
    shBusy(true);
    try{
    const kinds=await samsungKinds();
    if(kinds&&(kinds.sleep||kinds.steps||kinds.weight)){
      const sd=await readSamsung(dkDate(start),dkDate(endD),kinds);
      overlaySamsung(out,sd);
    }else try{                                               // older Android app, or only sleep allowed: just the real score
      const real=await readSamsungScores(days),from=dkDate(start);
      for(const k in real)if(k>=from){out.score[k]=real[k];out.scoreReal[k]=1}
    }catch(e){out.errors.push("Samsung sleep score: "+(e&&e.message||e))}
    }finally{shBusy(false)}
  }
  return out;
}
// If the app closes while it's reading Samsung Health (a crash in the native part), the mark below is still set when it
// opens again: Samsung reading is then switched off, so the app can't keep crashing, and Watch sync says what happened.
const SHB_KEY=KEY+".shbusy",SHC_KEY=KEY+".shcrash";
function shBusy(on){try{on?localStorage.setItem(SHB_KEY,String(Date.now())):localStorage.removeItem(SHB_KEY)}catch(e){}}
function shCrashCheck(){
  try{if(localStorage.getItem(SHB_KEY)){localStorage.removeItem(SHB_KEY);localStorage.setItem(SH_KEY,"0");localStorage.setItem(SHC_KEY,"1")}}catch(e){}
}
// ---- Samsung Health as the main source (steps, sleep hours, weight, score) ----
// Health Connect only holds what Samsung Health copied into it since the two were connected, and its step totals can
// differ from what the Samsung Health app shows. With Samsung access on, the app reads Samsung Health directly instead.
async function samsungKinds(){                       // which kinds Samsung Health lets us read; null on an older Android app
  try{return await shealth().statusAll()}catch(e){return null}
}
async function askSamsungAll(){
  try{return await shealth().requestAll()}catch(e){return null}
}
// a session counts towards the night unless it's a daytime nap (ends between noon and 8pm and is under 3 hours)
const isNap=s=>{const h=+String(s.end||"").slice(11,13);return s.minutes<180&&h>=12&&h<20};
async function readSamsung(fromK,toK,kinds){
  const out={steps:{},sleep:{},weight:{},score:{},errors:[]};
  if(kinds.steps)try{
    const r=await shealth().readSteps({from:fromK,to:toK});
    for(const d of r.days||[])if(d.day>=fromK&&d.day<=toK&&d.steps>0)out.steps[d.day]=Math.round(d.steps);
  }catch(e){out.errors.push("Samsung steps: "+(e&&e.message||e))}
  if(kinds.sleep)try{
    const r=await shealth().readSleep({from:fromK,to:toK}),tot={},main={};
    for(const s of r.sessions||[]){
      if(!(s.minutes>=15)||s.day<fromK||s.day>toK||isNap(s))continue;
      tot[s.day]=(tot[s.day]||0)+s.minutes;          // a night split into pieces still adds up to the whole night
      if(!main[s.day]||s.minutes>main[s.day].minutes)main[s.day]=s;
    }
    for(const k in tot)if(tot[k]>=30)out.sleep[k]=Math.round(tot[k]/60*100)/100;
    for(const k in main)if(main[k].score>0)out.score[k]=Math.round(main[k].score);
  }catch(e){out.errors.push("Samsung sleep: "+(e&&e.message||e))}
  if(kinds.weight)try{
    const r=await shealth().readWeight({from:fromK,to:toK}),last={};
    for(const p of r.points||[])if(p.day>=fromK&&p.day<=toK&&p.kg>0&&(!last[p.day]||p.time>last[p.day].time))last[p.day]=p;
    for(const k in last)out.weight[k]=Math.round(last[k].kg*10)/10;
  }catch(e){out.errors.push("Samsung weight: "+(e&&e.message||e))}
  return out;
}
function overlaySamsung(out,sd){                     // Samsung's numbers replace Health Connect's for the same day
  out.real=out.real||{st:{},s:{},w:{}};out.scoreReal=out.scoreReal||{};
  for(const k in sd.steps){out.steps[k]=sd.steps[k];out.real.st[k]=1}
  for(const k in sd.sleep){out.sleep[k]=sd.sleep[k];out.real.s[k]=1}
  for(const k in sd.weight){out.weight[k]=sd.weight[k];out.real.w[k]=1}
  for(const k in sd.score){out.score[k]=sd.score[k];out.scoreReal[k]=1}
  out.errors.push(...sd.errors);
}
// ---- full history import ----
// Health Connect only lets apps read the 30 days before access was first granted, unless the user also allows
// "access past data" (READ_HEALTH_DATA_HISTORY). With that, read backwards in 60-day chunks until 8 empty months
// in a row (or 2020, the database's earliest date). Only empty boxes are filled: nothing you typed is changed.
async function importHistory(onProgress){
  if(!isNativeApp())return{msg:"Importing history needs the Android app."};
  if(watchSync.busy)return{msg:"A sync is already running. Try again in a moment."};
  watchSync.busy=true;
  try{
    const H=health(),want=["steps","sleep","weight"];
    const st=await H.requestAuthorization({read:want,write:[],requestHistoryAccess:true});
    const types=want.filter(t=>(st.readAuthorized||[]).includes(t));
    // with Samsung Health allowed, its full history is read directly, so Health Connect's past-data permission is optional
    const kinds=shOn()?await samsungKinds():null,sOk=!!(kinds&&(kinds.sleep||kinds.steps||kinds.weight));
    if(!sOk){
      if(!types.length)return{msg:"No access was granted. Allow steps, sleep and weight, then try again."};
      if(st.historyAccessAvailable===false)return{msg:"Health Connect on this phone is too old to share data older than 30 days. Update Health Connect (Play Store → Health Connect, or a system update), then try again."};
      if(st.historyAccessAuthorized===false)return{msg:"Access to past data wasn't allowed. Tap Import again and allow it, or switch it on in Health Connect settings → App permissions → Habit Tracker."};
      if(st.historyAccessAuthorized!==true)return{msg:"This version of the Android app can't ask for past data yet. Install the latest app from the download page, then try again."};
    }
    const floor=new Date(2020,0,1),tot={steps:0,sleep:0,weight:0,score:0,scoreReal:0,ticks:0},errs=new Set();
    let until=new Date(),empty=0,oldest=null,chunks=0;
    while(types.length&&until>floor&&empty<4&&chunks<40){
      const start=new Date(until);start.setDate(start.getDate()-60);
      const days=Math.max(1,Math.round((until-Math.max(start,floor))/864e5));
      const d=await readHealth(days,types,until,true);
      d.errors.forEach(e=>errs.add(e));
      const found=Object.keys(d.steps).length+Object.keys(d.sleep).length+Object.keys(d.weight).length;
      if(found){empty=0;const ks=[...Object.keys(d.steps),...Object.keys(d.sleep),...Object.keys(d.weight)].sort();if(!oldest||ks[0]<oldest)oldest=ks[0]}else empty++;
      const r=mergeHealth(d);for(const k in tot)tot[k]+=r[k]||0;
      chunks++;until=start;onProgress&&onProgress(start,tot);
      await new Promise(res=>setTimeout(res,50));       // let the screen update between chunks
    }
    // Samsung Health keeps everything, including what's older than Health Connect: read it a year at a time
    if(sOk){shBusy(true);try{
      let to=new Date(),emptyY=0,years=0;
      while(to>floor&&emptyY<2&&years<8){
        const from=new Date(to);from.setDate(from.getDate()-364);if(from<floor)from.setTime(floor.getTime());
        const sd=await readSamsung(dkDate(from),dkDate(to),kinds);sd.errors.forEach(e=>errs.add(e));
        const ks=[...Object.keys(sd.steps),...Object.keys(sd.sleep),...Object.keys(sd.weight)].sort();
        if(ks.length){emptyY=0;if(!oldest||ks[0]<oldest)oldest=ks[0]}else emptyY++;
        const d={steps:{},sleep:{},weight:{},score:{},scoreReal:{},errors:[]};overlaySamsung(d,sd);
        const r=mergeHealth(d);for(const k in tot)tot[k]+=r[k]||0;
        years++;to=new Date(from);to.setDate(to.getDate()-1);onProgress&&onProgress(from,tot,"Samsung Health");
        await new Promise(res=>setTimeout(res,50));
      }
      tot.samsung=true;
      }finally{shBusy(false)}
    }else if(shOn())try{                                // older Android app: Samsung's real scores only
      const span=oldest?Math.ceil((Date.now()-new Date(oldest))/864e5)+2:60,real=await readSamsungScores(span);
      const r=mergeHealth({steps:{},sleep:{},weight:{},score:real,scoreReal:Object.fromEntries(Object.keys(real).map(k=>[k,1]))});tot.scoreReal=(tot.scoreReal||0)+(r.scoreReal||0);
    }catch(e){errs.add("Samsung sleep score: "+(e&&e.message||e))}
    renderHUD(true);
    return{ok:true,history:true,...tot,oldest,errors:[...errs]};
  }catch(e){return{msg:"Import failed: "+(e&&e.message||e)}}
  finally{watchSync.busy=false}
}
async function watchSync(manual,forceSpan){
  if(!isNativeApp()||watchSync.busy)return null;
  watchSync.busy=true;
  try{
    const H=health(),av=await H.isAvailable();
    if(!av.available)return{msg:`Health Connect isn't available on this phone${av.reason?" ("+av.reason+")":""}. On Android 13 or older, install “Health Connect” from the Play Store, then try again.`};
    const want=["steps","sleep","weight"];
    let st=await H.checkAuthorization({read:want,write:[]});
    if(want.some(t=>!(st.readAuthorized||[]).includes(t))){
      if(!manual)return null;
      st=await H.requestAuthorization({read:want,write:[]});
    }
    const types=want.filter(t=>(st.readAuthorized||[]).includes(t));
    if(!types.length)return{msg:"No access was granted. Tap Sync again and allow steps, sleep and weight, or open Health Connect settings below."};
    // first sync reads a month; later ones read back to the last sync (at least a week), so days away leave no gaps
    const lastT=+localStorage.getItem(HS_KEY)||0;
    // a one-off full month re-read after the steps-name fix, so days the old parser missed ("15K+ Steps") get ticked
    const refix=!localStorage.getItem(KEY+".stepsfix2");
    const span=forceSpan||(refix||!lastT?30:Math.min(30,Math.max(7,Math.ceil((Date.now()-lastT)/864e5)+2)));
    const data=await readHealth(span,types);
    const r=mergeHealth(data);
    try{localStorage.setItem(HS_KEY,String(Date.now()));localStorage.setItem(KEY+".stepsfix2","1")}catch(e){}
    renderHUD(true);
    return{ok:true,...r,errors:data.errors,found:{steps:Object.keys(data.steps).length,sleep:Object.keys(data.sleep).length,weight:Object.keys(data.weight).length},skipped:want.filter(t=>!types.includes(t))};
  }catch(e){return{msg:"Sync failed: "+(e&&e.message||e)+" ("+bridgeInfo()+")"}}
  finally{watchSync.busy=false}
}
const BG_SH="In the background it reads Health Connect; Samsung Health's own numbers replace them next time you open the app.";
function watchSummary(r){
  if(!r)return"";
  if(r.bg)return`<p><b>Background sync is on.</b> Your phone sends new watch data about once an hour, even with the app closed. Android picks the exact times, and it may wait longer when the battery is low.</p>`;
  if(r.msgOk)return`<p>${esc(r.msgOk)}</p>`;
  if(r.msg)return`<p class="err" style="display:block">${esc(r.msg)}</p>`;
  const bits=[];
  if(r.steps)bits.push(tr(`steps for ${r.steps} day${r.steps===1?"":"s"}`));
  if(r.sleep)bits.push(tr(`${r.sleep} night${r.sleep===1?"":"s"} of sleep`));
  if(r.scoreReal)bits.push(tr(`${r.scoreReal} sleep score${r.scoreReal===1?"":"s"} from Samsung Health`));
  if(r.score)bits.push(tr(`${r.score} sleep score${r.score===1?"":"s"} (estimated)`));
  if(r.weight)bits.push(tr(`${r.weight} weigh-in${r.weight===1?"":"s"}`));
  if(r.ticks)bits.push(tr(`${r.ticks} habit${r.ticks===1?"":"s"} ticked`));
  if(r.history)return(bits.length?`<p><b>History imported${r.samsung?" from Samsung Health":""}</b>${r.oldest?" "+esc(tf("(data found back to {0})",new Date(r.oldest+"T12:00").toLocaleDateString(LOC,{day:"numeric",month:"short",year:"numeric"}))):""}: ${esc(bits.join(", "))}.</p>`:`<p><b>Nothing older to add.</b> Either the days were already filled or Health Connect has no older data from Samsung Health.</p>`)+(r.errors&&r.errors.length?`<p class="err" style="display:block">${esc(r.errors.join(" · "))}</p>`:"");
  let t=bits.length?`<p><b>Updated:</b> ${esc(bits.join(", "))}.</p>`:`<p><b>Up to date.</b> Found steps on ${r.found.steps} day${r.found.steps===1?"":"s"}, sleep on ${r.found.sleep}, weight on ${r.found.weight}; nothing new to add.</p>`;
  if(r.skipped&&r.skipped.length)t+=`<p>Not allowed yet: ${esc(r.skipped.map(x=>tr(x)).join(", "))}.</p>`;
  if(r.errors&&r.errors.length)t+=`<p class="err" style="display:block">${esc(r.errors.join(" · "))}</p>`;
  return t;
}
function watchModal(res){
  if(!isNativeApp()){
    openModal(`<h2>⌚ Watch sync</h2><p>Syncing steps, sleep and weight from your watch or fitness app (anything that shares with Health Connect, like Samsung Health, Fitbit or Google Fit) works in the Android app. Web pages can't read Health Connect.</p>
     <p>Install the Android app on your phone, open More → Watch sync and allow access once.</p>
     <div class="rowm sp"><a class="btn pri" href="${APK_URL}" rel="noopener" style="text-decoration:none;text-align:center">Download Android app</a><button class="btn" id="wclose">Close</button></div>
     <p class="note">After downloading, open the file and allow “install unknown apps” for your browser if Android asks.</p>`);
    $("wclose").onclick=closeModal;return;
  }
  shCrashCheck();
  const nd=nativeDeaths(),crashed=!!localStorage.getItem(SHC_KEY)||!!nd.last;
  if(nd.last&&!res)res={msg:`The app closed while it was running “${nd.last.calls.join(", ")}”. That step is skipped from now on, so the rest keeps working. Send a screenshot of this to get it fixed.`};
  if(crashed&&!res)res={msg:"The app closed while reading Samsung Health, so reading it directly has been switched off. Watch data still comes from Health Connect. The details below help fix it."};
  const last=+localStorage.getItem(HS_KEY)||0;
  openModal(`<h2>⌚ Watch sync</h2><p>${tr(shOn()?"Reads steps, sleep and weight straight from Samsung Health, with Health Connect filling in anything Samsung doesn't share.":"Reads steps, sleep and weight from Health Connect, which your watch or fitness app fills (Samsung Health, Fitbit, Google Fit, Garmin and others).")} Anything you type yourself is never overwritten, and a habit with a step count in its name (like “15K steps”) ticks itself when you reach it.</p>
   ${watchSummary(res)}
   ${crashed?`<p class="note" id="shcr" style="user-select:text;word-break:break-word">Looking for the error…</p><div class="rowm"><button class="btn" id="nretry">Try those steps again</button></div>`:""}
   <p class="note" style="margin-bottom:6px">${esc(last?tf("Last synced {0}.",new Date(last).toLocaleString(LOC,{weekday:"short",hour:"numeric",minute:"2-digit"})):tr("Not synced yet."))} ${esc(tr("It also syncs by itself when you open the app."))}</p>
   <div class="rowm sp"><button class="btn pri" id="wsync">Sync now</button><button class="btn" id="wset">Health Connect settings</button></div>
   <details class="note"><summary>Nothing showing up?</summary><p style="margin:6px 0 0">Open your watch's app and let it share steps, sleep and weight with Health Connect (in Samsung Health: Settings → Health Connect), then tap Sync now.</p></details>
   <h3 style="margin:16px 0 4px">Background sync</h3>
   <div class="optrow"><span>Sync in the background (about hourly)</span><button class="tg ${bgOn()?"on":""}" id="bgtg" role="switch" aria-checked="${bgOn()}" aria-label="Sync watch data in the background"></button></div>
   <p class="note" id="bgst" style="margin-top:2px">${esc(tr(bgOn()?"Checking…":"Keeps steps, sleep and weight up to date while the app is closed, so your computer shows them too. Needs you to be signed in."))}${shOn()?" "+esc(tr(BG_SH)):""}</p>
   ${shOn()?`<h3 style="margin:16px 0 4px">Samsung Health</h3>
   <p class="note" style="margin-top:0">Reads straight from Samsung Health: the same steps, sleep and weight the Samsung Health app shows, your whole history, and Samsung's real sleep score. Without it, numbers come from Health Connect, which only has data from when you connected it and can differ from Samsung's, and the sleep score is an estimate.</p>
   <div class="optrow"><span>Read straight from Samsung Health</span><button class="tg ${shOn()?"on":""}" id="shtg" role="switch" aria-checked="${shOn()}" aria-label="Read steps, sleep and weight straight from Samsung Health"></button></div>
   <p class="note" id="shst" style="margin-top:2px"></p>
   <details class="note"><summary>How to switch it on (one time)</summary>
    <ol style="margin:6px 0 0;padding-left:20px">
     <li>Open Samsung Health, tap ⋮ (or ☰), then Settings → About Samsung Health.</li>
     <li>Tap the version number about 10 times. A “Developer mode (Samsung Health Data SDK)” button appears.</li>
     <li>Open it, accept the notice, and turn on Developer Mode for Data Read.</li>
     <li>Come back here and switch the option above on, then allow steps, sleep and weight when Samsung Health asks.</li>
    </ol>
    <p style="margin:6px 0 0">Samsung only lets approved apps read this without developer mode, so it can stop working after a Samsung Health update. Health Connect fills in when it does.</p>
   </details>`:""}
   <h3 style="margin:16px 0 4px">Older data</h3>
   <p class="note" style="margin-top:0">Normal syncs only reach back about a month. Import everything into empty days (back to 2020): from Samsung Health when it's switched on above, otherwise from Health Connect, which will ask you to allow access to past data. Nothing you typed is changed.</p>
   <div class="rowm"><button class="btn" id="whist">${ic("history")}Import full history</button></div>
   <div class="rowm"><button class="btn" id="wclose">Close</button></div>`);
  $("wclose").onclick=closeModal;
  if(crashed&&$("nretry"))$("nretry").onclick=()=>{nativeRetry();try{localStorage.removeItem(SHC_KEY)}catch(e){}closeModal();toast("Skipped steps will run again")};
  if(crashed)shealth().lastCrash().then(c=>{const el=$("shcr");if(el)el.textContent=c&&c.crash?"Error: "+c.crash:"No error was recorded (this happens if you closed the app yourself during a sync)."}).catch(()=>{const el=$("shcr");if(el)el.textContent=""});
  $("wset").onclick=()=>{try{health().openHealthConnectSettings()}catch(e){}};
  if(bgOn())bgs().status().then(st=>{const el=$("bgst");if(el)el.textContent=tr(bgStatusLine(st)||"Background sync is on.")+(shOn()?" "+tr(BG_SH):"")}).catch(()=>{});
  $("bgtg").onclick=async()=>{const b=$("bgtg");b.disabled=true;
    if(bgOn()){await bgDisable();watchModal({msgOk:"Background sync is off. Watch data still syncs when you open the app."});return}
    $("bgst").textContent="Starting… allow access to data in the background if Health Connect asks.";
    const r=await bgEnable();watchModal(r)};
  if($("shtg"))$("shtg").onclick=async()=>{
    if(shOn()){try{localStorage.setItem(SH_KEY,"0")}catch(e){}return watchModal(res)}
    $("shtg").disabled=true;
    try{
      let k=await askSamsungAll();                   // steps, sleep and weight; an older Android app can only ask for sleep
      if(!k){const r=await shealth().requestAccess();k={sleep:!!(r&&r.granted)}}
      if(!(k.sleep||k.steps||k.weight))return watchModal({msg:"Samsung Health didn't allow access. Switch it on again and tap Allow. If no permission screen appears, check that Developer Mode for Data Read is on (steps below)."});
      try{localStorage.setItem(SH_KEY,"1");localStorage.removeItem(SHC_KEY)}catch(e){}try{shealth().lastCrash({clear:true})}catch(e){}
      const x=await watchSync(true,30);              // read the last month again so Samsung's numbers replace Health Connect's
      watchModal(x);if(x&&x.ok)render();
    }catch(e){
      const m=String(e&&e.message||e);
      watchModal({msg:/not implemented|UNIMPLEMENTED|not available|no way/i.test(m)
        ?"This version of the Android app doesn't include Samsung sleep score support. Install the latest app from the download page, then try again."
        :"Couldn't connect to Samsung Health: "+m+". If it mentions permission or developer mode, turn on Developer Mode for Data Read (steps below)."});
    }
  };
  if(shOn())samsungKinds().then(k=>{const el=$("shst");if(!el)return;
    if(!k){el.textContent="Reading Samsung's sleep score. Install the latest Android app to read steps and weight from Samsung Health too.";return}
    const names={steps:"steps",sleep:"sleep",weight:"weight"},on=Object.keys(names).filter(n=>k[n]),off=Object.keys(names).filter(n=>!k[n]);
    const list=a=>{a=a.map(x=>tr(x));return a.length>1?a.slice(0,-1).join(", ")+" "+tr("and")+" "+a[a.length-1]:a.join("")};
    el.innerHTML=off.length?`${esc(tf("Reading {0} from Samsung Health.",on.length?list(on):tr("nothing yet")))} <button class="chip lnk" id="shall">${esc(tf("Allow {0} too",list(off)))}</button>`:esc(tr("Reading steps, sleep and weight from Samsung Health."));
    const b=$("shall");if(b)b.onclick=async()=>{b.disabled=true;const r=await askSamsungAll();const x=r&&(r.steps||r.weight||r.sleep)?await watchSync(true,30):null;watchModal(x||res);if(x&&x.ok)render()};
  });
  $("wsync").onclick=async()=>{$("wsync").disabled=true;$("wsync").textContent="Syncing…";const r=await watchSync(true);watchModal(r);if(r&&r.ok)render()};
  $("whist").onclick=async()=>{const b=$("whist");b.disabled=true;b.textContent="Starting…";
    const r=await importHistory((d,t,src)=>{b.textContent=`Reading${src?" "+src:""}… back to ${d.toLocaleDateString(LOC,{month:"short",year:"numeric"})} (${t.steps+t.sleep+t.weight} filled)`});
    watchModal(r);if(r&&r.ok)render()};
}
// ---- background watch sync (Android app) ----
// An hourly Android job reads Health Connect while the app is closed and sends the last three days to the bg_sync
// database function with a device key (see supabase/schema.sql). The app's own sign-in is never shared with it.
let _bg=null;
function bgs(){
  if(_bg)return _bg;
  const C=window.Capacitor;if(!C)throw new Error("native bridge not found");
  if(C.Plugins&&C.Plugins.BgSync)return _bg=guardPlugin("BgSync",C.Plugins.BgSync);
  if(typeof C.nativePromise==="function")return _bg=guardPlugin("BgSync",new Proxy({},{get:(_,m)=>o=>C.nativePromise("BgSync",String(m),o||{})}));
  if(typeof C.registerPlugin==="function")return _bg=guardPlugin("BgSync",C.registerPlugin("BgSync"));
  throw new Error("native bridge has no way to call plugins");
}
// ---- home-screen widget (Android app) ----
// The widget can't run this page, so the app hands it a snapshot: the habits due today and the next week, and labels in
// the person's language. Ticks made on the widget come back through widgetTake() (or, with background sync on, the
// encrypted inbox), and are applied like watch data: they can only add ticks, never remove them.

function widgetData(){
  const days={},d=new Date();
  for(let i=0;i<8;i++){
    const k=dkDate(d),e=peek(k);
    days[k]={list:habitsForDay(k).filter(x=>dueOn(x,k)).map(x=>{const num=x.n>1;
      return{id:x.id,t:(x.e?x.e+" ":"")+x.name,num:num?1:0,done:hitOf(e,x)?1:0,
             v:num?`${valOf(e,x).toLocaleString(LOC)} / ${tgtOf(x).toLocaleString(LOC)}${x.u?" "+x.u:""}`:""}})};
    d.setDate(d.getDate()+1)}
  return{title:tr("Today"),open:tr("Open Habit Tracker to load today's habits"),none:tr("Nothing due today"),
         allDone:tr("Perfect day!"),more:tr("+{0} more"),days};
}
function widgetSync(){
  clearTimeout(_wT);
  _wT=setTimeout(()=>{try{
    if(!isNativeApp()||wTaking)return;const B=bgs();if(!B||typeof B.widgetSet!=="function")return;
    // "synced": everything the widget ticked has reached this app, so its own record of them can go
    B.widgetSet({data:widgetData(),synced:!user||pulledAt>0}).catch(()=>{});
  }catch(e){}},800);
}
async function widgetTake(){
  try{
    if(!isNativeApp()||wTaking)return;const B=bgs();if(!B||typeof B.widgetTake!=="function")return;
    wTaking=true;
    const r=await B.widgetTake();
    if(r&&r.open)openTodayFromWidget();
    const days=r&&isObj(r.days)?r.days:{};
    if(Object.keys(days).length&&applyBgDays(days,dkDate(new Date()))){cache();remoteChanged()}
  }catch(e){}finally{wTaking=false;widgetSync()}
}
const BG_KEY=KEY+".bg";   // "1" while background sync is on for this phone
const bgOn=()=>localStorage.getItem(BG_KEY)==="1";
function bgSettings(){
  const k=dkDate(new Date()),O=opts();
  const ticks=habitsForDay(k).map(h=>({id:h.id,val:tgtOf(h),target:stepsTarget(h)})).filter(t=>t.target>0);
  // pub: an encrypted journal's public key; the phone seals what it uploads with it (see bg_sync_box)
  return{url:CFG.SUPABASE_URL,anonKey:CFG.SUPABASE_ANON_KEY,unit:O.unit,goal:+O.goal||7,ticks,pub:e2eOn()&&E2E.row?E2E.row.pub:""};
}
const bgUnsupported=m=>/not implemented|UNIMPLEMENTED|not available|no way|not found/i.test(String(m||""));
async function bgEnable(){
  if(!sb||!user)return{msg:"Sign in first (More → Sign in & sync). Background sync saves to your account so your computer stays up to date too."};
  let st;
  try{st=await bgs().requestAccess()}
  catch(e){return{msg:bgUnsupported(e&&e.message||e)?"This version of the Android app doesn't include background sync. Install the latest app from the download page, then try again.":"Couldn't ask Health Connect: "+(e&&e.message||e)}}
  if(!st.bgAvailable)return{msg:"Health Connect on this phone can't share data in the background yet. Update Health Connect (or Android), then try again."};
  if(!st.bgGranted)return{msg:"Background access wasn't allowed. Switch it on again and allow “Access data in the background”, or turn it on in Health Connect settings → App permissions → Habit Tracker."};
  if(e2eOn()&&!st.e2e)return{msg:"Your journal is encrypted, and this version of the Android app can't seal watch data for it yet. Install the latest app from the download page, then try again."};
  const r=await sb.rpc("bg_key_create");
  if(r.error)return{msg:/bg_key_create|function|schema cache/i.test(r.error.message)?"The database isn't set up for background sync yet. Run supabase/schema.sql again in the Supabase SQL Editor, then switch this on.":"Couldn't create the device key: "+r.error.message};
  try{await bgs().configure({enabled:true,key:r.data,...bgSettings()});await bgs().runNow()}
  catch(e){try{await sb.rpc("bg_key_revoke")}catch(_){}return{msg:"Couldn't start background sync: "+(e&&e.message||e)}}
  try{localStorage.setItem(BG_KEY,"1")}catch(e){}
  return{ok:true,bg:true};
}
async function bgDisable(){
  try{localStorage.removeItem(BG_KEY)}catch(e){}
  try{await bgs().configure({enabled:false})}catch(e){}
  try{if(sb&&user)await sb.rpc("bg_key_revoke")}catch(e){}
}
// keep the phone's copy of the settings current (steps habits, units, sleep goal) whenever the app opens
async function bgRefresh(){
  if(!isNativeApp()||!bgOn())return;
  if(!user){bgDisable();return}
  try{await bgs().configure({enabled:true,...bgSettings()})}catch(e){}
  bgWarn();
}
// the last background run failed: say so once (per failed run), with a way to the details
async function bgWarn(){
  try{
    const st=await bgs().status();
    if(!st||!st.enabled||!st.lastRun||st.lastOk)return;
    const seen=String(st.lastRun);if(localStorage.getItem("ht-bgwarn")===seen)return;
    localStorage.setItem("ht-bgwarn",seen);
    setTimeout(()=>toast(tf("Background sync failed: {0}",st.lastResult||tr("unknown error")),tr("Details"),()=>watchModal(),9000),1200);
  }catch(e){}
}
function bgStatusLine(st){
  if(!st||!st.enabled)return"";
  if(!st.lastRun)return"Waiting for its first run (Android decides the exact time; usually within the hour).";
  const when=new Date(st.lastRun).toLocaleString(LOC,{weekday:"short",hour:"numeric",minute:"2-digit"});
  return`${st.lastOk?"Last background sync":"Last background try"}: ${when} · ${st.lastResult||""}`;
}
function autoWatch(){
  shCrashCheck();
  if(!isNativeApp()||!localStorage.getItem(HS_KEY))return;
  if(Date.now()-(+localStorage.getItem(HS_KEY)||0)<15*60000&&localStorage.getItem(KEY+".stepsfix2"))return;
  watchSync(false).then(r=>{if(r&&r.ok&&(r.steps||r.sleep||r.weight||r.ticks)){toast("⌚ Synced from your watch");if(!busy()&&!modalOpen())render()}});
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)autoWatch()});
// tapping the widget's title opens Today, whatever page the app was left on
function openTodayFromWidget(){
  const go=()=>{sel=new Date();setView("today");hudBack();scrollTo({top:0})};
  if(modalOpen()){closeModal();setTimeout(go,80)}else go();
}
// (raw plugin, not the crash-guarded handle: a listener isn't a call that can close the app)
try{const P=isNativeApp()&&window.Capacitor.Plugins&&Capacitor.Plugins.BgSync;if(P&&typeof P.addListener==="function")P.addListener("widgetOpen",()=>widgetTake())}catch(e){}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)widgetTake()});
setTimeout(widgetTake,1200);   // ticks made on the widget while the app was closed

// ================= daily check-in reminder =================
// In the Android app: local notifications scheduled on the phone itself (no server, works offline).
// We schedule one per day for the next three weeks, and leave out today's if you've already logged, so it only nags when it should.
// Every time you open or log something, the week is scheduled again, so it keeps rolling forward.
// In a browser there is no way to wake the page up, so you get a banner on Today when you open the app after the time.
const REM_KEY=KEY+".rem",REM_DAYS=21;   // three weeks ahead, so the nudges keep coming even if you stop opening the app for a while
const REM_MSGS=["Time for your daily check-in ✅ It takes 30 seconds.","How did today go? Tick off your habits.","Quick check-in? Log today before you forget.","Keep it going — log today's habits.","A minute now saves guessing tomorrow. Check in?","Your future self will thank you. Log today."];
function remCfg(){try{return{on:false,t:"20:00",...JSON.parse(localStorage.getItem(REM_KEY)||"{}")}}catch(e){return{on:false,t:"20:00"}}}
function saveRem(c){try{localStorage.setItem(REM_KEY,JSON.stringify(c))}catch(e){}}
let _ln=null;
function notif(){
  if(_ln)return _ln;
  const C=window.Capacitor;if(!C)throw new Error("native bridge not found");
  if(C.Plugins&&C.Plugins.LocalNotifications)return _ln=C.Plugins.LocalNotifications;
  if(typeof C.nativePromise==="function")return _ln=new Proxy({},{get:(_,m)=>o=>C.nativePromise("LocalNotifications",String(m),o||{})});
  if(typeof C.registerPlugin==="function")return _ln=C.registerPlugin("LocalNotifications");
  throw new Error("notifications aren't available in this app version");
}
const loggedToday=()=>{const k=dkDate(new Date());return doneCount(k)>0||isRest(k)};
const pastRemTime=c=>{const[h,m]=c.t.split(":").map(Number),n=new Date();return n.getHours()*60+n.getMinutes()>=h*60+m};
async function scheduleReminders(){
  if(!isNativeApp())return;
  try{
    const N=notif(),c=remCfg();
    await N.cancel({notifications:Array.from({length:REM_DAYS},(_,i)=>({id:7001+i}))});
    if(!c.on)return;
    const perm=await N.checkPermissions();
    if(perm.display!=="granted")return;
    try{await N.createChannel({id:"checkin",name:tr("Daily check-in"),description:tr("A nudge to log your habits"),importance:3,visibility:1})}catch(e){}
    const[hh,mm]=c.t.split(":").map(Number),now=new Date(),list=[];
    for(let i=0;i<REM_DAYS;i++){
      const d=new Date(now);d.setDate(now.getDate()+i);d.setHours(hh,mm,0,0);
      if(d<=now)continue;                         // that time has passed today
      if(i===0&&loggedToday())continue;           // already checked in today: no nudge
      list.push({id:7001+i,title:"Habit Tracker",body:tr(REM_MSGS[(d.getDate()+i)%REM_MSGS.length]),channelId:"checkin",isExactNotification:false,schedule:{at:d.toISOString(),allowWhileIdle:true}});
    }
    if(list.length)await N.schedule({notifications:list});
  }catch(e){}
}
let remTimer=0;
function remSoon(){clearTimeout(remTimer);remTimer=setTimeout(scheduleReminders,1500)}
function reminderModal(msg){
  const c=remCfg(),nat=isNativeApp();
  openModal(`<h2>Daily reminder</h2>
   <p>A nudge at the time you choose, so you remember to log your day.${nat?" If you've already logged today, that day's reminder is skipped.":""}</p>
   <div class="optrow"><span>Remind me every day</span><button class="tg ${c.on?"on":""}" id="rtg" role="switch" aria-checked="${c.on}" aria-label="Daily reminder"></button></div>
   <div class="optrow"><span>Time</span><input type="time" id="rtime" class="fld" value="${esc(c.t)}" style="width:auto" aria-label="Reminder time"></div>
   ${msg?`<p class="note" style="color:var(--ink)">${esc(msg)}</p>`:""}
   ${nat?"":`<p class="note">Phone notifications need the Android app. In a browser you'll see a check-in reminder at the top of Home when you open the app after this time.</p>`}
   <div class="rowm sp">${nat?`<button class="btn" id="rtest">Send a test</button>`:"<span></span>"}<button class="btn pri" id="rdone">Done</button></div>`);
  $("rdone").onclick=closeModal;
  $("rtg").onclick=async()=>{
    const x=remCfg();x.on=!x.on;
    if(x.on&&nat){
      try{
        const N=notif();let p=await N.checkPermissions();
        if(p.display!=="granted")p=await N.requestPermissions();
        if(p.display!=="granted"){x.on=false;saveRem(x);return reminderModal("Notifications are blocked for this app. Turn them on in Android Settings → Apps → Habit Tracker → Notifications, then try again.")}
      }catch(e){x.on=false;saveRem(x);return reminderModal("Couldn't turn on notifications: "+(e&&e.message||e))}
    }
    saveRem(x);scheduleReminders();
    reminderModal(x.on?(nat?"On. You'll be reminded at "+x.t+" each day you haven't logged yet.":"On. You'll see a reminder on Today after "+x.t+"."):"Off.");
    render();
  };
  $("rtime").onchange=()=>{const x=remCfg();if(/^\d\d:\d\d$/.test($("rtime").value)){x.t=$("rtime").value;saveRem(x);setUi("rt",x.t);scheduleReminders();toast("Reminder time set to "+x.t);render()}};
  if(nat&&$("rtest"))$("rtest").onclick=async()=>{
    try{
      const N=notif();let p=await N.checkPermissions();
      if(p.display!=="granted")p=await N.requestPermissions();
      if(p.display!=="granted")return reminderModal("Notifications are blocked for this app. Turn them on in Android Settings → Apps → Habit Tracker → Notifications.");
      try{await N.createChannel({id:"checkin",name:tr("Daily check-in"),description:tr("A nudge to log your habits"),importance:3,visibility:1})}catch(e){}
      await N.schedule({notifications:[{id:7099,title:"Habit Tracker",body:tr("This is how your daily check-in will look. ✅"),channelId:"checkin",isExactNotification:false,schedule:{at:new Date(Date.now()+5000).toISOString(),allowWhileIdle:true}}]});
      toast("Test sent — it arrives in about 5 seconds");
    }catch(e){reminderModal("Couldn't send a test: "+(e&&e.message||e))}
  };
}
setTimeout(remSoon,2000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)remSoon()});

// ================= wiring =================
const VIEWS={home:["vHome","tHome"],today:["vToday","tToday"],month:["vMonth","tMonth"],year:["vYear","tYear"]};
// Tapping a day on Month or Year opens it in Today. Back (and the top-left button) then returns to Month/Year at the same scroll.
let drillFrom=null;
function showDay(d){const f={v:view,y:scrollY};sel=d;setView("today");drillFrom=f;hudBack()}
function hudBack(){const l=$("hhl");if(!l)return;const k=drillFrom?(drillFrom.v==="month"?"Month":"Year"):"Home";l.textContent=tr(k);$("hhome").setAttribute("aria-label",drillFrom?tr("Back")+": "+tr(k):tr("Back to Home"))}
function undrill(){const f=drillFrom;drillFrom=null;setView(f.v,true);requestAnimationFrame(()=>scrollTo({top:f.y}))}
function setView(v,fromPop){
  if(!fromPop||v!=="today")drillFrom=null;
  view=v;try{localStorage.setItem(KEY+".view",v)}catch(e){}
  for(const k in VIEWS){$(VIEWS[k][0]).classList.toggle("show",k===v);$(VIEWS[k][1]).classList.toggle("on",k===v);if(k===v)$(VIEWS[k][1]).setAttribute("aria-current","page");else $(VIEWS[k][1]).removeAttribute("aria-current")}
  $("hhome").classList.toggle("show",v!=="home");document.querySelector(".hud").classList.toggle("sub",v!=="home");
  jScrolled="";render();scrollTo({top:0});
  hudBack();
  if(fromPop)return;
  // keep the browser history in step with the screen, so Back means "go back" and not "close the app"
  const s=history.state||{};
  try{
    if(v==="home"){if(s.v){navBack=true;history.back()}}          // tapping Home undoes the extra entry
    else if(s.v)history.replaceState({v},"");                     // Month <-> Year: one entry is enough
    else history.pushState({v},"");
  }catch(e){}
}
function render(){
  renderHUD(false);
  if(view==="home")renderHome();else if(view==="today")renderToday();else if(view==="month")renderJournal();else renderYear();
}
$("tHome").onclick=()=>setView("home");
$("tToday").onclick=()=>{sel=new Date();setView("today")};
$("tMonth").onclick=()=>setView("month");
$("tYear").onclick=()=>{yr=new Date().getFullYear();setView("year")};
$("tMore").onclick=moreModal;
// signed out: open sign-in. Signed in: tap = sync right now (the account sheet is still under More)
$("sync").onclick=async()=>{
  if(!user)return accountModal("",cloudConfigured?"in":null);
  if(E2E.st==="locked"||E2E.st==="none")return unlockModal();
  if(!navigator.onLine){toast("You're offline — it will sync when you're back");return}
  setSync("↻ Syncing…","busy");failN=0;
  try{await flush();await pull()}catch(e){}
  status();if(!busy()&&!modalOpen())render();
  toast(dirty.length?"Couldn't sync everything yet — will retry":"☁ Up to date");
};
$("prev").onclick=()=>{cur.setMonth(cur.getMonth()-1);render()};
$("next").onclick=()=>{cur.setMonth(cur.getMonth()+1);render()};
$("planm").onclick=()=>habitsModal(`${cur.getFullYear()}-${pad(cur.getMonth()+1)}`);
document.querySelector(".mantra .face").onclick=e=>{const t=e.currentTarget.title;if(t)toast(t)};
$("mantra").onblur=()=>{
  const mk=`${cur.getFullYear()}-${pad(cur.getMonth()+1)}`,v=$("mantra").textContent.trim();
  if(v===mantraFor(mk))return; // unchanged: keep following the built-in line
  if(v)S.mantras[mk]=v;else delete S.mantras[mk];
  pushConfig();
};
$("mtitle").title="Back to this month";$("mtitle").style.cursor="pointer";
$("mtitle").onclick=()=>{cur=new Date();cur.setDate(1);render()};
$("mnow").onclick=()=>{cur=new Date();cur.setDate(1);render()};
$("mrecap").onclick=()=>recapModal(`${cur.getFullYear()}-${pad(cur.getMonth()+1)}`);
let updOffered=false;
if("serviceWorker" in navigator&&location.protocol.startsWith("http")){
  const hadCtl=!!navigator.serviceWorker.controller;
  // A new offline copy took over. The app opens from the network, so usually this page already runs the new
  // version: only offer Reload when it really is older (e.g. it was left open in the background).
  navigator.serviceWorker.addEventListener("message",e=>{const v=e.data&&e.data.version;if(v&&self.APP_VERSION&&v!==self.APP_VERSION&&!updOffered){updOffered=true;toast("A new version is ready","Reload",()=>location.reload(),12000)}});
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(hadCtl&&navigator.serviceWorker.controller)navigator.serviceWorker.controller.postMessage("version?")});
  navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).catch(()=>{});   // "none": also re-check version.js for updates
}
// left the app open overnight? when it comes back on a new day, move to the new "today"
// Month and Year also move along if they were on the old current month or year (e.g. left open over New Year)
let lastToday=dkDate(new Date());
function dayRollover(){
  const now=new Date(),t=dkDate(now);if(t===lastToday)return;
  const [wy,wm]=lastToday.split("-").map(Number);
  if(dkDate(sel)===lastToday)sel=new Date();
  if(cur.getFullYear()===wy&&cur.getMonth()===wm-1)cur=new Date(now.getFullYear(),now.getMonth(),1);
  if(yr===wy)yr=now.getFullYear();
  lastToday=t;
  if(!busy()&&!modalOpen()&&!obOpen())render();
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)dayRollover()});
setInterval(dayRollover,60000);   // the app left on screen past midnight
$("hhome").onclick=()=>{if(drillFrom)history.back();else setView("home")};
{ // fresh start: make Today the entry you land on when you press Back from Month/Year (a reload keeps its stack)
  const s=history.state||{};
  if(!(s.root||s.home||s.v))try{history.replaceState({root:1},"");history.pushState({home:1},"")}catch(e){}
}
applyUi();                                 // settings synced from your other device win over this device's older copy
setView("home");                          // the app always opens on Home
initSync();
setTimeout(autoWatch,1500);
setTimeout(maybeWhatsNew,1800);
// redraw the trend charts at their new size when the window is resized (debounced)
let trendT=0;addEventListener("resize",()=>{clearTimeout(trendT);trendT=setTimeout(()=>{const p=$("pane");if(p)document.querySelectorAll(".mhint").forEach(h=>h.classList.toggle("fits",p.scrollWidth<=p.clientWidth+2));if(view==="year"){fitHeat();if($("vYear").querySelector(".tchart"))bindTrends()}},150)});
// Android: the phone's Back button goes back a page (closes a sheet, returns to Home) instead of closing the app.
// Needs the App plugin in the APK (build 1015+); older APKs keep Android's default of closing the app.
try{const A=window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()&&Capacitor.Plugins&&Capacitor.Plugins.App;
  if(A)A.addListener("backButton",e=>{if(e&&e.canGoBack===false&&!modalOpen()&&view==="home")A.exitApp();else history.back()})}catch(e){}
// the Month swipe hint shows until someone has swiped the grid once
if(localStorage.getItem("ht-mhint"))document.documentElement.classList.add("hinted");
$("pane").addEventListener("scroll",()=>{if(!localStorage.getItem("ht-mhint")&&$("pane").scrollLeft>40){localStorage.setItem("ht-mhint","1");document.documentElement.classList.add("hinted")}},{passive:true});
