import { Heart, Trash2 } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useWishlist } from '@/stores/wishlist'
import { EmptyState } from '@/components/ui/EmptyState'
import { Link } from 'react-router-dom'

export function WishlistPage() {
  const { t, lang } = useI18n()
  const { items, remove } = useWishlist()
  const ar = lang === 'ar'
  if (items.length === 0) {
    return (
      <div className="container-lux py-16">
        <EmptyState title={t.nav.wishlist} hint={ar ? 'احفظ القطع التي تلفت انتباهك لتعود إليها لاحقًا.' : 'Save pieces that catch your eye and return to them later.'} />
        <div className="text-center"><Link to="/shop" className="text-sm text-champagne hover:underline">{t.cart.continue}</Link></div>
      </div>
    )
  }
  return (
    <div className="container-lux py-10 sm:py-12">
      <header className="mb-8 flex items-end justify-between gap-4">
        <div><p className="dashboard-eyebrow">{ar ? 'مجموعتك الخاصة' : 'YOUR PRIVATE EDIT'}</p><h1 className="section-title mt-2">{t.nav.wishlist}</h1><p className="mt-2 text-sm text-[var(--muted)]">{ar ? `${items.length} قطعة محفوظة` : `${items.length} saved ${items.length === 1 ? 'piece' : 'pieces'}`}</p></div>
        <Heart className="mb-1 h-6 w-6 text-champagne" />
      </header>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <li key={item.productId} className="card flex min-w-0 items-center gap-4 p-4 sm:p-5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[var(--surface-2)] text-champagne"><Heart size={18} /></span>
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{item.title}</p><p className="mt-1 text-sm text-[var(--muted)]">${item.price.toLocaleString()}</p></div>
            <button type="button" className="rounded-full p-2 text-[var(--muted)] transition hover:bg-red-500/10 hover:text-red-500" onClick={() => remove(item.productId)} aria-label={ar ? `حذف ${item.title} من المفضلة` : `Remove ${item.title} from wishlist`}><Trash2 size={17} /></button>
          </li>
        ))}
      </ul>
    </div>
  )
}
