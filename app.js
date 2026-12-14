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
    ttsEngine: 'auto', // auto | browser | google
    gemKey: '',
    gemModel: 'auto',      // auto = try FREE_MODELS in order
    activeModel: '',       // last model that actually answered
    campaign: { dailyBudget: 1500, spentToday: 0, replyMin: 0, status: 'ACTIVE', loopCycle: 0 },
    plan: JSON.parse(JSON.stringify(PLAN_PHASES)),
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

/* ---------- TTS: dual engine (browser + Google Translate fallback) ---------- */
let voices = [];
function pickVoice(){
  voices = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  if (!voices.length) return null;
  const ar = voices.filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith('ar'));
  if (state.voiceLang === 'ar-EG') return ar.find(v => v.lang.toLowerCase().includes('eg')) || ar[0] || null;
  return voices.find(v => (v.lang || '').toLowerCase().startsWith('en')) || voices[0];
}
function browserHasArabicVoice(){
  const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  return vs.some(v => (v.lang || '').toLowerCase().startsWith('ar'));
}
/* Google Translate TTS: free, no key, high-quality Arabic (MP3 stream) */
function speakGoogle(text, onDone){
  const lang = state.voiceLang === 'ar-EG' ? 'ar-EG' : 'en-US';
  const url = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + lang + '&q=' + encodeURIComponent(text.slice(0, 200));
  const audio = new Audio(url);
  audio.playbackRate = Number(state.voiceRate) || 0.9;
  audio.onended = () => { if (onDone) onDone(); else if (state.handsFree) startMic(); };
  audio.onerror = () => { toast('مفيش نت — عشان أتكلم بالعربي عبر Google، محتاج إنترنت.'); if (onDone) onDone(); };
  audio.play().catch(() => { toast('ماقدرتش أشغل الصوت — جرب "المتصفح" من الإعدادات.'); });
}
function speak(text, force = false, onDone = null){
  if (!text) return;
  const useGoogle = state.ttsEngine === 'google' || (state.ttsEngine === 'auto' && !browserHasArabicVoice() && state.voiceLang === 'ar-EG');
  if (useGoogle) {
    if (typeof Audio !== 'undefined') { speakGoogle(text, onDone); return; }
    // no <audio> (e.g. SSR/test) — fall through to browser engine
  }
  if (!('speechSynthesis' in window)) { if (onDone) onDone(); return; }
  if (!state.autoNarrate && !force) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(); if (v) u.voice = v;
    u.lang = state.voiceLang; u.rate = Number(state.voiceRate) || 0.9; u.pitch = Number(state.voicePitch) || 1.0;
    u.onend = () => { if (onDone) onDone(); else if (state.handsFree) startMic(); };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
}
if ('speechSynthesis' in window) { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); }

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
    out.className = 'conn-box bad-bg';
    out.textContent = '✗ مفيش مفتاح. امسح من الخطوة 1–3 اللي فوق (aistudio.google.com/app/apikey) — المفتاح المجاني ما بيطلبش بطاقة.';
    speak('الوصلة مش مكملة يا Moaz. افتح إعدادات، احصل على مفتاح Gemini مجاني من Google AI Studio، حطه هنا، وبعدين اضغط اختبر الاتصال.', true);
    return;
  }
  state.gemKey = key;
  const r = await geminiCall(key, 'قل "مرحبًا يا Moaz" في كلمة واحدة.', modelList());
  if (!r.ok) {
    out.className = 'conn-box bad-bg';
    out.textContent = '✗ ' + explainFailure(r) + '\nالمحاولات: ' + r.tried.join(' | ');
    state.activeModel = '';
    agentStatus(); save();
    speak('اتصال Gemini فشل يا Moaz. ' + explainFailure(r), true);
    return;
  }
  state.activeModel = r.model;
  out.className = 'conn-box ok-bg';
  out.textContent = `✓ متصل يا Moaz — الموديل: ${r.model} (مجاني، بدون بطاقة). النموذج رد: "${r.text.slice(0, 80)}"`;
  agentStatus(); save();
  toast('Gemini اتصل بنجاح يا Moaz ✓');
  speak(`تم يا Moaz. الوكيل شغال على ${r.model} مجانًا بدون بطاقة. اتكلم معايا براحتك.`, true);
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

