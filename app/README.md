# Your Mayja Match

The Mayja Skin fragrance matcher for Afro+ Fest, built from the Claude Design
prototype in `../project/Your Mayja Match.dc.html`.

Staff walk the floor with this on a phone or tablet, ask a customer what they
already wear (or run the 10-second vibe quiz), and hand back a ranked top three
with a layering suggestion and a fast checkout sheet.

## Running it

It is a static site with no build step and no dependencies. Open `index.html`,
or serve the folder:

```
python3 -m http.server -d app 8000     # then visit http://localhost:8000
```

Deploy by uploading this folder anywhere that serves static files (Netlify,
Vercel, GitHub Pages, S3). Nothing is server-side.

**It works with no signal.** Fonts, all imagery and every QR code are served
from this folder — the app makes zero external requests once loaded. That
matters at a festival where wifi is unreliable and someone is standing there
waiting to pay. On the booth devices, load the page once on good wifi and add
it to the home screen (`manifest.webmanifest` gives it an icon and full-screen
chrome); the browser cache carries it through the day.

## Layout

```
index.html                 shell + meta; everything renders into #app
styles.css                 all styling, incl. self-hosted @font-face rules
js/data.js                 the scent database — families, scents, designer
                           dupes, layering pairs, prices, staff cheat sheet
js/app.js                  state, screen templates, event handling
assets/img/                logo, CEO cutout, bottle badge, QR codes, upsell photo
assets/fonts/              Cormorant Garamond, Jost, Julius Sans One (woff2)
tools/build-assets.py      regenerates assets/img from ../project/
tools/bundle.py            flattens the app into one self-contained HTML file
manifest.webmanifest       add-to-home-screen metadata
```

`tools/bundle.py` exists because some hosts (an Artifact, an email attachment,
a USB stick) want a single document. It inlines the CSS, JS, images and the
`latin` font subsets as data URIs — about 0.8 MB, and behaves identically:

```
python3 app/tools/bundle.py mayja-match.html      # run from the repo root
```

## Screens

`MATCH` (home) · `search` · `quiz` · `results` · `FAMILIES` · `STAFF` · `PRICES`,
plus the PAY sheet and the Join modal as overlays. The current screen is in the
URL hash, so the hardware back button works: it closes an open overlay first,
then walks back a screen.

## Editing the catalogue

Everything a customer sees comes from `js/data.js` — no product name is
hard-coded anywhere else.

- **New scent** — add to `SCENTS` with an `f` pointing at a `FAMS` key. It
  appears immediately in the family strip, the Families screen, the staff cheat
  sheet, and becomes eligible for quiz results. `tags` control quiz scoring.
- **New designer fragrance customers ask for** — add to `DUPES` with `m` listing
  three `SCENTS` ids in rank order. It becomes searchable at once.
- **Prices** — edit `PRICES`.

Quiz scoring lives in `revealMatches()` in `js/app.js`: a family match counts 3,
each matching mood chip counts 2, and catalogue order breaks ties.

## The QR codes

`tools/build-assets.py` rebuilds `assets/img/` from the original uploads in
`../project/`, and finishes by decoding all three QRs to prove they still scan:

```
pip install pillow qrcode opencv-python-headless
python3 app/tools/build-assets.py        # run from the repo root
```

Currently verified to decode as:

| Code | Resolves to |
| --- | --- |
| Venmo | `venmo.com/code?user_id=2634345269428224618` |
| Zelle | `enroll.zellepay.com/qr-codes?…` (Madonna Campbell) |
| Instagram | `https://www.instagram.com/mayjaskin/` |
| Text us | `SMSTO:+14108419918:Hey, new Mayja Skin fan here!` |

The Venmo and Zelle codes are kept at their **native pixel size and aspect
ratio**. Resizing or squaring them softens the module edges and phones stop
reading them — that is exactly how the first build broke. If you replace a
payment QR, re-run the script and confirm the decode check passes before the
booth opens.

The Instagram QR is generated locally rather than pulled from a QR web service,
so the Follow card scans without internet.

## Staff toggles

At the bottom of the **STAFF** screen, under *Display*:

- **Afro+ Fest branding** — the purple fest badge and the glow behind the home
  hero. Off gives a pure Mayja black-and-gold look.
- **Reduce motion** — turns off the scroll fade/zoom animations.

Both persist per device in `localStorage`. The OS-level "reduce motion" setting
is honoured independently.

## Lead capture

There is no email form. "Join the Mayja list" and "Save your match" both show a
QR code that opens the customer's own Messages app with Madonna's number and
the message already written; sending it puts them in her thread list. The app
itself stores nothing, so the leads live in her phone, not in this codebase.

Beneath each code is a tap-through `sms:` link for whoever is already holding
the device. The number, the message and the link all come from four constants
at the top of `js/app.js` — change them there and re-run
`tools/build-assets.py` to regenerate the code.

The QR encodes `SMSTO:`, which is what phone cameras and scanner apps agree on
for "text this number with this message". The tap link uses `sms:…?&body=`,
the spelling both iOS and Android prefill from.

## Known limits

- Prices are hard-coded in `js/data.js` and are not shown on match cards, by
  design — results stay about the scent.
