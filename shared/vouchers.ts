export type VoucherScope = 'order' | 'shipping'

export interface Voucher {
  id: string
  code: string
  scope: VoucherScope
  discountType: 'percent' | 'fixed'
  value: number
  minOrderValue: number
  maxDiscount: number | null
  usageLimit: number
  usedCount: number
  startsAt: string
  expiredAt: string
  isActive: boolean
}

export interface UserVoucher {
  id: string
  userId: string
  voucherId: string
  receivedAt: string
}

export interface AppliedVoucher {
  claimId: string
  voucherId: string
  code: string
  scope: VoucherScope
  amount: number
}

export interface VoucherOrder {
  id: string
  userId: string
  status: string
  paymentMethod: string
  paymentStatus: string
  checkoutStatus?: string
  vouchers?: AppliedVoucher[]
}

export interface VoucherData {
  vouchers: Voucher[]
  claims: UserVoucher[]
  orders: VoucherOrder[]
}

export const voucherMoney = (value: number) => value.toLocaleString('vi-VN') + ' đ'

function usesVoucher(order: VoucherOrder) {
  return order.checkoutStatus === 'complete' && (order.paymentMethod === 'cod' || order.paymentStatus === 'paid')
}

function holdsVoucher(order: VoucherOrder) {
  return usesVoucher(order) || (order.status !== 'cancelled' && order.paymentMethod === 'vnpay' && order.paymentStatus !== 'failed')
}

export function voucherReason(voucher: Voucher, orders: VoucherOrder[], claim?: UserVoucher, subtotal?: number, excludeOrderId?: string, now = Date.now()) {
  const related = orders.filter((order) => order.id !== excludeOrderId && order.vouchers?.some((item) => item.voucherId === voucher.id))
  if (claim) {
    const own = related.filter((order) => order.userId === claim.userId && order.vouchers?.some((item) => item.claimId === claim.id))
    if (own.some(usesVoucher)) return 'Bạn đã sử dụng mã này.'
    if (own.some(holdsVoucher)) return 'Mã đang được giữ cho một đơn chờ thanh toán.'
  }
  if (!voucher.isActive) return 'Mã đã ngừng áp dụng.'
  if (!Number.isFinite(Date.parse(voucher.startsAt)) || !Number.isFinite(Date.parse(voucher.expiredAt))) return 'Thời hạn mã không hợp lệ.'
  if (now < Date.parse(voucher.startsAt)) return 'Mã chưa đến thời gian sử dụng.'
  if (now >= Date.parse(voucher.expiredAt)) return 'Mã đã hết hạn.'
  if (!['order', 'shipping'].includes(voucher.scope) || !['percent', 'fixed'].includes(voucher.discountType) ||
      !Number.isSafeInteger(voucher.value) || voucher.value <= 0 || (voucher.discountType === 'percent' && voucher.value > 100) ||
      !Number.isSafeInteger(voucher.minOrderValue) || voucher.minOrderValue < 0 ||
      (voucher.maxDiscount !== null && (!Number.isSafeInteger(voucher.maxDiscount) || voucher.maxDiscount <= 0)) ||
      !Number.isSafeInteger(voucher.usageLimit) || !Number.isSafeInteger(voucher.usedCount) || voucher.usedCount < 0) return 'Điều kiện mã không hợp lệ.'
  // usedCount là lượt dùng có sẵn; đơn mới được đếm theo mã đã nhận để không cộng trùng khi thử lại.
  const held = new Set(related.filter(holdsVoucher).flatMap((order) => order.vouchers?.filter((item) => item.voucherId === voucher.id).map((item) => item.claimId) ?? []))
  if (voucher.usedCount + held.size >= voucher.usageLimit) return 'Mã đã hết lượt sử dụng.'
  if (subtotal !== undefined && subtotal < voucher.minOrderValue) return 'Mua thêm ' + voucherMoney(voucher.minOrderValue - subtotal) + ' để sử dụng.'
  if (subtotal !== undefined && subtotal <= 0) return 'Vui lòng chọn sản phẩm để áp dụng mã.'
  return ''
}

export function voucherAmount(voucher: Voucher, subtotal: number, shippingFee: number) {
  const base = voucher.scope === 'shipping' ? shippingFee : subtotal
  const amount = voucher.discountType === 'percent' ? Math.floor(base * voucher.value / 100) : voucher.value
  return Math.max(0, Math.min(base, amount, voucher.maxDiscount ?? amount))
}

export function voucherTitle(voucher: Voucher) {
  return (voucher.scope === 'shipping' ? 'Giảm phí giao hàng ' : 'Giảm ') + (voucher.discountType === 'percent' ? voucher.value + '%' : voucherMoney(voucher.value))
}

export function voucherTerms(voucher: Voucher) {
  return 'Đơn từ ' + voucherMoney(voucher.minOrderValue) +
    (voucher.maxDiscount ? ' · Giảm tối đa ' + voucherMoney(voucher.maxDiscount) : '') +
    ' · HSD ' + new Date(voucher.expiredAt).toLocaleDateString('vi-VN')
}
