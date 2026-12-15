import { Check, Moon, Sun } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useTheme } from '@/stores/theme'
import { PageHeader, Panel } from '@/components/dashboard/ui'

/** Appearance & language. Both are stored on this device (localStorage), so there is nothing to sync with the server. */
export function SettingsPage() {
  const { lang, setLang } = useI18n()
  const { theme, setTheme } = useTheme()
  const ar = lang === 'ar'
  const Card = ({ on, onClick, icon, title, sub }: { on: boolean; onClick: () => void; icon: React.ReactNode; title: string; sub: string }) => (
    <button type="button" onClick={onClick} aria-pressed={on}
      className="relative flex flex-1 flex-col items-start gap-3 rounded-2xl border p-5 text-start transition hover:border-[color:var(--gold)]"
      style={{ borderColor: on ? 'var(--gold)' : 'var(--border)', background: on ? 'var(--accent-soft)' : 'var(--surface)' }}>
      <span className="grid h-11 w-11 place-items-center rounded-xl" style={{ background: 'var(--surface-2)', color: 'var(--accent-strong)' }}>{icon}</span>
      <span><span className="block text-sm font-bold">{title}</span><span className="block text-xs" style={{ color: 'var(--muted)' }}>{sub}</span></span>
      {on && <span className="absolute end-4 top-4 grid h-6 w-6 place-items-center rounded-full" style={{ background: 'var(--gold-gradient)', color: 'var(--on-gold)' }}><Check className="h-3.5 w-3.5" /></span>}
    </button>
  )
  return (
    <div className="space-y-6">
      <PageHeader title={ar ? 'الإعدادات' : 'Settings'} subtitle={ar ? 'خصّص المظهر واللغة. يُحفظ اختيارك على هذا الجهاز.' : 'Customise the appearance and language. Your choice is saved on this device.'} />
      <Panel title={ar ? 'المظهر' : 'Appearance'}>
        <div className="flex flex-col gap-4 sm:flex-row">
          <Card on={theme === 'light'} onClick={() => setTheme('light')} icon={<Sun className="h-5 w-5" />} title={ar ? 'فاتح' : 'Light'} sub={ar ? 'خلفية عاجية مريحة' : 'Bright & clean ivory'} />
          <Card on={theme === 'dark'} onClick={() => setTheme('dark')} icon={<Moon className="h-5 w-5" />} title={ar ? 'داكن' : 'Dark'} sub={ar ? 'مريح للعين ليلاً' : 'Easy on the eyes'} />
        </div>
      </Panel>
      <Panel title={ar ? 'اللغة' : 'Language'}>
        <div className="flex flex-col gap-4 sm:flex-row">
          <Card on={lang === 'en'} onClick={() => setLang('en')} icon={<span className="text-sm font-black">EN</span>} title="English" sub="Left-to-right" />
          <Card on={lang === 'ar'} onClick={() => setLang('ar')} icon={<span className="text-base font-black">ع</span>} title="العربية" sub="من اليمين إلى اليسار" />
        </div>
      </Panel>
    </div>
  )
}
