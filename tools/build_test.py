#!/usr/bin/env python3
"""БТЗ «Сәулет физикасы» (.doc → textutil → txt) → test.js.  Ключ в исходнике — всегда вариант A.
usage: build_test.py test.txt test.js"""
import re, json, sys
src, dst = sys.argv[1], sys.argv[2]
lines = open(src, encoding='utf-8').read().replace('\x0c', '').replace('\u00a0', ' ').split('\n')
start = next(i for i, l in enumerate(lines) if l.strip().startswith('1.') and 'Климат' in l)
qs, cur = [], None
for l in lines[start:]:
    s = l.strip()
    if not s: continue
    m = re.match(r'^(\d{1,3})\.\s*(.+)', s); o = re.match(r'^([A-DАВСЕ])\)\s*(.*)', s)
    if m and (cur is None or int(m.group(1)) == cur['n'] + 1):
        cur = {'n': int(m.group(1)), 'q': m.group(2), 'o': []}; qs.append(cur); continue
    if o and cur is not None: cur['o'].append(o.group(2)); continue
    if cur is not None:
        if cur['o']: cur['o'][-1] += ' ' + s
        else: cur['q'] += ' ' + s
LET = 'а-яА-ЯёЁa-zA-ZәғқңөұүһіӘҒҚҢӨҰҮҺІ'
UNIT = re.compile(rf'(?<![{LET}])([{LET}]{{1,3}})/([{LET}²³]{{1,3}})(?![{LET}])')
def pretty(x):
    x = re.sub(r'(\d)\s*о\s*С\b', r'\1 °C', x); x = re.sub(r'(\d)оС', r'\1 °C', x)
    return re.sub(r'\bм2\b', 'м²', x).replace('°С', '°C')
def split(t):
    t = re.sub(r'\s*EMBED Equation\.3\s*', ' ▢ ', t).strip()
    p = UNIT.sub(lambda m: m.group(1) + '⁄' + m.group(2), t)          # protect м/с, Вт/м² …
    parts = re.split(r'\s*/\s*', p, maxsplit=1)
    back = lambda x: x.replace('⁄', '/').strip()
    return (pretty(back(parts[0])), pretty(back(parts[1]))) if len(parts) == 2 and parts[1] else (pretty(back(p)), pretty(back(p)))
T = []
for q in qs:
    kz, ru = split(q['q']); T.append({'n': q['n'], 'kz': kz, 'ru': ru, 'o': [dict(zip(('kz', 'ru'), split(x))) for x in q['o']]})
B = {x['n']: x for x in T}
def opts(n, lst):
    B[n]['o'] = [{'kz': x, 'ru': x} for x in lst]
def card(n, ans, note=None):
    B[n]['card'] = ans
    if note: B[n]['note'] = note
