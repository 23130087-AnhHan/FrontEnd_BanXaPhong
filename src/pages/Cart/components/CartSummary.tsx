import { Link } from 'react-router-dom'
import { faArrowRight } from '@fortawesome/free-solid-svg-icons/faArrowRight'
import Icon from '../../../components/Icon'
import VoucherPicker from '../../../components/VoucherPicker'
import useVoucherSelection from '../../../hooks/useVoucherSelection'
import { CHECKOUT_SHIPPING_FEE } from '../../../api/checkoutApi'
import './CartSummary.css'

interface CartSummaryProps {
  itemCount: number
  total: number
  busy: boolean
  selectedIds: string[]
  userId: string | null
}

export default function CartSummary({ itemCount, total, busy, selectedIds, userId }: CartSummaryProps) {
  const vouchers = useVoucherSelection(total, CHECKOUT_SHIPPING_FEE, !busy)
  return (
    <aside className="cart-summary" aria-labelledby="cart-summary-title">
      <h2 id="cart-summary-title">Tóm tắt đơn hàng</h2>

      <dl className="cart-costs">
        <div><dt>Tạm tính ({itemCount} sản phẩm)</dt><dd>{total.toLocaleString('vi-VN')} đ</dd></div>
        <div><dt>Giảm tiền hàng</dt><dd>-{vouchers.discount.toLocaleString('vi-VN')} đ</dd></div>
      </dl>

      <VoucherPicker data={vouchers.data} selectedIds={vouchers.selectedIds} subtotal={total} loading={vouchers.loading} error={vouchers.error} busy={busy} notice={vouchers.notice} onChange={vouchers.choose} onRefresh={vouchers.refresh} />

      <div className="cart-grand-total">
        <div><span>Tổng cộng</span><strong>{(total - vouchers.discount).toLocaleString('vi-VN')} đ</strong></div>
        <p>Chưa bao gồm phí vận chuyển.</p>
        {vouchers.shippingDiscount > 0 && <p>Mã vận chuyển giảm {vouchers.shippingDiscount.toLocaleString('vi-VN')} đ sẽ được tính ở bước thanh toán.</p>}
      </div>

      {busy || itemCount === 0 ? (
        <button type="button" className="cart-checkout" disabled>Tiến hành thanh toán <Icon icon={faArrowRight} /></button>
      ) : (
        <Link to="/thanh-toan" state={{ userId, cartItemIds: selectedIds }} className="cart-checkout">Tiến hành thanh toán <Icon icon={faArrowRight} /></Link>
      )}
    </aside>
  )
}
