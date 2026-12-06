import { useI18n } from '@/i18n'

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  const { t } = useI18n()
  return (
    <div className="container-lux prose-invert max-w-3xl py-14">
      <p className="mb-2 text-xs uppercase tracking-wider text-champagne">{t.legal.draft}</p>
      <h1 className="section-title mb-8">{title}</h1>
      <div className="space-y-4 text-sm leading-relaxed text-[var(--muted)]">{children}</div>
    </div>
  )
}

export function PrivacyPage() {
  const { t, lang } = useI18n()
  return (
    <Shell title={t.legal.privacy}>
      <p>{lang === 'ar' ? 'تعالج فالوار بيانات الحسابات والطلبات والبيانات التقنية لتشغيل السوق. تتم معالجة المدفوعات عبر Stripe، ولا تحتفظ فالوار ببيانات البطاقات.' : 'VALOIR processes account, order, and technical data to operate the marketplace. Payments are processed by Stripe; card data is not stored by VALOIR.'}</p>
      <p>{lang === 'ar' ? '[عنصر مطلوب: الاسم القانوني للكيان والاختصاص القضائي وبيانات مسؤول حماية البيانات]' : '[PLACEHOLDER: legal entity name, jurisdiction, DPO contact]'}</p>
      <p>{lang === 'ar' ? 'يجوز للمستخدمين طلب الوصول إلى بياناتهم أو حذفها وفقًا للقوانين المعمول بها. تتطلب هذه المسودة مراجعة قانونية قبل الاستخدام الفعلي.' : 'Users may request access or deletion subject to applicable law. This draft requires legal review before production use.'}</p>
    </Shell>
  )
}

export function TermsPage() {
  const { t, lang } = useI18n()
  return (
    <Shell title={t.legal.terms}>
      <p>{lang === 'ar' ? 'باستخدام فالوار، فإنك توافق على قواعد السوق للمشترين والبائعين، بما يشمل دقة بيانات المنتجات ومشروعية السلع وعدم تجاوز نظام الدفع الخاص بالمنصة.' : 'By using VALOIR you agree to marketplace rules for buyers and sellers, including accurate listings, lawful goods, and non-circumvention of platform payments.'}</p>
      <p>{lang === 'ar' ? '[عنصر مطلوب: القانون الحاكم وآلية تسوية النزاعات]' : '[PLACEHOLDER: governing law, dispute resolution]'}</p>
    </Shell>
  )
}

export function ShippingPage() {
  const { t, lang } = useI18n()
  return (
    <Shell title={t.legal.shipping}>
      <p>{lang === 'ar' ? 'تتولى البوتيكات تنفيذ عمليات الشحن. تختلف مواعيد التسليم وشركات الشحن حسب البائع والوجهة.' : 'Shipping is fulfilled by individual boutiques. Delivery times and carriers vary by seller and destination.'}</p>
    </Shell>
  )
}

export function ReturnsPage() {
  const { t, lang } = useI18n()
  return (
    <Shell title={t.legal.returns}>
      <p>{lang === 'ar' ? 'تحدد كل بوتيك فترة الإرجاع وشروطه ضمن سياسة المنصة. وعند الموافقة، تتم معالجة المبالغ المستردة عبر وسيلة الدفع الأصلية.' : 'Return windows and conditions are set per boutique within platform policy. Refunds are processed through the original payment method when approved.'}</p>
    </Shell>
  )
}

export function AboutPage() {
  const { t, lang } = useI18n()
  return (
    <Shell title={t.legal.about}>
      <p>{lang === 'ar' ? 'تربط فالوار المشترين الباحثين عن التميز بالبوتيكات الفاخرة المستقلة والمصممين وصنّاع المجوهرات حول العالم.' : 'VALOIR connects discerning buyers with independent luxury boutiques, designers, and jewelers worldwide.'}</p>
    </Shell>
  )
}

export function FaqPage() {
  const { t, lang } = useI18n()
  return (
    <Shell title={t.legal.faq}>
      <p><strong>{lang === 'ar' ? 'كيف أصبح بائعًا؟' : 'How do I become a seller?'}</strong> {lang === 'ar' ? 'سجّل من خلال خيار البيع على فالوار. تبدأ حالة البوتيك قيد المراجعة حتى التحقق منه.' : 'Register via Sell on VALOIR. Your boutique starts as Pending until verified.'}</p>
      <p><strong>{lang === 'ar' ? 'هل التقييمات موثقة؟' : 'Are reviews verified?'}</strong> {lang === 'ar' ? 'يمكن للمشترين المؤهلين فقط إرسال تقييمات المنتجات عند تفعيل واجهة التقييمات.' : 'Only eligible purchasers can submit product reviews when the review API is enabled.'}</p>
    </Shell>
  )
}

export function ContactPage() {
  const { t, lang } = useI18n()
  return (
    <Shell title={t.legal.contact}>
      <p>{lang === 'ar' ? '[عنصر مطلوب: بريد الدعم الإلكتروني والمدة المتوقعة للرد]' : '[PLACEHOLDER: support email, response times]'}</p>
    </Shell>
  )
}