IMG = 'в билете формула-картинка — в файле не читается'
# --- формулы-картинки: восстановлено по смыслу (ключ A) ---
TH = ['Rсум = Rн + Σδ/λ + Rв', 'ΔQ = λ·ΔS·Δt·(dT/dx)', 'R = δ/λ', 'Q = λ·Δt/δ']
opts(45, TH); opts(46, [TH[2], TH[0], TH[1], TH[3]]); opts(47, [TH[2], TH[3], 'Q = Δt/R', TH[1]]); opts(48, [TH[1], 'Q = Δt/R', TH[3], TH[2]])
for n in (45, 46, 47, 48): B[n]['note'] = 'формулы в билете — картинки; варианты восстановлены по смыслу'
card(63, '380 … 760 нм', IMG); card(64, 'L = τ·L₀ — яркость источника × коэффициент пропускания стекла', IMG); card(65, 'L = ρ·E / π', IMG)
card(66, 'E = I·cos α / r²'); card(67, 'I = Φ / Ω'); card(71, 'ρ = Φρ / Φпад'); card(72, 'τ = Φτ / Φпад'); card(73, 'α = Φα / Φпад'); card(74, 'ρ + τ + α = 1')
card(75, '100·Sф / Sп = eн·Kз·ηф / (τ₀·r₂·Kф)', IMG); card(76, 'K = (Lо − Lф) / Lф', IMG)
for n in (77, 78, 79, 82, 84, 86, 87, 88, 91): card(n, None, IMG + '; ответ — вариант A билета')
card(80, 'Eг = I·cos³α / h²'); card(81, 'Eв = I·cos²α·sin α / h²'); card(83, 'Eср = Φл·u / S'); card(85, 'L = ρ·E / π'); card(89, 'L = ρ·Eср / π'); card(90, 'L = ρ·E / π')
card(92, 'τ₀ = τ₁·τ₂·τ₃·τ₄·τ₅'); card(93, '100·Sо / Sп = eн·Kз·ηо·Kзд / (τо·r₁)'); card(156, 'L = 10·lg(J / J₀)')
card(159, 'T = 0,163·V / (S·ᾱ) — формула Сэбина'); card(160, 'T = 0,163·V / (−S·ln(1 − ᾱ) + 4mV) — формула Эйринга')
B[68]['ru'] = 'Формула I = Φ/Ω является формулой для определения:'; B[68]['kz'] = 'I = Φ/Ω формуласы нені анықтайды:'
B[69]['ru'] = 'Формула eМ = (EМ/EН)·100% служит для определения:'; B[69]['kz'] = 'eМ = (EМ/EН)·100% формуласы нені анықтайды:'
B[70]['ru'] = 'Формула ε = 0,01·n₁·n₂ (графики Данилюка) служит для определения:'; B[70]['kz'] = 'ε = 0,01·n₁·n₂ формуласы нені анықтайды:'
B[26]['ru'] = 'Эта формула (картинка в билете) служит для определения:'; B[26]['kz'] = 'Бұл формула нені анықтайды:'
B[101]['ru'] = 'В формуле Eв = (p/Hр)·Eг, Eв — это:'; B[101]['kz'] = 'Eв = (p/Hр)·Eг формуласындағы Eв — бұл:'
B[103]['ru'] = 'По формуле Eср = (Φл·u)/S вычисляют:'; B[103]['kz'] = 'Eср = (Φл·u)/S формуласы бойынша есептелінеді:'
B[106]['o'][0] = {'kz': 'Lк = H·ctg h⊙·cos α', 'ru': 'Lк = H·ctg h⊙·cos α'}
B[108]['o'][0] = {'kz': 'ρср = (ρпт·Sпт + ρпол·Sпол + ρст·Sст) / (Sпт + Sпол + Sст)', 'ru': 'ρср = (ρпт·Sпт + ρпол·Sпол + ρст·Sст) / (Sпт + Sпол + Sст)'}
B[108]['o'][3] = {'kz': 'ρ = L·π / E', 'ru': 'ρ = L·π / E'}
opts(137, ['ΔL / L', 'L / ΔL', 'ΔL · L', 'i·ΔL']); opts(138, ['(М₁ − М₂) / М₁', 'М₁ / М₂', 'М₂ / М₁', '(М₁ − М₂)·М₁'])
opts(139, ['(L₁ − L₂) / L₁', 'L₁ / L₂', 'L₂ / L₁', '(L₁ − L₂)·L₁']); opts(140, ['i = 100 − 1,6·ΔE', 'i = 100 + 1,6·ΔE', 'i = 1,6·ΔE', 'i = 100·ΔE'])
B[142]['o'] = [{'kz': 'көк, күлгін, ашық көк', 'ru': 'синий, фиолетовый, голубой'}, {'kz': 'сары, қызыл, қызғылт сары', 'ru': 'жёлтый, красный, оранжевый'}, {'kz': 'қызғылт, қызыл, күлгін', 'ru': 'розовый, красный, фиолетовый'}, {'kz': 'қара, ақ', 'ru': 'чёрный, белый'}]
opts(167, ['2·10² Па', '0,2·10 Па', '0,022·10 Па', '0,2·10² Па']); opts(169, ['2·10⁻⁵ Па', '2·10⁻⁴ Па', '2·10⁻³ Па', '2·10⁻² Па']); opts(158, ['в 10⁶ раз', 'в 10⁵ раз', 'в 10⁴ раз', 'в 10⁷ раз'])
B[116]['o'] = [{'kz': f'{v} есе', 'ru': f'в {v} раз'} for v in ('1 000 000', '1 000', '100 000', '100')]
opts(168, ['10² Вт/м²', '10¹ Вт/м²', '10³ Вт/м²', '10⁴ Вт/м²'])
opts(145, ['α = 0', 'α = 1', 'α = 1000', 'α = −1'])
B[180]['o'][3] = {'kz': 'Нөлге ұмтылады', 'ru': 'Стремится к нулю'}
# --- спорные ключи: честно предупреждаем ---
B[15]['note'] = 'в задачах учителя: −6 °C на каждые 1000 м; в тесте выбирай «1 °C через 100 м»'
B[55]['note'] = '80 + 10·lg10 = 90 дБ; в тесте вариант записан как «90 Бел» — это и есть ответ'
B[164]['note'] = 'по учебнику на средних/высоких частотах работают ПОРИСТЫЕ материалы; ключ теста — A'
B[165]['note'] = 'по учебнику низкие частоты гасят РЕЗОНИРУЮЩИЕ ПАНЕЛИ; ключ теста — A'
B[174]['note'] = 'от частоты скорость тоже не зависит, но ключ теста — «от направления распространения»'
# themes for filters
def theme(n):
    if n <= 62 or n in (177, 178, 179): return 'H'
    if n == 55 or n >= 156 and n <= 176 or n in (145, 180): return 'S'
    return 'L'
for x in T:
    x['th'] = theme(x['n']); x['a'] = 0
    if any('▢' in o['ru'] or not o['ru'] for o in x['o']) and 'card' not in x: print('check', x['n'], x['ru'][:60], [o['ru'][:20] for o in x['o']])
    if len(x['o']) != 4 and 'card' not in x: print('opts', x['n'], len(x['o']))
open(dst, 'w', encoding='utf-8').write('// БТЗ «Сәулет физикасы» 2026–2027, 180 вопросов (каз/рус). Ключ — вариант A исходника; на экране варианты перемешиваются.\nwindow.TEST = ' + json.dumps(T, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(T), 'questions;', sum(1 for x in T if 'card' in x), 'formula cards;', {k: sum(1 for x in T if x['th'] == k) for k in 'SLH'})
