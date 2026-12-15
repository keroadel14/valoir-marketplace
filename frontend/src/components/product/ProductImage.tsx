import { useEffect, useState } from 'react'
import { LogoMark } from '@/components/brand/Logo'

/**
 * Product picture: the real photo when there is one, otherwise the local illustration, otherwise a branded placeholder.
 * Each step is tried only if the previous one failed to load.
 */
export function ProductImage({ src, fallback, alt, className }: { src?: string; fallback?: string; alt: string; className?: string }) {
  const sources = [src, fallback].filter((x): x is string => !!x)
  const [index, setIndex] = useState(0)
  useEffect(() => setIndex(0), [src, fallback])

  if (index >= sources.length) {
    return (
      <div role="img" aria-label={alt} className={className} style={{ display: 'grid', placeItems: 'center', background: 'linear-gradient(135deg, var(--surface-2), var(--surface-soft))' }}>
        <LogoMark size={44} className="opacity-40" />
      </div>
    )
  }
  return <img src={sources[index]} alt={alt} loading="lazy" className={className} onError={() => setIndex((i) => i + 1)} />
}
