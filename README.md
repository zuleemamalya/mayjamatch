# Mayja Match

The matcher and till Mayja Skin staff carry at the Red Hot Holiday Scent
Soirée on 19 December. Ask a
customer what they already wear, or run the 10-second vibe quiz, and hand back a
ranked top three with a layering suggestion — then take payment without leaving
the screen.

**The app lives in [`app/`](app/) — see [`app/README.md`](app/README.md) for how
it works and how to change the catalogue.**

## What it does

- **"I have a favorite"** — type a designer fragrance and get the three Mayja
  scents closest to it by note. 113 fragrances mapped, 62 for her, 51 for him.
- **10-second quiz** — pick a scent family, tap up to two moods, get a top three.
- **Scent families** — browse the whole line by family; tap any scent to see it
  as a match card.
- **Staff cheat sheet** — the 10-second lookup table, full family sheets, the
  selling formula and memory tricks. Not customer-facing.
- **Price list** — doubles as the till: tap a line to ring it up, running total
  pinned under the header.
- **Fast checkout** — Venmo and Zelle codes that open the apps, plus Apple Pay
  and tap-to-pay details.
- **Lead capture** — a QR that opens the customer's Messages app with a text to
  Madonna already written.

## Running it

Static site, no build step, no dependencies:

```
python3 -m http.server -d app 8000     # http://localhost:8000
```

It makes **zero external requests** once loaded — fonts, imagery and every QR
code are served from the repo, so it keeps working when venue wifi doesn't.

## Deploying

`vercel.json` serves `app/` as the site root, so Vercel needs no configuration
beyond importing the repo. Any static host works the same way; just point it at
`app/`.

## Repo layout

```
app/                 the application (see app/README.md)
app/tools/           asset pipeline — image cutouts, QR generation and decode
                     checks, font subsetting, single-file bundler
project/             the original Claude Design handoff: prototype and source
                     imagery, kept so the asset pipeline can be re-run
chats/               the design conversation the app was built from
vercel.json          static hosting config
```

## Credits

Mayja Skin — Madonna Campbell, CEO. Built from a Claude Design prototype.

> "Wear Mayja Skin. Smell Expensive."
