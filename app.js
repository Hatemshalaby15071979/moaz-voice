/* =====================================================================
   NileVoice — app.js
   Voice-first campaign agent for Moaz @ Nile Real Estate (@nilerestate)
   ---------------------------------------------------------------------
   Design rules (from brief):
   - Moaz has severe eye fatigue → everything spoken is also big+colored
   - Voice is the main interface: STT (ar-EG) + TTS (ar-EG)
   - NOT a chatbot: an agent that can search the web, analyze, report,
     create/edit files, send WhatsApp/email actions — with a VISIBLE
     connection test so failures are never silent (lesson from previous
   - Offline-first: the campaign brain works with zero backend;
   ===================================================================== */

'use strict';

/* ---------------- constants: Nile Real Estate knowledge base ---------------- */
const KB = {
  brand: "Nile Real Estate",
  handle: "@nilerestate",
  phone: "01015470360",
  hero: "R5 Villas — New Capital (2.5M EGP down, 12 yrs, immediate delivery)",
  backup: ["Compound One / Senz Mostakbal (2.5M–8M EGP)", "Hyde Park New Cairo (5% down, 10 yrs)"],
  cplBand: [100, 250],        // EGP per WhatsApp start
  cpqlMax: 600,               // EGP per qualified at scale
  qualMin: 30,                // % qualified target
  slaMin: 5,                  // minutes, WhatsApp reply
  slaWarn: 15,                // above this: pause scaling
  dailyMin: 800,              // EGP/day floor for Meta learning
  scale: 0.20,                // +20% max per scale
  scaleAfterDays: 3,
  killRule: 2,                // 2x target CPQL, 3 days, 0 qualified → kill
};

const PLAN_PHASES = [
  { id: 'p0', name: 'المرحلة 0: التأسيس (أيام 1–7)', items: [
    { t: 'تأكيد صلاحيات الصفحة + Business Manager + تصنيف الإعلانات العقارية الخاص', done: false },
    { t: 'قفل الاسم المستعار @nilerestate + اللوغو + الهاتف الأساسي 01015470360', done: true },
    { t: 'الحصول على تأكيد سعر/خطة دفع مكتوبة لـ R5 Villas من المالك', done: false },
    { t: 'تهيئة ردود واتساب بزنس الترحيبية + 4 ردود سريعة + لينكات معلّمة', done: false },
    { t: 'تثبيت ميزانية الاختبار 7 أيام (1,500–3,000 جنيه/يوم) وأهداف CPQL', done: true },
  ]},
  { id: 'p1', name: 'المرحلة 1: التصوير والتجهيز (أيام 8–14)', items: [
    { t: 'تصوير أول دفعة موقع (فيديو رئيسي 60 ثانية + 3 ريلز + 10 صور)', done: false },
    { t: 'مونتاج + ترجمة 3 زوايا فيديو عمودية (فوري / دليل الموقع / الدليل)', done: false },
  ]},
  { id: 'p2', name: 'المرحلة 2: الإطلاق والتعلم (أيام 15–30)', items: [
    { t: 'إطلاق حملة R5 Villas بقاعدة 72 ساعة بدون لمس الميزانية', done: false },
    { t: 'حافظ على رد واتساب أقل من 5 دقائق وقس CPQL أول 14 يوم', done: false },
  ]},
  { id: 'p3', name: 'المرحلة 3: التحسين والتوسع (أيام 31–60)', items: [
    { t: 'اقفل الزوايا الخاسرة، وسّع الفائزة +20%، شغّل إعادة الاستهداف', done: false },
    { t: 'أطلق البطل الثاني (Mostakbal / Hyde Park) بالنمط المثبت', done: false },
  ]},
  { id: 'p4', name: 'المرحلة 4: التمييق والمغتربين (أيام 61–90)', items: [
    { t: 'اختبر زاوية المغتربين GCC/أوروبا + ركن الريسيل', done: false },
  ]},
];

