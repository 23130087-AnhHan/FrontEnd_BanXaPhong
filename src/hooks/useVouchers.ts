import { useEffect, useState } from 'react'
import { layNguoiDungHienTai } from '../api/authApi'
import { getMyVouchers, getVouchers } from '../api/voucherApi'
import type { VoucherData } from '../../shared/vouchers.ts'

const empty: VoucherData = { vouchers: [], claims: [], orders: [] }

export default function useVouchers() {
  const [userId, setUserId] = useState(() => layNguoiDungHienTai()?.id ?? '')
  const [version, setVersion] = useState(0)
  const [state, setState] = useState({ userId, version: -1, data: empty, error: '' })
  const refresh = () => setVersion((value) => value + 1)

  useEffect(() => {
    const update = () => {
      setUserId(layNguoiDungHienTai()?.id ?? '')
      setVersion((value) => value + 1)
    }
    for (const event of ['auth-change', 'storage', 'voucher-change', 'focus']) window.addEventListener(event, update)
    return () => {
      for (const event of ['auth-change', 'storage', 'voucher-change', 'focus']) window.removeEventListener(event, update)
    }
  }, [])

  useEffect(() => {
    let active = true
    const request = userId ? Promise.resolve().then(() => getMyVouchers(userId)) : getVouchers().then((vouchers) => ({ ...empty, vouchers }))
    request.then((data) => {
      if (active) setState({ userId, version, data, error: '' })
    }).catch((error: unknown) => {
      if (active) setState({ userId, version, data: empty, error: error instanceof Error ? error.message : 'Chưa tải được mã ưu đãi.' })
    })
    return () => { active = false }
  }, [userId, version])

  return { userId, data: state.userId === userId ? state.data : empty, loading: state.userId !== userId || state.version !== version, error: state.userId === userId && state.version === version ? state.error : '', refresh }
}
