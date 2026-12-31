import { DemoDataBanner } from '@/components/ui/DemoDataBanner'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { colorsOf, sizesOf, defaultVariant, findVariant, inStock, variantLabel } from '@/utils/variants'
import { Check, ChevronDown, Heart, Minus, Plus, RotateCcw, Share2, ShieldCheck, ShoppingBag, Truck, Zap } from 'lucide-react'
import { useI18n } from '@/i18n'
import { catalogApi } from '@/api/catalog'
import { useCart } from '@/stores/cart'
import { useWishlist } from '@/stores/wishlist'
import { Skeleton } from '@/components/dashboard/ui'
import { ProductCard } from '@/components/product/ProductCard'
import { ProductImage } from '@/components/product/ProductImage'
import { getProductDisplay } from '@/utils/productImages'

function Accordion({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div className="border-b py-4" style={{ borderColor: 'var(--border)' }}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between text-start text-sm font-bold">
        <span>{title}</span>
        <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} style={{ color: 'var(--accent)' }} />
      </button>
      {open && <div className="mt-3 space-y-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{children}</div>}
    </div>
  )
}

export function ProductPage() {
  const { slug = '' } = useParams()
  const { t, lang } = useI18n()
  const [qty, setQty] = useState(1)
  const [pickedColor, setPickedColor] = useState<string | null>(null)
  const [pickedSize, setPickedSize] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'desc' | 'shipping' | null>(null)
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)

  const add = useCart((s) => s.add)
  const { toggle, has } = useWishlist()

  const { data, isLoading } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => catalogApi.getBySlug(slug),
  })

  // Related pieces come from the real catalogue (never hardcoded).
  const related = useQuery({
    queryKey: ['related', slug],
    queryFn: () => catalogApi.list({ sort: 'featured', pageSize: 5 }),
    enabled: !!data,
  })

  if (isLoading) {
    return (
      <div className="container-lux grid gap-10 py-12 lg:grid-cols-2">
        <Skeleton className="aspect-square w-full !rounded-3xl" />
        <div className="space-y-4"><Skeleton className="h-4 w-32" /><Skeleton className="h-10 w-3/4" /><Skeleton className="h-8 w-40" /><Skeleton className="h-24 w-full" /></div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="container-lux py-24 text-center">
        <p className="font-display text-3xl">{t.shop.noResults}</p>
        <Link to="/shop" className="btn-gold mt-6 px-6 py-2.5">{t.common.back}</Link>
      </div>
    )
  }

  const display = getProductDisplay({
    id: data.id,
    slug: data.slug,
    title: data.title,
    brand: data.brand,
    description: data.description,
  })

  // Options come from the product's real variants; the purchasable SKU is the exact colour+size match.
  const variants = data.variants ?? []
  const colors = colorsOf(variants)
  const sizes = sizesOf(variants)
  const fallback = defaultVariant(variants)
  const selectedColor = pickedColor ?? fallback?.colorName ?? null
  const sizeDefault = (defaultVariant(variants.filter((v) => (v.colorName ?? null) === selectedColor)) ?? fallback)?.size ?? null
  const selectedSize = pickedSize ?? sizeDefault
  const variant = variants.length ? findVariant(variants, selectedColor, selectedSize) : undefined
  const unavailable = variants.length > 0 && (!variant || !inStock(variant))
  const unitPrice = variant?.priceOverride ?? data.basePrice
  const maxQty = variant ? Math.max(1, Math.min(10, variant.availableQuantity)) : 10
  const colorAvailable = (c: string) => variants.some((v) => v.colorName === c && inStock(v))
  const sizeAvailable = (sz: string) =>
    variants.some((v) => v.size === sz && (v.colorName ?? null) === selectedColor && inStock(v))

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const chip = (on: boolean) => `rounded-full border px-4 py-2 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:line-through disabled:opacity-40 ${on ? 'border-[color:var(--gold)] bg-[var(--accent-soft)] text-[color:var(--accent-strong)]' : 'hover:border-[color:var(--gold)]'}`
  const addToCart = () =>
    add({
      productId: data.id,
      title: variant ? `${display.title} — ${variantLabel(variant)}`.replace(/ — $/, '') : display.title,
      price: unitPrice,
      quantity: Math.min(qty, maxQty),
      boutiqueId: data.boutiqueId,
      variantId: variant?.id ?? (variants.length === 0 ? data.variantId : undefined),
    })
  const others = (related.data?.items ?? []).filter((p) => p.id !== data.id).slice(0, 4)
  const ar = lang === 'ar'

  return (
    <div>
      {data.isDemo && <DemoDataBanner />}
      <div className="container-lux py-8 lg:py-12">
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
          <Link to="/" className="hover:underline">{t.nav.home}</Link><span>›</span>
          <Link to="/shop" className="hover:underline">{t.shop.title}</Link><span>›</span>
          <span className="truncate font-semibold" style={{ color: 'var(--text)' }}>{display.title}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
          <div className="card relative overflow-hidden !rounded-3xl">
            <ProductImage src={display.photoUrl} fallback={display.imageUrl} alt={display.title} className="aspect-square w-full object-cover" />
          </div>

          <div className="min-w-0">
            <p className="eyebrow">{display.brand || 'VALOIR'}</p>
            <h1 className="mt-2 font-display text-3xl font-semibold leading-tight md:text-4xl">{display.title}</h1>
            <p className="mt-4 text-3xl font-bold" style={{ color: 'var(--accent-strong)' }}>
              ${unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </p>
            {display.description && <p className="mt-4 max-w-xl text-[15px] leading-relaxed" style={{ color: 'var(--muted)' }}>{display.description}</p>}

            {/* Colour (real variants only) */}
            {colors.length > 0 && (
              <div className="mt-7">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em]">{ar ? 'اللون' : 'Color'}: <span className="font-medium normal-case tracking-normal" style={{ color: 'var(--muted)' }}>{selectedColor}</span></p>
                <div className="flex flex-wrap gap-2">
                  {colors.map((c) => (
                    <button key={c} type="button" disabled={!colorAvailable(c)} aria-pressed={selectedColor === c} className={chip(selectedColor === c)}
                      style={{ borderColor: selectedColor === c ? undefined : 'var(--border)' }} onClick={() => { setPickedColor(c); setPickedSize(null); setQty(1) }}>{c}</button>
                  ))}
                </div>
              </div>
            )}

            {/* Size (real variants only) */}
            {sizes.length > 0 && (
              <div className="mt-6">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em]">{ar ? 'المقاس' : 'Size'}: <span className="font-medium normal-case tracking-normal" style={{ color: 'var(--muted)' }}>{selectedSize}</span></p>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((sz) => (
                    <button key={sz} type="button" disabled={!sizeAvailable(sz)} aria-pressed={selectedSize === sz} className={`${chip(selectedSize === sz)} min-w-[3rem]`}
                      style={{ borderColor: selectedSize === sz ? undefined : 'var(--border)' }} onClick={() => { setPickedSize(sz); setQty(1) }}>{sz}</button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & actions */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-full border" style={{ borderColor: 'var(--border)' }} role="group" aria-label={ar ? 'الكمية' : 'Quantity'}>
                <button type="button" className="grid h-11 w-11 place-items-center" onClick={() => setQty(Math.max(1, qty - 1))} aria-label={ar ? 'تقليل الكمية' : 'Decrease quantity'}><Minus className="h-4 w-4" /></button>
                <span className="w-8 text-center text-sm font-bold" aria-live="polite">{qty}</span>
                <button type="button" className="grid h-11 w-11 place-items-center" onClick={() => setQty(Math.min(maxQty, qty + 1))} aria-label={ar ? 'زيادة الكمية' : 'Increase quantity'}><Plus className="h-4 w-4" /></button>
              </div>
              <button type="button" disabled={unavailable} onClick={addToCart} className="btn-gold min-w-[160px] flex-1 px-6 py-3"><ShoppingBag className="h-4 w-4" />{unavailable ? (ar ? 'غير متوفر' : 'Unavailable') : t.product.addToCart}</button>
              <button type="button" disabled={unavailable} onClick={() => { addToCart(); navigate('/checkout') }} className="btn-dark min-w-[130px] px-6 py-3"><Zap className="h-4 w-4" />{ar ? 'اشترِ الآن' : 'Buy now'}</button>
              <button type="button" onClick={() => toggle({ productId: data.id, title: display.title, price: data.basePrice, slug: data.slug, imageUrl: display.imageUrl, photoUrl: display.photoUrl, brand: display.brand })} aria-pressed={has(data.id)}
                aria-label={ar ? 'المفضلة' : 'Wishlist'} className="grid h-11 w-11 place-items-center rounded-full border transition hover:border-[color:var(--gold)]" style={{ borderColor: 'var(--border)', color: has(data.id) ? 'var(--danger)' : undefined }}>
                <Heart className={`h-4 w-4 ${has(data.id) ? 'fill-current' : ''}`} />
              </button>
              <button type="button" onClick={handleShare} aria-label={ar ? 'مشاركة' : 'Share'} className="grid h-11 w-11 place-items-center rounded-full border transition hover:border-[color:var(--gold)]" style={{ borderColor: 'var(--border)' }}>
                {copied ? <Check className="h-4 w-4" style={{ color: 'var(--success)' }} /> : <Share2 className="h-4 w-4" />}
              </button>
            </div>
            {variant && variant.availableQuantity > 0 && variant.availableQuantity <= 5 && (
              <p className="mt-3 text-xs font-semibold" style={{ color: 'var(--warning)' }}>{ar ? `متبقي ${variant.availableQuantity} فقط` : `Only ${variant.availableQuantity} left`}</p>
            )}

            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              {[
                { icon: Truck, text: ar ? 'شحن مؤمّن' : 'Insured shipping' },
                { icon: ShieldCheck, text: ar ? 'دفع آمن' : 'Secure payment' },
                { icon: RotateCcw, text: ar ? 'سياسة إرجاع' : 'Returns policy' },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
                  <Icon className="h-4 w-4" style={{ color: 'var(--accent)' }} />{text}
                </div>
              ))}
            </div>

            <div className="mt-8 border-t" style={{ borderColor: 'var(--border)' }}>
              <Accordion title={ar ? 'الوصف' : 'Description'} open={activeTab === 'desc'} onToggle={() => setActiveTab(activeTab === 'desc' ? null : 'desc')}>
                <p>{display.description || (ar ? 'لا يوجد وصف لهذه القطعة بعد.' : 'No description has been added for this piece yet.')}</p>
              </Accordion>
              <Accordion title={ar ? 'الشحن والإرجاع' : 'Shipping & returns'} open={activeTab === 'shipping'} onToggle={() => setActiveTab(activeTab === 'shipping' ? null : 'shipping')}>
                <p>{ar ? 'تعرّف على تفاصيل الشحن وشروط الإرجاع في صفحات السياسات.' : 'See our policy pages for delivery details and the conditions for returns.'}</p>
                <p className="flex gap-4 pt-1 font-semibold" style={{ color: 'var(--accent-strong)' }}>
                  <Link to="/legal/shipping" className="hover:underline">{t.legal.shipping}</Link>
                  <Link to="/legal/returns" className="hover:underline">{t.legal.returns}</Link>
                </p>
              </Accordion>
            </div>
          </div>
        </div>

        {others.length > 0 && (
          <section className="mt-20">
            <div className="mb-6 flex items-end justify-between">
              <h2 className="section-title !text-2xl">{ar ? 'قد يعجبك أيضاً' : 'You may also like'}</h2>
              <Link to="/shop" className="text-sm font-semibold" style={{ color: 'var(--accent-strong)' }}>{ar ? 'عرض الكل' : 'View all'} →</Link>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
              {others.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}