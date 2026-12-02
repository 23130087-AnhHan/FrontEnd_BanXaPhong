import { useEffect, useRef, useState, type FormEvent } from 'react'
import { faPaperPlane, faStar } from '@fortawesome/free-solid-svg-icons'
import { createProductReview } from '../../../api/reviewApi'
import type { CreateReviewResult } from '../../../api/reviewApi'
import Icon from '../../../components/Icon'
import ReviewImages from '../../OrderReview/components/ReviewImages'
import './ProductReviewForm.css'

interface ProductReviewFormProps {
  productId: string
  orderId: string
  orderItemId: string
  weightGrams?: number
  onCancel: () => void
  onSuccess: (result: CreateReviewResult) => void
  onRefresh: () => void
}

const ratingLabels = [
  'Chưa chọn đánh giá',
  'Rất không hài lòng',
  'Không hài lòng',
  'Bình thường',
  'Hài lòng',
  'Rất hài lòng',
]

export default function ProductReviewForm({ productId, orderId, orderItemId, weightGrams, onCancel, onSuccess, onRefresh }: ProductReviewFormProps) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [isUploadingImages, setIsUploadingImages] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const submittingReview = useRef(false)
  const activeForm = useRef(true)
  const formId = 'product-review-form-' + productId

  useEffect(() => {
    activeForm.current = true
    return () => { activeForm.current = false }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingReview.current || isUploadingImages) return

    const formData = new FormData(event.currentTarget)
    const images = formData.getAll('images').map((value) => String(value))

    submittingReview.current = true
    setIsSubmitting(true)
    setError('')
    try {
      const result = await createProductReview({ productId, orderId, orderItemId, rating, comment, images })
      if (!activeForm.current) return
      onSuccess(result)
    } catch (submitError) {
      if (activeForm.current) {
        setError(submitError instanceof Error ? submitError.message : 'Chưa gửi được đánh giá. Vui lòng thử lại.')
        onRefresh()
      }
    } finally {
      submittingReview.current = false
      if (activeForm.current) setIsSubmitting(false)
    }
  }

  return (
    <form id={formId} className="product-review-form" onSubmit={handleSubmit} onChange={() => setError('')} aria-labelledby={formId + '-title'} aria-busy={isSubmitting}>
      <div className="product-review-form-heading">
        <h3 id={formId + '-title'}>Viết đánh giá của bạn</h3>
        <p>{weightGrams && weightGrams > 0 ? 'Chia sẻ cảm nhận sau khi nhận và sử dụng sản phẩm (phân loại ' + weightGrams + 'g).' : 'Chia sẻ cảm nhận sau khi nhận và sử dụng sản phẩm.'}</p>
      </div>
      <input type="hidden" name="productId" value={productId} />

      <fieldset className="product-review-form-rating" disabled={isSubmitting}>
        <legend>Chất lượng sản phẩm <span aria-hidden="true">*</span></legend>
        <div className="product-review-form-rating-row">
          <div className="product-review-form-stars">
            {[1, 2, 3, 4, 5].map((star) => (
              <label key={star} className={'product-review-form-star' + (star <= rating ? ' active' : '')} title={star + ' sao'}>
                <input type="radio" name="rating" value={star} aria-label={star + ' sao'} checked={rating === star} onChange={() => setRating(star)} required />
                <Icon icon={faStar} />
              </label>
            ))}
          </div>
          <span className={rating > 0 ? 'product-review-form-rating-label selected' : 'product-review-form-rating-label'}>{ratingLabels[rating]}</span>
        </div>
      </fieldset>

      <div className="product-review-form-comment">
        <label htmlFor={formId + '-comment'}>Nhận xét của bạn</label>
        <textarea id={formId + '-comment'} name="comment" rows={4} maxLength={500} value={comment} onChange={(event) => setComment(event.target.value)} disabled={isSubmitting} placeholder="Bạn cảm thấy sản phẩm thế nào? Hãy chia sẻ về mùi hương, độ tạo bọt hoặc cảm giác sau khi dùng." aria-describedby={formId + '-comment-hint'} />
        <div className="product-review-form-hint" id={formId + '-comment-hint'}>
          <span>Chia sẻ trải nghiệm thực tế của bạn với sản phẩm.</span>
          <span>{comment.length}/500</span>
        </div>
      </div>

      <ReviewImages productIndex={0} disabled={isSubmitting} onUploadingChange={setIsUploadingImages} />

      {error && <p className="product-review-form-error" role="alert">{error}</p>}

      <div className="product-review-form-actions">
        <button type="button" onClick={onCancel} disabled={isSubmitting}>Huỷ</button>
        <button type="submit" className="product-review-form-submit" disabled={isUploadingImages || isSubmitting}>{isUploadingImages ? 'Đang tải ảnh...' : isSubmitting ? 'Đang gửi...' : 'Gửi đánh giá'}<Icon icon={faPaperPlane} /></button>
      </div>
    </form>
  )
}
