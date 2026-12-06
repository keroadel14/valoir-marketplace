/** Mirrors Valoir.Application.Catalog.PublicVariantDto. */
export interface ProductVariant {
  id: string
  sku: string
  colorName?: string | null
  size?: string | null
  availableQuantity: number
  priceOverride?: number | null
}

const distinct = (xs: (string | null | undefined)[]) =>
  Array.from(new Set(xs.filter((x): x is string => !!x)))

export const colorsOf = (vs: ProductVariant[]) => distinct(vs.map((v) => v.colorName))
export const sizesOf = (vs: ProductVariant[]) => distinct(vs.map((v) => v.size))

export const inStock = (v: ProductVariant) => v.availableQuantity > 0

/** The variant shown before the buyer chooses anything: first in-stock one, else the first. */
export function defaultVariant(vs: ProductVariant[]): ProductVariant | undefined {
  return vs.find(inStock) ?? vs[0]
}

/** Exact match on the chosen colour/size (an attribute a product doesn't use is ignored). */
export function findVariant(
  vs: ProductVariant[],
  color: string | null | undefined,
  size: string | null | undefined,
): ProductVariant | undefined {
  return vs.find((v) => (v.colorName ?? null) === (color ?? null) && (v.size ?? null) === (size ?? null))
}

export const variantLabel = (v?: ProductVariant) =>
  v ? [v.colorName, v.size].filter(Boolean).join(' / ') : ''
