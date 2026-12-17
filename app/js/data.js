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
    { n: 'Baccarat Rouge 540',           b: 'Maison Francis Kurkdjian', g: 'her', m: ['bank', 'silksantal', 'luminous'] },
    { n: 'Cloud',                        b: 'Ariana Grande',            g: 'her', m: ['amberfluff', 'bank', 'golden'] },
    { n: 'Pink Sugar',                   b: 'Aquolina',                 g: 'her', m: ['sweetthang', 'rainbow', 'yumcrush'] },
    { n: 'La Vie Est Belle',             b: 'Lancôme',                  g: 'her', m: ['golden', 'luminous', 'decadence'] },
    { n: 'Good Girl',                    b: 'Carolina Herrera',         g: 'her', m: ['luminous', 'orchidnoir', 'overlove'] },
    { n: 'Light Blue',                   b: 'Dolce & Gabbana',          g: 'her', m: ['mac', 'angelgames', 'coconutwater'] },
    { n: 'Miss Dior',                    b: 'Dior',                     g: 'her', m: ['paris', 'pleasure', 'perfect'] },
    { n: 'Delina',                       b: 'Parfums de Marly',         g: 'her', m: ['paris', 'supernova', 'pleasure'] },
    { n: 'Flowerbomb',                   b: 'Viktor & Rolf',            g: 'her', m: ['pleasure', 'orchidnoir', 'decadence'] },
    { n: 'Chance Eau Tendre',            b: 'Chanel',                   g: 'her', m: ['fairytale', 'angelgames', 'perfect'] },
    { n: 'Coco Mademoiselle',            b: 'Chanel',                   g: 'her', m: ['luminous', 'decadence', 'bank'] },
    { n: 'Sì',                           b: 'Giorgio Armani',           g: 'her', m: ['treasure', 'savor', 'champs'] },
    { n: 'Burberry Her',                 b: 'Burberry',                 g: 'her', m: ['overlove', 'champs', 'supernova'] },
    { n: 'Black Opium',                  b: 'YSL',                      g: 'her', m: ['amberfluff', 'golden', 'luminous'] },
    { n: 'Libre',                        b: 'YSL',                      g: 'her', m: ['luminous', 'decadence', 'silksantal'] },
    { n: 'Lost Cherry',                  b: 'Tom Ford',                 g: 'her', m: ['overlove', 'savor', 'treasure'] },
    { n: 'Bombshell',                    b: 'Victoria’s Secret',        g: 'her', m: ['bubbly', 'champs', 'paris'] },
    { n: 'My Way',                       b: 'Giorgio Armani',           g: 'her', m: ['perfect', 'texas', 'decadence'] },
    { n: 'Daisy',                        b: 'Marc Jacobs',              g: 'her', m: ['perfect', 'angelgames', 'fairytale'] },
    { n: 'Gucci Bloom',                  b: 'Gucci',                    g: 'her', m: ['pleasure', 'perfect', 'decadence'] },
    { n: 'Brazilian Crush Cheirosa 62',  b: 'Sol de Janeiro',           g: 'her', m: ['miami', 'coconutwater', 'golden'] },
    { n: 'Vanilla 28',                   b: 'Kayali',                   g: 'her', m: ['amberfluff', 'golden', 'luminous'] },
    { n: 'Santal 33',                    b: 'Le Labo',                  g: 'her', m: ['silksantal', 'chocolate', 'bank'] },
    { n: 'Devotion',                     b: 'Kayali',                   g: 'her', m: ['golden', 'amberfluff', 'decadence'] },
    { n: 'Chance',                       b: 'Chanel',                   g: 'her', m: ['bubbly', 'champs', 'supernova'] },
    { n: 'J’adore',                      b: 'Dior',                     g: 'her', m: ['perfect', 'decadence', 'honeygoddess'] },
    { n: 'Born in Roma',                 b: 'Valentino',                g: 'her', m: ['savor', 'overlove', 'decadence'] },
    { n: 'Ari',                          b: 'Ariana Grande',            g: 'her', m: ['rainbow', 'fairytale', 'sweetthang'] },
    { n: 'Olympéa',                      b: 'Paco Rabanne',             g: 'her', m: ['luminous', 'bank', 'decadence'] },
    { n: 'Glossier You',                 b: 'Glossier',                 g: 'her', m: ['perfect', 'angelgames', 'mac'] },
    { n: 'Ambroxan',                     b: 'Krigler / niche',          g: 'her', m: ['bank', 'silksantal', 'golden'] },
    { n: 'Ocean Breeze',                 b: 'Bath & Body Works',        g: 'her', m: ['mac', 'angelgames', 'coconutwater'] },
    { n: 'Gorgeous',                     b: 'Rihanna Fenty',            g: 'her', m: ['champs', 'treasure', 'overlove'] },
    { n: 'Halloween',                    b: 'J. Del Pozo',              g: 'her', m: ['forbidden', 'lemontiger', 'miami'] },
    { n: 'Angel',                       b: 'Mugler',                   g: 'her', m: ['golden', 'amberfluff', 'treasure'] },
    { n: 'Alien',                       b: 'Mugler',                   g: 'her', m: ['decadence', 'orchidnoir', 'luminous'] },
    { n: 'Mon Paris',                   b: 'YSL',                      g: 'her', m: ['paris', 'champs', 'overlove'] },
    { n: 'Idôle',                       b: 'Lancôme',                  g: 'her', m: ['paris', 'perfect', 'angelgames'] },
    { n: 'Trésor',                      b: 'Lancôme',                  g: 'her', m: ['treasure', 'savor', 'golden'] },
    { n: 'Hypnotic Poison',             b: 'Dior',                     g: 'her', m: ['perfect', 'amberfluff', 'golden'] },
    { n: 'Poison Girl',                 b: 'Dior',                     g: 'her', m: ['perfect', 'amberfluff', 'decadence'] },
    { n: 'Coco Noir',                   b: 'Chanel',                   g: 'her', m: ['orchidnoir', 'silksantal', 'decadence'] },
    { n: 'Bitter Peach',                b: 'Tom Ford',                 g: 'her', m: ['supernova', 'yumcrush', 'savor'] },
    { n: 'Velvet Orchid',               b: 'Tom Ford',                 g: 'her', m: ['orchidnoir', 'savor', 'decadence'] },
    { n: 'Soleil Blanc',                b: 'Tom Ford',                 g: 'her', m: ['coconutwater', 'miami', 'texas'] },
    { n: 'La Belle',                    b: 'Jean Paul Gaultier',       g: 'her', m: ['fairytale', 'golden', 'amberfluff'] },
    { n: 'Scandal',                     b: 'Jean Paul Gaultier',       g: 'her', m: ['honeygoddess', 'savor', 'decadence'] },
    { n: 'Yum Pistachio Gelato 33',     b: 'Kayali',                   g: 'her', m: ['yumcrush', 'golden', 'amberfluff'] },
    { n: 'Brazilian Crush Cheirosa 68', b: 'Sol de Janeiro',           g: 'her', m: ['paris', 'supernova', 'decadence'] },
    { n: 'Bright Crystal',              b: 'Versace',                  g: 'her', m: ['pleasure', 'treasure', 'champs'] },
    { n: 'Crystal Noir',                b: 'Versace',                  g: 'her', m: ['silksantal', 'orchidnoir', 'decadence'] },
    { n: '212 VIP Rosé',                b: 'Carolina Herrera',         g: 'her', m: ['bubbly', 'supernova', 'champs'] },
    { n: 'Very Good Girl',              b: 'Carolina Herrera',         g: 'her', m: ['champs', 'paris', 'overlove'] },
    { n: 'Euphoria',                    b: 'Calvin Klein',             g: 'her', m: ['pleasure', 'orchidnoir', 'treasure'] },
    { n: 'Perfect',                     b: 'Marc Jacobs',              g: 'her', m: ['perfect', 'angelgames', 'fairytale'] },
    { n: 'Viva La Juicy',               b: 'Juicy Couture',            g: 'her', m: ['champs', 'golden', 'treasure'] },
    { n: 'Candy',                       b: 'Prada',                    g: 'her', m: ['golden', 'amberfluff', 'treasure'] },
    { n: 'Paradoxe',                    b: 'Prada',                    g: 'her', m: ['decadence', 'silksantal', 'bank'] },
    { n: 'Love, Don’t Be Shy',          b: 'Kilian',                   g: 'her', m: ['orchidnoir', 'amberfluff', 'golden'] },
    { n: 'Beach Walk',                  b: 'Maison Margiela',          g: 'her', m: ['coconutwater', 'miami', 'texas'] },
    { n: 'Yara',                        b: 'Lattafa',                  g: 'her', m: ['orchidnoir', 'amberfluff', 'golden'] },
    { n: 'Fame',                        b: 'Paco Rabanne',             g: 'her', m: ['mac', 'forbidden', 'decadence'] },
    { n: 'Cool Water',                   b: 'Davidoff',                 g: 'him', m: ['deep', 'roma', 'ultraself'] },
    { n: 'Sauvage',                      b: 'Dior',                     g: 'him', m: ['savage', 'roma', 'london'] },
    { n: 'Sauvage Elixir',               b: 'Dior',                     g: 'him', m: ['savage', 'london', 'dubai'] },
    { n: 'Bleu de Chanel',               b: 'Chanel',                   g: 'him', m: ['roma', 'ultraself', 'deep'] },
    { n: 'Acqua di Giò',                 b: 'Giorgio Armani',           g: 'him', m: ['deep', 'roma', 'ultraself'] },
    { n: 'Dylan Blue',                   b: 'Versace',                  g: 'him', m: ['ultraself', 'roma', 'deep'] },
    { n: 'Eros',                         b: 'Versace',                  g: 'him', m: ['caramale', 'aura', 'satin'] },
    { n: '1 Million',                    b: 'Paco Rabanne',             g: 'him', m: ['caramale', 'satin', 'london'] },
    { n: 'Stronger With You',            b: 'Emporio Armani',           g: 'him', m: ['caramale', 'satin', 'aura'] },
    { n: 'Aventus',                      b: 'Creed',                    g: 'him', m: ['london', 'dubai', 'roma'] },
    { n: 'Oud Wood',                     b: 'Tom Ford',                 g: 'him', m: ['savage', 'blackorchid', 'dubai'] },
    { n: 'Ombré Nomade',                 b: 'Louis Vuitton',            g: 'him', m: ['savage', 'dubai', 'blackorchid'] },
    { n: 'Polo Blue',                    b: 'Ralph Lauren',             g: 'him', m: ['deep', 'roma', 'savage'] },
    { n: 'Black Orchid',                 b: 'Tom Ford',                 g: 'him', m: ['blackorchid', 'satin', 'london'] },
    { n: 'Y Eau de Parfum',              b: 'YSL',                      g: 'him', m: ['ultraself', 'aura', 'roma'] },
    { n: 'Le Male',                      b: 'Jean Paul Gaultier',       g: 'him', m: ['aura', 'caramale', 'satin'] },
    { n: 'Spicebomb',                    b: 'Viktor & Rolf',            g: 'him', m: ['london', 'savage', 'caramale'] },
    { n: 'Jazz Club',                    b: 'Maison Margiela',          g: 'him', m: ['london', 'caramale', 'dubai'] },
    { n: 'Phantom',                      b: 'Paco Rabanne',             g: 'him', m: ['roma', 'ultraself', 'bond'] },
    { n: 'The Most Wanted',              b: 'Azzaro',                   g: 'him', m: ['caramale', 'satin', 'dubai'] },
    { n: 'Gentleman',                    b: 'Givenchy',                 g: 'him', m: ['blackorchid', 'london', 'savage'] },
    { n: 'Wanted',                       b: 'Azzaro',                   g: 'him', m: ['aura', 'bond', 'ultraself'] },
    { n: 'Fahrenheit',                   b: 'Dior',                     g: 'him', m: ['dubai', 'london', 'savage'] },
    { n: 'Terre d’Hermès',               b: 'Hermès',                   g: 'him', m: ['roma', 'bond', 'ultraself'] },
    { n: 'La Nuit de l’Homme',           b: 'YSL',                      g: 'him', m: ['aura', 'satin', 'london'] },
    { n: 'Very Sexy',                    b: 'Victoria’s Secret Men',    g: 'him', m: ['caramale', 'aura', 'satin'] },
    { n: 'Invictus',                     b: 'Paco Rabanne',             g: 'him', m: ['deep', 'ultraself', 'roma'] },
    { n: 'Legend',                       b: 'Mont Blanc',               g: 'him', m: ['caramale', 'satin', 'aura'] },
    { n: 'Tobacco Vanille',              b: 'Tom Ford',                 g: 'him', m: ['satin', 'blackorchid', 'dubai'] },
    { n: 'Dior Homme Intense',          b: 'Dior',                     g: 'him', m: ['satin', 'london', 'aura'] },
    { n: 'Allure Homme Sport',          b: 'Chanel',                   g: 'him', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Eros Flame',                  b: 'Versace',                  g: 'him', m: ['aura', 'london', 'caramale'] },
    { n: 'Ultra Male',                  b: 'Jean Paul Gaultier',       g: 'him', m: ['caramale', 'satin', 'aura'] },
    { n: 'Luna Rossa Carbon',           b: 'Prada',                    g: 'him', m: ['roma', 'deep', 'ultraself'] },
    { n: 'Armani Code',                 b: 'Giorgio Armani',           g: 'him', m: ['aura', 'satin', 'london'] },
    { n: 'Acqua di Giò Profondo',       b: 'Giorgio Armani',           g: 'him', m: ['deep', 'roma', 'ultraself'] },
    { n: 'Green Irish Tweed',           b: 'Creed',                    g: 'him', m: ['bond', 'roma', 'ultraself'] },
    { n: 'Noir Extreme',                b: 'Tom Ford',                 g: 'him', m: ['london', 'satin', 'dubai'] },
    { n: 'Ombré Leather',               b: 'Tom Ford',                 g: 'him', m: ['savage', 'blackorchid', 'london'] },
    { n: 'Layton',                      b: 'Parfums de Marly',         g: 'him', m: ['aura', 'satin', 'london'] },
    { n: 'Herod',                       b: 'Parfums de Marly',         g: 'him', m: ['satin', 'caramale', 'london'] },
    { n: 'Oud for Greatness',           b: 'Initio',                   g: 'him', m: ['savage', 'dubai', 'blackorchid'] },
    { n: 'Khamrah',                     b: 'Lattafa',                  g: 'him', m: ['satin', 'caramale', 'dubai'] },
    { n: 'Asad',                        b: 'Lattafa',                  g: 'him', m: ['caramale', 'london', 'dubai'] },
    { n: 'Club de Nuit Intense Man',    b: 'Armaf',                    g: 'him', m: ['london', 'dubai', 'roma'] },
    { n: 'Nautica Voyage',              b: 'Nautica',                  g: 'him', m: ['deep', 'roma', 'bond'] },
    { n: 'Bad Boy',                     b: 'Carolina Herrera',         g: 'him', m: ['caramale', 'aura', 'satin'] },
    { n: 'The One',                     b: 'Dolce & Gabbana',          g: 'him', m: ['london', 'satin', 'caramale'] },
    { n: 'Hero',                        b: 'Burberry',                 g: 'him', m: ['roma', 'bond', 'savage'] },
    { n: 'MYSLF',                       b: 'YSL',                      g: 'him', m: ['ultraself', 'aura', 'roma'] },
    { n: 'Polo Red',                    b: 'Ralph Lauren',             g: 'him', m: ['dubai', 'london', 'caramale'] }
  ];

  /* Body-care pairing suggested on every match card, by family. */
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


  var byId = {};
  SCENTS.forEach(function (s) { byId[s.id] = s; });

  return {
    FAMS: FAMS,
    SCENTS: SCENTS,
    DUPES: DUPES,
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
    byProduct: byProduct,
    PAY: PAY,
    DEVICE_KEY: DEVICE_KEY,
    SUPABASE: SUPABASE,
    byId: byId
  };
}());
