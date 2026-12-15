import { useI18n } from '@/i18n'
import type { ProductFilters } from '@/types'
import { catalogApi } from '@/api/catalog'
import { clsx } from 'clsx'
import { CATEGORY_LABELS, type CategoryKey } from '@/utils/category'

type Props = { filters: ProductFilters; onChange: (f: ProductFilters) => void; className?: string }


function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b pb-5 last:border-0 last:pb-0" style={{ borderColor: 'var(--border)' }}>
      <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.16em]">{title}</h3>
      {children}
    </section>
  )
}

export function FilterSidebar({ filters, onChange, className }: Props) {
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  const brands = catalogApi.brands()
  const categories = catalogApi.categories()
  const set = (patch: Partial<ProductFilters>) => onChange({ ...filters, ...patch, page: 1 })
  const opt = (on: boolean) => clsx('flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[13px] transition', on ? 'border-[color:var(--gold)] bg-[var(--accent-soft)] font-semibold' : 'border-transparent hover:bg-[var(--accent-soft)]')

  return (
    <aside className={clsx('space-y-5 text-sm', className)}>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold">{t.shop.filters}</h2>
        <button type="button" className="text-xs font-semibold" style={{ color: 'var(--accent-strong)' }} onClick={() => onChange({ page: 1, pageSize: filters.pageSize, sort: filters.sort })}>{t.shop.clearAll}</button>
      </div>

      <Group title={t.shop.category}>
        <ul className="space-y-1">
          {categories.map((c) => {
            const key = c.toLowerCase()
            const on = (filters.category ?? '').toLowerCase() === key
            return (
              <li key={c}>
                <label className={opt(on)}>
                  <span>{CATEGORY_LABELS[key as CategoryKey] ? (ar ? CATEGORY_LABELS[key as CategoryKey].ar : CATEGORY_LABELS[key as CategoryKey].en) : c}</span>
                  <input type="radio" name="cat" className="accent-[color:var(--gold)]" checked={on} onChange={() => set({ category: on ? undefined : key })} onClick={() => on && set({ category: undefined })} />
                </label>
              </li>
            )
          })}
        </ul>
      </Group>

      <Group title={t.shop.price}>
        <div className="flex items-center gap-2">
          <input type="number" min={0} className="input !py-2 text-[13px]" placeholder={t.shop.min} aria-label={t.shop.min} value={filters.minPrice ?? ''}
            onChange={(e) => set({ minPrice: e.target.value === '' ? undefined : Number(e.target.value) })} />
          <span style={{ color: 'var(--muted)' }}>—</span>
          <input type="number" min={0} className="input !py-2 text-[13px]" placeholder={t.shop.max} aria-label={t.shop.max} value={filters.maxPrice ?? ''}
            onChange={(e) => set({ maxPrice: e.target.value === '' ? undefined : Number(e.target.value) })} />
        </div>
      </Group>

      <Group title={t.shop.brand}>
        <select className="input !py-2 text-[13px]" value={filters.brand ?? ''} onChange={(e) => set({ brand: e.target.value || undefined })} aria-label={t.shop.brand}>
          <option value="">{ar ? 'كل العلامات' : 'All brands'}</option>
          {brands.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      </Group>

      <Group title={t.shop.availability}>
        <label className={opt(filters.availability === 'in_stock')}>
          <span>{t.shop.inStock}</span>
          <input type="checkbox" className="accent-[color:var(--gold)]" checked={filters.availability === 'in_stock'} onChange={(e) => set({ availability: e.target.checked ? 'in_stock' : undefined })} />
        </label>
      </Group>
    </aside>
  )
}
