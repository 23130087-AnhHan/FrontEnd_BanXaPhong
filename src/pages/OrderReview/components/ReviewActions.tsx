import { Link } from 'react-router-dom'
import { faPaperPlane } from '@fortawesome/free-solid-svg-icons'
import Icon from '../../../components/Icon'
import './ReviewActions.css'

interface ReviewActionsProps {
  isUploading?: boolean
  isSubmitting?: boolean
  canSubmit?: boolean
}

export default function ReviewActions({ isUploading = false, isSubmitting = false, canSubmit = true }: ReviewActionsProps) {
  return (
    <div className="review-actions-buttons">
      <Link to="/tai-khoan/don-hang">Quay lại đơn hàng</Link>
      {canSubmit && (
        <button type="submit" disabled={isUploading || isSubmitting}>{isUploading ? 'Đang tải ảnh...' : isSubmitting ? 'Đang gửi...' : 'Gửi đánh giá'}<Icon icon={faPaperPlane} /></button>
      )}
    </div>
  )
}
