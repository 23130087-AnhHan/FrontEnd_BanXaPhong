import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTruck, faCheck, faBox, faHouse, faClock } from '@fortawesome/free-solid-svg-icons'
import { orderStatusLabels, type AccountOrder, type TrackingEvent } from '../../../api/orderApi'
import './OrderStatus.scss'

const FLOW_STEPS = [
    { key: 'pending', title: 'Đã đặt hàng', icon: faClock },
    { key: 'confirmed', title: 'Đã xác nhận', icon: faCheck },
    { key: 'shipping', title: 'Đang vận chuyển', icon: faTruck },
    { key: 'delivered', title: 'Giao thành công', icon: faHouse },
] as const

function formatShortTime(value: string) {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return value
    const time = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    const day = date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
    return `${time}, ${day}`
}

export default function OrderStatus({ order, events }: { order: AccountOrder; events: TrackingEvent[] }) {
    const latestEvent = events[events.length - 1]
    const currentIndex = FLOW_STEPS.findIndex((step) => step.key === order.status)
    const isCompletedOrder = order.status === 'delivered' || order.status === 'returned'



    const steps = FLOW_STEPS.map((step, index) => {
        const matchedEvent = events.find((event) => event.status === step.key)
        let status: 'completed' | 'active' | 'pending' = 'pending'

        if (isCompletedOrder || (currentIndex >= 0 && index < currentIndex)) {
            status = 'completed'
        } else if (currentIndex >= 0 && index === currentIndex) {
            status = 'active'
        } else if (matchedEvent) {
            status = 'completed'
        }



        const title = step.key === 'shipping' && order.shippingCarrier
            ? `Đang vận chuyển (${order.shippingCarrier})`
            : step.title

        return {
            id: step.key,
            title,
            time: matchedEvent ? formatShortTime(matchedEvent.createdAt) : 'Chưa đến bước này',
            status,
            icon: status === 'completed' ? faCheck : status === 'active' ? step.icon : faBox,
        }
    })




    const updatedAt = latestEvent?.createdAt ?? order.updatedAt ?? order.createdAt
    const statusDescription = latestEvent?.description
        || (order.shippingCarrier ? `Đơn vị vận chuyển: ${order.shippingCarrier}` : 'Đơn hàng đang được xử lý.')

    return (
        <div className="order-status-card">

            <div className="status-top">
                <div className="current-info">
                    <div className="truck-icon-circle">
                        <FontAwesomeIcon icon={faTruck} />
                    </div>

                    <div className="status-text">
                        <span className="badge">
                            <span className="dot" /> TRẠNG THÁI HIỆN TẠI
                        </span>
                        <h2>{latestEvent?.title || orderStatusLabels[order.status]}</h2>
                        <p className="desc">
                            {latestEvent?.location ? `${latestEvent.location} · ` : ''}
                            {statusDescription}
                        </p>
                        <p className="updated-time">
                            Cập nhật gần nhất: {new Date(updatedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}
                        </p>
                    </div>
                </div>

                <div className="eta-box">
                    <div className="eta-header">
                        <span>DỰ KIẾN NHẬN HÀNG</span>
                    </div>
                    <p className="eta-date">
                        {order.estimatedDeliveryAt
                            ? new Date(order.estimatedDeliveryAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
                            : 'Đang cập nhật'}
                    </p>
                    <p className="eta-time">
                        {order.status === 'delivered'
                            ? 'Đã giao thành công'
                            : order.shippingCarrier || 'Giao hàng tiêu chuẩn'}
                    </p>
                    <p className="eta-note">Thời gian có thể thay đổi theo thực tế giao nhận.</p>
                </div>
            </div>

            <hr className="timeline-divider" />

            <div className="status-timeline">
                {steps.map((step, index) => (
                    <div key={step.id} className="step-item">
                        <div className="step-node">
                            <div className={`step-circle ${step.status}`}>
                                <FontAwesomeIcon icon={step.icon} />
                            </div>
                            {index < steps.length - 1 && (
                                <div className={`step-line ${step.status === 'completed' && steps[index + 1]?.status !== 'pending' ? 'active' : ''}`} />
                            )}
                        </div>

                        <div className="step-info">
                            <span className={`step-title ${step.status}`}>{step.title}</span>
                            <span className={`step-desc ${step.status}`}>{step.time}</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}
