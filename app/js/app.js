/**
 * Your Mayja Match — festival matching dashboard.
 *
 * Plain ES5-flavoured JS, no build step: staff open index.html on a phone or
 * tablet at the booth and it runs. Rendering is string templates + innerHTML
 * per screen, with event delegation off the app root.
 *
 * The one rule worth knowing: text inputs must survive a keystroke. Typing
 * updates state through `poke()` (no re-render) and repaints only the region
 * that actually depends on the value, so the caret never moves.
 */
(function () {
  'use strict';

  var D = window.MAYJA;
  var FAMS = D.FAMS, SCENTS = D.SCENTS, DUPES = D.DUPES, LAYER = D.LAYER,
      CHIPS = D.CHIPS, QUICK = D.QUICK, TRICKS = D.TRICKS, FORMULA = D.FORMULA,
      PRICES = D.PRICES, byId = D.byId;

  var IMG = 'assets/img/';

  /* Lead capture is a text, not a form. The customer scans and their phone
   * opens Messages with the number and the message already filled in; sending
   * it puts them in Madonna's thread list. Nothing is stored by this app.
   *
   * The QR encodes SMSTO: (see tools/build-assets.py). The tap-through link
   * below it is for whoever is already holding the device — `?&body=` is the
   * spelling both iOS and Android prefill from. */
  var TEL = '+14108419918';
  var TEL_DISPLAY = '410-841-9918';
  var SMS_TEXT = 'Hey, new Mayja Skin fan here!';
  var SMS_HREF = 'sms:' + TEL + '?&body=' + encodeURIComponent(SMS_TEXT);

  /* The exact URLs Madonna's own Venmo and Zelle codes encode. They are
   * https universal links, which is what makes a phone hand off to the
   * installed app instead of opening a web page — a venmo:// style scheme
   * would look more direct but phone cameras refuse to open one from a QR,
   * so scanning would silently do nothing. Tapping and scanning therefore
   * land in the same place. */
  var VENMO_URL = 'https://venmo.com/code?user_id=2634345269428224618&created=1788196625.238504';
  var ZELLE_URL = 'https://enroll.zellepay.com/qr-codes?data=' +
    'eyJuYW1lIjoiTUFET05OQSIsImFjdGlvbiI6InBheW1lbnQiLCJ0b2tlbiI6Im1hZG9ubmFjYW1wYmVsbDZAZ21haWwuY29tIn0=';

  /* The OS accessibility setting is the only thing that suppresses motion. */
  var reducedMotion = window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- state */

  var state = {
    screen: 'home',
    gender: 'her',
    query: '',
    quizFam: null,
    chips: [],
    resultIds: [],
    matchNote: '',
    cart: {},          // price-list index -> quantity
    payOpen: false,
    joinOpen: false
  };

  /* ---------------------------------------------------------------- utils */

  var root = document.getElementById('app');
  var ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ESC_MAP[c]; });
  }

  function famsFor(g) {
    return Object.keys(FAMS).filter(function (k) { return FAMS[k].g === g; });
  }

  function scentsIn(famKey) {
    return SCENTS.filter(function (s) { return s.f === famKey; });
  }

  /** The three overlapping colour bubbles, optionally with the bottle in the overlap. */
  function orbs(c, size, bottle) {
    var count = size === 'sm' ? 2 : 3;
    var html = '<div class="orbs orbs--' + size + (size === 'sm' ? ' orbs--center' : '') + '">';
    for (var i = 0; i < count; i++) {
      var from = c[i % 3], to = c[(i + 1) % 3];
      var shadow = i === 0 ? '; box-shadow:0 ' + (size === 'sm' ? '4px 14px' : '6px 18px') + ' ' + from + (size === 'sm' ? '55' : '59') : '';
      html += '<div class="orb" style="background:radial-gradient(circle at 30% 28%, ' + from + ', ' + to + ')' + shadow + '"></div>';
    }
    if (bottle) {
      html += '<img class="orbs__bottle" src="' + IMG + 'bottle-badge.png" alt="">';
    }
    return html + '</div>';
  }

  /** The scan-to-text block: QR, what happens when you scan it, tap fallback. */
  function smsScan(size) {
    return '' +
      '<div class="scan scan--' + size + '">' +
        '<img class="scan__qr" src="' + IMG + 'qr-sms.png"' +
          ' alt="QR code that opens a text message to Mayja Skin at ' + TEL_DISPLAY + '">' +
        '<div class="scan__body">' +
          '<p class="scan__how">Scan it — your phone opens a text to us that already ' +
            'says <em>“' + esc(SMS_TEXT) + '”</em>. Hit send and you’re on the list.</p>' +
          '<a class="tap-link" href="' + SMS_HREF + '">Or tap to text ' + TEL_DISPLAY + '</a>' +
        '</div>' +
      '</div>';
  }

  function noteTags(words) {
    return '<div class="note-tags">' + words.map(function (w) {
      return '<span>' + esc(w) + '</span>';
    }).join('') + '</div>';
  }

  /* ------------------------------------------------------------ derived */

  var gender = {
    her: { word: 'her', pronoun: 'she', poss: 'her', Poss: 'Her' },
    him: { word: 'him', pronoun: 'he',  poss: 'his', Poss: 'His' }
  };

  function g() { return gender[state.gender]; }

  /** Turn a list of scent ids into the top-3 match cards. */
  function scentCards(ids) {
    return ids.slice(0, 3).map(function (id, i) {
      var s = byId[id], F = FAMS[s.f];
      return {
        rank: i + 1, name: s.n, notes: s.notes, mem: s.mem, line: s.line || '',
        famLabel: F.label.toUpperCase(), c: F.c, layer: LAYER[s.f]
      };
    });
  }

  /** Designer fragrances matching the current query, capped at 8. */
  function dupeHits() {
    var q = state.query.trim().toLowerCase();
    var pool = DUPES.filter(function (d) { return d.g === state.gender; });
    var hits = q
      ? pool.filter(function (d) { return (d.n + ' ' + d.b).toLowerCase().indexOf(q) !== -1; })
      : pool.slice(0, 6);
    return hits.slice(0, 8);
  }

  /* --------------------------------------------------------------- screens */

  function homeScreen() {
    var G = g();
    var strip = famsFor(state.gender).map(function (k) {
      var F = FAMS[k];
      return '' +
        '<button class="strip-card" data-go-fams="1">' +
          orbs(F.c, 'sm', true) +
          '<span class="strip-card__label">' + esc(F.label) + '</span>' +
          '<span class="strip-card__count">' + scentsIn(k).length + ' scents</span>' +
        '</button>';
    }).join('');

    return '' +
    '<main class="screen screen--home">' +
      '<section class="hero">' +
        '<div class="hero-glow"></div>' +
        '<div class="eyebrow">SEPT 4–6 · AFRO+ FEST</div>' +
        // One heading for the whole name, so "Your Mayja Match" reads as a
        // single title rather than three unrelated blocks.
        '<h1 class="lockup">' +
          '<span class="lockup__word">Your</span>' +
          '<span class="wordmark">MAYJA</span>' +
          '<span class="lockup__word">Match</span>' +
        '</h1>' +
        '<p class="hero__sub">Find the scent that smells like <em>you</em> — ' +
          'shopping for ' + G.word + ' right now.</p>' +
      '</section>' +

      '<section class="options">' +
        // Card titles are spans, not headings: a <button> may only contain
        // phrasing content, and the screen's real heading is the hero above.
        '<button class="option" data-anim data-nav="search">' +
          '<span class="kicker">OPTION 1</span>' +
          '<span class="option__title">“I have a favorite.”</span>' +
          '<span class="option__blurb">We’ll match its notes to your top 3 Mayja scents.</span>' +
          '<span class="option__cta">NAME IT <span>→</span></span>' +
        '</button>' +
        '<button class="option option--quiz" data-anim data-nav="quiz">' +
          '<span class="kicker">OPTION 2</span>' +
          '<span class="option__title">“Surprise me.”</span>' +
          '<span class="option__blurb">Two quick taps and your top 3 appear.</span>' +
          '<span class="option__cta">10-SEC QUIZ <span>→</span></span>' +
        '</button>' +
      '</section>' +

      '<section data-anim style="margin-top:22px">' +
        '<div class="strip-head">' +
          '<h3>Explore ' + G.poss + ' scent families</h3>' +
          '<button class="link-btn" data-nav="fams">SEE ALL →</button>' +
        '</div>' +
        '<div class="strip">' + strip + '</div>' +
      '</section>' +

      '<section class="duo" data-anim>' +
        '<button class="duo-card" data-open="join">' +
          '<img class="duo-card__ceo" src="' + IMG + 'ceo.png" alt="Madonna Campbell, CEO of Mayja Skin">' +
          '<span class="duo-card__body">' +
            '<span class="duo-card__eyebrow">FROM MADONNA, CEO</span>' +
            '<span class="duo-card__title">Join the Mayja list</span>' +
          '</span>' +
          '<span class="pill-cta">JOIN</span>' +
        '</button>' +
        '<a class="duo-card duo-card--follow" href="https://www.instagram.com/mayjaskin/" target="_blank" rel="noopener">' +
          '<img class="duo-card__qr" src="' + IMG + 'qr-instagram.png" alt="Scan to follow @mayjaskin on Instagram">' +
          '<span class="duo-card__body">' +
            '<span class="duo-card__eyebrow">FOLLOW THE BRAND</span>' +
            '<span class="duo-card__title">@mayjaskin</span>' +
          '</span>' +
          '<span class="duo-card__arrow" aria-hidden="true">→</span>' +
        '</a>' +
      '</section>' +

      '<div class="tagline">“Wear Mayja Skin. Smell Expensive.”</div>' +
    '</main>';
  }

  function searchScreen() {
    var G = g();
    var hint = state.gender === 'her'
      ? 'e.g. Baccarat Rouge, Cloud, Miss Dior…'
      : 'e.g. Cool Water, Sauvage, Bleu de Chanel…';

    return '' +
    '<main class="screen screen--sub">' +
      '<button class="btn-back" data-nav="home">← BACK</button>' +
      '<h2 class="screen-title">What does ' + G.pronoun + ' usually wear?</h2>' +
      '<p class="screen-sub">Start typing a designer fragrance — we’ll match its notes.</p>' +
      '<label class="sr-only" for="scent-search">Search designer fragrances</label>' +
      '<input class="search-input" id="scent-search" type="search" autocomplete="off"' +
        ' autocapitalize="words" spellcheck="false"' +
        ' placeholder="' + esc(hint) + '" value="' + esc(state.query) + '">' +
      '<div id="hits">' + hitsMarkup() + '</div>' +
    '</main>';
  }

  /** Rendered on its own so typing can repaint just this block. */
  function hitsMarkup() {
    var hits = dupeHits();
    var q = state.query.trim();

    if (!hits.length && q.length > 1) {
      return '' +
        '<div class="empty">' +
          '<div class="empty__title">No direct match — no problem.</div>' +
          '<p>Take the 10-second vibe quiz instead.</p>' +
          '<button class="btn-gold" data-nav="quiz">TAKE THE QUIZ</button>' +
        '</div>';
    }

    return '<div class="hit-list">' + hits.map(function (d) {
      return '' +
        '<button class="hit" data-dupe="' + esc(d.n) + '">' +
          '<span>' +
            '<span class="hit__name">' + esc(d.n) + '</span>' +
            '<span class="hit__house">' + esc(d.b) + '</span>' +
          '</span>' +
          '<span class="hit__go">MATCH →</span>' +
        '</button>';
    }).join('') + '</div>';
  }

  function quizScreen() {
    var G = g();
    var body;

    if (!state.quizFam) {
      body = '' +
        '<h2 class="screen-title">Pick ' + G.poss + ' vibe.</h2>' +
        '<p class="screen-sub">“Do you like sweet, fruity, floral, warm, or fresh?”</p>' +
        '<div class="vibe-grid">' + famsFor(state.gender).map(function (k) {
          var F = FAMS[k];
          return '' +
            '<button class="vibe" data-anim data-fam="' + k + '">' +
              '<span class="vibe__wash" style="background:radial-gradient(90% 120% at 100% 0%, ' + F.c[0] + '26, transparent 60%)"></span>' +
              orbs(F.c, 'md', true) +
              '<span class="vibe__label">' + esc(F.label) + '</span>' +
              '<span class="vibe__traits">' + esc(F.traits) + '</span>' +
              noteTags(F.orbs) +
            '</button>';
        }).join('') + '</div>';
    } else {
      body = '' +
        '<h2 class="screen-title">And the mood?</h2>' +
        '<p class="screen-sub">Tap up to two. ' + esc(FAMS[state.quizFam].label) + ' is locked in.</p>' +
        '<div class="chips">' + CHIPS[state.gender].map(function (c) {
          var on = state.chips.indexOf(c.t) !== -1;
          return '<button class="chip" data-chip="' + c.t + '" aria-pressed="' + on + '">' +
            esc(c.l) + '</button>';
        }).join('') + '</div>' +
        '<div class="quiz-actions">' +
          '<button class="btn-ghost" data-quiz-back="1">← VIBE</button>' +
          '<button class="btn-gold btn-gold--lift" data-see-match="1">REVEAL MY TOP 3 ✦</button>' +
        '</div>';
    }

    return '' +
    '<main class="screen screen--sub">' +
      '<button class="btn-back" data-nav="home">← BACK</button>' +
      body +
    '</main>';
  }

  function resultsScreen() {
    var G = g();
    var cards = scentCards(state.resultIds).map(function (r) {
      var bg = 'linear-gradient(160deg, ' + r.c[1] + '2e 0%, #120d07 45%),' +
               'radial-gradient(110% 90% at 88% -10%, ' + r.c[0] + '55, transparent 55%),' +
               'radial-gradient(80% 90% at -10% 110%, ' + r.c[2] + '33, transparent 60%), #120d07';
      return '' +
        '<article class="match" data-anim style="background:' + bg + '">' +
          '<div class="match__inner">' +
            '<div class="match__rank" aria-hidden="true">' + r.rank + '</div>' +
            '<div class="match__family">' + esc(r.famLabel) + '</div>' +
            '<h3><span class="sr-only">Match ' + r.rank + ': </span>' + esc(r.name) + '</h3>' +
            '<div class="match__notes">' + esc(r.notes) + '</div>' +
            '<p class="match__mem">' + esc(r.mem) + '</p>' +
            (r.line ? '<div class="match__line">“' + esc(r.line) + '”</div>' : '') +
            '<dl class="match__layer">' +
              '<dt>MAKE IT LAST</dt>' +
              '<dd>Layer with ' + esc(r.layer) + '</dd>' +
            '</dl>' +
          '</div>' +
        '</article>';
    }).join('');

    return '' +
    '<main class="screen screen--sub">' +
      '<button class="btn-back" data-nav="home">← START OVER</button>' +
      '<div class="results-head">' +
        '<div class="results-head__note">' + esc(state.matchNote) + '</div>' +
        '<h2>' + G.Poss + ' Top 3</h2>' +
      '</div>' +
      '<div class="stack">' + cards + '</div>' +

      '<section class="upsell" data-anim>' +
        '<img src="' + IMG + 'balm.jpg" alt="Mayja Skin body butters and balms" loading="lazy">' +
        '<div class="upsell__body">' +
          '<div class="upsell__eyebrow">SEAL IT IN</div>' +
          '<h3>Body butters &amp; balms lock scent into skin.</h3>' +
          '<p>Fragrance clings to moisturized skin up to 3× longer. Ask us to pair ' +
            G.poss + ' match with a Lux Body Butter or Claribel Balm.</p>' +
        '</div>' +
      '</section>' +

      '<div class="result-actions">' +
        '<button class="btn-ghost" data-nav="quiz">TRY AGAIN</button>' +
        '<button class="btn-gold btn-gold--lift" data-open="pay">CHECK OUT ✦</button>' +
      '</div>' +

      '<section class="save-card" data-anim>' +
        '<h3>Save your match</h3>' +
        '<p>Text us and we’ll send your top 3 plus festival-only deals.</p>' +
        smsScan('sm') +
      '</section>' +
    '</main>';
  }

  function famsScreen() {
    var G = g();
    var list = famsFor(state.gender).map(function (k) {
      var F = FAMS[k];
      var bg = 'linear-gradient(150deg, ' + F.c[1] + '1f 0%, #120d07 50%), #120d07';
      var blob = 'radial-gradient(circle, ' + F.c[0] + '2b, transparent 70%)';
      return '' +
        '<section class="family" data-anim style="background:' + bg + '">' +
          '<div class="family__blob" style="background:' + blob + '"></div>' +
          '<div class="family__head">' +
            orbs(F.c, 'lg', false) +
            '<div>' +
              '<h3>' + esc(F.label) + '</h3>' +
              '<div class="family__traits">' + esc(F.traits) + '</div>' +
            '</div>' +
          '</div>' +
          noteTags(F.orbs) +
          '<div class="scent-btns">' + scentsIn(k).map(function (s) {
            return '<button class="scent-btn" data-scent="' + esc(s.id) + '">' + esc(s.n) + '</button>';
          }).join('') + '</div>' +
        '</section>';
    }).join('');

    return '' +
    '<main class="screen screen--sub">' +
      '<h2 class="screen-title screen-title--flush">Scent families — ' + G.word + '</h2>' +
      '<p class="screen-sub">Tap any scent to see it as a match card.</p>' +
      '<div class="stack">' + list + '</div>' +
    '</main>';
  }

  function cheatScreen() {
    var isHer = state.gender === 'her';

    var sheets = famsFor(state.gender).map(function (k) {
      var F = FAMS[k];
      return '' +
        '<section class="cheat">' +
          '<div class="cheat__head" style="background:linear-gradient(120deg, ' + F.c[0] + '24, transparent 65%)">' +
            '<span class="cheat__dot" style="background:radial-gradient(circle at 30% 28%, ' + F.c[0] + ', ' + F.c[1] + ')"></span>' +
            '<span class="cheat__label">' + esc(F.label) + '</span>' +
            '<span class="cheat__traits">' + esc(F.traits) + '</span>' +
          '</div>' +
          scentsIn(k).map(function (s) {
            return '' +
              '<div class="cheat__row">' +
                '<div class="cheat__top">' +
                  '<span class="cheat__name">' + esc(s.n) + '</span>' +
                  '<span class="cheat__notes">' + esc(s.notes) + '</span>' +
                '</div>' +
                '<div class="cheat__mem"><em>' + esc(s.mem) + '</em></div>' +
                (s.line ? '<div class="cheat__say">Say it: “' + esc(s.line) + '”</div>' : '') +
              '</div>';
          }).join('') +
        '</section>';
    }).join('');

    var quick = QUICK[state.gender].map(function (r) {
      var names = r[1].map(function (id) { return byId[id].n; }).join(' • ');
      return '' +
        '<div class="quick__row">' +
          '<div class="quick__want">“I want something ' + esc(r[0]) + '”</div>' +
          '<div class="quick__names">→ ' + esc(names) + '</div>' +
        '</div>';
    }).join('');

    var closer = isHer
      ? '<section class="staff-panel">' +
          '<h3>The Mayja Selling Formula</h3>' +
          '<div class="stack" style="gap:12px">' + FORMULA.map(function (f) {
            return '' +
              '<div class="formula__step">' +
                '<div class="formula__n">' + esc(f.n) + '</div>' +
                '<div>' +
                  '<div class="formula__t">' + esc(f.t) + '</div>' +
                  '<div class="formula__d">' + esc(f.d) + '</div>' +
                '</div>' +
              '</div>';
          }).join('') + '</div>' +
          '<div class="formula__sign">✦ “Wear Mayja Skin. Smell Expensive.” ✦</div>' +
        '</section>'
      : '<section class="staff-panel">' +
          '<h3>Easy Memory Tricks</h3>' +
          '<div class="tricks">' + TRICKS.map(function (t) {
            return '<div><b>' + esc(t.n) + '</b> = ' + esc(t.m) + '</div>';
          }).join('') + '</div>' +
        '</section>';

    return '' +
    '<main class="screen screen--sub">' +
      '<div class="staff-head">' +
        '<h2>Staff Cheat Sheet</h2>' +
        '<div class="staff-badge">STAFF ONLY</div>' +
      '</div>' +
      '<p class="screen-sub" style="margin:6px 0 20px">Don’t just list notes — ask: ' +
        '<em>“Do you like sweet, fruity, floral, warm, or fresh?”</em> Then go straight to the family.</p>' +

      // The lookup table leads: it is what staff reach for mid-conversation.
      // The full family sheets sit below for when there is time to browse.
      '<section class="quick">' +
        '<h3>10-Second Customer Match</h3>' +
        '<div class="stack" style="gap:10px">' + quick + '</div>' +
      '</section>' +

      '<div class="stack" style="gap:14px; margin-top:22px">' + sheets + '</div>' +

      closer +
    '</main>';
  }

  /** Dollar amount from a price string like "$30". */
  function amount(p) { return parseFloat(String(p).replace(/[^0-9.]/g, '')) || 0; }

  function money(n) {
    return '$' + (n % 1 === 0 ? n : n.toFixed(2));
  }

  function cartTotals() {
    var count = 0, total = 0;
    Object.keys(state.cart).forEach(function (i) {
      var qty = state.cart[i];
      count += qty;
      total += qty * amount(PRICES[i][1]);
    });
    return { count: count, total: total };
  }

  /* The price list doubles as the till: tap a line to ring it up, and the
   * running total stays pinned under the header while the list scrolls. */
  function pricesScreen() {
    var t = cartTotals();

    var rows = PRICES.map(function (p, i) {
      var qty = state.cart[i] || 0;
      return '' +
        '<div class="price-row' + (qty ? ' is-on' : '') + '">' +
          '<button class="price-row__add" data-add="' + i + '"' +
            ' aria-label="Add ' + esc(p[0]) + ', ' + esc(p[1]) + '">' +
            '<span class="price-row__n">' + esc(p[0]) + '</span>' +
            '<span class="price-row__dots"></span>' +
            '<span class="price-row__p">' + esc(p[1]) + '</span>' +
          '</button>' +
          '<div class="price-row__step">' +
            (qty
              ? '<button class="price-row__sub" data-sub="' + i + '"' +
                  ' aria-label="Remove one ' + esc(p[0]) + '">−</button>' +
                '<span class="price-row__qty">' + qty + '</span>'
              : '') +
          '</div>' +
        '</div>';
    }).join('');

    return '' +
    '<main class="screen screen--sub">' +
      '<div class="price-head">' +
        '<div>' +
          '<h2 class="screen-title screen-title--flush">Price List</h2>' +
          '<p class="screen-sub" style="margin:0">Tap a line to add it up.</p>' +
        '</div>' +
      '</div>' +

      '<div class="tally" role="status" aria-live="polite">' +
        '<div class="tally__count">' +
          (t.count ? t.count + (t.count === 1 ? ' item' : ' items') : 'Nothing added yet') +
        '</div>' +
        '<div class="tally__right">' +
          '<div class="tally__total">' + money(t.total) + '</div>' +
          (t.count ? '<button class="tally__clear" data-clear>CLEAR</button>' : '') +
        '</div>' +
      '</div>' +

      '<section class="price-card">' + rows + '</section>' +
      '<p class="price-note">All natural, thoughtfully crafted, intentional improvement ' +
        'of your skin. Carefully sourced &amp; incorporating all things amazing. ' +
        '<span>Indulge your senses.</span></p>' +
    '</main>';
  }

  var SCREENS = {
    home: homeScreen, search: searchScreen, quiz: quizScreen,
    results: resultsScreen, fams: famsScreen, cheat: cheatScreen, prices: pricesScreen
  };

  /* ------------------------------------------------------------ chrome */

  function header() {
    var isHer = state.gender === 'her';
    return '' +
    '<header class="masthead">' +
      '<button class="brand" data-nav="home" aria-label="Your Mayja Match — home">' +
        '<img class="brand__logo" src="' + IMG + 'mayja-logo.png" alt="Mayja Skin">' +
        '<span class="fest-tag fest-tag--glow">× AFRO+ FEST</span>' +
      '</button>' +
      '<div class="gender-switch" role="group" aria-label="Shopping for">' +
        '<button data-gender="her" aria-pressed="' + isHer + '">HER</button>' +
        '<button data-gender="him" aria-pressed="' + !isHer + '">HIM</button>' +
      '</div>' +
    '</header>';
  }

  var TABS = [
    { k: 'home',   label: 'MATCH',    icon: '✦' },
    { k: 'fams',   label: 'FAMILIES', icon: '❋' },
    { k: 'cheat',  label: 'STAFF',    icon: '♛' },
    { k: 'prices', label: 'PRICES',   icon: '♢' }
  ];

  function tab(t) {
    var on = state.screen === t.k;
    return '' +
      '<button class="tab" data-nav="' + t.k + '"' + (on ? ' aria-current="page"' : '') + '>' +
        '<span class="tab__icon" aria-hidden="true">' + t.icon + '</span>' +
        '<span class="tab__label">' + t.label + '</span>' +
      '</button>';
  }

  function tabbar() {
    return '' +
    '<nav class="tabbar" aria-label="Main">' +
      '<div class="tabbar__inner">' +
        tab(TABS[0]) + tab(TABS[1]) +
        '<div class="pay-slot">' +
          '<button class="pay-fab" data-open="pay">PAY</button>' +
        '</div>' +
        tab(TABS[2]) + tab(TABS[3]) +
      '</div>' +
    '</nav>';
  }

  function joinModal() {
    return '' +
    '<div class="scrim scrim--center" data-close="join">' +
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="join-title">' +
        '<div class="modal__head">' +
          '<img class="modal__ceo" src="' + IMG + 'ceo.png" alt="Madonna Campbell">' +
          '<button class="btn-close btn-close--sm" data-close="join" aria-label="Close">✕</button>' +
        '</div>' +
        '<h3 id="join-title">Join the Mayja list</h3>' +
        '<p>New drops, festival-only deals, and your match saved for later.</p>' +
        smsScan('lg') +
      '</div>' +
    '</div>';
  }

  function paySheet() {
    return '' +
    '<div class="scrim scrim--bottom" data-close="pay">' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pay-title">' +
        '<div class="sheet__head">' +
          '<h3 id="pay-title">Fast Checkout ✦</h3>' +
          '<button class="btn-close" data-close="pay" aria-label="Close checkout">✕</button>' +
        '</div>' +
        '<p class="sheet__sub">Scan a code or use the number — checkout in seconds.</p>' +
        '<div class="pay-grid">' +
          '<div class="pay-card pay-card--qr">' +
            '<div class="pay-card__label pay-card__label--venmo">VENMO</div>' +
            '<img class="pay-card__qr" src="' + IMG + 'qr-venmo.png" alt="Venmo QR code for @Madonna-Campbell">' +
            '<div class="pay-card__handle">@Madonna-Campbell</div>' +
            '<div class="pay-card__meta">Madonna Campbell</div>' +
            '<a class="tap-link" href="' + VENMO_URL + '">OPEN VENMO APP</a>' +
          '</div>' +
          '<div class="pay-card pay-card--qr">' +
            '<div class="pay-card__label pay-card__label--zelle">ZELLE</div>' +
            '<img class="pay-card__qr" src="' + IMG + 'qr-zelle.png" alt="Zelle QR code for Madonna Campbell">' +
            // Note: the code itself credits madonnacampbell6@gmail.com. This
            // number is what the design specified for anyone paying by hand.
            '<div class="pay-card__handle">410-841-9918</div>' +
            '<div class="pay-card__meta">Madonna Campbell</div>' +
            '<a class="tap-link" href="' + ZELLE_URL + '">OPEN ZELLE APP</a>' +
          '</div>' +
        '</div>' +
        '<div class="pay-grid pay-grid--half">' +
          '<div class="pay-card">' +
            '<div class="pay-card__label pay-card__label--gold">APPLE PAY</div>' +
            '<div class="pay-card__value">410-841-9918</div>' +
            '<div class="pay-card__meta">+$2 convenience</div>' +
          '</div>' +
          '<div class="pay-card">' +
            '<div class="pay-card__label pay-card__label--gold">TAP TO PAY</div>' +
            '<div class="pay-card__value">Wallet · contactless</div>' +
            '<div class="pay-card__meta">Ask staff to start it</div>' +
          '</div>' +
        '</div>' +
        '<div class="sheet__sign">Madonna Campbell — CEO, Mayja Skin</div>' +
      '</div>' +
    '</div>';
  }

  /* --------------------------------------------------------------- render */

  var io = null;

  /* Elements rest visible (see styles.css). We only hide the ones that start
   * below the fold, then let the observer fade them in and out on scroll — so
   * whatever is on screen at load is already painted, never a blank first frame. */
  function observeAnims() {
    if (reducedMotion || !('IntersectionObserver' in window)) return;

    if (!io) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { e.target.classList.toggle('is-out', !e.isIntersecting); });
      }, { threshold: 0.12 });
    }

    var fold = window.innerHeight;
    [].forEach.call(document.querySelectorAll('[data-anim]'), function (el) {
      if (el.getBoundingClientRect().top > fold) el.classList.add('is-out');
      io.observe(el);
    });
  }

  function render() {
    if (io) { io.disconnect(); io = null; }

    var overlay = state.payOpen ? paySheet() : (state.joinOpen ? joinModal() : '');
    document.body.style.overflow = overlay ? 'hidden' : '';

    root.innerHTML =
      '<div class="app">' +
        '<div class="shell">' + header() + SCREENS[state.screen]() + '</div>' +
        tabbar() +
      '</div>' + overlay;

    observeAnims();

    if (overlay) {
      var dialog = root.querySelector('[role="dialog"]');
      var first = dialog.querySelector('input, button');
      if (first) first.focus();
    }
  }

  /** Repaint just the search hits, so the input keeps focus and caret. */
  function renderHits() {
    var box = document.getElementById('hits');
    if (box) box.innerHTML = hitsMarkup();
  }

  /* --------------------------------------------------------------- state */

  function set(patch, opts) {
    Object.keys(patch).forEach(function (k) { state[k] = patch[k]; });
    if (!opts || !opts.silent) render();
  }

  /** Update state without repainting — for text inputs mid-keystroke. */
  function poke(patch) { set(patch, { silent: true }); }

  /* Some embedding contexts refuse history writes; navigation must not depend
   * on them, so every call is best-effort. */
  function pushScreen(screen) {
    try {
      if (history.state && history.state.screen === screen) return;
      history.pushState({ screen: screen }, '', '#' + screen);
    } catch (e) { /* history unavailable — screen state still lives in `state` */ }
  }

  function go(screen, patch) {
    set(Object.assign({ screen: screen }, patch || {}));
    window.scrollTo(0, 0);
    pushScreen(screen);
  }

  function setGender(which) {
    if (state.gender === which) return;
    var screen = state.screen === 'results' || state.screen === 'quiz' ? 'home' : state.screen;
    set({ gender: which, screen: screen, quizFam: null, chips: [], query: '' });
  }

  /** Quiz scoring: family match counts triple, each mood chip counts double,
   *  and the original catalogue order breaks ties. */
  function revealMatches() {
    var fam = state.quizFam;
    var scored = SCENTS
      .filter(function (s) { return s.g === state.gender; })
      .map(function (s, i) {
        var hits = s.tags.filter(function (t) { return state.chips.indexOf(t) !== -1; }).length;
        return { id: s.id, sc: (s.f === fam ? 3 : 0) + hits * 2 - i * 0.001 };
      })
      .sort(function (a, b) { return b.sc - a.sc; });

    go('results', {
      resultIds: scored.slice(0, 3).map(function (x) { return x.id; }),
      matchNote: 'YOUR VIBE: ' + FAMS[fam].label.toUpperCase()
    });
  }

  /** Tapping a scent on the Families screen shows it ranked first, with two
   *  siblings from the same family behind it. */
  function pickScent(id) {
    var s = byId[id];
    var siblings = scentsIn(s.f)
      .filter(function (x) { return x.id !== id; })
      .slice(0, 2)
      .map(function (x) { return x.id; });
    go('results', {
      resultIds: [id].concat(siblings),
      matchNote: FAMS[s.f].label.toUpperCase() + ' FAMILY'
    });
  }

  function pickDupe(name) {
    var d = DUPES.filter(function (x) {
      return x.g === state.gender && x.n === name;
    })[0];
    if (!d) return;
    go('results', { resultIds: d.m, matchNote: 'MATCHED TO ' + d.n.toUpperCase() });
  }

  /** Ring an item up or take one off; zero quantities drop out of the cart. */
  function addToCart(index, delta) {
    var cart = Object.assign({}, state.cart);
    var qty = (cart[index] || 0) + delta;
    if (qty > 0) cart[index] = qty;
    else delete cart[index];
    set({ cart: cart });
  }

  function closeOverlays() {
    if (state.payOpen || state.joinOpen) set({ payOpen: false, joinOpen: false });
  }

  /* --------------------------------------------------------------- events */

  root.addEventListener('click', function (e) {
    var el;

    // Scrim taps close; taps inside the dialog do not.
    el = e.target.closest('[data-close]');
    if (el && (el === e.target || !e.target.closest('[role="dialog"]'))) {
      closeOverlays();
      return;
    }

    el = e.target.closest('[data-open]');
    if (el) {
      set(el.getAttribute('data-open') === 'pay' ? { payOpen: true } : { joinOpen: true });
      return;
    }

    el = e.target.closest('[data-sub]');
    if (el) { addToCart(el.getAttribute('data-sub'), -1); return; }

    el = e.target.closest('[data-add]');
    if (el) { addToCart(el.getAttribute('data-add'), 1); return; }

    if (e.target.closest('[data-clear]')) { set({ cart: {} }); return; }

    el = e.target.closest('[data-nav]');
    if (el) {
      var to = el.getAttribute('data-nav');
      go(to, to === 'search' ? { query: '' } : to === 'quiz' ? { quizFam: null, chips: [] } : null);
      return;
    }

    el = e.target.closest('[data-go-fams]');
    if (el) { go('fams'); return; }

    el = e.target.closest('[data-gender]');
    if (el) { setGender(el.getAttribute('data-gender')); return; }

    el = e.target.closest('[data-dupe]');
    if (el) { pickDupe(el.getAttribute('data-dupe')); return; }

    el = e.target.closest('[data-scent]');
    if (el) { pickScent(el.getAttribute('data-scent')); return; }

    el = e.target.closest('[data-fam]');
    if (el) { set({ quizFam: el.getAttribute('data-fam'), chips: [] }); return; }

    el = e.target.closest('[data-chip]');
    if (el) {
      var t = el.getAttribute('data-chip');
      var on = state.chips.indexOf(t) !== -1;
      // Keep at most two moods; the newest wins.
      set({ chips: on ? state.chips.filter(function (x) { return x !== t; })
                      : state.chips.concat(t).slice(-2) });
      return;
    }

    if (e.target.closest('[data-quiz-back]')) { set({ quizFam: null }); return; }
    if (e.target.closest('[data-see-match]')) { revealMatches(); return; }
  });

  root.addEventListener('input', function (e) {
    if (e.target.id === 'scent-search') {
      poke({ query: e.target.value });
      renderHits();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeOverlays();
  });

  // Hardware/browser back closes an overlay first, then walks back a screen.
  window.addEventListener('popstate', function (e) {
    if (state.payOpen || state.joinOpen) {
      closeOverlays();
      pushScreen(state.screen);
      return;
    }
    var screen = (e.state && e.state.screen) || 'home';
    if (!SCREENS[screen]) screen = 'home';
    set({ screen: screen });
    window.scrollTo(0, 0);
  });

  /* ----------------------------------------------------------------- boot */

  var start = (location.hash || '').replace('#', '');
  if (SCREENS[start] && start !== 'results') state.screen = start;
  try {
    history.replaceState({ screen: state.screen }, '', '#' + state.screen);
  } catch (e) { /* see pushScreen */ }
  render();
}());
