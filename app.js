/* =====================================================================
   MOAZ VOICE — v2 (full rebuild)
   Voice-first campaign agent for Moaz @ Nile Real Estate (@nilerestate)
   ---------------------------------------------------------------------
   - Moaz has severe eye fatigue → big high-contrast light UI, spoken
     everything, numbers always colored
   - Voice is the main interface: STT (ar-EG) + DUAL TTS:
     (a) browser speechSynthesis, (b) Google Translate TTS fallback
     so Arabic speech actually sounds Arabic on every device
   - Agent, not chatbot: search/analyze/report/file/WhatsApp actions
   - VISIBLE settings flow: get a Gemini key → paste → test (no silent
   ===================================================================== */

'use strict';

/* ---------- knowledge base (Nile Real Estate) ---------- */
const KB = {
  brand: 'Nile Real Estate',
  handle: '@nilerestate',
  phone: '01015470360',
  manager: 'Moaz',
  hero: 'R5 Villas — New Capital (2.5M EGP down, 12 yrs, immediate delivery)',
  backup: ['Compound One / Senz Mostakbal (2.5M–8M EGP)', 'Hyde Park New Cairo (5% down, 10 yrs)'],
  cplBand: [100, 250],
  cpqlMax: 600,
  slaMin: 5,
  slaWarn: 15,
  scale: 0.2,
  // 2026-2027 Egypt market benchmarks (see market-intel-2027.md, Dec 2026 sources)
  benchmark: {
    inflation2025: '12.11%',
    imfInflation2027: '~7.4%',
    imfGrowth2027: '5.9%',
    egpUsd: '>40',
    cdeRate: '~18.75%',
    expats: '14 مليون مصري في الخارج',
    note: 'شهادة بنكية ~18.75٪ (تشرين أول 2026) — استخدم سكربت المقارنة في البنك العقاري',
  },
};

const PLAN_PHASES = [
  { id: 'p0', name: 'المرحلة 0: التأسيس (أيام 1–7)', items: [
    { t: 'تأكيد صلاحيات الصفحة + Business Manager + تصنيف الإعلانات العقارية', done: false },
    { t: 'قفل الاسم المستعار @nilerestate + اللوغو + الهاتف الأساسي 01015470360', done: true },
    { t: 'الحصول على تأكيد سعر/خطة دفع مكتوبة لـ R5 Villas من المالك', done: false },
    { t: 'تهيئة ردود واتساب بزنس الترحيبية + 4 ردود سريعة + لينكات معلّمة', done: false },
    { t: 'تثبيت ميزانية الاختبار 7 أيام (1,500–3,000 جنيه/يوم)', done: true },
  ]},
  { id: 'p1', name: 'المرحلة 1: التصوير والتجهيز (أيام 8–14)', items: [
    { t: 'تصوير أول دفعة موقع (فيديو رئيسي 60 ثانية + 3 ريلز + 10 صور)', done: false },
    { t: 'مونتاج + ترجمة 3 زوايا فيديو عمودية', done: false },
  ]},
  { id: 'p2', name: 'المرحلة 2: الإطلاق والتعلم (أيام 15–30)', items: [
    { t: 'إطلاق حملة R5 Villas بقاعدة 72 ساعة بدون لمس الميزانية', done: false },
    { t: 'حافظ على رد واتساب أقل من 5 دقائق وقس CPQL أول 14 يوم', done: false },
  ]},
  { id: 'p3', name: 'المرحلة 3: التحسين والتوسع (أيام 31–60)', items: [
    { t: 'اقفل الزوايا الخاسرة، وسّع الفائزة +20%، شغّل إعادة الاستهداف', done: false },
    { t: 'أطلق البطل الثاني (Mostakbal / Hyde Park)', done: false },
  ]},
  { id: 'p4', name: 'المرحلة 4: التمييق والمغتربين (أيام 61–90)', items: [
    { t: 'اختبر زاوية المغتربين GCC/أوروبا + ركن الريسيل', done: false },
  ]},
];

function defaultState() {
  return {
    xl: false,
    autoNarrate: true,
    handsFree: false,
    voiceLang: 'ar-EG',
    voiceRate: 0.9,
    voicePitch: 1.0,
    ttsEngine: 'neural', // Gemini 3.8 Flash TTS (free tier, best quality); 'bundled' = offline fallback
    gemKey: '',
    gemModel: 'auto',      // auto = try FREE_MODELS in order
    activeModel: '',       // last model that actually answered
    campaign: { dailyBudget: 1500, spentToday: 0, replyMin: 0, status: 'ACTIVE', loopCycle: 0 },
    plan: JSON.parse(JSON.stringify(PLAN_PHASES)),
    tasks: [],
    mic: { deviceId: 'default', auto: true },
    leads: [
      { id: 'l1', name: 'هشام الدين', phone: '01015470360', compound: 'R5 Villas', tier: 'A', note: 'طلب معاينة الجمعة', time: '10:15' },
      { id: 'l2', name: 'ناديا سمير', phone: '01001001938', compound: 'Compound One', tier: 'B', note: 'سألت عن خطة دفع 2 غرفة', time: '11:40' },
    ],
    decisions: [{ date: '2026-12-13', cycle: 0, text: 'توحيد الهاتف على 01015470360 + البطل R5 Villas', applied: 'تم التثبيت من مراجعة @nilerestate', conf: 100 }],
    chat: [{ role: 'agent', text: 'مرحبًا يا Moaz. أنا وكيلك الصوتي لحملة Nile Real Estate. عينك مرتاحة، وأنا معاك. اضغط "أين أقف دلوقتي" أو اكلمني مباشرة.' }],
  };
}

let state = defaultState();
let activePin = null;
const LSK = 'moazvoice_plain_v2';
const ESK = 'moazvoice_aes_v2';

/* ---------- persistence + AES-256-GCM ---------- */
function b64e(b){let s='';for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return btoa(s);}
function b64d(s){const a=atob(s);const u=new Uint8Array(a.length);for(let i=0;i<a.length;i++)u[i]=a.charCodeAt(i);return u;}
async function deriveKey(pin, salt){
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), { name: 'PBKDF2' }, false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function save(){
  try{
    if (activePin && window.crypto && crypto.subtle) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveKey(activePin, salt);
      const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(state)));
      localStorage.setItem(ESK, JSON.stringify({ alg: 'AES-256-GCM', salt: b64e(salt), iv: b64e(iv), ct: b64e(new Uint8Array(ct)) }));
      localStorage.removeItem(LSK);
    } else {
      localStorage.setItem(LSK, JSON.stringify(state));
    }
  } catch (e) { console.warn('save failed', e); }
}
function load(){
  try {
    const p = localStorage.getItem(LSK);
    if (p) state = Object.assign(defaultState(), JSON.parse(p));
  } catch (e) { /* ignore */ }
}

/* ---------- toast ---------- */
function toast(msg, ms = 3200){
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.add('hidden'), ms);
}

/* ---------- VOICE ENGINE: bundled real Arabic audio (free, offline) ----------
   The Google-Translate TTS endpoint returns 404 from any hosted origin and
   most devices have no Arabic speechSynthesis voice. So we ship actual
   Egyptian-Arabic MP3 clips generated with edge-tts (no key/card) in
   voice/clips. Every guided message is spoken from these bundled files. */
const VOICE = { manifest: null, audio: null, failed: false, lastLine: '' };

async function loadVoice(){
  // Single-file Windows build embeds the manifest + audio as data URIs.
  if (window.__EMBEDDED_VOICE__) { VOICE.manifest = window.__EMBEDDED_VOICE__; return; }
  try {
    const r = await fetch('voice/manifest.json', { cache: 'force-cache' });
    if (r.ok) VOICE.manifest = await r.json();
    else VOICE.failed = true;
  } catch (e) { VOICE.failed = true; }
}
function browserHasArabicVoice(){
  const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  return vs.some(v => (v.lang || '').toLowerCase().startsWith('ar'));
}
/* Premium provider: Gemini 3.8 Flash TTS — studio-grade voice, supports
   Egyptian Arabic, FREE tier (no card). Used whenever a free API key exists.
   Bundled clips remain the offline fallback when there is no key/network. */