const VAULT = {
  scripts: [
    { title: 'سكربت 1: استلام R5 الفوري', tag: 'R5 · 45 ثانية',
      text: 'لو بتدور على فيلا متشطبة بالكامل وتستلمها فورًا في العاصمة الإدارية، اسمع الرقمين دول: ٢.٥ مليون مقدم والباقي على ١٢ سنة. إحنا النهاردة على أرض الواقع في R5 — ١٢٥ فدان، تاون هاوس، توين، وستاند ألون. مفيش ماكيت، المشروع جاهز قدامك. ابعت كلمة R5 على واتساب 01015470360 ونحجزلك معاينة الأسبوع ده.' },
    { title: 'سكربت 2: تقدم الموقع الحي (من غير رندرز)', tag: 'Mostakbal/Senz · 45 ثانية',
      text: 'أكبر غلطة بيعملها المشتري في ٢٠٢٧ إنه يشتري على ورق من غير ما يشوف الموقع. ده تصوير النهاردة من قلب مستقبل سيتي — نسب التنفيذ واضحة. عايز تعرف أنسب مشروع لميزانيتك بنسب تنفيذ حقيقية؟ ابعت "معاينة" على واتساب 01015470360.' },
    { title: 'سكربت 3: شهادة 18.75٪ أم عقار', tag: 'اعتراض 2027 · 45 ثانية',
      text: 'سؤال كل الناس دلوقتي: أحط فلوسي في شهادة ١٨.٧٥٪ ولا أشتري عقار؟ لو محتاج الفلوس بعد سنة، خليك في البنك. لكن لو بتشتري لسكن أو استثمار ٥–١٠ سنين، العقار الجاهز بيديك إيجار + حفظ قيمة على المدى الطويل. ابعت "مقارنة" على واتساب ونحسبلك بالورقة والقلم.' },
  ],
  waFlow: [
    { label: 'الرسالة 1 (أوتوماتيك، أقل من دقيقة)', text: 'أهلًا بك في نيل العقارية! شكرًا لتواصلك بخصوص R5. هل بتدور على تاون هاوس، توين، ولا فيلا مستقلة؟ والغرض سكن ولا استثمار؟' },
    { label: 'الرسالة 2 (يدوي، أقل من 5 دقائق)', text: 'ممتاز. إيه ميزانية المقدم التقريبية والقسط الشهري، وإمتى حابب تستلم؟ هنبعتلك الوحدات المتاحة والخطة المناسبة فورًا.' },
    { label: 'الرسالة 3 (حجز معاينة)', text: 'مقدر نعمل معاينة على الطبيعة [اليوم] الساعة [الوقت] وتشوف الموقع بنفسك. يناسبك الميعاد ده؟' },
  ],
  objections: [
    { q: '"شهادة البنكية بتدي 18.75٪ — ليه أشتري دلوقتي؟"', a: 'اعترف بسيولة السنة الأولى، ورّينا كيف 12 سنة تقسيط + إيجار + حفظ قيمة بيكسبوا على الشهادات على 5–10 سنين.' },
    { q: '"العاصمة الإدارية لسه فاضية."', a: 'ما تجادلش — ادعاه لمعاينة نهار شوف فيها طرق وميوتيلات ومشاريع جوار متشطبة.' },
    { q: '"المطورين بيخلفوا في قسط 10–12 سنة."', a: 'حوّل فورًا لفيلات R5 الجاهزة أو تصوير بناء حي من سينز/هايد بارك.' },
    { q: '"ألاقي أرخص في ريسيل؟"', a: 'افضل قارن! نيل بتدير الأول والريسيل — اطلب ورقة مقارنة شفافة كاش/تقسيط.' },
  ],
  ideas: [
    { t: '3 تكاليف خفية الموالين بيعملوها (صيانة/تسجيل/تشطيب)', f: 'كاروسيل تعليمي' },
    { t: 'إيه اللي 2.5M مقدم بيشتريله في R5 (جولة)', f: 'ريل مقدّم' },
    { t: 'أول أم ريسيل في هايد بارك: مين يكسب 2027؟', f: 'ريل مقدّم' },
    { t: 'ازاي تفحص المطور قبل توقع على قسط 12 سنة', f: 'كاروسيل تعليمي' },
    { t: 'للمصريين في الخليج وأوروبا: اشترِ عن بُعد بأمان', f: 'ريل مقدّم' },
  ],
};

/* ---------------- default state ---------------- */
function defaultState() {
  return {
    xl: false,
    autoNarrate: true,
    handsFree: false,
    voiceLang: 'ar-EG',
    voiceRate: 0.95,
    voicePitch: 0.9,
    gemKey: '',
    campaign: {
      dailyBudget: 1500,
      spentToday: 0,
      replyMin: 0,
      status: 'ACTIVE',
      loopCycle: 0,
      phase: 'المرحلة 0–1: التأسيس والإطلاق',
    },
    plan: JSON.parse(JSON.stringify(PLAN_PHASES)),
    leads: [
      { id: 'l1', name: 'هشام الدين', phone: '01015470360', compound: 'R5 Villas', tier: 'A', note: 'طلب معاينة الجمعة', time: '10:15' },
      { id: 'l2', name: 'ناديا سمير', phone: '01001001938', compound: 'Compound One', tier: 'B', note: 'سألت عن خطة دفع 2 غرفة', time: '11:40' },
    ],
    decisions: [
      { date: '2026-12-13', cycle: 0, text: 'توحيد الهاتف على 01015470360 + البطل R5 Villas', applied: 'تم تثبيت الحد من مراجعة @nilerestate', conf: 100 },
    ],
    chat: [
      { role: 'agent', text: 'اسمع كويس يا Moaz. انت حامل أول ميزانية حقيقية لنيل العقارية. ماطلقش عينك — خليني أكلّمك. لو سرعة رد واتساب 18 دقيقة، دي بطيئة لمشتري R5. اضغط "ملخص يومي" أو كلمني.' },
    ],
  };
}

let state = defaultState();
let activePin = null;
const LSK = 'nilevoice_plain_v1';
const ESKey = 'nilevoice_aes_v1';

/* ---------------- persistence + AES-256-GCM ---------------- */
function b64e(b){let s='';for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return btoa(s);}
function b64d(s){const a=atob(s);const u=new Uint8Array(a.length);for(let i=0;i<a.length;i++)u[i]=a.charCodeAt(i);return u;}
async function deriveKey(pin, salt){
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), {name:'PBKDF2'}, false, ['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2', salt, iterations:100000, hash:'SHA-256'}, km, {name:'AES-GCM',length:256}, false, ['encrypt','decrypt']);
}
async function save(){
  try{
    if(activePin && window.crypto?.subtle){
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveKey(activePin, salt);
      const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, new TextEncoder().encode(JSON.stringify(state)));
      localStorage.setItem(ESKey, JSON.stringify({alg:'AES-256-GCM', salt:b64e(salt), iv:b64e(iv), ct:b64e(new Uint8Array(ct))}));
      localStorage.removeItem(LSK);
    } else {
      localStorage.setItem(LSK, JSON.stringify(state));
    }
  }catch(e){ console.warn('save failed', e); }
}
function load(){
  try{
    const p = localStorage.getItem(LSK);
    if(p) state = Object.assign(defaultState(), JSON.parse(p));
  }catch(e){}
}

/* ---------------- toast ---------------- */
function toast(msg, ms=3200){
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(t._h); t._h = setTimeout(()=>t.classList.add('hidden'), ms);
}

