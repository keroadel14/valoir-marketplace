import { useI18n } from '@/i18n'

/** Shown whenever catalog data comes from the built-in fixtures instead of the live API. */
export function DemoDataBanner() {
  const { lang } = useI18n()
  return (
    <div
      role="status"
      data-testid="demo-data-banner"
      className="border-b px-4 py-2 text-center text-xs font-medium"
      style={{ borderColor: 'color-mix(in srgb, var(--warning) 40%, transparent)', background: 'color-mix(in srgb, var(--warning) 14%, var(--bg))', color: 'var(--accent-strong)' }}
    >
      {lang === 'ar'
        ? 'بيانات تجريبية: تعذّر الاتصال بالخادم، والمنتجات المعروضة نماذج غير حقيقية ولا يمكن شراؤها.'
        : 'Demo data: the server is unreachable, so these are sample products that cannot be purchased.'}
    </div>
  )
}
