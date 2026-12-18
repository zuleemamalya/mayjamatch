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

## Two apps in one — guest mode and staff mode

Everyone scans the same QR code and lands on the same page. What they get
depends on a switch stored per phone (`mayja.mode`, default `guest`).

**A guest sees:** Match, Scents, Shop, Join, and a basket button in the middle
of the tab bar. Prices are visible. She can add things, adjust quantities and
see her total with tax, and the basket says to show it to an associate. There
is no pay button on it — paying happens with a person.

**A seller sees** what was there before: the till, the payment lanes, the staff
sheet and the guest book.

The way between them is a quiet **Staff login** line at the foot of the home
screen. It takes the same code as the guest book, so one correct entry opens
both and nobody types it twice. The staff sheet carries the way back out,
which also forgets the code on that phone.

The code lives in Supabase's `app_config`, never in this repository, so it
can be changed mid-event without a redeploy. **It was changed on 18 December
at Zuleema's request; ask her or Madonna for the current one.**

Changing it used to break every phone already logged in, silently and
nastily: `guest_search` answers a wrong code exactly as it answers a name
nobody has — with nothing — so a seller would type name after name and be
told, politely and forever, that none of these people are on the list. An
empty result now asks `pin_ok` one more question before it is believed; if
the code has moved, the phone forgets it, returns to the lock screen and
says why. Same on the way back, so a save refused by a changed code does not
look like a save refused by bad signal.

This is a **door, not a vault**. It keeps a guest out of someone's half-finished
sale and away from the script that tells a seller how to close her — at a party
that last one is the magic trick showing its workings. It is not what protects
the ticket list: the guest book's tables cannot be read with the shipped key at
all, whatever mode a phone claims to be in. That part is enforced in Postgres.

The basket is deliberately **not** cleared when someone leaves staff mode.
Emptying a till because a seller tapped the wrong thing would be worse than the
mix-up it prevents.

## Table talk — the card deck

Madonna wanted something for guests to do between the welcome and the
shopping. The **TALK** tab deals conversation cards: tap one, answer it out
loud, pass the phone to your left. 55 of them across five categories: how you
found Mayja, your Mayja, the routine, tonight, and the people at your table.

