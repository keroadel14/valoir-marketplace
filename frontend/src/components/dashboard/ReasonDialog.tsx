import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { useI18n } from '@/i18n'

/** Modal asking for a mandatory reason (suspend / unlist / reject). Calls onConfirm(reason); parent closes it. */
export function ReasonDialog({ title, description, confirmLabel, busy, error, onConfirm, onClose }: {
  title: string; description?: string; confirmLabel: string; busy?: boolean; error?: string
  onConfirm: (reason: string) => void; onClose: () => void
}) {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const [reason, setReason] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  const submit = (e: FormEvent) => { e.preventDefault(); if (reason.trim()) onConfirm(reason.trim()) }
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <form onSubmit={submit} className="card relative w-full max-w-md space-y-4 p-6">
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="font-display text-xl font-semibold">{title}</h2>{description && <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>{description}</p>}</div>
          <button type="button" className="tb-btn !h-8 !w-8" onClick={onClose} aria-label={ar ? 'إغلاق' : 'Close'}><X className="h-4 w-4" /></button>
        </div>
        <label className="block text-xs font-bold uppercase tracking-wider">
          {ar ? 'السبب *' : 'Reason *'}
          <textarea ref={ref} required rows={3} className="input mt-1.5 !normal-case !tracking-normal !font-normal" value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm" style={{ color: 'var(--danger)' }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline px-4 py-2 text-sm" onClick={onClose}>{ar ? 'إلغاء' : 'Cancel'}</button>
          <button type="submit" className="btn-gold px-5 py-2 text-sm" disabled={busy || !reason.trim()}>{busy ? '…' : confirmLabel}</button>
        </div>
      </form>
    </div>
  )
}
