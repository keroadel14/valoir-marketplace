import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Search } from 'lucide-react'
import { useI18n } from '@/i18n'
import { EmptyBlock, Skeleton } from './ui'

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  /** Provide to make the column sortable. */
  sortValue?: (row: T) => string | number
  className?: string
}

/** Sortable, searchable, paginated table. Sorting/filtering/paging happen client-side on the rows given. */
export function DataTable<T>({
  rows, columns, rowKey, loading, pageSize = 8, searchText, searchPlaceholder, toolbar, emptyTitle, emptyText, emptyAction, initialSort, initialQuery,
}: {
  rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; loading?: boolean; pageSize?: number
  /** Return the searchable text for a row; omit to hide the search box. */
  searchText?: (row: T) => string; searchPlaceholder?: string; toolbar?: ReactNode
  emptyTitle: string; emptyText?: string; emptyAction?: ReactNode
  initialSort?: { key: string; dir: 'asc' | 'desc' }
  initialQuery?: string
}) {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const [q, setQ] = useState(initialQuery ?? '')
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(initialSort ?? null)
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return term && searchText ? rows.filter((r) => searchText(r).toLowerCase().includes(term)) : rows
  }, [rows, q, searchText])

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key)
    if (!col?.sortValue || !sort) return filtered
    const f = col.sortValue
    return [...filtered].sort((a, b) => {
      const x = f(a), y = f(b)
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
      return sort.dir === 'asc' ? c : -c
    })
  }, [filtered, sort, columns])

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const cur = Math.min(page, pages)
  const view = sorted.slice((cur - 1) * pageSize, cur * pageSize)
  const toggleSort = (key: string) => {
    setPage(1)
    setSort((s) => (s?.key === key ? (s.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' }))
  }

  return (
    <div className="min-w-0">
      {(searchText || toolbar) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
          {searchText ? (
            <label className="search-field !max-w-xs !flex-none" style={{ height: 38 }}>
              <Search className="h-4 w-4" style={{ color: 'var(--muted)' }} />
              <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder={searchPlaceholder ?? (ar ? 'بحث…' : 'Search…')} aria-label={searchPlaceholder ?? (ar ? 'بحث' : 'Search')} />
            </label>
          ) : <span />}
          {toolbar}
        </div>
      )}

      <div className="overflow-x-auto px-5 pb-2 pt-4">
        <table className="dtable" style={{ minWidth: 560 }}>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key
                return (
                  <th key={c.key} aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.sortValue ? (
                      <button type="button" className="sort-btn" onClick={() => toggleSort(c.key)}>
                        {c.header}
                        {active ? (sort!.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ChevronsUpDown className="h-3 w-3 opacity-50" />}
                      </button>
                    ) : c.header}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>{columns.map((c) => <td key={c.key}><Skeleton className="h-4 w-full max-w-[140px]" /></td>)}</tr>
                ))
              : view.map((r) => (
                  <tr key={rowKey(r)}>{columns.map((c) => <td key={c.key} className={c.className}>{c.render(r)}</td>)}</tr>
                ))}
          </tbody>
        </table>
        {!loading && view.length === 0 && (
          <EmptyBlock title={rows.length === 0 ? emptyTitle : (ar ? 'لا توجد نتائج مطابقة' : 'No matching results')} text={rows.length === 0 ? emptyText : (ar ? 'جرّب تغيير كلمات البحث.' : 'Try a different search term.')} action={rows.length === 0 ? emptyAction : undefined} />
        )}
      </div>

      {!loading && sorted.length > pageSize && (
        <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-xs" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
          <span>{ar ? `${(cur - 1) * pageSize + 1}–${Math.min(cur * pageSize, sorted.length)} من ${sorted.length}` : `${(cur - 1) * pageSize + 1}–${Math.min(cur * pageSize, sorted.length)} of ${sorted.length}`}</span>
          <div className="flex items-center gap-1.5">
            <button type="button" className="tb-btn !h-8 !w-8" disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label={ar ? 'السابق' : 'Previous page'}>{ar ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}</button>
            <span className="px-2 font-semibold" style={{ color: 'var(--text)' }}>{cur} / {pages}</span>
            <button type="button" className="tb-btn !h-8 !w-8" disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label={ar ? 'التالي' : 'Next page'}>{ar ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</button>
          </div>
        </div>
      )}
    </div>
  )
}
