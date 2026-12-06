import { Link } from 'react-router-dom'
import { ArrowUpRight, PackageCheck, ShieldCheck } from 'lucide-react'
import { useI18n } from '@/i18n'

/** Returns/refund requests have no backend endpoint yet; explain the current capability honestly. */
export function BuyerReturnsPage() {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  return (
    <section className="space-y-6">
      <header className="dashboard-heading">
        <div>
          <p className="dashboard-eyebrow">{ar ? 'خدمة ما بعد البيع' : 'AFTER-SALES CARE'}</p>
          <h2 className="font-display text-2xl">{ar ? 'المرتجعات والاسترداد' : 'Returns & refunds'}</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            {ar ? 'تابع سياسة الإرجاع الخاصة بالمنصة واعرف الخطوات المتاحة حاليًا قبل طلب المساعدة.' : 'Review the marketplace return policy and the support options currently available.'}
          </p>
        </div>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        <article className="card flex gap-4 p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--surface-2)] text-champagne"><PackageCheck size={20} /></span>
          <div>
            <h3 className="font-medium">{ar ? 'طلبات الإرجاع' : 'Return requests'}</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{ar ? 'إنشاء طلب إرجاع أو استرداد من الحساب غير متاح بعد؛ لا يتم إرسال أي طلب تلقائيًا من هذه الصفحة.' : 'Creating a return or refund request from your account is not available yet. This page does not submit a request.'}</p>
          </div>
        </article>
        <article className="card flex gap-4 p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--surface-2)] text-champagne"><ShieldCheck size={20} /></span>
          <div>
            <h3 className="font-medium">{ar ? 'راجع الشروط أولًا' : 'Check the policy first'}</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{ar ? 'تختلف شروط وفترة الإرجاع حسب البوتيك والمنتج والوجهة. راجع السياسة قبل التواصل.' : 'Return eligibility and timing may vary by boutique, item, and destination. Review the policy before contacting support.'}</p>
          </div>
        </article>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <Link className="inline-flex items-center gap-2 text-champagne hover:underline" to="/legal/returns">{ar ? 'سياسة الإرجاع' : 'Returns policy'} <ArrowUpRight size={14} /></Link>
        <Link className="inline-flex items-center gap-2 text-champagne hover:underline" to="/legal/contact">{ar ? 'التواصل مع الدعم' : 'Contact support'} <ArrowUpRight size={14} /></Link>
      </div>
    </section>
  )
}
