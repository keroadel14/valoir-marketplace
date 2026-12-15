import { useId, useState } from 'react'
import { useWidth } from './useWidth'
import type { ChartPoint } from './AreaChart'

const PAD = { l: 52, r: 16, t: 14, b: 30 }

export function BarChart({ data, format = (n) => String(n), height = 260, ariaLabel }: {
  data: ChartPoint[]; format?: (n: number) => string; height?: number; ariaLabel: string
}) {
  const id = useId()
  const [box, W] = useWidth<HTMLDivElement>()
  const H = height
  const [hover, setHover] = useState<number | null>(null)
  if (data.length === 0) return null
  const rawMax = Math.max(0, ...data.map((d) => d.value))
  const p = Math.pow(10, Math.floor(Math.log10(rawMax || 1)))
  const n = (rawMax || 1) / p
  const max = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p
  const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b
  const slot = iw / data.length, bw = Math.min(34, slot * 0.58)
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(3, Math.floor(W / 80))))
  const topOf = (v: number) => PAD.t + ih - (v / max) * ih
  return (
    <div ref={box} className="relative w-full" style={{ direction: 'ltr' }}>
      <svg role="img" aria-label={ariaLabel} width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block max-w-full">
        <defs>
          <linearGradient id={`${id}-b`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--gold-light)" /><stop offset="1" stopColor="var(--gold)" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const y = PAD.t + ih - f * ih
          return (
            <g key={f}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} stroke="var(--border)" strokeDasharray="3 4" />
              <text x={PAD.l - 10} y={y + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{format(Math.round(max * f))}</text>
            </g>
          )
        })}
        {data.map((d, i) => {
          const h = (d.value / max) * ih
          const x = PAD.l + slot * i + (slot - bw) / 2
          return (
            <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
              <rect x={PAD.l + slot * i} y={PAD.t} width={slot} height={ih} fill="transparent" />
              <rect x={x} y={PAD.t + ih - h} width={bw} height={Math.max(h, d.value > 0 ? 2 : 0)} rx="6" fill={`url(#${id}-b)`} opacity={hover == null || hover === i ? 1 : 0.45} />
              {(i % labelEvery === 0 || i === data.length - 1) && (
                <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{d.label}</text>
              )}
            </g>
          )
        })}
      </svg>
      {hover != null && (
        <div className="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold shadow-elev"
          style={{ left: Math.min(Math.max(PAD.l + slot * hover + slot / 2, 50), W - 50), top: topOf(data[hover].value) - 8, background: 'var(--sb-bg)', color: '#f4ede1' }}>
          <span className="block text-[10px] font-medium opacity-70">{data[hover].label}</span>{format(data[hover].value)}
        </div>
      )}
    </div>
  )
}
