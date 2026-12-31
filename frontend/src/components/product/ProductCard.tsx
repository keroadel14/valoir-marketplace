import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import { clsx } from 'clsx'
import type { ProductListItem } from '@/types'
import { useWishlist } from '@/stores/wishlist'
import { useI18n } from '@/i18n'
import { getProductDisplay } from '@/utils/productImages'
import { ProductImage } from './ProductImage'

export function ProductCard({ product }: { product: ProductListItem }) {
  const { toggle, has } = useWishlist()
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const saved = has(product.id)
  const display = getProductDisplay(product)
  const title = display.title || product.title
  const brand = display.brand || product.brand
  const href = `/product/${product.slug}`

  // Product lists carry no variant id, so the card opens the product page where size/colour and stock are chosen.
  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    toggle({ productId: product.id, title, price: product.basePrice, slug: product.slug, imageUrl: display.imageUrl, photoUrl: display.photoUrl, brand })
  }

  return (
    <article className="p-card group">
      <div className="media">
        <Link to={href} aria-label={title} tabIndex={-1}>
          <ProductImage src={display.photoUrl} fallback={display.imageUrl} alt={title} className="h-full w-full object-cover" />
        </Link>
        {product.isFeatured && <span className="tag">{ar ? 'مميز' : 'FEATURED'}</span>}
        <button type="button" onClick={handleWishlist} aria-pressed={saved} aria-label={ar ? (saved ? 'إزالة من المفضلة' : 'إضافة للمفضلة') : (saved ? 'Remove from wishlist' : 'Add to wishlist')} className={clsx('fav-btn', saved && 'is-on')}>
          <Heart className={clsx('h-4 w-4', saved && 'fill-current')} />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        {brand && <p className="truncate text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>{brand}</p>}
        <Link to={href} className="line-clamp-2 text-sm font-semibold leading-snug transition-colors hover:text-[color:var(--accent-strong)]" title={title}>{title}</Link>
        <div className="mt-auto flex items-center justify-between pt-2">
          <p className="text-base font-bold" style={{ color: 'var(--accent-strong)' }}>${product.basePrice.toLocaleString()}</p>
          <Link to={href} className="btn-outline px-3.5 py-1.5 text-xs">{ar ? 'عرض' : 'View'}</Link>
        </div>
      </div>
    </article>
  )
}