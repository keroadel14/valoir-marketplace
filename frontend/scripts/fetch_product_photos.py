#!/usr/bin/env python3
"""Downloads REAL product photos for the demo catalogue from Pexels (free, requires a free API key).

  1. Get a key at https://www.pexels.com/api/  (instant, free)
  2. pip install pillow            (optional but recommended: crops each photo to a square)
  3. From the frontend folder:
       Windows PowerShell:  $env:PEXELS_API_KEY="your-key"; python scripts/fetch_product_photos.py
       macOS / Linux:       PEXELS_API_KEY=your-key python3 scripts/fetch_product_photos.py

What it does
  * Reads the 120 legacy demo products (src/utils/productImages.ts) and the ~560 generated ones
    (../src/Valoir.Infrastructure/Identity/DemoCatalog.json).
  * For every kind of product (coat, handbag, ring, watch ...) searches Pexels once and gives each product its own photo.
  * Saves public/images/products/<slug>.jpg (legacy items: pNNN.jpg), CREDITS.md (photographer attribution) and
    photos.json (the list of slugs that have a photo; the site only asks for photos listed there).
  * Safe to re-run: existing photos are kept. Use --force to replace them.

Your own photos work too: drop <slug>.jpg files into public/images/products/ and run:  python3 scripts/fetch_product_photos.py --manifest-only

Pexels photos are free to use under the Pexels licence (https://www.pexels.com/license/); attribution is appreciated and CREDITS.md provides it.
"""
import argparse, io, json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'images', 'products')
CATALOG = os.path.abspath(os.path.join(ROOT, '..', 'src', 'Valoir.Infrastructure', 'Identity', 'DemoCatalog.json'))
LEGACY_TS = os.path.join(ROOT, 'src', 'utils', 'productImages.ts')

# What to search for, per product kind. Kinds come from DemoCatalog.json ("type") and from generate_product_art.py templates.
QUERIES = {
    'coat': 'wool coat fashion', 'dress': 'elegant dress fashion', 'sweater': 'knit sweater', 'shirt': 'white shirt fashion', 'trousers': 'tailored trousers',
    'scarf': 'silk scarf', 'heel': 'high heels shoes', 'oxford': 'leather loafers shoes', 'sneaker': 'white leather sneakers', 'boot': 'leather boots',
    'tote': 'leather tote bag', 'crossbody': 'leather crossbody bag', 'clutch': 'evening clutch bag', 'suitcase': 'luxury suitcase', 'wallet': 'leather wallet',
    'ring': 'diamond ring jewelry', 'necklace': 'gold necklace jewelry', 'earrings': 'earrings jewelry', 'bracelet': 'gold bracelet jewelry', 'bangle': 'gold bangle',
    'watch': 'luxury wristwatch', 'perfume': 'perfume bottle', 'skincare': 'skincare serum bottle', 'lipstick': 'lipstick', 'bottle': 'perfume bottle', 'tube': 'lipstick', 'jar': 'face cream jar',
    'vase': 'ceramic vase', 'lamp': 'table lamp interior', 'candle': 'scented candle', 'blanket': 'wool throw blanket', 'pillow': 'velvet cushion', 'chair': 'accent chair',
    'bowl': 'ceramic bowl', 'decanter': 'crystal decanter', 'bookends': 'marble bookends', 'burner': 'incense burner', 'headphones': 'headphones', 'speaker': 'bluetooth speaker',
    'camera': 'camera', 'device': 'laptop minimal desk', 'keyboard': 'keyboard', 'turntable': 'turntable record player', 'stand': 'headphone stand', 'brewer': 'coffee dripper',
    'purifier': 'air purifier', 'guitar': 'acoustic guitar', 'charger': 'wireless charger', 'powerbank': 'power bank', 'racket': 'tennis racket', 'yoga': 'yoga mat',
    'dumbbell': 'dumbbells', 'mat': 'yoga mat', 'gloves': 'leather gloves', 'golfbag': 'golf bag', 'cufflinks': 'cufflinks', 'signet': 'gold signet ring', 'band': 'wedding band ring', 'pendant': 'pendant necklace',
}


