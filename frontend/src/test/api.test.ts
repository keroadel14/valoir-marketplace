import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return { ...actual, api: { get: vi.fn() } }
})

import { api, getErrorMessage } from '@/api/client'
import { catalogApi } from '@/api/catalog'

const get = vi.mocked(api.get)

function httpError(status: number, data: unknown = {}) {
  const err = new AxiosError('Request failed', String(status))
  err.response = { status, data } as AxiosResponse
  return err
}

beforeEach(() => vi.clearAllMocks())

describe('getErrorMessage', () => {
  it('prefers the first validation error', () => {
    expect(getErrorMessage(httpError(400, { errors: { Title: ['Title is required.'] }, title: 'Validation' }))).toBe(
      'Title is required.',
    )
  })
  it('falls back to detail, then title, then message', () => {
    expect(getErrorMessage(httpError(400, { detail: 'Boutique not approved' }))).toBe('Boutique not approved')
    expect(getErrorMessage(httpError(500, { title: 'Server error' }))).toBe('Server error')
    expect(getErrorMessage(httpError(400, { message: 'Nope' }))).toBe('Nope')
  })
  it('handles plain strings, Errors and unknown values', () => {
    expect(getErrorMessage(httpError(400, 'plain text'))).toBe('plain text')
    expect(getErrorMessage(new Error('boom'))).toBe('boom')
    expect(getErrorMessage(42)).toBe('Unknown error')
  })
})

describe('catalogApi.list states', () => {
  it('maps a live API response and marks the source as api', async () => {
    get.mockResolvedValue({
      data: {
        items: [{
          id: 'p1', boutiqueId: 'b1', boutiqueName: 'Maison', boutiqueSlug: 'maison', title: 'Cape', slug: 'cape',
          basePrice: 10, isFeatured: true, createdAt: '2026-01-01', availableStock: 3,
        }],
        page: 1, pageSize: 12, totalCount: 1,
      },
    })
    const res = await catalogApi.list()
    expect(res.source).toBe('api')
    expect(res.items[0]).toMatchObject({ id: 'p1', title: 'Cape', brand: 'Maison' })
    expect(res.totalPages).toBe(1)
  })

  it('treats an empty live catalog as really empty (not demo data)', async () => {
    get.mockResolvedValue({ data: { items: [], page: 1, pageSize: 12, totalCount: 0 } })
    const res = await catalogApi.list()
    expect(res.source).toBe('api')
    expect(res.items).toHaveLength(0)
  })

  it('returns an empty result for 4xx instead of demo data', async () => {
    get.mockRejectedValue(httpError(404))
    const res = await catalogApi.list()
    expect(res.source).toBe('api')
    expect(res.items).toHaveLength(0)
  })

  it('falls back to clearly-labelled demo data when the API is unreachable', async () => {
    get.mockRejectedValue(new AxiosError('Network Error'))
    const res = await catalogApi.list()
    expect(res.source).toBe('demo')
    expect(res.items.length).toBeGreaterThan(0)
  })
})

describe('catalogApi.getBySlug fallback', () => {
  it('flags demo fixtures so the UI can label them', async () => {
    get.mockRejectedValue(new AxiosError('Network Error'))
    const list = await catalogApi.list()
    const p = await catalogApi.getBySlug(list.items[0].slug)
    expect(p?.isDemo).toBe(true)
  })
})
