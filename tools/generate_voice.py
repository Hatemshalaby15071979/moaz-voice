#!/usr/bin/env python3
"""
Generate Moaz Voice's Arabic speech with a REAL neural Egyptian-Arabic voice.
Provider: Microsoft Edge Neural TTS via edge-tts — free, no API key, no card.
Voice: ar-EG-ShakirNeural (natural male Egyptian Arabic).
The clips are committed with the app, so quality never depends on a browser
voice, a blocked Google endpoint, or an API key.

Run: python3 tools/generate_voice.py
Deps: pip install --break-system-packages edge-tts gTTS
"""
import asyncio
import hashlib
import json
import os
import re
from gtts import gTTS
import edge_tts

VOICE = 'ar-EG-ShakirNeural (Microsoft Edge Neural — free, natural Egyptian)'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLIPS = os.path.join(ROOT, 'voice', 'clips')
os.makedirs(CLIPS, exist_ok=True)

# Natural, conversational Egyptian Arabic. None = a number slot.
LINES = {
    'greet': ['أهلا يا موز. أنا معاك، وعينيك مرتاحة. قولي إيه اللي شاغلك في الحملة دلوقتي.'],
    'welcome': ['أهلا يا موز. خليني أقولك باختصار: إنت مسؤول أول حملة لنايل العقارية، وأنا هكون جنبك خطوة بخطوة. قولي إيه اللي محتاجه.'],
    'test_voice': ['أهلا يا موز. ده صوتي الطبيعي بالعامية المصرية. لو سمعتني كويس، يلا نبدأ.'],
    'ask_open': ['قولي يا موز، إيه اللي شاغلك دلوقتي في الحملة؟'],
    'ask_spend': ['تمام. قولي صرفت قد إيه النهاردة على الإعلانات؟'],
    'ask_reply': ['تمام. وسرعة رد الواتساب كانت قد إيه بالدقائق؟'],
    'ack': ['تمام، سمعتك وفهمتك.'],
    'where_1': ['خليني أحطك في الصورة يا موز. الحالة ', None, '. ميزانيتك اليومية ', None, ' جنيه، وصرفت ', None, ' جنيه. عندك ', None, ' عميل ساخن مستني رد. وسرعة الرد ', None, ' دقيقة.'],
    'where_2': ['الأهم دلوقتي إن الرد يبقى تحت خمسة دقائق. ده اللي بيحسم.'],
    'brief_1': ['ملخص النهاردة يا موز: صرفنا ', None, ' جنيه من ميزانية ', None, '، وعندك ', None, ' عميل مؤهل، ورد الواتساب ', None, ' دقيقة.'],
    'brief_2': ['نصيحتي لك: ', None],
    'next_1': ['أول حاجة تعملها دلوقتي يا موز: ', None, '. قبل أي توسيع لازم نثبت الأساس.'],
    'next_done': ['كل مراحل الخطة اتنفذت يا موز. دلوقتي وسع الفائز عشرين في المية بعد تلات أيام مستقرة، وخلي تكلفة العميل المؤهل تحت ستمية جنيه.'],
    'market_1': ['خليني أحكيلك عن السوق يا موز. سوق ألفين وسبعة وعشرين: التضخم حوالي سبعة في المية، والنمو خمسة وتسعة في المية، والجنيه فوق أربعين دولار.'],
    'market_2': ['يعني إيه؟ يعني القسط بالجنيه على اتناشر سنة بيحمي قيمة فلوسك، والاستلام الفوري بيقضي على خوف المشتري من التأخير. شهادة البنك تمانية عشر ونص في المية — استخدم سكربت المقارنة. والمصريين في الخارج فرصة كبيرة.'],
    'plan_1': ['الأول: نايل العقارية. كل الهواتف اتوحّدت في خط واتساب واحد. الأساس قبل الإعلان.'],
    'plan_2': ['التاني: هرم العروض. البطل فيلات R5، مقدم اتنين ونص مليون وتقسيط اتناشر سنة واستلام فوري. الحماة كومباوند وان وهايد بارك. متخلطش عروض في إعلان واحد.'],
    'plan_3': ['التالت: فرز العملاء في خمس دقائق. الساخن اتصل فيه فورا. اللي محتاج بروش ابعتله واتابع بعد يوم. والضوضاء متتبعهاش.'],
    'plan_4': ['الرابع: قواعد الفلوس. متلمسش الميزانية أول تلات أيام. اقفل الإعلان اللي وصل لضعف التكلفة من غير عميل مؤهل. وسع الفائز عشرين في المية بس. والرد فوق خمسة عشر دقيقة يعني أوقف التوسيع.'],
    'plan_5': ['الخامس: المحتوى. كل أسبوع تصوير موقع واحد يطلع منه فيديو وثلاثة ريلز وخمس ستوريز وعشر صور. بالعامية المصرية وترجمة. وماتعلنش سعر من غير ورقة موقعة.'],
    'plan_6': ['السادس: السوق والمغتربين. التضخم والجنيه بيخلّوا القسط والاستلام الفوري أقوى حجة. وشهادة البنك تمانية عشر ونص في المية. والمغتربون بيعملوا فرصة كبيرة في المرحلة الأخيرة.'],
    'stand_prefix': ['عندك ', None, ' عميل محجوز على الخط الأساسي يا موز.'],
    'leads_hot': ['عندك ', None, ' عميل ساخن يا موز. اتصل فيهم النهاردة قبل ما يكلموا منافس.'],
    'leads_none': ['لسه مفيش عملاء ساخنين يا موز. حوّل المتوسطين، وصوّر ريل للموقع.'],
    'lead_read': ['العميل ', None, '، مستوى ', None],
    'lead_added_hot': ['سجلت عميل ساخن يا موز. اضغط واتساب وكلّمه دلوقتي.'],
    'lead_added': ['سجلت العميل يا موز. تمام.'],
    'eval_hold': ['رأيي إننا نثبت الميزانية ونصوّر ريل جديد. ', None],
    'eval_scale': ['رأيي إننا نوسّع الفائز عشرين في المية. ', None],
    'eval_sla': ['أوقف التوسيع يا موز. صلح سرعة الرد أول. ', None],
    'approved': ['تمام، اعتمدت التوصية. حلقة التقييم الجاية جاهزة.'],
    'rejected': ['فهمتك يا موز. أنت المسؤول، ومفيش حاجة اتغيرت.'],
    'reeval': ['خليني أفكر تاني... ', None],
    'pulse_updated': ['تم التحديث يا موز. صرفت ', None, ' جنيه، والرد ', None, ' دقيقة. '],
    'pulse_tab': ['خليني أقرألك نبض الحملة. '],
    'settings_tab': ['الإعدادات يا موز. الصوت شغال من غير مفتاح أو إنترنت. قولي لو عايز تغيّر حاجة.'],
    'dim_open': ['اغمض عينيك يا موز. أنا هكمل كلام. اضغط الدايرة وكلمني.'],
    'dim_exit': ['رجعنا للشاشة يا موز.'],
    'pin_set': ['الخزنة اتقفلت برقم سري يا موز.'],
    'pin_open': ['الخزنة فتحت. أهلا بعودتك يا موز.'],
    'voice_ar': ['الصوت دلوقتي بالعامية المصرية يا موز.'],
    'voice_en': ['اتبدلنا للإنجليزي يا موز.'],
    'file_saved': ['الملف اتعمل يا موز.'],
    'wa_ready': ['الرسالة جاهزة يا موز. اضغط واتساب وابعتهن.'],
    'report_done': ['هقولك التقرير دلوقتي يا موز. '],
    'search_open': ['هفتح لك البحث على: ', None, '. واعملك ملخص لو حابب.'],
    'csv_done': ['استوردت ملف ميتا يا موز: ', None, ' جنيه و', None, ' نتيجة.'],
    'key_none': ['مفيش مفتاح ومفيش مشكلة يا موز. التطبيق كامل وشغال بالصوت من غير تسجيل أو بطاقة. المفتاح اختياري للأسئلة المفتوحة بس.'],
    'key_ok': ['تمام، الوكيل شغال دلوقتي. قولي إيه اللي محتاجه.'],
    'key_fail': ['الذكاء الاصطناعي ما ردش يا موز. هكمل معاك بالنوايا الجاهزة.'],
    'text_only': ['الرسالة دي هتظهر مكتوبة يا موز. اسألني سؤال جاهز وهسمعه لك بصوت.'],
    'stop': ['أوقفت الصوت يا موز.'],
}

