import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck } from 'lucide-react'
import { useI18n } from '@/i18n'
import { buyerExtraApi, type NotificationItem } from '@/api/notifications'
import { getErrorMessage } from '@/api/client'
import { PageHeader, Panel, EmptyBlock, Skeleton } from '@/components/dashboard/ui'

function timeAgo(iso: string, lang: 'en' | 'ar') {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000)
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  if (s < 3600) return rtf.format(-Math.max(1, Math.round(s / 60)), 'minute')
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour')
  return rtf.format(-Math.round(s / 86400), 'day')
}

export function NotificationsPage() {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const nav = useNavigate()
  const qc = useQueryClient()
  const [tab, setTab] = useState<'all' | 'unread'>('all')
  const q = useQuery({ queryKey: ['notifications'], queryFn: () => buyerExtraApi.notifications(1, 50) })
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['notifications'] }); void qc.invalidateQueries({ queryKey: ['notifications-unread'] }) }
  const read = useMutation({ mutationFn: (id: string) => buyerExtraApi.markRead(id), onSuccess: refresh })
  const readAll = useMutation({ mutationFn: () => buyerExtraApi.markAllRead(), onSuccess: refresh })

  const items = (q.data?.items ?? []).filter((n) => tab === 'all' || !n.isRead)
  const open = (n: NotificationItem) => {
    if (!n.isRead) read.mutate(n.id)
    if (n.linkUrl && n.linkUrl.startsWith('/')) nav(n.linkUrl)
  }

  return (
    <div className="space-y-6">
      <PageHeader title={ar ? 'الإشعارات' : 'Notifications'} subtitle={ar ? 'آخر التحديثات على حسابك وطلباتك.' : 'The latest updates about your account and orders.'}
        actions={<button type="button" className="btn-outline px-4 py-2 text-[13px]" disabled={!q.data?.unreadCount || readAll.isPending} onClick={() => readAll.mutate()}><CheckCheck className="h-4 w-4" />{ar ? 'تحديد الكل كمقروء' : 'Mark all as read'}</button>} />
      <Panel bodyClassName="!p-0">
        <div className="flex gap-2 border-b px-5 py-3" style={{ borderColor: 'var(--border)' }}>
          {(['all', 'unread'] as const).map((k) => (
            <button key={k} type="button" className={`chip ${tab === k ? 'is-active' : ''}`} onClick={() => setTab(k)} aria-pressed={tab === k}>
              {k === 'all' ? (ar ? 'الكل' : 'All') : ar ? 'غير مقروء' : 'Unread'}{k === 'unread' && q.data ? ` (${q.data.unreadCount})` : ''}
            </button>
          ))}
        </div>
        {q.isLoading ? (
          <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : q.error ? (
          <p role="alert" className="p-5 text-sm" style={{ color: 'var(--danger)' }}>{getErrorMessage(q.error)}</p>
        ) : items.length === 0 ? (
          <EmptyBlock icon={<Bell className="h-6 w-6" />} title={tab === 'unread' ? (ar ? 'لا إشعارات غير مقروءة' : 'No unread notifications') : (ar ? 'لا توجد إشعارات بعد' : 'No notifications yet')} text={ar ? 'سنُعلمك هنا بتحديثات طلباتك.' : 'We will let you know here when something happens with your orders.'} />
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)} className="flex w-full items-start gap-4 px-5 py-4 text-start transition hover:bg-[var(--accent-soft)]">
                  <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}><Bell className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${n.isRead ? 'font-medium' : 'font-bold'}`}>{n.title}</span>
                    <span className="mt-0.5 block text-[13px]" style={{ color: 'var(--muted)' }}>{n.message}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                    {timeAgo(n.createdAt, lang)}
                    {!n.isRead && <span className="h-2 w-2 rounded-full" style={{ background: 'var(--gold)' }} aria-label={ar ? 'غير مقروء' : 'Unread'} />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
