# -*- coding: utf-8 -*-
"""
The card each seller gets before doors. One page, glanceable, printable.

Not a manual. Everything here is either a step they do once, a thing they say
to a guest, or a mistake that costs a sale.
"""
from reportlab.lib.pagesizes import LETTER
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.lib.utils import ImageReader
import os

OUT = os.path.join(os.path.dirname(__file__), 'Seller-Setup-Sheet.pdf')
LOGO = os.path.join(os.path.dirname(__file__), '..', 'app', 'assets', 'img', 'mayja-logo.png')

W, H = LETTER
L, R = 48, W - 48
RED, REDLT = (0.62, 0.07, 0.15), (0.86, 0.33, 0.40)
INK, MUTE, RULE = (0.11, 0.10, 0.10), (0.40, 0.38, 0.38), (0.82, 0.80, 0.80)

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


def band():
    c.setFillColorRGB(*RED)
    c.rect(0, H - 14, W, 14, stroke=0, fill=1)
    c.rect(0, 0, W, 9, stroke=0, fill=1)
    if os.path.exists(LOGO):
        try:
            c.drawImage(ImageReader(LOGO), L, H - 72, height=30, width=30 * 1.9,
                        mask='auto', preserveAspectRatio=True)
        except Exception:
            pass
    c.setFont('Helvetica-Bold', 17); c.setFillColorRGB(*INK)
    c.drawString(L + 72, H - 56, 'Selling tonight \u2014 set up your phone')
    c.setFont('Helvetica', 9.5); c.setFillColorRGB(*MUTE)
    c.drawString(L + 72, H - 69, 'Red Hot Holiday Scent Soir\u00e9e  \u00b7  Saturday 19 December  \u00b7  '
                                 'questions go to Ehi')


def head(txt):
    y[0] -= 8
    c.setFont('Helvetica-Bold', 11.5); c.setFillColorRGB(*RED)
    c.drawString(L, y[0], txt.upper())
    y[0] -= 5
    c.setStrokeColorRGB(*RULE); c.setLineWidth(0.6)
    c.line(L, y[0], R, y[0])
    y[0] -= 13


def step(n, txt, note=None):
    c.setFont('Helvetica-Bold', 10); c.setFillColorRGB(*RED)
    c.drawString(L + 2, y[0], str(n))
    c.setFont('Helvetica', 10.5); c.setFillColorRGB(*INK)
    for i, line in enumerate(wrap(txt, 10.5, R - L - 22)):
        c.drawString(L + 18, y[0], line); y[0] -= 11.8
    if note:
        c.setFont('Helvetica-Oblique', 9); c.setFillColorRGB(*MUTE)
        for line in wrap(note, 9, R - L - 22, 'Helvetica-Oblique'):
            c.drawString(L + 18, y[0], line); y[0] -= 10
    y[0] -= 2


def bullet(txt, bold_lead=None):
    c.setFillColorRGB(*RED); c.circle(L + 5, y[0] + 3, 1.7, stroke=0, fill=1)
    x = L + 16
    if bold_lead:
        c.setFont('Helvetica-Bold', 10.5); c.setFillColorRGB(*INK)
        c.drawString(x, y[0], bold_lead)
        x += stringWidth(bold_lead, 'Helvetica-Bold', 10.5)
    c.setFont('Helvetica', 10.5); c.setFillColorRGB(*INK)
    avail = R - x
    lines = wrap(txt, 10.5, avail)
    if lines:
        c.drawString(x, y[0], lines[0]); y[0] -= 11.8
        for line in lines[1:]:
            c.drawString(L + 16, y[0], line); y[0] -= 11.8
    y[0] -= 1.5


def warn(title, body):
    y[0] -= 5          # clearance: the box was clipping the bullet above it
    lines = wrap(body, 10, R - L - 28)
    h = 30 + len(lines) * 12
    c.setFillColorRGB(0.99, 0.94, 0.94); c.setStrokeColorRGB(*RED); c.setLineWidth(1.1)
    c.rect(L, y[0] - h + 12, R - L, h, stroke=1, fill=1)
    yy = y[0] - 3
    c.setFont('Helvetica-Bold', 10.5); c.setFillColorRGB(*RED)
    c.drawString(L + 13, yy, title); yy -= 14
    c.setFont('Helvetica', 10); c.setFillColorRGB(*INK)
    for line in lines:
        c.drawString(L + 13, yy, line); yy -= 12
    y[0] -= h + 8


band()

# ---------------------------------------------------------------- the link
c.setFillColorRGB(0.13, 0.04, 0.06)
c.roundRect(L, y[0] - 30, R - L, 40, 8, stroke=0, fill=1)
c.setFont('Helvetica', 8.5); c.setFillColorRGB(0.85, 0.80, 0.70)
c.drawString(L + 14, y[0] + 1, 'OPEN THIS ON YOUR PHONE')
c.setFont('Helvetica-Bold', 17); c.setFillColorRGB(0.97, 0.89, 0.68)
c.drawString(L + 14, y[0] - 18, 'mayja-match.vercel.app')
y[0] -= 50

