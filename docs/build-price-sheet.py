# -*- coding: utf-8 -*-
"""
The locked price list for 19 December, generated from the app itself.

Not typed by hand: it reads app/js/data.js, so the sheet and the till cannot
drift apart. If a price here is wrong, the till is wrong too, and the fix is
in data.js.
"""
import io, os, re, json
from reportlab.lib.pagesizes import LETTER
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.lib.utils import ImageReader

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'Price-List-Dec-19.pdf')
LOGO = os.path.join(HERE, '..', 'app', 'assets', 'img', 'mayja-logo.png')
DATA = os.path.join(HERE, '..', 'app', 'js', 'data.js')

# ---- read the catalogue out of data.js rather than retyping it
src = io.open(DATA, encoding='utf-8').read()
block = src[src.index('var PRODUCTS = ['):src.index('var GIFT_WRAP_FREE')]
# Strip block comments first. Lines pulled for an event are left in the file,
# commented out, so they can be pasted back -- and they are product-shaped, so
# a regex that cannot see comments would print them straight onto the sheet.
block = re.sub(r'/\*.*?\*/', '', block, flags=re.S)
products = []
for m in re.finditer(r"\{\s*id:\s*'([^']+)',\s*n:\s*'((?:[^'\\]|\\.)*)',\s*p:\s*(\d+),\s*c:\s*'([^']+)'(?:,\s*limit:\s*(\d+))?", block):
    name = m.group(2).encode().decode('unicode_escape')
    products.append({'id': m.group(1), 'n': name, 'p': int(m.group(3)),
                     'c': m.group(4), 'limit': int(m.group(5)) if m.group(5) else None})
cats = [(m.group(1), m.group(2)) for m in
        re.finditer(r"\{ k: '([a-z]+)',\s*label: '([^']+)' \}", src)]
assert products and cats, 'could not read the catalogue'

W, H = LETTER
L, R = 52, W - 52
RED, INK, MUTE, RULE = (0.62, 0.07, 0.15), (0.11, 0.10, 0.10), (0.40, 0.38, 0.38), (0.84, 0.82, 0.82)
c = pdfcanvas.Canvas(OUT, pagesize=LETTER)
y = [H - 92]


def wrap(t, size, width, font='Helvetica'):
    out, cur = [], ''
    for w in t.split():
        trial = (cur + ' ' + w).strip()
        if stringWidth(trial, font, size) <= width:
            cur = trial
        else:
            out.append(cur); cur = w
    if cur:
        out.append(cur)
    return out


c.setFillColorRGB(*RED)
c.rect(0, H - 14, W, 14, stroke=0, fill=1)
c.rect(0, 0, W, 9, stroke=0, fill=1)
if os.path.exists(LOGO):
    try:
        c.drawImage(ImageReader(LOGO), L, H - 74, height=32, width=32 * 1.9,
                    mask='auto', preserveAspectRatio=True)
    except Exception:
        pass
c.setFont('Helvetica-Bold', 19); c.setFillColorRGB(*INK)
c.drawString(L + 76, H - 56, 'Prices \u2014 Saturday 19 December')
c.setFont('Helvetica', 9.5); c.setFillColorRGB(*MUTE)
c.drawString(L + 76, H - 70, 'Locked. These are the figures the app charges. '
                             'Anything else you have seen is out of date.')

by_cat = {}
for p in products:
    by_cat.setdefault(p['c'], []).append(p)

for key, label in cats:
    items = by_cat.get(key) or []
    if not items:
        continue
    y[0] -= 3
    c.setFont('Helvetica-Bold', 11.5); c.setFillColorRGB(*RED)
    c.drawString(L, y[0], label.upper())
    y[0] -= 5
    c.setStrokeColorRGB(*RULE); c.setLineWidth(0.6)
    c.line(L, y[0], R, y[0]); y[0] -= 13
    for p in items:
        c.setFont('Helvetica', 11); c.setFillColorRGB(*INK)
        c.drawString(L + 4, y[0], p['n'])
        c.setFont('Helvetica-Bold', 11); c.setFillColorRGB(*RED)
        c.drawRightString(R - 2, y[0], '$%d' % p['p'])
        if p['limit']:
            c.setFont('Helvetica-Oblique', 9); c.setFillColorRGB(*MUTE)
            c.drawRightString(R - 44, y[0], 'only %d in stock' % p['limit'])
        y[0] -= 13.5
    y[0] -= 3


def box(title, lines, fill=(0.99, 0.95, 0.95)):
    flat = []
    for t in lines:
        flat.extend(wrap(t, 10, R - L - 28))
        flat.append('')
    if flat and flat[-1] == '':
        flat.pop()
    h = 26 + len(flat) * 11.5
    c.setFillColorRGB(*fill); c.setStrokeColorRGB(*RED); c.setLineWidth(1.1)
    c.rect(L, y[0] - h + 12, R - L, h, stroke=1, fill=1)
    yy = y[0] - 3
    c.setFont('Helvetica-Bold', 10.5); c.setFillColorRGB(*RED)
    c.drawString(L + 13, yy, title); yy -= 13
    c.setFont('Helvetica', 10); c.setFillColorRGB(*INK)
    for line in flat:
        c.drawString(L + 13, yy, line); yy -= 11.5
    y[0] -= h + 6


box('ON TOP OF EVERY PRICE', [
    '6% Maryland sales tax. The app adds it; you do not. The total it shows is '
    'what you ask for.',
    'Gift wrapping and gift bags are free with any purchase.',
    'Winter collection \u2014 Winter Luxe, Rose Heat, Crystal Snow, Amber After Hours '
    '\u2014 is sold at the Splash prices above: $30 small, $50 large.',
])

box('CHECK BEFORE YOU RING', [
    'A "four-pack" is two different things. 4-Pack Mix Fragrance is $75. '
    '4 Fragrances + two 4 oz Butters is $80. Ask which one they mean.',
    'Lux Splash comes in her, him and unisex scents at the same price. The '
    'size is what changes the figure, not who it is for.',
])

c.setStrokeColorRGB(*RULE); c.setLineWidth(0.5)
c.line(L, 44, R, 44)
c.setFont('Helvetica', 8); c.setFillColorRGB(*MUTE)
c.drawString(L, 32, 'MAYJA SKIN  \u00b7  SIX-YEAR ANNIVERSARY  \u00b7  generated from the app, '
                    'not typed by hand')
c.drawRightString(R, 32, 'Selling stops at 9:00 PM')
c.save()
print('wrote %s  (%d products)' % (OUT, len(products)))
