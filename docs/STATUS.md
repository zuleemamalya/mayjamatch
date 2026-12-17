# Where this stands — 17 December 2026

Written so a fresh session, or anyone picking this up, can start without
re-deriving any of it. The event is **Saturday 19 December 2026**.

## What the app is now

It was the Afro+ Fest matcher (built 4 September, during the festival). For the
**Red Hot Holiday Scent Soirée** it also has to take money, on several phones at
once, in a room where the wifi may not hold. It now does both.

- `app/js/data.js` — scent catalogue **and** everything that changes between
  events: `EVENT`, `TAX`, `PRODUCTS`, `PENDING`, `PAY`, `SUPABASE`.
- `app/js/store.js` — cart maths in cents, payment links, the offline queue.
  No DOM in here.
- `app/js/app.js` — screens and handlers.
- `app/js/vendor/qrcode.js` — MIT, Kazuhiko Arase. Draws the payment codes on
  the phone, so no network is needed to produce one.

## Verified, and how

Not "looks right" — these were actually exercised:

- Cart maths and Maryland tax to the cent ($68 → $4.08 → $72.08).
- **The QR the app renders was screenshotted and decoded back**, and came out as
  the exact Venmo URL with the exact amount. Re-checked after the colour change.
- Offline queue: survives a dead network, survives closing the app, uploads on
  next open, and a duplicate clears instead of retrying forever.
- The shipped Supabase key can insert but **reads back zero rows** — confirmed
  by impersonating the `anon` role against the live database.
- `UNIQUE (client_order_id)` exists, so a retry cannot double-book a sale. A
  duplicate raises `23505`, which PostgREST returns as HTTP 409, which the
  store treats as success.
- Layout at 360 / 390 / 820px: no clipping, no horizontal scroll.
- Text contrast on the red ground: lowest is 4.99:1, most are AAA.
- The logo renders untouched (no filter, tint, blend or opacity) on all six
  screens it appears on, at its true aspect ratio.

## The login wall — found and fixed 17 December

All three Vercel projects had **Vercel Authentication on** (`ssoProtection`,
scoped `all_except_custom_domains`, and there is no custom domain). Anyone
opening the URL got a Vercel sign-in page instead of the app. It is Vercel's
default for new projects, so it had been that way since 4 September — the app
was very probably never publicly reachable at Afro+ Fest either.

Turned **off** on `mayja-match` on 17 December. Confirmed `enabled: false` with
the three `*.vercel.app` domains intact.

This is also why checking on a phone would not have caught it: a phone already
signed into Vercel loads the page fine and shows nothing wrong. It has to be
checked **signed out, or in a private window**.

## Verified on the live site

Fetched `https://mayja-match.vercel.app` server-side through Vercel and got
HTTP 200 with the current build: the soirée title, `theme-color #140508`, and
all four scripts including `js/vendor/qrcode.js` and `js/store.js`. Fetched
`js/store.js` too and it is the current source, `event_key` RPC parameter and
409 handling included.

## Confirmed on a real phone — 17 December

Zuleema opened `https://mayja-match.vercel.app` signed out: **the app loaded**,
and **scanning the Venmo code opened Venmo with the amount already filled in**.

That closes the last link in the chain. Everything from tapping a product to a
customer seeing the right figure in Venmo has now been exercised end to end, on
real hardware, by a person — not inferred.

## New from Madonna's team brief — 17 December

The event is the **six-year anniversary**; the brief calls it a "Holiday scent
experience". The app currently says "Red Hot Holiday Scent Soiree". Worth
settling which name guests should see.

Three things in that brief the app has never been told about:

**Guest check-in.** "Greet guests and check in by name using the searchable app
once distributed. Confirm the correct record, mark arrival once and escalate
duplicates or unlisted guests to Ehi." The app has no guest list, no search by
name and no arrival marking. Confirmed with Zuleema that this *is* meant to be
this app. **Tickets were sold through mayjaskin.com and are believed sold out**,
so the list lives in whatever platform runs that checkout — still unidentified.

Plan: export the buyers to CSV and import them, rather than integrating live
with the ticketing platform. A static list in the database cannot fail at the
door; an integration can, and there is no time to test one. The brief already
assumes a printed backup sorted by last name, so a fixed list is the expected
shape. Add a walk-up path for Ehi's "unlisted guests".

**Two products not in the till.** The winter collection goes on sale at 6:00 PM
after the model presents it, and the 2027 subscription is presented at 6:30.
Neither has scents, prices or terms recorded anywhere yet.

**Selling stops at 9:00 PM**, when the cash bar closes.

Confirmed harmless: the four sensory-experience scents (Supernova, Bubbly
Mimosa, Miami Heat, Amber Fluff) are all already in the catalogue.

The outstanding questions are gathered in `docs/Madonna-Call-Script.pdf`.

## Waiting on Madonna

All four are in `docs/Mayja-Soiree-Questions.pdf`, emailed 16 December
(and again 17 December, correcting a wrong weekday in the first).

| # | Needed | Where it goes |
|---|--------|---------------|
| 6 | Cash App `$cashtag` | `PAY.cashapp.handle`, set `on: true` |
| 6 | PayPal.me link | `PAY.paypal.handle`, set `on: true` |
| 6 | Square / Stripe yes-no | changes what else gets built |
| 2,3,5 | Advent calendar, bundle and gift-wrap prices | `PENDING` in `data.js`, set `p` and `on: true` |

Each is a one-line change. Nothing else needs touching.

Zelle is deliberately manual: it cannot carry an amount in a link, by design.

## Infrastructure, and what is blocked

**Supabase** — project `pmkoeojapfedsixyvwto`, tables `orders` and `contacts`,
insert-only RLS, plus `event_totals(event_key text)`, a `SECURITY DEFINER`
aggregate with no PII. Both tables are **empty**; test rows were cleaned out on
17 December.

**Vercel** — three projects all build this one repo. Keep **`mayja-match`**
(`mayja-match.vercel.app`, login wall now off). `mayjamatch` and
`mayja-match-fest` are leftovers from a troubleshooting burst on 4 September
and are **still to be deleted by hand** — Vercel requires a human to confirm a
project deletion, so no tool can do it.

The connector was project-scoped and could see only `brain-dashboard` and
`face-card-studio`. Re-authorized on 17 December with access to all projects;
it took effect immediately, without restarting the session.

**Blocked hosts** in the session that built this. `mayja-match.vercel.app` is
no longer among them in practice — Vercel's own fetch reaches it server-side,
which is how the live site was finally checked. Still unreachable directly:

- `pmkoeojapfedsixyvwto.supabase.co` — exercise the real REST path rather than
  a simulated one
- `mayjaskin.com` — settle which platform hosts her site (question 7)

## Her website

Still unknown — `mayjaskin.com` could not be reached to check. The only clue is
circumstantial: the original handoff bundle contains `project/uploads/` files
named `rs=w-480,h-640.webp` and `qt=q-95.webp`, which are the trailing segments
of a GoDaddy `img1.wsimg.com/isteam/…` URL. That points at GoDaddy Websites +
Marketing, but it is a guess from filenames, not a finding.

Nothing about Saturday depends on it. The app never touches her website. What
*does* matter is her **email platform** login, which is often a separate account
— the contacts collected on the night land in Supabase and have to be exported
and imported afterwards.
