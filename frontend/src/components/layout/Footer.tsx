import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { Logo } from '@/components/brand/Logo'

export function Footer() {
  const { t, lang } = useI18n()
  const isAr = lang === 'ar'
  const col = 'space-y-2.5 text-sm'
  const a = 'block text-[#b9ad98] transition hover:text-[color:var(--gold-light)]'
  const h = 'mb-4 text-[11px] font-bold uppercase tracking-[0.22em] text-[color:var(--gold-light)]'
  return (
    <footer className="mt-24" style={{ background: 'var(--nav-bg)', color: 'var(--nav-text)' }}>
      <div className="container-lux grid gap-10 py-14 md:grid-cols-12">
        <div className="md:col-span-4">
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-6 text-[#b9ad98]">
            {isAr ? 'سوق فاخر يجمع بوتيكات مستقلة وعلامات مختارة بعناية في تجربة تسوق واحدة.' : 'A premium marketplace bringing independent boutiques and curated brands into one shopping experience.'}
          </p>
          <Link to="/register/seller" className="btn-gold mt-5 px-5 py-2 text-[13px]">{t.nav.sellerLogin}</Link>
        </div>
        <div className={`md:col-span-2 ${col}`}>
          <p className={h}>{t.nav.shop}</p>
          <Link to="/shop" className={a}>{t.nav.shop}</Link>
          <Link to="/categories" className={a}>{t.nav.categories}</Link>
          <Link to="/brands" className={a}>{t.nav.brands}</Link>
          <Link to="/sellers" className={a}>{t.nav.sellers}</Link>
        </div>
        <div className={`md:col-span-3 ${col}`}>
          <p className={h}>{isAr ? 'الدعم' : 'Support'}</p>
          <Link to="/help" className={a}>{t.nav.help}</Link>
          <Link to="/legal/faq" className={a}>{t.legal.faq}</Link>
          <Link to="/legal/contact" className={a}>{t.legal.contact}</Link>
          <Link to="/about" className={a}>{t.legal.about}</Link>
        </div>
        <div className={`md:col-span-3 ${col}`}>
          <p className={h}>{isAr ? 'قانوني' : 'Legal'}</p>
          <Link to="/legal/privacy" className={a}>{t.legal.privacy}</Link>
          <Link to="/legal/terms" className={a}>{t.legal.terms}</Link>
          <Link to="/legal/shipping" className={a}>{t.legal.shipping}</Link>
          <Link to="/legal/returns" className={a}>{t.legal.returns}</Link>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-[#8f8372]">
        © {new Date().getFullYear()} VALOIR. {isAr ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}
      </div>
    </footer>
  )
}