NUMBERS = list(range(0, 21)) + list(range(30, 100, 10)) + list(range(100, 1000, 100)) + \
          [1000, 1500, 2000, 3000, 4000, 5000, 10000, 14000, 20000, 25000, 30000, 1000000, 2500000]

ONES = ['صفر','واحد','اتنين','تلاتة','أربعة','خمسة','ستة','سبعة','تمانية','تسعة','عشرة',
        'حداشر','اتناشر','تلاتاشر','أربعتاشر','خمستاشر','ستاشر','سبعتاشر','تمانتاشر','تسعتاشر']
TENS = {20:'عشرين',30:'تلاتين',40:'أربعين',50:'خمسين',60:'ستين',70:'سبعين',80:'تمانين',90:'تسعين'}
HUNDREDS = {100:'مية',200:'ميتين',300:'تلات مية',400:'أربعمية',500:'خمسمية',600:'ستمية',700:'سبعمية',800:'تمنمية',900:'تسعمية'}

def nwords(n):
    if n < 20: return ONES[n]
    if n < 100:
        t=(n//10)*10; r=n%10
        return TENS[t] if r==0 else f'{ONES[r]} و{TENS[t]}'
    if n < 1000:
        h=(n//100)*100; r=n%100
        return HUNDREDS[h] if r==0 else f'{HUNDREDS[h]} و{nwords(r)}'
    if n < 1000000:
        th=n//1000; r=n%1000
        base='ألف' if th==1 else ('ألفين' if th==2 else f'{nwords(th)} آلاف')
        return base if r==0 else f'{base} و{nwords(r)}'
    return 'مليون' if n==1000000 else 'مليون ونص'

BAD = re.compile(r'[^\u0600-\u06ff\s.,:؟!\-0-9A-Za-z]')
def clean(t):
    return re.sub(r'\s+', ' ', BAD.sub(' ', t)).strip()

async def save_clip(text, path):
    if os.path.exists(path) and os.path.getsize(path) > 2000:
        return
    text = clean(text) or 'تمام'
    for attempt in range(8):
        try:
            await edge_tts.Communicate(text, 'ar-EG-ShakirNeural', rate='-3%').save(path)
            await asyncio.sleep(1.2)
            return
        except Exception as e:
            if attempt == 7:
                print('gTTS fallback:', repr(text)[:50], str(e)[:70], flush=True)
                gTTS(text, lang='ar').save(path)
                return
            await asyncio.sleep(4 + attempt * 3)

async def main():
    texts = {}
    for lines in LINES.values():
        for seg in lines:
            if seg and clean(seg):
                texts[seg] = seg
    for n in NUMBERS:
        texts['N:'+str(n)] = nwords(n)

    manifest = {'voice': VOICE, 'provider': 'edge-tts / ar-EG-ShakirNeural', 'clips': {}, 'texts': {}, 'numbers': {}, 'lines': {}}
    for i,(key,text) in enumerate(texts.items()):
        fname=f'c{i:04d}.mp3'
        await save_clip(text, os.path.join(CLIPS,fname))
        h=hashlib.md5(text.encode()).hexdigest()
        if key.startswith('N:'):
            manifest['numbers'][key[2:]]=fname
        else:
            manifest['clips'][h]=fname
            manifest['texts'][h]=text
    for lid,lines in LINES.items():
        manifest['lines'][lid]=[None if (s is None or not clean(s)) else hashlib.md5(s.encode()).hexdigest() for s in lines]
    with open(os.path.join(ROOT,'voice','manifest.json'),'w',encoding='utf-8') as f:
        json.dump(manifest,f,ensure_ascii=False,indent=1)
    print(f'Generated {len(texts)} neural clips', flush=True)

if __name__=='__main__':
    asyncio.run(main())
