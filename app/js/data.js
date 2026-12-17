/**
 * Your Mayja Match — scent database.
 *
 * Transcribed verbatim from the Claude Design prototype. Everything the app
 * knows about product lives here; app.js never hard-codes a scent name.
 *
 * FAMS   scent families, keyed by id. `g` = her|him, `c` = the three bubble
 *        colours used for the gradient orbs, `orbs` = the note words shown as tags.
 * SCENTS the Mayja line. `f` points at a FAMS key, `tags` drive the quiz scoring.
 * DUPES  designer fragrances customers name at the booth, each mapped to its
 *        top three Mayja matches (`m` holds SCENTS ids, in rank order).
 */
window.MAYJA = (function () {
  'use strict';

  var FAMS = {
    sweet:  { g: 'her', label: 'Sweet',            traits: 'Playful • Flirty • Delicious',              c: ['#ff5c8a', '#ffb0c9', '#ffc46b'], orbs: ['Strawberry candy', 'Pink fizz', 'Sugared amber'] },
    fruity: { g: 'her', label: 'Fruity',           traits: 'Juicy • Bright • Fun',                      c: ['#ff8a3d', '#ffd166', '#ff5c5c'], orbs: ['Mango sun', 'Pineapple crush', 'Berry pop'] },
    ff:     { g: 'her', label: 'Fruity Floral',    traits: 'Feminine • Juicy • Crowd-Pleasing',         c: ['#ff9d7e', '#ff7eb3', '#ffd9a0'], orbs: ['Peach nectar', 'Rose lemonade', 'Golden honey'] },
    floral: { g: 'her', label: 'Floral',           traits: 'Feminine • Elegant • Romantic',             c: ['#b98aff', '#ff9ecb', '#e8d3ff'], orbs: ['Night orchid', 'Soft petals', 'Almond cream'] },
    warm:   { g: 'her', label: 'Warm + Gourmand',  traits: 'Rich • Cozy • Sexy • Edible',               c: ['#e09a3e', '#8a4b1f', '#f3c377'], orbs: ['Amber glow', 'Caramel drizzle', 'Toasted vanilla'] },
    clean:  { g: 'her', label: 'Clean',            traits: 'Fresh • Soft • Effortless',                 c: ['#9fd4ef', '#5fa8cf', '#d9f0fa'], orbs: ['Crisp linen', 'Ocean air', 'White petals'] },
    fresh:  { g: 'him', label: 'Fresh + Clean',    traits: 'Crisp • Cool • Easy to Wear',               c: ['#3ec9f0', '#0a6aa8', '#bfeaf8'], orbs: ['Cold water', 'Sea spray', 'Clean skin'] },
    grn:    { g: 'him', label: 'Fresh + Floral',   traits: 'Bright • Smooth • Different',               c: ['#8fd694', '#3f9d5f', '#d6f0c2'], orbs: ['Cut grass', 'Spring bloom', 'Pink pepper'] },
    gour:   { g: 'him', label: 'Sweet + Gourmand', traits: 'Delicious • Warm • Addictive',              c: ['#c98a4b', '#7a4a2b', '#e8b56a'], orbs: ['Melted caramel', 'Dark chocolate', 'Warm amber'] },
    rich:   { g: 'him', label: 'Rich + Luxurious', traits: 'Statement-Making • Regal • Powerful',       c: ['#8a5cf0', '#d8b25c', '#4a2f80'], orbs: ['Saffron rose', 'Dubai gold', 'Velvet night'] },
    dark:   { g: 'him', label: 'Dark + Woody',     traits: 'Smoky • Sexy • Powerful',                   c: ['#8a8a96', '#3a3a44', '#8a6a4a'], orbs: ['Oud smoke', 'Dark woods', 'Midnight'] }
  };

  var SCENTS = [
    /* New since Afro Fest — Madonna's email, 17 December. The unisex three
     * are listed under both her and him, because a unisex scent should turn up
     * whichever way the customer is being shopped for. */
    { id: 'floralust',     n: 'Floralust',             g: 'her', f: 'ff',     notes: 'Peony • Rose • Plum',                                                        mem: 'A whole bouquet dipped in fruit.',                                                                                                  tags: ['soft'] },
    { id: 'feline',        n: 'Feline',                g: 'her', f: 'ff',     notes: 'Nectarine • Cherry • Saffron',                                                    mem: 'Soft fruit with claws — saffron and amber underneath.',                                                                               tags: ['sexy'] },
    { id: 'goldjuniper',   n: 'Golden Juniper',        g: 'her', f: 'floral', notes: 'Juniper • Orange Blossom • Tuberose',                                             mem: 'Green and gold, like gin in a flower shop.',                                                                                        tags: ['different'] },
    { id: 'midcookie',     n: 'Midnight Cookie',       g: 'her', f: 'warm',   notes: 'Marshmallow • Honeyed Milk • Vanilla Amber',                                       mem: 'Warm cookies at 2am. Nobody can walk past it.',                                                                                     tags: ['sexy'] },
    { id: 'nightbloom',    n: 'Nightfall Bloom',       g: 'her', f: 'floral', notes: 'Black Cherry • Black Orchid • Patchouli',                                          mem: 'Dark florals with cherry on top. Grown and sexy.',                                                                                  tags: ['sexy'] },
    { id: 'amberhours',    n: 'Amber After Hours',     g: 'her', f: 'warm',   notes: 'Cognac • Egyptian Vanilla • Tonka',                                                mem: 'The last drink of the night, in a bottle.',                                                                                         tags: ['sexy', 'expensive'], w: true },
    { id: 'winterluxe',    n: 'Winter Luxe',           g: 'her', f: 'floral', notes: 'French Lavender • Sambac Jasmine • Bourbon Vanilla',                               mem: 'Expensive calm. Lavender that grew up.',                                                                                            tags: ['soft', 'expensive'], w: true },
    { id: 'roseheat',      n: 'Rose Heat',             g: 'her', f: 'warm',   notes: 'Candied Orange • Cinnamon • Buttery Toffee',                                       mem: 'Christmas morning if Christmas were sexy.',                                                                                         tags: ['sexy'], w: true },
    { id: 'crystalsnow',   n: 'Crystal Snow',          g: 'her', f: 'sweet',  notes: 'Italian Citrus • Marshmallow • Caramel Almond',                                    mem: 'Soft, bright and snowy — sweet without being heavy.',                                                                                tags: ['soft'], w: true },
    { id: 'ghost',         n: 'Ghost',                 g: 'him', f: 'dark',   notes: 'Black Pepper • Smoky Suede • Sandalwood',                                          mem: 'There and not there. People ask what he is wearing.',                                                                               tags: ['sexy'] },
    { id: 'nightbloom-h',  n: 'Nightfall Bloom',       g: 'him', f: 'rich',   notes: 'Black Cherry • Black Orchid • Patchouli',                                          mem: 'Dark florals with cherry on top. Works on anybody.',                                                                                tags: ['sexy'] },
    { id: 'amberhours-h',  n: 'Amber After Hours',     g: 'him', f: 'gour',   notes: 'Cognac • Egyptian Vanilla • Tonka',                                                mem: 'The last drink of the night, in a bottle.',                                                                                         tags: ['sexy'], w: true },

    { id: 'sweetthang',    n: 'Sweet Thang',           g: 'her', f: 'sweet',  notes: 'Strawberry Fizz Candy • Amber',                                          mem: 'Strawberry candy with a sexy amber finish.',              line: 'If you like sweet and flirty, smell this!',                        tags: ['sweet'] },
    { id: 'bubbly',        n: 'Bubbly Mimosa',         g: 'her', f: 'sweet',  notes: 'Pink Rose • Sparkling Citrus • Cranberry',                               mem: 'Brunch, bubbles and pretty pink energy.',                                                                                           tags: ['soft'] },
    { id: 'fairytale',     n: 'Fairytale & Fantasy',   g: 'her', f: 'sweet',  notes: 'Pear • Watermelon • Musk',                                               mem: 'Juicy, dreamy and softly feminine.',                                                                                                tags: ['soft'] },
    { id: 'rainbow',       n: 'Rainbow Fantasy',       g: 'her', f: 'sweet',  notes: 'Squishmallow Accord • Pear • Peach',                                     mem: 'Fluffy, sweet and playful.',                                                                                                        tags: ['sweet', 'soft'] },
    { id: 'forbidden',     n: 'Forbidden Fruit',       g: 'her', f: 'fruity', notes: 'Pineapple • Peony • Apple • Mango • Tangerine',                          mem: 'The whole fruit basket — but sexy.',                                                                                                tags: ['fruity', 'tropical'] },
    { id: 'lemontiger',    n: 'Lemon Tiger Bomb',      g: 'her', f: 'fruity', notes: 'Tiger Lily • Coconut Milk',                                              mem: 'Tropical florals dipped in creamy coconut.',                                                                                        tags: ['tropical', 'different'] },
    { id: 'yumcrush',      n: 'Yum Crush',             g: 'her', f: 'fruity', notes: 'Pistachio • Peach',                                                      mem: 'Creamy pistachio meets juicy peach.',                      line: 'She smells good enough to eat.',                                  tags: ['sweet'] },
    { id: 'miami',         n: 'Miami Heat',            g: 'her', f: 'fruity', notes: 'Red Florals • Coconut',                                                  mem: 'Hot-girl vacation in a bottle.',                                                                                                    tags: ['tropical'] },
    { id: 'treasure',      n: 'Treasure',              g: 'her', f: 'fruity', notes: 'White Currant • Praline • Pomegranate',                                  mem: 'Juicy fruit with a rich, sweet finish.',                                                                                            tags: ['fruity'] },
    { id: 'pleasure',      n: 'Pleasure',              g: 'her', f: 'fruity', notes: 'Pink Florals • Amber • Pomegranate',                                     mem: 'Pretty, sensual and feminine.',                                                                                                     tags: ['soft'] },
    { id: 'champs',        n: 'Champs',                g: 'her', f: 'fruity', notes: 'Ripe Berries • Tangerine',                                               mem: 'Bright berries with a sparkling citrus pop.',                                                                                       tags: ['fruity'] },
    { id: 'honeygoddess',  n: 'Honey Goddess',         g: 'her', f: 'ff',     notes: 'Citrus Honey • Lemon',                                                   mem: 'Golden honey kissed with bright lemon.',                                                                                            tags: [] },
    { id: 'supernova',     n: 'Supernova',             g: 'her', f: 'ff',     notes: 'Lychee • Peach',                                                         mem: 'Juicy, sparkling and addictive.',                                                                                                   tags: ['fruity'] },
    { id: 'savor',         n: 'Savor',                 g: 'her', f: 'ff',     notes: 'Plum • Honey Nectar',                                                    mem: 'Deep juicy plum dripping in golden nectar.',                                                                                        tags: ['different'] },
    { id: 'overlove',      n: 'Over Love',             g: 'her', f: 'ff',     notes: 'Dark Cherry • Bergamot • Amber',                                         mem: 'Dark cherry with a grown-and-sexy finish.',                                                                                         tags: ['sexy'] },
    { id: 'texas',         n: 'Texas Sparkle',         g: 'her', f: 'ff',     notes: 'Honeysuckle • Coconut',                                                  mem: 'Sweet southern florals on a tropical breeze.',                                                                                      tags: ['different'] },
    { id: 'coconutwater',  n: 'Golden Coconut Water',  g: 'her', f: 'ff',     notes: 'Coconut • White Peach',                                                  mem: 'Fresh coconut water with juicy white peach.',              line: 'Think expensive tropical vacation.',                              tags: ['clean', 'tropical'] },
    { id: 'paris',         n: 'Nights in Paris',       g: 'her', f: 'ff',     notes: 'Raspberry • Peony • White Musk',                                         mem: 'Romantic, fruity and effortlessly sexy.',                                                                                           tags: ['soft', 'sexy'] },
    { id: 'decadence',     n: 'Decadence',             g: 'her', f: 'ff',     notes: 'Orange Blossom • Jasmine • French Sweet Cream',                          mem: 'Creamy florals with luxurious dessert energy.',                                                                                     tags: ['expensive'] },
    { id: 'luminous',      n: 'Luminous',              g: 'her', f: 'ff',     notes: 'Bourbon Vanilla • Jasmine • Black Pepper • Pink Pepper',                 mem: 'Warm vanilla, sexy florals and a spicy sparkle.',                                                                                   tags: ['sexy', 'expensive'] },
    { id: 'perfect',       n: 'Perfect',               g: 'her', f: 'floral', notes: 'Daffodil • Almond Milk',                                                 mem: 'Soft yellow florals wrapped in creamy almond milk.',                                                                                tags: ['soft'] },
    { id: 'orchidnoir',    n: 'Orchid Noir',           g: 'her', f: 'floral', notes: 'Orchid • Marshmallow • Sweet White Amber',                               mem: 'Dark orchid covered in fluffy marshmallow.',               line: 'Sweet, sexy and mysterious.',                                     tags: ['sexy'] },
    { id: 'bank',          n: 'Bank',                  g: 'her', f: 'floral', notes: 'Baccarat Rouge 540–Inspired',                                            mem: 'Airy, luxurious, sweet amber sophistication.',             line: 'If she loves that expensive Baccarat-style profile, start here.', tags: ['expensive'] },
    { id: 'golden',        n: 'Golden',                g: 'her', f: 'warm',   notes: 'Tonka Bean • Praline',                                                   mem: 'Warm, nutty, caramelized luxury.',                                                                                                  tags: ['sweet'] },
    { id: 'amberfluff',    n: 'Amber Fluff',           g: 'her', f: 'warm',   notes: 'Toasted Marshmallow • Egyptian Vanilla • Sweet Amber • Cedarwood',       mem: 'A toasted vanilla cloud with warm amber underneath.',      line: 'Cozy…but make it sexy.',                                          tags: ['sweet', 'expensive'] },
    { id: 'chocolate',     n: 'Chocolate',             g: 'her', f: 'warm',   notes: 'Golden Agarwood Oud',                                                    mem: 'Deep, rich and luxurious — not your basic sweet scent.',                                                                            tags: ['different'] },
    { id: 'silksantal',    n: 'Silk Santal',           g: 'her', f: 'warm',   notes: 'Indian & Arabian Sandalwood • Linen • Sweet White Amber',                mem: 'Creamy sandalwood wrapped in clean silk.',                 line: 'Quiet luxury in a bottle.',                                       tags: ['sexy', 'expensive'] },
    { id: 'mac',           n: 'Mac',                   g: 'her', f: 'clean',  notes: 'Mango • White Florals • Linen',                                          mem: 'Fresh linen with a juicy mango twist.',                                                                                             tags: ['clean'] },
    { id: 'angelgames',    n: 'Angel Games',           g: 'her', f: 'clean',  notes: 'Pear Blossom • Bluebird Orchid • Peony • Blueberry',                     mem: 'Fresh, pretty florals with a juicy blue-fruit sparkle.',                                                                            tags: ['clean'] },
    { id: 'roma',          n: 'Roma',                  g: 'him', f: 'fresh',  notes: 'Crisp • Oceanic • Clean',                                                mem: 'Fresh out the shower, but expensive.',                     line: 'If you like clean, crisp colognes, start with Roma.',             tags: ['everyday'] },
    { id: 'deep',          n: 'Deep',                  g: 'him', f: 'fresh',  notes: 'Cool Water–Style Freshness',                                             mem: 'Cold water, fresh air, clean skin.',                       line: 'For the man who loves that classic cool, aquatic freshness.',     tags: ['everyday'] },
    { id: 'ultraself',     n: 'Ultra Self',            g: 'him', f: 'fresh',  notes: 'Oceanic Notes • Florals',                                                mem: 'Ocean breeze with a smooth floral edge.',                  line: 'Fresh and masculine, but softer and more elevated.',              tags: ['everyday'] },
    { id: 'bond',          n: 'Bond',                  g: 'him', f: 'grn',    notes: 'Light Florals • Fresh Grass Accord',                                     mem: 'Fresh-cut grass on a bright spring morning.',              line: 'Light, bright and different — smell Bond.',                       tags: ['different', 'everyday'] },
    { id: 'aura',          n: 'Aura',                  g: 'him', f: 'grn',    notes: 'Pink Pepper • Jasmine • Rose • Panna Cotta • Soft Amber • Tonka Bean',   mem: 'Fresh spice meets creamy sweetness.',                      line: 'Starts bright and spicy, turns smooth, warm and slightly sweet.', tags: ['sexy', 'different', 'date'] },
    { id: 'caramale',      n: 'Caramale',              g: 'him', f: 'gour',   notes: 'Caramel • Chocolate • Amber',                                            mem: 'Chocolate caramel wrapped in warm amber.',                 line: 'Sweet but still masculine — try Caramale.',                       tags: [] },
    { id: 'satin',         n: 'Satin Nights',          g: 'him', f: 'gour',   notes: 'Violet • Bulgarian Rose • Vanilla • Amber • Caramel',                    mem: 'Velvet florals dipped in vanilla caramel.',                line: 'Smooth, sweet, luxurious — made for nighttime.',                  tags: ['sexy', 'expensive', 'date'] },
    { id: 'dubai',         n: 'Dubai King',            g: 'him', f: 'rich',   notes: 'Grape • Saffron • Rose • Patchouli • Jasmine • Musk • Amber',            mem: 'Luxury in Dubai after dark.',                              line: 'Rich, exotic and powerful — a statement fragrance.',              tags: ['strong', 'expensive', 'different'] },
    { id: 'london',        n: 'London Nights',         g: 'him', f: 'rich',   notes: 'Bergamot • Cumin • Cardamom • Bitter Almond • Lavender • Jasmine • Vanilla • Sandalwood • Amber • Cedarwood', mem: 'Spiced London nightlife in a bottle.', line: 'It has layers — it gets warmer and sexier the longer you wear it.', tags: ['sexy', 'strong', 'expensive', 'date'] },
    { id: 'savage',        n: 'Savage Knight',         g: 'him', f: 'dark',   notes: 'Oud Wood • Polo Blue Gold • Ombré Nomade • Sauvage Elixir–Style Accords', mem: 'Four powerful men’s fragrance styles collide.',           line: 'If you want something STRONG, masculine and unforgettable — Savage Knight.', tags: ['strong', 'dark'] },
    { id: 'blackorchid',   n: 'Black Orchid',          g: 'him', f: 'dark',   notes: 'Smoky Accord • Sweet White Orchid',                                      mem: 'Smoke wrapped around a sweet white orchid.',               line: 'Dark and smoky, but that orchid gives it a smooth sweetness.',    tags: ['sexy', 'dark', 'date'] }
  ];

  var DUPES = [
    { n: 'Beach Walk', b: 'Maison Margiela', g: 'her', c: 'fresh', m: ['coconutwater', 'miami', 'texas'] },
    { n: 'Chance Eau Fraîche', b: 'Chanel', g: 'her', c: 'fresh', m: ['mac', 'angelgames', 'coconutwater'] },
    { n: 'Chance Eau Tendre', b: 'Chanel', g: 'her', c: 'fresh', m: ['fairytale', 'angelgames', 'perfect'] },
    { n: 'Green Tea', b: 'Elizabeth Arden', g: 'her', c: 'fresh', m: ['mac', 'angelgames', 'coconutwater'] },
    { n: 'Lazy Sunday Morning', b: 'Maison Margiela', g: 'her', c: 'fresh', m: ['mac', 'angelgames', 'coconutwater'] },
    { n: 'Light Blue', b: 'Dolce & Gabbana', g: 'her', c: 'fresh', m: ['mac', 'angelgames', 'coconutwater'] },
    { n: 'Missing Person', b: 'Phlur', g: 'her', c: 'fresh', m: ['mac', 'angelgames', 'silksantal'] },
    { n: 'Ocean Breeze', b: 'Bath & Body Works', g: 'her', c: 'fresh', m: ['mac', 'angelgames', 'coconutwater'] },
    { n: 'R.E.M.', b: 'Ariana Grande', g: 'her', c: 'fresh', m: ['mac', 'angelgames', 'coconutwater'] },
    { n: 'Soleil Blanc', b: 'Tom Ford', g: 'her', c: 'fresh', m: ['coconutwater', 'miami', 'texas'] },
    { n: 'Under the Lemon Trees', b: 'Maison Margiela', g: 'her', c: 'fresh', m: ['honeygoddess', 'mac', 'crystalsnow'] },
    { n: 'Valaya', b: 'Parfums de Marly', g: 'her', c: 'fresh', m: ['mac', 'winterluxe', 'angelgames'] },
    { n: 'Wood Sage & Sea Salt', b: 'Jo Malone', g: 'her', c: 'fresh', m: ['mac', 'angelgames', 'coconutwater'] },
    { n: 'Yellow Diamond', b: 'Versace', g: 'her', c: 'fresh', m: ['mac', 'angelgames', 'coconutwater'] },
    { n: 'Alien', b: 'Mugler', g: 'her', c: 'floral', m: ['decadence', 'orchidnoir', 'luminous'] },
    { n: 'Alien Goddess', b: 'Mugler', g: 'her', c: 'floral', m: ['goldjuniper', 'decadence', 'winterluxe'] },
    { n: 'Brazilian Crush Cheirosa 68', b: 'Sol de Janeiro', g: 'her', c: 'floral', m: ['paris', 'supernova', 'decadence'] },
    { n: 'Chance', b: 'Chanel', g: 'her', c: 'floral', m: ['bubbly', 'champs', 'supernova'] },
    { n: 'Chloé', b: 'Chloé', g: 'her', c: 'floral', m: ['perfect', 'paris', 'decadence'] },
    { n: 'Daisy', b: 'Marc Jacobs', g: 'her', c: 'floral', m: ['perfect', 'angelgames', 'fairytale'] },
    { n: 'Delina', b: 'Parfums de Marly', g: 'her', c: 'floral', m: ['paris', 'supernova', 'pleasure'] },
    { n: 'Eternity', b: 'Calvin Klein', g: 'her', c: 'floral', m: ['perfect', 'paris', 'decadence'] },
    { n: 'Fakhar Rose', b: 'Lattafa', g: 'her', c: 'floral', m: ['floralust', 'roseheat', 'nightbloom'] },
    { n: 'Fame', b: 'Paco Rabanne', g: 'her', c: 'floral', m: ['mac', 'forbidden', 'decadence'] },
    { n: 'Flowerbomb', b: 'Viktor & Rolf', g: 'her', c: 'floral', m: ['pleasure', 'orchidnoir', 'decadence'] },
    { n: 'Gabrielle', b: 'Chanel', g: 'her', c: 'floral', m: ['decadence', 'goldjuniper', 'perfect'] },
    { n: 'Good Girl Blush', b: 'Carolina Herrera', g: 'her', c: 'floral', m: ['floralust', 'paris', 'decadence'] },
    { n: 'Good Girl Gone Bad', b: 'Kilian', g: 'her', c: 'floral', m: ['nightbloom', 'floralust', 'decadence'] },
    { n: 'Gucci Bloom', b: 'Gucci', g: 'her', c: 'floral', m: ['pleasure', 'perfect', 'decadence'] },
    { n: 'Gucci Flora Gorgeous Gardenia', b: 'Gucci', g: 'her', c: 'floral', m: ['goldjuniper', 'perfect', 'decadence'] },
    { n: 'Idôle', b: 'Lancôme', g: 'her', c: 'floral', m: ['paris', 'perfect', 'angelgames'] },
    { n: 'Irresistible', b: 'Givenchy', g: 'her', c: 'floral', m: ['perfect', 'paris', 'decadence'] },
    { n: 'Japanese Cherry Blossom', b: 'Bath & Body Works', g: 'her', c: 'floral', m: ['perfect', 'paris', 'angelgames'] },
    { n: 'Joy', b: 'Dior', g: 'her', c: 'floral', m: ['perfect', 'paris', 'decadence'] },
    { n: 'J’adore', b: 'Dior', g: 'her', c: 'floral', m: ['perfect', 'decadence', 'honeygoddess'] },
    { n: 'Miracle', b: 'Lancôme', g: 'her', c: 'floral', m: ['perfect', 'paris', 'decadence'] },
    { n: 'Miss Dior', b: 'Dior', g: 'her', c: 'floral', m: ['paris', 'pleasure', 'perfect'] },
    { n: 'Miss Dior Blooming Bouquet', b: 'Dior', g: 'her', c: 'floral', m: ['perfect', 'angelgames', 'fairytale'] },
    { n: 'My Way', b: 'Giorgio Armani', g: 'her', c: 'floral', m: ['perfect', 'texas', 'decadence'] },
    { n: 'No. 5', b: 'Chanel', g: 'her', c: 'floral', m: ['perfect', 'decadence', 'winterluxe'] },
    { n: 'Paradoxe', b: 'Prada', g: 'her', c: 'floral', m: ['decadence', 'silksantal', 'bank'] },
    { n: 'Peony & Blush Suede', b: 'Jo Malone', g: 'her', c: 'floral', m: ['floralust', 'perfect', 'paris'] },
    { n: 'Perfect', b: 'Marc Jacobs', g: 'her', c: 'floral', m: ['perfect', 'angelgames', 'fairytale'] },
    { n: 'Rose Prick', b: 'Tom Ford', g: 'her', c: 'floral', m: ['floralust', 'nightbloom', 'roseheat'] },
    { n: 'Trésor', b: 'Lancôme', g: 'her', c: 'floral', m: ['treasure', 'savor', 'golden'] },
    { n: 'Twilly', b: 'Hermès', g: 'her', c: 'floral', m: ['goldjuniper', 'floralust', 'decadence'] },
    { n: 'Velvet Orchid', b: 'Tom Ford', g: 'her', c: 'floral', m: ['orchidnoir', 'savor', 'decadence'] },
    { n: '212 VIP Rosé', b: 'Carolina Herrera', g: 'her', c: 'fruity', m: ['bubbly', 'supernova', 'champs'] },
    { n: 'Angel Nova', b: 'Mugler', g: 'her', c: 'fruity', m: ['feline', 'floralust', 'treasure'] },
    { n: 'Be Delicious', b: 'DKNY', g: 'her', c: 'fruity', m: ['champs', 'supernova', 'treasure'] },
    { n: 'Bitter Peach', b: 'Tom Ford', g: 'her', c: 'fruity', m: ['supernova', 'yumcrush', 'savor'] },
    { n: 'Blackberry & Bay', b: 'Jo Malone', g: 'her', c: 'fruity', m: ['champs', 'supernova', 'treasure'] },
    { n: 'Bombshell', b: 'Victoria’s Secret', g: 'her', c: 'fruity', m: ['bubbly', 'champs', 'paris'] },
    { n: 'Born in Roma', b: 'Valentino', g: 'her', c: 'fruity', m: ['savor', 'overlove', 'decadence'] },
    { n: 'Bright Crystal', b: 'Versace', g: 'her', c: 'fruity', m: ['pleasure', 'treasure', 'champs'] },
    { n: 'Burberry Her', b: 'Burberry', g: 'her', c: 'fruity', m: ['overlove', 'champs', 'supernova'] },
    { n: 'Club de Nuit Woman', b: 'Armaf', g: 'her', c: 'fruity', m: ['champs', 'supernova', 'treasure'] },
    { n: 'Dylan Blue Pour Femme', b: 'Versace', g: 'her', c: 'fruity', m: ['champs', 'supernova', 'treasure'] },
    { n: 'Eden Juicy Apple', b: 'Kayali', g: 'her', c: 'fruity', m: ['forbidden', 'supernova', 'champs'] },
    { n: 'English Pear & Freesia', b: 'Jo Malone', g: 'her', c: 'fruity', m: ['fairytale', 'angelgames', 'supernova'] },
    { n: 'Erba Pura', b: 'Xerjoff', g: 'her', c: 'fruity', m: ['forbidden', 'supernova', 'treasure'] },
    { n: 'Gorgeous', b: 'Rihanna Fenty', g: 'her', c: 'fruity', m: ['champs', 'treasure', 'overlove'] },
    { n: 'Halloween', b: 'J. Del Pozo', g: 'her', c: 'fruity', m: ['forbidden', 'lemontiger', 'miami'] },
    { n: 'Into the Night', b: 'Bath & Body Works', g: 'her', c: 'fruity', m: ['overlove', 'nightbloom', 'feline'] },
    { n: 'Lost Cherry', b: 'Tom Ford', g: 'her', c: 'fruity', m: ['overlove', 'savor', 'treasure'] },
    { n: 'Love Spell', b: 'Victoria’s Secret', g: 'her', c: 'fruity', m: ['champs', 'paris', 'supernova'] },
    { n: 'Lovefest Burning Cherry', b: 'Kayali', g: 'her', c: 'fruity', m: ['overlove', 'feline', 'nightbloom'] },
    { n: 'Mon Paris', b: 'YSL', g: 'her', c: 'fruity', m: ['paris', 'champs', 'overlove'] },
    { n: 'Mon Paris Intensément', b: 'YSL', g: 'her', c: 'fruity', m: ['overlove', 'feline', 'champs'] },
    { n: 'Nomade', b: 'Chloé', g: 'her', c: 'fruity', m: ['champs', 'supernova', 'treasure'] },
    { n: 'Pure Seduction', b: 'Victoria’s Secret', g: 'her', c: 'fruity', m: ['champs', 'supernova', 'treasure'] },
    { n: 'Sì', b: 'Giorgio Armani', g: 'her', c: 'fruity', m: ['treasure', 'savor', 'champs'] },
    { n: 'Thank U, Next', b: 'Ariana Grande', g: 'her', c: 'fruity', m: ['champs', 'supernova', 'treasure'] },
    { n: 'Very Good Girl', b: 'Carolina Herrera', g: 'her', c: 'fruity', m: ['champs', 'paris', 'overlove'] },
    { n: '212 VIP', b: 'Carolina Herrera', g: 'her', c: 'sweet', m: ['sweetthang', 'yumcrush', 'crystalsnow'] },
    { n: 'A Thousand Wishes', b: 'Bath & Body Works', g: 'her', c: 'sweet', m: ['sweetthang', 'yumcrush', 'crystalsnow'] },
    { n: 'Angel', b: 'Mugler', g: 'her', c: 'sweet', m: ['golden', 'amberfluff', 'treasure'] },
    { n: 'Angels’ Share', b: 'Kilian', g: 'her', c: 'sweet', m: ['amberhours', 'roseheat', 'golden'] },
    { n: 'Ari', b: 'Ariana Grande', g: 'her', c: 'sweet', m: ['rainbow', 'fairytale', 'sweetthang'] },
    { n: 'Black Opium', b: 'YSL', g: 'her', c: 'sweet', m: ['amberfluff', 'golden', 'luminous'] },
    { n: 'Bonbon', b: 'Viktor & Rolf', g: 'her', c: 'sweet', m: ['roseheat', 'treasure', 'golden'] },
    { n: 'Brazilian Crush Cheirosa 40', b: 'Sol de Janeiro', g: 'her', c: 'sweet', m: ['midcookie', 'golden', 'amberfluff'] },
    { n: 'Brazilian Crush Cheirosa 62', b: 'Sol de Janeiro', g: 'her', c: 'sweet', m: ['miami', 'coconutwater', 'golden'] },
    { n: 'Brit', b: 'Burberry', g: 'her', c: 'sweet', m: ['sweetthang', 'yumcrush', 'crystalsnow'] },
    { n: 'By the Fireplace', b: 'Maison Margiela', g: 'her', c: 'sweet', m: ['midcookie', 'amberfluff', 'roseheat'] },
    { n: 'Candy', b: 'Prada', g: 'her', c: 'sweet', m: ['golden', 'amberfluff', 'treasure'] },
    { n: 'Cloud', b: 'Ariana Grande', g: 'her', c: 'sweet', m: ['amberfluff', 'bank', 'golden'] },
    { n: 'Devotion', b: 'Kayali', g: 'her', c: 'sweet', m: ['golden', 'amberfluff', 'decadence'] },
    { n: 'Dior Addict', b: 'Dior', g: 'her', c: 'sweet', m: ['golden', 'amberfluff', 'orchidnoir'] },
    { n: 'Eros Pour Femme', b: 'Versace', g: 'her', c: 'sweet', m: ['sweetthang', 'yumcrush', 'crystalsnow'] },
    { n: 'Fantasy', b: 'Britney Spears', g: 'her', c: 'sweet', m: ['sweetthang', 'yumcrush', 'crystalsnow'] },
    { n: 'Goddess', b: 'Burberry', g: 'her', c: 'sweet', m: ['midcookie', 'amberfluff', 'winterluxe'] },
    { n: 'Honey', b: 'Marc Jacobs', g: 'her', c: 'sweet', m: ['honeygoddess', 'savor', 'golden'] },
    { n: 'Hypnotic Poison', b: 'Dior', g: 'her', c: 'sweet', m: ['perfect', 'amberfluff', 'golden'] },
    { n: 'La Belle', b: 'Jean Paul Gaultier', g: 'her', c: 'sweet', m: ['fairytale', 'golden', 'amberfluff'] },
    { n: 'La Vie Est Belle', b: 'Lancôme', g: 'her', c: 'sweet', m: ['golden', 'luminous', 'decadence'] },
    { n: 'Love, Don’t Be Shy', b: 'Kilian', g: 'her', c: 'sweet', m: ['orchidnoir', 'amberfluff', 'golden'] },
    { n: 'Manifesto', b: 'YSL', g: 'her', c: 'sweet', m: ['sweetthang', 'yumcrush', 'crystalsnow'] },
    { n: 'Pink Sugar', b: 'Aquolina', g: 'her', c: 'sweet', m: ['sweetthang', 'rainbow', 'yumcrush'] },
    { n: 'Poison Girl', b: 'Dior', g: 'her', c: 'sweet', m: ['perfect', 'amberfluff', 'decadence'] },
    { n: 'Scandal', b: 'Jean Paul Gaultier', g: 'her', c: 'sweet', m: ['honeygoddess', 'savor', 'decadence'] },
    { n: 'Sweet Like Candy', b: 'Ariana Grande', g: 'her', c: 'sweet', m: ['sweetthang', 'yumcrush', 'crystalsnow'] },
    { n: 'Tease', b: 'Victoria’s Secret', g: 'her', c: 'sweet', m: ['sweetthang', 'yumcrush', 'crystalsnow'] },
    { n: 'Vanilla 28', b: 'Kayali', g: 'her', c: 'sweet', m: ['amberfluff', 'golden', 'luminous'] },
    { n: 'Velvet Petals', b: 'Victoria’s Secret', g: 'her', c: 'sweet', m: ['crystalsnow', 'fairytale', 'perfect'] },
    { n: 'Viva La Juicy', b: 'Juicy Couture', g: 'her', c: 'sweet', m: ['champs', 'golden', 'treasure'] },
    { n: 'Warm Vanilla Sugar', b: 'Bath & Body Works', g: 'her', c: 'sweet', m: ['amberfluff', 'golden', 'midcookie'] },
    { n: 'Yara', b: 'Lattafa', g: 'her', c: 'sweet', m: ['orchidnoir', 'amberfluff', 'golden'] },
    { n: 'Yum Pistachio Gelato 33', b: 'Kayali', g: 'her', c: 'sweet', m: ['yumcrush', 'golden', 'amberfluff'] },
    { n: 'Allure', b: 'Chanel', g: 'her', c: 'warm', m: ['golden', 'amberfluff', 'luminous'] },
    { n: 'Baccarat Rouge 540', b: 'Maison Francis Kurkdjian', g: 'her', c: 'warm', m: ['bank', 'silksantal', 'luminous'] },
    { n: 'Brazilian Crush Cheirosa 71', b: 'Sol de Janeiro', g: 'her', c: 'warm', m: ['amberhours', 'golden', 'silksantal'] },
    { n: 'Coco', b: 'Chanel', g: 'her', c: 'warm', m: ['roseheat', 'luminous', 'amberhours'] },
    { n: 'Coco Mademoiselle', b: 'Chanel', g: 'her', c: 'warm', m: ['luminous', 'decadence', 'bank'] },
    { n: 'Eilish', b: 'Billie Eilish', g: 'her', c: 'warm', m: ['amberhours', 'midcookie', 'golden'] },
    { n: 'Euphoria', b: 'Calvin Klein', g: 'her', c: 'warm', m: ['pleasure', 'orchidnoir', 'treasure'] },
    { n: 'Glossier You', b: 'Glossier', g: 'her', c: 'warm', m: ['perfect', 'angelgames', 'mac'] },
    { n: 'Good Girl', b: 'Carolina Herrera', g: 'her', c: 'warm', m: ['luminous', 'orchidnoir', 'overlove'] },
    { n: 'Grand Soir', b: 'Maison Francis Kurkdjian', g: 'her', c: 'warm', m: ['amberhours', 'golden', 'silksantal'] },
    { n: 'Gucci Guilty', b: 'Gucci', g: 'her', c: 'warm', m: ['golden', 'amberfluff', 'luminous'] },
    { n: 'Libre', b: 'YSL', g: 'her', c: 'warm', m: ['luminous', 'decadence', 'silksantal'] },
    { n: 'Olympéa', b: 'Paco Rabanne', g: 'her', c: 'warm', m: ['luminous', 'bank', 'decadence'] },
    { n: 'Wonderlust', b: 'Michael Kors', g: 'her', c: 'warm', m: ['golden', 'amberfluff', 'luminous'] },
    { n: 'Ambroxan', b: 'Krigler / niche', g: 'her', c: 'woody', m: ['bank', 'silksantal', 'golden'] },
    { n: 'Badee al Oud', b: 'Lattafa', g: 'her', c: 'woody', m: ['chocolate', 'silksantal', 'nightbloom'] },
    { n: 'Coco Noir', b: 'Chanel', g: 'her', c: 'woody', m: ['orchidnoir', 'silksantal', 'decadence'] },
    { n: 'Crystal Noir', b: 'Versace', g: 'her', c: 'woody', m: ['silksantal', 'orchidnoir', 'decadence'] },
    { n: 'Decadence', b: 'Marc Jacobs', g: 'her', c: 'woody', m: ['nightbloom', 'silksantal', 'orchidnoir'] },
    { n: 'For Her', b: 'Narciso Rodriguez', g: 'her', c: 'woody', m: ['silksantal', 'bank', 'winterluxe'] },
    { n: 'God Is a Woman', b: 'Ariana Grande', g: 'her', c: 'woody', m: ['silksantal', 'winterluxe', 'bank'] },
    { n: 'Gypsy Water', b: 'Byredo', g: 'her', c: 'woody', m: ['silksantal', 'chocolate', 'bank'] },
    { n: 'Mojave Ghost', b: 'Byredo', g: 'her', c: 'woody', m: ['silksantal', 'chocolate', 'bank'] },
    { n: 'Not a Perfume', b: 'Juliette Has a Gun', g: 'her', c: 'woody', m: ['bank', 'silksantal', 'chocolate'] },
    { n: 'Oud Satin Mood', b: 'Maison Francis Kurkdjian', g: 'her', c: 'woody', m: ['chocolate', 'nightbloom', 'bank'] },
    { n: 'Santal 33', b: 'Le Labo', g: 'her', c: 'woody', m: ['silksantal', 'chocolate', 'bank'] },
    { n: 'White Suede', b: 'Tom Ford', g: 'her', c: 'woody', m: ['silksantal', 'chocolate', 'bank'] },
    { n: 'Acqua di Giò', b: 'Giorgio Armani', g: 'him', c: 'fresh', m: ['deep', 'roma', 'ultraself'] },
    { n: 'Acqua di Giò Profondo', b: 'Giorgio Armani', g: 'him', c: 'fresh', m: ['deep', 'roma', 'ultraself'] },
    { n: 'Allure Homme Sport', b: 'Chanel', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Allure Homme Édition Blanche', b: 'Chanel', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Blue', b: 'Nautica', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Chrome', b: 'Azzaro', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'CK One', b: 'Calvin Klein', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Cool Water', b: 'Davidoff', g: 'him', c: 'fresh', m: ['deep', 'roma', 'ultraself'] },
    { n: 'Costa Azzurra', b: 'Tom Ford', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Dior Homme Sport', b: 'Dior', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Dylan Blue', b: 'Versace', g: 'him', c: 'fresh', m: ['ultraself', 'roma', 'deep'] },
    { n: 'Eros Energy', b: 'Versace', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Fakhar Black', b: 'Lattafa', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Green Irish Tweed', b: 'Creed', g: 'him', c: 'fresh', m: ['bond', 'roma', 'ultraself'] },
    { n: 'H24', b: 'Hermès', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Happy', b: 'Clinique', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Hero', b: 'Burberry', g: 'him', c: 'fresh', m: ['roma', 'bond', 'savage'] },
    { n: 'Invictus', b: 'Paco Rabanne', g: 'him', c: 'fresh', m: ['deep', 'ultraself', 'roma'] },
    { n: 'K', b: 'Dolce & Gabbana', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Le Beau', b: 'Jean Paul Gaultier', g: 'him', c: 'fresh', m: ['bond', 'roma', 'aura'] },
    { n: 'Legend', b: 'Mont Blanc', g: 'him', c: 'fresh', m: ['caramale', 'satin', 'aura'] },
    { n: 'Light Blue Pour Homme', b: 'Dolce & Gabbana', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Luna Rossa Carbon', b: 'Prada', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'L’Homme', b: 'YSL', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Mr Burberry', b: 'Burberry', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Nautica Voyage', b: 'Nautica', g: 'him', c: 'fresh', m: ['deep', 'roma', 'bond'] },
    { n: 'Percival', b: 'Parfums de Marly', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Phantom', b: 'Paco Rabanne', g: 'him', c: 'fresh', m: ['roma', 'ultraself', 'bond'] },
    { n: 'Polo Blue', b: 'Ralph Lauren', g: 'him', c: 'fresh', m: ['deep', 'roma', 'savage'] },
    { n: 'Sauvage', b: 'Dior', g: 'him', c: 'fresh', m: ['savage', 'roma', 'london'] },
    { n: 'Silver Mountain Water', b: 'Creed', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Ventana', b: 'Armaf', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Versace Pour Homme', b: 'Versace', g: 'him', c: 'fresh', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Virgin Island Water', b: 'Creed', g: 'him', c: 'fresh', m: ['roma', 'ultraself', 'deep'] },
    { n: 'Y Eau de Parfum', b: 'YSL', g: 'him', c: 'fresh', m: ['ultraself', 'aura', 'roma'] },
    { n: 'Dior Homme Intense', b: 'Dior', g: 'him', c: 'floral', m: ['nightbloom-h', 'satin', 'london'] },
    { n: 'Gentleman Society', b: 'Givenchy', g: 'him', c: 'floral', m: ['aura', 'nightbloom-h', 'bond'] },
    { n: 'L’Homme Prada', b: 'Prada', g: 'him', c: 'floral', m: ['bond', 'aura', 'ultraself'] },
    { n: 'MYSLF', b: 'YSL', g: 'him', c: 'floral', m: ['ultraself', 'aura', 'roma'] },
    { n: 'Aventus', b: 'Creed', g: 'him', c: 'fruity', m: ['london', 'dubai', 'roma'] },
    { n: 'Cedrat Boise', b: 'Mancera', g: 'him', c: 'fruity', m: ['aura', 'caramale', 'roma'] },
    { n: 'Club de Nuit Intense Man', b: 'Armaf', g: 'him', c: 'fruity', m: ['london', 'dubai', 'roma'] },
    { n: 'Althair', b: 'Parfums de Marly', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'amberhours-h'] },
    { n: 'Bad Boy', b: 'Carolina Herrera', g: 'him', c: 'sweet', m: ['caramale', 'aura', 'satin'] },
    { n: 'Black Phantom', b: 'Kilian', g: 'him', c: 'sweet', m: ['caramale', 'amberhours-h', 'satin'] },
    { n: 'Eros', b: 'Versace', g: 'him', c: 'sweet', m: ['caramale', 'aura', 'satin'] },
    { n: 'Ferrari Black', b: 'Ferrari', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'amberhours-h'] },
    { n: 'Herod', b: 'Parfums de Marly', g: 'him', c: 'sweet', m: ['satin', 'caramale', 'london'] },
    { n: 'Khamrah', b: 'Lattafa', g: 'him', c: 'sweet', m: ['satin', 'caramale', 'dubai'] },
    { n: 'Layton', b: 'Parfums de Marly', g: 'him', c: 'sweet', m: ['aura', 'satin', 'london'] },
    { n: 'Le Male', b: 'Jean Paul Gaultier', g: 'him', c: 'sweet', m: ['aura', 'caramale', 'satin'] },
    { n: 'Naxos', b: 'Xerjoff', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'london'] },
    { n: 'Noir Extreme', b: 'Tom Ford', g: 'him', c: 'sweet', m: ['london', 'satin', 'dubai'] },
    { n: 'Pegasus', b: 'Parfums de Marly', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'amberhours-h'] },
    { n: 'Pure XS', b: 'Paco Rabanne', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'amberhours-h'] },
    { n: 'Scandal Pour Homme', b: 'Jean Paul Gaultier', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'amberhours-h'] },
    { n: 'Side Effect', b: 'Initio', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'amberhours-h'] },
    { n: 'Stronger With You', b: 'Emporio Armani', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'aura'] },
    { n: 'Stronger With You Intensely', b: 'Emporio Armani', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'amberhours-h'] },
    { n: 'The Most Wanted', b: 'Azzaro', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'dubai'] },
    { n: 'The Scent', b: 'Hugo Boss', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'amberhours-h'] },
    { n: 'Tobacco Vanille', b: 'Tom Ford', g: 'him', c: 'sweet', m: ['satin', 'blackorchid', 'dubai'] },
    { n: 'Ultra Male', b: 'Jean Paul Gaultier', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'aura'] },
    { n: 'Very Sexy', b: 'Victoria’s Secret Men', g: 'him', c: 'sweet', m: ['caramale', 'aura', 'satin'] },
    { n: 'Y Le Parfum', b: 'YSL', g: 'him', c: 'sweet', m: ['caramale', 'satin', 'amberhours-h'] },
    { n: '1 Million', b: 'Paco Rabanne', g: 'him', c: 'warm', m: ['caramale', 'satin', 'london'] },
    { n: '1 Million Elixir', b: 'Paco Rabanne', g: 'him', c: 'warm', m: ['london', 'satin', 'dubai'] },
    { n: 'Armani Code', b: 'Giorgio Armani', g: 'him', c: 'warm', m: ['aura', 'satin', 'london'] },
    { n: 'Asad', b: 'Lattafa', g: 'him', c: 'warm', m: ['caramale', 'london', 'dubai'] },
    { n: 'Boss Bottled', b: 'Hugo Boss', g: 'him', c: 'warm', m: ['london', 'satin', 'dubai'] },
    { n: 'Carlisle', b: 'Parfums de Marly', g: 'him', c: 'warm', m: ['london', 'satin', 'dubai'] },
    { n: 'Code Profumo', b: 'Giorgio Armani', g: 'him', c: 'warm', m: ['london', 'satin', 'dubai'] },
    { n: 'Eros Flame', b: 'Versace', g: 'him', c: 'warm', m: ['aura', 'london', 'caramale'] },
    { n: 'Haltane', b: 'Parfums de Marly', g: 'him', c: 'warm', m: ['london', 'satin', 'dubai'] },
    { n: 'Invictus Victory', b: 'Paco Rabanne', g: 'him', c: 'warm', m: ['london', 'satin', 'dubai'] },
    { n: 'Jazz Club', b: 'Maison Margiela', g: 'him', c: 'warm', m: ['london', 'caramale', 'dubai'] },
    { n: 'La Nuit de l’Homme', b: 'YSL', g: 'him', c: 'warm', m: ['aura', 'satin', 'london'] },
    { n: 'Man in Black', b: 'Bvlgari', g: 'him', c: 'warm', m: ['london', 'satin', 'dubai'] },
    { n: 'Obsession', b: 'Calvin Klein', g: 'him', c: 'warm', m: ['london', 'satin', 'dubai'] },
    { n: 'Polo Red', b: 'Ralph Lauren', g: 'him', c: 'warm', m: ['dubai', 'london', 'caramale'] },
    { n: 'Sauvage Elixir', b: 'Dior', g: 'him', c: 'warm', m: ['savage', 'london', 'dubai'] },
    { n: 'Spicebomb', b: 'Viktor & Rolf', g: 'him', c: 'warm', m: ['london', 'savage', 'caramale'] },
    { n: 'The One', b: 'Dolce & Gabbana', g: 'him', c: 'warm', m: ['london', 'satin', 'caramale'] },
    { n: 'Wanted', b: 'Azzaro', g: 'him', c: 'warm', m: ['aura', 'bond', 'ultraself'] },
    { n: 'Acqua di Giò Parfum', b: 'Giorgio Armani', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] },
    { n: 'Ana Abiyedh', b: 'Lattafa', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] },
    { n: 'Bal d’Afrique', b: 'Byredo', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] },
    { n: 'Black Orchid', b: 'Tom Ford', g: 'him', c: 'woody', m: ['blackorchid', 'nightbloom-h', 'satin'] },
    { n: 'Bleu de Chanel', b: 'Chanel', g: 'him', c: 'woody', m: ['roma', 'ultraself', 'deep'] },
    { n: 'Bleu de Chanel Parfum', b: 'Chanel', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] },
    { n: 'Explorer', b: 'Montblanc', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] },
    { n: 'Fahrenheit', b: 'Dior', g: 'him', c: 'woody', m: ['dubai', 'london', 'savage'] },
    { n: 'Gentleman', b: 'Givenchy', g: 'him', c: 'woody', m: ['blackorchid', 'london', 'savage'] },
    { n: 'Grey Vetiver', b: 'Tom Ford', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] },
    { n: 'Interlude Man', b: 'Amouage', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] },
    { n: 'Ombré Leather', b: 'Tom Ford', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'london'] },
    { n: 'Ombré Nomade', b: 'Louis Vuitton', g: 'him', c: 'woody', m: ['savage', 'dubai', 'blackorchid'] },
    { n: 'Oud for Greatness', b: 'Initio', g: 'him', c: 'woody', m: ['savage', 'dubai', 'blackorchid'] },
    { n: 'Oud Wood', b: 'Tom Ford', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'dubai'] },
    { n: 'Polo Black', b: 'Ralph Lauren', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] },
    { n: 'Ralph’s Club', b: 'Ralph Lauren', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] },
    { n: 'Royal Oud', b: 'Creed', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] },
    { n: 'Terre d’Hermès', b: 'Hermès', g: 'him', c: 'woody', m: ['roma', 'bond', 'ultraself'] },
    { n: 'Tobacco Oud', b: 'Tom Ford', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] },
    { n: 'Égoïste', b: 'Chanel', g: 'him', c: 'woody', m: ['savage', 'blackorchid', 'ghost'] }
  ];


  /* Body-care pairing suggested on every match card, by family. */
  /* Browse categories for the designer list. A customer who cannot name what
   * she wears can almost always say "something sweet" or "something fresh",
   * and that is enough to put a bottle in her hand. */
  var DUPE_CATS = [
    { k: 'sweet',  label: 'Sweet',  hint: 'Vanilla, caramel, dessert' },
    { k: 'fruity', label: 'Fruity', hint: 'Berries, peach, cherry' },
    { k: 'floral', label: 'Floral', hint: 'Rose, jasmine, peony' },
    { k: 'fresh',  label: 'Fresh',  hint: 'Clean, citrus, ocean' },
    { k: 'warm',   label: 'Warm',   hint: 'Amber, spice, musk' },
    { k: 'woody',  label: 'Woody',  hint: 'Oud, sandalwood, smoke' }
  ];

  var LAYER = {
    sweet:  'Claribel Body Balm + Lux Sugar Butter Scrub',
    fruity: 'Lux Body Oil + Lux Orchid & Pear Potion',
    ff:     'Lux Body Oil + Claribel Body Balm',
    floral: 'Lux Body Potion + Lux Slick Skin Stick',
    warm:   'Golden Body Balm + Lux Body Oil',
    clean:  'Lux Body Oil + Deodorizer Spray',
    fresh:  'Men’s Beard Balm & Oil Combo + Deodorizer Spray',
    grn:    'Lux Body Oil + Lux Slick Skin Stick',
    gour:   'Golden Body Balm + Lux Body Oil',
    rich:   'Lux Body Oil + Lux Slick Skin Stick',
    dark:   'Men’s Beard Balm & Oil Combo + Lux Body Oil'
  };

  /* Mood chips on quiz step 2. `t` matches the `tags` on SCENTS. */
  var CHIPS = {
    her: [
      { l: 'Sexy', t: 'sexy' },
      { l: 'Expensive', t: 'expensive' },
      { l: 'Tropical / vacation', t: 'tropical' },
      { l: 'Soft & feminine', t: 'soft' },
      { l: 'Something different', t: 'different' }
    ],
    him: [
      { l: 'Sexy', t: 'sexy' },
      { l: 'Strong', t: 'strong' },
      { l: 'Expensive', t: 'expensive' },
      { l: 'Every day', t: 'everyday' },
      { l: 'Date night', t: 'date' },
      { l: 'Something different', t: 'different' }
    ]
  };

  /* Staff-screen lookup table: what the customer says → what to hand them. */
  var QUICK = {
    her: [
      ['SWEET',            ['sweetthang', 'yumcrush', 'amberfluff', 'golden']],
      ['FRUITY',           ['forbidden', 'supernova', 'champs', 'treasure']],
      ['SEXY',             ['orchidnoir', 'overlove', 'luminous', 'silksantal']],
      ['CLEAN',            ['mac', 'angelgames', 'coconutwater']],
      ['TROPICAL',         ['miami', 'coconutwater', 'lemontiger', 'forbidden']],
      ['SOFT & FEMININE',  ['perfect', 'fairytale', 'paris', 'pleasure']],
      ['RICH / EXPENSIVE', ['bank', 'silksantal', 'amberfluff', 'luminous']],
      ['DIFFERENT',        ['chocolate', 'savor', 'texas', 'lemontiger']]
    ],
    him: [
      ['FRESH',      ['roma', 'deep', 'ultraself']],
      ['CLEAN',      ['roma', 'bond', 'deep']],
      ['SWEET',      ['caramale', 'aura', 'satin']],
      ['SEXY',       ['aura', 'london', 'blackorchid', 'satin']],
      ['STRONG',     ['savage', 'dubai', 'london']],
      ['DARK',       ['blackorchid', 'savage']],
      ['EXPENSIVE',  ['dubai', 'london', 'satin']],
      ['DIFFERENT',  ['bond', 'aura', 'dubai']],
      ['EVERY DAY',  ['roma', 'deep', 'ultraself', 'bond']],
      ['DATE NIGHT', ['aura', 'london', 'satin', 'blackorchid']]
    ]
  };

  var TRICKS = [
    { n: 'ROMA',           m: 'Ocean Clean' },
    { n: 'DEEP',           m: 'Cool Water' },
    { n: 'BOND',           m: 'Green + Spring' },
    { n: 'AURA',           m: 'Spicy + Creamy' },
    { n: 'CARAMALE',       m: 'Chocolate Caramel' },
    { n: 'ULTRA SELF',     m: 'Ocean + Flowers' },
    { n: 'DUBAI KING',     m: 'Rich + Exotic' },
    { n: 'LONDON NIGHTS',  m: 'Spiced Nightlife' },
    { n: 'SAVAGE KNIGHT',  m: 'Dark + Powerful' },
    { n: 'BLACK ORCHID',   m: 'Smoke + Sweet Flower' },
    { n: 'SATIN NIGHTS',   m: 'Rose + Vanilla Caramel' }
  ];

  var FORMULA = [
    { n: '1', t: 'ASK',                   d: '“What do you normally like — sweet, fruity, floral, warm or fresh?”' },
    { n: '2', t: 'SPRAY',                 d: 'Give them 2–3 scents maximum so they don’t get overwhelmed.' },
    { n: '3', t: 'DESCRIBE THE FEELING',  d: 'Not just notes: “This one is juicy and flirty.” “This one smells rich and expensive.” “This one gives vacation.” “This one is grown and sexy.”' },
    { n: '4', t: 'CLOSE',                 d: '“Which one smells the most like YOU?” Then: “Wear Mayja Skin. Smell Expensive.”' }
  ];

  /* ------------------------------------------------------ the soiree
   *
   * Everything below is what changes between events. The scent catalogue
   * above is the brand; this is the night.
   */

  var EVENT = {
    id:    'red-hot-holiday-2026',   // must match the `event` default in Supabase
    name:  'Red Hot Holiday Scent Soiree',
    pretty: 'Red Hot Holiday Scent Soir\u00e9e',
    date:  'Saturday, December 19'
  };

  /* Maryland charges 6% on cosmetics and fragrance. Confirmed with Zuleema. */
  var TAX = { rate: 0.06, label: 'Maryland sales tax (6%)' };

  /* Stable ids, not row numbers: an order stored tonight still means the same
   * thing after Madonna adds scents to this list. Prices are plain numbers so
   * the till never has to parse a dollar sign. */
  var PRODUCTS = [
    /* Holiday-only, from Madonna's email of 17 December. The advent calendar
     * is capped at four: `limit` is shown to the seller, not enforced, because
     * a till that refuses a sale on a busy night is worse than one that warns. */
    { id: 'advent',        n: 'Advent Calendar',                    p: 220, c: 'holiday', limit: 4 },
    { id: 'bun-4frag-2bb', n: '4 Fragrances + two 4 oz Butters',     p: 80, c: 'holiday' },
    { id: 'bun-2oz-bb',    n: '2 oz Fragrance + 8 oz Body Butter',   p: 60, c: 'holiday' },
    { id: 'bun-8mini',     n: '8-Piece Mini Fragrance Collection',   p: 40, c: 'holiday' },
    { id: 'bun-balm-1oz',  n: 'Body Balm + 1 oz Fragrance',          p: 30, c: 'holiday' },
    { id: 'bun-4bb',       n: 'Four-Pack of 4 oz Body Butters',      p: 30, c: 'holiday' },
    /* Lux Splash comes in her, him and unisex scents, so the line itself is not
     * gendered \u2014 the scent is. Size is the only thing that moves the price. */
    { id: 'splash-sm',     n: 'Lux Splash \u2014 Small',                p: 30, c: 'fragrance' },
    { id: 'splash-lg',     n: 'Lux Splash \u2014 Large',                p: 50, c: 'fragrance' },
    { id: 'mix-4',         n: '4-Pack Mix Fragrance',               p: 75, c: 'fragrance' },
    { id: 'roll-on',       n: 'Lux Oil Roll On',                    p: 20, c: 'fragrance' },
    { id: 'body-oil',      n: 'Lux Body Oil',                       p: 40, c: 'fragrance' },
    { id: 'balm',          n: 'Claribel Body Balm 8 oz',            p: 25, c: 'skin' },
    { id: 'sugar-scrub',   n: 'Lux Sugar Butter Scrub',             p: 30, c: 'skin' },
    { id: 'glow-drops',    n: 'Ultra Beam Glow Drops',              p: 20, c: 'skin' },
    { id: 'body-potion',   n: 'Lux Body Potion',                    p: 15, c: 'skin' },
    { id: 'slick-stick',   n: 'Lux Slick Skin Stick',               p: 10, c: 'skin' },
    { id: 'orchid-pear',   n: 'Lux Orchid & Pear Potion',           p: 8,  c: 'skin' },
    { id: 'scalp-food',    n: 'Exquisite Scalp Food',               p: 35, c: 'hair' },
    { id: 'triple-thickk', n: 'Triple Thickk Butter 8 oz',          p: 30, c: 'hair' },
    { id: 'beard-combo',   n: 'Men\u2019s Beard Balm & Oil Combo',   p: 45, c: 'hair' },
    { id: 'deodorizer',    n: 'Deodorizer Spray',                   p: 15, c: 'extra' },
    { id: 'fan',           n: 'Hello Summer Fan',                   p: 15, c: 'extra' }
  ];

  /* Gift wrapping and gift bags are complimentary with any purchase — her
   * words. Not a line on the bill, so it is a prompt to the seller instead. */
  var GIFT_WRAP_FREE = true;

  var CATS = [
    { k: 'holiday',   label: 'Holiday' },
    { k: 'fragrance', label: 'Fragrance' },
    { k: 'skin',      label: 'Skin' },
    { k: 'hair',      label: 'Hair & Beard' },
    { k: 'extra',     label: 'Extras' }
  ];

  var byProduct = {};
  PRODUCTS.forEach(function (x) { byProduct[x.id] = x; });

  /* How money actually moves tonight.
   *
   * `prefill` means the amount can be written into the code, so the customer
   * scans and the figure is already there \u2014 no typing, no mistakes, no
   * "wait, how much was it again". Venmo is the only lane that can do that.
   *
   * Madonna confirmed on 17 December: Stripe, Zelle and Venmo, no Square.
   * Cash App and PayPal were removed rather than left switched off, because
   * she does not have them \u2014 an unused lane is one more thing to explain to
   * a seller mid-queue.
   *
   * Zelle cannot carry an amount in a link, by design, so it shows her code
   * beside the figure to type.
   *
   * Card is GoDaddy Tap to Pay: the seller reads the total off this screen and
   * taps the customer's card on the phone, in the GoDaddy Commerce app. That
   * is her website's processor too, so the night's card takings land in the
   * same account as her online orders.
   *
   * The stored value stays the generic 'card'. The label is what a seller
   * reads; the record should still make sense if she ever changes processor. */
  var PAY = {
    venmo: { on: true, label: 'Venmo', handle: 'Madonna-Campbell', prefill: true },
    zelle: { on: true, label: 'Zelle', handle: '410-841-9918',     prefill: false },
    card:  { on: true, label: 'Tap to Pay', handle: 'GoDaddy',     prefill: false },
    cash:  { on: true, label: 'Cash',  handle: '',                 prefill: false }
  };

  /* Set once per phone on the STAFF screen, so Madonna can tell her teams
   * apart in the export afterwards. Sales are not attributed per seller \u2014
   * this is only a label on the row. */
  var DEVICE_KEY = 'mayja.device';

  var SUPABASE = {
    url: 'https://pmkoeojapfedsixyvwto.supabase.co',
    /* Publishable key. It is meant to ship in the page: the tables are
     * insert-only, with no policy that can read a customer back out. */
    key: 'sb_publishable_SJ4NTO4GGNhfgSXDpvAhAQ_I3HEXfEP'
  };



  /* ------------------------------------------------------- table talk
   *
   * Madonna wants something for the guests to do between the welcome and the
   * shopping: cards you tap through at a table to get people talking. It is a
   * game, and it is also the softest sell in the building — a woman
   * telling the table which scent gets her the most compliments is doing the
   * work no associate can do for her.
   *
   * Two rules held throughout:
   *
   * 1. Nothing assumes she already buys Mayja Skin. A newcomer who gets
   *    handed the phone should have something to say, so the brand questions
   *    are written with a door for her ("… or which one are you here to
   *    try"). Nobody should feel caught out at a party.
   * 2. Nothing asks for money, age, weight or anybody's relationship status.
   *    These get passed around a table of strangers.
   */
  var TALK_CATS = {
    story:   'YOUR SCENT STORY',
    routine: 'THE ROUTINE',
    mayja:   'MAYJA SKIN',
    take:    'HOT TAKE',
    room:    'AROUND THE TABLE'
  };

  var TALK = [
    /* --- her own history with scent. The warmest ones; they open people up. */
    { c: 'story', q: 'What is the scent you will never stop buying?' },
    { c: 'story', q: 'What did the first perfume you ever owned smell like?' },
    { c: 'story', q: 'Whose perfume do you still remember from childhood?' },
    { c: 'story', q: 'What scent takes you straight back to one specific year?' },
    { c: 'story', q: 'What were you wearing on your best night out ever?' },
    { c: 'story', q: 'Have you ever bought a fragrance purely for the bottle?' },
    { c: 'story', q: 'What is a scent you loved once and cannot wear any more?' },
    { c: 'story', q: 'What did you smell like in high school? Be honest.' },
    { c: 'story', q: 'Whose signature scent would you steal if you could?' },
    { c: 'story', q: 'What scent have you worn that gets you the most compliments?' },
    { c: 'story', q: 'What was the last compliment you got on your scent — word for word?' },
    { c: 'story', q: 'Which of your scents is for other people, and which one is just for you?' },
    { c: 'story', q: 'Has a stranger ever stopped you to ask what you were wearing?' },
    { c: 'story', q: 'What do you love that nobody else ever seems to notice on you?' },
    { c: 'story', q: 'What is the scent you put on when you need to feel like yourself again?' },

    /* --- how she actually wears it. Easy to answer, and very easy for an
     * associate standing nearby to turn into a recommendation. */
    { c: 'routine', q: 'Fragrance only? Fragrance and body butter? Or the whole thing — ' +
                       'shower oil, body butter, then fragrance?' },
    { c: 'routine', q: 'Where do you actually spray it? Be specific.' },
    { c: 'routine', q: 'How many sprays? No judgement at this table.' },
    { c: 'routine', q: 'A day scent and a night scent, or one scent all day?' },
    { c: 'routine', q: 'Do you match your scent to your outfit, your mood, or your plans?' },
    { c: 'routine', q: 'What is in your bag right now?' },
    { c: 'routine', q: 'Do you layer two scents on purpose? Which two?' },
    { c: 'routine', q: 'Do you re-apply through the night, or let it ride?' },
    { c: 'routine', q: 'What is your winter scent, and what is your summer scent?' },
    { c: 'routine', q: 'Does anyone else in your house wear your fragrance?' },
    { c: 'routine', q: 'How long does a bottle last you — honestly?' },

    /* --- the brand. Every one of these has a way in for someone who has
     * never bought from her. */
    { c: 'mayja', q: 'What was the first Mayja Skin scent you tried — or which one are ' +
                     'you here to try tonight?' },
    { c: 'mayja', q: 'Is there a Mayja scent on you right now? Let the table guess it.' },
    { c: 'mayja', q: 'What was in your rotation before Mayja Skin pushed it out — or what ' +
                     'is Mayja up against?' },
    { c: 'mayja', q: 'Which Mayja product would you put in someone else’s hands first? ' +
                     'Look around before you answer.' },
    { c: 'mayja', q: 'If someone handed you a gift card right now, what are you walking ' +
                     'out with tonight?' },
    { c: 'mayja', q: 'What would you say to someone who has never worn Mayja Skin?' },
    { c: 'mayja', q: 'Pick a Mayja scent for the person on your left. Say why.' },
    { c: 'mayja', q: 'Body butter or body oil. Pick one and defend it.' },
    { c: 'mayja', q: 'If Madonna let you name a scent, what would you call it?' },
    { c: 'mayja', q: 'What is the one thing you would tell Madonna to make next?' },
    { c: 'mayja', q: 'Who did you bring tonight, and what are you getting them?' },

    /* --- opinions. These are the ones that get loud, which is the point. */
    { c: 'take', q: 'Sweet, fresh, warm or woody — and what does that say about you?' },
    { c: 'take', q: 'Is there such a thing as too much perfume?' },
    { c: 'take', q: 'Designer or niche. Does it actually matter?' },
    { c: 'take', q: 'Should scents be for men or women at all?' },
    { c: 'take', q: 'Can you really tell what someone is like from what they wear?' },
    { c: 'take', q: 'A signature scent: a flex, or a rut?' },
    { c: 'take', q: 'What scent is overrated right now? Name it.' },
    { c: 'take', q: 'Someone tells you your favourite smells bad on you. Do you keep wearing it?' },
    { c: 'take', q: 'Is a fragrance worth $300, ever?' },
    { c: 'take', q: 'Vanilla: the greatest note of all time, or the easy way out?' },

    /* --- the people actually in front of her. Last resort for a quiet
     * table, and the fastest way to get one talking. */
    { c: 'room', q: 'Lean over. Smell the person next to you and guess their notes.' },
    { c: 'room', q: 'Who at this table has the best scent on right now?' },
    { c: 'room', q: 'Choose a scent for the person across from you. Say why out loud.' },
    { c: 'room', q: 'What is the best-dressed thing in this room that is not a person?' },
    { c: 'room', q: 'What are you taking home tonight?' },
    { c: 'room', q: 'Who here needs a Mayja intervention? Be kind about it.' },
    { c: 'room', q: 'If tonight were bottled, what would it be called?' },
    { c: 'room', q: 'Everyone say one word for how they want to smell in 2027.' }
  ];

  var byId = {};
  SCENTS.forEach(function (s) { byId[s.id] = s; });

  return {
    FAMS: FAMS,
    SCENTS: SCENTS,
    DUPES: DUPES,
    DUPE_CATS: DUPE_CATS,
    LAYER: LAYER,
    CHIPS: CHIPS,
    QUICK: QUICK,
    TRICKS: TRICKS,
    FORMULA: FORMULA,
    EVENT: EVENT,
    TAX: TAX,
    PRODUCTS: PRODUCTS,
    GIFT_WRAP_FREE: GIFT_WRAP_FREE,
    CATS: CATS,
    TALK: TALK,
    TALK_CATS: TALK_CATS,
    byProduct: byProduct,
    PAY: PAY,
    DEVICE_KEY: DEVICE_KEY,
    SUPABASE: SUPABASE,
    byId: byId
  };
}());