let neuralCache = {};
function numWords(n){
  n = Math.max(0, Math.round(Number(n)||0));
  const ones=['صفر','واحد','اتنين','تلاتة','أربعة','خمسة','ستة','سبعة','تمانية','تسعة','عشرة','حداشر','اتناشر','تلاتاشر','أربعتاشر','خمستاشر','ستاشر','سبعتاشر','تمانتاشر','تسعتاشر'];
  const tens={20:'عشرين',30:'تلاتين',40:'أربعين',50:'خمسين',60:'ستين',70:'سبعين',80:'تمانين',90:'تسعين'};
  const hundreds={100:'مية',200:'ميتين',300:'تلات مية',400:'أربعمية',500:'خمسمية',600:'ستمية',700:'سبعمية',800:'تمنمية',900:'تسعمية'};
  if(n<20) return ones[n];
  if(n<100){ const t=(Math.floor(n/10))*10,r=n%10; return r?ones[r]+' و'+tens[t]:tens[t]; }
  if(n<1000){ const h=(Math.floor(n/100))*100,r=n%100; return r?hundreds[h]+' و'+numWords(r):hundreds[h]; }
  if(n<1000000){ const th=Math.floor(n/1000),r=n%1000; const b=th===1?'ألف':(th===2?'ألفين':numWords(th)+' آلاف'); return r?b+' و'+numWords(r):b; }
  return n===1000000?'مليون':'مليون ونص';
}
function lineText(id, nums){
  const M=VOICE.manifest; if(!M||!M.lines[id]) return '';
  const values=Array.isArray(nums)?nums:(nums!==undefined?[nums]:[]);
  let ni=0;
  return M.lines[id].map(h=>{
    if(!h) return numWords(values[ni++]);
    return (M.texts&&M.texts[h])||'';
  }).join(' ').replace(/\s+/g,' ').trim();
}
async function neuralUrl(text){
  const key=state.gemKey;
  if(!key||!text) return null;
  const cacheKey=key.slice(-6)+'|'+text;
  if(neuralCache[cacheKey]) return neuralCache[cacheKey];
  const body={
    model:'gemini-3.8-flash-tts',
    input:[{type:'user_input',content:[{type:'text',text,
      annotations:[{type:'speech_metadata',style:'calm friendly natural Egyptian Arabic, warm mentor tone'}]}]}],
    response_format:{type:'audio'},
    generation_config:{speech_config:[{voice:'Charon'}]}
  };
  try{
    const res=await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{
      method:'POST', headers:{'x-goog-api-key':key,'Content-Type':'application/json'}, body:JSON.stringify(body)});
    if(!res.ok) return null;
    const d=await res.json();
    const steps=d.steps||[];
    let data=null;
    for(const st of steps){ for(const c of (st.content||[])){ if(c.type==='audio'&&c.data){ data=c.data; } } }
    if(!data) return null;
    const bin=atob(data); const bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
    const url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
    neuralCache[cacheKey]=url;
    return url;
  }catch(e){ return null; }
}
function playUrl(url, onDone){
  const a=VOICE.audio||(VOICE.audio=new Audio());
  a.src=url; a.playbackRate=Number(state.voiceRate)||0.95;
  a.onended=()=>{ if(onDone) onDone(); };
  a.onerror=()=>{ VOICE.failed=true; if(onDone) onDone(); };
  try{ const p=a.play(); if(p&&p.catch) p.catch(()=>{ if(onDone) onDone(); }); }catch(e){ if(onDone) onDone(); }
}
function neuralSpeak(text, onDone, fallback){
  const txt=String(text||'').trim(); if(!txt) return false;
  neuralUrl(txt).then(url=>{
    if(url){ VOICE.lastProvider='gemini-3.8-flash-tts'; playUrl(url,onDone); }
    else if(fallback){ fallback(); }
    else { VOICE.failed=true; if(onDone) onDone(); }
  });
  return true;
}

function playClip(file, onDone){
  if (!file) { if (onDone) onDone(); return; }
  const a = VOICE.audio || (VOICE.audio = new Audio());
  a.src = file && file.indexOf('data:') === 0 ? file : 'voice/clips/' + file;
  a.playbackRate = Number(state.voiceRate) || 0.9;
  a.onended = () => { if (onDone) onDone(); };
  a.onerror = () => { VOICE.failed = true; if (onDone) onDone(); };
  try { const p = a.play(); if (p && p.catch) p.catch(() => { if (onDone) onDone(); }); }
  catch (e) { if (onDone) onDone(); }
}
function playNumber(n, onDone){
  const M = VOICE.manifest;
  const key = String(Math.max(0, Math.round(Number(n) || 0)));
  const f = M && M.numbers[key];
  if (f) { playClip(f, onDone); return; }
  // unknown number: read its digits using the 0–9 clips
  const digits = key.split('');
  let i = 0;
  const next = () => {
    if (i >= digits.length) { if (onDone) onDone(); return; }
    const d = digits[i++];
    const df = M && M.numbers[d];
    if (df) playClip(df, next); else next();
  };
  next();
}
const LINE_ALIAS = { ask_open:'greet', ask_spend:'brief_2', ask_reply:'brief_1', ack:'key_ok' };
function say(id, nums, onDone){
  if (!state.autoNarrate && !onDone) return;
  const M = VOICE.manifest;
  const line = M && (M.lines[id] || M.lines[LINE_ALIAS[id]]);
  if (M && !line && LINE_ALIAS[id]) id = LINE_ALIAS[id];
  if (!line) { if (onDone) onDone(); else if (state.handsFree) startMic(); return; }
  if (state.gemKey && state.ttsEngine !== 'bundled') {
    const text = lineText(id, nums);
    if (text && neuralSpeak(text, onDone, () => playBundled(M, line, nums, onDone))) return;
  }
  playBundled(M, line, nums, onDone);
}
function playBundled(M, line, nums, onDone){
  VOICE.lastLine = 'bundled';
  const segs = line.map(h => h ? (M.clips[h] || null) : null);
  let i = 0, ni = 0;
  const values = Array.isArray(nums) ? nums : (nums !== undefined ? [nums] : []);
  const next = () => {
    if (i >= segs.length) {
      if (onDone) onDone();
      else if (state.handsFree) startMic();
      return;
    }
    const seg = segs[i++];
    if (seg) { playClip(seg, next); return; }
    const val = values[ni++];
    if (typeof val === 'number' || (typeof val === 'string' && /^\d+$/.test(val))) playNumber(val, next);
    else next();
  };
  next();
}
function lineShape(id){
  const M = VOICE.manifest;
  if (!M || !M.lines[id]) return null;
  return M.lines[id].map(h => h ? Object.keys(M.clips).find(k => M.clips[k] === h) || '' : '#').join(' ');
}
function speak(text, force = false, onDone = null){
  if (!text) return;
  if (!state.autoNarrate && !force) return;
  if (state.gemKey && state.ttsEngine !== 'bundled') {
    if (neuralSpeak(text, onDone, () => { if (VOICE.manifest && VOICE.manifest.lines['text_only']) say('text_only', [], onDone); else if (onDone) onDone(); })) return;
  }
  // Try to match an exact bundled line (numbers become #)
  const M = VOICE.manifest;
  if (M) {
    const shape = String(text).replace(/\d+(\.\d+)?/g, '#').replace(/[\s.,:؛؟!-]+/g, ' ').trim();
    for (const id of Object.keys(M.lines)) {
      const ls = lineShape(id);
      if (!ls) continue;
      const norm = ls.replace(/[؀-ۿ\u0600-\u06ff]|\s/g, m => (/\s/.test(m) ? ' ' : m));
      const norm2 = norm.replace(/[\s.,:؛؟!-]+/g, ' ').trim();
      if (norm2 === shape) {
        const nums = (String(text).match(/\d+(\.\d+)?/g) || []).map(Number);
        say(id, nums, onDone);
        return;
      }
    }
  }
  // Arbitrary text (e.g. an AI reply): use the device voice only if it is Arabic
  if (browserHasArabicVoice() && 'speechSynthesis' in window) {
    try {
      const u = new SpeechSynthesisUtterance(text);
      const ar = speechSynthesis.getVoices().find(v => (v.lang || '').toLowerCase().startsWith('ar'));
      if (ar) u.voice = ar;
      u.lang = state.voiceLang; u.rate = Number(state.voiceRate) || 0.9;
      u.onend = () => { if (onDone) onDone(); else if (state.handsFree) startMic(); };
      speechSynthesis.cancel(); speechSynthesis.speak(u);
      return;
    } catch (e) { /* fall through */ }
  }
  // No Arabic voice available: play the "text only" bundled line so Moaz
  // always hears an answer, and the text stays on the big screen.
  if (M && M.lines['text_only']) say('text_only', [], onDone);
  else if (onDone) onDone();
}
if ('speechSynthesis' in window) { speechSynthesis.onvoiceschanged = () => {}; }

/* ---------- STT (ar-EG) ---------- */
let rec = null, listening = false;
function startMic(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('الميكروفون مش مدعوم في المتصفح ده — اكتب مكانه.'); return; }
  if (listening && rec) { rec.stop(); return; }
  rec = new SR();
  rec.lang = state.voiceLang === 'ar-EG' ? 'ar-EG' : 'en-US';
  rec.interimResults = false;
  rec.continuous = false;
  listening = true;
  document.getElementById('orb').classList.add('listening');
  document.getElementById('orbLbl').textContent = 'بيسمع...';
  document.getElementById('dimLbl').textContent = 'بيسمع...';
  rec.onresult = (e) => { listening = false; resetMicUI(); askAgent(e.results[0][0].transcript.trim()); };
  rec.onerror = () => { listening = false; resetMicUI(); toast('خطأ في الميكروفون أو إذن محظور.'); };
  rec.onend = () => { listening = false; resetMicUI(); };
  rec.start();
}
function stopMic(){ if (rec) { try { rec.stop(); } catch (e) { /* ignore */ } } listening = false; resetMicUI(); }
function resetMicUI(){
  document.getElementById('orb').classList.remove('listening');
  document.getElementById('orbLbl').textContent = 'اضغط وتكلم';
  document.getElementById('dimLbl').textContent = 'اضغط وتكلم';
}

/* ---------- voice recording (record buttons) ---------- */
let recBtnListening = false;
let actRecActive = false;
function startRecording(cb){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('الميكروفون غير مدعوم في المتصفح ده — اكتب أو استعمل الزر...'); return false; }
  const rec = new SR();
  rec.lang = state.voiceLang === 'ar-EG' ? 'ar-EG' : 'en-US';
  rec.interimResults = false;
  rec.continuous = false;
  rec.onresult = (e) => {
    const t = ((e.results && e.results[0] && e.results[0][0] && e.results[0][0].transcript) || '').trim();
    if (cb) cb(t);
    try { rec.stop(); } catch (_e) { /* ignore */ }
  };
  rec.onerror = () => { toast('خطأ في الميكروفون أو إذن محظور.'); };
  rec.onend = () => {};
  try { rec.start(); return true; } catch (err) { toast('تعذر بدء التسجيل: ' + err.message); return false; }
}
function routeActionInput(t){
  const low = String(t || '').toLowerCase();
  if (low.includes('ملف')) { actFile(); return; }
  if (low.includes('ابحث') || low.includes('بحث') || low.includes('دور') || low.includes('سعر')) { actSearch(); return; }
  converse(t);
}

