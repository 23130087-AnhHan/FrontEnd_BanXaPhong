import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import type { RootState } from '../store/store'
import { clearLoginNotice } from '../store/notificationSlice'
import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons/faTriangleExclamation'
import { faArrowRight } from '@fortawesome/free-solid-svg-icons/faArrowRight'
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark'
import Icon from './Icon'

export default function LoginNotice() {
  const dispatch = useDispatch()
  const location = useLocation()
  const notice = useSelector((state: RootState) => state.notification.loginNotice)

  useEffect(() => {
    dispatch(clearLoginNotice())
  }, [location.key, dispatch])

  if (!notice) return null

  return (
    <aside className="cart-feedback cart-feedback-warning" role="alert" aria-atomic="true">
      <span className="cart-feedback-icon"><Icon icon={faTriangleExclamation} /></span>
      <div className="cart-feedback-content">
        <strong>Bạn cần đăng nhập</strong>
        <p>{notice.message}</p>
        <Link to="/login" state={{ from: notice.from }} className="cart-feedback-link" onClick={() => dispatch(clearLoginNotice())}>
          Đăng nhập <Icon icon={faArrowRight} />
        </Link>
      </div>
      <button type="button" className="cart-feedback-close" aria-label="Đóng thông báo đăng nhập" onClick={() => dispatch(clearLoginNotice())}>
        <Icon icon={faXmark} />
      </button>
    </aside>
  )
}
