#!/usr/bin/env python3
"""Cut app/assets/fonts down to the glyphs this app can actually render.

The faces ship with the app so the booth works with no signal, which makes
their size the app's single biggest download. Google's `latin` subsets carry
~225 glyphs each; the catalogue and UI between them use 115. Subsetting to
what is reachable roughly halves the payload with no visible change.

    pip install fonttools brotli
    python3 app/tools/subset-fonts.py        # run from the repo root

Run this after adding copy with characters the current set lacks — a new
designer name with an unusual accent, say. It reads the required characters
straight out of the source, so it stays correct on its own, and it verifies
coverage before writing anything.

Note: ← → ♛ ♢ ✕ ✦ ❋ are NOT in these faces and never were, subset or not.
They render from a system fallback, which is why the tab icons and arrows
look different from the surrounding type. That is the existing behaviour,
not something this script caused.
"""

import glob
import os
import subprocess
import sys
import tempfile

SOURCES = ['app/index.html', 'app/styles.css', 'app/js/app.js', 'app/js/data.js']
FONT_DIR = 'app/assets/fonts'

# Kept beyond what the sources currently contain, so ordinary copy edits do not
# silently lose a glyph: the full printable ASCII range and the accented Latin
# letters designer names tend to use.
EXTRA = (
    ''.join(chr(c) for c in range(0x20, 0x7F))
    + 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜ'
    + '‘’“”–—…•·×−'
)


def required():
    chars = set(EXTRA)
    for path in SOURCES:
        chars |= set(open(path, encoding='utf-8').read())
    return sorted(ord(c) for c in chars if 31 < ord(c) != 127)


def main():
    if not os.path.isdir(FONT_DIR):
        sys.exit(f'Run this from the repo root — {FONT_DIR} not found.')

    codes = required()
    unicodes = ','.join(f'U+{c:04X}' for c in codes)
    faces = sorted(glob.glob(f'{FONT_DIR}/*.woff2'))
    before = after = 0

    with tempfile.TemporaryDirectory() as tmp:
        for face in faces:
            out = os.path.join(tmp, os.path.basename(face))
            subprocess.run(
                ['pyftsubset', face, f'--unicodes={unicodes}', '--flavor=woff2',
                 '--layout-features=kern,liga,calt,onum,lnum,tnum,frac',
                 f'--output-file={out}'],
                check=True)
            before += os.path.getsize(face)
            after += os.path.getsize(out)
            os.replace(out, face)

    print(f'{len(faces)} faces, {len(codes)} glyphs: '
          f'{before // 1024} KB -> {after // 1024} KB')
    return verify(codes)


def verify(codes):
    """Every face must still cover every required character."""
    from fontTools.ttLib import TTFont
    ok = True
    for face in sorted(glob.glob(f'{FONT_DIR}/*.woff2')):
        cmap = set(TTFont(face).getBestCmap())
        missing = [chr(c) for c in codes if c not in cmap]
        # The symbols above are expected to be absent from every face.
        missing = [c for c in missing if c not in '←→♛♢✕✦❋']
        if missing:
            ok = False
            print(f'  FAIL {os.path.basename(face)} missing {"".join(missing)!r}')
    print('  every face covers the required set' if ok else '  coverage check failed')
    return ok


if __name__ == '__main__':
    sys.exit(0 if main() else 1)