/* ---------------- speech (TTS) ---------------- */
let voices = [];
function pickVoice(){
  voices = (window.speechSynthesis?.getVoices() || []);
  if(!voices.length) return null;
  const ar = voices.filter(v=>(v.lang||'').toLowerCase().replace('_','-').startsWith('ar'));
  if(state.voiceLang === 'ar-EG'){
    return ar.find(v=>v.lang.toLowerCase().includes('eg')) || ar[0] || null;
  }
  return voices.find(v=>(v.lang||'').toLowerCase().startsWith('en')) || voices[0];
}
function speak(text, force=false, onDone=null){
  if(!('speechSynthesis' in window)) return;
  if(!state.autoNarrate && !force) return;
  try{
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(); if(v) u.voice = v;
    u.lang = state.voiceLang; u.rate = Number(state.voiceRate)||0.95; u.pitch = Number(state.voicePitch)||0.9;
    u.onend = ()=>{ if(onDone) onDone(); else if(state.handsFree) startMic(); };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }catch(e){}
}
if('speechSynthesis' in window){ speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); }

/* ---------------- speech (STT) ---------------- */
let rec = null, listening = false;
function micSupported(){ return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }
function startMic(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ toast('الميكروفون مش مدعوم في المتصفح ده — اكتب مكانه.'); return; }
  if(listening && rec){ rec.stop(); return; }
  rec = new SR();
  rec.lang = state.voiceLang === 'ar-EG' ? 'ar-EG' : 'en-US';
  rec.interimResults = false;
  listening = true;
  document.getElementById('orb').classList.add('listening');
  document.getElementById('orbLbl').textContent = 'بيسمع...';
  document.getElementById('dimLbl').textContent = 'بيسمع...';
  rec.onresult = (e)=>{ listening=false; resetMicUI(); askAgent(e.results[0][0].transcript.trim()); };
  rec.onerror = ()=>{ listening=false; resetMicUI(); toast('خطأ في الميكروفون أو إذن محظور.'); };
  rec.onend = ()=>{ listening=false; resetMicUI(); };
  rec.start();
}
function stopMic(){ if(rec) try{rec.stop();}catch(e){} listening=false; resetMicUI(); }
function resetMicUI(){
  document.getElementById('orb').classList.remove('listening');
  document.getElementById('orbLbl').textContent = 'اضغط وتكلم';
  document.getElementById('dimLbl').textContent = 'اضغط وتكلم';
}

/* ---------------- campaign evaluation (offline brain) ---------------- */
function evaluate(){
  const c = state.campaign;
  const A = state.leads.filter(l=>l.tier==='A').length;
  const B = state.leads.filter(l=>l.tier==='B').length;
  const q = A + B;
  const cpl = q>0 ? Math.round(c.spentToday/q) : 0;
  const pacing = c.dailyBudget>0 ? c.spentToday/c.dailyBudget : 0;

  if(c.replyMin > KB.slaWarn){
    return { conf: 92,
      title: `أوقف التوسّع — صلح رد واتساب البالغ ${c.replyMin} دقيقة أول`,
      why: `صرف ${c.spentToday} من ${c.dailyBudget} جنيه، مؤهل ${q} (${cpl} ج/مؤهل)، لكن الرد ${c.replyMin} دقيقة. في القاهرة، المشتري اللي بيستنى أكتر من 15 دقيقة بيعمل واتساب لثلاث منافسين تانيين.`,
      crit: 'لو العملاء دول جايين بالليل، 30 دقيقة رد طبيعي — تنبيه SLA ممكن يكون صارم.',
      act: `ثبّت الميزانية على ${c.dailyBudget} جنيه، غيّر الحالة لـ SLA_FIX_REQUIRED، وفرض تنبيه أقل من 5 دقائق على ${KB.phone}.`,
      patch: { status:'SLA_FIX_REQUIRED' } };
  }
  if(A >= 2 && cpl <= 450){
    const next = Math.round(c.dailyBudget*(1+KB.scale));
    return { conf: 86,
      title: `وسّع فائز R5 Villas بنسبة +${Math.round(KB.scale*100)}%`,
      why: `رد حاد في ${c.replyMin} دقيقة، مشتري ساخن ${A}، وCPL المؤهل ${cpl} جنيه.`,
      crit: `سبايك يوم واحد طبيعي؛ لو CPL المؤهل بكرة فوق 600، ارجع لـ ${c.dailyBudget}.`,
      act: `ارفع الميزانية اليومية +20% من ${c.dailyBudget} إلى ${next} جنيه على R5 Villas.`,
      patch: { dailyBudget: next, status:'SCALING' } };
  }
  return { conf: 78,
    title: 'ثبّت الميزانية + صوّر ريل مقدّم R5',
    why: `صرف ${c.spentToday} جنيه و${q} عميل مؤهل (${cpl} ج/مؤهل). فيديوهات الموقع بتاخد 40–80 ضعف التفاعل مقارنة ببطاقات ثابتة.`,
    crit: 'افتراض إن عندك دخول موقع التصوير بكرة؛ وإلا صوّر تحليل خطة 12 سنة R5 من المكتب.',
    act: `ثبّت الميزانية على ${c.dailyBudget} جنيه، الحالة TESTING_CREATIVE.`,
    patch: { status:'TESTING_CREATIVE' } };
}

function whereIStand(){
  const c = state.campaign; const ev = evaluate();
  const A = state.leads.filter(l=>l.tier==='A').length;
  return `موقفك دلوقتي يا Moaz: الحالة ${c.status}، ميزانية يومية ${c.dailyBudget} جنيه، صرف ${c.spentToday} جنيه. عندك ${A} عميل ساخن جاهز. سرعة رد الواتساب ${c.replyMin} دقيقة، والهدف أقل من 5. التقييم الحالي: ${ev.title} — ثقة ${ev.conf} من 100. الخطوة الجاية: ${ev.act}`;
}
function dailyBrief(){
  const c = state.campaign; const ev = evaluate();
  const q = state.leads.filter(l=>l.tier!=='C').length;
  return `ملخص يومي لحملة ${KB.brand}: ${c.status}. ميزانية ${c.dailyBudget}، صرف ${c.spentToday}. عملاء مؤهلين ${q}. رد الواتساب ${c.replyMin} دقيقة. التوصية: ${ev.title}. ${ev.act}`;
}
function nextStep(){
  const open = [];
  state.plan.forEach(p=>p.items.forEach(it=>{ if(!it.done) open.push(p.name.split(':')[0]+' — '+it.t); }));
  if(!open.length) return 'كل المراحل اتنفذت. ابدأ التوسيع: وسّع الفائز +20% بعد 3 أيام مستقرة وثبّت CPQL تحت 600.';
  const s = open.slice(0,2).join('، و');
  return `أول حاجة على مكتبك: ${s}. السبب: أي توسيع قبل التأسيس بيحرق فلوس على ليads رديئة.`;
}

