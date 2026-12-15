import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { clsx } from 'clsx'
import { useI18n } from '@/i18n'
import { LogoMark } from '@/components/brand/Logo'

/** Split layout used by sign-in / registration: brand panel + form card. */
export function AuthShell({
  title, subtitle, children, wide, panelTitle, panelText,
}: { title: string; subtitle?: string; children: ReactNode; wide?: boolean; panelTitle: string; panelText: string }) {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const perks = ar
    ? ['بوتيكات مستقلة مختارة بعناية', 'دفع آمن ومعاملات مشفّرة', 'تجربة كاملة بالعربية والإنجليزية']
    : ['Independent boutiques, carefully curated', 'Secure, encrypted checkout', 'Fully bilingual: English & Arabic']
  return (
    <div className="grid min-h-[calc(100vh-68px)] lg:grid-cols-2">
      <aside className="hero relative hidden flex-col justify-between p-12 lg:flex">
        <LogoMark size={440} className="pointer-events-none absolute -bottom-20 end-[-70px] opacity-[0.09]" />
        <LogoMark size={44} />
        <div className="relative max-w-md">
          <p className="eyebrow">VALOIR</p>
          <h2 className="text-on-dark mt-3 font-display text-4xl font-semibold leading-tight">{panelTitle}</h2>
          <p className="text-on-dark-muted mt-4 text-base leading-relaxed">{panelText}</p>
          <ul className="mt-8 space-y-3">
            {perks.map((p) => (
              <li key={p} className="text-on-dark flex items-center gap-3 text-sm">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full" style={{ background: 'var(--gold-gradient)', color: 'var(--on-gold)' }}><Check className="h-3.5 w-3.5" /></span>{p}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-on-dark-muted relative text-xs">© {new Date().getFullYear()} VALOIR</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className={clsx('w-full', wide ? 'max-w-lg' : 'max-w-md')}>
          <h1 className="font-display text-3xl font-semibold md:text-4xl">{title}</h1>
          {subtitle && <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>{subtitle}</p>}
          <div className="card mt-6 p-6 sm:p-8">{children}</div>
        </div>
      </main>
    </div>
  )
}
