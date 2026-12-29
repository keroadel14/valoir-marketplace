import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertCircle, RefreshCw, Home } from 'lucide-react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

/**
 * Last line of defence for render errors. Shows a short, plain message to the user;
 * the technical error text is only shown in development builds.
 */
export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, error: null }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo)
  }

  private handleHome = () => {
    this.setState({ hasError: false, error: null })
    window.location.href = '/'
  }

  private handleReload = () => {
    this.setState({ hasError: false, error: null })
    window.location.reload()
  }

  public render() {
    if (!this.state.hasError) return this.props.children
    if (this.props.fallback) return this.props.fallback

    const ar = typeof document !== 'undefined' && document.documentElement.lang === 'ar'
    const t = ar
      ? { title: 'حصلت مشكلة في الصفحة دي', body: 'جرّب تعيد تحميل الصفحة. لو المشكلة فضلت موجودة، ارجع للرئيسية وحاول تاني بعد شوية.', reload: 'إعادة التحميل', home: 'الرئيسية' }
      : { title: 'Something went wrong on this page', body: 'Try reloading the page. If it keeps happening, go back to the home page and try again later.', reload: 'Reload page', home: 'Go home' }

    return (
      <div role="alert" dir={ar ? 'rtl' : 'ltr'} className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex items-center justify-center p-6">
        <div className="card max-w-md w-full border border-[var(--border)] p-8 text-center">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-red-900/30 bg-red-950/20 text-red-400">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>

          <h1 className="font-display text-2xl tracking-tight">{t.title}</h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{t.body}</p>

          {import.meta.env.DEV && this.state.error && (
            <pre className="mt-4 overflow-auto rounded border border-stone-800 bg-stone-900/80 p-3 text-start font-mono text-[11px] text-stone-400 whitespace-pre-wrap break-words">
              {this.state.error.message || 'Unknown error'}
            </pre>
          )}

          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-champagne px-5 py-2.5 text-xs font-semibold text-charcoal transition-colors hover:bg-champagne/90 sm:w-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {t.reload}
            </button>
            <button
              type="button"
              onClick={this.handleHome}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[var(--border)] px-5 py-2.5 text-xs font-semibold text-[var(--text)] transition-colors hover:border-champagne sm:w-auto"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              {t.home}
            </button>
          </div>
        </div>
      </div>
    )
  }
}