/* ---------------- Gemini agent layer (visible, non-silent) ---------------- */
function agentStatus(){
  const el = document.getElementById('aiStatus');
  if(state.gemKey) el.textContent = 'Gemini متصل — ذكاء كامل';
  else el.textContent = 'وضع غير متصل — يعمل بالمخزون المحلي';
  const dot = document.getElementById('dot');
  dot.style.background = state.gemKey ? 'var(--green)' : 'var(--amber)';
}

async function testConnection(){
  const out = document.getElementById('connResult');
  const key = document.getElementById('gemKey').value.trim();
  out.textContent = '... بيتحقق من الاتصال دلوقتي';
  out.style.color = 'var(--blue)';
  if(!key){ out.textContent = '✗ مفيش مفتاح. صوّل مفتاح Gemini API أول (مجان من AI Studio).'; out.style.color='var(--red)'; speak('اتصل فشل: مفيش مفتاح. صوّل مفتاح Gemini API.'); return; }
  state.gemKey = key;
  try{
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
      { method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ contents:[{role:'user', parts:[{text:'قل: متصل'}]}] }) });
    if(!res.ok){
      const err = await res.text();
      out.textContent = `✗ فاشل — HTTP ${res.status}. ${err.slice(0,140)}`;
      out.style.color = 'var(--red)';
      speak('اتصال Gemini فشل. راجع المفتاح.');
      return;
    }
    const d = await res.json();
    const txt = d?.candidates?.[0]?.content?.parts?.[0]?.text || 'بدون رد';
    out.textContent = `✓ متصل بنجاح — النموذج رد: "${txt}"`;
    out.style.color = 'var(--green)';
    agentStatus(); save();
    toast('Gemini متصل ✓');
    speak('تم الاتصال بـ Gemini بنجاح. دلوقتي تقدر تسألني أي حاجة.');
  }catch(e){
    out.textContent = '✗ فشل الشبكة: ' + e.message;
    out.style.color = 'var(--red)';
    speak('اتصال Gemini فشل بسبب الشبكة.');
  }
}

