#!/usr/bin/env python3
"""Generates src/Valoir.Infrastructure/Identity/DemoCatalog.json: the large, realistic demo catalogue used by the
Development seeder (13 extra boutiques and ~560 products with natural titles, descriptions, sizes, colours and prices).

Run from the repository root:  python3 tools/generate_demo_catalog.py
The output is deterministic, so re-running it never changes the file unless this script changes.
All boutiques, brands and products are fictional.
"""
import itertools, json, os, random, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src', 'Valoir.Infrastructure', 'Identity', 'DemoCatalog.json')
rng = random.Random(2026)

BOUTIQUES = [  # email, owner, store, slug
    ('seller5@demo.valoir', 'Elena Marchetti', 'Aurelian House', 'aurelian-house'),
    ('seller6@demo.valoir', 'Karim Mansour', 'Vespera Atelier', 'vespera-atelier'),
    ('seller7@demo.valoir', 'Solène Dubois', 'Solène', 'solene'),
    ('seller8@demo.valoir', 'Rafael Costa', 'Cuir & Métier', 'cuir-et-metier'),
    ('seller9@demo.valoir', 'Giulia Ferrante', 'Ponte Calzature', 'ponte-calzature'),
    ('seller10@demo.valoir', 'Hassan Al-Farsi', 'Orfèvre Lumen', 'orfevre-lumen'),
    ('seller11@demo.valoir', 'Noor Haddad', 'Atelier Noor', 'atelier-noor'),
    ('seller12@demo.valoir', 'Ivan Petrov', 'Maison Lumen', 'maison-lumen'),
    ('seller13@demo.valoir', 'Mariam Saleh', 'Essence Noor', 'essence-noor'),
    ('seller14@demo.valoir', 'Tomás Rivera', 'Studio Harmonia', 'studio-harmonia'),
    ('seller15@demo.valoir', 'Lucia Romano', 'Casa Lunaria', 'casa-lunaria'),
    ('seller16@demo.valoir', 'Oliver Grant', 'Halcyon Works', 'halcyon-works'),
    ('seller17@demo.valoir', 'Yara Khoury', 'Noir Audio Lab', 'noir-audio-lab'),
]
EXISTING = ['maison-lumiere', 'atelier-noir', 'pearl-and-thread', 'casa-bellini']  # created by the base seeder

W = ['Wool', 'Cashmere', 'Camel-Hair', 'Merino', 'Alpaca', 'Herringbone', 'Double-Faced', 'Bouclé']
COLORS_FASHION = ['Camel', 'Black', 'Navy', 'Ivory', 'Charcoal', 'Olive', 'Burgundy', 'Sand', 'Slate']
CLOTHING_SIZES = ['XS', 'S', 'M', 'L', 'XL']

