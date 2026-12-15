import { Link } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { useI18n } from '@/i18n'

type Bi = { en: string; ar: string }
interface Section { h: Bi; p: Bi[] }

/** Set VITE_CONTACT_EMAIL (see frontend/.env.example) to show a real contact address. */
const CONTACT_EMAIL = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() || ''

const DEMO_NOTE: Bi = {
  en: 'VALOIR is a demonstration marketplace built as a portfolio project. No real goods are sold, no real money moves, and the pages below describe how this demonstration works.',
  ar: 'فالوار سوق توضيحي تم بناؤه كمشروع ضمن معرض أعمال. لا تُباع سلع حقيقية ولا تنتقل أموال حقيقية، وتصف الصفحات التالية طريقة عمل هذا العرض التوضيحي.',
}

function Doc({ title, intro, sections, children }: { title: string; intro?: Bi; sections?: Section[]; children?: React.ReactNode }) {
  const { lang } = useI18n()
  const L = (b: Bi) => (lang === 'ar' ? b.ar : b.en)
  return (
    <div>
      <section className="hero">
        <div className="container-lux relative max-w-3xl py-12 md:py-16">
          <p className="eyebrow">VALOIR</p>
          <h1 className="text-on-dark mt-2 font-display text-4xl font-semibold md:text-5xl">{title}</h1>
        </div>
      </section>
      <div className="container-lux max-w-3xl py-12">
        <div className="card mb-8 p-5 text-sm leading-relaxed" style={{ background: 'var(--accent-soft)', borderColor: 'color-mix(in srgb, var(--gold) 35%, var(--border))' }}>{L(DEMO_NOTE)}</div>
        {intro && <p className="mb-8 text-base leading-relaxed" style={{ color: 'var(--muted)' }}>{L(intro)}</p>}
        <div className="space-y-9">
          {sections?.map((s) => (
            <section key={s.h.en}>
              <h2 className="mb-3 font-display text-2xl font-semibold">{L(s.h)}</h2>
              <div className="space-y-3 text-[15px] leading-relaxed" style={{ color: 'var(--muted)' }}>{s.p.map((x) => <p key={x.en}>{L(x)}</p>)}</div>
            </section>
          ))}
          {children}
        </div>
      </div>
    </div>
  )
}

export function PrivacyPage() {
  const { t } = useI18n()
  return (
    <Doc title={t.legal.privacy} sections={[
      { h: { en: 'What we store', ar: 'ما الذي نحتفظ به' }, p: [
        { en: 'Account data: your name, email address and a hashed password (never the password itself). Buyers may save delivery addresses; sellers provide boutique details.', ar: 'بيانات الحساب: الاسم والبريد الإلكتروني وكلمة مرور مشفّرة (وليست كلمة المرور نفسها). يمكن للمشترين حفظ عناوين التوصيل، ويقدّم البائعون بيانات البوتيك.' },
        { en: 'Order data: the items you order, totals, status and tracking numbers, shared with the boutiques that fulfil them.', ar: 'بيانات الطلبات: المنتجات والإجماليات والحالة وأرقام التتبع، وتُشارَك مع البوتيكات التي تنفّذ الطلب.' },
        { en: 'Technical data: security and audit logs (for example IP address and time of administrative actions).', ar: 'بيانات تقنية: سجلات الأمان والتدقيق (مثل عنوان IP ووقت الإجراءات الإدارية).' },
      ] },
      { h: { en: 'Payments', ar: 'المدفوعات' }, p: [
        { en: 'Payments are handled by Stripe. VALOIR does not receive or store card numbers. In this demonstration Stripe runs in test mode, so no real card should be used.', ar: 'تتم معالجة المدفوعات عبر Stripe، ولا تستلم فالوار أرقام البطاقات ولا تخزّنها. يعمل Stripe في هذا العرض بوضع الاختبار، لذا لا تستخدم بطاقة حقيقية.' },
      ] },
      { h: { en: 'Data kept in your browser', ar: 'بيانات محفوظة في متصفحك' }, p: [
        { en: 'To work, the site stores your sign-in session, cart, wishlist, language and light/dark choice in your browser (local storage). It does not use advertising or tracking cookies. Signing out or clearing site data removes them.', ar: 'ليعمل الموقع، يحفظ جلسة الدخول والسلة والمفضلة واللغة واختيار الوضع الفاتح/الداكن في متصفحك (التخزين المحلي). لا يستخدم الموقع ملفات تعريف ارتباط للإعلانات أو التتبع، ويمكنك حذفها بتسجيل الخروج أو بمسح بيانات الموقع.' },
      ] },
      { h: { en: 'Your choices', ar: 'خياراتك' }, p: [
        { en: 'Because this is a demonstration, data may be reset or deleted at any time. You can ask for your demo account data to be removed using the contact page.', ar: 'لأن هذا عرض توضيحي، قد تُعاد تهيئة البيانات أو تُحذف في أي وقت. يمكنك طلب حذف بيانات حسابك التجريبي عبر صفحة التواصل.' },
      ] },
    ]} />
  )
}

