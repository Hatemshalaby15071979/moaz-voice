// @ts-check
/**
 * Test suite for Moaz Voice — run with: node test/run-tests.js
 * Pure-logic tests: evaluation brain, CSV parser, WhatsApp URL, briefs.
 * No DOM needed.
 */
'use strict';

const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');

// Load app.js in a browser-like sandbox
const code = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const store = {};
global.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
const mk = () => ({
  textContent: '', value: '', style: {}, dataset: {},
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  addEventListener() {}, appendChild() {}, innerHTML: '', scrollTop: 0,
});
global.document = { documentElement: mk(), getElementById: () => mk(), querySelectorAll: () => [], createElement: () => mk() };
global.window = { addEventListener() {} };
global.fetch = () => Promise.reject(new Error('no network in test'));
global.location = { origin: 'http://localhost', href: 'http://localhost/' };
global.speechSynthesis = { cancel() {}, getVoices: () => [], speak() {} };
// navigator is a read-only global in Node 24+; skip if already present
try { Object.defineProperty(global, 'navigator', { value: {}, configurable: true }); } catch (e) { /* ignore */ }
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;
// crypto is already a global in Node 18+ with webcrypto; only define if missing
try { if (!globalThis.crypto) Object.defineProperty(global, 'crypto', { value: require('node:crypto').webcrypto, configurable: true }); } catch (e) { /* ignore */ }
global.confirm = () => true;
global.prompt = () => null;
global.addEventListener = () => {};

// expose internals for tests
const patched = code + '\n;globalThis.__nv = { KB, evaluate, whereIStand, dailyBrief, nextStep, fullPlan, marketContext, parseMetaCsv, waUrl, state, defaultState, PLAN_PHASES, FREE_MODELS, geminiCall, explainFailure, parseTaskCommand, handleTaskCommand, renderTasks, fileKindFromInput, micDeviceOptions, pickDefaultMic, micLevelPct, micLabelsLocked, micErrorKind, isIOSPlatform, micMobileGuidance };\n';
(0, eval)(patched);
const nv = globalThis.__nv;

let passed = 0, failed = 0;
const asyncTests = [];
function t(name, fn) {
  try { const r = fn(); if (r && typeof r.then === 'function') asyncTests.push([name, fn]); else { passed++; console.log('  ✓ ' + name); } }
  catch (e) { failed++; console.error('  ✗ ' + name + '\n      ' + e.message); }
}

console.log('\nMoaz Voice — test suite\n');

t('evaluate(): SLA breach pauses scaling', () => {
  nv.state.campaign.replyMin = 20; nv.state.leads = [];
  const ev = nv.evaluate();
  assert.strictEqual(ev.patch.status, 'SLA_FIX_REQUIRED');
});

t('evaluate(): 2 hot + low CPL scales +20%', () => {
  nv.state.campaign = { dailyBudget: 1500, spentToday: 300, replyMin: 3 };
  nv.state.leads = [
    { id: 'a', tier: 'A' }, { id: 'b', tier: 'A' },
  ];
  const ev = nv.evaluate();
  assert.strictEqual(ev.patch.status, 'SCALING');
  assert.strictEqual(ev.patch.dailyBudget, 1800);
});

t('evaluate(): default holds + creative', () => {
  nv.state.campaign = { dailyBudget: 1500, spentToday: 200, replyMin: 4 };
  nv.state.leads = [{ id: 'a', tier: 'A' }];
  const ev = nv.evaluate();
  assert.strictEqual(ev.patch.status, 'TESTING_CREATIVE');
});

t('parseMetaCsv(): sums spend/results, picks top ad', () => {
  const p = nv.parseMetaCsv('Spend,Results,Ad Name\n100,2,AdA\n50,1,AdB\n200,0,AdC');
  assert.strictEqual(p.spend, 350);
  assert.strictEqual(p.results, 3);
  assert.strictEqual(p.top, 'AdA'); // 100/2=50 < 50/1=50? tie -> first; AdB is 50; AdC has 0 results
});

