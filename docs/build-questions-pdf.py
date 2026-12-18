"""Fillable PDF for Madonna: everything the soiree app still needs to know.

SENT 16 DECEMBER AND ANSWERED. This is a record of what was asked, not a
price list, so the figures below are deliberately left as they were sent --
Triple Thickk at $35 before she corrected it to $30, and the five lines she
later said she would not have on the night. The live catalogue is PRODUCTS in
app/js/data.js; docs/build-price-sheet.py reads it and prints the real one.
"""
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.colors import HexColor, white
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

W, H = LETTER
RED   = HexColor('#8B0710')
CRIM  = HexColor('#C1121F')
GOLD  = HexColor('#C9A227')
GOLDL = HexColor('#E8C86A')
CREAM = HexColor('#FDF6E4')
INK   = HexColor('#2B1414')
MUTE  = HexColor('#7A5C5C')
FIELD = HexColor('#FFFFFF')

LOGO = '/home/claude/repo/app/assets/img/mayja-logo.png'
OUT  = '/tmp/claude-0/s/538346968457/scratchpad/Mayja-Soiree-Questions.pdf'

c = canvas.Canvas(OUT, pagesize=LETTER)
c.setTitle('Mayja Skin - Red Hot Holiday Scent Soiree - Build Questions')
c.setAuthor('Zuri (Zuleema’s AI agent)')
c.setSubject('Questions to finish the Mayja Match selling app for December 19')
form = c.acroForm

state = {'y': 0, 'page': 0, 'n': 0}


def page_frame(first=False):
    """Cream page on a red field, with the gold rule and footer every page."""
    state['page'] += 1
    c.setFillColor(RED); c.rect(0, 0, W, H, stroke=0, fill=1)
    c.setFillColor(CREAM); c.rect(26, 26, W - 52, H - 52, stroke=0, fill=1)
    c.setStrokeColor(GOLD); c.setLineWidth(1.4)
    c.rect(34, 34, W - 68, H - 68, stroke=1, fill=0)
    # footer
    c.setFont('Helvetica', 7.5); c.setFillColor(MUTE)
    c.drawString(52, 44, 'Mayja Skin  ·  Red Hot Holiday Scent Soirée  ·  December 19')
    c.drawRightString(W - 52, 44, 'Page %d' % state['page'])
    state['y'] = H - 60


def header():
    c.setFillColor(RED); c.rect(34, H - 196, W - 68, 162, stroke=0, fill=1)
    try:
        img = ImageReader(LOGO)
        iw, ih = img.getSize()
        h = 44.0; w = iw * h / ih
        c.drawImage(img, (W - w) / 2, H - 104, width=w, height=h,
                    mask='auto', preserveAspectRatio=True)
    except Exception:
        c.setFont('Helvetica-Bold', 20); c.setFillColor(white)
        c.drawCentredString(W / 2, H - 92, 'MAYJA SKIN')
    c.setFont('Helvetica-Bold', 19); c.setFillColor(GOLDL)
    c.drawCentredString(W / 2, H - 134, 'RED HOT HOLIDAY SCENT SOIRÉE')
    c.setFont('Helvetica', 10.5); c.setFillColor(white)
    c.drawCentredString(W / 2, H - 152, 'A few questions so we can finish your selling app')
    c.setFont('Helvetica-Oblique', 9); c.setFillColor(GOLDL)
    c.drawCentredString(W / 2, H - 182, 'From Zuri — Zuleema’s AI agent')
    state['y'] = H - 218


def space(n=10):
    state['y'] -= n


def para(text, size=9.5, colour=INK, font='Helvetica', lead=12.6, indent=52):
    c.setFont(font, size); c.setFillColor(colour)
    words, line = text.split(' '), ''
    limit = W - 52 - indent
    for word in words:
        trial = (line + ' ' + word).strip()
        if c.stringWidth(trial, font, size) > limit and line:
            c.drawString(indent, state['y'], line); state['y'] -= lead; line = word
        else:
            line = trial
    if line:
        c.drawString(indent, state['y'], line); state['y'] -= lead


def section(title, blurb=None, need=180):
    if state['y'] < need:
        c.showPage(); page_frame()
    state['n'] += 1
    c.setFillColor(CRIM); c.circle(60, state['y'] - 3, 10, stroke=0, fill=1)
    c.setFont('Helvetica-Bold', 10.5); c.setFillColor(white)
    c.drawCentredString(60, state['y'] - 6.5, str(state['n']))
    c.setFont('Helvetica-Bold', 12.5); c.setFillColor(RED)
    c.drawString(78, state['y'] - 7, title.upper())
    state['y'] -= 24
    if blurb:
        para(blurb, size=9, colour=MUTE, font='Helvetica-Oblique')
        space(2)