async function askAgent(userText){
  pushChat('user', userText);
  const lower = userText.toLowerCase();

  // deterministic local intents (always work, even offline)
  if(lower.includes('approve') || lower.includes('اقبل') || lower.includes('تطبيق')){ approveLoop(); return; }
  if(lower.includes('where') || lower.includes('اقف') || lower.includes('موقف') || lower.includes('ان قف')){
    const t = whereIStand(); pushChat('agent', t); speak(t, true); return;
  }
  if(lower.includes('next') || lower.includes('الخطوة') || lower.includes('ايه اعمل') || lower.includes('الجاية')){
    const t = nextStep(); pushChat('agent', t); speak(t, true); return;
  }
  if(lower.includes('brief') || lower.includes('ملخص') || lower.includes('brief me')){
    const t = dailyBrief(); pushChat('agent', t); speak(t, true); return;
  }
  if(lower.includes('plan') || lower.includes('الخطة') || lower.includes('اسمع الخطة')){
    const t = fullPlan(); pushChat('agent', t); speak(t, true); return;
  }

  state.lastReport = { time: new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}), src:'محادثة صوتية', sum: userText.slice(0,120) };
  save();

  // if key present → real LLM answer
  if(state.gemKey){
    try{
      const sys = `أنت وكيل "نيل فيس"، Mentor عقاري هادئ ومحمي لـ Moaz، مدير تسويق أول حملة في ${KB.brand} (${KB.handle}).
قاعدة: رد قصير (أقل من 90 كلمة) بالعربي المصري الدارج، أرقام بالجنيه، دائمًا تخلص بخطوة واحدة واضحة.
البطولة: ${KB.hero}. الحماة: ${KB.backup.join(' / ')}.
الحدود: CPL 100–250، رد أقل من 5 دقائق، CPQL أقل من 600، توسيع +20% بعد 3 أيام.
المفتاح الحالي للموظف: ${KB.phone}.`;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(state.gemKey)}`,
        { method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({ contents:[{role:'user', parts:[{text: sys + '\n\nMoaz بيسأل: ' + userText}]}] }) });
      if(res.ok){
        const d = await res.json();
        const reply = d?.candidates?.[0]?.content?.parts?.[0]?.text;
        if(reply){ pushChat('agent', reply.trim()); speak(reply.trim(), true); return; }
      }
      // fallthrough: show failure visibly, then local answer
      pushChat('agent', '⚠️ Gemini ما ردش (خطأ HTTP ' + res.status + '). هجاوبك بالمخزون المحلي:', true);
    }catch(e){
      pushChat('agent', '⚠️ Gemini فشل (' + e.message + '). هجاوبك بالمخزون المحلي:', true);
    }
  }

  // local fallback answers
  let reply;
  if(lower.includes('lead') || lower.includes('عميل') || lower.includes('فلوس') || lower.includes('money')){
    const A = state.leads.filter(l=>l.tier==='A');
    reply = `راقب تلات حاجات بس: أولًا سرعة رد واتساب على ${KB.phone} — انت دلوقتي في ${state.campaign.replyMin} دقيقة ودي لازم تبقى أقل من 5. تانيًا عملاء A الساخنين زي ${A.map(a=>a.name).join('، ')||'لا حد لسه'} اللي مؤكدين مقدم 2.5 مليون لمعاينة. التالت: تجاهل تعليقات "تفاصيل". اتصل بعملاء A دلوقتي.`;
  } else if(lower.includes('r5') || lower.includes('compound') || lower.includes('hyde')){
    reply = `بنبدأ بـ R5 Villas عشان عندها مقدم واضح 2.5 مليون، خطة 12 سنة، واستلام فوري — ورييل ر5 دلوقتي أثبت إن المشتري بيتفرج عليها. خليك على R5 لحد ما 3 أيام مستقرة تعدي.`;
  } else {
    const ev = evaluate();
    reply = `${ev.title}. ${ev.why} النقد الذاتي: ${ev.crit} قول "اقبل" أو اضغط اقبل وتطبيق.`;
  }
  pushChat('agent', reply); speak(reply, true);
}

function fullPlan(){
  return [
    `الباب 1: حد. ${KB.brand} على ${KB.handle} مكتب وساطة. دمجنا كل الهواتف على ${KB.phone} كخط أساسي.`,
    `الباب 2: هرم العروض. البطل ${KB.hero}. الحماة ${KB.backup.join('، ')}. لا تخلط عروض في نفس مجموعة إعلانات.`,
    `الباب 3: فرز العملاء في 5 دقائق. A: ساخن جاهز — اتصل فورًا. B: بروشر + متابعة 24 ساعة. C: ضوضاء — متتبعهاش.`,
    `الباب 4: قواعد التوسيع. متغيرش الميزانية أول 3 أيام. اقفل أي إعلان وصل لضعف CPQL المستهدف 3 أيام من غير مؤهل. وسّع الفائز +${Math.round(KB.scale*100)}% بس بعد 3 أيام مستقرة. لو الرد فوق 15 دقيقة يومين، أوقف التوسيع.`,
    `الباب 5: محتوى الفيديو. كل أسبوع موقع = فيديو 1 + 3 ريلز + 5 ستوريز + 10 صور. دايمًا بالعربي المصري مع ترجمة. ماتعلنش سعر أو اسم مطور من غير تأكيد مكتوب.`,
  ].join(' ');
}

/* ---------------- chat UI ---------------- */
function pushChat(role, text){
  state.chat.push({role, text});
  if(state.chat.length>30) state.chat = state.chat.slice(-30);
  save(); renderChat();
}
function renderChat(){
  const c = document.getElementById('chat');
  c.innerHTML = state.chat.map(m=>`
    <div class="msg ${m.role}"><div class="who">${m.role==='agent'?'NILE VOICE':'Moaz'}</div>${escapeHtml(m.text)}</div>`).join('');
  c.scrollTop = c.scrollHeight;
}
function escapeHtml(s){ const d=document.createElement('div'); d.textContent=s; return d.innerHTML; }

/* ---------------- approvals ---------------- */
function approveLoop(){
  const ev = evaluate();
  state.campaign.status = ev.patch.status || state.campaign.status;
  if(ev.patch.dailyBudget) state.campaign.dailyBudget = ev.patch.dailyBudget;
  state.campaign.loopCycle++;
  state.decisions.push({ date: new Date().toISOString().slice(0,10), cycle: state.campaign.loopCycle, text: ev.title, applied: ev.act, conf: ev.conf });
  save(); renderPulse(); speak(`تم التوثيق. ${ev.act}. حلقة التقييم الجاية رقم ${state.campaign.loopCycle} جاهزة.`);
  toast('✅ تم التطبيق');
}

/* ---------------- rendering ---------------- */
function renderPulse(){
  const c = state.campaign; const ev = evaluate();
  const q = state.leads.filter(l=>l.tier!=='C').length;
  const cpl = q>0 ? Math.round(c.spentToday/q) : 0;
  document.getElementById('campBadge').textContent = 'الحالة: ' + c.status;
  document.getElementById('campBadge').className = 'tabular ok';
  document.getElementById('kBudget').textContent = c.dailyBudget.toLocaleString();
  document.getElementById('kSpend').textContent = c.spentToday.toLocaleString();
  document.getElementById('kLeads').textContent = `${q} / ${state.leads.length}`;
  document.getElementById('kCpl').textContent = cpl ? `${cpl} جنيه / مؤهل` : '—';
  const kr = document.getElementById('kReply');
  kr.textContent = c.replyMin + ' د';
  kr.className = 'num-big tabular ' + (c.replyMin<=KB.slaMin ? 'ok' : c.replyMin<=KB.slaWarn ? 'warn' : 'bad');
  document.getElementById('inSpend').value = c.spentToday || '';
  document.getElementById('inReply').value = c.replyMin || '';
  document.getElementById('evTitle').textContent = ev.title;
  document.getElementById('evWhy').textContent = ev.why;
  document.getElementById('evCrit').textContent = 'النقد الذاتي: ' + ev.crit;
  document.getElementById('evAct').textContent = ev.act;
}

function waUrl(phone, name, compound){
  const d = String(phone).replace(/\D/g,'');
  const intl = d.startsWith('20') ? d : (d.startsWith('0') ? '2'+d : '20'+d);
  const msg = name ? `مرحبًا ${name}، من نيل العقارية بخصوص ${compound}. جاهز نراجع خطة الدفع ونحجز معاينة؟` : `مرحبًا، من نيل العقارية بخصوص ${compound}.`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
}

function renderLeads(){
  const list = document.getElementById('leadList');
  list.innerHTML = '';
  state.leads.slice().reverse().forEach(l=>{
    const div = document.createElement('div');
    div.className = 'card';
    div.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <span class="chip ${l.tier}">مستوى ${l.tier}</span>
        <b style="font-size:1.05em">${escapeHtml(l.name)}</b>
      </div>
      <div class="tabular" style="color:var(--gold);font-weight:800;font-size:.9em;margin-top:4px">${escapeHtml(l.compound)} · ${escapeHtml(l.phone||'')}</div>
      <div class="muted" style="font-size:.75em">${escapeHtml(l.note||'')} · ${l.time||''}</div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <a href="${waUrl(l.phone||KB.phone, l.name, l.compound)}" target="_blank" rel="noopener" class="btn-green" style="min-height:48px;text-align:center;text-decoration:none">واتساب</a>
        <button class="spLead" data-id="${l.id}">🔊</button>
      </div>`;
    list.appendChild(div);
  });
}