/* ---------- mic auto-detection: find the default mic (laptop + mobile, any browser) ----------
   Auto-detects on load and re-detects on plug/unplug. enumerateDevices() on its own
   NEVER prompts the user: it lists the inputs but their *labels* stay locked until the
   browser has been granted mic permission. So the brief stopped getUserMedia that unlocks
   the labels runs ONLY from an explicit user gesture (opening the mic) — never on page
   load, which would ambush first-time users with a permission dialog.
   The pure helpers (micDeviceOptions / pickDefaultMic / micLevelPct / micLabelsLocked /
   micErrorKind / isIOSPlatform) are unit-tested in test/run-tests.js. */
let micDevices = [];
let micStream = null, micLevelTimer = null, micAudioCtx = null, micAnalyser = null;
let micOpening = false;
const MIC_BTN_OPEN = '🔊 افتح الميك ده';
const MIC_BTN_STOP = '⏹ اقف الميك';
async function detectMics(){
  const sel = document.getElementById('micSelect');
  const status = document.getElementById('micStatus');
  if (!sel) return;
  renderMicMobileNote();
  let devices = [];
  if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
    try { devices = await navigator.mediaDevices.enumerateDevices(); } catch (e) { devices = []; }
  }
  micDevices = devices;
  const opts = micDeviceOptions(devices);
  sel.innerHTML = '';
  opts.forEach(o => {
    const op = document.createElement('option'); op.value = o.value; op.textContent = o.label; sel.appendChild(op);
  });
  const cur = state.mic && state.mic.deviceId;
  sel.value = (cur && sel.querySelector('option[value="' + cur + '"]')) ? cur : 'default';
  if (!status) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
    status.textContent = '⚠️ المتصفح ده مش بيدعم كشف الميكروفون — افتح التطبيق في متصفح إنترنت حديث.';
    status.className = 'conn-box warn-bg';
    return;
  }
  const inputs = devices.filter(d => d.kind === 'audioinput');
  if (!inputs.length) {
    status.textContent = '🔴 مفيش ميكروفون موصّل. اوصّل ميك (لابتوب أو موبايل) — التطبيق هيكتشفه فورًا.';
    status.className = 'conn-box warn-bg';
    return;
  }
  const chosen = sel.value === 'default' ? pickDefaultMic(devices)
    : (devices.find(d => d.deviceId === sel.value) || pickDefaultMic(devices));
  const name = (chosen && chosen.label && chosen.label.trim()) ? chosen.label.trim() : 'الافتراضي';
  if (micLabelsLocked(devices)) {
    status.textContent = '🔎 اتكشف ' + inputs.length + ' ميك — الأسماء هتظهر بعد ما يسمح المتصفح بالميك. اضغط «' + MIC_BTN_OPEN + '» أو «🔄» مرة واحدة، والمتصفح هيطلب الإذن وقتها.';
    status.className = 'conn-box warn-bg';
  } else {
    status.textContent = '✅ اتكشف ' + inputs.length + ' ميك تلقائيًا. الميك الحالي: ' + name + '. القائمة بيتحدّث فور أي توصيل أو فصل.';
    status.className = 'conn-box ok-bg';
  }
}
function watchMicChanges(){
  if (!navigator.mediaDevices) return;
  try { navigator.mediaDevices.ondevicechange = detectMics; } catch (e) { /* ignore */ }
  if (typeof navigator.mediaDevices.addEventListener === 'function') {
    try { navigator.mediaDevices.addEventListener('devicechange', detectMics); } catch (e) { /* ignore */ }
  }
}

/* ---------- open the chosen mic for real (getUserMedia) + live level meter ---------- */
function setMicButton(open){
  const b = document.getElementById('micUse');
  if (!b) return;
  b.textContent = open ? MIC_BTN_STOP : MIC_BTN_OPEN;
  b.setAttribute('aria-pressed', open ? 'true' : 'false');
  b.setAttribute('aria-label', open ? 'قف الميكروفون' : 'افتح الميكروفون');
}
function stopSelectedMic(){
  if (micLevelTimer) { clearInterval(micLevelTimer); micLevelTimer = null; }
  if (micStream) { micStream.getTracks().forEach(tr => { try { tr.stop(); } catch (e) {} }); micStream = null; }
  if (micAudioCtx) { try { micAudioCtx.close(); } catch (e) {} micAudioCtx = null; }
  micAnalyser = null;
  micOpening = false;
  const lvl = document.getElementById('micLevel');
  if (lvl) { lvl.textContent = '🔇 مفيش ميك مفتوح دلوقتي — اضغط «' + MIC_BTN_OPEN + '».'; lvl.className = 'conn-box muted'; }
  const mtr = document.getElementById('micMeter');
  if (mtr) { mtr.style.display = 'none'; mtr.textContent = ''; mtr.setAttribute('aria-valuenow', '0'); }
  setMicButton(false);
}
async function useSelectedMic(){
  const sel = document.getElementById('micSelect');
  const val = sel ? sel.value : 'default';
  if (micStream) { stopSelectedMic(); return; } // toggle off
  if (micOpening) return; // a getUserMedia call is already in flight
  const lvl = document.getElementById('micLevel');
  const st = document.getElementById('micStatus');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (st) { st.textContent = '⚠️ المتصفح ده مش بيدعم فتح الميكروفون (getUserMedia).'; st.className = 'conn-box warn-bg'; }
    return;
  }
  micOpening = true;
  if (lvl) { lvl.textContent = '⏳ بنفتح الميكروفون...'; lvl.className = 'conn-box muted'; }
  const constraints = val && val !== 'default' ? { audio: { deviceId: { exact: val } } } : { audio: true };
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (e) {
    micOpening = false;
    if (lvl) { lvl.textContent = '🔇 مفيش ميك مفتوح دلوقتي — اضغط «' + MIC_BTN_OPEN + '».'; lvl.className = 'conn-box muted'; }
    if (st) {
      st.textContent = micErrorKind(e) === 'denied'
        ? '🚫 الإذن مرفوض. اسمح بالميكروفون من إعدادات الموقع (أيقونة القفل في شريط العنوان) وارجع جرب.'
        : '⚠️ مفيش وصول للميك ده — ممكن الإذن محظور أو الميك متوصّلش. اسمح بالإذن وارجع جرب.';
      st.className = 'conn-box warn-bg';
    }
    return;
  }
  micStream = stream;
  micOpening = false;
  const mtr = document.getElementById('micMeter');
  try {
    micAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    // iOS Safari starts the context suspended unless it is resumed inside the gesture.
    if (micAudioCtx.state === 'suspended' && micAudioCtx.resume) { try { micAudioCtx.resume(); } catch (e) {} }
    const src = micAudioCtx.createMediaStreamSource(micStream);
    micAnalyser = micAudioCtx.createAnalyser();
    micAnalyser.fftSize = 1024;
    src.connect(micAnalyser);
    const buf = new Uint8Array(micAnalyser.fftSize);
    if (mtr) { mtr.style.display = ''; }
    micLevelTimer = setInterval(() => {
      if (!micAnalyser) return;
      micAnalyser.getByteTimeDomainData(buf);
      const pct = micLevelPct(buf);
      const bar = '▁▃▅▇█'.slice(0, Math.max(1, Math.round(pct / 20)));
      if (mtr) {
        mtr.textContent = '🎚 ' + bar + ' ' + pct + '% — مستوى نسبي (مش dBFS).';
        mtr.className = 'conn-box ok-bg';
        mtr.setAttribute('aria-valuenow', String(pct));
      }
    }, 150);
  } catch (e) { /* analyser is optional; the stream is still open */ }
  const name = val === 'default' ? 'الميك الافتراضي للنظام'
    : ((sel.options && sel.options[sel.selectedIndex]) ? sel.options[sel.selectedIndex].textContent : 'ميك محدد');
  // Permission has been granted by now, so device labels can finally be read.
  try { await detectMics(); } catch (e) { /* detection is best-effort */ }
  if (lvl) { lvl.textContent = '🟢 شغال دلوقتي — اتكلم وشوف المؤشر تحت.'; lvl.className = 'conn-box ok-bg'; }
  if (st) { st.textContent = '🟢 فتح التطبيق الميك ده فعليًا (' + name + '). اضغط «' + MIC_BTN_STOP + '» عشان تسيله.'; st.className = 'conn-box ok-bg'; }
  setMicButton(true);
}
/* iOS/Safari get their own guidance line in the mic card. */
function renderMicMobileNote(){
  const n = document.getElementById('micMobileNote');
  if (!n) return;
  const g = micMobileGuidance(navigator.userAgent, navigator.platform);
  n.textContent = g;
  n.hidden = !g;
}
/* Closing the tab (or navigating away / backgrounding on mobile) must release the mic
   tracks — otherwise the capture stays live until the page process dies. */
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('beforeunload', stopSelectedMic);
  window.addEventListener('pagehide', stopSelectedMic);
}

