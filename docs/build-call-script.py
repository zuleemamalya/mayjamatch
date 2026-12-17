# -*- coding: utf-8 -*-
"""
The call script for Zuleema's phone call with Madonna, two days out.

Printable, with room to write. Ordered by what blocks the build rather than
by topic: if the call gets cut short, the top of page one is what matters.
"""
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.lib.utils import ImageReader
import os

OUT = os.path.join(os.path.dirname(__file__), 'Madonna-Call-Script.pdf')
LOGO = os.path.join(os.path.dirname(__file__), '..', 'app', 'assets', 'img', 'mayja-logo.png')

W, H = LETTER
L, R = 62, W - 62
RED      = (0.62, 0.07, 0.15)
RED_LT   = (0.86, 0.33, 0.40)
INK      = (0.11, 0.10, 0.10)
MUTE     = (0.42, 0.40, 0.40)
RULE     = (0.80, 0.78, 0.78)

state = {'y': 0, 'page': 0, 'c': None}


def header():
    c = state['c']
    state['page'] += 1
    c.setFillColorRGB(*RED)
    c.rect(0, H - 16, W, 16, stroke=0, fill=1)
    c.rect(0, 0, W, 10, stroke=0, fill=1)
    if os.path.exists(LOGO):
        try:
            c.drawImage(ImageReader(LOGO), L, H - 74, height=34,
                        width=34 * 1.9, mask='auto', preserveAspectRatio=True)
        except Exception:
            pass
    c.setFont('Helvetica-Bold', 9)
    c.setFillColorRGB(*RED)
    c.drawString(L + 78, H - 54, 'CALL WITH MADONNA')
    c.setFont('Helvetica', 9)
    c.setFillColorRGB(*MUTE)
    c.drawString(L + 78, H - 67, 'Thursday 17 December  ·  two days out')
    state['y'] = H - 104


def footer():
    c = state['c']
    c.setStrokeColorRGB(*RULE)
    c.setLineWidth(0.5)
    c.line(L, 52, R, 52)
    c.setFont('Helvetica', 8)
    c.setFillColorRGB(*MUTE)
    c.drawString(L, 38, 'MAYJA SKIN  ·  SIX-YEAR ANNIVERSARY  ·  SAT 19 DEC')
    c.drawRightString(R, 38, '%02d' % state['page'])


def need(h):
    if state['y'] - h < 70:
        footer()
        state['c'].showPage()
        header()


def title(txt, sub=None):
    c = state['c']
    need(70)
    c.setFont('Helvetica-Bold', 21)
    c.setFillColorRGB(*INK)
    c.drawString(L, state['y'], txt)
    state['y'] -= 17
    if sub:
        c.setFont('Helvetica', 10)
        c.setFillColorRGB(*MUTE)
        c.drawString(L, state['y'], sub)
        state['y'] -= 14
    state['y'] -= 5


def section(n, txt, note=None):
    c = state['c']
    need(50)
    state['y'] -= 5
    c.setFont('Helvetica-Bold', 12.5)
    c.setFillColorRGB(*RED)
    c.drawString(L, state['y'], '%s  %s' % (n, txt))
    state['y'] -= 15
    if note:
        c.setFont('Helvetica-Oblique', 9)
        c.setFillColorRGB(*MUTE)
        for line in wrap(note, 9, R - L, 'Helvetica-Oblique'):
            c.drawString(L, state['y'], line)
            state['y'] -= 11
    state['y'] -= 2


def wrap(text, size, width, font='Helvetica'):
    from reportlab.pdfbase.pdfmetrics import stringWidth
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if stringWidth(t, font, size) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def ask(q, lines=1, say=None):
    """A question, optional suggested wording, then ruled space to write."""
    c = state['c']
    need(24 + lines * 15 + (12 if say else 0))
    c.setFont('Helvetica', 10.5)
    c.setFillColorRGB(*INK)
    for line in wrap(q, 10.5, R - L - 14):
        c.drawString(L + 12, state['y'], line)
        state['y'] -= 13
    if say:
        c.setFont('Helvetica-Oblique', 9)
        c.setFillColorRGB(*RED_LT)
        for line in wrap('"' + say + '"', 9, R - L - 20):
            c.drawString(L + 18, state['y'], line)
            state['y'] -= 11
    state['y'] -= 3
    c.setStrokeColorRGB(*RULE)
    c.setLineWidth(0.5)
    for _ in range(lines):
        c.line(L + 12, state['y'], R, state['y'])
        state['y'] -= 15
    state['y'] -= 3


