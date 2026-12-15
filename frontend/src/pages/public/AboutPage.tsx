import { Link } from 'react-router-dom'
import { Check, Code2, Gem, Languages, ShieldCheck, Store } from 'lucide-react'
import { useI18n } from '@/i18n'
import { LogoMark } from '@/components/brand/Logo'

export function AboutPage() {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const pillars = [
    { icon: Gem, t: ar ? 'بوتيكات مستقلة' : 'Independent boutiques', d: ar ? 'كل بوتيك له متجره ومنتجاته وطلباته ولوحة تحكمه، وتعتمده المنصة قبل أن ينشر.' : 'Every boutique has its own store, products, orders and dashboard, and is approved by the platform before it can publish.' },
    { icon: ShieldCheck, t: ar ? 'شراء آمن' : 'Safe buying', d: ar ? 'مدفوعات عبر Stripe، وحجز مخزون لمدة 10 دقائق، واسترداد تلقائي للدفعات المتأخرة.' : 'Payments through Stripe, a 10-minute stock hold, and automatic refunds for late payments.' },
    { icon: Languages, t: ar ? 'عربي وإنجليزي' : 'Arabic & English', d: ar ? 'واجهة كاملة بالاتجاهين مع الوضعين الفاتح والداكن، وتعمل على الموبايل والكمبيوتر.' : 'A complete right-to-left and left-to-right interface in light and dark mode, on phone and desktop.' },
  ]
  const buyer = ar ? ['تصفّح القطع وصفِّها بحسب القسم والسعر', 'اختر المقاس واللون وأضفها إلى السلة', 'أكمل الطلب بعنوان محفوظ', 'تابع الحالة ورقم التتبع من حسابك'] : ['Browse and filter pieces by category and price', 'Pick a size and colour, add to the bag', 'Check out with a saved address', 'Follow the status and tracking from your account']
  const seller = ar ? ['سجّل بوتيكك وانتظر الاعتماد', 'أضف منتجاتك بالمقاسات والمخزون', 'جهّز الطلبات وأضف رقم الشحن', 'راقب مبيعاتك من لوحة التحكم'] : ['Register your boutique and wait for approval', 'Add products with sizes and stock', 'Process orders and add tracking', 'Watch your sales on the dashboard']
  const stack = ['React + TypeScript', 'Tailwind CSS', '.NET 8 (Clean Architecture, CQRS)', 'PostgreSQL', 'Stripe Connect (test mode)', 'Docker']

  return (
    <div>
      <section className="hero">
        <div className="container-lux relative py-16 md:py-24">
          <div className="max-w-2xl">
            <p className="eyebrow">{ar ? 'عن فالوار' : 'About VALOIR'}</p>
            <h1 className="text-on-dark mt-3 font-display text-4xl font-semibold leading-tight md:text-6xl">{ar ? 'أكثر من سوق، تجربة تسوّق راقية' : 'More than a marketplace: a premium way to shop'}</h1>
            <p className="text-on-dark-muted mt-5 text-base leading-relaxed md:text-lg">
              {ar ? 'فالوار سوق متعدد البوتيكات يجمع المشترين بعلامات ومتاجر مستقلة مختارة بعناية، في تجربة واحدة سلسة وآمنة.' : 'VALOIR is a multi-boutique marketplace that brings buyers and carefully chosen independent boutiques together in one smooth, secure experience.'}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/shop" className="btn-gold px-7 py-3">{ar ? 'تسوّق الآن' : 'Shop now'}</Link>
              <Link to="/sellers" className="btn px-6 py-3 text-on-dark" style={{ border: '1px solid rgba(255,255,255,.25)' }}><Store className="h-4 w-4" />{ar ? 'تعرّف على البوتيكات' : 'Meet the boutiques'}</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="container-lux mt-14 grid gap-5 md:grid-cols-3">
        {pillars.map(({ icon: Icon, t, d }) => (
          <div key={t} className="card p-6">
            <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}><Icon className="h-5 w-5" /></span>
            <h2 className="font-display text-xl font-semibold">{t}</h2>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{d}</p>
          </div>
        ))}
      </section>

      <section className="container-lux mt-16">
        <h2 className="section-title mb-8 text-center !text-3xl">{ar ? 'كيف تعمل المنصة' : 'How it works'}</h2>
        <div className="grid gap-6 md:grid-cols-2">
          {[{ title: ar ? 'للمشترين' : 'For buyers', steps: buyer }, { title: ar ? 'للبائعين' : 'For sellers', steps: seller }].map((col) => (
            <div key={col.title} className="card p-6">
              <h3 className="mb-4 font-display text-xl font-semibold">{col.title}</h3>
              <ol className="space-y-3">
                {col.steps.map((s, i) => (
                  <li key={s} className="flex items-start gap-3 text-sm">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold" style={{ background: 'var(--gold-gradient)', color: 'var(--on-gold)' }}>{i + 1}</span>
                    <span className="pt-1">{s}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <section className="container-lux mt-16">
        <div className="hero rounded-3xl p-8 md:p-12">
          <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto]">
            <div>
              <p className="eyebrow inline-flex items-center gap-2"><Code2 className="h-4 w-4" />{ar ? 'مشروع ضمن معرض أعمال' : 'A portfolio project'}</p>
              <h2 className="text-on-dark mt-3 font-display text-3xl font-semibold">{ar ? 'بُنيت فالوار كمنتج متكامل' : 'VALOIR is built as a complete product'}</h2>
              <p className="text-on-dark-muted mt-3 max-w-xl text-sm leading-relaxed">
                {ar ? 'هذا السوق عرض توضيحي لمشروع full-stack: واجهات للمشتري والبائع والمسؤول، وطلبات متعددة البوتيكات، ودفع بوضع الاختبار، واختبارات آلية.' : 'This marketplace is a full-stack demonstration: buyer, seller and admin experiences, multi-boutique orders, test-mode payments and automated tests.'}
              </p>
              <ul className="mt-5 grid gap-2 text-sm sm:grid-cols-2">
                {stack.map((s) => <li key={s} className="text-on-dark flex items-center gap-2"><Check className="h-4 w-4 shrink-0" style={{ color: 'var(--gold-light)' }} />{s}</li>)}
              </ul>
            </div>
            <LogoMark size={120} className="hidden opacity-90 md:block" />
          </div>
        </div>
      </section>
    </div>
  )
}