It is a game and it is also the softest sell in the room. A woman telling her
table which Mayja scent she gets stopped over is doing work no associate can
do for her, and several cards land close to a till on purpose ("if somebody
handed you a gift card right now, what are you walking out with tonight?").

Four rules held throughout the deck, all enforced by tests:

- **Every card is about Mayja Skin.** The first version of this deck was a
  fragrance-lover's deck, not a Mayja one — it had guests reminiscing fondly
  about other houses at Madonna's own anniversary. Rewritten 18 December.
- **Another fragrance appears only as the thing Mayja beat** — what it
  replaced, what it knocked out of the rotation. A win, never nostalgia.
- **Nothing about the bottle.** Every Mayja fragrance ships in the same one,
  so "did you buy it for the bottle" is a question about somebody else's
  brand. (Counting bottles is fine: how long one lasts, coming back for the
  second.)
- **Enough cards leave a door open** that a newcomer handed the phone always
  has something to say — "…or which one are you here to try tonight?".
  Nothing asks for money, age, or anybody's relationship status either;
  these go round a table of strangers.

Madonna's own cards — what Mayja beat, the compliments one, the chokehold
one, what was your first, the oil-then-butter-then-splash routine, and what
is your favourite — each have a test naming them, so a future edit cannot
quietly drop one.

It deals from a **bag, not a dice roll**: every card comes up once before any
card comes up again, and the bag survives a reload. At a table, a repeat
reads as a bug — somebody says "we had that one".

Sellers can reach the same deck from the staff sheet, since a seller working
a quiet table is the one who most needs an opener.

Adding more is a one-line job in `TALK` in `app/js/data.js`; the counter on
the screen and the home card both count the array, so nothing else needs
touching.

## Pulled for the night — 18 December

Madonna, by text: *"I won't have the Lux slick stick, the pear lotion or
body potion or the fans or the deodorizer spray."*

Out of the catalogue, so out of the till, the guest shop and the price sheet
at the same moment:

| Gone | Was |
|---|---|
| Lux Slick Skin Stick | $10 |
| Lux Orchid & Pear Potion | $8 |
| Lux Body Potion | $15 |
| Deodorizer Spray | $15 |
| Hello Summer Fan | $15 |

That empties the **Extras** category, so its label is gone too — a heading
over empty air is a question a seller does not need on a busy night.

Zuleema confirmed on 18 December that *"the pear lotion or body potion"*
meant both — the $8 Orchid & Pear Potion and the $15 Body Potion — and asked
for the lines to be deleted outright rather than left commented out. They
are gone from the source; the table above is now the only record of them.

**If she turns up with a box of any of them**, add the line back to
`PRODUCTS` in `app/js/data.js` with its name and price from the table above
and a category: `skin` for the stick and both potions, and for the fan and
the deodorizer spray a new `extra` category, which needs restoring in `CATS`
just below as `{ k: 'extra', label: 'Extras' }`. The till, the guest shop and
the price sheet all read that one list, so nothing else needs touching.

Carts are persisted on each phone, so a seller who added a fan earlier in
the day still has it in `localStorage`. It is ignored rather than rung up:
the till reads its lines from the catalogue, so a product that is no longer
in it simply cannot appear on a bill. There is a test for that.

## The guest list — loaded 18 December

**60 names are in**, from Zuleema's list, referenced `list-001` to
`list-060`. They were loaded through the Supabase connector rather than
`tools/import-guests.py`, because this sandbox cannot reach `supabase.co`
and the list arrived as text rather than a ticketing export.

**No attendee name appears in this repository, and none should.** It is
public. The list lives in the `guests` table and nowhere else; this section
was first written with real names in it as worked examples and the commit
was refused, rightly. If you need to describe a case, describe its shape.

Plus-ones are their own rows, exactly as written — a host and
"<host> guest" both answer to a search for the host's first name. That is
more use at a table than rolling them into a party size, because a seller
can note what the guest herself liked.

Two things were wrong underneath and are now fixed:

- **No unique index on `(event, ticket_ref)`.** `import-guests.py` upserts on
  it and its docstring promises re-running is safe; the upsert would in fact
  have errored. Added, partial on `ticket_ref is not null` so walk-ins with
  no reference stay legal.
- **Punctuation made one guest unfindable.** `search_key` is a generated
  column, `lower(full_name)`, so a double-barrelled surname written with a
  stray hyphen stored that hyphen, and a seller typing the two words plainly
  got nothing back. `guest_search` now flattens punctuation on both sides
  through a `guest_key()` helper.

Checked by running the searches a seller will actually type, against the
real rows: the hyphenated surname typed plainly, a surname three people
share, a first name shared by a host and two plus-ones, a first name that is
both somebody's whole entry and another's first name, a surname shouted in
capitals, and a name with stray spaces around it. All found who they should.

Still true after loading real names: the app's own key reads **zero** rows
from `guests`, `guest_notes` and `app_config` — RLS is on with no policy
at all on those three, so the PIN-gated function is the only way in. A wrong
PIN, the old PIN and a one-letter fishing query all return nothing.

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

**Guest check-in — dropped. Do not build it.** The brief describes greeting
guests "by name using the searchable app", and this was briefly started: a
`guests` and `arrivals` schema went into Supabase on 17 December. Zuleema then
called it off before any app code was written, and the tables and their
`door_totals` function were dropped the same day.

Nothing remains of it. `orders` and `contacts` are the only tables, both still
insert-only with no read policy of any kind. If check-in comes back, note the
reason it was awkward: door search wants the guest list readable, and the app's
key is public, so that table would have carried the only readable rows in the
database.

**Two products not in the till.** The winter collection goes on sale at 6:00 PM
after the model presents it, and the 2027 subscription is presented at 6:30.
Neither has scents, prices or terms recorded anywhere yet.

**Selling stops at 9:00 PM**, when the cash bar closes.

Confirmed harmless: the four sensory-experience scents (Supernova, Bubbly
Mimosa, Miami Heat, Amber Fluff) are all already in the catalogue.

The outstanding questions are gathered in `docs/Madonna-Call-Script.pdf`.

## Madonna's answers — in, as of 17 December

Her email of 17 December, applied in full. Nothing is outstanding from her.

**She attached her current payment codes, and the Zelle one had drifted.** The
September code carried `madonnacampbell6@gmail.com`; her Zelle token is her
phone number now. Had that address been de-registered, every Zelle scan on the
night would have gone nowhere. The shipped code was regenerated from her
payload and decoded back to confirm it matches byte for byte. Venmo differed
only in the timestamp on the image — same `user_id`, and the app builds its own
Venmo link with the amount anyway.

- **Payment (settled 17 Dec):** Zelle, Venmo, Cash and **GoDaddy Tap to Pay**.
  No Square, no Stripe, no Cash App, no PayPal — all removed rather than left
  switched off. GoDaddy is the processor behind her website, so card takings
  land in the same account as her online orders. Three sellers.

  Tap to Pay cannot run inside this app: it needs Apple's and Google's secure
  hardware, which a web page cannot reach. The seller reads the total off the
  screen, keys it into the **GoDaddy Commerce app**, taps the card, then comes
  back and hits PAID. The STAFF screen has a per-phone toggle, so the lane only
  appears on phones with that app signed in; when it is off the checkout says
  so and links straight to the toggle.

  **The sellers are all on iPhones**, so the total is tap-to-copy: one tap puts
  `318.00` on the clipboard to paste rather than retype. $318.00 keyed as
  $31.80 is the mistake nobody catches until the books are short. The same
  applies on the Zelle screen, where the customer types the figure.

  There is an **Android-only** button that launches GoDaddy Commerce by package
  name (`com.godaddy.gx.go`) through an `intent://` URL. It will never appear
  on this team's phones. iOS cannot do it at all: it needs a scheme the app
  registers, and GoDaddy publishes none. The package name came from APK
  mirrors, not GoDaddy, so the link falls back to the Play Store listing.

  No public deep link prefills an amount in the Commerce app. GoDaddy's Pay
  Links API is the route to removing that typing step — create a link for the
  exact amount, show it as a QR — but it needs a server holding her key, so it
  is a January job, not a pre-event one.
- **Tax:** 6% Maryland on top of listed prices. Already correct.
- **Gift wrap and bags:** free with purchase, so a prompt to the seller rather
  than a line on the bill.
- **Advent calendar:** $220, only 4 in stock, shown on the button.
- **Bundles:** five, at her prices.
- **Price change:** Triple Thickk 8 oz down to $30. Everything else unchanged.
- **Ten new scents** with her notes, the winter collection flagged `w: true`.
  The three unisex ones are listed under both her and him.
- **Subscription box:** guests can register interest; it rides on both the
  order and the contact row, so January's list comes out of the same export.
- **Her site is GoDaddy and she manages it herself.** That is where the
  contacts need to end up after the night.

## Still open, and small

Not from Madonna, and none of it blocks Saturday:

- What guests should see the event called. Her brief says six-year anniversary
  and "Holiday scent experience"; the app says Red Hot Holiday Scent Soirée.
- Whether a customer gets a receipt, and in what form.
- Whether the raffle needs anything from the app.
- Whether sales should be tagged per station (the device label does this; it
  takes ten seconds per phone on the STAFF screen).

## The guest book

A guest tells one associate what she likes, wanders off, and meets another.
The GUESTS tab is so she does not have to say it twice: type two letters of a
name, see whatever anyone has already learned, tap the vibe chips, add a line,
save. Every phone sees it.

**Behind a staff code, and the check is server-side.** The tables `guests` and
`guest_notes` have no RLS policy at all — the app's publishable key cannot
read or write either one. Both calls go through SECURITY DEFINER functions
that demand the code, which is **not in this repository and not in the page**:
a seller types it once per shift, and it lives in the `app_config` table, which
that same key cannot read. Finding the URL and the key gets an attacker
nothing.

The code itself is in `app_config` in Supabase. Ask Zuleema, or read it there
with the service key; changing it is one UPDATE on that row. It is long on
purpose. `pin_ok` is an oracle an attacker could call in a loop, and so is
`guest_search` — a non-empty answer tests a code just as well — so hiding
either buys nothing and length is the defence. If it ever needs to be
stronger, the answer is rate limiting in front of PostgREST, not another
hidden function.

Load the ticket list with `tools/import-guests.py` (service key, `--dry-run`
first). It reads most ticketing exports — first/last split or one name
column, comma or semicolon — and re-running updates rather than duplicating,
as long as the file carries a ticket reference.

**Buying a ticket is not permission to email.** Guests go in their own export
file. What a seller noted rides along into the mailing list only for people
who separately opted in.

## After the night: the export

`tools/export-contacts.py`. Run it the morning after:

    export SUPABASE_SERVICE_KEY='...'     # Supabase dashboard, Settings, API
    python3 tools/export-contacts.py

Three files land in `export/`:

| File | What it is |
|------|------------|
| `mayja-mailing-list.csv` | People who said yes. This is the GoDaddy import. |
| `mayja-subscription-interest.csv` | The January subscription-box list. |
| `mayja-sales.csv` | Every sale, for her records. **Not** a mailing list. |

**Buying is not consent.** A guest who bought and left the box unticked appears
in the sales file and nowhere else; the summary says how many were held back
that way. Someone who ticked only the subscription box counts as a yes, because
they asked to be written to. That rule lives in `is_mailable` and should stay
there.

People are merged on email, then phone, so a guest who bought twice is one row
rather than three copies in her mailing tool. Opted-in guests who left only a
phone number are printed at the end rather than silently dropped.

The export needs the **service_role** key, which is not in this repository and
never ships to a phone. The app's own key cannot read a customer back out, by
design — which is exactly why the export is a separate, human-run step.

`export/` and `*.csv` are gitignored. This repository is public; those files
hold real names and emails.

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

## If a session can reach her site, check these

Never done — `www.mayjaskin.com` has been DNS-blocked in every session so far.
Worth a look the moment one can reach it:

1. Does the shop list prices that now contradict the app? Triple Thickk is the
   likely one: $35 on an old page, $30 in the till since her email.
2. Does the site mention the 19 December event, and does it say anything about
   it that the app does not?
3. Is there already a mailing-list signup, and what does it ask for? That
   changes how Sunday's import lands.
4. Is the 2027 subscription box mentioned anywhere publicly yet?

Instagram is a different matter. Allowing `instagram.com` will probably not be
enough: it serves a login wall to anything that is not a logged-in browser, so
expect a fetch to come back with a consent page rather than her posts.
Screenshots remain the reliable way to see that account.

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