t('parseMetaCsv(): returns null on bad input', () => {
  assert.strictEqual(nv.parseMetaCsv(''), null);
  assert.strictEqual(nv.parseMetaCsv('only,header'), null);
});

t('waUrl(): normalizes Egyptian mobile to +20', () => {
  assert.strictEqual(nv.waUrl('01015470360', '', 'R5').startsWith('https://wa.me/201015470360?text='), true);
});

t('dailyBrief(): addresses Moaz by name', () => {
  nv.state.campaign = { dailyBudget: 1500, spentToday: 100, replyMin: 4 };
  nv.state.leads = [{ id: 'a', tier: 'A' }];
  assert.match(nv.dailyBrief(), /Moaz/);
});

t('nextStep(): pulls first open plan item', () => {
  const s = nv.nextStep();
  assert.match(s, /مرحلة 0/);
});

t('fullPlan(): 6 chapters including 2027 market context', () => {
  const p = nv.fullPlan();
  assert.match(p, /الباب 6/);
  assert.match(p, /2027/);
});

t('marketContext(): addresses Moaz + cites inflation & CD rate', () => {
  const m = nv.marketContext();
  assert.match(m, /Moaz/);
  assert.match(m, /12\.11/);
  assert.match(m, /18\.75/);
});


// ---- task command (personal + learning) tests ----
t('parseTaskCommand(): add personal task', () => {
  const c = nv.parseTaskCommand('أضف مهمة اشتراك من السنة');
  assert.strictEqual(c.type, 'add');
  assert.strictEqual(c.task.kind, 'personal');
  assert.match(c.task.text, /اشتراك/);
});

t('parseTaskCommand(): "تعلم عن X" is a learning task', () => {
  const c = nv.parseTaskCommand('تعلم عن الذكاة الاصطاناة');
  assert.strictEqual(c.type, 'add');
  assert.strictEqual(c.task.kind, 'learning');
  assert.match(c.task.text, /الذكاة/);
});

t('parseTaskCommand(): learning task via "أضف مهمة تعلم عن ..."', () => {
  const c = nv.parseTaskCommand('أضف مهمة تعلم عن الذكاء الاصطناعي');
  assert.strictEqual(c.type, 'add');
  assert.strictEqual(c.task.kind, 'learning');
  assert.match(c.task.text, /الذكاء/);
});

t('parseTaskCommand(): complete command', () => {
  assert.deepStrictEqual(nv.parseTaskCommand('أكّل المهمة الأولى'), { type: 'complete' });
  assert.deepStrictEqual(nv.parseTaskCommand('أنهي المهمة'), { type: 'complete' });
});

t('parseTaskCommand(): list command', () => {
  assert.deepStrictEqual(nv.parseTaskCommand('اعرض المهام'), { type: 'list' });
  assert.deepStrictEqual(nv.parseTaskCommand('كم المهام'), { type: 'list' });
});

t('handleTaskCommand(): add task stores it', () => {
  nv.state.tasks = [];
  const ok = nv.handleTaskCommand('أضف مهمة اشتراك من السنة');
  assert.ok(ok);
  assert.strictEqual(nv.state.tasks.length, 1);
  assert.strictEqual(nv.state.tasks[0].kind, 'personal');
  assert.match(nv.state.tasks[0].text, /اشتراك/);
});

t('handleTaskCommand(): complete first open task', () => {
  nv.state.tasks = [{ id: 't1', text: 'مهمة واحدة', kind: 'personal', done: false }];
  const ok = nv.handleTaskCommand('أكّل المهمة');
  assert.ok(ok);
  assert.strictEqual(nv.state.tasks[0].done, true);
});

