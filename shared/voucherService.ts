import { filterBy } from './checkout.ts'
import type { CheckoutContext } from './checkout.ts'
import { voucherAmount, voucherReason } from './vouchers.ts'
import type { AppliedVoucher, UserVoucher, Voucher, VoucherData, VoucherOrder } from './vouchers.ts'

export async function getVoucherData(context: CheckoutContext): Promise<VoucherData> {
  const [vouchers, claims, orders] = await Promise.all([
    context.request<Voucher[]>('/vouchers'),
    context.request<UserVoucher[]>('/userVouchers' + filterBy('userId', context.userId)),
    context.request<VoucherOrder[]>('/orders'),
  ])
  context.checkUser()
  return { vouchers, claims: claims.filter((claim) => claim.userId === context.userId), orders }
}

export async function resolveVouchers(claimIds: string[] = [], subtotal: number, shippingFee: number, context: CheckoutContext, orderId?: string): Promise<AppliedVoucher[]> {
  if (!Array.isArray(claimIds) || claimIds.length > 2 || claimIds.some((id) => typeof id !== 'string') || new Set(claimIds).size !== claimIds.length) {
    throw new Error('Chỉ được chọn một mã giảm đơn và một mã giảm phí giao hàng.')
  }
  if (!claimIds.length) return []
  const data = await getVoucherData(context)
  const applied: AppliedVoucher[] = []
  for (const id of claimIds) {
    const claim = data.claims.find((item) => item.id === id)
    const voucher = data.vouchers.find((item) => item.id === claim?.voucherId)
    if (!claim || !voucher) throw new Error('Không tìm thấy mã đã nhận của tài khoản này.')
    const reason = voucherReason(voucher, data.orders, claim, subtotal, orderId)
    if (reason) throw new Error(voucher.code + ': ' + reason)
    if (applied.some((item) => item.scope === voucher.scope)) throw new Error('Mỗi đơn chỉ dùng một mã giảm đơn và một mã giảm phí giao hàng.')
    applied.push({ claimId: claim.id, voucherId: voucher.id, code: voucher.code, scope: voucher.scope, amount: voucherAmount(voucher, subtotal, shippingFee) })
  }
  return applied
}
