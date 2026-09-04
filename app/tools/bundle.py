#!/usr/bin/env python3
"""Flatten app/ into one self-contained HTML file.

Used to publish the app as an Artifact, which serves a single document and
blocks every external request. CSS, JS, images and fonts are inlined as data
URIs, so the bundle behaves exactly like the multi-file app.

    python3 app/tools/bundle.py [out.html]      # run from the repo root

Only the `latin` font subsets are carried. The catalogue's accented copy
(Lancôme, Hermès, Sì, Olympéa) lives in U+0000-00FF, which `latin` covers;
dropping `latin-ext` saves roughly 250 KB of base64.

The artifact runtime supplies <!doctype>, <html>, <head> and <body>, so the
output is a fragment: <title>, <style>, the mount point, then the scripts.
"""

import base64
import os
import re
import sys

APP = 'app'
MIME = {'.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2'}


def data_uri(path):
    with open(path, 'rb') as fh:
        blob = base64.b64encode(fh.read()).decode('ascii')
    return f"data:{MIME[os.path.splitext(path)[1]]};base64,{blob}"


def read(*parts):
    with open(os.path.join(APP, *parts), encoding='utf-8') as fh:
        return fh.read()


def build():
    css = read('styles.css')

    # Drop the latin-ext @font-face blocks, then inline the rest.
    css = re.sub(r"@font-face \{[^}]*?-latin-ext\.woff2[^}]*?\}\n?", '', css)

    def inline_url(match):
        rel = match.group(1)
        return f"url('{data_uri(os.path.join(APP, rel))}')"

    css = re.sub(r"url\('(assets/[^']+)'\)", inline_url, css)

    js = read('js', 'data.js') + '\n' + read('js', 'app.js')

    # app.js builds src attributes as `IMG + 'name.png" alt="..."` — the string
    # literal runs past the filename, so splice the data URI in at the filename
    # and let the rest of the literal continue untouched.
    img_dir = os.path.join(APP, 'assets', 'img')
    js = js.replace("var IMG = 'assets/img/';", "var IMG = '';  // inlined by bundle.py")
    for name in sorted(os.listdir(img_dir), key=len, reverse=True):
        if name.startswith('icon-'):
            continue  # home-screen icons, referenced only by the manifest
        js = js.replace("IMG + '" + name, "'" + data_uri(os.path.join(img_dir, name)))

    leftover = re.findall(r"IMG \+ '([^']{0,40})", js)
    if leftover:
        sys.exit(f"Unresolved image references: {leftover}")

    return (
        '<title>Your Mayja Match</title>\n'
        '<meta name="description" content="Mayja Skin fragrance matcher for Afro+ Fest.">\n'
        f'<style>\n{css}\n</style>\n'
        '<div id="app"></div>\n'
        f'<script>\n{js}\n</script>\n'
    )


if __name__ == '__main__':
    if not os.path.isdir(APP):
        sys.exit('Run this from the repo root.')
    out = sys.argv[1] if len(sys.argv) > 1 else 'mayja-match.html'
    html = build()
    with open(out, 'w', encoding='utf-8') as fh:
        fh.write(html)
    print(f'{out}  {len(html.encode()) / 1024 / 1024:.2f} MB')
