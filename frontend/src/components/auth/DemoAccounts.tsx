import { useI18n } from '@/i18n'

const SHOW = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === 'true'
const PASSWORD = import.meta.env.VITE_DEMO_PASSWORD || 'Demo@Valoir2026!'

const ACCOUNTS = [
  { email: 'buyer1@demo.valoir', en: 'Buyer', ar: 'مشتري' },
  { email: 'seller1@demo.valoir', en: 'Seller', ar: 'بائع' },
  { email: 'admin@demo.valoir', en: 'Admin (view only)', ar: 'مسؤول (عرض فقط)' },
]

/**
 * One-click fill for the seeded demo accounts. Shown in development, or in a deployed demo when
 * VITE_SHOW_DEMO_ACCOUNTS=true. These accounts only exist when the API seeds demo data (Development).
 */
export function DemoAccounts({ onPick }: { onPick: (email: string, password: string) => void }) {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  if (!SHOW) return null
  return (
    <div className="mt-6 rounded-2xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--accent-soft)' }} data-testid="demo-accounts">
      <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent-strong)' }}>{ar ? 'حسابات تجريبية' : 'Demo accounts'}</p>
      <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
        {ar ? 'اضغط لتعبئة البيانات، ثم سجّل الدخول. (تعمل عندما يكون الخادم في وضع Development.)' : 'Click to fill the form, then sign in. (They exist when the API runs in Development with demo data.)'}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {ACCOUNTS.map((a) => (
          <button key={a.email} type="button" className="chip" onClick={() => onPick(a.email, PASSWORD)} title={a.email}>
            {ar ? a.ar : a.en}
          </button>
        ))}
      </div>
    </div>
  )
}