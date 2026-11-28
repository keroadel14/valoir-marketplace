import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { 
  Sparkles, 
  Search, 
  MapPin, 
  Star, 
  ShoppingBag, 
  ShieldCheck, 
  ArrowRight,
  Compass,
  ArrowUpRight
} from 'lucide-react'

interface CuratedBoutique {
  id: string
  name: string
  slug: string
  origin: string
  category: 'Fashion' | 'Jewelry' | 'Home' | 'Accessories'
  tagline: string
  description: string
  rating: number
  reviewsCount: number
  verified: boolean
  featuredPieces: number
  established: string
  accentColor: string
}

const CURATED_BOUTIQUES: CuratedBoutique[] = [
  {
    id: 'b1',
    name: 'Maison Lumen',
    slug: 'maison-lumen',
    origin: 'Paris, France',
    category: 'Fashion',
    tagline: 'Haute Couture & Tailored Silks',
    description: 'Specializing in archival silhouettes, structured wools, and organic mulberry silk evening pieces crafted in our Parisian atelier.',
    rating: 4.9,
    reviewsCount: 128,
    verified: true,
    featuredPieces: 24,
    established: '2019',
    accentColor: 'from-[#2c2724] to-[#1a1715]',
  },
  {
    id: 'b2',
    name: 'Atelier Noor',
    slug: 'atelier-noor',
    origin: 'Cairo & Milan',
    category: 'Jewelry',
    tagline: 'High Jewelry & Ethically Sourced Gems',
    description: 'Combining timeless Mediterranean heritage with modern Italian precision. Hand-set emeralds, south-sea pearls, and 18k reclaimed gold.',
    rating: 5.0,
    reviewsCount: 94,
    verified: true,
    featuredPieces: 18,
    established: '2021',
    accentColor: 'from-[#1e2a22] to-[#121c15]',
  },
  {
    id: 'b3',
    name: 'Studio Harmonia',
    slug: 'studio-harmonia',
    origin: 'Kyoto & Zurich',
    category: 'Home',
    tagline: 'Minimalist Ceramics & Living Sculptures',
    description: 'Architectural stoneware, hand-thrown porcelain vases, and cast bronze home objects influenced by wabi-sabi philosophy.',
    rating: 4.8,
    reviewsCount: 67,
    verified: true,
    featuredPieces: 15,
    established: '2020',
    accentColor: 'from-[#29221f] to-[#181412]',
  },
  {
    id: 'b4',
    name: 'Cuir & Métier',
    slug: 'cuir-et-metier',
    origin: 'Florence, Italy',
    category: 'Accessories',
    tagline: 'Artisanal Vegetable-Tanned Leatherware',
    description: 'Saddle-stitched travel bags, structured briefcases, and bespoke leather goods made exclusively from Tuscan certified tanneries.',
    rating: 4.9,
    reviewsCount: 82,
    verified: true,
    featuredPieces: 12,
    established: '2018',
    accentColor: 'from-[#2b201a] to-[#18110d]',
  },
  {
    id: 'b5',
    name: 'Solis Horology',
    slug: 'solis-horology',
    origin: 'Geneva, Switzerland',
    category: 'Jewelry',
    tagline: 'Independent Watchmaking & Complications',
    description: 'Micro-rotor movements, guilloché dials, and limited production timepieces assembled by master horologists.',
    rating: 4.95,
    reviewsCount: 43,
    verified: true,
    featuredPieces: 8,
    established: '2022',
    accentColor: 'from-[#1e232e] to-[#11141c]',
  },
  {
    id: 'b6',
    name: 'Élixir Botanica',
    slug: 'elixir-botanica',
    origin: 'Grasse, France',
    category: 'Home',
    tagline: 'Niche Extrait de Parfum & Scented Vessels',
    description: 'Rare botanicals distilled using centuries-old enfleurage techniques, poured into hand-blown smoked crystal vessels.',
    rating: 4.85,
    reviewsCount: 56,
    verified: true,
    featuredPieces: 14,
    established: '2021',
    accentColor: 'from-[#281e26] to-[#191017]',
  },
]

