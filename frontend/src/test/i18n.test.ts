import { describe, it, expect } from 'vitest'
import { en } from '@/i18n/en'
import { ar } from '@/i18n/ar'
import { localizeStatus } from '@/utils/status'

/** Flattens nested dictionaries into "a.b.c" paths. */
function paths(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object') return [prefix]
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => paths(v, prefix ? `${prefix}.${k}` : k))
}

describe('i18n dictionaries', () => {
  it('English and Arabic have exactly the same keys', () => {
    const e = new Set(paths(en))
    const a = new Set(paths(ar))
    expect([...e].filter((k) => !a.has(k))).toEqual([]) // missing in Arabic
    expect([...a].filter((k) => !e.has(k))).toEqual([]) // missing in English
  })

  it('has no empty strings', () => {
    const empties = (d: unknown) =>
      paths(d).filter((p) => {
        const v = p.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], d)
        return typeof v === 'string' && v.trim() === ''
      })
    expect(empties(en)).toEqual([])
    expect(empties(ar)).toEqual([])
  })
})

describe('localizeStatus', () => {
  it('translates known API statuses without changing unknown ones', () => {
    expect(localizeStatus('Published', 'ar')).toBe('منشور')
    expect(localizeStatus('PAID', 'en')).toBe('Paid')
    expect(localizeStatus('PendingPayment', 'ar')).toBe('بانتظار الدفع')
    expect(localizeStatus('SomethingNew', 'ar')).toBe('SomethingNew') // unknown: shown as-is, never hidden
  })
  it('shows a dash for empty values', () => {
    expect(localizeStatus(null, 'en')).toBe('—')
    expect(localizeStatus('', 'ar')).toBe('—')
  })
})
