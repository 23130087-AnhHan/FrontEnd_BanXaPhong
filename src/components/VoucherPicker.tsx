import { useId } from 'react'
import { Link } from 'react-router-dom'
import { voucherReason, voucherTerms, voucherTitle } from '../../shared/vouchers.ts'
import type { VoucherData, VoucherScope } from '../../shared/vouchers.ts'
import './VoucherPicker.css'

interface VoucherPickerProps {
  data: VoucherData
  selectedIds: string[]
  subtotal: number
  loading: boolean
  error: string
  busy: boolean
  notice: string
  onChange: (ids: string[]) => void
  onRefresh: () => void
}

export default function VoucherPicker({ data, selectedIds, subtotal, loading, error, busy, notice, onChange, onRefresh }: VoucherPickerProps) {
  const id = useId()
  function choose(scope: VoucherScope, claimId: string) {
    const remaining = selectedIds.filter((selected) => {
      const claim = data.claims.find((item) => item.id === selected)
      return data.vouchers.find((item) => item.id === claim?.voucherId)?.scope !== scope
    })
    onChange(claimId ? [...remaining, claimId] : remaining)
  }

  return (
    <div className="voucher-picker">
      <details onToggle={(event) => { if (event.currentTarget.open) onRefresh() }}>
        <summary>Chọn mã ưu đãi {selectedIds.length > 0 && <span>({selectedIds.length}/2)</span>}</summary>
        <p className="voucher-picker-note">Mỗi đơn dùng tối đa một mã giảm đơn và một mã giảm phí giao hàng. Điều kiện tính theo tiền hàng trước giảm.</p>
        {loading && <p role="status">Đang tải mã đã nhận...</p>}
        {error && <p role="alert">{error} <button type="button" onClick={onRefresh}>Thử lại</button></p>}
        {(['order', 'shipping'] as const).map((scope) => {
          const claims = data.claims.filter((claim) => data.vouchers.some((voucher) => voucher.id === claim.voucherId && voucher.scope === scope))
          return (
            <fieldset key={scope} disabled={busy || loading || !!error}>
              <legend>{scope === 'order' ? 'Giảm tiền hàng' : 'Giảm phí giao hàng'}</legend>
              <label className="voucher-option">
                <input type="radio" name={id + scope} checked={!claims.some((claim) => selectedIds.includes(claim.id))} onChange={() => choose(scope, '')} />
                <span>Không sử dụng</span>
              </label>
              {claims.map((claim) => {
                const voucher = data.vouchers.find((item) => item.id === claim.voucherId)!
                const reason = voucherReason(voucher, data.orders, claim, subtotal)
                return (
                  <label className="voucher-option" key={claim.id} data-unavailable={!!reason}>
                    <input type="radio" name={id + scope} value={claim.id} disabled={!!reason} checked={selectedIds.includes(claim.id)} onChange={() => choose(scope, claim.id)} aria-describedby={id + claim.id} />
                    <span><strong>{voucher.code}</strong><span>{voucherTitle(voucher)}</span><small id={id + claim.id}>{voucherTerms(voucher)}{reason && <span className="voucher-option-reason">{reason}</span>}</small></span>
                  </label>
                )
              })}
              {!claims.length && !loading && !error && <p className="voucher-picker-note">Bạn chưa nhận mã trong nhóm này.</p>}
            </fieldset>
          )
        })}
        <Link to="/offer">Nhận thêm mã tại trang ưu đãi</Link>
      </details>
      {selectedIds.length > 0 && <p className="voucher-picker-note">Đang chọn: {data.vouchers.filter((voucher) => data.claims.some((claim) => claim.voucherId === voucher.id && selectedIds.includes(claim.id))).map((voucher) => voucher.code).join(' + ')}</p>}
      {notice && <p className="voucher-picker-notice" role="status">{notice}</p>}
    </div>
  )
}
