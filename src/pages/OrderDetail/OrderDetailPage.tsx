import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import type { AppDispatch, RootState } from '../../store/store'
import { buyAgain } from '../../store/cartSlice'
import { layNguoiDungHienTai } from '../../api/authApi'
import { canCancelOrder, formatMoney, getOrder } from '../../api/orderApi'
import type { AccountOrder } from '../../api/orderApi'
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons/faArrowLeft'
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark'
import { faRepeat } from '@fortawesome/free-solid-svg-icons/faRepeat'
import { faStar } from '@fortawesome/free-solid-svg-icons/faStar'
import Icon from '../../components/Icon'
import OrderRecipientInfo from './components/OrderRecipientInfo'
import OrderDetailProducts from './components/OrderDetailProducts'
import OrderPaymentSummary from './components/OrderPaymentSummary'
import './OrderDetailPage.css'

export default function OrderDetailPage() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const dispatch = useDispatch<AppDispatch>()
  const { status: cartStatus, saving } = useSelector((state: RootState) => state.cart)
  const [order, setOrder] = useState<AccountOrder | null>(null)
  const [loading, setLoading] = useState(Boolean(orderId))
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  async function handleBuyAgain() {
    if (!order) return
    const result = await dispatch(buyAgain(order.id))
    if (buyAgain.fulfilled.match(result) && layNguoiDungHienTai()?.id === order.userId) navigate('/gio-hang')
  }

  useEffect(() => {
    if (!orderId) return
    let active = true
    getOrder(orderId).then((data) => { if (active) setOrder(data) })
      .catch((error) => { if (active) setError(error instanceof Error ? error.message : 'Không tải được đơn hàng.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [orderId, reload])

  if (!order) return (
    <div className="order-detail-page">
      <div className="order-detail-container">
        <section className="order-detail-panel">
          {loading && <p role="status">Đang tải chi tiết đơn hàng...</p>}
          {error && <p className="account-error" role="alert">{error} <button type="button" disabled={loading} onClick={() => { setLoading(true); setError(''); setReload(reload + 1) }}>Thử lại</button></p>}
          {!loading && !error && <p>Chọn đơn hàng từ danh sách để xem chi tiết.</p>}
          <Link to="/tai-khoan/don-hang">Trở về danh sách đơn hàng</Link>
        </section>
      </div>
    </div>
  )

  return (
    <div className="order-detail-page">
      <div className="order-detail-container">
        <div className="order-detail-meta">
          <nav className="order-detail-breadcrumb" aria-label="Đường dẫn">
            <Link to="/tai-khoan/don-hang"><Icon icon={faArrowLeft} />Trở về danh sách đơn hàng</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">#{order.id}</span>
          </nav>
          <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString('vi-VN')}</time>
        </div>

        {order.status === 'shipping' && <div className="order-detail-tracking">
          <Link to={'/tai-khoan/don-hang/track?orderId=' + encodeURIComponent(order.id)} state={{ order }} className="order-detail-button">Theo dõi đơn hàng</Link>
        </div>}

        <OrderRecipientInfo order={order} />
        <OrderDetailProducts order={order} />
        <OrderPaymentSummary order={order} />

        {order.status === 'returned' && (order.returnReason || order.returnItems?.length || order.refundInfo) && (
          <section className="order-detail-panel" aria-labelledby="order-return-info-title">
            <div className="order-detail-panel-title">
              <h2 id="order-return-info-title">Thông tin trả hàng &amp; hoàn tiền</h2>
            </div>
            <dl className="order-detail-costs">
              {order.returnItems && order.returnItems.length > 0 && (
                <div>
                  <dt>Sản phẩm chọn trả</dt>
                  <dd>
                    {order.returnItems.map((item) => `${item.name || item.productId} (x${item.quantity})`).join(', ')}
                  </dd>
                </div>
              )}
              {order.returnReason && (
                <div>
                  <dt>Lý do trả hàng</dt>
                  <dd>{order.returnReason}</dd>
                </div>
              )}
              {order.returnDescription && (
                <div>
                  <dt>Mô tả chi tiết</dt>
                  <dd>{order.returnDescription}</dd>
                </div>
              )}
              {order.refundInfo && (
                <div>
                  <dt>Tài khoản hoàn tiền</dt>
                  <dd>{order.refundInfo.bankName} · {order.refundInfo.accountNumber} · {order.refundInfo.accountHolder}</dd>
                </div>
              )}
              {order.refundAmount != null && (
                <div>
                  <dt>Số tiền hoàn dự kiến</dt>
                  <dd>{formatMoney(order.refundAmount)}</dd>
                </div>
              )}
            </dl>
          </section>
        )}

        <div className="order-detail-actions">
          {order.status === 'pending' && order.paymentMethod === 'vnpay' && order.paymentStatus !== 'paid' && order.checkoutStatus === 'complete' && <Link to={'/thanh-toan/vnpay/ket-qua?orderId=' + encodeURIComponent(order.id)} className="order-detail-button order-detail-button-primary">Thanh toán VNPay</Link>}
          {order.status === 'delivered' && (
            <Link to={'/tai-khoan/don-hang/review/' + encodeURIComponent(order.id)} className="order-detail-button"><Icon icon={faStar} />{order.isReviewed ? 'Xem đánh giá' : 'Đánh giá sản phẩm'}</Link>
          )}
          {canCancelOrder(order.status) && <Link to={'/tai-khoan/don-hang/cancel/' + encodeURIComponent(order.id)} className="order-detail-button order-detail-cancel">
            <Icon icon={faXmark} />Hủy đơn
          </Link>}
          {(order.status === 'delivered' || order.status === 'cancelled') && <button type="button" className="order-detail-button order-detail-button-primary" disabled={saving || cartStatus !== 'succeeded'} onClick={handleBuyAgain}>
            <Icon icon={faRepeat} />{saving ? 'Đang thêm vào giỏ...' : 'Mua lại'}
          </button>}
        </div>
      </div>
    </div>
  )
}