async function askAgent(userText){
  pushChat('user', userText);
  const lower = userText.toLowerCase();

  // deterministic intents — always work, no key, no network
  if (lower.includes('approve') || lower.includes('اقبل') || lower.includes('تطبيق')) { approveLoop(); return; }
  if (lower.includes('where') || lower.includes('اقف') || lower.includes('موقف') || lower.includes('ان قف')) {
    const t = whereIStand(); pushChat('agent', t); speak(t, true); return;
  }
  if (lower.includes('next') || lower.includes('الخطوة') || lower.includes('ايه اعمل') || lower.includes('الجاي')) {
    const t = nextStep(); pushChat('agent', t); speak(t, true); return;
  }
  if (lower.includes('brief') || lower.includes('ملخص') || lower.includes('بريف')) {
    const t = dailyBrief(); pushChat('agent', t); speak(t, true); return;
  }
  if (lower.includes('market') || lower.includes('سوق') || lower.includes('اقتصاد') || lower.includes('تضخم') || lower.includes('2027')) {
    const t = marketContext(); pushChat('agent', t); speak(t, true); return;
  }
  if (lower.includes('plan') || lower.includes('الخطة') || lower.includes('اسمع الخطة')) {
    const t = fullPlan(); pushChat('agent', t); speak(t, true); return;
  }

  state.lastReport = { time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), src: 'محادثة صوتية', sum: userText.slice(0, 120) };
  save();

  // real LLM answer if key present
  const reply = await geminiAsk(userText);
  if (reply) { pushChat('agent', reply); speak(reply, true); return; }

  // visible fallback (no key or API failure)
  if (state.gemKey) {
    pushChat('agent', '⚠️ ' + (geminiAsk.lastError || 'Gemini ما ردش يا Moaz') + ' — هجاوبك دلوقتي بالنوايا الجاهزة (شغالة بدون إنترنت).', true);
  }
  let local;
  if (lower.includes('lead') || lower.includes('عميل') || lower.includes('فلوس') || lower.includes('money')) {
    const A = state.leads.filter(l => l.tier === 'A');
    local = `راقب تلات حاجات يا Moaz: أولًا سرعة رد واتساب على ${KB.phone} — انت دلوقتي في ${state.campaign.replyMin} دقيقة ودي لازم تبقى أقل من 5. تانيًا عملاء A الساخنين زي ${A.map(a => a.name).join('، ') || 'لا حد لسه'}. التالت: تجاهل تعليقات "تفاصيل". اتصل بعملاء A دلوقتي.`;
  } else if (lower.includes('r5') || lower.includes('compound') || lower.includes('hyde')) {
    local = `بنبدأ بـ R5 Villas يا Moaz عشان عندها مقدم واضح 2.5 مليون، خطة 12 سنة، واستلام فوري. خليك على R5 لحد ما 3 أيام مستقرة تعدي.`;
  } else {
    const ev = evaluate();
    local = `${ev.title}. ${ev.why} النقد الذاتي: ${ev.crit} قول "اقبل" أو اضغط اقبل وتطبق يا Moaz.`;
  }
  pushChat('agent', local); speak(local, true);
}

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
  speak(`تم التوثيق يا Moaz. ${ev.act}. حلقة التقييم الجاية رقم ${state.campaign.loopCycle} جاهزة.`, true);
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
function actSearch(){
  const out = document.getElementById('actOut');
  const q = document.getElementById('actIn').value.trim() || prompt('اكتب موضوع البحث يا Moaz (مثال: أسعار فيلات R5 دلوقتي):');
  if (!q) return;
  const url = 'https://www.google.com/search?q=' + encodeURIComponent(q);
  out.innerHTML = `🔍 بحث على الويب: <b>${escapeHtml(q)}</b><br><a href="${url}" target="_blank" rel="noopener">فتح النتائج في نافذة جديدة</a> — هقرألك الملخص لو Gemini متصل.`;
  speak(`فتح بحث على: ${q}. لو عايز ملخص صوتي يا Moaz، اربط مفتاح Gemini من الإعدادات.`, true);
  geminiAsk('اكتب ملخص قصير (60 كلمة بالعربي المصري) لما تعرفه عن: ' + q + '. لو محتاج تحقق يدوي قولي كده.').then(t => {
    if (t) { out.innerHTML += `<br><br>📝 ملخص: ${escapeHtml(t)}`; speak(t, true); }
    else out.innerHTML += '<br><br><span class="warn">⚠️ مفيش نت — راجع مفتاح Gemini من الإعدادات يا Moaz.</span>';
  });
}

function actFile(){
  const out = document.getElementById('actOut');
  const kind = prompt('اختار نوع الملف يا Moaz: 1) Excel (CSV) لعملائك  2) تقرير نصي  3) JSON نسخة:');
  if (!kind) return;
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
  speak(`اتحفظ الملف بنجاح يا Moaz: ${name}`, true);
}

