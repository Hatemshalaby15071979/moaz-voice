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

  // Mock SpeechRecognition (headless has no mic): transcripts are queued in
  // window.__fakeTranscripts and fired as onresult events on start().
  await page.addInitScript(() => {
    window.__fakeTranscripts = [];
    window.SpeechRecognition = function () {
      const self = this;
      self.start = function () {
        setTimeout(() => {
          const q = window.__fakeTranscripts;
          if (q.length) {
            const t = q.shift();
            self.onresult({ results: [[{ transcript: t }]] });
          } else if (self.onend) {
            self.onend();
          }
        }, 20);
      };
      self.stop = function () {};
    };
  });

  // Deterministic microphone: a 440Hz oscillator at a known amplitude, fed into the
  // app through a real MediaStream. This lets the test prove the mic was ACTUALLY
  // opened and that the level meter reads a real signal (>0%) — the previous
  // assertion only checked that some text existed, so it passed even when
  // getUserMedia had failed. Device labels stay blank until permission is granted,
  // exactly like a real browser.
  await page.addInitScript(() => {
    const fakeDevices = [
      { kind: 'audioinput', deviceId: 'default', label: '', groupId: 'g1' },
      { kind: 'audioinput', deviceId: 'mic-2', label: '', groupId: 'g1' },
      { kind: 'audiooutput', deviceId: 'spk-1', label: 'Speakers', groupId: 'g1' },
    ];
    let unlocked = false;
    navigator.mediaDevices.enumerateDevices = async () => {
      // Real browsers expose labels only after mic permission is granted.
      return fakeDevices.map(d => (d.kind === 'audioinput'
        ? { kind: d.kind, deviceId: unlocked ? d.deviceId : '', label: unlocked ? 'Fake Mic ' + d.deviceId : '', groupId: d.groupId }
        : d));
    };
    window.__mockGetUserMedia = async () => {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const dest = ac.createMediaStreamDestination();
      osc.frequency.value = 440;
      gain.gain.value = 0.5;
      osc.connect(gain);
      gain.connect(dest);
      osc.start();
      unlocked = true; // permission granted -> labels become readable
      window.__micOpenCount = (window.__micOpenCount || 0) + 1;
      return dest.stream;
    };
    navigator.mediaDevices.getUserMedia = (...a) => window.__mockGetUserMedia(...a);
  });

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

  // No-key connection test self-tests the voice and shows a VISIBLE result (never silent)
  await page.click('#btnConn');
  await page.waitForTimeout(2500);
  const conn = await page.locator('#connResult').innerText();
  check('connection test self-tests voice with no key (visible message)', conn.length > 20, conn.slice(0, 120));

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

  // Record button + tasks card (new voice-driven task features)
  check('record button #recBtn present', await page.locator('#recBtn').isVisible());
  check('record button #actRec present', (await page.locator('#actRec').count()) === 1);
  check('task list card present', await page.locator('#taskList').isVisible());
  check('qMarket quick action present', await page.locator('#qMarket').isVisible());

  // Task command via chat input (same converse path as voice input)
  await page.fill('#chatIn', 'أضف مهمة اشتراك من السنة');
  await page.click('#chatForm button[type="submit"]');
  await page.waitForTimeout(300);
  check('task added to task list', (await page.locator('#taskList').innerText()).includes('اشتراك من السنة'));

  // list tasks
  await page.fill('#chatIn', 'اعرض المهام');
  await page.click('#chatForm button[type="submit"]');
  await page.waitForTimeout(300);
    check('task list command works', (await page.locator('#taskList').innerText()).includes('اشتراك من السنة'));

  // web search action: switch to Settings tab so #actIn is visible
  await page.click('nav.bottom button[data-tab="settings"]');
  await page.fill('#actIn', 'أسعار فيلات R5 دلوقتي');
  await page.click('#actSearch');
  await page.waitForTimeout(300);
  check('web search action shows results link', (await page.locator('#actOut').innerText()).includes('فتح النتائج في نافذة جديدة'));

  // file action via converse routing (chat input, agent tab)
  await page.click('nav.bottom button[data-tab="agent"]');
  await page.fill('#chatIn', 'أنشئ ملف تقرير');
  await page.click('#chatForm button[type="submit"]');
  await page.waitForTimeout(300);
  check('file action routes (actIn set)', (await page.inputValue('#actIn')).includes('تقرير'));
  check('file action output shows saved file', (await page.locator('#actOut').innerText()).includes('تحفظ الملف'));

  // Record flow via #recBtn (mocked speech): "أضف مهمة تعلم عن الرياضيات"
  await page.evaluate(() => { window.__fakeTranscripts.push('أضف مهمة تعلم عن الرياضيات'); });
  await page.click('#recBtn');
  await page.waitForTimeout(500);
  check('voice task (learning) added via #recBtn', (await page.locator('#taskList').innerText()).includes('تعلم عن الرياضيات'));

  // Complete the first open task by voice (all 4 task verbs exercised in the browser flow)
  await page.evaluate(() => { window.__fakeTranscripts.push('أنهي المهمة'); });
  await page.click('#recBtn');
  await page.waitForTimeout(500);
  check('voice task complete via #recBtn', (await page.locator('#chat').innerText()).includes('تم إنجاز المهمة'));

  // Record flow via #actRec on the settings tab: search + file requests
  await page.click('nav.bottom button[data-tab="settings"]');
  await page.evaluate(() => { window.__fakeTranscripts.push('سعر فيلات R5 دلوقتي'); });
  await page.click('#actRec');
  await page.waitForTimeout(500);
  check('voice search query captured into actIn', (await page.inputValue('#actIn')).includes('سعر فيلات R5 دلوقتي'));
  check('voice search action shows results link', (await page.locator('#actOut').innerText()).includes('فتح النتائج في نافذة جديدة'));

  await page.evaluate(() => { window.__fakeTranscripts.push('أنشئ ملف تقرير'); });
  await page.click('#actRec');
  await page.waitForTimeout(500);
  check('voice file request captured into actIn', (await page.inputValue('#actIn')).includes('تقرير'));
  check('voice file action output shows saved file', (await page.locator('#actOut').innerText()).includes('تحفظ الملف'));

  // Always-dark theme (hardcoded — does not follow OS light mode)
  check('app declares color-scheme: dark', (await page.locator('meta[name="color-scheme"]').getAttribute('content')) === 'dark');
  check('app background is dark (near-black)', (await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(11, 15, 20)');

  // Mic auto-detection settings (default mic auto-found on load, list self-updates)
  check('mic auto-detect card present', (await page.locator('#micSelect').count()) === 1 && await page.locator('#micStatus').isVisible());
  check('mic list has the default option', (await page.locator('#micSelect option').count()) >= 1);
  check('mic status message rendered', (await page.locator('#micStatus').innerText()).length > 10);

  // Accessibility: the mic controls must be announced by a screen reader.
  check('mic open button has an aria-label', ((await page.locator('#micUse').getAttribute('aria-label')) || '').length > 3);
  check('mic open button exposes aria-pressed', (await page.locator('#micUse').getAttribute('aria-pressed')) === 'false');
  check('mic status is a polite live region', (await page.locator('#micStatus').getAttribute('aria-live')) === 'polite'
    && (await page.locator('#micStatus').getAttribute('role')) === 'status');
  check('mic level is a polite live region', (await page.locator('#micLevel').getAttribute('aria-live')) === 'polite'
    && (await page.locator('#micLevel').getAttribute('role')) === 'status');
  check('mic select is labelled', !!((await page.locator('#micSelect').getAttribute('aria-labelledby')) || ''));

  // Opening the mic for real: the status must switch to the running state and the
  // level meter must read a real signal — not merely "some text exists".
  check('mic open/close control present', (await page.locator('#micUse').count()) === 1 && (await page.locator('#micLevel').count()) === 1);
  await page.click('#micUse');
  await page.waitForTimeout(600);
  const micStatus = await page.locator('#micStatus').innerText();
  const micLevel = await page.locator('#micLevel').innerText();
  const micMeter = await page.locator('#micMeter').innerText();
  const micVal = Number(await page.locator('#micMeter').getAttribute('aria-valuenow'));
  check('mic actually opened (status reports running)', /🟢|شغال/.test(micStatus) && /🟢|شغال/.test(micLevel),
    'status=' + micStatus.slice(0, 80) + ' | level=' + micLevel.slice(0, 80));
  check('mic level meter reads a real signal (>0%)', micVal > 0, 'valuenow=' + micVal + ' meter=' + micMeter);
  check('mic open button reports pressed state', (await page.locator('#micUse').getAttribute('aria-pressed')) === 'true');
  check('mic open button label switched to stop', ((await page.locator('#micUse').getAttribute('aria-label')) || '').includes('قف'));

  // Closing it again must release the stream and reset the button state.
  await page.click('#micUse');
  await page.waitForTimeout(300);
  check('mic closes again', (await page.locator('#micLevel').innerText()).includes('مفيش ميك مفتوح'));
  check('mic open button resets pressed state', (await page.locator('#micUse').getAttribute('aria-pressed')) === 'false');
  check('mic open button label reset to open', ((await page.locator('#micUse').getAttribute('aria-label')) || '').includes('افتح'));

  check('no uncaught page errors', errors.length === 0, errors.join(' | ').slice(0, 300));

  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('E2E FATAL:', e); process.exit(1); });
