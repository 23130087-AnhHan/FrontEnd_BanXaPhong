import type { CheckoutVariant } from './checkout.ts'

export function variantUnit(variant: CheckoutVariant) {
  return variant.unit || (variant.weightGrams > 0 ? variant.weightGrams + 'g' : 'Mặc định')
}

export function findCartVariant(item: { variantId?: string; unit?: string }, variants: CheckoutVariant[]) {
  if (item.variantId) return variants.find((variant) => variant.id === item.variantId)
  const unit = item.unit?.trim() ?? ''
  const weight = /^(\d+)\s*g$/i.exec(unit)
  if (weight) return variants.find((variant) => variant.weightGrams === Number(weight[1]))
  // Giỏ cũ ghi "bánh 100g" cho mọi sản phẩm, kể cả loại mặc định 50g/110g.
  if (!unit || ['bánh 100g', 'bánh', 'Mặc định'].includes(unit)) return variants.find((variant) => variant.isDefault) ?? variants[0]
  return undefined
}