/* ---------- tasks (personal + learning, voice-driven) ---------- */
function parseTaskCommand(text){
  const t = String(text||'').trim();
  if (!t) return null;
  // add: "أضف مهمة اشتراك من السنة" | "أنشئ مهمة تعلم عن الذكاء" | "سجل مهمة ..."
  if (/^(أضف|أنشئ|سجل)\s+مهمة/.test(t)) {
    const rest = t.replace(/^(أضف|أنشئ|سجل)\s+مهمة\s*/i, '').trim();
    if (!rest) return null;
    const kind = /(تعلم|تعليم|درس)/i.test(rest) ? 'learning' : 'personal';
    return { type: 'add', task: { text: rest, kind } };
  }
  // learning task: "تعلم عن X" | "تعليم عن X" | "درس X"
  if (/^(تعلم|تعليم|درس)(\s+عن)?\s+/.test(t)) {
    const rest = t.replace(/^(تعلم|تعليم|درس)\s*(عن)?\s*/i, '').trim();
    if (rest) return { type: 'add', task: { text: rest, kind: 'learning' } };
  }
  // complete: "أكّل المهمة" | "أكّل أول" | "أكّل <name>" | "أنهي المهمة" | "وافق"
  if (/(أكّل|أنهي|وافق|اعمل)/.test(t) && /(مهمة|أول|واحدة|هذه|الأول)/.test(t)) {
    return { type: 'complete' };
  }
  // list: "اعرض المهام" | "قائمة المهام" | "كم المهام" | "ماذا عليك اليوم"
  if (/^(اعرض|قائمة|شوف|كم|ماذا عليك اليوم)/.test(t)) return { type: 'list' };
  return null;
}
function handleTaskCommand(raw){
  const cmd = parseTaskCommand(raw);
  if (!cmd) return false;
  if (cmd.type === 'add') {
    const task = { id: 't' + Date.now() + '_' + Math.floor(Math.random()*10000), text: cmd.task.text, kind: cmd.task.kind, done: false };
    if (!Array.isArray(state.tasks)) state.tasks = [];
    state.tasks.push(task); save(); renderTasks();
    const msg = `تم إنشاء المهمة (${cmd.task.kind === 'learning' ? 'تعليمية' : 'شخصية'}): ${task.text}`;
    pushChat('agent', msg);
    speak(msg, true);
    return true;
  }
  if (cmd.type === 'complete') {
    const open = (state.tasks || []).filter(t => !t.done);
    if (!open.length) {
      const msg = 'مفيش مهمة مفتوحة يا Moaz.';
      pushChat('agent', msg); speak(msg, true); return true;
    }
    open[0].done = true; save(); renderTasks();
    const msg = `تم إنجاز المهمة: ${open[0].text}`;
    pushChat('agent', msg); speak(msg, true);
    return true;
  }
  // list
  const tasks = state.tasks || [];
  const open = tasks.filter(t => !t.done);
  const done = tasks.filter(t => t.done);
  const parts = [];
  if (open.length) parts.push('المفتوحة: ' + open.map(t => t.text).join('، '));
  if (done.length) parts.push('المكتملة: ' + done.map(t => t.text).join('، '));
  if (!parts.length) parts.push('لسه مفيش مهام — أضف واحدة.');
  const msg = `عندك ${open.length} مهمة مفتوحة و${done.length} مكتملة. ${parts.join(' · ')}`;
  pushChat('agent', msg); speak(msg, true); renderTasks();
  return true;
}
function renderTasks(){
  const el = document.getElementById('taskList');
  if (!el) return;
  el.innerHTML = '';
  const tasks = state.tasks || [];
  if (!tasks.length) { el.innerHTML = '<span class="muted">لسه مفيش مهام — أضف واحدة بالتسجيل أو بالكلام.</span>'; return; }
  tasks.forEach(t => {
    const div = document.createElement('div');
    div.className = 'card';
    div.style.cssText = 'padding:10px;border-radius:12px;border:2px solid var(--line);background:var(--bg-2)';
    div.innerHTML = `<span class="chip ${t.done ? 'C' : 'A'}">${t.done ? '✅' : '⏳'}</span> <span>${escapeHtml(t.text)}</span> <span class="muted" style="font-size:.75em">(${t.kind})</span>`;
    el.appendChild(div);
  });
}

/* ---------- offline campaign brain ---------- */
function evaluate(){
  const c = state.campaign;
  const A = state.leads.filter(l => l.tier === 'A').length;
  const q = state.leads.filter(l => l.tier !== 'C').length;
  const cpl = q > 0 ? Math.round(c.spentToday / q) : 0;

  if (c.replyMin > KB.slaWarn) {
    return { conf: 92,
      title: `أوقف التوسّع يا Moaz — صلح رد واتساب البالغ ${c.replyMin} دقيقة أول`,
      why: `صرف ${c.spentToday} من ${c.dailyBudget} جنيه، مؤهل ${q} (${cpl} ج/مؤهل)، لكن الرد ${c.replyMin} دقيقة. في القاهرة، المشتري اللي بيستنى أكتر من 15 دقيقة بيتواصل مع 3 منافسين.`,
      crit: 'لو العملاء جايين بالليل، 30 دقيقة رد طبيعي — التنبيه ممكن يكون صارم.',
      act: `ثبّت الميزانية على ${c.dailyBudget} جنيه، الحالة SLA_FIX_REQUIRED، وفرض تنبيه أقل من 5 دقائق على ${KB.phone}.`,
      patch: { status: 'SLA_FIX_REQUIRED' } };
  }
  if (A >= 2 && cpl <= 450) {
    const next = Math.round(c.dailyBudget * (1 + KB.scale));
    return { conf: 86,
      title: `وسّع فائز R5 Villas بنسبة +${Math.round(KB.scale * 100)}% يا Moaz`,
      why: `رد حاد في ${c.replyMin} دقيقة، ${A} مشتري ساخن، وCPL المؤهل ${cpl} جنيه.`,
      crit: `سبايك يوم واحد طبيعي؛ لو CPL المؤهل بكرة فوق ${KB.cpqlMax}، ارجع لـ ${c.dailyBudget}.`,
      act: `ارفع الميزانية اليومية +20% من ${c.dailyBudget} إلى ${next} جنيه على R5 Villas.`,
      patch: { dailyBudget: next, status: 'SCALING' } };
  }
  return { conf: 78,
    title: 'ثبّت الميزانية يا Moaz + صوّر ريل مقدم R5',
    why: `صرف ${c.spentToday} جنيه و${q} عميل مؤهل (${cpl} ج/مؤهل). فيديوهات الموقع بتاخد 40–80 ضعف التفاعل مقارنة ببطاقات ثابتة.`,
    crit: 'افتراض إن عندك دخول موقع التصوير بكرة؛ وإلا صوّر تحليل خطة 12 سنة R5 من المكتب.',
    act: `ثبّت الميزانية على ${c.dailyBudget} جنيه، الحالة TESTING_CREATIVE.`,
    patch: { status: 'TESTING_CREATIVE' } };
}

function whereIStand(){
  const c = state.campaign; const ev = evaluate();
  const A = state.leads.filter(l => l.tier === 'A').length;
  return `موقفك دلوقتي يا Moaz: الحالة ${c.status}، ميزانية يومية ${c.dailyBudget} جنيه، صرف ${c.spentToday} جنيه. عندك ${A} عميل ساخن جاهز. سرعة رد الواتساب ${c.replyMin} دقيقة والهدف أقل من 5. التقييم الحالي: ${ev.title} — ثقة ${ev.conf} من 100. الخطوة الجاية: ${ev.act}`;
}
function marketContext(){
  const b = KB.benchmark;
  return `يا Moaz، سوق 2027 ده اللي بتعمل جواه دلوقتي: التضخم المصري 12.11٪ في 2025 ومتوقع يهبط لـ ${b.imfInflation2027} في 2027، والنمو ${b.imfGrowth2027}. الجنيه فوق ${b.egpUsd} دولار بعد تعويم 2024. يعني: (1) التقسيط بالجنيه على 12 سنة بيحفظ قيمة فلوسك ضد التضخم — دي أقوى حجة للمشتري. (2) الاستلام الفوري في R5 بيكسر اعتراض "المطورين بيخلفوا". (3) شهادة البنك بتدي ${b.cdeRate} — استخدم سكربت المقارنة مع أي عميل بيقارن. (4) ${b.expats} — 20٪ منهم بيستثمروا في عقار مصر من بره، ده جمهورك في المرحلة 4 (المغتربين). كل الأرقام دي من بحث سوقي بتاريخ 14/12/2026 — اتأكد من التحديثات قبل ما توسع الميزانية.`;
}
function dailyBrief(){
  const c = state.campaign; const ev = evaluate();
  const q = state.leads.filter(l => l.tier !== 'C').length;
  return `ملخص يومي يا Moaz لحملة ${KB.brand}: ${c.status}. ميزانية ${c.dailyBudget}، صرف ${c.spentToday}. عملاء مؤهلين ${q}. رد الواتساب ${c.replyMin} دقيقة. التوصية: ${ev.title}. ${ev.act}`;
}
function nextStep(){
  const open = [];
  state.plan.forEach(p => p.items.forEach(it => { if (!it.done) open.push(p.name.split(':')[0] + ' — ' + it.t); }));
  if (!open.length) return 'كل المراحل اتنفذت يا Moaz. ابدأ التوسيع: وسّع الفائز +20% بعد 3 أيام مستقرة وثبّت CPQL تحت 600.';
  const s = open.slice(0, 2).join('، و');
  return `أول حاجة على مكتبك يا Moaz: ${s}. السبب: أي توسيع قبل التأسيس بيحرق فلوس على ليدز رديئة.`;
}
function fullPlan(){
  return [
    `الباب 1: ${KB.brand} على ${KB.handle} مكتب وساطة. دمجنا كل الهواتف على ${KB.phone} كخط أساسي.`,
    `الباب 2: هرم العروض. البطل ${KB.hero}. الحماة ${KB.backup.join('، ')}. متخلطش عروض في نفس مجموعة إعلانات.`,
    `الباب 3: فرز العملاء في 5 دقائق. A ساخن جاهز — اتصل فورًا. B بروشر + متابعة 24 ساعة. C ضوضاء — متتبعهاش.`,
    `الباب 4: قواعد التوسيع. متغيّرش الميزانية أول 3 أيام. اقفل أي إعلان وصل لضعف CPQL المستهدف 3 أيام من غير مؤهل. وسّع الفائز +20% بس بعد 3 أيام مستقرة. لو الرد فوق 15 دقيقة يومين، أوقف التوسيع.`,
    `الباب 5: محتوى الفيديو. كل أسبوع موقع = فيديو 1 + 3 ريلز + 5 ستوريز + 10 صور. دايمًا بالعربي المصري مع ترجمة. ماتعلنش سعر أو اسم مطور من غير تأكيد مكتوب.`,
    `الباب 6: سوق 2027. التضخم ${KB.benchmark.inflation2025} في 2025 وتوقعات ${KB.benchmark.imfInflation2027} في 2027، والنمو ${KB.benchmark.imfGrowth2027}. الجنيه فوق ${KB.benchmark.egpUsd} دولار — عشان كده التقسيط بالجنيه على 12 سنة بيحفظ قيمة الفلوس، والاستلام الفوري هو أقوى حجة ضد خوف التأخير. شهادة البنك ${KB.benchmark.cdeRate} — استخدم سكربت المقارنة. عندك ${KB.benchmark.expats} بيتستثمرون في عقار مصر من خارجها — زاوية المغتربين هي فرصتك الكبيرة في المرحلة 4.`,
  ].join(' ');
}

