#!/usr/bin/env python3
"""
Generate the app's Arabic voice library — FREE, no API key, no payment.
Microsoft Edge Neural TTS (edge-tts) makes real Egyptian-Arabic MP3 clips that
are committed with the app, so Moaz hears Arabic with zero network/key/hassle.

Run:  python3 tools/generate_voice.py
"""
import asyncio
import hashlib
import json
import os
import re
from gtts import gTTS

VOICE = 'gTTS-ar (free, no key)'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLIPS = os.path.join(ROOT, 'voice', 'clips')
os.makedirs(CLIPS, exist_ok=True)

# Every spoken line: strings = spoken text, None = a number slot.
LINES = {
    'greet': ['مرحبا يا موز. أنا مواز فويس، وكيلك الصوتي. اتكلم معي أو ابدأ بضغط أين أقف دلوقتي.'],
    'welcome': ['أهلا يا موز. أنا مواز فويس. هساعدك في حملة نايل العقارية خطوة بخطوة، وعينيك مرتاحة.'],
    'test_voice': ['أهلا يا موز. أنا مواز فويس. هساعدك حملة نايل العقارية خطوة بخطوة، وعينيك مرتاحة. لو سمعتني بالعربي، تمام.'],
    'where_1': ['موقفك دلوقتي يا موز. الحالة ', None, '. ميزانية يومية ', None, ' جنيه، صرف ', None, ' جنيه. عندك ', None, ' عميل ساخن جاهز. سرعة رد الواتساب ', None, ' دقيقة والهدف أقل من خمسة.'],
    'where_2': ['التقييم الحالي: ', None, '. الخطوة الجاية: ', None],
    'brief_1': ['ملخص يومي يا موز لحملة نايل العقارية. الحالة ', None, '. ميزانية ', None, '، صرف ', None, '. عملاء مؤهلين ', None, '. رد الواتساب ', None, ' دقيقة.'],
    'brief_2': ['التوصية: ', None, '. ', None],
    'next_1': ['أول حاجة على مكتبك يا موز: ', None, '. السبب: أي توسيع قبل التأسيس بيحرق فلوس على ليدز رديئة.'],
    'next_done': ['كل المراحل اتنفذت يا موز. ابدأ التوسيع: وسع الفائز عشرين في المية بعد تلات أيام مستقرة وثبت تكلفة العميل المؤهل تحت ستمية جنيه.'],
    'market_1': ['يا موز، سوق ألفين وسبعة وعشرين ده اللي بتعمل جواه دلوقتي. التضخم اثنا عشر في المية في ألفين وخمسة، ومتوقع يهبط لسبعة في المية في ألفين وسبعة وعشرين، والنمو خمسة وتسعة في المية. الجنيه فوق أربعين دولار بعد تعويم ألفين واربعة وعشرين.'],
    'market_2': ['يعني التقسيط بالجنيه على اتناشر سنة بيحفظ قيمة فلوسك ضد التضخم. والاستلام الفوري في فيلات الخمسة بيكسر اعتراض خوف التأخير. شهادة البنك بتدي تمانية عشر ونص في المية. وعندك اربعة عشر مليون مصري في الخارج، ده جمهورك في المرحلة الرابعة.'],
    'plan_1': ['الباب الأول. نايل العقارية باسم نايل ريستيت. دمجنا كل الهواتف على خط واتساب واحد.'],
    'plan_2': ['الباب التاني. هرم العروض. البطل فيلات الخمسة بمقدم اتنين ونص مليون وتقسيط اتناشر سنة واستلام فوري. الحماة كومباوند وان وهايد بارك. متخلطش عروض في نفس مجموعة إعلانات.'],
    'plan_3': ['الباب التالت. فرز العملاء في خمس دقائق. مستوى A ساخن جاهز اتصل فورا. مستوى B محتاج بروش ومتابعة بعد يوم. مستوى C ضوضاء متتبعهاش.'],
    'plan_4': ['الباب الرابع. قواعد التوسيع. متغيرش الميزانية أول تلات أيام. اقفل أي إعلان وصل لضعف التكلفة المستهدف تلات أيام من غير عميل مؤهل. وسع الفائز عشرين في المية بس بعد تلات أيام مستقرة. لو الرد فوق خمسة عشر دقيقة يومين، أوقف التوسيع.'],
    'plan_5': ['الباب الخامس. محتوى الفيديو. كل أسبوع موقع فيديو واحد وثلاثة ريلز وخمس ستوريز وعشر صور حقيقية. دايما بالعربي المصري مع ترجمة. ماتعلنش سعر أو اسم مطور من غير تأكيد مكتوب.'],
    'plan_6': ['الباب السادس. سوق ألفين وسبعة وعشرين. التضخم والجنيه بيتحركوا، فالتقسيط بالجنيه والاستلام الفوري هما أقوى حجتك. شهادة البنك تمانية عشر ونص في المية. والمغتربون المصريون بيستثمروا في عقار مصر من بره.'],
    'stand_prefix': ['فرز العملاء يا موز. عندك ', None, ' عميل محجوز على الخط الأساسي.'],
    'leads_hot': ['عندك ', None, ' عميل ساخن جاهز يا موز. اتصل فيهم النهاردة قبل ما يروحوا لمنافس.'],
    'leads_none': ['مفيش عملاء ساخنين لسه يا موز. ركز على تحويل العملاء المتوسطين وأحسن ريل لموقع فيلات الخمسة.'],
    'lead_read': ['اسم العميل ', None, '، مستوى ', None, '.'],
    'lead_added_hot': ['سجلت عميل ساخن يا موز: ', None, '. اضغط واتساب دلوقتي.'],
    'lead_added': ['سجلت عميل يا موز: ', None, ' بمستوى ', None, '.'],
    'eval_hold': ['ثبت الميزانية يا موز وصور ريل مقدّم. التوصية: ', None, '. ', None],
    'eval_scale': ['وسّع الفائز بنسبة عشرين في المية يا موز. التوصية: ', None, '. ', None],
    'eval_sla': ['أوقف التوسيع يا موز وصلح رد الواتساب أول. التوصية: ', None, '. ', None],
    'approved': ['تم التوثيق يا موز. ', None, '. حلقة التقييم الجاية جاهزة.'],
    'rejected': ['فهمتك يا موز. انت المسؤول. مفيش تغيير اتطبع.'],
    'reeval': ['إعادة التقييم يا موز. ', None, '. ', None],
    'pulse_updated': ['تم التحديث يا موز. صرف ', None, ' جنيه، رد ', None, ' دقيقة. التوصية: ', None],
    'pulse_tab': ['نبض حملة موز. ', None, '. ', None],
    'settings_tab': ['الإعدادات يا موز. هنا تختار الصوت العربي وتعمل المهام. التطبيق شغال بدون مفتاح ولا إنترنت.'],
    'dim_open': ['وضع الإغماض اتفتح يا موز. عينيك مرتاحين. اضغط الدائرة عشان تكلم.'],
    'dim_exit': ['رجعنا للشاشة يا موز.'],
    'pin_set': ['تم قفل الخزنة برقم سري اربعة أرقام يا موز.'],
    'pin_open': ['تم فك الخزنة. أهلا بعودتك يا موز.'],
    'voice_ar': ['تم تفعيل الصوت بالعربي المصري يا موز.'],
    'voice_en': ['تم التبديل للإنجليزي يا موز.'],
    'file_saved': ['اتحفظ الملف بنجاح يا موز.'],
    'wa_ready': ['جهزت رسالة واتساب يا موز. اضغط على اللينك عشان تفتح واتساب بالرسالة الجاهزة.'],
    'report_done': ['التقرير الصوتي اتعمل يا موز. هتسمعه دلوقتي. ', None, '. ', None],
    'search_open': ['فتح بحث على: ', None, '. لو عايز ملخص صوتي، اربط مفتاح من الإعدادات.'],
    'csv_done': ['استوردت ملف من ميتا يا موز: ', None, ' جنيه، ', None, ' نتيجة.'],
    'key_none': ['التطبيق شغال بالكامل بدون مفتاح يا موز. كل النوايا الجاهزة متاحة صوتياً. المفتاح اختياري للأسئلة المفتوحة بس.'],
    'key_ok': ['تم يا موز. الوكيل شغال دلوقتي. اتكلم معايا براحتك.'],
    'key_fail': ['اتصال الذكاء الاصطناعي فشل يا موز. التطبيق هيكمّل بالنوايا الجاهزة.'],
    'text_only': ['الرسالة دي متاحة كمكتوب بس يا موز. اضغط استماع تاني لملخص جاهز.'],
    'stop': ['أوقفت الصوت يا موز.'],
}

