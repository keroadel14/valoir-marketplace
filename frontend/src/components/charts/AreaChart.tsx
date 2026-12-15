import { useId, useMemo, useState } from 'react'
import { smoothPath, useWidth } from './useWidth'

export interface ChartPoint { label: string; value: number }

const PAD = { l: 52, r: 16, t: 14, b: 30 }

function niceMax(v: number) {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p
}

/** Dependency-free, responsive area chart with a hover/touch tooltip. */
export function AreaChart({ data, format = (n) => String(n), height = 260, ariaLabel }: {
  data: ChartPoint[]; format?: (n: number) => string; height?: number; ariaLabel: string
}) {
  const id = useId()
  const [box, W] = useWidth<HTMLDivElement>()
  const H = height
  const [hover, setHover] = useState<number | null>(null)

  const { pts, ticks } = useMemo(() => {
    const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
    const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b
    const pts = data.map((d, i) => ({
      x: PAD.l + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw),
      y: PAD.t + ih - (d.value / max) * ih,
      ...d,
    }))
    return { pts, ticks: [0, 0.25, 0.5, 0.75, 1].map((f) => ({ v: max * f, y: PAD.t + ih - f * ih })) }
  }, [data, W, H])

  if (data.length === 0) return null
  const line = smoothPath(pts)
  const area = `${line} L${pts[pts.length - 1].x.toFixed(1)},${H - PAD.b} L${pts[0].x.toFixed(1)},${H - PAD.b} Z`
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(3, Math.floor(W / 90))))
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left
    let best = 0, d = Infinity
    pts.forEach((p, i) => { const dd = Math.abs(p.x - x); if (dd < d) { d = dd; best = i } })
    setHover(best)
  }
  const hp = hover != null ? pts[hover] : null

  return (
    <div ref={box} className="relative w-full" style={{ direction: 'ltr' }}>
      <svg role="img" aria-label={ariaLabel} width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block max-w-full touch-pan-y"
        onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--gold)" stopOpacity=".38" />
            <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={PAD.l} x2={W - PAD.r} y1={t.y} y2={t.y} stroke="var(--border)" strokeDasharray="3 4" />
            <text x={PAD.l - 10} y={t.y + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{format(Math.round(t.v))}</text>
          </g>
        ))}
        <path d={area} fill={`url(#${id}-a)`} />
        <path d={line} fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => (i % labelEvery === 0 || i === pts.length - 1) && (
          <text key={i} x={p.x} y={H - 8} fontSize="11" fill="var(--muted)" textAnchor={i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}>{p.label}</text>
        ))}
        {hp && (
          <g>
            <line x1={hp.x} x2={hp.x} y1={PAD.t} y2={H - PAD.b} stroke="var(--gold)" strokeOpacity=".5" />
            <circle cx={hp.x} cy={hp.y} r="5" fill="var(--surface)" stroke="var(--gold)" strokeWidth="2.5" />
          </g>
        )}
      </svg>
      {hp && (
        <div className="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold shadow-elev"
          style={{ left: Math.min(Math.max(hp.x, 50), W - 50), top: hp.y - 10, background: 'var(--sb-bg)', color: '#f4ede1' }}>
          <span className="block text-[10px] font-medium opacity-70">{hp.label}</span>{format(hp.value)}
        </div>
      )}
    </div>
  )
}