def load_items():
    """[(key, title, kind)] for legacy (pNNN) and generated (slug) products."""
    items = []
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    try:
        from generate_product_art import pick_template  # same title -> kind rules as the illustrations
    except Exception:  # pragma: no cover
        pick_template = lambda cat, title: cat
    if os.path.exists(LEGACY_TS):
        src = open(LEGACY_TS, encoding='utf-8').read()
        for sid, cat, title in re.findall(r"\{ id: (\d+), category: '(\w+)', brand: '(?:[^'\\]|\\.)*', title: '((?:[^'\\]|\\.)*)'", src):
            title = title.replace("\\'", "'")
            items.append((f'p{int(sid):03d}', title, pick_template(cat, title)))
    if os.path.exists(CATALOG):
        for p in json.load(open(CATALOG, encoding='utf-8'))['products']:
            items.append((p['slug'], p['title'], p['type']))
    return items


def plan(items, existing):
    """Group the items that still need a photo by search query."""
    groups = {}
    for key, title, kind in items:
        if key in existing:
            continue
        groups.setdefault(QUERIES.get(kind, kind), []).append((key, title))
    return groups


def api_search(query, key, page=1, per_page=80):
    url = 'https://api.pexels.com/v1/search?' + urllib.parse.urlencode({'query': query, 'per_page': per_page, 'page': page, 'orientation': 'square'})
    req = urllib.request.Request(url, headers={'Authorization': key, 'User-Agent': 'valoir-demo-photos'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r).get('photos', [])


def download(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'valoir-demo-photos'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def save_square(data, path, size=720):
    try:
        from PIL import Image
    except ImportError:
        open(path, 'wb').write(data)  # no Pillow: keep the original, CSS crops it
        return
    im = Image.open(io.BytesIO(data)).convert('RGB')
    w, h = im.size
    s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((size, size), Image.LANCZOS)
    im.save(path, 'JPEG', quality=82, optimize=True, progressive=True)


def write_manifest():
    slugs = sorted(f[:-4] for f in os.listdir(OUT) if f.lower().endswith('.jpg'))
    json.dump(slugs, open(os.path.join(OUT, 'photos.json'), 'w', encoding='utf-8'))
    return len(slugs)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--force', action='store_true', help='replace photos that already exist')
    ap.add_argument('--limit', type=int, default=0, help='stop after this many new photos (for a quick test)')
    ap.add_argument('--dry-run', action='store_true', help='show what would be searched, download nothing')
    ap.add_argument('--manifest-only', action='store_true', help='only rebuild photos.json from the .jpg files already in the folder')
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)

    if a.manifest_only:
        print(f'photos.json: {write_manifest()} photos')
        return 0

    items = load_items()
    existing = set() if a.force else {f[:-4] for f in os.listdir(OUT) if f.lower().endswith('.jpg')}
    groups = plan(items, existing)
    todo = sum(len(v) for v in groups.values())
    print(f'{len(items)} products, {todo} need a photo, {len(groups)} searches')
    if a.dry_run:
        for q, its in sorted(groups.items(), key=lambda x: -len(x[1])):
            print(f'  {len(its):3d} x "{q}"')
        return 0

    key = os.environ.get('PEXELS_API_KEY', '').strip()
    if not key:
        print('Set PEXELS_API_KEY first (free: https://www.pexels.com/api/).', file=sys.stderr)
        return 2

    credits_path = os.path.join(OUT, 'CREDITS.md')
    credits = open(credits_path, encoding='utf-8').read().splitlines() if os.path.exists(credits_path) else ['# Photo credits', '', 'Photos from [Pexels](https://www.pexels.com) under the [Pexels licence](https://www.pexels.com/license/).', '']
    used, done = set(), 0
    for query, its in sorted(groups.items(), key=lambda x: -len(x[1])):
        photos = []
        for page in (1, 2):
            if len(photos) >= len(its) + 10:
                break
            try:
                photos += api_search(query, key, page)
            except Exception as e:  # network / rate limit
                print(f'  ! search "{query}" page {page} failed: {e}')
                break
            time.sleep(0.4)
        fresh = [p for p in photos if p['id'] not in used]
        for (slug, title), photo in zip(its, fresh):
            try:
                save_square(download(photo['src'].get('large') or photo['src']['original']), os.path.join(OUT, slug + '.jpg'))
            except Exception as e:
                print(f'  ! {slug}: {e}')
                continue
            used.add(photo['id'])
            credits.append(f"- `{slug}.jpg`: {photo.get('photographer', 'Unknown')} on Pexels ({photo.get('url', '')})")
            done += 1
            if a.limit and done >= a.limit:
                break
        print(f'  "{query}": {min(len(its), len(fresh))}/{len(its)}')
        if a.limit and done >= a.limit:
            break
    open(credits_path, 'w', encoding='utf-8').write('\n'.join(credits) + '\n')
    print(f'Downloaded {done} photos. photos.json now lists {write_manifest()} photos.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
