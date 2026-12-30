import axios, { type AxiosError } from 'axios'
import { useAuth } from '@/stores/auth'
import { DEMO_READ_ONLY_CODE, demoReadOnlyMessage } from '@/utils/demo'

const baseURL = import.meta.env.VITE_API_URL || '/api/v1'

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = useAuth.getState().user?.accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// One refresh at a time. The server rotates refresh tokens and treats a token used twice as
// stolen (it ends every session), so parallel 401s must share a single refresh request.
let refreshing: Promise<string> | null = null

function refreshAccessToken(refreshToken: string): Promise<string> {
  if (!refreshing) {
    refreshing = axios
      .post(`${baseURL}/auth/refresh`, { refreshToken })
      .then(({ data }) => {
        useAuth.getState().setAuth(data)
        return data.accessToken as string
      })
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing!
}

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const config = error.config as (typeof error.config & { _retried?: boolean }) | undefined
    const isAuthCall = config?.url?.includes('/auth/')

    if (error.response?.status === 401 && config && !config._retried && !isAuthCall) {
      const refresh = useAuth.getState().user?.refreshToken
      if (refresh) {
        config._retried = true
        try {
          const accessToken = await refreshAccessToken(refresh)
          config.headers.Authorization = `Bearer ${accessToken}`
          return api.request(config)
        } catch {
          useAuth.getState().logout()
        }
      }
    }
    return Promise.reject(error)
  },
)

export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const d = err.response?.data as
      | { title?: string; detail?: string; message?: string; code?: string; errors?: Record<string, string[]> }
      | string
    if (typeof d === 'string') return d
    if (d?.code === DEMO_READ_ONLY_CODE) return demoReadOnlyMessage(document.documentElement.lang)
    if (d?.errors) {
      const first = Object.values(d.errors).flat()[0]
      if (first) return first
    }
    return d?.detail || d?.title || d?.message || err.message
  }
  if (err instanceof Error) return err.message
  return 'Unknown error'
}