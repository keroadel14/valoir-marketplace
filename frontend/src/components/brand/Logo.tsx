import { useId } from 'react'
import { Link } from 'react-router-dom'

/** The VALOIR "V" monogram in champagne gold. */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F3D79A" />
          <stop offset=".5" stopColor="#CFA047" />
          <stop offset="1" stopColor="#9B6D22" />
        </linearGradient>
      </defs>
      <path d="M3 7h11.5L24 30.5 33.5 7H45L29 43H19z" fill={`url(#${id}-g)`} />
      <path d="M14.5 7 24 30.5 33.5 7" fill="none" stroke="#FFF3D6" strokeOpacity=".55" strokeWidth="1.2" />
    </svg>
  )
}

export function Logo({
  to = '/',
  onDark = true,
  compact = false,
  size = 30,
}: {
  to?: string
  onDark?: boolean
  compact?: boolean
  size?: number
}) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5" aria-label="VALOIR">
      <LogoMark size={size} />
      {!compact && (
        <span
          className="whitespace-nowrap font-display text-[20px] font-semibold leading-none tracking-[0.16em] sm:text-[22px]"
          style={{ color: onDark ? '#F4EDE1' : 'var(--text)' }}
        >
          VALOIR
        </span>
      )}
    </Link>
  )
}