NUMBERS = list(range(0, 21)) + list(range(30, 100, 10)) + list(range(100, 1000, 100)) + \
          [1000, 2000, 3000, 4000, 5000, 10000, 14000, 20000, 25000, 30000, 1000000, 2500000]

ONES = ['صفر','واحد','اتنين','تلاتة','أربعة','خمسة','ستة','سبعة','تمانية','تسعة','عشرة',
        'حداشر','اتناشر','تلاتاشر','أربعتاشر','خمستاشر','ستاشر','سبعتاشر','تمانتاشر','تسعتاشر']
TENS = {20:'عشرين',30:'تلاتين',40:'أربعين',50:'خمسين',60:'ستين',70:'سبعين',80:'تمانين',90:'تسعين'}
HUNDREDS = {100:'مية',200:'ميتين',300:'تلات مية',400:'أربعمية',500:'خمسمية',600:'ستمية',700:'سبعمية',800:'تمنمية',900:'تسعمية'}

def nwords(n):
    if n < 20: return ONES[n]
    if n < 100:
        t = (n//10)*10; r = n%10
        return TENS[t] if r == 0 else f'{ONES[r]} و{TENS[t]}'
    if n < 1000:
        h = (n//100)*100; r = n%100
        return HUNDREDS[h] if r == 0 else f'{HUNDREDS[h]} و{nwords(r)}'
    if n < 1000000:
        th = n//1000; r = n%1000
        base = 'ألف' if th == 1 else ('ألفين' if th == 2 else f'{nwords(th)} آلاف')
        return base if r == 0 else f'{base} و{nwords(r)}'
    return 'مليون' if n == 1000000 else 'مليون ونص'

ALLOWED = re.compile(r'[^؀-ۿ\u0600-\u06ff\s.,:؛؟!\-]')
def sanitize(text):
    t = ALLOWED.sub(' ', text)
    return re.sub(r'\s+', ' ', t).strip()

def save_clip(text, path):
    if os.path.exists(path) and os.path.getsize(path) > 100:
        return
    text = sanitize(text) or 'تمام'
    for attempt in range(3):
        try:
            gTTS(text, lang='ar', slow=False).save(path)
            return
        except Exception as e:
            if attempt == 2:
                print('FALLBACK:', repr(text)[:60], str(e)[:60], flush=True)
                gTTS('تمام', lang='ar').save(path)
                return

def main():
    texts = {}
    for lines in LINES.values():
        for seg in lines:
            if seg and re.sub(r'[\s.,:؛؟!\-]', '', seg):
                texts[seg] = seg
    for n in NUMBERS:
        texts['N:' + str(n)] = nwords(n)

    manifest = {'voice': VOICE, 'clips': {}, 'texts': {}, 'numbers': {}, 'lines': {}}
    for i, (key, text) in enumerate(texts.items()):
        fname = f'c{i:04d}.mp3'
        save_clip(text, os.path.join(CLIPS, fname))
        if key.startswith('N:'):
            manifest['numbers'][key[2:]] = fname
        else:
            h = hashlib.md5(text.encode()).hexdigest()
            manifest['clips'][h] = fname
            manifest['texts'][h] = text
    for lid, lines in LINES.items():
        manifest['lines'][lid] = [None if (s is None or not re.sub(r'[\s.,:؛؟!\-]', '', s)) else hashlib.md5(s.encode()).hexdigest() for s in lines]

    with open(os.path.join(ROOT, 'voice', 'manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f'Generated {len(texts)} clips', flush=True)

if __name__ == '__main__':
    main()