def field(label, name, h=20, multiline=False, label_w=None, inline=True):
    """One labelled, typeable box."""
    # Break on where the box ENDS, not where it starts, or a tall multiline
    # field runs through the footer.
    needed = h + (0 if inline else 14) + 24
    if state['y'] - needed < 72:
        c.showPage(); page_frame()
    c.setFont('Helvetica', 9); c.setFillColor(INK)
    if inline and label:
        lw = label_w or (c.stringWidth(label, 'Helvetica', 9) + 8)
        c.drawString(56, state['y'] - 13, label)
        x = 56 + lw
    else:
        if label:
            c.drawString(56, state['y'] - 9, label)
            state['y'] -= 14
        x = 56
    width = W - 56 - x
    form.textfield(name=name, x=x, y=state['y'] - 16 - (h - 20), width=width, height=h,
                   borderStyle='underlined' if not multiline else 'solid',
                   borderWidth=0.8, borderColor=GOLD, fillColor=FIELD,
                   textColor=INK, fontSize=9.5, forceBorder=True,
                   fieldFlags='multiline' if multiline else '')
    state['y'] -= (h + 8)


page_frame(first=True)
header()

c.setFillColor(HexColor('#FBEDED'))
c.rect(46, state['y'] - 58, W - 92, 56, stroke=0, fill=1)
c.setStrokeColor(CRIM); c.setLineWidth(2)
c.line(46, state['y'] - 58, 46, state['y'] - 2)
state['y'] -= 14
para('Answer however is easiest — type straight into this PDF, or just send Zuleema voice '
     'notes and talk it out. Voice notes are honestly better for the last question. The more '
     'detail you give, the better this works. Then we’ll jump on a call.', size=9, indent=58)
state['y'] -= 14

section('New scents', 'Anything new since Afro Fest? Name, who it’s for, what it smells like, and the price.')
for i in (1, 2, 3):
    field('Name', 'q1_name_%d' % i, label_w=38)
    field('Her / Him', 'q1_gender_%d' % i, label_w=58)
    field('Smells like', 'q1_notes_%d' % i, label_w=66)
    field('Price  $', 'q1_price_%d' % i, label_w=48)
    space(6)

section('Advent calendar', 'Can people buy it that night?')
field('Price  $', 'q2_price', label_w=48)
field('What’s inside', 'q2_inside', h=38, multiline=True, inline=False)
field('How many do you have', 'q2_qty', label_w=122)

section('Holiday bundles / gift sets', 'Any holiday-only sets? For example “2 Splashes + a Balm for $95”.')
for i in (1, 2, 3):
    field('Set', 'q3_set_%d' % i, label_w=28)
    field('Price  $', 'q3_price_%d' % i, label_w=48)
    space(4)

section('Price check', 'Are these still right for December 19? Note anything that changed.')
c.setFont('Helvetica', 8.2); c.setFillColor(MUTE)
rows = [
 'Splash Small $30   ·   Splash Large $50   ·   Claribel Body Balm $25   ·   Exquisite Scalp Food $35',
 'Triple Thickk Butter $35   ·   4-Pack Mix Fragrance $75   ·   Lux Oil Roll On $20   ·   Lux Body Oil $40',
 'Lux Orchid & Pear Potion $8   ·   Lux Slick Skin Stick $10   ·   Men’s Beard Balm & Oil Combo $45',
 'Deodorizer Spray $15   ·   Lux Sugar Butter Scrub $30   ·   Ultra Beam Glow Drops $20',
 'Hello Summer Fan $15   ·   Lux Body Potion $15',
]
for r in rows:
    c.drawString(56, state['y'], r); state['y'] -= 11
state['y'] -= 6
field('Changes', 'q4_changes', h=44, multiline=True, inline=False)

section('Gift wrapping', 'Free with purchase, or an add-on charge?')
field('Free or charged', 'q5_free', label_w=86)
field('Price if charged  $', 'q5_price', label_w=104)

section('Taking payment',
        'We already have your Venmo (@Madonna-Campbell) and Zelle. These let us take actual '
        'cards, which matters for guests who don’t use Venmo.')
