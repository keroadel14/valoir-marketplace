import { useI18n } from '@/i18n'

/** Shown whenever catalog data comes from the built-in fixtures instead of the live API. */
export function DemoDataBanner() {
  const { lang } = useI18n()
  return (
    <div
      role="status"
      data-testid="demo-data-banner"
      className="border-b border-amber-500/40 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-400"
    >
      {lang === 'ar'
        ? 'بيانات تجريبية: تعذّر الاتصال بالخادم، والمنتجات المعروضة نماذج غير حقيقية ولا يمكن شراؤها.'
        : 'Demo data: the server is unreachable, so these are sample products that cannot be purchased.'}
    </div>
  )
}