export function TermsPage() {
  const { t } = useI18n()
  return (
    <Doc title={t.legal.terms} sections={[
      { h: { en: 'Using the marketplace', ar: 'استخدام السوق' }, p: [
        { en: 'Buyers and sellers agree to provide accurate information, to list and buy only lawful goods, and not to bypass the platform’s payment system.', ar: 'يوافق المشترون والبائعون على تقديم معلومات دقيقة، وعلى عرض السلع المشروعة وشرائها فقط، وعدم تجاوز نظام الدفع الخاص بالمنصة.' },
      ] },
      { h: { en: 'Orders and payment', ar: 'الطلبات والدفع' }, p: [
        { en: 'Placing an order reserves the stock for 10 minutes. If payment is not completed in that time the order is cancelled and the stock is released. A payment that arrives after cancellation is refunded.', ar: 'عند إنشاء الطلب يُحجز المخزون لمدة 10 دقائق. إذا لم يكتمل الدفع خلالها يُلغى الطلب ويُعاد المخزون. وأي دفعة تصل بعد الإلغاء تُسترد.' },
        { en: 'Each boutique fulfils its own part of an order. Sellers are paid after the platform commission is deducted.', ar: 'ينفّذ كل بوتيك جزءه من الطلب، ويُدفع للبائعين بعد خصم عمولة المنصة.' },
      ] },
      { h: { en: 'Boutiques', ar: 'البوتيكات' }, p: [
        { en: 'A new boutique starts as pending and can publish products only after the platform approves it. The platform may suspend a boutique or unlist a product, and records the reason.', ar: 'يبدأ البوتيك الجديد قيد المراجعة ولا يستطيع نشر المنتجات إلا بعد اعتماده من المنصة. ويجوز للمنصة إيقاف بوتيك أو إخفاء منتج مع تسجيل السبب.' },
      ] },
      { h: { en: 'No warranty', ar: 'عدم وجود ضمان' }, p: [
        { en: 'This is a demonstration provided “as is”, without warranties of any kind. No binding commercial agreement is formed by using it.', ar: 'هذا عرض توضيحي يُقدَّم «كما هو» دون أي ضمانات. ولا ينشأ عن استخدامه أي اتفاق تجاري ملزم.' },
      ] },
    ]} />
  )
}

export function ShippingPage() {
  const { t } = useI18n()
  return (
    <Doc title={t.legal.shipping} sections={[
      { h: { en: 'Who ships', ar: 'من يتولى الشحن' }, p: [
        { en: 'Shipping is fulfilled by the individual boutiques. Carriers and delivery times vary by boutique and destination.', ar: 'تتولى البوتيكات تنفيذ الشحن، وتختلف شركات الشحن ومواعيد التسليم حسب البوتيك والوجهة.' },
      ] },
      { h: { en: 'Tracking your order', ar: 'تتبع طلبك' }, p: [
        { en: 'When a boutique ships its part of your order it adds a carrier and tracking number, which you can see under My orders. An order made of pieces from several boutiques can ship in several parcels.', ar: 'عندما يشحن البوتيك جزءه من طلبك يضيف شركة الشحن ورقم التتبع، وتجدهما ضمن «طلباتي». وقد يُشحن الطلب المكوّن من قطع من عدة بوتيكات في عدة طرود.' },
      ] },
      { h: { en: 'Delivery addresses', ar: 'عناوين التوصيل' }, p: [
        { en: 'Choose a saved address at checkout. Manage your addresses under My account → Addresses.', ar: 'اختر أحد عناوينك المحفوظة عند إتمام الطلب، وأدِر عناوينك من «حسابي ← العناوين».' },
      ] },
    ]} />
  )
}

export function ReturnsPage() {
  const { t } = useI18n()
  return (
    <Doc title={t.legal.returns} sections={[
      { h: { en: 'Returns and refunds', ar: 'الإرجاع والاسترداد' }, p: [
        { en: 'Return windows and conditions are set per boutique. When a return is approved, the refund goes back to the original payment method.', ar: 'تحدد كل بوتيك فترة الإرجاع وشروطه. وعند الموافقة على الإرجاع يُرد المبلغ إلى وسيلة الدفع الأصلية.' },
        { en: 'Requesting a return directly from your account is not available yet in this demonstration; please use the contact page for any return question.', ar: 'طلب الإرجاع مباشرة من الحساب غير متاح بعد في هذا العرض التوضيحي؛ يرجى استخدام صفحة التواصل لأي استفسار عن الإرجاع.' },
      ] },
      { h: { en: 'Cancelled and unpaid orders', ar: 'الطلبات الملغاة وغير المدفوعة' }, p: [
        { en: 'Orders that are not paid within 10 minutes are cancelled automatically. If a payment still arrives for a cancelled order it is refunded in full.', ar: 'تُلغى الطلبات غير المدفوعة خلال 10 دقائق تلقائياً. وإذا وصلت دفعة لطلب ملغى فإنها تُسترد بالكامل.' },
      ] },
    ]} />
  )
}

