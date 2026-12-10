import { formatAddress } from '../../../api/accountApi'
import { formatMoney, paymentStatusLabels, type AccountOrder } from '../../../api/orderApi'
import NeedHelp from '../../OrderReturn/components/NeedHelp'
import './ShippingInfo.scss'

export default function ShippingInfo({ order }: { order: AccountOrder }) {
    const carrier = order.shippingCarrier || 'Chưa cập nhật đơn vị vận chuyển'
    const shippingMethod = order.shippingMethod === 'standard' ? 'Giao hàng tiêu chuẩn' : order.shippingMethod
    const paymentMethod = order.paymentMethod === 'vnpay' ? 'Thanh toán VNPay' : 'Thanh toán khi nhận hàng (COD)'
    const paymentStatus = paymentStatusLabels[order.paymentStatus] || 'Chưa thanh toán'

    return (
        <div className="shipping-card">
            <h3>Thông tin giao nhận</h3>

            <div className="shipping-section">
                <span className="section-label">NGƯỜI NHẬN</span>
                <h4>{order.shippingAddress.receiverName}</h4>
                <p>Số điện thoại: {order.shippingAddress.receiverPhone}</p>
                <p>{formatAddress(order.shippingAddress)}</p>
            </div>

            <div className="shipping-divider" />

            <div className="shipping-section">
                <span className="section-label">VẬN CHUYỂN &amp; THANH TOÁN</span>
                <p className="shipping-method">
                    {carrier} - {shippingMethod}{order.trackingCode ? ` · ${order.trackingCode}` : ''}
                </p>
                <p>{paymentMethod} · {paymentStatus}</p>

                <div className="total-price">
                    <span>Tổng thanh toán</span>
                    <strong>{formatMoney(order.totalAmount)}</strong>
                </div>
            </div>

            <div className="shipping-note">
                <span className="section-label">GHI CHÚ CHO ĐƠN HÀNG</span>
                <p>{order.note || 'Không có ghi chú.'}</p>
            </div>
            <NeedHelp />
        </div>
    )
}