function renderPlan(){ /* used for voice brief; also drives nextStep */ }

/* ---------------- CSV import (Meta Ads) ---------------- */
function parseMetaCsv(text){
  const lines = String(text).trim().split(/\r?\n/).filter(Boolean);
  if(lines.length<2) return null;
  const h = lines[0].split(',').map(x=>x.trim().toLowerCase());
  const si = h.findIndex(x=>x.includes('spend')||x.includes('amount'));
  const ri = h.findIndex(x=>x.includes('result')||x.includes('lead')||x.includes('messaging'));
  let spend=0, results=0, topAd='', best=Infinity;
  const ni = h.findIndex(x=>x.includes('ad name')||x.includes('campaign'));
  for(let i=1;i<lines.length;i++){
    const c = lines[i].split(',').map(x=>x.trim().replace(/^"|"$/g,''));
    const s = parseFloat(c[si])||0; const r = ri>=0 ? (parseFloat(c[ri])||0) : 0;
    spend+=s; results+=r;
    if(r>0 && s/r<best){ best=s/r; topAd = ni>=0 ? c[ni] : 'إعلان مستورد'; }
  }
  return { spend: Math.round(spend), results: Math.round(results), top: topAd||'—' };
}

/* ---------------- actions (agent capabilities) ---------------- */
function actSearch(){
  const out = document.getElementById('actOut');
  const q = prompt('اكتب موضوع البحث (مثال: أسعار فيلات R5 دلوقتي):');
  if(!q) return;
  // build a Google search link (no API key needed) + note
  const url = 'https://www.google.com/search?igu=' + encodeURIComponent(q);
  out.innerHTML = `🔍 بحث على الويب: <b>${escapeHtml(q)}</b><br><a href="${url}" target="_blank" rel="noopener" style="color:var(--blue)">فتح النتائج في نافذة</a> — هقرألك الملخص لو Gemini متصل، وإلا ده الرابط.`;
  speak(`فتح بحث على: ${q}. لو عايز ملخص صوتي، اربط مفتاح Gemini من تبويب الصوت.`);
  if(state.gemKey){
    // ask the LLM to summarize + we cannot truly browse w/o backend; be honest
    (async()=>{
      try{
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(state.gemKey)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:`بصفتك وكيل عقاري، اكتب ملخص قصير (60 كلمة بالعربي المصري) لما يعرفه عن: ${q}، مع تنبيه لو محتاج تحقق يدوي.`}]}]})});
        if(res.ok){ const d=await res.json(); const t=d?.candidates?.[0]?.content?.parts?.[0]?.text;
          if(t){ out.innerHTML += `<br><br>📝 ملخص: ${escapeHtml(t)}`; speak(t); } }
      }catch(e){ out.innerHTML += '<br>⚠️ مفيش نت — راجع المفتاح.'; }
    })();
  }
}