def callout(heading, body):
    c = state['c']
    text = wrap(body, 10, R - L - 32)
    h = 34 + len(text) * 12
    need(h + 10)
    c.setFillColorRGB(0.99, 0.95, 0.95)
    c.setStrokeColorRGB(*RED)
    c.setLineWidth(1)
    c.rect(L, state['y'] - h + 12, R - L, h, stroke=1, fill=1)
    yy = state['y'] - 4
    c.setFont('Helvetica-Bold', 10)
    c.setFillColorRGB(*RED)
    c.drawString(L + 14, yy, heading)
    yy -= 14
    c.setFont('Helvetica', 10)
    c.setFillColorRGB(*INK)
    for line in text:
        c.drawString(L + 14, yy, line)
        yy -= 12
    state['y'] -= h + 6


c = pdfcanvas.Canvas(OUT, pagesize=LETTER)
state['c'] = c
header()

title('What we still need', 'Ordered by what stops the build. Top of this page first.')

callout('IF THE CALL IS SHORT, GET THESE FOUR',
        '1. The ticket buyer list, exported.   2. Cash App and PayPal handles.   '
        '3. Prices for the winter collection and advent calendar.   '
        '4. Does she have Square?')

section('1', 'The guest list', 'This one blocks the most work. Nothing else on the '
        'call takes priority over it.')
ask('Tickets were sold through mayjaskin.com. What actually runs that checkout '
    '— GoDaddy, Shopify, Square, something else?',
    say='When you log in to see who bought tickets, what site are you logging into?')
ask('Who has that login, and can we get into it today?')
ask('Can she export the buyers to a spreadsheet — names and emails? Today if possible.',
    say='Is there a Download or Export button on the orders or attendees page?')
ask('How many tickets sold? Is it actually sold out?')
ask('One ticket, one guest? Or do buyers bring a plus-one — and are those named anywhere?', 2)
ask('Will anyone be let in who did not buy a ticket — comps, vendors, her own people?', 2)

section('2', 'Things being sold that the app has never been told about',
        'From the run of show. If guests can buy it, it has to be in the till or '
        'it gets written on paper.')
ask('Winter collection, on sale from 6pm — which scents, how many, and the price of each?', 3)
ask('The 2027 subscription, presented at 6:30 — is it actually sold that night? '
    'What does it include, what does it cost, and is it paid monthly or up front?', 3)
ask('Advent calendar — price, and how many does she have?', 2)
ask('Any holiday bundles or gift sets? What is in them and what do they cost?', 2)
ask('Gift wrapping — free with purchase, or charged? How much?')

section('3', 'Taking payment', 'Venmo and Zelle already work. These are the gaps.')
ask('Cash App — what is her $cashtag?',
    say='Open Cash App, tap your profile, read me the $ name.')
ask('PayPal — what is her paypal.me link?')
ask('Does she have a Square account? If yes, her team can tap cards straight on '
    'their phones with no card reader.', 2)
ask('Stripe account — yes or no?')
ask('Who is handling cash, and is there a float to make change?', 2)

section('4', 'How the night actually runs')
ask('How many people will be selling, and on how many phones?')
ask('Should sales be tagged by table or station, so she can see afterwards which '
    'did what? (Takes ten seconds per phone to set up.)', 2)
ask('What should guests see the event called — "Six-Year Anniversary", '
    '"Red Hot Holiday Scent Soiree", or something else?', 2)
ask('Does the raffle need anything from the app, or is that all on paper?', 2)
ask('Does a customer get anything after paying — a text receipt, a printed one, '
    'or nothing at all?', 2)
ask('Selling stops at 9pm when the cash bar closes. Is that right?')

section('5', 'After the night')
ask('Which email tool does she send her mailing list from — Mailchimp, Klaviyo, '
    'something built into the website? We will need to put the new customers into it.', 3)

callout('WHAT HAPPENS NEXT',
        'The ticket export is the one thing worth staying on the phone for. '
        'Everything else can come by text or voice note afterwards. '
        'Prices are a five-minute change; the guest list is not.')

footer()
c.save()
print('wrote', OUT)