head('Do this once, before doors')
step(1, 'Open the link above in your normal browser.',
     'Not a private or incognito tab. If the wifi drops, the app holds your '
     'sales on the phone until it is back \u2014 a private tab can throw them away.')
step(2, 'Add it to your home screen, so it opens like an app and you are not '
        'hunting for a tab mid-queue.')
step(3, 'Tap STAFF, and name this phone where it says "This phone" \u2014 '
        'Front table, Back table, whatever you are.')
step(4, 'If GoDaddy Commerce is signed in on your phone, tap STAFF and tick '
        '"GoDaddy Commerce is signed in here".',
     'Tap to Pay stays hidden until you do, so nobody offers a card they cannot take. '
     'If you forget, the checkout tells you and takes you straight there.')
step(5, 'Ring up a pretend sale and cancel it, so your first real one is not '
        'your first ever one.')

head('Taking a sale')
bullet('tap what they are buying, then CHECK OUT.', 'SELL \u2014 ')
bullet('the total already has the 6% Maryland tax in it. Nothing to add.')
bullet('show the code. The amount is already in it \u2014 they just scan.', 'Venmo \u2014 ')
bullet('show the code, then read them the total to type. Zelle cannot carry an '
       'amount, so tap the total to copy it if you are sending it to them.', 'Zelle \u2014 ')
bullet('key the total into GoDaddy Commerce and tap their card on the back '
       'of your phone. Tap the total on screen to copy it first \u2014 $318.00 typed '
       'as $31.80 is the mistake nobody notices until the books are short.',
       'Tap to Pay \u2014 ')
bullet('take it and tap PAID.', 'Cash \u2014 ')
bullet('then their name and email, then SAVE. That is her list for next year.', 'Tap PAID \u2014 ')

head('Say these')
bullet('Gift wrapping and a gift bag are free with anything. Offer them \u2014 people '
       'do not know and it is why they buy the second one.')
bullet('Advent calendar: there are only four. Check before you promise one.')
bullet('Subscription box: tick the box at checkout and Madonna writes to them in January.')
bullet('Not buying tonight? Still get them on the list: MATCH tab, then '
       '"Join the Mayja list". It works without a sale.')

warn('IF IT SAYS "SAVED ON THIS PHONE"',
     'That is fine. The sale is safe and uploads itself when the signal comes back. '
     'Do not close the app, clear your browser, or reset anything \u2014 that is the only '
     'way to actually lose it. If the app will not load at all, use another seller\u2019s '
     'phone and tell Ehi.')

head('Tonight only \u2014 nobody has sold these before')

import json as _json
_items = [
    ('Advent Calendar', '$220', 'only 4 \u2014 5 full sizes + 24 minis'),
    ('4 Fragrances + two 4 oz Butters', '$80', ''),
    ('2 oz Fragrance + 8 oz Body Butter', '$60', ''),
    ('8-Piece Mini Fragrance Collection', '$40', ''),
    ('Body Balm + 1 oz Fragrance', '$30', ''),
    ('Four-Pack of 4 oz Body Butters', '$30', ''),
]
c.setFont('Helvetica', 10)
for name, price, note in _items:
    c.setFillColorRGB(*INK); c.setFont('Helvetica', 10.5)
    c.drawString(L + 4, y[0], name)
    c.setFont('Helvetica-Bold', 10.5); c.setFillColorRGB(*RED)
    c.drawString(L + 268, y[0], price)
    if note:
        c.setFont('Helvetica-Oblique', 9); c.setFillColorRGB(*MUTE)
        c.drawString(L + 312, y[0], note)
    y[0] -= 12.2
y[0] -= 2
c.setFont('Helvetica-Oblique', 9); c.setFillColorRGB(*MUTE)
for line in wrap('Winter collection \u2014 Winter Luxe, Rose Heat, Crystal Snow, Amber After '
                 'Hours \u2014 is sold at the usual Splash prices: $30 small, $50 large. '
                 'The app lists every scent under FAMILIES if you get stuck.',
                 9, R - L - 8, 'Helvetica-Oblique'):
    c.drawString(L + 4, y[0], line); y[0] -= 11

c.setStrokeColorRGB(*RULE); c.setLineWidth(0.5)
c.line(L, 44, R, 44)
c.setFont('Helvetica', 8); c.setFillColorRGB(*MUTE)
c.drawString(L, 32, 'MAYJA SKIN  \u00b7  SIX-YEAR ANNIVERSARY  \u00b7  Wear Mayja Skin. Smell Expensive.')
c.drawRightString(R, 32, 'Selling stops at 9:00 PM')
c.save()
print('wrote', OUT)
