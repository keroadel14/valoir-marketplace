import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Button } from '../components/ui/Button'
import { en } from '../i18n/en'
import { ar } from '../i18n/ar'

function getDeepKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([key, value]) => {
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return getDeepKeys(value as Record<string, unknown>, fullKey)
    }
    return [fullKey]
  })
}

describe('Smoke Test - Valoir Frontend Sanity', () => {
  it('loads English and Arabic translation dictionaries', () => {
    expect(en).toBeDefined()
    expect(ar).toBeDefined()
    expect(en.brand).toBe('VALOIR')
    expect(ar.brand).toBe('فالوار')
  })

  it('verifies Arabic dictionary has exact matching keys with English', () => {
    const enKeys = getDeepKeys(en as Record<string, unknown>).sort()
    const arKeys = getDeepKeys(ar as Record<string, unknown>).sort()

    const missingInAr = enKeys.filter((k) => !arKeys.includes(k))
    const extraInAr = arKeys.filter((k) => !enKeys.includes(k))

    expect(missingInAr).toEqual([])
    expect(extraInAr).toEqual([])
  })

  it('renders Button UI component correctly', () => {
    render(<Button>Click Valoir</Button>)
    const button = screen.getByRole('button', { name: /click valoir/i })
    expect(button).toBeInTheDocument()
  })
})
