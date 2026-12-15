import { FormEvent, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { buyerApi } from '@/api/buyer'
import { getErrorMessage } from '@/api/client'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { useI18n } from '@/i18n'

const empty = {
  label: 'Home',
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  stateOrRegion: '',
  postalCode: '',
  countryCode: 'EG',
}

export function AddressesPage() {
  const { lang, t } = useI18n()
  const ar = lang === 'ar'
  const qc = useQueryClient()
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const refresh = () => qc.invalidateQueries({ queryKey: ['buyer-addresses'] })

  const list = useQuery({ queryKey: ['buyer-addresses'], queryFn: buyerApi.listAddresses })
  const onError = (e: unknown) => setError(getErrorMessage(e))

  const create = useMutation({
    mutationFn: () =>
      buyerApi.createAddress({
        label: form.label.trim() || 'Home',
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        line1: form.line1.trim(),
        line2: form.line2.trim() || undefined,
        city: form.city.trim(),
        stateOrRegion: form.stateOrRegion.trim() || undefined,
        postalCode: form.postalCode.trim(),
        countryCode: form.countryCode.trim().toUpperCase(),
        isDefault: (list.data?.length ?? 0) === 0,
      }),
    onSuccess: () => {
      setForm(empty)
      setError('')
      void refresh()
    },
    onError,
  })
  const remove = useMutation({ mutationFn: (id: string) => buyerApi.deleteAddress(id), onSuccess: refresh, onError })
  const makeDefault = useMutation({ mutationFn: (id: string) => buyerApi.setDefaultAddress(id), onSuccess: refresh, onError })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    create.mutate()
  }
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  return (
    <div className="space-y-8">
      <div><h1 className="font-display text-3xl font-semibold">{t.buyer.addresses}</h1><p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>{ar ? 'أين نوصّل طلباتك.' : 'Where we deliver your orders.'}</p></div>
      {error && <p role="alert" className="text-sm" style={{ color: 'var(--danger)' }}>{error}</p>}

      {list.isLoading ? (
        <div className="flex justify-center py-6"><Spinner /></div>
      ) : list.error ? (
        <p role="alert" className="text-sm" style={{ color: 'var(--danger)' }}>{getErrorMessage(list.error)}</p>
      ) : (list.data ?? []).length === 0 ? (
        <p className="text-sm text-[var(--muted)]">{ar ? 'لا توجد عناوين محفوظة حتى الآن.' : 'No saved addresses yet.'}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.data!.map((a) => (
            <li key={a.id} className="card space-y-1 p-5 text-sm" style={a.isDefault ? { borderColor: 'var(--gold)' } : undefined}>
              <p className="font-medium">
                {a.label} {a.isDefault && <span className="ms-2 text-xs text-champagne">{ar ? 'افتراضي' : 'Default'}</span>}
              </p>
              <p>{a.fullName} · {a.phone}</p>
              <p className="text-[var(--muted)]">
                {a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city} {a.postalCode}, {a.countryCode}
              </p>
              <div className="flex gap-3 pt-2 text-xs">
                {!a.isDefault && (
                  <button type="button" className="font-semibold" style={{ color: 'var(--accent-strong)' }} onClick={() => makeDefault.mutate(a.id)}>
                    {ar ? 'تعيين كافتراضي' : 'Make default'}
                  </button>
                )}
                <button type="button" className="font-semibold" style={{ color: 'var(--danger)' }} onClick={() => remove.mutate(a.id)}>
                  {ar ? 'حذف' : 'Delete'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="card grid gap-3 p-6 sm:grid-cols-2">
        <h3 className="font-display text-lg sm:col-span-2">{ar ? 'إضافة عنوان جديد' : 'Add an address'}</h3>
        <Input required placeholder={ar ? 'الاسم بالكامل' : 'Full name'} value={form.fullName} onChange={set('fullName')} />
        <Input required placeholder={ar ? 'رقم الهاتف' : 'Phone'} value={form.phone} onChange={set('phone')} />
        <Input required placeholder={ar ? 'العنوان بالتفصيل' : 'Address line 1'} value={form.line1} onChange={set('line1')} className="sm:col-span-2" />
        <Input placeholder={ar ? 'العنوان الإضافي (اختياري)' : 'Address line 2 (optional)'} value={form.line2} onChange={set('line2')} className="sm:col-span-2" />
        <Input required placeholder={ar ? 'المدينة' : 'City'} value={form.city} onChange={set('city')} />
        <Input placeholder={ar ? 'المحافظة / المنطقة' : 'State / region'} value={form.stateOrRegion} onChange={set('stateOrRegion')} />
        <Input required placeholder={ar ? 'الرمز البريدي' : 'Postal code'} value={form.postalCode} onChange={set('postalCode')} />
        <Input required maxLength={2} minLength={2} placeholder={ar ? 'كود الدولة (مثال EG)' : 'Country code (e.g. EG)'} value={form.countryCode} onChange={set('countryCode')} />
        <Input placeholder={ar ? 'نوع العنوان (المنزل، العمل...)' : 'Label (Home, Office…)'} value={form.label} onChange={set('label')} />
        <Button type="submit" disabled={create.isPending} className="sm:col-span-2">
          {ar ? 'حفظ العنوان' : 'Save address'}
        </Button>
      </form>
    </div>
  )
}