function actWa(){
  const out = document.getElementById('actOut');
  const lead = state.leads[state.leads.length - 1];
  const target = lead ? (lead.compound || 'R5 Villas') : 'R5 Villas';
  const msg = prompt(`جهّز رسالة واتساب يا Moaz لـ: ${lead ? lead.name : 'عميل جديد'}`, `مرحبًا، من ${KB.brand} بخصوص ${target}. جاهز نحجز معاينة؟`);
  if (!msg) return;
  out.innerHTML = `💬 رسالة جاهزة: <br><b>${escapeHtml(msg)}</b><br><a style="color:var(--green);font-weight:800" href="${waUrl(lead ? lead.phone : KB.phone, lead ? lead.name : '', target)}" target="_blank" rel="noopener">فتح واتساب بالرسالة</a>`;
  speak('جهّزت رسالة واتساب يا Moaz. اضغط على اللينك عشان تفتح واتساب بالرسالة الجاهزة.', true);
}

function actReport(){
  const t = dailyBrief();
  document.getElementById('actOut').innerHTML = '📊 التقرير الصوتي اتعمل يا Moaz. هتسمعه دلوقتي.';
  speak(t, true);
  pushChat('agent', t);
}

/* ---------- pin / vault ---------- */
async function setPin(){
  const pin = document.getElementById('pinIn').value.trim();
  if (!/^\d{4}$/.test(pin)) { toast('اكتب 4 أرقام بالظبط يا Moaz'); return; }
  activePin = pin; document.getElementById('pinIn').value = '';
  await save(); toast('🔐 قُفلت الخزنة'); speak('تم قفل الخزنة برقم سري 4 أرقام يا Moaz.');
}
async function unlock(){
  const pin = document.getElementById('unlockPin').value.trim();
  const env = JSON.parse(localStorage.getItem(ESK) || 'null');
  if (!env) { hidePin(); state = defaultState(); load(); renderAll(); return; }
  try {
    const key = await deriveKey(pin, b64d(env.salt));
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(env.iv) }, key, b64d(env.ct));
    state = JSON.parse(new TextDecoder().decode(pt));
    activePin = pin;
    hidePin(); renderAll(); speak('تم فك الخزنة. أهلاً بعودتك يا Moaz.', true);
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
  const note = document.getElementById('voiceNote');
  if (state.voiceLang === 'ar-EG' && !browserHasArabicVoice()) {
    note.textContent = '⚠️ المتصفح ده مفيش فيه صوت عربي — هيفضل الوكيل بيتكلم بالعربي عبر Google (محتاج إنترنت). لو عايز صوت الجهاز، شغل متصفح Chrome/Edge على ويندوز 10+ أو iOS 17+.';
  } else {
    note.textContent = state.ttsEngine === 'google' ? 'الصوت العربي عبر Google Translate — واضح ومجاني.' : 'الصوت العربي من جهازك — مفيش إنترنت محتاج.';
  }
}

function renderAll(){ applyA11y(); agentStatus(); renderChat(); renderPulse(); renderLeads(); }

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
    if (t === 'dim') { document.getElementById('dim').classList.remove('hidden'); speak('وضع الإغماض اتفتح يا Moaz. عينيك مرتاحين. اضغط الدائرة عشان تكلم.', true); return; }
    document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === 'tab-' + t));
    document.querySelectorAll('nav.bottom button').forEach(x => x.classList.toggle('on', x.dataset.tab === t));
    if (state.autoNarrate) {
      if (t === 'pulse') speak('نبض حملة Moaz. ' + dailyBrief());
      if (t === 'leads') speak(`فرز عملاء Moaz. ${state.leads.length} عميل محجوز على ${KB.phone}.`);
      if (t === 'settings') speak('الإعدادات يا Moaz. هنا تربط الوكيل بالذكاء الاصطناعي، تختار الصوت العربي، وتعمل المهام.');
    }
  });
});

on('orb', 'click', startMic);
on('dimOrb', 'click', startMic);
on('qStand', 'click', () => { const t = whereIStand(); pushChat('agent', t); speak(t, true); });
on('qNext', 'click', () => { const t = nextStep(); pushChat('agent', t); speak(t, true); });
on('qBrief', 'click', () => { const t = dailyBrief(); pushChat('agent', t); speak(t, true); });
on('qPlan', 'click', () => { const t = fullPlan(); pushChat('agent', t); speak(t, true); });
on('qMarket', 'click', () => { const t = marketContext(); pushChat('agent', t); speak(t, true); });
on('qLeads', 'click', () => {
  const hot = state.leads.filter(l => l.tier === 'A');
  const t = hot.length
    ? `عندك ${hot.length} عميل ساخن جاهز يا Moaz: ${hot.map(h => h.name + ' في ' + h.compound).join('، ')}. اتصل فيهم النهاردة قبل ما يروحوا لمنافس.`
    : 'مفيش عملاء A ساخنين لسه يا Moaz. ركز على تحويل B لأول وأحسن ريل موقع ر5.';
  pushChat('agent', t); speak(t, true);
});
on('replay', 'click', () => { const last = [...state.chat].reverse().find(m => m.role === 'agent'); if (last) speak(last.text, true); });