function actFile(){
  const out = document.getElementById('actOut');
  const kind = prompt('اختار نوع الملف: 1) Excel (CSV) لعملائك  2) Word (تقرير ملخص)  3) JSON نسخة:');
  if(!kind) return;
  let blob, name;
  if(kind==='1'){
    const rows = [['اسم','هاتف','مجمع','مستوى','ملاحظة'], ...state.leads.map(l=>[l.name,l.phone||'',l.compound,l.tier,l.note||''])];
    blob = new Blob(['\uFEFF'+rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n')], {type:'text/csv;charset=utf-8'});
    name = 'nilevoice-leads.csv';
  } else if(kind==='2'){
    const ev = evaluate();
    const txt = `تقرير ${KB.brand} — ${new Date().toISOString().slice(0,10)}\nالحالة: ${state.campaign.status}\nميزانية: ${state.campaign.dailyBudget} ج · صرف: ${state.campaign.spentToday} ج\nعملاء: ${state.leads.length} (ساخن: ${state.leads.filter(l=>l.tier==='A').length})\nالتوصية: ${ev.title}\n${ev.act}\n`;
    blob = new Blob([txt], {type:'text/plain;charset=utf-8'});
    name = 'nilevoice-report.txt';
  } else {
    blob = new Blob([JSON.stringify(state,null,2)], {type:'application/json'});
    name = 'nilevoice-backup.json';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download=name; a.click(); URL.revokeObjectURL(url);
  out.innerHTML = `📄 اتحفظ الملف: <b>${name}</b>`;
  speak(`اتحفظ الملف بنجاح: ${name}`);
}

function actWa(){
  const out = document.getElementById('actOut');
  const lead = state.leads[state.leads.length-1];
  const target = lead ? (lead.compound || 'R5 Villas') : 'R5 Villas';
  const msg = prompt(`جهّز رسالة واتساب لـ: ${lead ? lead.name : 'عميل جديد'}`, `مرحبًا، من نيل العقارية بخصوص ${target}. جاهز نحجز معاينة؟`);
  if(!msg) return;
  out.innerHTML = `💬 رسالة جاهزة: <br><b>${escapeHtml(msg)}</b><br><a style="color:var(--green)" href="${waUrl(lead ? lead.phone : KB.phone, lead ? lead.name : '', target)}" target="_blank" rel="noopener">فتح واتساب بالرسالة</a>`;
  speak('جهّزت رسالة واتساب. اضغط على اللينك عشان تفتح واتساب بالرسالة الجاهزة.');
}

function actReport(){
  const t = dailyBrief();
  const out = document.getElementById('actOut');
  out.innerHTML = `📊 التقرير الصوتي اتعمل. هتسمع دلوقتي.`;
  speak(t, true);
  pushChat('agent', t);
}

/* ---------------- pin / vault ---------------- */
async function setPin(){
  const pin = document.getElementById('pinIn').value.trim();
  if(!/^\d{4}$/.test(pin)){ toast('اكتب 4 أرقام بالظبط'); return; }
  activePin = pin; document.getElementById('pinIn').value='';
  await save(); toast('🔐 قُفلت الخزنة'); speak('تم قفل الخزنة برقم سري 4 أرقام.');
}
async function unlock(){
  const pin = document.getElementById('unlockPin').value.trim();
  const env = JSON.parse(localStorage.getItem(ESKey)||'null');
  if(!env){ document.getElementById('pinScreen').classList.add('hidden'); state=defaultState(); load(); renderAll(); return; }
  try{
    const key = await deriveKey(pin, b64d(env.salt));
    const pt = await crypto.subtle.decrypt({name:'AES-GCM', iv:b64d(env.iv)}, key, b64d(env.ct));
    state = JSON.parse(new TextDecoder().decode(pt));
    activePin = pin;
    document.getElementById('pinScreen').classList.add('hidden');
    document.getElementById('pinErr').classList.add('hidden');
    renderAll(); speak('تم فك الخزنة. أهلاً بعودتك يا Moaz.');
  }catch(e){ document.getElementById('pinErr').classList.remove('hidden'); }
}

function exportBackup(){
  const raw = localStorage.getItem(ESKey) || JSON.stringify(state,null,2);
  const blob = new Blob([raw], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download = activePin?'nilevoice-vault.enc.json':'nilevoice-backup.json'; a.click(); URL.revokeObjectURL(url);
  toast('⬇️ تم التصدير');
}

/* ---------------- accessibility controls ---------------- */
function applyA11y(){
  document.documentElement.classList.toggle('xl', !!state.xl);
  document.getElementById('btnXl').textContent = state.xl ? 'أ−' : 'أ+';
  const bs = document.getElementById('btnSpeak');
  bs.textContent = state.autoNarrate ? '🔊 تشغيل' : '🔇 إيقاف';
  bs.classList.toggle('btn-gold', state.autoNarrate);
  document.getElementById('vLang').value = state.voiceLang;
  document.getElementById('rateR').value = state.voiceRate;
  document.getElementById('pitchR').value = state.voicePitch;
  document.getElementById('rateV').textContent = state.voiceRate;
  document.getElementById('pitchV').textContent = state.voicePitch;
  document.getElementById('gemKey').value = state.gemKey;
}

/* ---------------- render all ---------------- */
function renderAll(){ applyA11y(); agentStatus(); renderChat(); renderPulse(); renderLeads(); }

/* ---------------- event wiring ---------------- */
document.querySelectorAll('nav.bottom button').forEach(b=>{
  b.addEventListener('click', ()=>{
    const t = b.dataset.tab;
    document.querySelectorAll('section').forEach(s=>s.classList.toggle('on', s.id==='tab-'+t));
    document.querySelectorAll('nav.bottom button').forEach(x=>x.classList.toggle('on', x===b));
    if(state.autoNarrate){
      if(t==='pulse') speak('نبض الحملة. ' + dailyBrief());
      if(t==='leads') speak(`فرز العملاء. ${state.leads.length} عميل محجوز على ${KB.phone}.`);
      if(t==='vault') speak('إعدادات الصوت، المهام الوكيل، والخزنة المشفرة.');
    }
  });
});

document.getElementById('orb').addEventListener('click', startMic);
document.getElementById('dimOrb').addEventListener('click', startMic);
document.getElementById('qStand').addEventListener('click', ()=>{ const t=whereIStand(); pushChat('agent',t); speak(t,true); });
document.getElementById('qNext').addEventListener('click', ()=>{ const t=nextStep(); pushChat('agent',t); speak(t,true); });
document.getElementById('qBrief').addEventListener('click', ()=>{ const t=dailyBrief(); pushChat('agent',t); speak(t,true); });
document.getElementById('qPlan').addEventListener('click', ()=>{ const t=fullPlan(); pushChat('agent',t); speak(t,true); });
document.getElementById('replay').addEventListener('click', ()=>{ const last=[...state.chat].reverse().find(m=>m.role==='agent'); if(last) speak(last.text,true); });

document.getElementById('chatForm').addEventListener('submit', e=>{
  e.preventDefault();
  const v = document.getElementById('chatIn').value.trim();
  if(!v) return;
  document.getElementById('chatIn').value='';
  askAgent(v);
});

document.getElementById('btnConn').addEventListener('click', testConnection);

document.getElementById('spKpi').addEventListener('click', ()=>speak(dailyBrief(), true));
document.getElementById('savePulse').addEventListener('click', ()=>{
  state.campaign.spentToday = Math.max(0, Number(document.getElementById('inSpend').value)||0);
  state.campaign.replyMin = Math.max(0, Number(document.getElementById('inReply').value)||0);
  state.campaign.loopCycle++;
  save(); renderPulse();
  speak(`تم التحديث. صرف ${state.campaign.spentToday} جنيه، رد ${state.campaign.replyMin} دقيقة. التوصية: ${evaluate().title}`);
});
document.getElementById('reeval').addEventListener('click', ()=>{
  save(); renderPulse();
  const ev = evaluate();
  speak(`إعادة التقييم. ${ev.title}. ${ev.act}`);
});
document.getElementById('approve').addEventListener('click', approveLoop);
document.getElementById('reject').addEventListener('click', ()=>{
  state.decisions.push({date:new Date().toISOString().slice(0,10), cycle:state.campaign.loopCycle, text:'رفضت توصية الوكيل', applied:'الحالة بقيت زي ما هي', conf:100});
  save(); renderPulse();
  speak('فهمتك. انت المسؤول. مفيش تغيير اتطبع.');
});
document.getElementById('spLog').addEventListener('click', ()=>{
  const d = state.decisions[state.decisions.length-1];
  speak(`آخر قرار في ${d.date}: ${d.text}. ${d.applied}.`);
});

document.getElementById('spLeads').addEventListener('click', ()=>{
  const hot = state.leads.filter(l=>l.tier==='A');
  speak(hot.length ? `عندك ${hot.length} عميل ساخن: ${hot.map(h=>h.name+' في '+h.compound).join('، ')}.` : 'لا في عملاء ساخنين لسه.', true);
});
document.getElementById('addLead').addEventListener('click', ()=>{
  const n = document.getElementById('lName').value.trim();
  if(!n){ toast('اكتب اسم العميل'); return; }
  const p = document.getElementById('lPhone').value.trim()||KB.phone;
  const comp = document.getElementById('lCompound').value;
  const tier = document.getElementById('lTier').value;
  state.leads.push({ id:'l'+Date.now(), name:n, phone:p, compound:comp, tier,
    note: tier==='A'?'جاهز للمعاينة — اتصل فورًا':tier==='B'?'بروش + متابعة 24 ساعة':'ماتتبعش',
    time: new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) });
  document.getElementById('lName').value=''; document.getElementById('lPhone').value='';
  save(); renderLeads(); renderPulse();
  speak(tier==='A' ? `سجلت عميل ساخن ${n} في ${comp}. اضغط واتساب دلوقتي.` : `سجلت عميل ${n} بمستوى ${tier}.`, true);
});
document.getElementById('leadList').addEventListener('click', e=>{
  const b = e.target.closest('.spLead'); if(!b) return;
  const l = state.leads.find(x=>x.id===b.dataset.id);
  if(l) speak(`${l.name}، مستوى ${l.tier}، ${l.compound}. ${l.note}.`, true);
});

/* vault */
document.getElementById('vLang').addEventListener('change', e=>{ state.voiceLang=e.target.value; save(); speak(e.target.value==='ar-EG'?'الصوت دلوقتي بالعربي المصري.':'تم التبديل للانقليزي.', true); });
document.getElementById('rateR').addEventListener('input', e=>{ state.voiceRate=Number(e.target.value); document.getElementById('rateV').textContent=e.target.value; save(); });
document.getElementById('pitchR').addEventListener('input', e=>{ state.voicePitch=Number(e.target.value); document.getElementById('pitchV').textContent=e.target.value; save(); });
document.getElementById('testVoice').addEventListener('click', ()=>speak(state.voiceLang==='ar-EG'
  ? 'أهلًا يا Moaz. أنا نيل فيس، هساعدك حملة Nيل العقارية خطوة بخطوة، عينيّك تفرحوا.'
  : 'Hello Moaz. I am NileVoice, your campaign mentor. Step by step, your eyes can rest.', true));
document.getElementById('actSearch').addEventListener('click', actSearch);
document.getElementById('actFile').addEventListener('click', actFile);
document.getElementById('actWa').addEventListener('click', actWa);
document.getElementById('actReport').addEventListener('click', actReport);
document.getElementById('setPin').addEventListener('click', setPin);
document.getElementById('doUnlock').addEventListener('click', unlock);
document.getElementById('exportBk').addEventListener('click', exportBackup);
document.getElementById('resetAll').addEventListener('click', ()=>{
  if(!confirm('تمسح كل الذاكرة وتراجع لحدود القاهرة؟')) return;
  localStorage.removeItem(LSK); localStorage.removeItem(ESKey);
  state = defaultState(); activePin = null; save(); renderAll(); toast('تمت المسحة');
});

/* accessibility */
document.getElementById('btnXl').addEventListener('click', ()=>{ state.xl=!state.xl; save(); applyA11y(); });
document.getElementById('btnSpeak').addEventListener('click', ()=>{
  state.autoNarrate=!state.autoNarrate; save(); applyA11y();
  if(!state.autoNarrate) try{speechSynthesis.cancel();}catch(e){}
});
document.getElementById('btnDim').addEventListener('click', ()=>{
  document.getElementById('dim').classList.remove('hidden');
  speak('وضع الإغماض اتفتح. عينيك ترقد. اضغط الدائرة عشان تكلم.', true);
});
document.getElementById('exitDim').addEventListener('click', ()=>document.getElementById('dim').classList.add('hidden'));
document.getElementById('dimBrief').addEventListener('click', ()=>speak(dailyBrief(), true));
document.getElementById('dimApprove').addEventListener('click', approveLoop);

/* csv */
document.getElementById('csvIn').addEventListener('change', e=>{
  const f = e.target.files?.[0]; if(!f) return;
  const r = new FileReader();
  r.onload = ()=>{
    const p = parseMetaCsv(r.result);
    if(!p){ toast('ماقدرتش أفهم أعمدة CSV'); return; }
    state.campaign.spentToday = p.spend;
    state.lastReport = { time:new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}), src:'استيراد Meta CSV', sum:`${p.spend} جنيه، ${p.results} نتيجة، الأفضل ${p.top}` };
    save(); renderPulse();
    const msg = `استوردت CSV: ${p.spend} جنيه، ${p.results} نتيجة. أفضل إعلان: ${p.top}.`;
    toast(msg); speak(msg, true);
  };
  r.readAsText(f);
});

/* ---------------- boot ---------------- */
(function boot(){
  // encrypted vault present?
  if(localStorage.getItem(ESKey)){
    document.getElementById('pinScreen').classList.remove('hidden');
    document.getElementById('pinScreen').style.display='flex';
    return;
  }
  load(); renderAll();
})();