/* ---------- Gemini layer (visible, never silent, FREE tier only) ----------
   Documented 2026-12-14: gemini-2.5-flash is deprecated and returns 404 for
   new users. All models below have a genuine free tier (no credit card) per
   https://ai.google.dev/gemini-api/docs/pricing. We try them in order until
   one answers, so a retired/limited model can never leave Moaz stuck. */
const FREE_MODELS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash'];
let lastModelError = '';

async function geminiCall(key, prompt, modelList){
  const payload = JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }] });
  const tried = [];
  for (const model of modelList) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload }
      );
      if (res.ok) {
        const d = await res.json();
        const parts = d && d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts;
        const text = parts && parts[0] && parts[0].text;
        if (text) { lastModelError = ''; return { ok: true, text: text.trim(), model, tried }; }
        tried.push(model + ': فارغ');
        continue;
      }
      const body = await res.text();
      tried.push(model + ': HTTP ' + res.status);
      if (res.status === 403 || res.status === 400) {
        lastModelError = `المفتاح مرفوض (HTTP ${res.status}) — ${body.slice(0, 120)}`;
        return { ok: false, status: res.status, error: lastModelError, tried };
      }
      lastModelError = tried.join(' | ');
    } catch (e) {
      tried.push(model + ': شبكة');
      lastModelError = 'فشل الشبكة: ' + e.message;
    }
  }
  return { ok: false, error: lastModelError || 'كل الموديلات فشلت', tried };
}

function modelList(){
  const chosen = state.gemModel;
  return chosen && chosen !== 'auto' ? [chosen] : FREE_MODELS;
}
function explainFailure(r){
  if (!r) return 'حصلت مشكلة غير معروفة.';
  if (r.status === 429) return 'الحد المجاني اليومي خلص يا Moaz — جرّب بكرة أو غيّر الموديل من القائمة. مفيش بطاقة مطلوبة.';
  if (r.status === 403 || r.status === 400) return 'المفتاح ده مش شغال يا Moaz. استخدم مفتاح مجاني من aistudio.google.com/app/apikey (بدون بطاقة ائتمان) وتأكد إنه مش من مشروع Google Cloud بيطلب فوترة.';
  return 'الموديلات المتاحة كلها رفضت الطلب يا Moaz — جرّب موديل تاني من القائمة أو جرّب بكرة. (التطبيق مش محتاج بطاقة.)';
}

function agentStatus(){
  const el = document.getElementById('aiStatus');
  if (!el) return;
  const ok = !!(state.gemKey && state.activeModel);
  el.textContent = ok ? `متصل · ${state.activeModel}` : (state.gemKey ? 'مفتاح محفوظ — لم يختبر' : 'غير متصل — يمشي بالنوايا الجاهزة');
  el.className = 'chip ' + (ok ? 'ok-bg' : 'warn-bg');
}

async function testConnection(){
  const out = document.getElementById('connResult');
  const key = document.getElementById('gemKey').value.trim();
  out.className = 'conn-box info-bg';
  out.textContent = '... بيتحقق من الاتصال دلوقتي يا Moaz (جرّب الموديلات المجانية بالدور)';
  if (!key) {
    // No key is NORMAL here. Make this button genuinely useful: self-test the voice.
    out.className = 'conn-box info-bg';
    out.textContent = '... التطبيق شغال بدون مفتاح — باختبر الصوت العربي دلوقتي';
    VOICE.failed = false;
    say('key_none', [], () => {
      const ok = !VOICE.failed && !!VOICE.manifest;
      out.className = 'conn-box ' + (ok ? 'ok-bg' : 'bad-bg');
      out.textContent = ok
        ? '✓ الصوت العربي شغال يا Moaz — التطبيق كامل بدون مفتاح أو بطاقة أو إنترنت. المفتاح اختياري للأسئلة المفتوحة فقط.'
        : '✗ الصوت مش شغال — تأكد إن ملفات voice/ محمّلة مع التطبيق. النوايا لسه متاحة كمكتوب.';
      if (ok) toast('الصوت شغال يا Moaz ✓');
    });
    return;
  }
  state.gemKey = key;
  const r = await geminiCall(key, 'قل "مرحبًا يا Moaz" في كلمة واحدة.', modelList());
  if (!r.ok) {
    out.className = 'conn-box bad-bg';
    out.textContent = '✗ ' + explainFailure(r) + '\nالمحاولات: ' + r.tried.join(' | ');
    state.activeModel = '';
    agentStatus(); save();
    say('key_fail');
    return;
  }
  state.activeModel = r.model;
  out.className = 'conn-box ok-bg';
  out.textContent = `✓ متصل يا Moaz — الموديل: ${r.model} (مجاني، بدون بطاقة). النموذج رد: "${r.text.slice(0, 80)}"`;
  agentStatus(); save();
  toast('Gemini اتصل بنجاح يا Moaz ✓');
  say('key_ok');
}

async function geminiAsk(userText){
  if (!state.gemKey) return null;
  const sys = `أنت وكيل "Moaz Voice" — Mentor عقاري هادئ يحمي فلوس ${KB.manager}، مدير التسويق الأول لحملة ${KB.brand} (${KB.handle}).
قاعدة: رد قصير (أقل من 90 كلمة) بالعربي المصري الدارج، أرقام بالجنيه، دايماً اختبر بخطوة واحدة واضحة.
البطل: ${KB.hero}. الحماة: ${KB.backup.join(' / ')}.
الحدود: CPL ${KB.cplBand[0]}–${KB.cplBand[1]} جنيه، رد واتساب أقل من ${KB.slaMin} دقيقة، CPQL أقل من ${KB.cpqlMax}، توسيع +${Math.round(KB.scale * 100)}% بعد 3 أيام.
الهاتف الأساسي: ${KB.phone}.
سياق سوق 2027: تضخم ${KB.benchmark.inflation2025} (2025) → ${KB.benchmark.imfInflation2027} (2027)، نمو ${KB.benchmark.imfGrowth2027}، الجنيه ${KB.benchmark.egpUsd} دولار، شهادة بنكية ${KB.benchmark.cdeRate}.`;
  const r = await geminiCall(state.gemKey, sys + '\n\nMoaz بيسأل: ' + userText, modelList());
  if (r.ok) { state.activeModel = r.model; agentStatus(); save(); return r.text; }
  state.activeModel = ''; agentStatus(); save();
  geminiAsk.lastError = explainFailure(r);
  return null;
}

/* High-level spoken guidance — all from bundled Arabic clips, no key/net. */
function sayBrief(){
  const c = state.campaign;
  const q = state.leads.filter(l => l.tier !== 'C').length;
  say('brief_1', [c.status, c.dailyBudget, c.spentToday, q, c.replyMin], () => {
    const ev = evaluate();
    say('brief_2', [ev.title, ev.act]);
  });
}
function sayWhere(){
  const c = state.campaign;
  const A = state.leads.filter(l => l.tier === 'A').length;
  say('where_1', [c.status, c.dailyBudget, c.spentToday, A, c.replyMin]);
}
function sayNext(){
  const open = [];
  state.plan.forEach(p => p.items.forEach(it => { if (!it.done) open.push(p.name.split(':')[0] + ' — ' + it.t); }));
  if (!open.length) { say('next_done'); return; }
  say('next_1', [open.slice(0, 2).join('، و')]);
}
function sayPlan(){
  const ids = ['plan_1','plan_2','plan_3','plan_4','plan_5','plan_6'];
  let i = 0;
  const nx = () => { if (i < ids.length) say(ids[i++], [], nx); };
  nx();
}
function sayMarket(){ say('market_1', [], () => say('market_2')); }
function sayLeads(){
  const hot = state.leads.filter(l => l.tier === 'A');
  if (hot.length) say('leads_hot', [hot.length]);
  else say('leads_none');
}

