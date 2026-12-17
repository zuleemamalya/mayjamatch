# Your Mayja Match

The Mayja Skin matcher and till for the Red Hot Holiday Scent Soirée,
built from the Claude Design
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
matters at a venue where wifi is unreliable and someone is standing there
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

`MATCH` (home) · `search` · `quiz` · `results` · `FAMILIES` · `STAFF` · `PRICES`
(which doubles as a tap-to-total calculator),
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
  three `SCENTS` ids in rank order. It becomes searchable at once. There are 113
  of them (62 her, 51 him); names must stay unique within a gender, since
  `pickDupe()` looks them up by name.
- **Prices** — edit `PRICES`. The PRICES screen reads the same list, so a new
  line is immediately tappable in the calculator.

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

## The bottle badge

The bottle standing in the overlap of the colour bubbles is cut out with
`rembg` (u2net segmentation) rather than colour-keyed — it is gold product on
warm backgrounds, which no chroma key separates cleanly. It renders taller than
the bubbles and overhangs them at both ends; `.orbs--sm` / `.orbs--md` in
`styles.css` size the container to the bottle, not the bubbles, so the overhang
is real space and never collides with the label beneath.

To swap in a different product shot, drop it at `project/uploads/bottle-hero.png`
and re-run `tools/build-assets.py`. With no such file the build cuts out
`project/assets/bottle-badge.png` from the original bundle instead. Needs
`pip install rembg onnxruntime`.

## Motion

Scroll fade/zoom animations are always on. The only thing that suppresses them
is the viewer's OS "reduce motion" accessibility setting, honoured in both
`styles.css` and `observeAnims()` in `js/app.js`. Soirée branding is always
shown.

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

## The price calculator

The PRICES screen is the till. Tapping a line adds one; the − beside a line
takes one off; the running total and item count stay pinned under the header
while the list scrolls, with CLEAR to reset. The cart lives in `state.cart`
(price index → quantity) and is deliberately not persisted — it should be empty
for the next customer.

The sticky offset comes from `--masthead-h` in `styles.css`, which has a
separate value under the phone breakpoint. If the header's height changes, that
variable has to change with it.

## Payments

The Venmo and Zelle codes are Madonna's own, exported from the apps. Both encode
https universal links, which is what makes a phone open the installed app rather
than a web page; the OPEN … APP buttons beneath them use the identical URLs, so
tapping and scanning land in the same place. A `venmo://` style custom scheme
would look more direct but phone cameras refuse to open one from a QR, so
scanning would silently fail.

Note the Zelle code credits `madonnacampbell6@gmail.com`, while the card shows
`410-841-9918` for anyone paying by hand. Both need to be enrolled with Zelle
for both routes to work.

## Known limits

- Prices are hard-coded in `js/data.js` and are not shown on match cards, by
  design — results stay about the scent.
