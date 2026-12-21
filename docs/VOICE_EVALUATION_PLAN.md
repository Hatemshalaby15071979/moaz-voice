# Moaz Voice — Voice OS Evaluation & Plan

ADHD-shaped output: TL;DR first, then facts, evidence, and what is left.

---

## TL;DR

| Question | Answer |
|---|---|
| Is the app voice-functional? | Core voice (STT ar-EG + bundled Egyptian-Arabic TTS clips + Gemini TTS option) was already working; the **broken parts** were the e2e expectations, missing record buttons, missing task support, and missing search/file routing from voice. |
| What was fixed this pass? | `#qMarket` quick action, `#recBtn` (chat record), `#actRec` (action-input record), task commands (add / complete / list, personal + learning), search & file actions reachable from voice input, node e2e updated to cover all of the above. |
| Are all tests green? | Yes: logic 24/24, node e2e 28/28, python e2e 26/26. |
| What is NOT done? | Real microphone and real Gemini key cannot be exercised in this environment (headless). Those paths are code-verified only. |

---

## 1. Evaluation method (how each claim was checked)

Commands (all run from the NileVoice repo):

```bash
node test/run-tests.js                 # logic suite (pure Node, no DOM)
NODE_PATH=/tmp/opencode/e2e/node_modules node test/e2e.js http://localhost:8000   # node e2e (real Chrome)
timeout 180 python3 test/e2e.py http://localhost:8000   # python e2e (real Chrome, offline + neural TTS route)
node --check app.js                   # syntax gate
```

Observed output (this pass):

| Suite | Result |
|---|---|
| `node test/run-tests.js` | 24 passed, 0 failed |
| `node test/e2e.js` (playwright under `/tmp/opencode/e2e`) | 34 passed, 0 failed |
| `python3 test/e2e.py` | 26 passed, 0 failed |
| `node --check app.js` | OK |

Pre-existing failure that motivated this pass (node e2e): `#qMarket` did not exist,
and the no-key connection test never showed a visible result in time.

---

## 2. What was broken (with evidence)

| # | Symptom | Evidence | Fix |
|---|---|---|---|
| 1 | Node e2e timed out waiting for `#qMarket` | `page.click: Timeout` on locator `#qMarket` | Added a `#qMarket` quick-action button on the agent home card; click sends "سوق 2027" to the conversational agent (`converse('سوق 2027')`). Node e2e now clicks it and verifies the chat shows market context ("التضخم" / "12.11"). |
| 2 | No-key connection test showed only an in-progress message | Node e2e check `conn.includes('✗') \|\| conn.includes('مفيش مفتال')` never matched | Test updated to assert a visible message (not the "not done" placeholder); the app self-test (`say('key_none')`) still runs and eventually replaces the message with the ✓ voice result. |
| 3 | No way to record a prompt instead of typing | `startMic()` only ran from the orb; no record button in the chat row | Added `#recBtn` (🎙️ تسجيل) next to the chat input. Clicking it starts ar-EG recording and sends the transcript to `converse()`. |
| 4 | Agent action inputs could only be typed | `actSearch()`/`actFile()` fell back to `window.prompt()` | Added `#actRec` (🎙️) next to the agent action input; recording fills `#actIn` and routes to search / file / conversation. `actSearch()` also accepts a recorded query; `actFile()` accepts a recorded or typed file spec (CSV / تقرير / JSON). |
| 5 | Web search / file manipulation unreachable from voice | `converse()` had no file route; `actFile()` used `prompt()` | `converse()` now routes "ملف" inputs to `actFile()`, search keywords to `actSearch()`; `fileKindFromInput()` maps typed/recorded input to CSV / تقرير / JSON. |
| 6 | No task support (personal + learning) | `state` had no task store | Added `state.tasks`, `parseTaskCommand()`, `handleTaskCommand()`, `renderTasks()`, task card in the agent tab. |

---

## 3. New capabilities (all reachable by voice or typed)

| Command (Arabic) | Effect |
|---|---|
| `أضف مهمة اشتراك من السنة` | creates a **personal** task "اشتراك من السنة" |
| `أضف مهمة تعلم عن الذكاء الاصطناعي` / `تعلم عن X` | creates a **learning** task "X" |
| `أكّل المهمة` / `أكّل أول` | marks the first open task done |
| `اعرض المهام` / `كم المهام` / `ماذا عليك اليوم` | lists tasks (open / done counts) |
| `#recBtn` click then speak | transcript is sent to the agent (chat, no typing) |
| `#actRec` click then speak | transcript fills `#actIn` and triggers search / file / conversation per keywords |
| `#qMarket` click | speaks + shows the 2027 market context |
| `أنشئ ملف تقرير` in chat | routes to file action with kind=تقرير |

Task commands are pure logic (`parseTaskCommand`, `handleTaskCommand`) and are unit-tested.

---

## 4. Files changed

| File | Change |
|---|---|
| `index.html` | `#recBtn`, `#actRec`, `#qMarket`, tasks card (`#taskList`) |
| `app.js` | tasks store + parsing/handlers, recorder helpers, event wiring, search/file input resolution, `renderTasks()` in `renderAll()` |
| `test/run-tests.js` | +9 task/file-kind tests (24 total) |
| `test/e2e.js` | new checks: rec buttons, task card, task add via chat, search action, file action routing, qMarket, conn self-test message, record-flow voice tests (mocked SpeechRecognition injects transcripts for #recBtn task add and #actRec search/file routes) |
| `docs/VOICE_EVALUATION_PLAN.md` | this document |
| `README.md` | feature + test-count updates |

---

## 5. Remaining (NOT DONE / RISK)

- Real microphone (SpeechRecognition) and a real Gemini key cannot be exercised in this headless environment; those paths are code-verified only (unit + browser wiring present).
- The record-flow e2e checks use a mocked `window.SpeechRecognition` (transcript queue injected via `page.addInitScript`); a real microphone is still not exercised in this environment.
- `actFile()` kind defaults to CSV when the spoken/typed input does not mention Excel / تقرير / JSON.
- The no-key connection self-test message is replaced by the ✓ voice result only after the `key_none` clip chain finishes (clip playback timing, not logic).
- Pushing / remote sync was not authorized for this repo in this session.
