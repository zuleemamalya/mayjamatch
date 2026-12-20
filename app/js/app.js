/**
 * Mayja Skin — Red Hot Holiday Scent Soirée.
 *
 * A matcher and a till in one app: find the scent, ring up the basket, take
 * the money with the amount already in the code, and put the customer on
 * Madonna's list before she walks away.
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
      TALK = D.TALK, TALK_CATS = D.TALK_CATS,
      byId = D.byId, PRODUCTS = D.PRODUCTS, CATS = D.CATS, DUPE_CATS = D.DUPE_CATS,
      TAX = D.TAX, PAY = D.PAY, EVENT = D.EVENT;

  var S = window.MayjaStore;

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
  var SMS_TEXT = "Hi Madonna! I'm at the Red Hot Holiday Soiree - please add me to the Mayja Skin list.";
  var SMS_HREF = 'sms:' + TEL + '?&body=' + encodeURIComponent(SMS_TEXT);

  /* The exact URLs Madonna's own Venmo and Zelle codes encode. They are
   * https universal links, which is what makes a phone hand off to the
   * installed app instead of opening a web page — a venmo:// style scheme
   * would look more direct but phone cameras refuse to open one from a QR,
   * so scanning would silently do nothing. Tapping and scanning therefore
   * land in the same place. */
  var VENMO_URL = 'https://venmo.com/code?user_id=2634345269428224618&created=1788196625.238504';
  /* Her code as she sent it on 17 December. The token is her phone number
   * now, not the gmail address the September code carried — that one would
   * have sent people to a Zelle token she may no longer have registered. */
  var ZELLE_URL = 'https://enroll.zellepay.com/qr-codes?data=eyJuYW1lIjoiTUFET05OQSIsImFjdGlvbiI6InBheW1lbnQiLCJ0b2tlbiI6IjQxMDg0MTk5MTgifQ==';

  /* Android can launch an app by package name straight from a web page, with
   * no cooperation from its developer. iOS cannot: it needs a custom scheme or
   * universal link that the app itself registers, and GoDaddy publishes
   * neither. So this button exists on Android only.
   *
   * It opens GoDaddy Commerce. It cannot carry the amount \u2014 there is no
   * documented deep link that takes one \u2014 so the seller still keys in the
   * total. It saves hunting for the icon, nothing more.
   *
   * Package name is from third-party APK mirrors, not from GoDaddy, so treat
   * it as unconfirmed: if it is wrong the link falls through to the Play Store
   * listing rather than failing silently. */
  var GD_PACKAGE = 'com.godaddy.gx.go';
  var GD_STORE = 'https://play.google.com/store/apps/details?id=' + GD_PACKAGE;
  var GD_INTENT = 'intent://#Intent;package=' + GD_PACKAGE +
                  ';S.browser_fallback_url=' + encodeURIComponent(GD_STORE) + ';end';

  var isAndroid = /android/i.test(navigator.userAgent || '');

  /* The OS accessibility setting is the only thing that suppresses motion. */
  var reducedMotion = window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- state */

  var CHECKOUT_KEY = 'mayja.checkout';

  function blankCheckout() {
    return {
      step: 'cart', method: null,
      name: '', email: '', phone: '', optIn: true, subInterest: false,
      saving: false, synced: false, lastOrder: null
    };
  }

  /* A finished sale is not worth coming back to — that confirmation belongs to
   * a customer who has already walked away — so `done` restores as a fresh
   * basket. Everything earlier in the flow is restored where it was. */
  function restoreCheckout() {
    var blank = blankCheckout();
    try {
      var saved = JSON.parse(window.localStorage.getItem(CHECKOUT_KEY) || 'null');
      if (!saved || saved.step === 'done') return blank;
      return {
        step: saved.step || 'cart',
        method: saved.method || null,
        name: saved.name || '', email: saved.email || '', phone: saved.phone || '',
        optIn: saved.optIn !== false,
        subInterest: !!saved.subInterest,
        saving: false, synced: false, lastOrder: null
      };
    } catch (e) { return blank; }
  }

  function saveCheckout(c) {
    try {
      window.localStorage.setItem(CHECKOUT_KEY, JSON.stringify({
        step: c.step, method: c.method, name: c.name, email: c.email,
        phone: c.phone, optIn: c.optIn, subInterest: c.subInterest
      }));
    } catch (e) { /* a till that cannot remember is still a till */ }
  }

  var state = {
    screen: 'home',
    gender: 'her',
    query: '',
    quizFam: null,
    dupeCat: null,

    /* The guest book: PIN entry, the search, and whoever is open. */
    guests: {
      pinTry: '', pinError: '', checking: false,
      query: '', hits: [], searching: false, failed: false,
      open: null, likes: [], note: '', saving: false, saved: false
    },
    /* The staff door. One code, the same one the guest book takes, so a
     * seller types it once per phone and gets both. */
    unlock: { code: '', error: '', checking: false },

    /* Which table-talk card is face up. -1 until the screen deals one. */
    talkAt: -1,

    chips: [],
    resultIds: [],
    matchNote: '',
    joinOpen: false,

    /* The checkout walks forward through cart -> pay -> capture -> done.
     * `method` is null until a lane is picked, so the pay step knows whether
     * to show the lane list or the chosen lane's code.
     *
     * Restored from the phone, because Tap to Pay sends the seller out of this
     * app and back: they should return to the screen they left, with the
     * amount still on it, not to an empty basket. */
    checkout: restoreCheckout(),

    /* The standalone signup, for a guest who wants the list or the 2027
     * subscription box without buying anything tonight. */
    join: { name: '', email: '', phone: '', optIn: true, subInterest: false,
            saving: false, done: false },

    /* Shown on the staff screen so a seller can see nothing is stranded. */
    pending: 0,
    takings: null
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
  /* Typing wins over the chips: if someone is mid-search the category filter
   * would only get in the way. With neither, show nothing and let the chips
   * do the asking — an arbitrary six names is noise. */
  function dupeHits() {
    var q = state.query.trim().toLowerCase();
    var pool = DUPES.filter(function (d) { return d.g === state.gender; });

    if (q) {
      return pool.filter(function (d) {
        return (d.n + ' ' + d.b).toLowerCase().indexOf(q) !== -1;
      }).slice(0, 12);
    }
    if (state.dupeCat) {
      return pool.filter(function (d) { return d.c === state.dupeCat; });
    }
    return [];
  }

  function dupeCount(cat) {
    return DUPES.filter(function (d) {
      return d.g === state.gender && d.c === cat;
    }).length;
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
        '<div class="eyebrow">DEC 19 · RED HOT HOLIDAY SCENT SOIRÉE</div>' +
        // One heading for the whole name, so "Your Mayja Match" reads as a
        // single title rather than three unrelated blocks.
        '<h1 class="lockup">' +
          '<span class="lockup__word">Your</span>' +
          '<span class="wordmark">MAYJA</span>' +
          '<span class="lockup__word">Match</span>' +
        '</h1>' +
        /* The same screen is read by two different people. A guest is
         * choosing for herself; a seller is working somebody standing in
         * front of them, and "I have a favorite" in her voice is no use as an
         * instruction. Guest wording is left exactly as it was. */
        (S.isStaff()
          ? '<p class="hero__sub">Find ' + G.poss + ' match in under a minute. ' +
              'Start with whichever ' + G.pronoun + ' answers faster.</p>'
          : '<p class="hero__sub">Find the scent that smells like <em>you</em> — ' +
              'shopping for ' + G.word + ' right now.</p>') +
      '</section>' +

      '<section class="options">' +
        // Card titles are spans, not headings: a <button> may only contain
        // phrasing content, and the screen's real heading is the hero above.
        (S.isStaff()
          ? '<button class="option" data-anim data-nav="search">' +
              '<span class="kicker">ASK THIS FIRST</span>' +
              '<span class="option__title">“What do you wear now?”</span>' +
              '<span class="option__blurb">Type any scent ' + G.pronoun + ' names — ' +
                'ours or a designer. The closest three Mayja scents come back ranked.</span>' +
              '<span class="option__cta">LOOK IT UP <span>→</span></span>' +
            '</button>' +
            '<button class="option option--quiz" data-anim data-nav="quiz">' +
              '<span class="kicker">IF ' + G.pronoun.toUpperCase() + ' CAN’T NAME ONE</span>' +
              '<span class="option__title">“Sweet or fresh?”</span>' +
              '<span class="option__blurb">A family and a couple of moods. Quicker than ' +
                /* object pronoun, not possessive: "waiting for him", never
                 * "waiting for his". */
                'waiting for ' + G.word + ' to think of a name.</span>' +
              '<span class="option__cta">RUN THE QUIZ <span>→</span></span>' +
            '</button>'
          : '<button class="option" data-anim data-nav="search">' +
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
            '</button>') +
      '</section>' +

      '<section data-anim style="margin-top:22px">' +
        '<div class="strip-head">' +
          '<h3>' + (S.isStaff() ? 'Walk ' + G.word + ' through the families'
                                 : 'Explore ' + G.poss + ' scent families') + '</h3>' +
          '<button class="link-btn" data-nav="fams">SEE ALL →</button>' +
        '</div>' +
        '<div class="strip">' + strip + '</div>' +
      '</section>' +

      /* Discoverable without hunting the tab bar: this is the thing to do
       * while she is sitting down, so it sits with the other things to do. */
      (S.isStaff()
        ? ''
        : '<section data-anim style="margin-top:22px">' +
            '<button class="talk-band" data-nav="talk">' +
              '<span class="talk-band__eyebrow">WHILE YOU\u2019RE SITTING</span>' +
              '<span class="talk-band__title">Table talk</span>' +
              '<span class="talk-band__blurb">' + TALK.length + ' questions to get the ' +
                'table going. Tap one, answer out loud, pass the phone to your left.</span>' +
              '<span class="talk-band__cta">DEAL A CARD <span>\u2192</span></span>' +
            '</button>' +
          '</section>') +

      '<section class="duo" data-anim>' +
        '<button class="duo-card" data-open="join">' +
          '<img class="duo-card__ceo" src="' + IMG + 'ceo.png" alt="Madonna Campbell, CEO of Mayja Skin">' +
          '<span class="duo-card__body">' +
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

      /* The way in for whoever is working tonight. Findable — a seller
       * should not have to be told where it is — but quiet enough that a
       * guest scrolling past reads it as a footer and keeps going. */
      (S.isStaff()
        ? ''
        : '<button class="staff-door" data-nav="unlock">Staff login</button>') +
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
      '<p class="screen-sub">Type what ' + G.pronoun + ' wears, or pick the kind of thing ' +
        G.pronoun + ' likes. ' +
        esc(String(DUPES.filter(function (d) { return d.g === state.gender; }).length)) +
        ' fragrances mapped.</p>' +
      '<label class="sr-only" for="scent-search">Search designer fragrances</label>' +
      '<input class="search-input" id="scent-search" type="search" autocomplete="off"' +
        ' autocapitalize="words" spellcheck="false"' +
        ' placeholder="' + esc(hint) + '" value="' + esc(state.query) + '">' +

      '<div id="hits">' + hitsMarkup() + '</div>' +
    '</main>';
  }

  /** Rendered on its own so typing can repaint just this block. */
  /* The chips are for the customer who cannot name a single fragrance, which
   * at a party is most of them. They live inside #hits so a keystroke repaints
   * them along with the results — the input is outside it and keeps its caret. */
  function catChips() {
    return '<div class="dupe-cats">' + DUPE_CATS.map(function (c) {
      var on = state.dupeCat === c.k;
      return '<button class="dupe-cat' + (on ? ' is-on' : '') + '"' +
               ' data-dupe-cat="' + c.k + '" aria-pressed="' + on + '">' +
               '<span class="dupe-cat__label">' + esc(c.label) + '</span>' +
               '<span class="dupe-cat__hint">' + esc(c.hint) + '</span>' +
               '<span class="dupe-cat__n">' + dupeCount(c.k) + '</span>' +
             '</button>';
    }).join('') + '</div>';
  }

  function hitsMarkup() {
    var hits = dupeHits();
    var q = state.query.trim();
    var chips = q ? '' : catChips();

    /* Nothing picked yet: the chips above are the prompt, so say what to do
     * rather than showing an arbitrary handful of names. */
    if (!hits.length && !q && !state.dupeCat) {
      return chips + '<p class="hits-prompt">Pick one above, or start typing a name.</p>';
    }

    if (!hits.length && q.length > 1) {
      return chips +
        '<div class="empty">' +
          '<div class="empty__title">No direct match — no problem.</div>' +
          '<p>Take the 10-second vibe quiz instead.</p>' +
          '<button class="btn-gold" data-nav="quiz">TAKE THE QUIZ</button>' +
        '</div>';
    }

    return chips + '<div class="hit-list">' + hits.map(function (d) {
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
      var bg = 'linear-gradient(160deg, ' + r.c[1] + '2e 0%, #1c0a0d 45%),' +
               'radial-gradient(110% 90% at 88% -10%, ' + r.c[0] + '55, transparent 55%),' +
               'radial-gradient(80% 90% at -10% 110%, ' + r.c[2] + '33, transparent 60%), #1c0a0d';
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
        (S.isStaff()
          ? '<button class="btn-gold btn-gold--lift" data-nav="sell">RING IT UP ✦</button>'
          : '<button class="btn-gold btn-gold--lift" data-nav="shop">SHOP THESE ✦</button>') +
      '</div>' +

      '<section class="save-card" data-anim>' +
        '<h3>Save your match</h3>' +
        '<p>Text us and we’ll send your top 3 plus what’s new this season.</p>' +
        smsScan('sm') +
      '</section>' +
    '</main>';
  }

  function famsScreen() {
    var G = g();
    var list = famsFor(state.gender).map(function (k) {
      var F = FAMS[k];
      var bg = 'linear-gradient(150deg, ' + F.c[1] + '1f 0%, #1c0a0d 50%), #1c0a0d';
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

      // Tonight's numbers sit above the selling aids: it is the first thing
      // anyone picks the phone up to check.
      '<section class="tonight">' +
        '<div class="tonight__head">' +
          '<h3>Tonight</h3>' +
          '<button class="link-btn" data-refresh-takings>REFRESH</button>' +
        '</div>' +
        (state.takings
          ? '<div class="tonight__grid">' +
              '<div class="stat"><span class="stat__v">' +
                money(S.cents(Number(state.takings.revenue || 0))) +
                '</span><span class="stat__k">taken</span></div>' +
              '<div class="stat"><span class="stat__v">' +
                esc(state.takings.order_count || 0) +
                '</span><span class="stat__k">sales</span></div>' +
              '<div class="stat"><span class="stat__v">' +
                esc(state.takings.items_sold || 0) +
                '</span><span class="stat__k">items</span></div>' +
              '<div class="stat"><span class="stat__v">' +
                esc(state.takings.contact_count || 0) +
                '</span><span class="stat__k">on the list</span></div>' +
            '</div>'
          : '<p class="tonight__wait">Tap refresh to pull the totals for every ' +
            'phone selling tonight.</p>') +

        (state.pending
          ? '<div class="tonight__queue">' + state.pending +
            (state.pending === 1 ? ' sale is' : ' sales are') +
            ' still on this phone, waiting for signal. They upload by themselves.</div>'
          : '') +

        '<label class="field field--inline">' +
          '<span class="field__label">This phone</span>' +
          '<input class="field__input" id="device-label" type="text"' +
            ' autocapitalize="words" placeholder="e.g. Front table"' +
            ' value="' + esc(S.deviceLabel()) + '">' +
        '</label>' +
        '<p class="tonight__hint">Naming the phone tags every sale from it, so ' +
          'Madonna can see which table did what afterwards.</p>' +

        /* Only one phone is signed into Stripe. The others must not offer a
         * card they cannot take. */
        '<button class="optin optin--card" data-card-toggle aria-pressed="' + S.cardEnabled() + '">' +
          '<span class="optin__box" aria-hidden="true">' + (S.cardEnabled() ? '&check;' : '') + '</span>' +
          '<span class="optin__text">GoDaddy Commerce is signed in here' +
            '<span class="optin__sub">Tick this only on phones with the GoDaddy Commerce ' +
              'app signed in. Tap to Pay stays hidden everywhere else.</span>' +
          '</span>' +
        '</button>' +

        /* Guests have this on their own phones, but a seller working a quiet
         * table is the one who most needs something to open with. */
        '<button class="link-btn link-btn--quiet" data-nav="talk">' +
          'Table talk cards \u2014 ' + TALK.length + ' openers for a quiet table</button>' +

        /* The way back out, kept with the other per-phone settings rather
         * than anywhere a thumb might find it mid-sale. */
        '<button class="link-btn link-btn--quiet" data-leave-staff>' +
          'Hand this phone to a guest → leave staff mode</button>' +
      '</section>' +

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

  /* ------------------------------------------------------------- selling */

  function money(c) { return S.money(c); }

  /** A QR with the amount already inside it, drawn as scalable vector. */
  function qrSvg(text) {
    if (!window.qrcode) return '';
    try {
      var qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch (e) { return ''; }
  }

  /* What is left of a limited line, as the seller sees it. Null for anything
   * without a limit, which is almost everything. */
  function stockTag(p) {
    var left = S.remaining(p);
    if (left === null) return '';
    var cls = left === 0 ? ' is-out' : left <= 1 ? ' is-last' : '';
    var text = left === 0 ? 'all gone' : left === 1 ? 'last one' : left + ' left';
    return '<span class="sell-item__limit' + cls + '">' + text + '</span>';
  }

  /* The shelf. The seller's till and the guest's shop are the same grid with
   * the same prices, the same stock counts and the same stepper \u2014 only the
   * words spoken to a screen reader differ, because one person is ringing a
   * sale up and the other is picking things out. Kept in one place so a price
   * or a product can never show up in one and not the other. */
  function productGrid(forGuest) {
    var cart = S.cart();
    return CATS.map(function (cat) {
      var items = PRODUCTS.filter(function (p) { return p.c === cat.k; });
      if (!items.length) return '';
      return '' +
        '<section class="sell-group">' +
          '<h3 class="sell-group__head">' + esc(cat.label) + '</h3>' +
          '<div class="sell-grid">' + items.map(function (p) {
            var qty = cart[p.id] || 0;
            var gone = S.remaining(p) === 0;
            var add = 'Add ' + esc(p.n) + ', ' + money(S.cents(p.p)) +
                      (forGuest ? ', to your basket' : '');
            return '' +
              '<div class="sell-item' + (qty ? ' is-on' : '') + (gone ? ' is-gone' : '') + '">' +
                '<button class="sell-item__add" data-add="' + esc(p.id) + '"' +
                  (gone ? ' disabled' : '') + ' aria-label="' + add + '">' +
                  '<span class="sell-item__n">' + esc(p.n) + stockTag(p) + '</span>' +
                  '<span class="sell-item__p">' + money(S.cents(p.p)) + '</span>' +
                '</button>' +
                (qty
                  ? '<div class="sell-item__step">' +
                      '<button class="step-btn" data-sub="' + esc(p.id) + '"' +
                        ' aria-label="Remove one ' + esc(p.n) + '">&minus;</button>' +
                      '<span class="sell-item__qty">' + qty + '</span>' +
                      '<button class="step-btn" data-add="' + esc(p.id) + '"' +
                        ' aria-label="Add another ' + esc(p.n) + '">+</button>' +
                    '</div>'
                  : '') +
              '</div>';
          }).join('') + '</div>' +
        '</section>';
    }).join('');
  }

  /* The till. Tap a product to ring it up; the running total rides along
   * under the header so a seller never loses sight of it mid-conversation. */
  function sellScreen() {
    var t = S.totals();
    var groups = productGrid(false);

    return '' +
    '<main class="screen screen--sub">' +
      '<h2 class="screen-title screen-title--flush">Ring it up</h2>' +
      '<p class="screen-sub" style="margin:0 0 14px">Tap anything to add it. The total already ' +
        'includes Maryland tax.</p>' +

      /* One money figure, everywhere: the tax-inclusive total is what the
       * seller actually asks for, so it is what the till and the PAY button
       * both show. The subtotal is only broken out at checkout. */
      '<div class="tally" role="status" aria-live="polite">' +
        '<div class="tally__count">' +
          (t.count
            ? t.count + (t.count === 1 ? ' item' : ' items') +
              '<span class="tally__tax">incl. ' + money(t.tax) + ' tax</span>'
            : 'Nothing added yet') +
        '</div>' +
        '<div class="tally__right">' +
          '<div class="tally__total">' + money(t.total) + '</div>' +
          (t.count
            ? '<button class="tally__go" data-nav="checkout">CHECK OUT &rarr;</button>'
            : '') +
        '</div>' +
      '</div>' +

      groups +

      (D.GIFT_WRAP_FREE
        ? '<p class="price-note">Gift wrapping and gift bags are complimentary with any ' +
          'purchase. <span>More bundles are made up through the evening &mdash; ring those ' +
          'up as the closest bundle and note the difference.</span></p>'
        : '') +
    '</main>';
  }



  /* -------------------------------------------------------- table talk */

  /* One card, face up, and a tap for the next. The whole screen is the
   * button: at a table the phone gets passed around and nobody should have
   * to find a small target in low light with a drink in their hand. */
  function talkScreen() {
    var i = state.talkAt;
    var card = i >= 0 && i < TALK.length ? TALK[i] : null;
    var left = S.talkLeft(TALK.length);

    return '' +
    '<main class="screen screen--sub screen--talk">' +
      '<h2 class="screen-title screen-title--flush">Table talk</h2>' +
      '<p class="screen-sub" style="margin:0 0 16px">Tap the card. Answer it out loud. ' +
        'Pass the phone to your left.</p>' +

      '<div id="talk-card">' + talkCard(card) + '</div>' +

      '<div class="talk-actions">' +
        '<button class="btn-gold btn-gold--lift btn-wide" data-talk-next>' +
          'NEXT CARD &rarr;</button>' +
      '</div>' +

      '<p class="talk-left" id="talk-left">' +
        (left > 0
          ? left + (left === 1 ? ' card left before the deck comes round again'
                               : ' cards left in the deck')
          : 'Last one \u2014 the deck shuffles itself from here') +
      '</p>' +
    '</main>';
  }

  /* Rendered on its own so a tap repaints the card and nothing else: the
   * heading and the button must not flash every time somebody deals. */
  function talkCard(card) {
    if (!card) {
      return '' +
        '<button class="talk-card talk-card--start" data-talk-next>' +
          '<span class="talk-card__cat">RED HOT HOLIDAY</span>' +
          '<span class="talk-card__q">Tap to start</span>' +
          '<span class="talk-card__hint">55 questions. No wrong answers.</span>' +
        '</button>';
    }
    return '' +
      '<button class="talk-card" data-talk-next>' +
        '<span class="talk-card__cat">' + esc(TALK_CATS[card.c] || '') + '</span>' +
        '<span class="talk-card__q">' + esc(card.q) + '</span>' +
        '<span class="talk-card__hint">TAP FOR THE NEXT ONE</span>' +
      '</button>';
  }

  /* -------------------------------------------------------- guest shop */

  /* The same shelf the seller rings from, written for the person buying.
   * A guest builds a basket here and hands the finished list to an
   * associate; she never sees a payment lane, and nothing she taps commits
   * anybody to anything. */
  function shopScreen() {
    return '' +
    '<main class="screen screen--sub">' +
      '<h2 class="screen-title screen-title--flush">Tonight\u2019s shop</h2>' +
      '<p class="screen-sub" style="margin:0 0 14px">Tap anything to drop it in your basket. ' +
        'When you\u2019re ready, show your basket to anyone in a Mayja Skin apron.</p>' +
      productGrid(true) +
      (D.GIFT_WRAP_FREE
        ? '<p class="price-note">Gift wrapping and a gift bag are complimentary with ' +
          'anything you buy tonight &mdash; just ask.</p>'
        : '') +
    '</main>';
  }

  /* Her basket. Deliberately not a checkout: there is no pay button, because
   * payment happens with a person. The one job of this screen is to be
   * readable at arm's length by an associate holding their own phone. */
  function basketScreen() {
    var t = S.totals();

    if (!t.count) {
      return '' +
      '<main class="screen screen--sub">' +
        '<h2 class="screen-title screen-title--flush">Your basket</h2>' +
        '<div class="empty">' +
          '<div class="empty__title">Nothing in it yet.</div>' +
          '<p>Add a few things and your total appears here.</p>' +
          '<button class="btn-gold" data-nav="shop">SEE THE SHOP</button>' +
        '</div>' +
      '</main>';
    }

    var rows = t.lines.map(function (l) {
      return '' +
        '<div class="co-line">' +
          '<div class="co-line__main">' +
            '<span class="co-line__n">' + esc(l.n) + '</span>' +
            '<span class="co-line__unit">' + money(S.cents(l.p)) + ' each</span>' +
          '</div>' +
          '<div class="co-line__step">' +
            '<button class="step-btn" data-sub="' + esc(l.id) + '"' +
              ' aria-label="Remove one ' + esc(l.n) + '">&minus;</button>' +
            '<span class="co-line__qty">' + l.qty + '</span>' +
            '<button class="step-btn" data-add="' + esc(l.id) + '"' +
              ' aria-label="Add another ' + esc(l.n) + '">+</button>' +
          '</div>' +
          '<div class="co-line__sub">' + money(l.sub) + '</div>' +
        '</div>';
    }).join('');

    return '' +
    '<main class="screen screen--sub">' +
      '<h2 class="screen-title screen-title--flush">Your basket</h2>' +
      '<p class="screen-sub" style="margin:0 0 14px">Show this to any Mayja Skin associate ' +
        'and they\u2019ll ring it up for you.</p>' +
      '<section class="co-card">' + rows + '</section>' +
      '<section class="co-sums">' +
        '<div class="co-sum"><span>Subtotal</span><span>' + money(t.subtotal) + '</span></div>' +
        '<div class="co-sum"><span>' + esc(TAX.label) + '</span><span>' + money(t.tax) + '</span></div>' +
        '<div class="co-sum co-sum--total"><span>Total</span><span>' + money(t.total) + '</span></div>' +
      '</section>' +
      (D.GIFT_WRAP_FREE
        ? '<div class="wrap-nudge">Gift wrapping and a gift bag are free &mdash; just ask.</div>'
        : '') +
      '<div class="co-actions">' +
        '<button class="btn-ghost" data-clear>EMPTY IT</button>' +
        '<button class="btn-gold" data-nav="shop">KEEP SHOPPING</button>' +
      '</div>' +
      /* The shelf prices above are before tax; only the total carries it.
       * Saying so plainly is cheaper than an argument at the table. */
      '<p class="tonight__hint" style="margin-top:16px">The total includes ' +
        esc(TAX.label) + '. We take card, Zelle, Venmo or cash.</p>' +
    '</main>';
  }

  /* The staff door. The code is the guest book's code, checked against the
   * database rather than anything shipped in this file, so it can be changed
   * tonight without redeploying. */
  function unlockScreen() {
    var u = state.unlock;
    return '' +
    '<main class="screen screen--sub">' +
      '<button class="btn-back" data-nav="home">\u2190 BACK</button>' +
      '<h2 class="screen-title">Staff login</h2>' +
      '<p class="screen-sub">Ask Ehi or Madonna for the code. You only type it once on ' +
        'this phone.</p>' +
      '<div class="capture" style="margin-top:18px">' +
        '<label class="field">' +
          '<span class="field__label">Staff code</span>' +
          '<input class="field__input" id="unlock-input" type="text" autocomplete="off"' +
            ' autocapitalize="characters" spellcheck="false"' +
            ' placeholder="Type the code" value="' + esc(u.code) + '">' +
        '</label>' +
        (u.error ? '<p class="pin-error">' + esc(u.error) + '</p>' : '') +
        '<button class="btn-gold btn-gold--lift btn-wide" data-unlock-go>' +
          (u.checking ? 'CHECKING&hellip;' : 'UNLOCK') + '</button>' +
      '</div>' +
      '<p class="tonight__hint" style="margin-top:16px">This opens the till, the staff sheet ' +
        'and the guest book. Guests see the shop and their basket, nothing else.</p>' +
    '</main>';
  }

  /* --------------------------------------------------------- checkout */

  function coCart() {
    var t = S.totals();

    if (!t.count) {
      return '' +
        '<div class="empty">' +
          '<div class="empty__title">Nothing in the basket yet.</div>' +
          '<p>Add what she is buying and the total appears here.</p>' +
          '<button class="btn-gold" data-nav="sell">RING IT UP</button>' +
        '</div>';
    }

    var rows = t.lines.map(function (l) {
      return '' +
        '<div class="co-line">' +
          '<div class="co-line__main">' +
            '<span class="co-line__n">' + esc(l.n) + '</span>' +
            '<span class="co-line__unit">' + money(S.cents(l.p)) + ' each</span>' +
          '</div>' +
          '<div class="co-line__step">' +
            '<button class="step-btn" data-sub="' + esc(l.id) + '"' +
              ' aria-label="Remove one ' + esc(l.n) + '">&minus;</button>' +
            '<span class="co-line__qty">' + l.qty + '</span>' +
            '<button class="step-btn" data-add="' + esc(l.id) + '"' +
              ' aria-label="Add another ' + esc(l.n) + '">+</button>' +
          '</div>' +
          '<div class="co-line__sub">' + money(l.sub) + '</div>' +
        '</div>';
    }).join('');

    return '' +
      '<section class="co-card">' + rows + '</section>' +
      '<section class="co-sums">' +
        '<div class="co-sum"><span>Subtotal</span><span>' + money(t.subtotal) + '</span></div>' +
        '<div class="co-sum"><span>' + esc(TAX.label) + '</span><span>' + money(t.tax) + '</span></div>' +
        '<div class="co-sum co-sum--total"><span>Total</span><span>' + money(t.total) + '</span></div>' +
      '</section>' +
      (D.GIFT_WRAP_FREE
        ? '<div class="wrap-nudge">Gift wrapping and a gift bag are free &mdash; offer them.</div>'
        : '') +
      '<div class="co-actions">' +
        '<button class="btn-ghost" data-clear>CLEAR</button>' +
        '<button class="btn-gold btn-gold--lift" data-co-step="pay">TAKE PAYMENT &rarr;</button>' +
      '</div>';
  }

  function coPay() {
    var t = S.totals();
    var co = state.checkout;
    var chosen = co.method;

    if (!chosen) {
      var lanes = S.lanes(t.total);
      return '' +
        '<div class="co-amount">' +
          '<span class="co-amount__label">AMOUNT DUE</span>' +
          '<span class="co-amount__value">' + money(t.total) + '</span>' +
          '<span class="co-amount__tax">includes ' + money(t.tax) + ' tax</span>' +
        '</div>' +
        '<p class="screen-sub" style="margin:0 0 12px">How is she paying?</p>' +
        '<div class="lanes">' + lanes.map(function (l) {
          /* Each lane says what the seller actually does next, rather than a
           * generic "enter the amount by hand" that is true of three of them. */
          var note = l.url ? 'Scan &mdash; amount already filled in'
                   : l.k === 'card' ? 'Key the total into GoDaddy Commerce, tap their card'
                   : l.k === 'zelle' ? 'Scan her code, then tell them the total to type'
                   : l.k === 'cash' ? 'Take it and tap paid'
                   : 'Enter the amount by hand';
          return '' +
            '<button class="lane' + (l.url ? ' lane--fast' : '') + '" data-method="' + esc(l.k) + '">' +
              '<span class="lane__label">' + esc(l.label) + '</span>' +
              '<span class="lane__note">' + note + '</span>' +
            '</button>';
        }).join('') + '</div>' +

        /* The card lane is hidden until the phone says it has the app, which is
         * right but invisible: a seller who needs it would otherwise see three
         * options and no explanation. Say so where they are already looking. */
        (S.cardEnabled() ? '' :
          '<button class="lane-hint" data-nav="cheat">' +
            'Taking a card? Turn on <strong>Tap to Pay</strong> on the STAFF screen ' +
            '&mdash; it only shows on phones with GoDaddy Commerce signed in.' +
          '</button>') +

        '<div class="co-actions">' +
          '<button class="btn-ghost" data-co-step="cart">&larr; BASKET</button>' +
        '</div>';
    }

    var url = S.payUrl(chosen, t.total);
    var cfg = PAY[chosen];
    var body;

    if (url) {
      body = '' +
        '<div class="qr-panel">' +
          '<div class="qr-panel__code">' + qrSvg(url) + '</div>' +
          '<div class="qr-panel__how">Customer scans this. ' + esc(cfg.label) +
            ' opens with <strong>' + money(t.total) + '</strong> already in it.</div>' +
        '</div>' +
        '<a class="tap-link tap-link--block" href="' + esc(url) + '">' +
          'Or open ' + esc(cfg.label) + ' on this phone</a>';
    } else if (chosen === 'card') {
      /* The seller retypes this figure into another app. $318.00 keyed as
       * $31.80 is the easy mistake, and nobody notices until the books are
       * short, so the number is tappable: one tap copies it to paste. */
      body = '' +
        '<div class="pay-manual">' +
          '<button class="pay-manual__big pay-manual__copy" data-copy="' + S.decimal(t.total) + '">' +
            money(t.total) +
            '<span class="pay-manual__copyhint">tap to copy</span>' +
          '</button>' +
          '<div class="pay-manual__note">Open <strong>GoDaddy Commerce</strong> on this ' +
            'phone, key in the total above, and tap their card on the back.</div>' +
        '</div>' +
        (isAndroid
          ? '<a class="tap-link tap-link--block" href="' + GD_INTENT + '">' +
              'OPEN GODADDY COMMERCE</a>'
          : '');
    } else if (chosen === 'cash') {
      body = '<div class="pay-manual"><div class="pay-manual__big">' + money(t.total) + '</div>' +
             '<div class="pay-manual__note">Take cash and tap paid.</div></div>';
    } else if (chosen === 'zelle') {
      /* Same risk on Zelle: her code cannot carry the amount, so the customer
       * is told a figure and types it themselves. */
      /* Zelle refuses to carry an amount in a link, so her code can only open
       * Zelle on the right person. The figure to type sits beside it. */
      body = '' +
        '<div class="qr-panel">' +
          '<img class="qr-panel__img" src="' + IMG + 'qr-zelle.png"' +
            ' alt="Zelle code for Madonna Campbell">' +
          '<div class="qr-panel__how">Scan to open Zelle on Madonna, then type ' +
            '<strong>' + money(t.total) + '</strong>. Zelle will not accept an ' +
            'amount from a code.</div>' +
        '</div>' +
        '<div class="pay-manual" style="margin-top:12px">' +
          '<button class="pay-manual__big pay-manual__copy" data-copy="' + S.decimal(t.total) + '">' +
            money(t.total) +
            '<span class="pay-manual__copyhint">tap to copy</span>' +
          '</button>' +
          '<div class="pay-manual__note">Or send by hand to <strong>' +
            esc(cfg.handle) + '</strong>.</div>' +
        '</div>';
    } else {
      body = '' +
        '<div class="pay-manual">' +
          '<div class="pay-manual__big">' + money(t.total) + '</div>' +
          '<div class="pay-manual__note">' + esc(cfg.label) + ' cannot carry an amount in a code. ' +
            'Send to <strong>' + esc(cfg.handle) + '</strong> and type the total above.</div>' +
        '</div>';
    }

    return '' +
      '<div class="co-amount co-amount--tight">' +
        '<span class="co-amount__label">' + esc(cfg.label).toUpperCase() + '</span>' +
        '<span class="co-amount__value">' + money(t.total) + '</span>' +
      '</div>' +
      body +
      '<div class="co-actions">' +
        '<button class="btn-ghost" data-method-clear>&larr; CHANGE</button>' +
        '<button class="btn-gold btn-gold--lift" data-co-step="capture">PAID &check;</button>' +
      '</div>';
  }

  function coCapture() {
    var co = state.checkout;
    return '' +
      '<h3 class="co-h">Add her to the list</h3>' +
      '<p class="screen-sub" style="margin:0 0 16px">So Madonna can thank her and tell her ' +
        'what is coming next. One field is enough.</p>' +
      '<div class="capture">' +
        '<label class="field">' +
          '<span class="field__label">Name</span>' +
          '<input class="field__input" id="cap-name" type="text" autocomplete="name"' +
            ' autocapitalize="words" value="' + esc(co.name) + '" placeholder="First name is fine">' +
        '</label>' +
        '<label class="field">' +
          '<span class="field__label">Email</span>' +
          '<input class="field__input" id="cap-email" type="email" autocomplete="email"' +
            ' autocapitalize="off" spellcheck="false" inputmode="email"' +
            ' value="' + esc(co.email) + '" placeholder="name@email.com">' +
        '</label>' +
        '<label class="field">' +
          '<span class="field__label">Phone</span>' +
          '<input class="field__input" id="cap-phone" type="tel" autocomplete="tel"' +
            ' inputmode="tel" value="' + esc(co.phone) + '" placeholder="410-555-0100">' +
        '</label>' +
        '<button class="optin" data-optin aria-pressed="' + co.optIn + '">' +
          '<span class="optin__box" aria-hidden="true">' + (co.optIn ? '&check;' : '') + '</span>' +
          '<span class="optin__text">Happy to hear about new drops and offers</span>' +
        '</button>' +
        /* Madonna is launching the subscription box in 2027 and writes to
         * everyone who ticks this in January. */
        '<button class="optin optin--sub" data-subinterest aria-pressed="' + co.subInterest + '">' +
          '<span class="optin__box" aria-hidden="true">' + (co.subInterest ? '&check;' : '') + '</span>' +
          '<span class="optin__text">Tell me about the 2027 subscription box' +
            '<span class="optin__sub">Madonna writes to everyone on this list in January</span>' +
          '</span>' +
        '</button>' +
      '</div>' +
      '<div class="co-actions">' +
        '<button class="btn-ghost" data-co-save="skip">SKIP</button>' +
        '<button class="btn-gold btn-gold--lift" data-co-save="save">' +
          (co.saving ? 'SAVING&hellip;' : 'SAVE &amp; FINISH') + '</button>' +
      '</div>';
  }

  function coDone() {
    var o = state.checkout.lastOrder || {};
    var synced = state.checkout.synced;
    return '' +
      '<div class="done">' +
        '<div class="done__mark" aria-hidden="true">&check;</div>' +
        '<h3 class="done__title">Sale recorded</h3>' +
        '<div class="done__total">' + money(S.cents(o.total || 0)) + '</div>' +
        '<p class="done__meta">' +
          (o.item_count || 0) + (o.item_count === 1 ? ' item' : ' items') +
          (o.payment_method ? ' &middot; ' + esc(PAY[o.payment_method] ? PAY[o.payment_method].label : o.payment_method) : '') +
        '</p>' +
        '<p class="done__sync">' + (synced
          ? 'Saved to Madonna&rsquo;s list.'
          : 'Saved on this phone &mdash; it uploads by itself when signal comes back.') +
        '</p>' +
      '</div>' +
      '<div class="co-actions">' +
        '<button class="btn-gold btn-gold--lift btn-wide" data-new-sale>NEXT CUSTOMER &rarr;</button>' +
      '</div>';
  }

  var CO_STEPS = { cart: coCart, pay: coPay, capture: coCapture, done: coDone };

  function checkoutScreen() {
    var step = state.checkout.step;
    var titles = { cart: 'Checkout', pay: 'Payment', capture: 'Almost done', done: 'Done' };
    return '' +
    '<main class="screen screen--sub">' +
      '<button class="btn-back" data-nav="sell">&larr; BACK TO TILL</button>' +
      '<h2 class="screen-title">' + esc(titles[step] || 'Checkout') + '</h2>' +
      (CO_STEPS[step] || coCart)() +
    '</main>';
  }

  /* ---------------------------------------------------------- guest book */

  /* A guest tells one associate what she likes, wanders off, and meets
   * another. This is so she does not have to say it twice. Behind a PIN
   * because it holds the ticket list: real names, and the app is public. */
  function guestsScreen() {
    var gb = state.guests;

    if (!S.staffPin()) {
      return '' +
      '<main class="screen screen--sub">' +
        '<h2 class="screen-title screen-title--flush">Guest book</h2>' +
        '<p class="screen-sub">Ask Ehi or Madonna for the code. You only type it once.</p>' +
        '<div class="capture" style="margin-top:18px">' +
          '<label class="field">' +
            '<span class="field__label">Staff code</span>' +
            '<input class="field__input" id="pin-input" type="text" autocomplete="off"' +
              ' autocapitalize="characters" spellcheck="false"' +
              ' placeholder="Type the code" value="' + esc(gb.pinTry) + '">' +
          '</label>' +
          (gb.pinError
            ? '<p class="pin-error">' + esc(gb.pinError) + '</p>'
            : '') +
          '<button class="btn-gold btn-gold--lift btn-wide" data-pin-go>' +
            (gb.checking ? 'CHECKING&hellip;' : 'UNLOCK') + '</button>' +
        '</div>' +
        '<p class="tonight__hint" style="margin-top:16px">It holds the ticket list, so ' +
          'it stays locked. Nothing here is readable without the code, even by ' +
          'someone who finds this page.</p>' +
      '</main>';
    }

    return '' +
    '<main class="screen screen--sub">' +
      '<h2 class="screen-title screen-title--flush">Guest book</h2>' +
      '<p class="screen-sub">Type a name. Whatever anyone learned about them is here.</p>' +
      '<label class="sr-only" for="guest-search">Search guests by name</label>' +
      '<input class="search-input" id="guest-search" type="search" autocomplete="off"' +
        ' autocapitalize="words" spellcheck="false"' +
        ' placeholder="First or last name\u2026" value="' + esc(gb.query) + '">' +
      '<div id="guest-hits">' + guestHits() + '</div>' +
    '</main>';
  }

  function likeChips(selected, prefix) {
    return '<div class="like-chips">' + DUPE_CATS.map(function (c) {
      var on = selected.indexOf(c.k) !== -1;
      return '<button class="like-chip' + (on ? ' is-on' : '') + '"' +
               ' data-' + prefix + '="' + c.k + '" aria-pressed="' + on + '">' +
               esc(c.label) + '</button>';
    }).join('') + '</div>';
  }

  /** Rendered on its own so typing never moves the caret. */
  function guestHits() {
    var gb = state.guests;

    if (gb.open) {
      var o = gb.open;
      return '' +
        '<section class="guest-card">' +
          '<div class="guest-card__head">' +
            '<div>' +
              '<div class="guest-card__name">' + esc(o.full_name) + '</div>' +
              (o.party_size > 1
                ? '<div class="guest-card__meta">party of ' + o.party_size + '</div>' : '') +
            '</div>' +
            '<button class="link-btn" data-guest-close>CLOSE</button>' +
          '</div>' +

          '<div class="guest-card__label">What she likes</div>' +
          likeChips(gb.likes, 'guest-like') +

          '<label class="field" style="margin-top:14px">' +
            '<span class="field__label">Anything worth remembering</span>' +
            '<input class="field__input" id="guest-note" type="text"' +
              ' placeholder="Tried Orchid Noir, coming back after the toast"' +
              ' value="' + esc(gb.note) + '">' +
          '</label>' +

          (o.device_label || o.note
            ? '<p class="guest-card__prev">Last noted' +
              (o.device_label ? ' at ' + esc(o.device_label) : '') + '.</p>'
            : '') +

          '<button class="btn-gold btn-gold--lift btn-wide" style="margin-top:14px" data-guest-save>' +
            (gb.saving ? 'SAVING&hellip;' : gb.saved ? 'SAVED \u2713' : 'SAVE') + '</button>' +
        '</section>';
    }

    if (gb.searching) return '<p class="hits-prompt">Looking\u2026</p>';

    if (gb.query.trim().length < 2) {
      return '<p class="hits-prompt">Type at least two letters of their name.</p>';
    }

    if (gb.failed) {
      return '<p class="hits-prompt">Could not reach the guest list. Check signal and try again.</p>';
    }

    if (!gb.hits.length) {
      return '' +
        '<div class="empty">' +
          '<div class="empty__title">Nobody by that name.</div>' +
          '<p>Try the other half of their name, or send them to Ehi \u2014 they may ' +
            'not be on the ticket list.</p>' +
        '</div>';
    }

    return '<div class="hit-list">' + gb.hits.map(function (h) {
      var likes = (h.likes || []).map(function (k) {
        var c = DUPE_CATS.filter(function (x) { return x.k === k; })[0];
        return c ? c.label : k;
      });
      return '' +
        '<button class="hit" data-guest="' + esc(h.id) + '">' +
          '<span>' +
            '<span class="hit__name">' + esc(h.full_name) + '</span>' +
            '<span class="hit__house">' +
              (likes.length ? 'Likes ' + esc(likes.join(', ')) : 'Nothing noted yet') +
            '</span>' +
          '</span>' +
          '<span class="hit__go">' + (likes.length ? 'OPEN \u2192' : 'ADD \u2192') + '</span>' +
        '</button>';
    }).join('') + '</div>';
  }

  var SCREENS = {
    home: homeScreen, search: searchScreen, quiz: quizScreen,
    results: resultsScreen, fams: famsScreen, cheat: cheatScreen,
    sell: sellScreen, checkout: checkoutScreen, guests: guestsScreen,
    shop: shopScreen, basket: basketScreen, unlock: unlockScreen,
    talk: talkScreen
  };

  /* Which screens a phone in guest mode may reach. Everything else belongs to
   * whoever is working: the till, the payment lanes, the staff sheet, the
   * ticket list. This is a door, not a vault — the guest book's rows
   * cannot be read with the shipped key whatever mode a phone claims —
   * but it keeps a guest from landing in the middle of someone's sale. */
  var GUEST_SCREENS = {
    home: 1, search: 1, quiz: 1, results: 1, fams: 1,
    shop: 1, basket: 1, unlock: 1, talk: 1
  };

  /* hasOwnProperty, not a bare lookup: the screen name arrives from the URL
   * fragment, and a plain `SCREENS[name]` happily returns Object.prototype's
   * own members for #constructor or #toString. This is a public link people
   * are scanning off a card all night. */
  var owns = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  function allowed(screen) {
    return S.isStaff() ? owns(SCREENS, screen) : owns(GUEST_SCREENS, screen);
  }

  /* ------------------------------------------------------------ chrome */

  function header() {
    var isHer = state.gender === 'her';
    return '' +
    '<header class="masthead">' +
      '<button class="brand" data-nav="home" aria-label="Your Mayja Match — home">' +
        '<img class="brand__logo" src="' + IMG + 'mayja-logo.png" alt="Mayja Skin">' +
        '<span class="fest-tag fest-tag--glow">RED HOT HOLIDAY</span>' +
      '</button>' +
      '<div class="gender-switch" role="group" aria-label="Shopping for">' +
        '<button data-gender="her" aria-pressed="' + isHer + '">HER</button>' +
        '<button data-gender="him" aria-pressed="' + !isHer + '">HIM</button>' +
      '</div>' +
    '</header>';
  }

  /* Two tab bars, one for each kind of person holding the phone. The guest's
   * four are the whole app as far as she is concerned; the seller's are what
   * was here before. Both put the money button in the middle, because that is
   * where the thumb already is. */
  var STAFF_TABS = [
    { k: 'home',   label: 'MATCH',    icon: '✦' },
    { k: 'guests', label: 'GUESTS',   icon: '♛' },
    { k: 'cheat',  label: 'STAFF',    icon: '✦' },
    { k: 'sell',   label: 'SELL',     icon: '♢' }
  ];

  /* The guest's four are the things she comes back to through the evening.
   * The scent families are not among them — she browses those once, and
   * SEE ALL on the home screen is right there — so the slot goes to the
   * cards, which a table reaches for again and again. */
  var GUEST_TABS = [
    { k: 'home',   label: 'MATCH',    icon: '✦' },
    { k: 'talk',   label: 'TALK',     icon: '❝' },
    { k: 'shop',   label: 'SHOP',     icon: '♢' },
    { k: 'join',   label: 'JOIN',     icon: '♥' }
  ];

  function tab(t) {
    var on = state.screen === t.k;
    var attr = t.k === 'join' ? ' data-open="join"' : ' data-nav="' + t.k + '"';
    return '' +
      '<button class="tab"' + attr + (on ? ' aria-current="page"' : '') + '>' +
        '<span class="tab__icon" aria-hidden="true">' + t.icon + '</span>' +
        '<span class="tab__label">' + t.label + '</span>' +
      '</button>';
  }

  /* The middle button. For a seller it opens the till's checkout; for a guest
   * it opens her basket, which has no pay button in it at all. */
  function moneyFab() {
    var t = S.totals();
    var staff = S.isStaff();
    var to = staff ? 'checkout' : 'basket';
    var idle = staff ? 'PAY' : 'BASKET';
    var label = t.count
      ? (staff ? 'Checkout, ' : 'Your basket, ') + t.count +
        (t.count === 1 ? ' item, ' : ' items, ') + money(t.total)
      : (staff ? 'Checkout' : 'Your basket, empty');
    return '' +
      '<button class="pay-fab' + (t.count ? ' pay-fab--live' : '') + '"' +
        ' id="money-fab" data-nav="' + to + '" aria-label="' + esc(label) + '">' +
        (t.count ? money(t.total) : idle) +
        (t.count ? '<span class="pay-fab__n">' + t.count +
                   (t.count === 1 ? ' ITEM' : ' ITEMS') + '</span>' : '') +
      '</button>';
  }

  function tabbar() {
    var TABS = S.isStaff() ? STAFF_TABS : GUEST_TABS;
    return '' +
    '<nav class="tabbar" aria-label="Main">' +
      '<div class="tabbar__inner">' +
        tab(TABS[0]) + tab(TABS[1]) +
        '<div class="pay-slot">' + moneyFab() + '</div>' +
        tab(TABS[2]) + tab(TABS[3]) +
      '</div>' +
    '</nav>';
  }

  /* Madonna presents the 2027 subscription box during the opening welcome, to
   * the whole room. Plenty of people will want their name down before they
   * have bought anything, or without buying at all, so this writes to the
   * database on its own rather than riding on a sale. */
  function joinModal() {
    var j = state.join;

    if (j.done) {
      return '' +
      '<div class="scrim scrim--center" data-close="join">' +
        '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="join-title">' +
          '<button class="btn-close btn-close--sm" data-close="join" aria-label="Close">✕</button>' +
          '<div class="done" style="border:0;background:none;padding:18px 0 6px">' +
            '<div class="done__mark" aria-hidden="true">&check;</div>' +
            '<h3 class="done__title" id="join-title">You\u2019re on the list</h3>' +
            '<p class="done__sync">Madonna will be in touch. Enjoy the soir\u00e9e.</p>' +
          '</div>' +
          '<button class="btn-gold btn-wide" data-join-another>ADD SOMEONE ELSE</button>' +
        '</div>' +
      '</div>';
    }

    return '' +
    '<div class="scrim scrim--center" data-close="join">' +
      '<div class="modal modal--tall" role="dialog" aria-modal="true" aria-labelledby="join-title">' +
        '<div class="modal__head">' +
          '<img class="modal__ceo" src="' + IMG + 'ceo.png" alt="Madonna Campbell">' +
          '<button class="btn-close btn-close--sm" data-close="join" aria-label="Close">✕</button>' +
        '</div>' +
        '<h3 id="join-title">Join the Mayja list</h3>' +
        '<p>New drops, offers and first word on what\u2019s coming next.</p>' +

        '<div class="capture" style="margin-top:14px">' +
          '<label class="field">' +
            '<span class="field__label">Name</span>' +
            '<input class="field__input" id="join-name" type="text" autocomplete="name"' +
              ' autocapitalize="words" value="' + esc(j.name) + '" placeholder="First name is fine">' +
          '</label>' +
          '<label class="field">' +
            '<span class="field__label">Email</span>' +
            '<input class="field__input" id="join-email" type="email" autocomplete="email"' +
              ' autocapitalize="off" spellcheck="false" inputmode="email"' +
              ' value="' + esc(j.email) + '" placeholder="name@email.com">' +
          '</label>' +
          '<label class="field">' +
            '<span class="field__label">Phone <span class="field__hint">optional</span></span>' +
            '<input class="field__input" id="join-phone" type="tel" autocomplete="tel"' +
              ' inputmode="tel" value="' + esc(j.phone) + '" placeholder="410-555-0100">' +
          '</label>' +
          '<button class="optin" data-join-optin aria-pressed="' + j.optIn + '">' +
            '<span class="optin__box" aria-hidden="true">' + (j.optIn ? '&check;' : '') + '</span>' +
            '<span class="optin__text">Add me to the Mayja Skin list</span>' +
          '</button>' +
          '<button class="optin optin--sub" data-join-sub aria-pressed="' + j.subInterest + '">' +
            '<span class="optin__box" aria-hidden="true">' + (j.subInterest ? '&check;' : '') + '</span>' +
            '<span class="optin__text">Tell me about the 2027 subscription box' +
              '<span class="optin__sub">Madonna writes to everyone on this list in January</span>' +
            '</span>' +
          '</button>' +
        '</div>' +

        '<button class="btn-gold btn-gold--lift btn-wide" style="margin-top:16px" data-join-save>' +
          (j.saving ? 'SAVING&hellip;' : 'ADD ME \u2726') + '</button>' +

        '<div class="join-or">or scan and text instead</div>' +
        smsScan('sm') +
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

  /* Zuleema's credit: a thin banner across the very top, above the
   * masthead. It is rendered once in the app frame rather than per screen,
   * so there is one copy of it and no screen can be written later that
   * forgets it.
   *
   * Full-bleed and outside the shell, so it spans the whole width rather
   * than sitting inside the page gutter. It scrolls away with the page: the
   * masthead is sticky and takes the top back as soon as anyone scrolls, so
   * the credit is seen on arrival without holding a strip of a phone screen
   * all evening. */
  function builtBy() {
    return '' +
    '<footer class="built-by">' +
      'Powered by ' +
      '<a href="https://isaacandco.co" target="_blank" rel="noopener noreferrer">' +
        'Isaac &amp; Co. Consulting</a>' +
    '</footer>';
  }

  function render() {
    if (io) { io.disconnect(); io = null; }

    var overlay = state.joinOpen ? joinModal() : '';
    document.body.style.overflow = overlay ? 'hidden' : '';

    root.innerHTML =
      '<div class="app">' +
        builtBy() +
        '<div class="shell">' + header() +
          (owns(SCREENS, state.screen) ? SCREENS[state.screen]() : homeScreen()) +
        '</div>' +
        tabbar() +
      '</div>' + overlay;

    observeAnims();

    if (overlay) {
      var dialog = root.querySelector('[role="dialog"]');
      var first = dialog.querySelector('input, button');
      if (first) first.focus();
    }
  }

  /**
   * Deal the next card. Only the card and the counter are repainted: a tap
   * should land like turning one over, not like the screen reloading.
   */
  function dealTalk() {
    var next = S.talkNext(TALK.length);
    if (next < 0) return;
    poke({ talkAt: next });

    var box = document.getElementById('talk-card');
    if (!box) { set({}); return; }
    box.innerHTML = talkCard(TALK[next]);

    var el = box.firstChild;
    if (el && !reducedMotion) {
      el.classList.remove('is-dealt');
      void el.offsetWidth;                      // restart the keyframe
      el.classList.add('is-dealt');
    }

    var left = S.talkLeft(TALK.length);
    var note = document.getElementById('talk-left');
    if (note) {
      note.textContent = left > 0
        ? left + (left === 1 ? ' card left before the deck comes round again'
                             : ' cards left in the deck')
        : 'Last one \u2014 the deck shuffles itself from here';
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
    /* Includes silent updates: the capture fields are typed through poke(),
     * and a half-typed email should survive the seller switching apps too. */
    if (patch.checkout) saveCheckout(state.checkout);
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
    /* A guest who reaches a staff screen — by an old link, a stale tab,
     * the back button after someone logged out — is sent to the door
     * rather than into the till. */
    if (!allowed(screen)) screen = S.isStaff() ? 'home' : 'unlock';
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

  /** Ring an item up or take one off. The store owns the cart; this just
   *  repaints afterwards. */
  function addToCart(id, delta, from) {
    /* Where the tapped button was, measured before the repaint wipes it. */
    var rect = delta > 0 && from && from.getBoundingClientRect
      ? from.getBoundingClientRect() : null;
    S.add(id, delta);
    set({});
    if (rect) flyToBasket(rect);
  }

  /**
   * A small confirmation that something landed: a dot leaves the product and
   * drops into the money button, which then gives a short nudge.
   *
   * It is decoration over a number that has already changed, so every part of
   * it is optional. If the browser has no Web Animations, or the person has
   * asked for less motion, the count simply updates and nothing moves.
   */
  function flyToBasket(from) {
    var fab = document.getElementById('money-fab');
    if (!fab) return;

    if (!reducedMotion && document.body.animate) {
      var to = fab.getBoundingClientRect();
      var dot = document.createElement('span');
      dot.className = 'fly-dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.style.left = (from.left + from.width / 2) + 'px';
      dot.style.top = (from.top + from.height / 2) + 'px';
      document.body.appendChild(dot);

      var dx = (to.left + to.width / 2) - (from.left + from.width / 2);
      var dy = (to.top + to.height / 2) - (from.top + from.height / 2);

      var run = dot.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: 'translate(' + (dx * 0.5) + 'px,' + (dy * 0.5 - 36) + 'px) scale(1.25)',
          opacity: 1, offset: 0.55 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(0.3)', opacity: 0 }
      ], { duration: 520, easing: 'cubic-bezier(.4,0,.2,1)' });

      var clean = function () { if (dot.parentNode) dot.parentNode.removeChild(dot); };
      run.onfinish = clean;
      run.oncancel = clean;
      // Belt and braces: a tab backgrounded mid-flight never fires onfinish.
      setTimeout(clean, 1200);
    }

    /* The nudge. Under reduced motion the stylesheet flattens it to nothing,
     * leaving the changed total to do the telling on its own. */
    fab.classList.remove('is-bump');
    void fab.offsetWidth;                       // restart the keyframe
    fab.classList.add('is-bump');
  }

  function co(patch) {
    set({ checkout: Object.assign({}, state.checkout, patch) });
  }

  /** Walk the checkout to a step, keeping the page at the top. */
  function coStep(step) {
    co({ step: step });
    window.scrollTo(0, 0);
  }

  /**
   * Finish the sale. The store queues the order before it tries the network,
   * so this resolves whether or not the venue wifi is having a moment — the
   * seller is never left waiting on a spinner with a customer in front of them.
   */
  function finishSale(withDetails) {
    if (state.checkout.saving) return;
    var c = state.checkout;
    co({ saving: true });

    S.recordOrder({
      method: c.method,
      name:  withDetails ? c.name.trim()  : '',
      email: withDetails ? c.email.trim() : '',
      phone: withDetails ? c.phone.trim() : '',
      optIn: withDetails ? c.optIn : false,
      subInterest: withDetails ? c.subInterest : false
    }).then(function (res) {
      set({
        pending: S.pendingCount(),
        checkout: Object.assign({}, state.checkout, {
          step: 'done', saving: false, synced: res.ok, lastOrder: res.order,
          name: '', email: '', phone: '', optIn: true, subInterest: false
        })
      });
      window.scrollTo(0, 0);
      loadStock();
    });
  }

  /* Needs something to reach them on, and at least one box ticked — otherwise
   * there is nothing to send and no permission to send it. */
  function saveJoin() {
    var j = state.join;
    if (j.saving) return;
    var email = j.email.trim(), phone = j.phone.trim();
    if (!email && !phone) {
      var box = document.getElementById('join-email');
      if (box) box.focus();
      return;
    }
    if (!j.optIn && !j.subInterest) return;

    set({ join: Object.assign({}, state.join, { saving: true }) });
    S.recordContact({
      name: j.name.trim(), email: email, phone: phone,
      optIn: j.optIn, subInterest: j.subInterest, source: 'signup'
    }).then(function () {
      set({ join: Object.assign({}, state.join, { saving: false, done: true }) });
    });
  }

  /* Copy the figure, and say so on the button itself. Clipboard access can be
   * refused (an insecure origin, an older browser, a locked-down phone), so a
   * failure says to type it rather than pretending it worked. */
  function copyAmount(btn, value) {
    var hint = btn.querySelector('.pay-manual__copyhint');
    var done = function (ok) {
      if (!hint) return;
      hint.textContent = ok ? 'copied' : 'type it in';
      btn.classList.toggle('is-copied', ok);
      setTimeout(function () {
        if (!hint.isConnected) return;
        hint.textContent = 'tap to copy';
        btn.classList.remove('is-copied');
      }, 1800);
    };

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(function () { done(true); },
                                                  function () { done(false); });
        return;
      }
    } catch (e) { /* fall through */ }
    done(false);
  }

  /* ---------------------------------------------------------- guest book */

  function gb(patch, opts) {
    set({ guests: Object.assign({}, state.guests, patch) }, opts);
  }

  /** Repaint just the results, so the search box keeps its caret. */
  function renderGuestHits() {
    var box = document.getElementById('guest-hits');
    if (box) box.innerHTML = guestHits();
  }

  /* The door. Same code as the guest book, checked the same way, so one
   * correct entry opens both and a seller never types it twice. */
  function unlockStaff() {
    var code = state.unlock.code.trim();
    if (!code || state.unlock.checking) return;
    set({ unlock: { code: code, error: '', checking: true } });
    S.checkPin(code).then(function (ok) {
      if (ok === true) {
        S.setMode('staff');
        set({ unlock: { code: '', error: '', checking: false } });
        go('cheat');
        return;
      }
      set({ unlock: { code: code, checking: false,
        error: ok === null
          ? 'Could not reach the list. Check signal and try again.'
          : 'That code is not right.' } });
    });
  }

  /* Handing the phone to a guest, or just finishing a shift. The basket is
   * left alone — emptying someone's till because they tapped the wrong
   * thing would be worse than the mix-up it prevents — but the guest book
   * code is forgotten, so the next person must ask for it again. */
  function leaveStaff() {
    S.setMode('guest');
    S.forgetPin();
    set({ unlock: { code: '', error: '', checking: false } });
    go('home');
  }

  function unlockGuests() {
    var pin = state.guests.pinTry.trim();
    if (!pin || state.guests.checking) return;
    gb({ checking: true, pinError: '' });
    S.checkPin(pin).then(function (ok) {
      if (ok === true) { gb({ checking: false, pinTry: '', pinError: '' }); return; }
      gb({
        checking: false,
        pinError: ok === null
          ? 'Could not reach the guest list. Check signal.'
          : 'That code is not right.'
      });
    });
  }

  /* The code was changed while this phone was logged in. The store has
   * already forgotten it, so a full repaint lands on the lock screen; all
   * this adds is telling the seller why, instead of leaving them to work it
   * out in the middle of a conversation with a customer. */
  function codeChanged() {
    gb({
      query: '', hits: [], open: null, likes: [], note: '',
      searching: false, failed: false, saving: false, saved: false,
      pinTry: '', checking: false,
      pinError: 'The staff code has changed. Ask Ehi or Madonna for the new one.'
    });
  }

  var guestTimer = null;

  /* Typed a letter at a time, so the lookup waits for a pause rather than
   * firing on every keystroke. */
  function searchGuests() {
    if (guestTimer) clearTimeout(guestTimer);
    var q = state.guests.query.trim();
    if (q.length < 2) {
      gb({ hits: [], searching: false, failed: false }, { silent: true });
      renderGuestHits();
      return;
    }
    gb({ searching: true, failed: false }, { silent: true });
    renderGuestHits();
    guestTimer = setTimeout(function () {
      S.guestSearch(q).then(function (rows) {
        if (q !== state.guests.query.trim()) return;   // they kept typing
        if (rows === S.STALE_PIN) { codeChanged(); return; }
        gb({ hits: rows || [], searching: false, failed: rows === null }, { silent: true });
        renderGuestHits();
      });
    }, 280);
  }

  function openGuest(id) {
    var h = state.guests.hits.filter(function (x) { return x.id === id; })[0];
    if (!h) return;
    gb({ open: h, likes: (h.likes || []).slice(), note: h.note || '', saved: false });
  }

  function saveGuest() {
    var g2 = state.guests;
    if (!g2.open || g2.saving) return;
    gb({ saving: true });
    S.guestNoteSave(g2.open.id, g2.likes, g2.note.trim()).then(function (ok) {
      if (ok === S.STALE_PIN) { codeChanged(); return; }
      if (!ok) { gb({ saving: false }); return; }
      /* Keep the list behind it honest, so closing shows what was just saved. */
      var hits = state.guests.hits.map(function (h) {
        return h.id === g2.open.id
          ? Object.assign({}, h, { likes: g2.likes.slice(), note: g2.note.trim() })
          : h;
      });
      gb({ saving: false, saved: true, hits: hits });
      setTimeout(function () {
        if (state.guests.saved) gb({ open: null, saved: false, likes: [], note: '' });
      }, 700);
    });
  }

  function newSale() {
    S.clear();
    co({ step: 'cart', method: null, lastOrder: null, synced: false });
    go('sell');
  }

  /** What is left of the limited items, across every phone. */
  function loadStock() {
    S.refreshStock().then(function (rows) { if (rows) set({}); });
  }

  /** Pull tonight's takings. Aggregates only — no customer ever comes back. */
  function loadTakings() {
    S.eventTotals().then(function (rows) {
      var t = rows && rows.length ? rows[0] : null;
      if (t) set({ takings: t, pending: S.pendingCount() });
    });
  }

  function closeOverlays() {
    if (state.joinOpen) set({ joinOpen: false });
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
    if (el) { set({ joinOpen: true }); return; }

    el = e.target.closest('[data-sub]');
    if (el) { addToCart(el.getAttribute('data-sub'), -1); return; }

    el = e.target.closest('[data-add]');
    if (el) { addToCart(el.getAttribute('data-add'), 1, el); return; }

    if (e.target.closest('[data-clear]')) {
      S.clear();
      set({ checkout: Object.assign({}, state.checkout, { step: 'cart', method: null }) });
      return;
    }

    if (e.target.closest('[data-join-optin]')) {
      set({ join: Object.assign({}, state.join, { optIn: !state.join.optIn }) }); return;
    }
    if (e.target.closest('[data-join-sub]')) {
      set({ join: Object.assign({}, state.join, { subInterest: !state.join.subInterest }) }); return;
    }
    if (e.target.closest('[data-join-save]')) { saveJoin(); return; }
    if (e.target.closest('[data-join-another]')) {
      set({ join: { name: '', email: '', phone: '', optIn: true, subInterest: false,
                    saving: false, done: false } });
      return;
    }
    el = e.target.closest('[data-copy]');
    if (el) {
      copyAmount(el, el.getAttribute('data-copy'));
      return;
    }

    if (e.target.closest('[data-card-toggle]')) {
      S.setCardEnabled(!S.cardEnabled());
      set({});
      return;
    }

    el = e.target.closest('[data-co-step]');
    if (el) { coStep(el.getAttribute('data-co-step')); return; }

    el = e.target.closest('[data-method]');
    if (el) { co({ method: el.getAttribute('data-method') }); return; }

    if (e.target.closest('[data-method-clear]')) { co({ method: null }); return; }

    if (e.target.closest('[data-subinterest]')) { co({ subInterest: !state.checkout.subInterest }); return; }

    if (e.target.closest('[data-optin]')) { co({ optIn: !state.checkout.optIn }); return; }

    el = e.target.closest('[data-co-save]');
    if (el) { finishSale(el.getAttribute('data-co-save') === 'save'); return; }

    if (e.target.closest('[data-new-sale]')) { newSale(); return; }

    if (e.target.closest('[data-refresh-takings]')) { loadTakings(); return; }

    el = e.target.closest('[data-nav]');
    if (el) {
      var to = el.getAttribute('data-nav');
      var patch = to === 'search' ? { query: '', dupeCat: null }
                : to === 'quiz'   ? { quizFam: null, chips: [] }
                : null;
      if (to === 'guests') {
        patch = { guests: Object.assign({}, state.guests, {
          query: '', hits: [], open: null, likes: [], note: '',
          searching: false, failed: false, saved: false
        }) };
      }
      if (to === 'checkout' && state.checkout.step === 'done') {
        patch = { checkout: Object.assign({}, state.checkout, { step: 'cart', method: null }) };
      }
      go(to, patch);
      return;
    }

    el = e.target.closest('[data-go-fams]');
    if (el) { go('fams'); return; }

    el = e.target.closest('[data-gender]');
    if (el) { setGender(el.getAttribute('data-gender')); return; }

    if (e.target.closest('[data-pin-go]')) { unlockGuests(); return; }

    if (e.target.closest('[data-talk-next]')) { dealTalk(); return; }

    if (e.target.closest('[data-unlock-go]')) { unlockStaff(); return; }

    if (e.target.closest('[data-leave-staff]')) { leaveStaff(); return; }

    el = e.target.closest('[data-guest]');
    if (el) { openGuest(el.getAttribute('data-guest')); return; }

    if (e.target.closest('[data-guest-close]')) {
      gb({ open: null, likes: [], note: '', saved: false });
      return;
    }

    el = e.target.closest('[data-guest-like]');
    if (el) {
      var k = el.getAttribute('data-guest-like');
      var likes = state.guests.likes.slice();
      var at = likes.indexOf(k);
      if (at === -1) likes.push(k); else likes.splice(at, 1);
      gb({ likes: likes, saved: false }, { silent: true });
      renderGuestHits();
      return;
    }

    if (e.target.closest('[data-guest-save]')) { saveGuest(); return; }

    el = e.target.closest('[data-dupe-cat]');
    if (el) {
      var cat = el.getAttribute('data-dupe-cat');
      poke({ dupeCat: state.dupeCat === cat ? null : cat });
      renderHits();
      return;
    }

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

  var CAPTURE_FIELDS = { 'cap-name': 'name', 'cap-email': 'email', 'cap-phone': 'phone' };
  var JOIN_FIELDS = { 'join-name': 'name', 'join-email': 'email', 'join-phone': 'phone' };

  root.addEventListener('input', function (e) {
    if (e.target.id === 'scent-search') {
      poke({ query: e.target.value });
      renderHits();
      return;
    }

    /* Capture fields and the device label are stored without a repaint. The
     * screen shows nothing derived from them, so there is nothing to refresh
     * and the keyboard stays exactly where it is. */
    var field = CAPTURE_FIELDS[e.target.id];
    if (field) {
      var patch = {};
      patch[field] = e.target.value;
      poke({ checkout: Object.assign({}, state.checkout, patch) });
      return;
    }

    var jf = JOIN_FIELDS[e.target.id];
    if (jf) {
      var jp = {};
      jp[jf] = e.target.value;
      poke({ join: Object.assign({}, state.join, jp) });
      return;
    }

    if (e.target.id === 'unlock-input') {
      poke({ unlock: Object.assign({}, state.unlock,
                                   { code: e.target.value, error: '' }) });
      return;
    }

    if (e.target.id === 'pin-input') {
      poke({ guests: Object.assign({}, state.guests, { pinTry: e.target.value, pinError: '' }) });
      return;
    }

    if (e.target.id === 'guest-search') {
      poke({ guests: Object.assign({}, state.guests, { query: e.target.value }) });
      searchGuests();
      return;
    }

    if (e.target.id === 'guest-note') {
      poke({ guests: Object.assign({}, state.guests, { note: e.target.value, saved: false }) });
      return;
    }

    if (e.target.id === 'device-label') {
      S.setDeviceLabel(e.target.value);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeOverlays();
  });

  // Hardware/browser back closes an overlay first, then walks back a screen.
  window.addEventListener('popstate', function (e) {
    if (state.joinOpen) {
      closeOverlays();
      pushScreen(state.screen);
      return;
    }
    var screen = (e.state && e.state.screen) || 'home';
    if (!allowed(screen)) screen = 'home';
    set({ screen: screen });
    window.scrollTo(0, 0);
  });

  /* ----------------------------------------------------------------- boot */

  var start = (location.hash || '').replace('#', '');
  if (allowed(start) && start !== 'results') state.screen = start;
  try {
    history.replaceState({ screen: state.screen }, '', '#' + state.screen);
  } catch (e) { /* see pushScreen */ }
  render();

  /* A phone that was closed mid-sale, or ran out of signal, still has the
   * order in its queue. Push it the moment the app opens. */
  S.flush().then(function (sent) {
    if (sent) set({ pending: S.pendingCount() });
    loadStock();
  });
}());
