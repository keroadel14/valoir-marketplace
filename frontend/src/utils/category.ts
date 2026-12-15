/**
 * The API has no product categories yet, so the storefront infers one from the product's title.
 * Keys match the shop's category tabs: jewelry, watches, fashion, leather, beauty, home.
 * "accessories" (used by the filter sidebar) groups watches, jewelry and leather goods.
 */
export type CategoryKey = 'jewelry' | 'watches' | 'fashion' | 'leather' | 'beauty' | 'home'

const RULES: [RegExp, CategoryKey][] = [
  [/watch|chronograph|chronometer|horolog/i, 'watches'],
  [/\bring\b|earring|necklace|pendant|bangle|bracelet|cufflink|diamond|pearl|signet|eternity|emerald/i, 'jewelry'],
  [/candle|incense|vase|lamp|sconce|chair|table|throw|blanket|duvet|pillow|bowl|decanter|bookend|sculptur|ceramic|rug|mirror/i, 'home'],
  [/perfume|parfum|cologne|serum|facial|lipstick|balm|scrub|mist|elixir|cream|cleanser|fragrance|oud|eau de/i, 'beauty'],
  [/\bbag\b|tote|briefcase|clutch|pouch|duffle|weekender|suitcase|crossbody|hobo|wallet|portfolio|satchel|leather/i, 'leather'],
  [/coat|jacket|dress|blazer|trouser|knit|sweater|shirt|shoe|boot|loafer|sneaker|sandal|stiletto|pump|cape|kaftan|vest|cardigan|silk|cashmere|linen|oxford|derby/i, 'fashion'],
]

export function categoryOf(title: string): CategoryKey | undefined {
  for (const [rx, key] of RULES) if (rx.test(title)) return key
  return undefined
}

export function matchesCategory(wanted: string | undefined, title: string): boolean {
  if (!wanted) return true
  const key = wanted.toLowerCase()
  const cat = categoryOf(title)
  if (key === 'accessories') return cat === 'watches' || cat === 'jewelry' || cat === 'leather'
  return cat === key
}

/** The categories offered in the UI, in display order. */
export const CATEGORY_KEYS: CategoryKey[] = ['fashion', 'leather', 'jewelry', 'watches', 'beauty', 'home']
export const CATEGORY_LABELS: Record<CategoryKey, { en: string; ar: string }> = {
  fashion: { en: 'Fashion', ar: 'الأزياء' },
  leather: { en: 'Leather Goods', ar: 'الجلود' },
  jewelry: { en: 'Jewelry', ar: 'المجوهرات' },
  watches: { en: 'Watches', ar: 'الساعات' },
  beauty: { en: 'Scent & Care', ar: 'عطور وعناية' },
  home: { en: 'Home & Living', ar: 'المنزل' },
}
