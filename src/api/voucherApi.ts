import { accountRequest, currentUserId } from './accountApi'
import { getVoucherData } from '../../shared/voucherService.ts'
import { voucherReason } from '../../shared/vouchers.ts'
import type { UserVoucher, Voucher } from '../../shared/vouchers.ts'

export function voucherContext(expectedUserId = currentUserId()) {
  const userId = currentUserId()
  if (userId !== expectedUserId) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại mã ưu đãi.')
  return { userId, request: accountRequest, checkUser: () => {
    if (currentUserId() !== userId) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại mã ưu đãi.')
  } }
}

export const getVouchers = () => accountRequest<Voucher[]>('/vouchers')
export const getMyVouchers = (userId = currentUserId()) => getVoucherData(voucherContext(userId))

export async function receiveVoucher(voucherId: string, userId = currentUserId()): Promise<UserVoucher> {
  const context = voucherContext(userId)
  async function receive() {
    const data = await getVoucherData(context)
    const previous = data.claims.find((claim) => claim.voucherId === voucherId)
    if (previous) return previous
    const voucher = data.vouchers.find((item) => item.id === voucherId)
    if (!voucher) throw new Error('Không tìm thấy mã ưu đãi.')
    const reason = voucherReason(voucher, data.orders)
    if (reason) throw new Error(reason)
    context.checkUser()
    const claim = await accountRequest<UserVoucher>('/userVouchers', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: context.userId, voucherId, receivedAt: new Date().toISOString() }),
    })
    context.checkUser()
    return claim
  }
  return navigator.locks ? navigator.locks.request('saponi-voucher:' + context.userId + ':' + voucherId, receive) : receive()
}