/* ---------- conversation: talk naturally, not an IVR menu ---------- */
function agentPrompt(text){ const el = document.getElementById('agentPrompt'); if (el) el.textContent = text; }
function agentSays(text, lineId, nums, promptText){
  pushChat('agent', text);
  if (lineId) say(lineId, nums || []);
  if (promptText) agentPrompt(promptText);
}
function converse(text){
  const raw = String(text || '').trim();
  if (!raw) return;
  pushChat('user', raw);
  const low = raw.toLowerCase();
  const nums = (raw.match(/\d+/g) || []).map(Number);

  // tasks (personal + learning) are command-driven, voice or typed
  if (handleTaskCommand(raw)) return;

  // numbers about spend / reply time -> a real multi-turn check-in
  if (nums.length && (low.includes('صرف') || low.includes('مصرف') || low.includes(' spending') || low.includes('فلوس'))) {
    state.campaign.spentToday = nums[0]; save(); renderPulse();
    agentSays(`تمام، سجلت إنك صرفت ${nums[0]} جنيه النهاردة يا Moaz.`, 'ask_spend', [], 'وسرعة رد الواتساب كانت قد إيه بالدقائق؟');
    return;
  }
  if (nums.length && (low.includes('رد') || low.includes('دقيقة') || low.includes('دقائق'))) {
    state.campaign.replyMin = nums[0]; save(); renderPulse();
    const ev = evaluate();
    agentSays(`سجلت سرعة الرد ${nums[0]} دقيقة يا Moaz. ${ev.title}`,
      ev.patch.status === 'SLA_FIX_REQUIRED' ? 'eval_sla' : (ev.patch.status === 'SCALING' ? 'eval_scale' : 'eval_hold'),
      [ev.title], 'قول "اقبل" أو "أنا مسؤول" وأنا أثبت القرار.');
    return;
  }
  if (low.includes('اقبل') || low.includes('اعتمد') || low.includes('approve')) { approveLoop(); return; }
  if (low.includes('مسؤول') || low.includes('ارفض') || low.includes('reject')) { say('rejected'); agentPrompt('قولى إيه اللي محتاجه تاني؟'); return; }

  if (low.includes('ملخص') || low.includes('نهاردة') || low.includes('بريف') || low.includes('كده ايه')) {
    agentSays(dailyBrief(), null, [], 'تحب أقولك إيه الخطوة الجاية؟');
    sayBrief(); return;
  }
  if (low.includes('اقف') || low.includes('موقف') || low.includes('اخبار') || low.includes('ازاي')) {
    agentSays(whereIStand(), null, [], 'تحب أقولك إيه الخطوة الجاية؟'); sayWhere(); return;
  }
  if (low.includes('خطوة') || low.includes('اعمل دلوقتي') || low.includes('الجاي')) {
    agentSays(nextStep(), null, [], 'تحب أفتح لك الخطة كاملة؟'); sayNext(); return;
  }
  if (low.includes('خطة') || low.includes('الخطة')) {
    agentSays('هحكيلك الخطة كلها خطوة بخطوة يا Moaz.', null, [], 'قولي لو عايز توقفني.'); sayPlan(); return;
  }
  if (low.includes('سوق') || low.includes('تضخم') || low.includes('2027') || low.includes('بنك') || low.includes('شهادة')) {
    agentSays(marketContext(), null, [], 'تحب أقولك إيه الخطوة الجاية؟'); sayMarket(); return;
  }
  if (low.includes('عميل') || low.includes('عملا') || low.includes('lead')) {
    const hot = state.leads.filter(l => l.tier === 'A');
    agentSays(hot.length ? `عندك ${hot.length} عميل ساخن يا Moaz.` : 'لسه مفيش عملاء ساخنين يا Moaz.', null, [], 'تحب أسجّل عميل جديد؟'); sayLeads(); return;
  }
  if (low.includes('ابحث') || low.includes('بحث') || low.includes('دور')) { document.getElementById('actIn').value = raw; actSearch(); return; }
  if (low.includes('ملف')) { document.getElementById('actIn').value = raw; actFile(); return; }
  if (low.includes('تقرير') || low.includes('ملخص الحملة')) { actReport(); return; }
  if (low.includes('صوت') || low.includes('اسمع') || low.includes('مساعد')) { agentSays('أنا هنا يا موز. قولي إيه اللي شاغلك؟', 'ask_open', [], 'قولي إيه اللي شاغلك في الحملة؟'); return; }

  // Open-ended: try Gemini if a key exists, otherwise stay conversational
  (async () => {
    if (state.gemKey) {
      const reply = await geminiAsk(raw);
      if (reply) { agentSays(reply, null, [], 'قولي إيه اللي محتاجه تاني؟'); speak(reply, true); return; }
    }
    agentSays('سمعتك يا موز. جرّب تقولي: ملخص النهاردة، إيه الخطوة الجاية، سوق 2027، أو صرفت 1500.', 'ack', [], 'قولي إيه اللي شاغلك في الحملة؟');
  })();
}

async function askAgent(userText){ converse(userText); }

