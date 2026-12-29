import type { ReactNode } from 'react'
import { clsx } from 'clsx'
import { ArrowDownRight, ArrowUpRight, Inbox } from 'lucide-react'
import { useI18n } from '@/i18n'
import { localizeStatus, statusKey } from '@/utils/status'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-[28px] font-semibold leading-tight md:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({ title, action, children, className, bodyClassName }: {
  title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string
}) {
  return (
    <section className={clsx('card min-w-0', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          {action}
        </div>
      )}
      <div className={clsx('p-5', bodyClassName)}>{children}</div>
    </section>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('skeleton', className)} aria-hidden="true" />
}

export function KpiCard({ label, value, hint, delta, icon, loading, testId }: {
  label: string; value: string; hint?: string; delta?: number | null; icon: ReactNode; loading?: boolean; testId?: string
}) {
  const up = (delta ?? 0) >= 0
  return (
    <div className="card p-5" data-testid={testId}>
      <div className="flex items-start gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}>{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium" style={{ color: 'var(--muted)' }}>{label}</p>
          {loading ? <Skeleton className="mt-2 h-7 w-24" /> : <p className="mt-1 truncate font-display text-[26px] font-semibold leading-tight">{value}</p>}
          {!loading && (delta != null || hint) && (
            <p className="mt-1 flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
              {delta != null && (
                <span className={clsx('inline-flex items-center gap-0.5 font-bold', up ? 'text-[color:var(--success)]' : 'text-[color:var(--danger)]')}>
                  {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}{Math.abs(delta).toFixed(1)}%
                </span>
              )}
              {hint && <span>{hint}</span>}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export function EmptyBlock({ title, text, action, icon }: { title: string; text?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <span className="mb-3 grid h-14 w-14 place-items-center rounded-2xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}>{icon ?? <Inbox className="h-6 w-6" />}</span>
      <p className="font-display text-lg font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm" style={{ color: 'var(--muted)' }}>{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

// Literal class names so Tailwind's scanner keeps them.
const BADGE: Record<string, string> = {
  success: 'badge badge-success', warning: 'badge badge-warning', danger: 'badge badge-danger', info: 'badge badge-info', neutral: 'badge badge-neutral',
}
const TONE: Record<string, string> = {
  paid: 'success', delivered: 'success', published: 'success', approved: 'success', active: 'success',
  processing: 'warning', pendingpayment: 'warning', pending: 'warning', pendingreview: 'warning', draft: 'neutral',
  open: 'warning', vendorreview: 'warning', escalatedtoadmin: 'warning', resolvedapproved: 'success', resolvedrejected: 'neutral', closed: 'neutral',
  shipped: 'info', dispatched: 'info', intransit: 'info', partiallyrefunded: 'danger',
  cancelled: 'danger', refunded: 'danger', rejected: 'danger', suspended: 'danger', unlisted: 'danger', locked: 'danger',
}
export function StatusBadge({ status }: { status?: string | number | null }) {
  const { lang } = useI18n()
  const tone = TONE[statusKey(status)] ?? 'neutral'
  return <span className={BADGE[tone]}>{localizeStatus(status, lang)}</span>
}

export type RangeKey = '7' | '30' | '90' | 'all'
export function RangeSelect({ value, onChange }: { value: RangeKey; onChange: (v: RangeKey) => void }) {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const opts: [RangeKey, string][] = [['7', ar ? 'آخر 7 أيام' : 'Last 7 days'], ['30', ar ? 'آخر 30 يوماً' : 'Last 30 days'], ['90', ar ? 'آخر 90 يوماً' : 'Last 90 days'], ['all', ar ? 'كل الوقت' : 'All time']]
  return (
    <select className="input !w-auto !rounded-full !py-2 text-[13px] font-medium" value={value} onChange={(e) => onChange(e.target.value as RangeKey)} aria-label={ar ? 'الفترة الزمنية' : 'Date range'}>
      {opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  )
}