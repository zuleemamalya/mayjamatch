#!/usr/bin/env python3
"""Rebuild app/assets/img from the Claude Design handoff bundle in project/.

Run from the repo root after replacing a source file (new logo, new QR
screenshot, new CEO photo):

    pip install pillow qrcode
    python3 app/tools/build-assets.py

The two payment QRs are the delicate part. They are flattened onto white and
kept at their NATIVE pixel size and aspect ratio — resampling or squaring them
softens the module edges and phones stop reading them. If you touch that step,
re-run the decode check at the bottom before the booth opens.
"""

import os
import sys

from PIL import Image

SRC = 'project'
OUT = 'app/assets/img'


def load(rel):
    return Image.open(os.path.join(SRC, rel))


def fit_h(im, height):
    width = max(1, round(im.width * height / im.height))
    return im.resize((width, height), Image.LANCZOS)


def save(im, name, colors=None):
    path = os.path.join(OUT, name)
    if colors:
        im = im.quantize(colors=colors, method=Image.FASTOCTREE).convert('RGBA')
    im.save(path, optimize=True)
    return path


# Drop a product shot here and the build cuts it out and uses it as the badge
# that sits in the overlap of the colour bubbles. Falls back to the crop from
# the original handoff bundle when the file is absent.
BOTTLE_SRC = 'uploads/bottle-hero.png'
BOTTLE_FALLBACK = 'assets/bottle-badge.png'


def build_bottle():
    """The bottle standing in the Venn overlap. Rendered up to 80px tall, so
    340px covers it at 4x on a retina tablet."""
    src = os.path.join(SRC, BOTTLE_SRC)
    if not os.path.exists(src):
        src = os.path.join(SRC, BOTTLE_FALLBACK)
        print(f'  (no {BOTTLE_SRC} — cutting out {BOTTLE_FALLBACK} instead)')

    try:
        from rembg import remove, new_session
    except ImportError:
        sys.exit('pip install rembg onnxruntime to cut out the bottle')

    # The bottle is gold on a gold background, so a colour key cannot separate
    # them — this needs real segmentation.
    cut = remove(Image.open(src).convert('RGBA'),
                 session=new_session('u2net'),
                 alpha_matting=True,
                 alpha_matting_foreground_threshold=240,
                 alpha_matting_background_threshold=15,
                 alpha_matting_erode_size=8)

    bbox = cut.getchannel('A').getbbox()
    if bbox:
        cut = cut.crop(bbox)
    save(fit_h(cut, 340), 'bottle-badge.png')
    print(f'  bottle cut out -> {cut.size[0]}x{cut.size[1]}')


def build():
    os.makedirs(OUT, exist_ok=True)

    # Logo: 54px tall in the header (44px on phones), so 170px covers 3x.
    save(fit_h(load('assets/mayja-logo-hd.png'), 170), 'mayja-logo.png', colors=128)

    build_bottle()

    # CEO cutout next to "Join the Mayja list": 44–46px.
    save(fit_h(load('assets/ceo.png'), 200), 'ceo.png', colors=192)

    # Payment QRs — native size, native aspect, flattened onto white.
    for rel, name, colors in [('assets/venmo-qr-hd.png', 'qr-venmo.png', 16),
                              ('assets/zelle-qr-hd.png', 'qr-zelle.png', None)]:
        im = load(rel).convert('RGBA')
        flat = Image.new('RGBA', im.size, (255, 255, 255, 255))
        flat.alpha_composite(im)
        flat = flat.convert('RGB')
        if colors:
            flat = flat.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE)
        flat.save(os.path.join(OUT, name), optimize=True)

    # Both of these are generated here rather than fetched from a QR web
    # service, so they still scan when the festival wifi doesn't cooperate.
    #
    # The lead-capture code uses SMSTO:, the ZXing convention — it is the form
    # phone cameras and scanner apps agree on for "open a text to this number
    # with this message". A plain sms: URI is read inconsistently, especially
    # the prefilled body.
    import qrcode
    codes = [
        ('qr-instagram.png', 'https://www.instagram.com/mayjaskin/'),
        ('qr-sms.png', "SMSTO:+14108419918:Hi Madonna! I'm at the Red Hot Holiday "
                        "Soiree - please add me to the Mayja Skin list."),
    ]
    for name, payload in codes:
        qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,
                           box_size=16, border=3)
        qr.add_data(payload)
        qr.make(fit=True)
        qr.make_image(fill_color='#0c0906', back_color='white').convert('RGB').resize(
            (520, 520), Image.NEAREST).save(os.path.join(OUT, name), optimize=True)

    # Body-care upsell photo on the results screen: 120px-wide cover slot.
    balm = load('uploads/Screenshot 2026-09-02 at 10.08.21 PM.png').convert('RGB')
    balm.resize((360, round(360 * balm.height / balm.width)), Image.LANCZOS).save(
        os.path.join(OUT, 'balm.jpg'), quality=86, optimize=True, progressive=True)

    # Home-screen icons.
    logo = load('assets/mayja-logo-hd.png').convert('RGBA')
    for px in (192, 512):
        pad = round(px * 0.14)
        icon = Image.new('RGBA', (px, px), (12, 9, 6, 255))
        mark = logo.copy()
        mark.thumbnail((px - pad * 2, px - pad * 2), Image.LANCZOS)
        icon.alpha_composite(mark, ((px - mark.width) // 2, (px - mark.height) // 2))
        icon.save(os.path.join(OUT, f'icon-{px}.png'), optimize=True)


def verify():
    """Confirm every QR still decodes. Requires opencv-python-headless."""
    try:
        import cv2
    except ImportError:
        print('! opencv-python-headless not installed — skipping QR decode check')
        return True

    detector = cv2.QRCodeDetector()
    ok = True
    for name, expect in [('qr-venmo.png', 'venmo.com'),
                         ('qr-zelle.png', 'zellepay.com'),
                         ('qr-instagram.png', 'instagram.com/mayjaskin'),
                         ('qr-sms.png', 'SMSTO:+14108419918:')]:
        text, _, _ = detector.detectAndDecode(cv2.imread(os.path.join(OUT, name)))
        good = bool(text) and expect in text
        ok = ok and good
        print(f"  {'ok  ' if good else 'FAIL'} {name} -> {text[:60] if text else 'NO DECODE'}")
    return ok


if __name__ == '__main__':
    if not os.path.isdir(SRC):
        sys.exit(f'Run this from the repo root — {SRC}/ not found.')
    build()
    for f in sorted(os.listdir(OUT)):
        print(f.ljust(20), os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
    print('\nQR decode check:')
    sys.exit(0 if verify() else 1)