t('handleTaskCommand(): list reports counts', () => {
  nv.state.tasks = [
    { id: 't1', text: 'مهمة واحدة', kind: 'personal', done: false },
    { id: 't2', text: 'مهمة مكتملة', kind: 'personal', done: true },
  ];
  const ok = nv.handleTaskCommand('اعرض المهام');
  assert.ok(ok);
  assert.match(ok && nv.state.chat[nv.state.chat.length-1] ? nv.state.chat[nv.state.chat.length-1].text : '', /1 مهمة مفتوحة و1 مكتملة/);
});

t('fileKindFromInput(): detects csv / report / json from text', () => {
  assert.strictEqual(nv.fileKindFromInput('أنشئ ملف CSV'), '1');
  assert.strictEqual(nv.fileKindFromInput('عمل ملف تقرير'), '2');
  assert.strictEqual(nv.fileKindFromInput('أنشئ نسخة JSON'), '3');
  assert.strictEqual(nv.fileKindFromInput('أنشئ ملف'), null);
});

// ---- mic auto-detection pure-helper tests ----
t('micDeviceOptions(): always offers a system-default option + one per input', () => {
  const devices = [
    { kind: 'audiooutput', deviceId: 'out0', label: 'Speakers' },
    { kind: 'audioinput', deviceId: 'micA', label: 'Laptop Mic' },
    { kind: 'audioinput', deviceId: 'micB', label: '' },
  ];
  const opts = nv.micDeviceOptions(devices);
  assert.ok(opts.some(o => o.value === 'default'));
  assert.strictEqual(opts.length, 3); // 1 default + 2 inputs
  assert.ok(opts.some(o => o.value === 'micA' && /Laptop Mic/.test(o.label)));
});

t('micDeviceOptions(): no inputs -> only the default option', () => {
  const opts = nv.micDeviceOptions([{ kind: 'videoinput', deviceId: 'cam', label: 'Cam' }]);
  assert.strictEqual(opts.length, 1);
  assert.strictEqual(opts[0].value, 'default');
});

t('pickDefaultMic(): prefers deviceId=default, else first input, else null', () => {
  assert.strictEqual(nv.pickDefaultMic([]), null);
  assert.strictEqual(nv.pickDefaultMic([{ kind: 'audioinput', deviceId: 'x' }]).deviceId, 'x');
  const tagged = [{ kind: 'audioinput', deviceId: 'a' }, { kind: 'audioinput', deviceId: 'default' }];
  assert.strictEqual(nv.pickDefaultMic(tagged).deviceId, 'default');
});

t('state.mic defaults to system default (auto)', () => {
  assert.strictEqual(nv.defaultState().mic.deviceId, 'default');
  assert.strictEqual(nv.defaultState().mic.auto, true);
});

t('micLevelPct(): silent=0, loud clamps to 100, empty=0', () => {
  assert.strictEqual(nv.micLevelPct(new Uint8Array(1024).fill(128)), 0); // silent
  assert.strictEqual(nv.micLevelPct(new Uint8Array(1024).fill(0)), 100); // max negative
  assert.strictEqual(nv.micLevelPct(new Uint8Array(1024).fill(255)), 100); // max positive
  assert.strictEqual(nv.micLevelPct(null), 0);
});

t('micLabelsLocked(): true while the browser hides device labels', () => {
  assert.strictEqual(nv.micLabelsLocked([{ kind: 'audioinput', deviceId: 'a', label: '' }]), true);
  assert.strictEqual(nv.micLabelsLocked([{ kind: 'audioinput', deviceId: 'a', label: '   ' }]), true);
  assert.strictEqual(nv.micLabelsLocked([{ kind: 'audioinput', deviceId: 'a', label: 'Laptop Mic' }]), false);
  assert.strictEqual(nv.micLabelsLocked([]), false); // no inputs -> nothing is locked
  assert.strictEqual(nv.micLabelsLocked([{ kind: 'videoinput', label: '' }]), false);
});

