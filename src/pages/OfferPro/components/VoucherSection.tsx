import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { faCheck } from '@fortawesome/free-solid-svg-icons/faCheck'
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark'
import { faCircleExclamation } from '@fortawesome/free-solid-svg-icons/faCircleExclamation'
import Icon from '../../../components/Icon'
import useVouchers from '../../../hooks/useVouchers'
import { receiveVoucher } from '../../../api/voucherApi'
import { layNguoiDungHienTai } from '../../../api/authApi'
import { showLoginNotice } from '../../../store/notificationSlice'
import { voucherReason, voucherTerms, voucherTitle } from '../../../../shared/vouchers.ts'
import './VoucherSection.css'

export default function VoucherSection() {
    const { userId, data, loading, error, refresh } = useVouchers()
    const [busyId, setBusyId] = useState('')
    const [feedback, setFeedback] = useState({ userId: '', message: '', error: false })
    const dispatch = useDispatch()
    const location = useLocation()
    const message = feedback.userId === userId ? feedback.message : ''

    useEffect(() => {
        if (!message) return
        const timer = window.setTimeout(() => setFeedback((previous) => ({ ...previous, message: '' })), 5000)
        return () => window.clearTimeout(timer)
    }, [message])

    async function receive(id: string, code: string) {
        if (!userId) {
            dispatch(showLoginNotice({ message: 'Vui lòng đăng nhập để nhận mã ưu đãi.', from: location.pathname + location.search }))
            return
        }
        if (busyId) return
        setBusyId(id)
        try {
            await receiveVoucher(id, userId)
            if (layNguoiDungHienTai()?.id !== userId) return
            setFeedback({ userId, message: 'Đã nhận mã ' + code + '. Bạn có thể chọn mã trong giỏ hàng hoặc khi thanh toán.', error: false })
            window.dispatchEvent(new Event('voucher-change'))
        } catch (error) {
            if (layNguoiDungHienTai()?.id === userId) setFeedback({ userId, message: error instanceof Error ? error.message : 'Chưa nhận được mã. Vui lòng thử lại.', error: true })
        } finally {
            setBusyId('')
        }
    }

    return (
        <section className="voucher-section" aria-labelledby="voucher-title">
            <div className="voucher-header">
                <h2 className="voucher-title" id="voucher-title">Nhận mã ưu đãi</h2>
                <p className="voucher-subtitle">Nhận mã vào tài khoản và chọn tối đa một mã giảm đơn, một mã giảm phí giao hàng.</p>
            </div>
            {loading && <p role="status">Đang tải mã ưu đãi...</p>}
            {error && <p role="alert">{error} <button type="button" onClick={refresh}>Thử lại</button></p>}
            {!loading && !error && data.vouchers.length === 0 && <p>Hiện chưa có mã ưu đãi.</p>}
            <div className="voucher-list" aria-busy={loading || !!busyId}>
                {data.vouchers.map((voucher) => {
                    const received = data.claims.some((claim) => claim.voucherId === voucher.id)
                    const reason = voucherReason(voucher, data.orders)
                    return (
                        <div className="voucher-card" key={voucher.id} data-unavailable={received || !!reason}>
                            <span className="voucher-tag">{voucher.scope === 'shipping' ? 'Ưu đãi vận chuyển' : 'Ưu đãi mua sắm'}</span>
                            <p className="voucher-name">{voucherTitle(voucher)}</p>
                            <p className="voucher-desc">{voucherTerms(voucher)}</p>
                            {reason && <p className="voucher-desc">{reason}</p>}
                            <div className="voucher-footer">
                                <span className="voucher-code">{voucher.code}</span>
                                <button className="voucher-btn" type="button" disabled={loading || !!busyId || received || !!reason} onClick={() => receive(voucher.id, voucher.code)}>
                                    {received ? 'Đã nhận' : busyId === voucher.id ? 'Đang nhận...' : 'Nhận mã'}
                                </button>
                            </div>
                        </div>
                    )
                })}
            </div>
            {message && <aside className={'cart-feedback' + (feedback.error ? ' cart-feedback-error' : '')} role={feedback.error ? 'alert' : 'status'} aria-atomic="true">
                <span className="cart-feedback-icon"><Icon icon={feedback.error ? faCircleExclamation : faCheck} /></span>
                <div className="cart-feedback-content"><strong>{feedback.error ? 'Chưa nhận được mã' : 'Đã nhận mã thành công'}</strong><p>{message}</p></div>
                <button className="cart-feedback-close" type="button" aria-label="Đóng thông báo nhận mã" onClick={() => setFeedback((previous) => ({ ...previous, message: '' }))}><Icon icon={faXmark} /></button>
            </aside>}
        </section>
    )
}