on('chatForm', 'submit', e => {
  e.preventDefault();
  const v = document.getElementById('chatIn').value.trim();
  if (!v) return;
  document.getElementById('chatIn').value = '';
  askAgent(v);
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
on('vLang', 'change', e => { state.voiceLang = e.target.value; save(); applyA11y(); speak(e.target.value === 'ar-EG' ? 'تم تفعيل الصوت بالعربي المصري يا Moaz.' : 'تم التبديل للإنقليزي يا Moaz.', true); });
on('rateR', 'input', e => { state.voiceRate = Number(e.target.value); document.getElementById('rateV').textContent = e.target.value; save(); });
on('pitchR', 'input', e => { state.voicePitch = Number(e.target.value); document.getElementById('pitchV').textContent = e.target.value; save(); });
on('testVoice', 'click', () => {
  const s = state.voiceLang === 'ar-EG'
    ? 'أهلًا يا Moaz. أنا Moaz Voice، هساعدك حملة Nile Real Estate خطوة بخطوة وعينك مرتاحة. لو سمعتني بالعربي، تمام.'
    : 'Hello Moaz. I am Moaz Voice, your campaign mentor. Your eyes can rest.';
  speak(s, true);
});

/* actions */
on('actSearch', 'click', actSearch);
on('actFile', 'click', actFile);
on('actWa', 'click', actWa);
on('actReport', 'click', actReport);
on('actGo', 'click', () => { const v = document.getElementById('actIn').value.trim(); if (v) askAgent(v); });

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
on('spKpi', 'click', () => speak(dailyBrief(), true));
on('savePulse', 'click', () => {
  state.campaign.spentToday = Math.max(0, Number(document.getElementById('inSpend').value) || 0);
  state.campaign.replyMin = Math.max(0, Number(document.getElementById('inReply').value) || 0);
  state.campaign.loopCycle++;
  save(); renderPulse();
  speak(`تم التحديث يا Moaz. صرف ${state.campaign.spentToday} جنيه، رد ${state.campaign.replyMin} دقيقة. التوصية: ${evaluate().title}`, true);
});
on('reeval', 'click', () => {
  save(); renderPulse();
  const ev = evaluate();
  speak(`إعادة التقييم يا Moaz. ${ev.title}. ${ev.act}`, true);
});
on('approve', 'click', approveLoop);
on('reject', 'click', () => {
  state.decisions.push({ date: new Date().toISOString().slice(0, 10), cycle: state.campaign.loopCycle, text: 'رفضت توصية الوكيل', applied: 'الحالة بقيت زي ما هي', conf: 100 });
  save(); renderPulse();
  speak('فهمتك يا Moaz. انت المسؤول. مفيش تغيير اتطبع.', true);
});

/* leads */
on('spLeads', 'click', () => {
  const hot = state.leads.filter(l => l.tier === 'A');
  speak(hot.length ? `عندك ${hot.length} عميل ساخن يا Moaz: ${hot.map(h => h.name + ' في ' + h.compound).join('، ')}.` : 'لا في عملاء ساخنين لسه يا Moaz.', true);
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
  speak(tier === 'A' ? `سجلت عميل ساخن يا Moaz: ${n} في ${comp}. اضغط واتساب دلوقتي.` : `سجلت عميل يا Moaz: ${n} بمستوى ${tier}.`, true);
});
on('leadList', 'click', e => {
  const b = e.target.closest('.spLead'); if (!b) return;
  const l = state.leads.find(x => x.id === b.dataset.id);
  if (l) speak(`${l.name}، مستوى ${l.tier}، ${l.compound}. ${l.note}.`, true);
});

/* a11y */
on('btnXl', 'click', () => { state.xl = !state.xl; save(); applyA11y(); });
on('btnSpeak', 'click', () => {
  state.autoNarrate = !state.autoNarrate; save(); applyA11y();
  if (!state.autoNarrate) try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
});
on('btnDim', 'click', () => {
  document.getElementById('dim').classList.remove('hidden');
  speak('وضع الإغماض اتفتح يا Moaz. عينيك مرتاحين. اضغط الدائرة عشان تكلم.', true);
});
on('exitDim', 'click', () => document.getElementById('dim').classList.add('hidden'));
on('dimBrief', 'click', () => speak(dailyBrief(), true));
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
    toast(msg); speak(msg, true);
  };
  r.readAsText(f);
});

/* ---------- boot ---------- */
(function boot(){
  if (localStorage.getItem(ESK)) { showPin(); return; }
  load(); renderAll();
  // first-run welcome (only if no saved state)
  if (!localStorage.getItem(LSK)) {
    speak('مرحبًا يا Moaz. أنا Moaz Voice، وكيلك الصوتي. اتكلم معي أو ابدأ بضغط "أين أقف دلوقتي".', true);
  }
})();
