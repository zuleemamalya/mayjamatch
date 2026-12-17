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

## NOT verified — the real gap

**Nobody has loaded the deployed site.** This session's network blocks
`vercel.app` (`getaddrinfo ENOTFOUND`), so every check above is against a local
copy. The builds report success, but that is not the same as rendering on a
phone.

Two things only a human with a phone can settle:

1. Open the live URL and confirm it renders.
2. **Scan the Venmo code with a second phone** and confirm Venmo opens with the
   amount already filled in. The decode test proves the code is correct; only a
   real camera proves the whole chain.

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

**Vercel** — three projects all build this one repo: `mayja-match` (the one
whose URL was given out in September), `mayjamatch`, `mayja-match-fest`. The
last two are leftovers from a troubleshooting burst and should be deleted.

The Vercel connector is connected but **project-scoped**: it can see only
`brain-dashboard` and `face-card-studio`, the projects that existed when it was
first authorized. `/v2/user` returns "User not found", which is how a
project-scoped integration token behaves. Fix is on Vercel's side — grant the
Claude integration access to All Projects.

**Blocked hosts** in the session that built this, all needed for full
verification:

- `mayja-match.vercel.app` — load the deployed site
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
