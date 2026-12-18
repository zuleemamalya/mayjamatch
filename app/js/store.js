/**
 * The till: cart maths, payment links, and getting an order to the database
 * even when the venue wifi gives up.
 *
 * No DOM in here. app.js owns the screens; this owns the money and the sync.
 *
 * Money is handled in whole cents everywhere. Prices are whole dollars, so a
 * subtotal in cents is exact, and tax is the only place a fraction appears —
 * rounded once, half up, the way a register does it.
 */
window.MayjaStore = (function () {
  'use strict';

  var D = window.MAYJA;
  var PRODUCTS = D.PRODUCTS, byProduct = D.byProduct, TAX = D.TAX,
      PAY = D.PAY, EVENT = D.EVENT, SUPABASE = D.SUPABASE;

  var QUEUE_KEY = 'mayja.queue';
  var CART_KEY = 'mayja.cart';
  var DEVICE_KEY = D.DEVICE_KEY;
  var CARD_KEY = 'mayja.card';

  /* ------------------------------------------------------------- storage */

  /* Private browsing and a cleared-data phone both make localStorage throw
   * rather than return null, so every touch is wrapped. A till that cannot
   * remember is still a till; it just cannot retry. */
  function lsGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }

  function lsSet(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }

  function lsDel(key) {
    try { window.localStorage.removeItem(key); return true; }
    catch (e) { return false; }
  }

  /* --------------------------------------------------------------- money */

  function cents(dollars) { return Math.round(dollars * 100); }

  /** "$42" for whole dollars, "$42.40" otherwise — never "$42.4". */
  function money(c) {
    var sign = c < 0 ? '-' : '';
    c = Math.abs(c);
    var d = Math.floor(c / 100), r = c % 100;
    return sign + '$' + d + (r ? '.' + (r < 10 ? '0' + r : r) : '');
  }

  /** Always two decimals — what a payment link needs. */
  function decimal(c) {
    return (c / 100).toFixed(2);
  }

  /* ---------------------------------------------------------------- cart */

  /* The basket survives the app being closed, because the Tap to Pay flow
   * requires leaving it: the seller rings up, switches to GoDaddy Commerce,
   * takes the card and comes back. iOS discards backgrounded tabs under
   * memory pressure, and an in-memory basket would be empty on return --
   * money taken, sale unrecorded, and nobody any the wiser until the books
   * are counted. So every change is written down. */
  var cart = lsGet(CART_KEY, {}) || {};

  function saveCart() { lsSet(CART_KEY, cart); }

  function add(id, delta) {
    if (!byProduct[id]) return;
    var qty = (cart[id] || 0) + delta;
    if (qty > 0) cart[id] = qty; else delete cart[id];
    saveCart();
  }

  function clear() { cart = {}; saveCart(); }

  function lines() {
    return PRODUCTS.filter(function (p) { return cart[p.id]; }).map(function (p) {
      return { id: p.id, n: p.n, p: p.p, qty: cart[p.id], sub: cents(p.p) * cart[p.id] };
    });
  }

  function totals() {
    var ls = lines(), count = 0, subtotal = 0;
    ls.forEach(function (l) { count += l.qty; subtotal += l.sub; });
    var tax = Math.round(subtotal * TAX.rate);
    return {
      count: count, lines: ls,
      subtotal: subtotal, tax: tax, total: subtotal + tax
    };
  }

  /* ------------------------------------------------------------ payments */

  /**
   * A link that opens the right app with the amount already in it.
   *
   * These are https universal links on purpose. A venmo:// style scheme looks
   * more direct but a phone camera refuses to open one out of a QR code, so
   * scanning would appear to do nothing at all. The https form hands off to
   * the installed app and falls back to the web if it is missing.
   *
   * Returns null when a lane cannot carry an amount (Zelle, cash) or is still
   * switched off waiting on Madonna — the caller shows the manual card.
   */
  function payUrl(method, amountCents) {
    var cfg = PAY[method];
    if (!cfg || !cfg.on || !cfg.prefill || !cfg.handle) return null;

    var amt = decimal(amountCents);
    var note = encodeURIComponent('Mayja Skin — ' + EVENT.name);

    if (method === 'venmo') {
      return 'https://venmo.com/' + encodeURIComponent(cfg.handle) +
             '?txn=pay&amount=' + amt + '&note=' + note;
    }
    if (method === 'cashapp') {
      // cash.app/$cashtag/12.34 — the handle is stored without the $.
      return 'https://cash.app/$' + encodeURIComponent(cfg.handle.replace(/^\$/, '')) + '/' + amt;
    }
    if (method === 'paypal') {
      return 'https://paypal.me/' + encodeURIComponent(cfg.handle) + '/' + amt + 'USD';
    }
    return null;
  }

  /* Not every phone can take a card. Offering one on a phone with no card app
   * signed in would have a seller promise something they cannot do, with a
   * customer already holding their purse out, so the lane stays off until the
   * phone is marked on the STAFF screen. */
  function cardEnabled() { return lsGet(CARD_KEY, false) === true; }
  function setCardEnabled(v) { lsSet(CARD_KEY, !!v); }

  /** Lanes to show at checkout, fast ones (amount pre-filled) first. */
  function lanes(amountCents) {
    return Object.keys(PAY)
      .filter(function (k) { return PAY[k].on; })
      .filter(function (k) { return k !== 'card' || cardEnabled(); })
      .map(function (k) {
        return {
          k: k, label: PAY[k].label, handle: PAY[k].handle,
          url: payUrl(k, amountCents)
        };
      })
      .sort(function (a, b) { return (b.url ? 1 : 0) - (a.url ? 1 : 0); });
  }

  /* --------------------------------------------------------------- orders */

  function deviceLabel() { return lsGet(DEVICE_KEY, '') || ''; }
  function setDeviceLabel(v) { lsSet(DEVICE_KEY, String(v || '').slice(0, 40)); }

  /* Random enough that two phones ringing up the same basket in the same
   * second still produce different ids, and stable once generated so a retry
   * is recognised as the same order rather than a second sale. */
  function newOrderId() {
    return 'o-' + Date.now().toString(36) + '-' +
           Math.random().toString(36).slice(2, 8);
  }

  /** Build the row that goes to Supabase. Shape matches the table exactly. */
  function buildOrder(opts) {
    var t = totals();
    return {
      client_order_id: newOrderId(),
      event: EVENT.id,
      customer_name: opts.name || null,
      customer_email: opts.email || null,
      customer_phone: opts.phone || null,
      marketing_opt_in: !!opts.optIn,
      subscription_interest: !!opts.subInterest,
      items: t.lines.map(function (l) {
        return { id: l.id, n: l.n, qty: l.qty, unit: l.p };
      }),
      item_count: t.count,
      total: Number(decimal(t.total)),
      payment_method: opts.method || null,
      note: opts.note || null,
      device_label: deviceLabel() || null
    };
  }

  /* ----------------------------------------------------------- the queue */

  /* Every order is written to the queue before the network is touched, and
   * only leaves once the database has it. A dead connection, a locked phone
   * mid-request, a closed tab — the sale survives all of them and goes up on
   * the next flush. */
  function queue() { return lsGet(QUEUE_KEY, []) || []; }
  function setQueue(q) { return lsSet(QUEUE_KEY, q); }

  function enqueue(row) {
    var q = queue();
    q.push(row);
    return setQueue(q);
  }

  function dequeue(clientOrderId) {
    setQueue(queue().filter(function (r) {
      return r.client_order_id !== clientOrderId;
    }));
  }

  function pendingCount() { return queue().length; }

  /* ------------------------------------------------------------- network */

  function post(path, row) {
    return window.fetch(SUPABASE.url + '/rest/v1/' + path, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE.key,
        'Authorization': 'Bearer ' + SUPABASE.key,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify(row)
    });
  }

  /**
   * Send one row. Resolves true when the database has it.
   *
   * A 409 is a duplicate client_order_id, which means an earlier attempt
   * actually landed and we never saw the reply — that is a success, not a
   * failure, and retrying it forever would be the real bug.
   */
  function send(path, row) {
    if (!window.fetch) return Promise.resolve(false);
    return post(path, row).then(function (res) {
      if (res.ok || res.status === 409) return true;
      return false;
    }).catch(function () { return false; });
  }

  /** Push everything waiting. Stops at the first failure so order is kept. */
  function flush() {
    var q = queue();
    if (!q.length) return Promise.resolve(0);

    var sent = 0;
    return q.reduce(function (chain, row) {
      return chain.then(function (keepGoing) {
        if (!keepGoing) return false;
        return send('orders', row).then(function (ok) {
          if (ok) { dequeue(row.client_order_id); sent++; }
          return ok;
        });
      });
    }, Promise.resolve(true)).then(function () { return sent; });
  }

  /**
   * Record a sale. The order is queued first, so this resolves fast and the
   * seller can move to the next customer whether or not the network answered.
   */
  function recordOrder(opts) {
    var row = buildOrder(opts);
    var queued = enqueue(row);
    clear();

    var contact = null;
    /* A guest who only wants the subscription news still belongs on the list,
     * so either tick is enough to make a contact row. */
    if ((opts.optIn || opts.subInterest) && (opts.email || opts.phone)) {
      contact = {
        client_contact_id: row.client_order_id + '-c',
        event: EVENT.id,
        name: opts.name || null,
        email: opts.email || null,
        phone: opts.phone || null,
        source: 'purchase',
        marketing_opt_in: true,
        subscription_interest: !!opts.subInterest
      };
    }

    return send('orders', row).then(function (ok) {
      if (ok) dequeue(row.client_order_id);
      if (contact) send('contacts', contact);
      return { ok: ok, queued: queued, order: row };
    });
  }

  /** A list signup with no purchase behind it. */
  function recordContact(opts) {
    var contact = {
      client_contact_id: 'c-' + Date.now().toString(36) + '-' +
                         Math.random().toString(36).slice(2, 8),
      event: EVENT.id,
      name: opts.name || null,
      email: opts.email || null,
      phone: opts.phone || null,
      source: opts.source || 'signup',
      marketing_opt_in: opts.optIn !== false,
      subscription_interest: !!opts.subInterest
    };
    return send('contacts', contact);
  }

  /* ------------------------------------------------------------- takings */

  /**
   * Tonight's totals across every phone, straight from the database.
   *
   * This is a SECURITY DEFINER function that returns counts and revenue only.
   * It is the one thing the app can read, and deliberately so: there is no
   * policy anywhere that would let this key pull a customer list back out.
   */
  function eventTotals() {
    if (!window.fetch) return Promise.resolve(null);
    return window.fetch(SUPABASE.url + '/rest/v1/rpc/event_totals', {
      method: 'POST',
      headers: {
        'apikey': SUPABASE.key,
        'Authorization': 'Bearer ' + SUPABASE.key,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ event_key: EVENT.id })
    }).then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /* ----------------------------------------------------------- stock
   *
   * Only products with a `limit` are tracked, and the count comes from the
   * orders already in the database — the same rows the takings come from, so
   * there is no second tally to drift.
   *
   * What this cannot do is reserve one. Two sellers tapping the last advent
   * calendar within a few seconds of each other will both be told one is
   * left, because neither sale has reached the database yet, and a queued
   * offline sale is invisible to every phone including its own. The count is
   * a warning, not a lock. Four of them exist; somebody holding the box is
   * the real control.
   */
  var soldCache = {};

  /* Anything still in this phone's outbound queue has been sold but has not
   * reached the database, so the server count does not know about it. Counting
   * the queue too means a sale made with no signal still takes the item off
   * the shelf on the phone that made it, and the figure self-corrects: the
   * moment an order flushes it leaves the queue and turns up in the server
   * count instead, so it is never counted twice. */
  function queuedQty(id) {
    var n = 0;
    queue().forEach(function (row) {
      (row.items || []).forEach(function (it) {
        if (it.id === id) n += Number(it.qty) || 1;
      });
    });
    return n;
  }

  function soldFor(id) { return (soldCache[id] || 0) + queuedQty(id); }

  function remaining(product) {
    if (!product || !product.limit) return null;
    return Math.max(0, product.limit - soldFor(product.id));
  }

  function refreshStock() {
    if (!window.fetch) return Promise.resolve(null);
    return window.fetch(SUPABASE.url + '/rest/v1/rpc/sold_counts', {
      method: 'POST',
      headers: {
        'apikey': SUPABASE.key,
        'Authorization': 'Bearer ' + SUPABASE.key,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ event_key: EVENT.id })
    }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        if (!rows) return null;
        var next = {};
        rows.forEach(function (r) { next[r.product_id] = Number(r.sold) || 0; });
        soldCache = next;
        return next;
      })
      .catch(function () { return null; });
  }

  /* --------------------------------------------------------- guest book
   *
   * Who is here, and what a seller already learned about them, so a guest who
   * said "I'll think about it" to one associate does not start from scratch
   * with the next.
   *
   * Neither table can be touched with this key. Both calls go through
   * SECURITY DEFINER functions that demand a staff PIN, and the PIN is not in
   * this file — a seller types it once per shift. Reading the page source
   * gets an attacker the key and no guest names.
   */
  var PIN_KEY = 'mayja.pin';
  var MODE_KEY = 'mayja.mode';
  var TALK_KEY = 'mayja.talk';

  /* Everyone scans the same code and lands in the same app. A guest should see
   * a shop: the scents, the prices, a basket she can hand to an associate. She
   * should not see the till, the takings, the guest book, or the sheet that
   * tells a seller how to close her — at a party that last one is the
   * magic trick showing its workings.
   *
   * This is a door, not a vault, and nothing is trusted to it. The guest book
   * is protected server-side whatever mode a phone is in: its tables cannot be
   * read with this key at all. Hiding a tab hides a tab. */
  function mode() { return lsGet(MODE_KEY, 'guest') === 'staff' ? 'staff' : 'guest'; }
  function isStaff() { return mode() === 'staff'; }
  function setMode(m) { lsSet(MODE_KEY, m === 'staff' ? 'staff' : 'guest'); }

  function staffPin() { return lsGet(PIN_KEY, '') || ''; }
  function setStaffPin(v) { lsSet(PIN_KEY, String(v || '').trim()); }
  /* Removed rather than blanked. Three phones go round this room and one of
   * them is Madonna's own; when someone hands a phone back there should be
   * nothing of the code left on it, not even an empty slot where it was. */
  function forgetPin() { lsDel(PIN_KEY); }

  /* ------------------------------------------------------- table talk
   *
   * A bag, not a dice roll. Dealing at random feels broken at a table: the
   * same question comes back twice in five taps and somebody says "we had
   * that one". So every card is dealt once before any card is dealt again,
   * and the bag is refilled only when it runs dry.
   *
   * It lives on the phone because the deck is passed round and handed back,
   * and a tab that reloads itself in someone's pocket should not start the
   * evening over. This module never sees the questions, only how many there
   * are, so the deck can grow without touching this.
   */
  function shuffled(n, except) {
    var i, j, t, a = [];
    for (i = 0; i < n; i++) { if (i !== except) a.push(i); }
    for (i = a.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      t = a[i]; a[i] = a[j]; a[j] = t;
    }
    /* The one just seen goes to the back rather than being dropped, so a
     * short deck still deals every card and never twice in a row. */
    if (except != null && n > 1) a.push(except);
    return a;
  }

  function talkNext(total) {
    if (!total) return -1;
    var st = lsGet(TALK_KEY, null);
    var bag = st && Object.prototype.toString.call(st.bag) === '[object Array]'
      ? st.bag.filter(function (i) { return i === (i | 0) && i >= 0 && i < total; })
      : null;
    var last = st && st.last === (st.last | 0) && st.last < total ? st.last : null;

    if (!bag || !bag.length) bag = shuffled(total, last);

    var next = bag.shift();
    lsSet(TALK_KEY, { bag: bag, last: next });
    return next;
  }

  /* How much of the deck is left, so the screen can say so rather than
   * pretending it is bottomless. */
  function talkLeft(total) {
    var st = lsGet(TALK_KEY, null);
    if (!st || Object.prototype.toString.call(st.bag) !== '[object Array]') return total;
    return Math.min(st.bag.length, total);
  }

  function rpc(name, body) {
    if (!window.fetch) return Promise.resolve(null);
    return window.fetch(SUPABASE.url + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE.key,
        'Authorization': 'Bearer ' + SUPABASE.key,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }).then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /** Null means the call failed; an empty list means nobody matched. */
  /**
   * The code can be changed mid-event — it lives in the database precisely
   * so it can be — and a phone that unlocked with the old one keeps its
   * copy. To the server that phone is now simply wrong, and `guest_search`
   * answers a wrong code exactly as it answers a name nobody has: with
   * nothing. A seller would type name after name and be told, politely and
   * forever, that none of these people are on the list.
   *
   * So an empty result asks one more question before it is believed. Costs a
   * round trip only when there were no hits, which is the one case where
   * nobody is waiting on a screenful of names.
   *
   * Resolves to an array of hits, [] when nobody matched, STALE_PIN when this
   * phone's code is no longer the code, or null when the call never landed.
   */
  var STALE_PIN = 'stale-pin';

  function guestSearch(q) {
    var pin = staffPin();
    if (!pin || String(q || '').trim().length < 2) return Promise.resolve([]);
    return rpc('guest_search', { pin: pin, q: String(q).trim() }).then(function (rows) {
      if (rows === null || (rows && rows.length)) return rows;
      return rpc('pin_ok', { pin: pin }).then(function (ok) {
        if (ok !== false) return rows;      // genuinely nobody by that name
        forgetPin();
        return STALE_PIN;
      });
    });
  }

  /* Same trap on the way back: a save refused by a changed code must not look
   * like a save refused by a bad connection. */
  function guestNoteSave(guestId, likes, note) {
    var pin = staffPin();
    if (!pin) return Promise.resolve(false);
    return rpc('guest_note_save', {
      pin: pin, p_guest_id: guestId, p_likes: likes || [], p_tried: [],
      p_note: note || null, p_device: deviceLabel() || null
    }).then(function (v) {
      if (v === true) return true;
      return rpc('pin_ok', { pin: pin }).then(function (ok) {
        if (ok !== false) return false;
        forgetPin();
        return STALE_PIN;
      });
    });
  }

  /* A search cannot answer this: a wrong PIN and a name nobody matches both
   * come back empty. Returns true, false, or null when the call never
   * reached the server. */
  function checkPin(pin) {
    return rpc('pin_ok', { pin: String(pin || '').trim() }).then(function (v) {
      if (v === null) return null;
      if (v === true) setStaffPin(String(pin).trim());
      return v === true;
    });
  }

  /* Retry whenever the phone finds signal again. */
  if (window.addEventListener) {
    window.addEventListener('online', function () { flush(); });
  }

  return {
    money: money, decimal: decimal, cents: cents,
    cart: function () { return cart; },
    add: add, clear: clear, lines: lines, totals: totals,
    payUrl: payUrl, lanes: lanes,
    recordOrder: recordOrder, recordContact: recordContact,
    flush: flush, pendingCount: pendingCount,
    remaining: remaining, refreshStock: refreshStock,
    deviceLabel: deviceLabel, setDeviceLabel: setDeviceLabel,
    staffPin: staffPin, setStaffPin: setStaffPin, forgetPin: forgetPin,
    mode: mode, isStaff: isStaff, setMode: setMode,
    talkNext: talkNext, talkLeft: talkLeft,
    guestSearch: guestSearch, guestNoteSave: guestNoteSave, checkPin: checkPin,
    STALE_PIN: STALE_PIN,
    cardEnabled: cardEnabled, setCardEnabled: setCardEnabled,
    eventTotals: eventTotals
  };
}());
