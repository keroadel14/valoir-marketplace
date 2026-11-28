import React, { Component, ErrorInfo, ReactNode } from 'react'
import { AlertCircle, RefreshCw, Home } from 'lucide-react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo)
  }

  public handleReset = () => {
    this.setState({ hasError: false, error: null })
    window.location.href = '/'
  }

  public handleReload = () => {
    this.setState({ hasError: false, error: null })
    window.location.reload()
  }

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex items-center justify-center p-6">
          <div className="card max-w-lg w-full border border-[var(--border)] p-8 text-center shadow-xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-950/20 text-red-400 border border-red-900/30 mb-5">
              <AlertCircle className="h-7 w-7" />
            </div>

            <span className="font-mono text-xs uppercase tracking-widest text-champagne">
              Application Resilience
            </span>

            <h1 className="mt-2 font-display text-3xl tracking-tight">
              A Momentary Disruption
            </h1>

            <p className="mt-3 text-xs leading-relaxed text-[var(--muted)] font-serif">
              An unexpected exception was safely intercepted by the platform resilience layer. No data or transactions were compromised.
            </p>

            {this.state.error && (
              <div className="mt-4 rounded bg-stone-900/80 p-3 text-start border border-stone-800">
                <p className="font-mono text-[11px] text-stone-400 break-words">
                  {this.state.error.message || 'Unknown runtime exception'}
                </p>
              </div>
            )}

            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-md bg-champagne px-5 py-2.5 text-xs font-semibold text-charcoal hover:bg-champagne/90 transition-colors shadow-sm"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reload Page
              </button>

              <button
                type="button"
                onClick={this.handleReset}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-md border border-[var(--border)] px-5 py-2.5 text-xs font-semibold text-[var(--text)] hover:border-champagne transition-colors"
              >
                <Home className="h-3.5 w-3.5" />
                Return Home
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