/* ---------- chat ---------- */
function pushChat(role, text){
  state.chat.push({ role, text });
  if (state.chat.length > 30) state.chat = state.chat.slice(-30);
  save(); renderChat();
}
function renderChat(){
  const c = document.getElementById('chat');
  c.innerHTML = state.chat.map(m => `
    <div class="msg ${m.role}"><div class="who">${m.role === 'agent' ? 'الوكيل' : 'Moaz'}</div>${escapeHtml(m.text)}</div>`).join('');
  c.scrollTop = c.scrollHeight;
}
function escapeHtml(s){ const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

/* ---------- approvals ---------- */
function approveLoop(){
  const ev = evaluate();
  state.campaign.status = ev.patch.status || state.campaign.status;
  if (ev.patch.dailyBudget) state.campaign.dailyBudget = ev.patch.dailyBudget;
  state.campaign.loopCycle++;
  state.decisions.push({ date: new Date().toISOString().slice(0, 10), cycle: state.campaign.loopCycle, text: ev.title, applied: ev.act, conf: ev.conf });
  save(); renderPulse();
  say('approved', [ev.title]);
  toast('✅ تم التطبيق يا Moaz');
}

/* ---------- rendering ---------- */
function renderPulse(){
  const c = state.campaign; const ev = evaluate();
  const q = state.leads.filter(l => l.tier !== 'C').length;
  const cpl = q > 0 ? Math.round(c.spentToday / q) : 0;
  document.getElementById('campBadge').textContent = 'الحالة: ' + c.status;
  document.getElementById('kBudget').textContent = c.dailyBudget.toLocaleString();
  document.getElementById('kSpend').textContent = c.spentToday.toLocaleString();
  document.getElementById('kLeads').textContent = `${q} / ${state.leads.length}`;
  document.getElementById('kCpl').textContent = cpl ? `${cpl} جنيه / مؤهل` : '—';
  const kr = document.getElementById('kReply');
  kr.textContent = c.replyMin + ' د';
  kr.className = 'val tabular ' + (c.replyMin <= KB.slaMin ? 'ok' : c.replyMin <= KB.slaWarn ? 'warn' : 'bad');
  document.getElementById('inSpend').value = c.spentToday || '';
  document.getElementById('inReply').value = c.replyMin || '';
  document.getElementById('evTitle').textContent = ev.title;
  document.getElementById('evWhy').textContent = ev.why;
  document.getElementById('evCrit').textContent = 'النقد الذاتي: ' + ev.crit;
  document.getElementById('evAct').textContent = ev.act;
}

function waUrl(phone, name, compound){
  const d = String(phone).replace(/\D/g, '');
  const intl = d.startsWith('20') ? d : (d.startsWith('0') ? '2' + d : '20' + d);
  const msg = name ? `مرحبًا ${name}، من ${KB.brand} بخصوص ${compound}. جاهز نراجع خطة الدفع ونحجز معاينة؟` : `مرحبًا، من ${KB.brand} بخصوص ${compound}.`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
}

function renderLeads(){
  const list = document.getElementById('leadList');
  list.innerHTML = '';
  state.leads.slice().reverse().forEach(l => {
    const div = document.createElement('div');
    div.className = 'card';
    div.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <span class="chip ${l.tier}">مستوى ${l.tier}</span>
        <b style="font-size:1.05em">${escapeHtml(l.name)}</b>
      </div>
      <div class="tabular" style="color:var(--teal);font-weight:800;font-size:.9em;margin-top:4px">${escapeHtml(l.compound)} · ${escapeHtml(l.phone || '')}</div>
      <div class="muted" style="font-size:.75em">${escapeHtml(l.note || '')} · ${l.time || ''}</div>
      <div style="display:flex;gap:8px;margin-top:10px">
        <a href="${waUrl(l.phone || KB.phone, l.name, l.compound)}" target="_blank" rel="noopener" class="btn-primary btn-sm" style="text-align:center;text-decoration:none;flex:1">واتساب</a>
        <button class="spLead btn-sm" data-id="${l.id}">🔊</button>
      </div>`;
    list.appendChild(div);
  });
}

/* ---------- CSV (Meta Ads) ---------- */
function parseMetaCsv(text){
  const lines = String(text).trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return null;
  const h = lines[0].split(',').map(x => x.trim().toLowerCase());
  const si = h.findIndex(x => x.includes('spend') || x.includes('amount'));
  const ri = h.findIndex(x => x.includes('result') || x.includes('lead') || x.includes('messaging'));
  const ni = h.findIndex(x => x.includes('ad name') || x.includes('campaign'));
  let spend = 0, results = 0, topAd = '', best = Infinity;
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].split(',').map(x => x.trim().replace(/^"|"$/g, ''));
    const s = parseFloat(c[si]) || 0;
    const r = ri >= 0 ? (parseFloat(c[ri]) || 0) : 0;
    spend += s; results += r;
    if (r > 0 && s / r < best) { best = s / r; topAd = ni >= 0 ? c[ni] : 'إعلان مستورد'; }
  }
  return { spend: Math.round(spend), results: Math.round(results), top: topAd || '—' };
}

/* ---------- agent actions ---------- */
function fileKindFromInput(text){
  if (!text) return null;
  if (/csv|excel|leads|عملاء/i.test(text)) return '1';
  if (/تقرير|نصي|report/i.test(text)) return '2';
  if (/json/i.test(text)) return '3';
  return null;
}
/* ---------- mic auto-detection (pure, unit-testable helpers) ---------- */
function micDeviceOptions(devices){
  const list = Array.isArray(devices) ? devices : [];
  const inputs = list.filter(d => d && d.kind === 'audioinput');
  const opts = [];
  if (!inputs.some(d => d.deviceId === 'default')) opts.push({ value: 'default', label: 'الافتراضي للنظام (Auto)' });
  inputs.forEach((d, i) => {
    const label = (d.label && d.label.trim()) || ('ميكروفون ' + (i + 1));
    opts.push({ value: d.deviceId, label: d.deviceId === 'default' ? ('الافتراضي للنظام — ' + label) : label });
  });
  return opts;
}
function pickDefaultMic(devices){
  const inputs = (Array.isArray(devices) ? devices : []).filter(d => d && d.kind === 'audioinput');
  return inputs.find(d => d.deviceId === 'default') || inputs[0] || null;
}
/* RMS level (0–100%) from a Web Audio time-domain buffer (0–255). Pure + unit-tested.
   This is a RELATIVE meter (empirical RMS × 300, clamped) — not a calibrated dBFS reading:
   it shows "is there sound and how loud relative to this session", nothing more. */
function micLevelPct(buf){
  if (!buf || !buf.length) return 0;
  let sum = 0;
  for (let i = 0; i < buf.length; i++) { const x = (buf[i] - 128) / 128; sum += x * x; }
  const rms = Math.sqrt(sum / buf.length);
  return Math.max(0, Math.min(100, Math.round(rms * 300)));
}
/* True while the browser still hides device labels (i.e. mic permission not granted yet). */
function micLabelsLocked(devices){
  const inputs = (Array.isArray(devices) ? devices : []).filter(d => d && d.kind === 'audioinput');
  return inputs.some(d => !d.label || !String(d.label).trim());
}
/* Classify a getUserMedia rejection so the UI can say WHY it failed. */
function micErrorKind(err){
  const n = (err && (err.name || err.code)) || '';
  if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError') return 'denied';
  if (n === 'NotFoundError' || n === 'DevicesNotFoundError') return 'no-device';
  if (n === 'NotReadableError' || n === 'TrackStartError') return 'in-use';
  if (n === 'OverconstrainedError' || n === 'ConstraintNotSatisfiedError') return 'unavailable';
  return 'unknown';
}
/* iOS Safari (and iPadOS in desktop mode) needs a user gesture for getUserMedia and
   rejects the generic {audio:true} shape more aggressively. */
function isIOSPlatform(ua, platform){
  const u = String(ua || '');
  if (/iPad|iPhone|iPod/.test(u)) return true;
  const p = String(platform || '');
  if (p === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1) return true; // iPadOS desktop UA
  return false;
}
/* Guidance shown in the UI on iOS, where the mic rules differ. */
function micMobileGuidance(ua, platform){
  if (!isIOSPlatform(ua, platform)) return '';
  return '📱 على iPhone/iPad: افتح الميك من ضغطة على الزر نفسه (المتصفح مش بيسمح بفتح الميك من غير لمسة)، ولازم الموقع يكون على HTTPS. اضغط «' + MIC_BTN_OPEN + '» ولما يسألك المتصفح اسمح.';
}
function actSearch(){
  const el = document.getElementById('actIn');
  let q = el.value.trim();
  if (!q) {
    // no typed query: record the search topic by voice (record button support)
    if (startRecording(t => { q = t; runSearch(q); })) return;
    q = prompt('اكتب موضوع البحث يا Moaz (مثال: أسعار فيلات R5 دلوقتي):');
  }
  if (!q) return;
  runSearch(q);
}
function runSearch(q){
  const out = document.getElementById('actOut');
  const url = 'https://www.google.com/search?q=' + encodeURIComponent(q);
  out.innerHTML = `🔍 بحث على الويب: <b>${escapeHtml(q)}</b><br><a href="${url}" target="_blank" rel="noopener">فتح النتائج في نافذة جديدة</a> — هقرألك الملخص لو Gemini متصل.`;
  say('search_open', [q]);
  geminiAsk('اكتب ملخص قصير (60 كلمة بالعربي المصري) لما تعرفه عن: ' + q + '. لو محتاج تحقق يدوي قولي كده.').then(t => {
    if (t) { out.innerHTML += `<br><br>📝 ملخص: ${escapeHtml(t)}`; speak(t, true); }
    else out.innerHTML += '<br><br><span class="warn">⚠️ مفيش نت — راجع مفتاح Gemini من الإعدادات يا Moaz.</span>';
  });
}

function actFile(){
  const out = document.getElementById('actOut');
  let kind = fileKindFromInput(document.getElementById('actIn').value.trim());
  if (!kind) {
    // no typed kind: record the file request by voice (record button support)
    if (startRecording(t => { document.getElementById('actIn').value = t; actFile(); })) return;
    kind = '1';
  }
  let blob, name;
  if (kind === '1') {
    const rows = [['اسم', 'هاتف', 'مجمع', 'مستوى', 'ملاحظة'], ...state.leads.map(l => [l.name, l.phone || '', l.compound, l.tier, l.note || ''])];
    blob = new Blob(['\uFEFF' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    name = 'moazvoice-leads.csv';
  } else if (kind === '2') {
    const ev = evaluate();
    const txt = `تقرير ${KB.brand} — ${new Date().toISOString().slice(0, 10)}\nالحالة: ${state.campaign.status}\nميزانية: ${state.campaign.dailyBudget} ج · صرف: ${state.campaign.spentToday} ج\nعملاء: ${state.leads.length} (ساخن: ${state.leads.filter(l => l.tier === 'A').length})\nالتوصية: ${ev.title}\n${ev.act}\n`;
    blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    name = 'moazvoice-report.txt';
  } else {
    blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    name = 'moazvoice-backup.json';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
  out.innerHTML = `📄 اتحفظ الملف يا Moaz: <b>${name}</b>`;
  say('file_saved');
}

function actWa(){
  const out = document.getElementById('actOut');
  const lead = state.leads[state.leads.length - 1];
  const target = lead ? (lead.compound || 'R5 Villas') : 'R5 Villas';
  const msg = prompt(`جهّز رسالة واتساب يا Moaz لـ: ${lead ? lead.name : 'عميل جديد'}`, `مرحبًا، من ${KB.brand} بخصوص ${target}. جاهز نحجز معاينة؟`);
  if (!msg) return;
  out.innerHTML = `💬 رسالة جاهزة: <br><b>${escapeHtml(msg)}</b><br><a style="color:var(--green);font-weight:800" href="${waUrl(lead ? lead.phone : KB.phone, lead ? lead.name : '', target)}" target="_blank" rel="noopener">فتح واتساب بالرسالة</a>`;
  say('wa_ready');
}

function actReport(){
  const t = dailyBrief();
  document.getElementById('actOut').innerHTML = '📊 التقرير الصوتي اتعمل يا Moaz. هتسمعه دلوقتي.';
  sayBrief();
  pushChat('agent', t);
}

/* ---------- pin / vault ---------- */
async function setPin(){
  const pin = document.getElementById('pinIn').value.trim();
  if (!/^\d{4}$/.test(pin)) { toast('اكتب 4 أرقام بالظبط يا Moaz'); return; }
  activePin = pin; document.getElementById('pinIn').value = '';
  await save(); toast('🔐 قُفلت الخزنة'); say('pin_set');
}
async function unlock(){
  const pin = document.getElementById('unlockPin').value.trim();
  const env = JSON.parse(localStorage.getItem(ESK) || 'null');
  if (!env) { hidePin(); state = defaultState(); load(); renderAll(); detectMics(); return; }
  try {
    const key = await deriveKey(pin, b64d(env.salt));
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(env.iv) }, key, b64d(env.ct));
    state = JSON.parse(new TextDecoder().decode(pt));
    activePin = pin;
    hidePin(); renderAll(); detectMics(); say('pin_open');
  } catch (e) { document.getElementById('pinErr').classList.remove('hidden'); }
}
function showPin(){ const s = document.getElementById('pinScreen'); s.classList.remove('hidden'); s.style.display = 'flex'; }
function hidePin(){ const s = document.getElementById('pinScreen'); s.classList.add('hidden'); s.style.display = ''; }

function exportBackup(){
  const raw = localStorage.getItem(ESK) || JSON.stringify(state, null, 2);
  const blob = new Blob([raw], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = activePin ? 'moazvoice-vault.enc.json' : 'moazvoice-backup.json'; a.click(); URL.revokeObjectURL(url);
  toast('⬇️ تم التصدير يا Moaz');
}

/* ---------- a11y + settings sync ---------- */
function applyA11y(){
  document.documentElement.classList.toggle('xl', !!state.xl);
  document.getElementById('btnXl').textContent = state.xl ? 'أ−' : 'أ+';
  document.getElementById('btnSpeak').textContent = state.autoNarrate ? '🔊' : '🔇';
  const vs = document.getElementById('vLang'); vs.value = state.voiceLang;
  const tr = document.getElementById('rateR'); tr.value = state.voiceRate; document.getElementById('rateV').textContent = state.voiceRate;
  const pr = document.getElementById('pitchR'); pr.value = state.voicePitch; document.getElementById('pitchV').textContent = state.voicePitch;
  document.getElementById('gemKey').value = state.gemKey;
  const ms = document.getElementById('gemModel');
  if (ms) ms.value = state.gemModel || 'auto';
  document.getElementById('ttsEngine').value = state.ttsEngine;
  const msel = document.getElementById('micSelect');
  if (msel && msel.querySelector('option[value="' + ((state.mic && state.mic.deviceId) || 'default') + '"]')) msel.value = (state.mic && state.mic.deviceId) || 'default';
  const note = document.getElementById('voiceNote');
  note.textContent = state.gemKey && state.ttsEngine === 'neural'
    ? 'شغال بصوت Gemini 3.8 Flash TTS — صوت استوديو بالعامية المصرية من ميزانيتك المجانية (بدون بطاقة).'
    : 'شغال بالملفات العربية المحمّلة — الاحتياطي بدون إنترنت أو مفتاح.';
}

function renderAll(){ applyA11y(); agentStatus(); renderChat(); renderPulse(); renderLeads(); renderTasks(); }

/* ---------- defensive event binding (a missing DOM id must never kill boot) ---------- */
function on(id, event, handler){
  const el = document.getElementById(id);
  if (el) el.addEventListener(event, handler);
  else console.warn('[Moaz Voice] missing element #' + id + ' — listener skipped');
}

/* ---------- event wiring ---------- */
document.querySelectorAll('nav.bottom button').forEach(b => {
  b.addEventListener('click', () => {
    const t = b.dataset.tab;
    if (t === 'dim') { document.getElementById('dim').classList.remove('hidden'); say('dim_open'); return; }
    document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === 'tab-' + t));
    document.querySelectorAll('nav.bottom button').forEach(x => x.classList.toggle('on', x.dataset.tab === t));
    if (state.autoNarrate) {
      if (t === 'pulse') sayBrief();
      if (t === 'leads') say('stand_prefix', [state.leads.length]);
      if (t === 'settings') say('settings_tab');
    }
  });
});

on('orb', 'click', startMic);
on('dimOrb', 'click', startMic);
on('replay', 'click', () => { const last = [...state.chat].reverse().find(m => m.role === 'agent'); if (last) speak(last.text, true); });
on('qMarket', 'click', () => converse('سوق 2027'));

/* record button: capture speech and send it to the agent (chat input not required) */
on('recBtn', 'click', () => {
  if (recBtnListening) { recBtnListening = false; document.getElementById('recBtn').textContent = '🎙️ تسجيل'; resetMicUI(); return; }
  recBtnListening = true;
  document.getElementById('recBtn').textContent = '⏹ إيقاف';
  startRecording(t => {
    recBtnListening = false;
    document.getElementById('recBtn').textContent = '🎙️ تسجيل';
    converse(t);
  });
});

/* record button next to the agent action input: record a search query / file spec */
on('actRec', 'click', () => {
  if (actRecActive) { actRecActive = false; document.getElementById('actRec').textContent = '🎙️'; return; }
  actRecActive = true;
  document.getElementById('actRec').textContent = '⏹';
  startRecording(t => {
    actRecActive = false;
    document.getElementById('actRec').textContent = '🎙️';
    const el = document.getElementById('actIn');
    el.value = t;
    routeActionInput(t);
  });
});

on('chatForm', 'submit', e => {
  e.preventDefault();
  const v = document.getElementById('chatIn').value.trim();
  if (!v) return;
  document.getElementById('chatIn').value = '';
  converse(v);
});

/* settings */
on('btnConn', 'click', testConnection);
on('btnShowKey', 'click', () => {
  const el = document.getElementById('gemKey');
  el.type = el.type === 'password' ? 'text' : 'password';
});
on('gemKey', 'input', e => { state.gemKey = e.target.value.trim(); state.activeModel = ''; save(); agentStatus(); });
on('gemModel', 'change', e => { state.gemModel = e.target.value; state.activeModel = ''; save(); agentStatus(); });

on('ttsEngine', 'change', e => { state.ttsEngine = e.target.value; save(); applyA11y(); });
on('vLang', 'change', e => { state.voiceLang = e.target.value; save(); applyA11y(); say(e.target.value === 'ar-EG' ? 'voice_ar' : 'voice_en'); });
on('rateR', 'input', e => { state.voiceRate = Number(e.target.value); document.getElementById('rateV').textContent = e.target.value; save(); });
on('pitchR', 'input', e => { state.voicePitch = Number(e.target.value); document.getElementById('pitchV').textContent = e.target.value; save(); });
on('micSelect', 'change', e => { state.mic = state.mic || { deviceId: 'default' }; state.mic.deviceId = e.target.value; state.mic.auto = e.target.value === 'default'; save(); });
on('micRefresh', 'click', () => { detectMics(); });
on('micUse', 'click', () => { useSelectedMic(); });
on('testVoice', 'click', () => {
  const s = state.voiceLang === 'ar-EG'
    ? 'أهلًا يا Moaz. أنا Moaz Voice، هساعدك حملة Nile Real Estate خطوة بخطوة وعينك مرتاحة. لو سمعتني بالعربي، تمام.'
    : 'Hello Moaz. I am Moaz Voice, your campaign mentor. Your eyes can rest.';
  say('test_voice');
});

/* actions */
on('actSearch', 'click', actSearch);
on('actFile', 'click', actFile);
on('actWa', 'click', actWa);
on('actReport', 'click', actReport);
on('actGo', 'click', () => { const v = document.getElementById('actIn').value.trim(); if (v) converse(v); });

/* vault */
on('setPin', 'click', setPin);
on('doUnlock', 'click', unlock);
on('exportBk', 'click', exportBackup);
on('resetAll', 'click', () => {
  if (!confirm('تمسح كل الذاكرة وتراجع للحدود يا Moaz؟')) return;
  localStorage.removeItem(LSK); localStorage.removeItem(ESK);
  state = defaultState(); activePin = null; save(); renderAll(); toast('تمت المسحة');
});

/* pulse */
on('spKpi', 'click', sayBrief);
on('savePulse', 'click', () => {
  state.campaign.spentToday = Math.max(0, Number(document.getElementById('inSpend').value) || 0);
  state.campaign.replyMin = Math.max(0, Number(document.getElementById('inReply').value) || 0);
  state.campaign.loopCycle++;
  save(); renderPulse();
  say('pulse_updated', [state.campaign.spentToday, state.campaign.replyMin, evaluate().title]);
});
on('reeval', 'click', () => {
  save(); renderPulse();
  const ev = evaluate();
  say('reeval', [ev.title, ev.act]);
});
on('approve', 'click', approveLoop);
on('reject', 'click', () => {
  state.decisions.push({ date: new Date().toISOString().slice(0, 10), cycle: state.campaign.loopCycle, text: 'رفضت توصية الوكيل', applied: 'الحالة بقيت زي ما هي', conf: 100 });
  save(); renderPulse();
  say('rejected');
});

/* leads */
on('spLeads', 'click', () => {
  const hot = state.leads.filter(l => l.tier === 'A');
  sayLeads();
});
on('addLead', 'click', () => {
  const n = document.getElementById('lName').value.trim();
  if (!n) { toast('اكتب اسم العميل يا Moaz'); return; }
  const p = document.getElementById('lPhone').value.trim() || KB.phone;
  const comp = document.getElementById('lCompound').value;
  const tier = document.getElementById('lTier').value;
  state.leads.push({ id: 'l' + Date.now(), name: n, phone: p, compound: comp, tier,
    note: tier === 'A' ? 'جاهز للمعاينة — اتصل فورًا' : tier === 'B' ? 'بروش + متابعة 24 ساعة' : 'ماتتبعش',
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
  document.getElementById('lName').value = ''; document.getElementById('lPhone').value = '';
  save(); renderLeads(); renderPulse();
  say(tier === 'A' ? 'lead_added_hot' : 'lead_added', [n, comp, tier]);
});
on('leadList', 'click', e => {
  const b = e.target.closest('.spLead'); if (!b) return;
  const l = state.leads.find(x => x.id === b.dataset.id);
  if (l) say('lead_read', [l.name, l.tier]);
});

/* a11y */
on('btnXl', 'click', () => { state.xl = !state.xl; save(); applyA11y(); });
on('btnSpeak', 'click', () => {
  state.autoNarrate = !state.autoNarrate; save(); applyA11y();
  if (!state.autoNarrate) try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
});
on('btnDim', 'click', () => {
  document.getElementById('dim').classList.remove('hidden');
  say('dim_open');
});
on('exitDim', 'click', () => document.getElementById('dim').classList.add('hidden'));
on('dimBrief', 'click', sayBrief);
on('dimApprove', 'click', approveLoop);

/* csv */
on('csvIn', 'change', e => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    const p = parseMetaCsv(r.result);
    if (!p) { toast('ماقدرتش أفهم أعمدة CSV يا Moaz'); return; }
    state.campaign.spentToday = p.spend;
    state.lastReport = { time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), src: 'استيراد Meta CSV', sum: `${p.spend} جنيه، ${p.results} نتيجة، الأفضل ${p.top}` };
    save(); renderPulse();
    const msg = `استوردت CSV يا Moaz: ${p.spend} جنيه، ${p.results} نتيجة. أفضل إعلان: ${p.top}.`;
    toast(msg); say('csv_done', [p.spend, p.results]);
  };
  r.readAsText(f);
});

/* ---------- boot ---------- */
(function boot(){
  if (localStorage.getItem(ESK)) { showPin(); return; }
  load();
  loadVoice().finally(() => {
    renderAll();
    // Detection only enumerates devices — it never asks for the microphone on load.
    detectMics(); watchMicChanges();
    if (!localStorage.getItem(LSK)) { say('greet'); agentPrompt('قولي يا موز، إيه اللي شاغلك في الحملة دلوقتي؟'); }
  });
})();