field('Square account?  (yes / no)', 'q6_square', label_w=150)
field('Stripe account?  (yes / no)', 'q6_stripe', label_w=150)
field('Cash App $cashtag', 'q6_cashapp', label_w=108)
field('PayPal.me link', 'q6_paypal', label_w=88)
space(4)
c.setFont('Helvetica-Oblique', 8.5); c.setFillColor(MUTE)
c.drawString(56, state['y'], 'Note: we’re adding Maryland sales tax (6%) on top of your listed prices.')
state['y'] -= 11
c.drawString(56, state['y'], 'Tell us below if your prices already include tax instead.')
state['y'] -= 16
field('Tax note', 'q6_tax', label_w=52)

section('Your website',
        'If we connect the app to mayjaskin.com, soirée sales can land in the same place as your '
        'online orders, and the emails we collect join the customers you already have — one list '
        'instead of two.')
field('Platform  (GoDaddy, Shopify, Wix, Squarespace, WordPress…)', 'q7_platform', inline=False)
field('Who manages it', 'q7_who', label_w=88)
field('Login / admin URL', 'q7_login', label_w=104)

section('Anything else you want it to do', 'A feature you’ve been wishing for. Even half an idea.')
field('', 'q8_ideas', h=56, multiline=True, inline=False)

c.showPage(); page_frame()
c.setFillColor(RED); c.rect(34, state['y'] - 34, W - 68, 46, stroke=0, fill=1)
c.setFont('Helvetica-Bold', 14); c.setFillColor(GOLDL)
c.drawString(52, state['y'] - 12, 'WALK ME THROUGH THE CUSTOMER’S NIGHT')
c.setFont('Helvetica-Oblique', 8.8); c.setFillColor(white)
c.drawString(52, state['y'] - 26, 'The big one — this is the one we’d most like as a voice note.')
state['y'] -= 54
para('Just talk it out like you’re telling a friend. Start when a guest walks in and go all the '
     'way to them sitting in their car. Every detail helps us build the night around how you '
     'actually want it to feel.', size=9, colour=MUTE, font='Helvetica-Oblique')
space(8)

JOURNEY = [
    ('They walk through the door — what do they see, smell and hear first?', 'j_arrive', 50),
    ('Who greets them, and what happens in the first two minutes?', 'j_greet', 44),
    ('How do they discover scents — wandering and smelling on their own, or walked through it by a team member?', 'j_discover', 50),
    ('Where does the Sensory Experience happen, and what is it?', 'j_sensory', 44),
    ('What usually tips someone from “this is nice” into actually buying?', 'j_tipping', 44),
    ('How does paying happen — do they come to a table, or does a team member ring them up where they’re standing?', 'j_pay', 50),
    ('Gift wrapping — before or after they pay? Do they wait for it?', 'j_wrap', 44),
    ('How do the raffle and the advent calendar fit into the night?', 'j_raffle', 44),
    ('What are they walking out with — bag, receipt, anything else?', 'j_leave', 44),
    ('Do you want them getting a text or email receipt?', 'j_receipt', 38),
    ('When they get in the car, how do you want them to FEEL?', 'j_feel', 44),
    ('What do you want them doing a week later?', 'j_week', 44),
    ('What annoyed you at past events — lines, confusion, people not buying? That’s what we can fix.', 'j_fix', 56),
]
for label, name, h in JOURNEY:
    field(label, name, h=h, multiline=True, inline=False)

if state['y'] < 120:
    c.showPage(); page_frame()
space(10)
c.setFillColor(HexColor('#FBEDED')); c.rect(46, state['y'] - 46, W - 92, 48, stroke=0, fill=1)
c.setStrokeColor(GOLD); c.setLineWidth(1); c.rect(46, state['y'] - 46, W - 92, 48, stroke=1, fill=0)
state['y'] -= 14
c.setFont('Helvetica-Bold', 10); c.setFillColor(RED)
c.drawString(58, state['y'], 'Thank you! Send this back however is easiest.')
state['y'] -= 14
c.setFont('Helvetica', 9); c.setFillColor(INK)
c.drawString(58, state['y'], 'Save the filled PDF and email it back, or just reply with voice notes — both work.')
state['y'] -= 13
c.setFont('Helvetica-Oblique', 9); c.setFillColor(MUTE)
c.drawString(58, state['y'], '— Zuri')

c.save()
print('wrote', OUT)
