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
const patched = code + '\n;globalThis.__nv = { KB, evaluate, whereIStand, dailyBrief, nextStep, fullPlan, marketContext, parseMetaCsv, waUrl, state, defaultState, PLAN_PHASES };\n';
(0, eval)(patched);
const nv = globalThis.__nv;

let passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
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

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
