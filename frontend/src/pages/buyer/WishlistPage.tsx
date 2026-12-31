import { Link } from 'react-router-dom'
import { Heart, Trash2 } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useWishlist } from '@/stores/wishlist'
import { EmptyBlock } from '@/components/dashboard/ui'
import { ProductImage } from '@/components/product/ProductImage'
import { getProductDisplay } from '@/utils/productImages'

export function WishlistPage() {
  const { t, lang } = useI18n()
  const { items, remove } = useWishlist()
  const ar = lang === 'ar'
  if (items.length === 0) {
    return (
      <div className="py-10">
        <EmptyBlock icon={<Heart className="h-6 w-6" />} title={t.nav.wishlist} text={ar ? 'احفظ القطع التي تلفت انتباهك لتعود إليها لاحقًا.' : 'Save pieces that catch your eye and return to them later.'}
          action={<Link to="/shop" className="btn-gold px-6 py-2.5 text-sm">{t.cart.continue}</Link>} />
      </div>
    )
  }
  return (
    <div className="container-lux !px-0 py-2">
      <header className="mb-6 flex items-end justify-between gap-4">
        <div><p className="eyebrow">{ar ? 'مجموعتك الخاصة' : 'Your private edit'}</p><h1 className="section-title mt-1 !text-3xl">{t.nav.wishlist}</h1></div>
        <span className="badge badge-neutral">{items.length}</span>
      </header>
      <ul className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => {
          const href = item.slug ? `/product/${item.slug}` : `/shop?q=${encodeURIComponent(item.title)}`
          // Same picture as the product card: the real photo first, then the illustration. Items saved before photos were
          // stored only kept the illustration, so the picture is worked out again from the product's slug.
          const display = getProductDisplay({ id: item.productId, slug: item.slug, title: item.title, brand: item.brand })
          const photo = display.photoUrl ?? item.photoUrl
          const fallback = item.imageUrl ?? display.imageUrl
          return (
            <li key={item.productId} className="p-card">
              <div className="media">
                <Link to={href} aria-label={item.title} tabIndex={-1}><ProductImage src={photo} fallback={fallback} alt={item.title} className="h-full w-full object-cover" /></Link>
                <button type="button" className="fav-btn is-on" onClick={() => remove(item.productId)} aria-label={ar ? 'إزالة من المفضلة' : 'Remove from wishlist'}><Trash2 className="h-4 w-4" /></button>
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4">
                {item.brand && <p className="truncate text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>{item.brand}</p>}
                <Link to={href} className="line-clamp-2 text-sm font-semibold hover:text-[color:var(--accent-strong)]">{item.title}</Link>
                <p className="mt-auto pt-2 text-base font-bold" style={{ color: 'var(--accent-strong)' }}>${item.price.toLocaleString()}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}