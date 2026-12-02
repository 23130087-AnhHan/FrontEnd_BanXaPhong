import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { faArrowLeft, faCircleCheck } from '@fortawesome/free-solid-svg-icons'
import { getOrder } from '../../api/orderApi'
import type { AccountOrder } from '../../api/orderApi'
import Icon from '../../components/Icon'
import ReviewOrderSummary from './components/ReviewOrderSummary'
import ProductReviewCard from './components/ProductReviewCard'
import ReviewActions from './components/ReviewActions'
import './OrderReviewPage.css'

export default function OrderReviewPage() {
  const { orderId } = useParams()
  const location = useLocation()
  const previousOrderId = (location.state as { order?: { id?: string } } | null)?.order?.id
  const [order, setOrder] = useState<AccountOrder | null>(null)
  const [isLoading, setIsLoading] = useState(Boolean(orderId))
  const [loadError, setLoadError] = useState('')
  const [uploadingProducts, setUploadingProducts] = useState<number[]>([])
  const [reload, setReload] = useState(0)
  useEffect(() => {
    if (!orderId) return
    let active = true
    getOrder(orderId)
      .then((data) => { if (active) setOrder(data) })
      .catch((error) => { if (active) setLoadError(error instanceof Error ? error.message : 'Không tải được đơn hàng. Vui lòng thử lại.') })
      .finally(() => { if (active) setIsLoading(false) })
    return () => { active = false }
  }, [orderId, reload])

  function handleReload() {
    setIsLoading(true)
    setLoadError('')
    setReload((value) => value + 1)
  }

  function handleUploadingChange(productIndex: number, isUploading: boolean) {
    setUploadingProducts((currentProducts) => {
      if (!isUploading) return currentProducts.filter((index) => index !== productIndex)
      return currentProducts.includes(productIndex) ? currentProducts : currentProducts.concat(productIndex)
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
  }

  if (!orderId && previousOrderId) return <Navigate to={'/tai-khoan/don-hang/review/' + encodeURIComponent(previousOrderId)} replace />

  const hasUnreviewedProducts = order ? order.products.some((product) => !product.review) : false

  return (
    <div className="order-review-page">
      <div className="order-review-container">
        <nav className="order-review-breadcrumb" aria-label="Đường dẫn">
          <Link to="/tai-khoan/don-hang"><Icon icon={faArrowLeft} />Đơn hàng của tôi</Link>
          <span aria-hidden="true">/</span>
          {orderId && <><span>#{orderId}</span><span aria-hidden="true">/</span></>}
          <span aria-current="page">Đánh giá sản phẩm</span>
        </nav>

        <div className="order-review-heading">
          <h1>Đánh giá sản phẩm</h1>
          <p>Chia sẻ cảm nhận của bạn về những sản phẩm đã nhận từ Saponi.</p>
        </div>

        {isLoading && <p className="order-review-message" role="status">Đang tải đơn hàng...</p>}
        {loadError && <div className="order-review-message order-review-error" role="alert"><p>{loadError}</p><button type="button" onClick={handleReload}>Thử lại</button></div>}
        {!orderId && <section className="order-review-panel order-review-unavailable"><h2>Chưa chọn đơn hàng cần đánh giá</h2><p>Vui lòng chọn đơn hàng đã giao trong danh sách của bạn.</p><Link to="/tai-khoan/don-hang">Quay lại đơn hàng của tôi</Link></section>}

        {!isLoading && order && order.status === 'delivered' && (
          <>
            <div className="order-review-delivered">
              <Icon icon={faCircleCheck} />
              <div>
                <strong>{hasUnreviewedProducts ? 'Đơn hàng đã giao thành công' : 'Bạn đã đánh giá đơn hàng này'}</strong>
                <p>{hasUnreviewedProducts ? 'Cảm ơn bạn đã chọn Saponi. Hãy cho chúng tôi biết trải nghiệm của bạn nhé.' : 'Mỗi sản phẩm trong đơn hàng đã giao chỉ được đánh giá một lần.'}</p>
              </div>
            </div>
            <div className="order-review-layout">
              <form className="order-review-form" onSubmit={handleSubmit}>
                {order.products.map((product, productIndex) => (
                  <ProductReviewCard key={product.id ?? product.name + '-' + productIndex} product={product} productIndex={productIndex} onUploadingChange={handleUploadingChange} />
                ))}
                <ReviewActions isUploading={uploadingProducts.length > 0} canSubmit={hasUnreviewedProducts} />
              </form>
              <ReviewOrderSummary order={order} />
            </div>
          </>
        )}

        {!isLoading && order && order.status !== 'delivered' && (
          <section className="order-review-panel order-review-unavailable">
            <h2>Đơn hàng chưa thể đánh giá</h2>
            <p>Bạn có thể đánh giá sản phẩm sau khi đơn hàng được giao thành công.</p>
            <Link to="/tai-khoan/don-hang">Quay lại đơn hàng của tôi</Link>
          </section>
        )}
      </div>
    </div>
  )
}
