import type { AccountOrder } from '../../../api/orderApi'
import { formatMoney } from '../../../api/orderApi'
import type { SelectedReturnItem } from './ReturnProducts'
import './ExpectedMoney.css'

export default function ExpectedMoney({
    order,
    selectedItems,
}: {
    order: AccountOrder
    selectedItems: SelectedReturnItem[]
}) {
    const estimatedRefund = selectedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
    const shippingDiscount = order.shippingDiscount ?? 0

    return (
        <div className="expected-card">
            <div className="expected-header">
                <h3>Số tiền dự kiến</h3>
            </div>

            <div className="expected-subtotal">
                <span>Tạm tính:</span>
                <strong>{formatMoney(estimatedRefund)}</strong>
            </div>

            <div className="expected-note">
                <h5>Ước tính trước điều chỉnh</h5>
                <p>
                    Chưa điều chỉnh ưu đãi và phí vận chuyển. Số tiền hoàn cuối cùng sẽ được
                    Saponi xác nhận sau khi kiểm tra yêu cầu.
                </p>
            </div>

            <div className="expected-origin">
                <h5>Thanh toán của đơn gốc</h5>

                <div className="origin-row">
                    <span>Giá trị {order.quantity} sản phẩm</span>
                    <span>{formatMoney(order.subtotal)}</span>
                </div>

                <div className="origin-row">
                    <span>Phí vận chuyển</span>
                    <span>{formatMoney(order.shippingFee)}</span>
                </div>

                {order.discount > 0 && (
                    <div className="origin-row discount">
                        <span>Giảm giá voucher</span>
                        <span>-{formatMoney(order.discount)}</span>
                    </div>
                )}

                {shippingDiscount > 0 && (
                    <div className="origin-row discount">
                        <span>Giảm phí giao hàng</span>
                        <span>-{formatMoney(shippingDiscount)}</span>
                    </div>
                )}

                <div className="origin-row">
                    <span>Đã thanh toán</span>
                    <strong>{formatMoney(order.totalAmount)}</strong>
                </div>
            </div>
        </div>
    )
}