export function SellersPage() {
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('All')

  const categories = ['All', 'Fashion', 'Jewelry', 'Home', 'Accessories']

  const filteredBoutiques = useMemo(() => {
    return CURATED_BOUTIQUES.filter((b: CuratedBoutique) => {
      const matchesSearch = 
        b.name.toLowerCase().includes(search.toLowerCase()) ||
        b.tagline.toLowerCase().includes(search.toLowerCase()) ||
        b.origin.toLowerCase().includes(search.toLowerCase()) ||
        b.description.toLowerCase().includes(search.toLowerCase())
      
      const matchesCategory = selectedCategory === 'All' || b.category === selectedCategory

      return matchesSearch && matchesCategory
    })
  }, [search, selectedCategory])

  return (
    <div className="min-h-screen pb-20">
      {/* Hero Header */}
      <div className="relative border-b border-[var(--border)] bg-gradient-to-b from-stone-900 via-stone-950 to-stone-900 py-16 text-stone-100">
        <div className="container-lux relative z-10 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full border border-champagne/30 bg-champagne/10 px-4 py-1 text-xs uppercase tracking-widest text-champagne mb-4">
            <Sparkles className="h-3.5 w-3.5" />
            Curated Independent Maisons
          </div>
          <h1 className="font-display text-4xl md:text-5xl tracking-tight text-ivory">
            {t.nav.sellers}
          </h1>
          <p className="mt-4 text-base text-stone-400 font-serif leading-relaxed">
            Discover the independent artisans, master jewelers, and atelier houses defining modern craft. Each boutique is vetted for exceptional provenance and craftsmanship.
          </p>

          {/* Search & Categories Bar */}
          <div className="mt-8 flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
                placeholder="Search by maison name, craft, or city..."
                className="w-full rounded-md border border-stone-800 bg-stone-900/90 pl-10 pr-4 py-2.5 text-sm text-stone-100 placeholder-stone-500 focus:border-champagne focus:outline-none focus:ring-1 focus:ring-champagne transition-colors"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    selectedCategory === cat
                      ? 'bg-champagne text-charcoal shadow-sm'
                      : 'bg-stone-900 text-stone-400 hover:text-stone-200 border border-stone-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Boutiques Directory Grid */}
      <div className="container-lux mt-12">
        {filteredBoutiques.length === 0 ? (
          <div className="card text-center py-16 px-4 max-w-md mx-auto">
            <Compass className="h-10 w-10 text-[var(--muted)] mx-auto mb-3" />
            <h3 className="font-display text-lg">No boutiques found</h3>
            <p className="text-xs text-[var(--muted)] mt-1">
              Try adjusting your search query or switching categories.
            </p>
            <button
              onClick={() => { setSearch(''); setSelectedCategory('All') }}
              className="mt-4 text-xs text-champagne hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredBoutiques.map((b: CuratedBoutique) => (
              <div
                key={b.id}
                className="card group flex flex-col justify-between overflow-hidden border border-[var(--border)] transition-all duration-300 hover:border-champagne/60 hover:shadow-lg"
              >
                <div>
                  <div className={`h-28 bg-gradient-to-r ${b.accentColor} p-4 flex justify-between items-start text-stone-100 relative`}>
                    <span className="rounded bg-black/40 px-2 py-0.5 text-[10px] font-mono tracking-wider backdrop-blur-sm uppercase">
                      Est. {b.established}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-black/40 px-2 py-0.5 text-[10px] font-medium backdrop-blur-sm text-champagne">
                      <Star className="h-3 w-3 fill-champagne text-champagne" />
                      {b.rating.toFixed(1)} ({b.reviewsCount})
                    </span>
                  </div>

                  <div className="p-6">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h2 className="font-display text-xl tracking-tight text-[var(--text)] group-hover:text-champagne transition-colors">
                          {b.name}
                        </h2>
                        {b.verified && (
                          <span title="Vetted Atelier" className="inline-flex items-center">
                            <ShieldCheck className="h-4 w-4 text-champagne flex-shrink-0" />
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--muted)] flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3" />
                        {b.origin} · {b.category}
                      </p>
                    </div>

                    <p className="mt-3 font-serif text-sm font-medium text-[var(--text)]">
                      {b.tagline}
                    </p>

                    <p className="mt-2 text-xs leading-relaxed text-[var(--muted)] line-clamp-3">
                      {b.description}
                    </p>
                  </div>
                </div>

                <div className="border-t border-[var(--border)] bg-[var(--surface)]/50 px-6 py-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                    <ShoppingBag className="h-3.5 w-3.5 text-champagne" />
                    <span>{b.featuredPieces} pieces available</span>
                  </div>
                  <Link
                    to={`/shop?seller=${encodeURIComponent(b.slug)}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-champagne hover:gap-1.5 transition-all"
                  >
                    Explore Atelier
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Call-to-action for Artisans */}
        <div className="mt-16 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center max-w-2xl mx-auto shadow-sm">
          <h3 className="font-display text-2xl">Are you an independent maison or artisan?</h3>
          <p className="mt-2 text-xs text-[var(--muted)] leading-relaxed">
            Apply to join our vetted global collective. Enjoy low platform commissions, escrow-backed international payouts, and a dedicated clientele.
          </p>
          <div className="mt-5">
            <Link
              to="/register/seller"
              className="inline-flex items-center gap-2 rounded-md bg-champagne px-5 py-2.5 text-xs font-semibold text-charcoal hover:bg-champagne/90 transition-colors shadow-sm"
            >
              Open a Boutique on VALOIR
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

export function CategoriesPage() {
  const { t } = useI18n()

  const curatedCategories = [
    {
      title: 'Fashion & Haute Couture',
      categoryQuery: 'Fashion',
      description: 'Structured wool overcoats, archival silks, and hand-draped eveningwear from Parisian and Milanese ateliers.',
      itemCount: '142 pieces',
      imageGradient: 'from-stone-900 to-amber-950/40',
      tag: 'Couture',
    },
    {
      title: 'Fine Jewelry & Watches',
      categoryQuery: 'Jewelry',
      description: 'Natural emeralds, south-sea pearls, 18k recycled gold, and limited-run complications by independent horologists.',
      itemCount: '86 pieces',
      imageGradient: 'from-emerald-950/60 to-stone-900',
      tag: 'High Craft',
    },
    {
      title: 'Artisanal Home & Objects',
      categoryQuery: 'Home',
      description: 'Hand-thrown stoneware, architectural vases, and bronze decor created with intentional restraint.',
      itemCount: '64 pieces',
      imageGradient: 'from-amber-950/50 to-stone-900',
      tag: 'Living Art',
    },
    {
      title: 'Leatherware & Accessories',
      categoryQuery: 'Accessories',
      description: 'Vegetable-tanned Tuscan travel luggage, hand-stitched card cases, and silk scarves printed by heritage houses.',
      itemCount: '98 pieces',
      imageGradient: 'from-orange-950/50 to-stone-900',
      tag: 'Handcrafted',
    },
  ]

  return (
    <div className="container-lux py-14">
      <div className="mb-10 text-center max-w-xl mx-auto">
        <h1 className="font-display text-4xl md:text-5xl">{t.nav.categories}</h1>
        <p className="mt-3 text-sm text-[var(--muted)] font-serif">
          Browse through carefully curated disciplines of modern luxury and heritage craft.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {curatedCategories.map((c) => (
          <Link
            key={c.categoryQuery}
            to={`/shop?category=${encodeURIComponent(c.categoryQuery)}`}
            className={`card group relative flex min-h-[220px] flex-col justify-between overflow-hidden border border-[var(--border)] bg-gradient-to-br ${c.imageGradient} p-8 transition-all hover:border-champagne hover:scale-[1.01]`}
          >
            <div className="flex justify-between items-start">
              <span className="rounded bg-black/50 px-2.5 py-1 text-[11px] font-mono uppercase tracking-wider text-champagne backdrop-blur-sm">
                {c.tag}
              </span>
              <span className="text-xs text-stone-300 font-mono">
                {c.itemCount}
              </span>
            </div>

            <div className="mt-8">
              <h2 className="font-display text-2xl text-stone-100 group-hover:text-champagne transition-colors flex items-center justify-between">
                {c.title}
                <ArrowRight className="h-5 w-5 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all text-champagne" />
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-stone-300/80 font-serif">
                {c.description}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

export function BrandsPage() {
  const { t } = useI18n()

  const brandsList = [
    {
      name: 'Maison Lumen',
      craft: 'Haute Couture Silks & Structured Tailoring',
      location: 'Paris, France',
      pieces: 24,
    },
    {
      name: 'Atelier Noor',
      craft: 'High Jewelry & Ethically Sourced Gemstones',
      location: 'Cairo & Milan',
      pieces: 18,
    },
    {
      name: 'Studio Harmonia',
      craft: 'Minimalist Stoneware & Architectural Ceramics',
      location: 'Kyoto & Zurich',
      pieces: 15,
    },
    {
      name: 'Cuir & Métier',
      craft: 'Hand-Stitched Tuscan Leather Goods',
      location: 'Florence, Italy',
      pieces: 12,
    },
  ]

  return (
    <div className="container-lux py-14">
      <div className="mb-10 text-center max-w-xl mx-auto">
        <h1 className="font-display text-4xl md:text-5xl">{t.nav.brands}</h1>
        <p className="mt-3 text-sm text-[var(--muted)] font-serif">
          The accredited independent labels and design studios collaborating with VALOIR.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {brandsList.map((b) => (
          <Link
            key={b.name}
            to={`/shop?brand=${encodeURIComponent(b.name)}`}
            className="card group flex flex-col justify-between p-8 border border-[var(--border)] transition-all hover:border-champagne hover:shadow-md"
          >
            <div>
              <div className="flex justify-between items-center text-xs text-[var(--muted)]">
                <span>{b.location}</span>
                <span className="font-mono text-[11px]">{b.pieces} items</span>
              </div>
              <h2 className="mt-4 font-display text-2xl text-[var(--text)] group-hover:text-champagne transition-colors">
                {b.name}
              </h2>
              <p className="mt-2 text-xs text-[var(--muted)] font-serif">
                {b.craft}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs font-semibold text-champagne">
              <span>View Collection</span>
              <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

export function NotFoundPage() {
  return (
    <div className="container-lux flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="font-mono text-xs uppercase tracking-widest text-champagne">
        Error 404
      </span>
      <h1 className="mt-2 font-display text-6xl tracking-tight">Piece Not Found</h1>
      <p className="mt-4 max-w-md text-sm text-[var(--muted)] font-serif leading-relaxed">
        The luxury piece, atelier, or editorial record you requested cannot be located or has moved to an archival collection.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <Link
          to="/"
          className="rounded-md bg-charcoal px-6 py-2.5 text-xs font-semibold text-ivory hover:bg-stone-800 dark:bg-champagne dark:text-charcoal transition-colors"
        >
          Return to Home
        </Link>
        <Link
          to="/shop"
          className="rounded-md border border-[var(--border)] px-6 py-2.5 text-xs font-semibold text-[var(--text)] hover:border-champagne transition-colors"
        >
          Explore the Catalog
        </Link>
      </div>
    </div>
  )
}