export function FaqPage() {
  const { t } = useI18n()
  const qa: [Bi, Bi][] = [
    [{ en: 'Is this a real shop?', ar: 'هل هذا متجر حقيقي؟' }, { en: 'No. VALOIR is a demonstration marketplace. Products are illustrative and payments run in Stripe test mode.', ar: 'لا. فالوار سوق توضيحي؛ المنتجات تمثيلية والمدفوعات تعمل بوضع الاختبار في Stripe.' }],
    [{ en: 'How do I become a seller?', ar: 'كيف أصبح بائعاً؟' }, { en: 'Register through “Open a boutique”. Your boutique starts as pending until the platform approves it, then you can publish products.', ar: 'سجّل عبر «افتح بوتيكك». تبدأ حالة البوتيك قيد المراجعة حتى يعتمدها فريق المنصة، وبعدها يمكنك نشر المنتجات.' }],
    [{ en: 'How long is my cart item reserved?', ar: 'كم تُحجز القطعة بعد إنشاء الطلب؟' }, { en: 'Stock is reserved for 10 minutes after you place an order. If payment is not completed, the order is cancelled and the stock is released.', ar: 'يُحجز المخزون 10 دقائق بعد إنشاء الطلب، وإذا لم يكتمل الدفع يُلغى الطلب ويُعاد المخزون.' }],
    [{ en: 'Can I pay with a real card?', ar: 'هل أستطيع الدفع ببطاقة حقيقية؟' }, { en: 'No. Use only Stripe test cards; no real payment is processed.', ar: 'لا. استخدم بطاقات الاختبار فقط؛ لا تتم أي معاملة حقيقية.' }],
    [{ en: 'Which languages and themes are supported?', ar: 'ما اللغات والأوضاع المدعومة؟' }, { en: 'English and Arabic (with right-to-left layout), in light and dark mode. Your choice is remembered on your device.', ar: 'العربية والإنجليزية (مع اتجاه من اليمين إلى اليسار) بالوضعين الفاتح والداكن، ويُحفظ اختيارك على جهازك.' }],
    [{ en: 'How do I track an order?', ar: 'كيف أتتبع طلباً؟' }, { en: 'Open My account → My orders and select an order to see its progress and tracking number.', ar: 'افتح «حسابي ← طلباتي» واختر الطلب لترى تقدمه ورقم التتبع.' }],
  ]
  return (
    <Doc title={t.legal.faq}>
      {qa.map(([q, a]) => <FaqItem key={q.en} q={q} a={a} />)}
    </Doc>
  )
}
function FaqItem({ q, a }: { q: Bi; a: Bi }) {
  const { lang } = useI18n()
  return (
    <section className="card p-5">
      <h2 className="font-display text-lg font-semibold">{lang === 'ar' ? q.ar : q.en}</h2>
      <p className="mt-2 text-[15px] leading-relaxed" style={{ color: 'var(--muted)' }}>{lang === 'ar' ? a.ar : a.en}</p>
    </section>
  )
}

export function ContactPage() {
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  return (
    <Doc title={t.legal.contact}>
      <section className="card space-y-4 p-6">
        {CONTACT_EMAIL ? (
          <>
            <p className="text-[15px]" style={{ color: 'var(--muted)' }}>{ar ? 'للاستفسارات أو لطلب حذف بيانات حسابك التجريبي، راسلنا على:' : 'For questions, or to request removal of your demo account data, write to:'}</p>
            <a href={`mailto:${CONTACT_EMAIL}`} className="btn-gold px-6 py-2.5"><Mail className="h-4 w-4" />{CONTACT_EMAIL}</a>
          </>
        ) : (
          <p className="text-[15px] leading-relaxed" style={{ color: 'var(--muted)' }}>
            {ar
              ? 'هذا عرض توضيحي ولا يوجد صندوق بريد دعم نشط. للاستفسار عن المشروع تواصل مع صاحبه عبر معرض أعماله.'
              : 'This is a demonstration and no support inbox is monitored. To ask about the project, contact its author through the portfolio it is part of.'}
          </p>
        )}
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          {ar ? 'قد تجد إجابتك هنا: ' : 'You may find your answer here: '}
          <Link to="/legal/faq" className="font-semibold" style={{ color: 'var(--accent-strong)' }}>{t.legal.faq}</Link>
          {' · '}<Link to="/legal/returns" className="font-semibold" style={{ color: 'var(--accent-strong)' }}>{t.legal.returns}</Link>
        </p>
      </section>
    </Doc>
  )
}
