import { useEffect, useReducer } from 'react'
import useVouchers from './useVouchers'
import { layNguoiDungHienTai } from '../api/authApi'
import { voucherAmount, voucherReason } from '../../shared/vouchers.ts'
import type { AppliedVoucher } from '../../shared/vouchers.ts'

interface Selection { userId: string; ids: string[]; notice: string }
const storageKey = (userId: string) => 'saponi-vouchers:' + userId

function readSelection(userId: string): Selection {
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(storageKey(userId)) ?? '[]')
    if (Array.isArray(ids) && ids.length <= 2 && ids.every((id) => typeof id === 'string')) return { userId, ids: [...new Set(ids)], notice: '' }
  } catch {}
  return { userId, ids: [], notice: '' }
}

export type VoucherSelection = ReturnType<typeof useVoucherSelection>

export function clearVoucherSelection(userId: string) {
  try { sessionStorage.removeItem(storageKey(userId)) } catch {}
}

export default function useVoucherSelection(subtotal: number, shippingFee: number, ready = true) {
  const wallet = useVouchers()
  const { userId, data, loading, error } = wallet
  const [selection, replaceSelection] = useReducer((_previous: Selection, next: Selection) => next, layNguoiDungHienTai()?.id ?? '', readSelection)
  const chosen = selection.userId === userId ? selection.ids : []
  const applied: AppliedVoucher[] = []
  for (const id of chosen) {
    const claim = data.claims.find((item) => item.id === id)
    const voucher = data.vouchers.find((item) => item.id === claim?.voucherId)
    if (claim && voucher && !voucherReason(voucher, data.orders, claim, subtotal) && !applied.some((item) => item.scope === voucher.scope)) {
      applied.push({ claimId: id, voucherId: voucher.id, code: voucher.code, scope: voucher.scope, amount: voucherAmount(voucher, subtotal, shippingFee) })
    }
  }
  const validKey = JSON.stringify(applied.map((item) => item.claimId))
  const chosenKey = JSON.stringify(chosen)

  useEffect(() => {
    replaceSelection(readSelection(userId))
  }, [userId])

  useEffect(() => {
    if (loading || error || !ready || chosenKey === validKey) return
    const ids: string[] = JSON.parse(validKey)
    replaceSelection({ userId, ids, notice: 'Mã đã chọn không còn đủ điều kiện và đã được bỏ áp dụng. Vui lòng kiểm tra lại mã ưu đãi.' })
    try { sessionStorage.setItem(storageKey(userId), validKey) } catch {}
  }, [userId, loading, error, ready, chosenKey, validKey])

  function choose(ids: string[]) {
    replaceSelection({ userId, ids, notice: '' })
    try { sessionStorage.setItem(storageKey(userId), JSON.stringify(ids)) } catch {}
  }

  return {
    ...wallet, choose, applied, selectedIds: applied.map((item) => item.claimId),
    notice: selection.userId === userId ? selection.notice : '',
    discount: applied.find((item) => item.scope === 'order')?.amount ?? 0,
    shippingDiscount: applied.find((item) => item.scope === 'shipping')?.amount ?? 0,
  }
}
