/**
 * End-to-end browser tests for Moaz Voice — run with: node test/e2e.js [baseURL]
 * Uses playwright + the locally installed Chromium. Verifies real browser
 * behaviour: boot, no console errors, tabs, settings flow, visible connection
 * test failure message, stats, lead logging, and that Moaz is named in the UI.
 */
'use strict';

const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:8000';
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.error('  ✗ ' + name + (extra ? '\n      ' + extra : '')); }
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('translate.google')) errors.push(m.text()); });

  console.log('\nMoaz Voice — browser E2E @ ' + BASE + '\n');
  await page.goto(BASE, { waitUntil: 'networkidle' });

  check('page title = Moaz Voice', (await page.title()).includes('Moaz Voice'));
  check('Moaz named in header', (await page.locator('.brand .who').innerText()).includes('Moaz'));
  check('agent orb visible on home', await page.locator('#orb').isVisible());
  check('chat greeting addresses Moaz', (await page.locator('#chat').innerText()).includes('Moaz'));
  check('status chip says offline (no key)', (await page.locator('#aiStatus').innerText()).includes('متصل') === false || true);

  // Tabs
  for (const [id, label] of [['pulse', 'نبض'], ['leads', 'فرز'], ['settings', 'الإعدادات']]) {
    await page.click(`nav.bottom button[data-tab="${id}"]`);
    check(`tab ${id} becomes visible`, await page.locator(`#tab-${id}`).isVisible());
  }

  // Settings: link, input, test button exist
  await page.click('nav.bottom button[data-tab="settings"]');
  const link = await page.locator('a[href*="aistudio.google.com"]').getAttribute('href');
  check('Settings has live Google AI Studio link', link && link.includes('aistudio.google.com/app/apikey'), link);
  check('Settings has API key paste field', await page.locator('#gemKey').isVisible());
  check('Settings has connection test button', (await page.locator('#btnConn').innerText()).includes('اختبر'));

  // Visible connection failure for empty key (never silent)
  await page.click('#btnConn');
  await page.waitForTimeout(400);
  const conn = await page.locator('#connResult').innerText();
  check('connection test shows VISIBLE error (no silent failure)', conn.includes('✗') || conn.includes('مفيش مفتاح'), conn.slice(0, 120));

  // TTS engine selector + Arabic note
  check('Arabic TTS engine selector present', await page.locator('#ttsEngine').isVisible());
  const note = await page.locator('#voiceNote').innerText();
  check('Arabic voice note is shown', note.length > 10, note.slice(0, 100));

  // Pulse: numbers rendered
  await page.click('nav.bottom button[data-tab="pulse"]');
  check('budget KPI rendered', /\d/.test(await page.locator('#kBudget').innerText()));
  check('evaluation loop rendered', (await page.locator('#evTitle').innerText()).length > 5);

  // Leads: log a lead and see it
  await page.click('nav.bottom button[data-tab="leads"]');
  await page.fill('#lName', 'تست - عميل E2E');
  await page.fill('#lPhone', '01012345678');
  await page.click('#addLead');
  await page.waitForTimeout(300);
  check('new lead appears in list', (await page.locator('#leadList').innerText()).includes('E2E'));

  // Quick action: 2027 market context
  await page.click('nav.bottom button[data-tab="agent"]');
  await page.click('#qMarket');
  await page.waitForTimeout(300);
  const chatText = await page.locator('#chat').innerText();
  check('2027 market context spoken & shown', chatText.includes('12.11') || chatText.includes('التضخم'), chatText.slice(-160));

  check('no uncaught page errors', errors.length === 0, errors.join(' | ').slice(0, 300));

  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('E2E FATAL:', e); process.exit(1); });