# type: dict(category, count, nouns, prefixes (list of list: modifiers joined in order), price range, sizes, colors, boutiques, features)
TYPES = {
 'coat': dict(cat='fashion', n=30, nouns=['Overcoat', 'Wrap Coat', 'Trench Coat', 'Cape', 'Peacoat', 'Duster Coat', 'Blazer', 'Tuxedo Jacket'],
              mods=[['Tailored', 'Double-Breasted', 'Belted', 'Oversized', 'Slim-Fit', 'Longline', 'Single-Breasted', 'Collarless'], W],
              price=(380, 2400), sizes=CLOTHING_SIZES, colors=COLORS_FASHION, shops=['aurelian-house', 'maison-lumiere', 'vespera-atelier'],
              feat=['Fully lined with a hidden inner pocket', 'Horn-effect buttons and a clean, structured shoulder', 'Cut to drape cleanly over knitwear', 'Finished with bound seams and a hand-stitched collar']),
 'dress': dict(cat='fashion', n=30, nouns=['Midi Dress', 'Evening Gown', 'Wrap Dress', 'Slip Dress', 'Shirt Dress', 'Kaftan'],
               mods=[['Pleated', 'Draped', 'Bias-Cut', 'Embroidered', 'Asymmetric', 'Ruched', 'Off-Shoulder', 'Belted'], ['Silk', 'Satin', 'Crepe', 'Chiffon', 'Linen', 'Velvet', 'Jacquard', 'Georgette']],
               price=(260, 1800), sizes=CLOTHING_SIZES, colors=['Black', 'Ivory', 'Emerald', 'Burgundy', 'Navy', 'Blush', 'Champagne', 'Midnight'],
               shops=['vespera-atelier', 'solene', 'aurelian-house'],
               feat=['A fluid line that moves with you', 'Concealed side zip and a fine rolled hem', 'Lightly weighted hem for a graceful fall', 'Lined in soft cotton voile']),
 'sweater': dict(cat='fashion', n=28, nouns=['Rollneck Sweater', 'Cardigan', 'Crewneck Knit', 'Polo Knit', 'Turtleneck', 'Knit Vest'],
                 mods=[['Chunky', 'Fine-Gauge', 'Relaxed', 'Cropped', 'Classic', 'Textured', 'Fisherman', 'Lightweight'], ['Cashmere', 'Merino', 'Mohair', 'Cotton', 'Alpaca', 'Wool-Silk', 'Cable-Knit', 'Ribbed']],
                 price=(120, 680), sizes=CLOTHING_SIZES, colors=['Oatmeal', 'Charcoal', 'Navy', 'Cream', 'Forest', 'Camel', 'Rust'],
                 shops=['solene', 'aurelian-house', 'pearl-and-thread'], feat=['Soft against the skin and naturally breathable', 'Ribbed cuffs and hem that keep their shape', 'Knitted in small runs for a dense, even hand']),
 'shirt': dict(cat='fashion', n=24, nouns=['Poplin Shirt', 'Oxford Shirt', 'Silk Blouse', 'Linen Shirt', 'Camp-Collar Shirt', 'Pleated Blouse'],
               mods=[['Relaxed', 'Classic', 'Tailored', 'Oversized', 'Slim', 'Fluid'], ['Egyptian Cotton', 'Silk', 'Linen', 'Brushed Cotton', 'Satin', 'Crisp']],
               price=(90, 420), sizes=CLOTHING_SIZES, colors=['White', 'Sky', 'Ecru', 'Black', 'Blush', 'Stripe'], shops=['aurelian-house', 'solene'],
               feat=['Mother-of-pearl style buttons and a clean placket', 'Curved hem that wears in or out', 'Pressed to keep a sharp collar']),
 'trousers': dict(cat='fashion', n=20, nouns=['Wide-Leg Trousers', 'Pleated Trousers', 'Tailored Trousers', 'Cigarette Trousers', 'Linen Trousers'],
                  mods=[['High-Waisted', 'Relaxed', 'Cropped', 'Straight', 'Slim'], ['Wool', 'Linen', 'Crepe', 'Gabardine', 'Cotton-Twill', 'Flannel']],
                  price=(110, 560), sizes=CLOTHING_SIZES, colors=['Black', 'Stone', 'Navy', 'Taupe', 'Charcoal', 'Olive'], shops=['aurelian-house', 'atelier-noir'],
                  feat=['Hidden hook closure and a clean waistband', 'Cut for a long, uninterrupted line', 'Pressed crease that holds all day']),
 'scarf': dict(cat='fashion', n=16, nouns=['Silk Scarf', 'Cashmere Stole', 'Wool Shawl', 'Printed Foulard'],
               mods=[['Hand-Rolled', 'Oversized', 'Floral', 'Geometric', 'Paisley', 'Striped', 'Tonal'], ['Twill', 'Gauze', 'Jacquard', 'Brushed', 'Lightweight']],
               price=(60, 380), sizes=[], colors=['Ivory', 'Sapphire', 'Terracotta', 'Sage', 'Rose', 'Ink'], shops=['solene', 'pearl-and-thread'],
               feat=['Hand-rolled edges', 'Wears as a scarf, headband or bag accent', 'Printed in a limited colourway']),
 'heel': dict(cat='shoes', n=14, nouns=['Stiletto Pump', 'Slingback Pump', 'Block-Heel Sandal', 'Kitten-Heel Pump', 'Ankle-Strap Sandal'],
              mods=[['Pointed-Toe', 'Square-Toe', 'Open-Toe', 'Classic'], ['Patent Leather', 'Satin', 'Suede', 'Nappa Leather', 'Metallic Leather']],
              price=(190, 880), sizes=['36', '37', '38', '39', '40', '41'], colors=['Black', 'Nude', 'Gold', 'Burgundy', 'Ivory'], shops=['ponte-calzature', 'cuir-et-metier'],
              feat=['Cushioned insole for long evenings', 'Leather lining and a stacked heel', 'Balanced heel height for steady steps']),
 'oxford': dict(cat='shoes', n=16, nouns=['Cap-Toe Oxford', 'Penny Loafer', 'Derby Shoe', 'Monk-Strap Shoe', 'Suede Loafer'],
                mods=[['Hand-Burnished', 'Goodyear-Welted', 'Classic', 'Slim', 'Polished'], ['Calfskin', 'Cordovan', 'Suede', 'Grained Leather']],
                price=(240, 960), sizes=['40', '41', '42', '43', '44', '45'], colors=['Black', 'Tan', 'Chestnut', 'Oxblood', 'Navy'], shops=['cuir-et-metier', 'ponte-calzature', 'casa-bellini'],
                feat=['Leather sole that can be resoled', 'Hand-finished edges', 'Breaks in softly with wear']),
 'sneaker': dict(cat='shoes', n=14, nouns=['Court Sneaker', 'Leather Sneaker', 'Suede Runner', 'Minimalist Sneaker'],
                 mods=[['Low-Top', 'Retro', 'Everyday', 'Clean'], ['Calfskin', 'Suede', 'Mesh and Suede', 'Nappa']],
                 price=(150, 520), sizes=['38', '39', '40', '41', '42', '43', '44'], colors=['White', 'Cream', 'Grey', 'Navy', 'Sand'], shops=['ponte-calzature', 'cuir-et-metier'],
                 feat=['Cushioned footbed', 'Vulcanised sole with a cupsole edge', 'Padded collar for all-day comfort']),
 'boot': dict(cat='shoes', n=14, nouns=['Chelsea Boot', 'Ankle Boot', 'Riding Boot', 'Combat Boot'],
              mods=[['Lug-Sole', 'Stacked-Heel', 'Classic', 'Slim'], ['Calfskin', 'Suede', 'Shearling-Lined', 'Waxed Leather']],
              price=(260, 1100), sizes=['37', '38', '39', '40', '41', '42', '43'], colors=['Black', 'Brown', 'Tan', 'Olive'], shops=['cuir-et-metier', 'ponte-calzature'],
              feat=['Elastic gusset and a pull tab', 'Resilient sole for wet pavements', 'Lined for warm winter days']),
 'tote': dict(cat='leather', n=22, nouns=['Structured Tote', 'Shopper Tote', 'Weekender Bag', 'Briefcase', 'Satchel', 'Bucket Bag'],
              mods=[['Everyday', 'Slouchy', 'Architectural', 'Compact', 'Roomy'], ['Calfskin', 'Saffiano Leather', 'Grained Leather', 'Lambskin', 'Suede']],
              price=(280, 2400), sizes=[], colors=['Black', 'Tan', 'Cognac', 'Bordeaux', 'Taupe', 'Cream', 'Forest'], shops=['cuir-et-metier', 'maison-lumiere', 'casa-bellini'],
              feat=['Fits a 13-inch laptop and daily essentials', 'Suede-lined interior with a zip pocket', 'Hand-stitched handles that soften with use']),
 'crossbody': dict(cat='leather', n=20, nouns=['Crossbody Bag', 'Camera Bag', 'Saddle Bag', 'Hobo Bag', 'Shoulder Bag'],
                   mods=[['Mini', 'Slim', 'Quilted', 'Woven', 'Foldover'], ['Calfskin', 'Leather', 'Lambskin', 'Suede', 'Pebbled Leather']],
                   price=(190, 1600), sizes=[], colors=['Black', 'Tan', 'Blush', 'Olive', 'Cream', 'Burgundy'], shops=['cuir-et-metier', 'atelier-noor', 'casa-bellini'],
                   feat=['Adjustable strap, wearable on the shoulder or across', 'Magnetic closure and an interior slip pocket', 'Light enough for a full day out']),
 'clutch': dict(cat='leather', n=14, nouns=['Envelope Clutch', 'Evening Clutch', 'Pouch', 'Minaudière'],
                mods=[['Beaded', 'Satin', 'Metallic', 'Embossed', 'Velvet'], ['Leather', 'Silk', 'Crystal', 'Snakeskin-Effect Leather']],
                price=(140, 980), sizes=[], colors=['Gold', 'Black', 'Silver', 'Champagne', 'Ruby'], shops=['cuir-et-metier', 'atelier-noor'],
                feat=['Holds a phone, cards and lipstick', 'Detachable chain strap', 'Soft lining protects your phone']),
 'suitcase': dict(cat='leather', n=8, nouns=['Cabin Suitcase', 'Travel Trunk'], mods=[['Hardshell', 'Lightweight', 'Ribbed', 'Classic'], ['Aluminium', 'Polycarbonate', 'Leather-Trimmed']],
                  price=(320, 1500), sizes=[], colors=['Champagne', 'Black', 'Silver', 'Sage'], shops=['cuir-et-metier'],
                  feat=['Four quiet spinner wheels', 'Fits most airline cabin limits', 'Integrated TSA-style lock']),
 'wallet': dict(cat='leather', n=12, nouns=['Leather Card Holder', 'Leather Bifold Wallet', 'Leather Passport Holder'], mods=[['Slim', 'Classic', 'Zip-Around', 'Compact'], ['Saffiano', 'Calfskin', 'Grained', 'Embossed']],
                 price=(60, 360), sizes=[], colors=['Black', 'Tan', 'Navy', 'Burgundy'], shops=['cuir-et-metier', 'casa-bellini'],
                 feat=['Six card slots and a bill compartment', 'Edge-painted by hand', 'Slim enough for a front pocket']),
 'ring': dict(cat='jewelry', n=22, nouns=['Solitaire Ring', 'Signet Ring', 'Eternity Band', 'Cocktail Ring', 'Stacking Ring'],
              mods=[['Classic', 'Art-Deco', 'Petite', 'Statement', 'Engraved'], ['18k Gold', 'Rose Gold', 'Platinum', 'Diamond', 'Emerald', 'Sapphire', 'Pearl', 'Onyx']],
              price=(180, 9500), sizes=['5', '6', '7', '8', '9'], colors=[], shops=['orfevre-lumen', 'atelier-noor', 'pearl-and-thread'],
              feat=['Hallmarked and set by hand', 'Comes in a signature jewellery box', 'Comfort-fit band for everyday wear']),
 'necklace': dict(cat='jewelry', n=18, nouns=['Pendant Necklace', 'Chain Necklace', 'Choker', 'Locket Necklace'],
                  mods=[['Delicate', 'Layered', 'Heirloom', 'Minimal', 'Vintage-Inspired'], ['18k Gold', 'Rose Gold', 'Pearl', 'Diamond', 'Sterling Silver', 'Emerald']],
                  price=(160, 6800), sizes=[], colors=[], shops=['orfevre-lumen', 'atelier-noor', 'pearl-and-thread'], feat=['Adjustable length with a secure clasp', 'Lightweight enough to wear every day', 'Polished by hand']),
 'earrings': dict(cat='jewelry', n=18, nouns=['Drop Earrings', 'Stud Earrings', 'Hoop Earrings', 'Chandelier Earrings'],
                  mods=[['Classic', 'Sculpted', 'Mini', 'Statement', 'Twisted'], ['18k Gold', 'Pearl', 'Diamond', 'Sapphire', 'Rose Gold', 'Emerald']],
                  price=(110, 5200), sizes=[], colors=[], shops=['orfevre-lumen', 'atelier-noor', 'pearl-and-thread'], feat=['Hypoallergenic posts', 'Secure butterfly backs', 'Delivered in a gift pouch']),
 'bracelet': dict(cat='jewelry', n=14, nouns=['Tennis Bracelet', 'Cuff Bracelet', 'Bangle', 'Charm Bracelet'],
                  mods=[['Slim', 'Wide', 'Hinged', 'Textured', 'Polished'], ['18k Gold', 'Rose Gold', 'Diamond', 'Sterling Silver']],
                  price=(140, 7400), sizes=['S', 'M', 'L'], colors=[], shops=['orfevre-lumen', 'atelier-noor'], feat=['Hidden safety clasp', 'Slides on and off comfortably', 'Polished to a mirror finish']),
 'watch': dict(cat='watches', n=40, nouns=['Chronograph Watch', 'Dress Watch', 'Automatic Watch', 'Moonphase Watch', 'Skeleton Watch', 'Diver Watch'],
               mods=[['Steel', 'Rose Gold', 'Two-Tone', 'Black Ceramic', 'Titanium', 'Gold-Plated', 'Leather-Strap', 'Mesh-Strap'], ['38mm', '40mm', '41mm', '42mm', '44mm']],
               price=(250, 7800), sizes=[], colors=['Silver', 'Gold', 'Black', 'Blue', 'Green'], shops=['orfevre-lumen', 'maison-lumen'],
               feat=['Sapphire-style scratch-resistant crystal', 'Water resistant to 50 metres', 'Luminous hands for low light']),
 'perfume': dict(cat='beauty', n=28, nouns=['Eau de Parfum', 'Extrait de Parfum', 'Eau de Toilette', 'Cologne'],
                 mods=[['Oud & Amber', 'Rose & Musk', 'Bergamot & Cedar', 'Jasmine & Vanilla', 'Sandalwood', 'Fig & Neroli', 'Saffron & Leather', 'Iris & Vetiver']],
                 price=(55, 420), sizes=['30 ml', '50 ml', '100 ml'], colors=[], shops=['essence-noor', 'solene'], feat=['Long-lasting, softly projecting', 'Refillable glass flacon', 'Layers well with a simple unscented body lotion']),
 'skincare': dict(cat='beauty', n=20, nouns=['Face Serum', 'Night Cream', 'Hydrating Mist', 'Facial Oil', 'Eye Cream', 'Cleansing Balm'],
                  mods=[['Vitamin C', 'Hyaluronic', 'Rose Water', 'Retinol', 'Ceramide', 'Peptide', 'Argan', 'Squalane']],
                  price=(28, 240), sizes=['30 ml', '50 ml'], colors=[], shops=['essence-noor', 'solene'], feat=['Fragrance-light formula', 'Absorbs without a sticky finish', 'Dermatologically minded and cruelty-free']),
 'lipstick': dict(cat='beauty', n=10, nouns=['Satin Lipstick', 'Velvet Lip Colour', 'Lip Balm'], mods=[['Rouge', 'Nude Rose', 'Berry', 'Coral', 'Mocha', 'Crimson']],
                  price=(22, 70), sizes=[], colors=[], shops=['essence-noor'], feat=['Comfortable, non-drying wear', 'Refillable gold-tone case']),
 'vase': dict(cat='home', n=12, nouns=['Ceramic Vase', 'Glass Vase', 'Terracotta Vase'], mods=[['Hand-Thrown', 'Fluted', 'Sculptural', 'Matte', 'Crackle-Glaze'], ['Ivory', 'Sage', 'Charcoal', 'Sand', 'Ink']],
              price=(45, 520), sizes=[], colors=[], shops=['studio-harmonia', 'casa-lunaria'], feat=['Watertight glazed interior', 'Each piece varies slightly', 'Sits beautifully with dried or fresh stems']),
 'lamp': dict(cat='home', n=12, nouns=['Table Lamp', 'Floor Lamp', 'Wall Sconce'], mods=[['Brass', 'Ceramic', 'Marble-Base', 'Linen-Shade', 'Arc'], ['Warm', 'Sculpted', 'Slim', 'Classic']],
              price=(110, 1400), sizes=[], colors=[], shops=['studio-harmonia', 'casa-lunaria', 'halcyon-works'], feat=['Warm, dimmable-ready light', 'Fabric cord with an inline switch', 'Works with standard E27 bulbs']),
 'candle': dict(cat='home', n=12, nouns=['Scented Candle', 'Soy Candle', 'Candle Set'], mods=[['Amber & Fig', 'Cedar & Sage', 'White Tea', 'Oud Noir', 'Sea Salt', 'Vanilla Bean', 'Black Pepper', 'Rose Garden']],
                price=(24, 160), sizes=[], colors=[], shops=['casa-lunaria', 'essence-noor'], feat=['Hand-poured soy wax', 'Cotton wick, 50-hour burn', 'Reusable ceramic vessel']),
 'blanket': dict(cat='home', n=12, nouns=['Wool Throw', 'Cashmere Blanket', 'Linen Duvet Cover', 'Velvet Cushion'], mods=[['Herringbone', 'Chunky', 'Fringed', 'Waffle', 'Tonal'], ['Ivory', 'Stone', 'Moss', 'Rust', 'Midnight']],
                price=(40, 620), sizes=[], colors=[], shops=['casa-lunaria', 'studio-harmonia'], feat=['Machine-washable on a gentle cycle', 'Woven for a soft, drapey feel', 'Finished edges that do not fray']),
 'chair': dict(cat='home', n=8, nouns=['Accent Chair', 'Dining Chair', 'Armchair'], mods=[['Bouclé', 'Velvet', 'Rattan', 'Leather', 'Linen'], ['Curved', 'Low-Slung', 'Cantilever', 'Wingback']],
               price=(290, 2400), sizes=[], colors=[], shops=['studio-harmonia', 'casa-lunaria'], feat=['Solid-wood frame', 'High-resilience foam seat', 'Felt feet protect floors']),
 'bowl': dict(cat='home', n=8, nouns=['Serving Bowl', 'Fruit Bowl', 'Decorative Bowl'], mods=[['Hammered', 'Glazed', 'Marble', 'Walnut', 'Brass'], ['Large', 'Shallow', 'Footed']],
              price=(35, 340), sizes=[], colors=[], shops=['studio-harmonia', 'casa-lunaria', 'halcyon-works'], feat=['Food-safe finish', 'Hand-finished rim', 'A centrepiece for any table']),
 'decanter': dict(cat='home', n=6, nouns=['Crystal Decanter', 'Whisky Glass Set'], mods=[['Cut', 'Etched', 'Mouth-Blown', 'Faceted'], ['Lead-Free', 'Clear', 'Smoked']],
                  price=(70, 560), sizes=[], colors=[], shops=['halcyon-works', 'studio-harmonia'], feat=['Heavy base for stable pouring', 'Hand-wash recommended', 'Gift-boxed']),
 'headphones': dict(cat='electronics', n=10, nouns=['Wireless Headphones', 'Over-Ear Headphones', 'Noise-Cancelling Earbuds'], mods=[['Studio', 'Reference', 'Portable', 'Pro', 'Analog'], ['Leather', 'Aluminium', 'Walnut', 'Matte']],
                    price=(120, 1200), sizes=[], colors=['Black', 'Silver', 'Gold', 'Slate'], shops=['noir-audio-lab', 'halcyon-works'], feat=['Up to 30 hours of playback', 'Memory-foam cushions', 'USB-C fast charging']),
 'speaker': dict(cat='electronics', n=8, nouns=['Bluetooth Speaker', 'Bookshelf Speaker'], mods=[['Compact', 'Room-Filling', 'Portable', 'Reference'], ['Walnut', 'Aluminium', 'Fabric-Wrapped']],
                 price=(90, 2200), sizes=[], colors=['Black', 'Silver', 'Walnut'], shops=['noir-audio-lab', 'halcyon-works'], feat=['Clear, balanced sound', 'Multi-room ready', 'Solid cabinet with minimal resonance']),
 'camera': dict(cat='electronics', n=6, nouns=['Mirrorless Camera', 'Instant Camera'], mods=[['Compact', 'Retro', 'Pro', 'Travel'], ['Leather-Wrapped', 'Silver', 'Black']],
                price=(180, 3200), sizes=[], colors=['Black', 'Silver'], shops=['noir-audio-lab'], feat=['Fast autofocus', 'Rechargeable battery', 'Includes a leather strap']),
 'racket': dict(cat='sports', n=6, nouns=['Tennis Racket', 'Padel Racket'], mods=[['Carbon', 'Control', 'Power', 'Pro-Stock'], ['Graphite', 'Matte', 'Gold-Trim']],
                price=(90, 480), sizes=[], colors=[], shops=['halcyon-works'], feat=['Vibration-dampening grip', 'Balanced for control', 'Supplied with a protective cover']),
 'yoga': dict(cat='sports', n=4, nouns=['Yoga Mat', 'Pilates Mat'], mods=[['Natural Rubber', 'Cork', 'Extra-Thick', 'Travel'], ['Sage', 'Sand', 'Charcoal']],
              price=(40, 190), sizes=[], colors=[], shops=['halcyon-works'], feat=['Non-slip surface', 'Easy to roll and carry', 'Plant-based materials']),
 'dumbbell': dict(cat='sports', n=6, nouns=['Cast-Iron Dumbbell Pair', 'Kettlebell'], mods=[['Matte-Black', 'Rubber-Coated', 'Hex', 'Chrome'], ['5 kg', '8 kg', '12 kg', '16 kg']],
                  price=(35, 260), sizes=[], colors=[], shops=['halcyon-works'], feat=['Knurled grip', 'Protects floors', 'Sold as a matched set']),
}