t('micErrorKind(): classifies getUserMedia rejections', () => {
  assert.strictEqual(nv.micErrorKind({ name: 'NotAllowedError' }), 'denied');
  assert.strictEqual(nv.micErrorKind({ name: 'SecurityError' }), 'denied');
  assert.strictEqual(nv.micErrorKind({ name: 'NotFoundError' }), 'no-device');
  assert.strictEqual(nv.micErrorKind({ name: 'NotReadableError' }), 'in-use');
  assert.strictEqual(nv.micErrorKind({ name: 'OverconstrainedError' }), 'unavailable');
  assert.strictEqual(nv.micErrorKind({ name: 'WhateverError' }), 'unknown');
  assert.strictEqual(nv.micErrorKind(null), 'unknown');
});

t('isIOSPlatform(): detects iPhone/iPad UAs', () => {
  assert.strictEqual(nv.isIOSPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 'iPhone'), true);
  assert.strictEqual(nv.isIOSPlatform('Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)', 'iPad'), true);
  assert.strictEqual(nv.isIOSPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32'), false);
  assert.strictEqual(nv.isIOSPlatform('Mozilla/5.0 (X11; Linux x86_64)', 'Linux x86_64'), false);
});

t('micMobileGuidance(): iOS gets a note, desktop gets none', () => {
  assert.match(nv.micMobileGuidance('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 'iPhone'), /iPhone\/iPad/);
  assert.strictEqual(nv.micMobileGuidance('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32'), '');
});

// ---- Gemini free-tier model fallback tests ----
t('FREE_MODELS: no deprecated gemini-2.5-flash', () => {
  assert.ok(nv.FREE_MODELS.length >= 2);
  assert.ok(!nv.FREE_MODELS.some(m => m.includes('2.5-flash')));
});

t('geminiCall(): falls back after 404 to a working free model', async () => {
  const orig = global.fetch;
  let n = 0;
  global.fetch = () => {
    n++;
    if (n === 1) return Promise.resolve({ ok: false, status: 404, text: () => Promise.resolve('{"error":{"message":"model no longer available"}}') });
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ candidates: [{ content: { parts: [{ text: 'متصل يا Moaz' }] } }] }) });
  };
  try {
    const r = await nv.geminiCall('AIzaFAKE', 'test', ['gemini-2.5-flash', nv.FREE_MODELS[0]]);
    assert.strictEqual(r.ok, true);
    assert.strictEqual(r.model, nv.FREE_MODELS[0]);
    assert.strictEqual(r.text, 'متصل يا Moaz');
    assert.ok(r.tried[0].includes('404'));
  } finally { global.fetch = orig; }
});

t('geminiCall(): all models 404 -> ok:false, no silent success', async () => {
  const orig = global.fetch;
  global.fetch = () => Promise.resolve({ ok: false, status: 404, text: () => Promise.resolve('{"error":{"message":"gone"}}') });
  try {
    const r = await nv.geminiCall('AIzaFAKE', 'test', nv.FREE_MODELS);
    assert.strictEqual(r.ok, false);
    assert.strictEqual(r.tried.length, nv.FREE_MODELS.length);
  } finally { global.fetch = orig; }
});

t('geminiCall(): 403 key failure stops immediately', async () => {
  const orig = global.fetch;
  let calls = 0;
  global.fetch = () => { calls++; return Promise.resolve({ ok: false, status: 403, text: () => Promise.resolve('bad key') }); };
  try {
    const r = await nv.geminiCall('BADKEY', 'test', nv.FREE_MODELS);
    assert.strictEqual(r.ok, false);
    assert.strictEqual(r.status, 403);
    assert.strictEqual(calls, 1);
  } finally { global.fetch = orig; }
});

t('explainFailure(): 429 tells Moaz free limit, no card needed', () => {
  const m = nv.explainFailure({ status: 429 });
  assert.match(m, /مجاني/);
  assert.match(m, /بطاقة/);
});

(async () => {
  for (const [name, fn] of asyncTests) {
    try { await fn(); passed++; console.log('  ✓ ' + name); }
    catch (e) { failed++; console.error('  ✗ ' + name + '\n      ' + e.message); }
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
