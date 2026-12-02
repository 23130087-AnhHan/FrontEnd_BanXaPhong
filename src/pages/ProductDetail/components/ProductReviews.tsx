import { useEffect, useRef, useState } from 'react'
import { faImage, faPenToSquare, faStar, faXmark } from '@fortawesome/free-solid-svg-icons'
import { fetchProductReviews } from '../../../api/productApi'
import type { ReviewData } from '../../../api/productApi'
import { layNguoiDungHienTai } from '../../../api/authApi'
import { getEligibleReviewOrder } from '../../../api/reviewApi'
import type { CreateReviewResult, EligibleReviewOrder } from '../../../api/reviewApi'
import Icon from '../../../components/Icon'
import ProductReviewForm from './ProductReviewForm'
import './ProductReviews.css'

interface Props {
  productId: string
  reviewCount: number
  rating: number
  onReviewSubmitted?: (rating: number, reviewCount: number) => void
}

function getInitials(name: string) {
  const words = name.trim().split(/\s+/)
  if (words.length >= 2) {
    return (words[0][0] + words[words.length - 1][0]).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

function formatDate(dateString: string) {
  const date = new Date(dateString)
  if (isNaN(date.getTime())) return dateString
  return date.toLocaleDateString('vi-VN')
}

export default function ProductReviews({ productId, reviewCount, rating, onReviewSubmitted }: Props) {
  const [reviews, setReviews] = useState<ReviewData[]>([])
  const [selectedFilter, setSelectedFilter] = useState('all')
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [eligibleOrder, setEligibleOrder] = useState<EligibleReviewOrder | null>(null)
  const [isReviewFormOpen, setIsReviewFormOpen] = useState(false)
  const [reviewSuccessMessage, setReviewSuccessMessage] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [reload, setReload] = useState(0)
  const [userId, setUserId] = useState(() => layNguoiDungHienTai()?.id ?? '')
  const currentUserId = layNguoiDungHienTai()?.id ?? ''
  const writeReviewButton = useRef<HTMLButtonElement>(null)

  function handleCloseReviewForm() {
    setIsReviewFormOpen(false)
    writeReviewButton.current?.focus()
  }

  useEffect(() => {
    function handleAuthChange() {
      const nextUserId = layNguoiDungHienTai()?.id ?? ''
      if (nextUserId === userId) return
      setUserId(nextUserId)
      setEligibleOrder(null)
      setIsReviewFormOpen(false)
      setReviewSuccessMessage('')
    }
    function handleFocus() { setReload((value) => value + 1) }

    window.addEventListener('auth-change', handleAuthChange)
    window.addEventListener('storage', handleAuthChange)
    window.addEventListener('focus', handleFocus)
    return () => {
      window.removeEventListener('auth-change', handleAuthChange)
      window.removeEventListener('storage', handleAuthChange)
      window.removeEventListener('focus', handleFocus)
    }
  }, [userId])

  useEffect(() => {
    if (!productId) return
    let active = true

    Promise.allSettled([fetchProductReviews(productId), getEligibleReviewOrder(productId)]).then(([reviewResult, eligibleResult]) => {
      if (!active || (layNguoiDungHienTai()?.id ?? '') !== userId) return
      if (reviewResult.status === 'fulfilled') {
        setReviews(reviewResult.value)
        setReviewError('')
        const count = reviewResult.value.length
        const average = count ? reviewResult.value.reduce((sum, review) => sum + review.rating, 0) / count : 0
        onReviewSubmitted?.(Math.round(average * 100) / 100, count)
      } else {
        setReviewError('Không tải được đánh giá sản phẩm. Vui lòng thử lại.')
      }
      if (eligibleResult.status === 'fulfilled') {
        setEligibleOrder(eligibleResult.value)
        if (!eligibleResult.value) setIsReviewFormOpen(false)
      }
      setIsLoading(false)
    })
    return () => {
      active = false
    }
  }, [productId, userId, reload, onReviewSubmitted])

  useEffect(() => {
    if (!previewImage) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreviewImage(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [previewImage])

  function handleReviewSuccess(result: CreateReviewResult) {
    setReviews((currentReviews) => [result.review, ...currentReviews.filter((review) => review.id !== result.review.id)])
    setIsReviewFormOpen(false)
    setEligibleOrder(null)
    setSelectedFilter('all')
    setReviewSuccessMessage('Cảm ơn bạn đã gửi đánh giá sản phẩm.')
    onReviewSubmitted?.(result.rating, result.reviewCount)

    setReload((value) => value + 1)
  }

  const fiveStarCount = reviews.filter((review) => review.rating === 5).length
  const withImagesCount = reviews.filter((review) => review.images && review.images.length > 0).length

  const filtered = reviews.filter((review) => {
    if (selectedFilter === 'five-stars') return review.rating === 5
    if (selectedFilter === 'with-images') return review.images && review.images.length > 0
    return true
  })

  return (
    <section id="product-reviews" className="product-detail-panel product-reviews" aria-labelledby="product-reviews-title">
      <div className="product-reviews-heading">
        <h2 id="product-reviews-title">Đánh giá sản phẩm</h2>
        {eligibleOrder && eligibleOrder.productId === productId && userId === currentUserId && (
          <button ref={writeReviewButton} type="button" className="product-reviews-write-button" onClick={() => { setIsReviewFormOpen(!isReviewFormOpen); setReviewSuccessMessage('') }} aria-expanded={isReviewFormOpen} aria-controls={'product-review-form-' + productId}>
            <Icon icon={isReviewFormOpen ? faXmark : faPenToSquare} />{isReviewFormOpen ? 'Đóng form' : 'Viết đánh giá'}
          </button>
        )}
      </div>
      <div className="product-reviews-summary">
        <span className="product-review-stars" aria-label={`${rating.toFixed(1)} trên 5 sao`}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Icon key={star} icon={faStar} className={star <= Math.round(rating) ? 'active' : 'empty'} />
          ))}
        </span>
        <strong>{rating.toFixed(1)} / 5.0</strong>
        <span>-</span>
        <span>{reviewCount} đánh giá</span>
      </div>

      {reviewSuccessMessage && <p className="product-reviews-success" role="status">{reviewSuccessMessage}</p>}
      {isReviewFormOpen && eligibleOrder && eligibleOrder.productId === productId && userId === currentUserId && <ProductReviewForm key={eligibleOrder.orderItemId} productId={productId} orderId={eligibleOrder.orderId} orderItemId={eligibleOrder.orderItemId} weightGrams={eligibleOrder.weightGrams} onCancel={handleCloseReviewForm} onSuccess={handleReviewSuccess} onRefresh={() => setReload((value) => value + 1)} />}

      <div className="product-reviews-filters" role="group" aria-label="Lọc đánh giá">
        <span>Lọc theo:</span>
        <button type="button" aria-pressed={selectedFilter === 'all'} onClick={() => setSelectedFilter('all')}>
          Tất cả ({reviews.length})
        </button>
        <button type="button" aria-pressed={selectedFilter === 'five-stars'} onClick={() => setSelectedFilter('five-stars')}>
          5 sao ({fiveStarCount})
        </button>
        <button type="button" aria-pressed={selectedFilter === 'with-images'} onClick={() => setSelectedFilter('with-images')}>
          <Icon icon={faImage} /> Có hình ảnh ({withImagesCount})
        </button>
      </div>

      <div className="product-reviews-list">
        {isLoading && <p className="product-reviews-empty" role="status">Đang tải đánh giá...</p>}
        {reviewError && <p className="product-reviews-error" role="alert">{reviewError} <button type="button" onClick={() => setReload((value) => value + 1)}>Thử lại</button></p>}
        {!isLoading && !reviewError && filtered.length === 0 && <p className="product-reviews-empty">Chưa có đánh giá nào.</p>}
        {filtered.map((review) => (
          <article key={review.id} className="product-review-card">
            <div className="product-review-header">
              <div className="product-review-author">
                <span className="product-review-avatar" aria-hidden="true">{getInitials(review.authorName)}</span>
                <div>
                  <h3>{review.authorName}</h3>
                  <span className="product-review-stars" aria-label={`${review.rating} trên 5 sao`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Icon key={star} icon={faStar} className={star <= review.rating ? 'active' : 'empty'} />
                    ))}
                  </span>
                </div>
              </div>
              <span className="product-review-date">
                {formatDate(review.createdAt)}
                {review.weightGrams ? ` - Phân loại: ${review.weightGrams}g` : ''}
              </span>
            </div>
            {review.comment && <p>{review.comment}</p>}
            {review.images && review.images.length > 0 && (
              <div className="product-review-images">
                {review.images.map((imageUrl, imageIndex) => (
                  <button key={imageIndex} type="button" className="product-review-img-btn" onClick={() => setPreviewImage(imageUrl)} aria-label={`Xem ảnh đánh giá ${imageIndex + 1}`}>
                    <img src={imageUrl} alt={`Ảnh đánh giá ${imageIndex + 1}`} />
                  </button>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>

      {previewImage && (
        <div className="product-review-modal" onClick={() => setPreviewImage(null)} role="dialog" aria-modal="true" aria-label="Xem ảnh phóng to">
          <div className="product-review-modal-content" onClick={(event) => event.stopPropagation()}>
            <img src={previewImage} alt="Xem ảnh đánh giá phóng to" />
            <button type="button" className="product-review-modal-close" onClick={() => setPreviewImage(null)} aria-label="Đóng ảnh phóng to">
              <Icon icon={faXmark} />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