def kebab(s):
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', s.lower().replace('&', 'and').replace('é', 'e').replace('è', 'e').replace('ï', 'i'))).strip('-')

def money(lo, hi):
    v = rng.uniform(lo, hi) ** 1 if False else lo + (hi - lo) * (rng.random() ** 1.7)  # skew towards the lower end
    step = 5 if v < 1000 else 10
    return float(max(lo, round(v / step) * step))

def make_title(spec, used):
    combos = [list(c) for c in itertools.product(*spec['mods'], spec['nouns'])]
    rng.shuffle(combos)
    for c in combos:
        t = ' '.join(c)
        if t not in used:
            used.add(t); return t
    raise RuntimeError('ran out of unique titles')

def describe(spec, title, shop):
    tone = rng.choice(['Finished by hand', 'Made in small batches', 'Designed to last', 'Quietly luxurious', 'A modern classic'])
    feat = rng.choice(spec['feat'])
    close = rng.choice(['Arrives gift-wrapped.', 'A piece you will reach for again and again.', 'Easy to style and easy to love.', 'Made to be worn, used and kept.', 'Pairs well with everything in your wardrobe.' if spec['cat'] in ('fashion', 'shoes', 'leather', 'jewelry', 'watches') else 'Brings calm and character to any space.'])
    return f'{title}. {tone}. {feat}. {close}'

products, used, slugs = [], set(), set()
for ty, spec in TYPES.items():
    for i in range(spec['n']):
        title = make_title(spec, used)
        shop = spec['shops'][i % len(spec['shops'])]
        slug = kebab(title)
        if slug in slugs: slug = f'{slug}-{i + 2}'
        slugs.add(slug)
        colors = rng.sample(spec['colors'], k=min(len(spec['colors']), rng.choice([1, 2, 2, 3]))) if spec['colors'] else []
        products.append(dict(slug=slug, title=title, description=describe(spec, title, shop), type=ty, category=spec['cat'], boutique=shop,
                             price=money(*spec['price']), sizes=spec['sizes'] if spec['sizes'] else [], colors=colors, featured=(i % 9 == 4)))
rng.shuffle(products)

boutiques = [dict(email=e, owner=o, store=s, slug=sl) for e, o, s, sl in BOUTIQUES]
doc = dict(boutiques=boutiques, existingBoutiques=EXISTING, products=products)
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(doc, f, ensure_ascii=False, indent=1)
by = {}
for p in products: by[p['category']] = by.get(p['category'], 0) + 1
print(len(boutiques), 'boutiques,', len(products), 'products', by, os.path.getsize(OUT) // 1024, 'KB')
