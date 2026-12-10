import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck } from '@fortawesome/free-solid-svg-icons'
import { orderStatusLabels, type AccountOrder, type TrackingEvent } from '../../../api/orderApi'
import './HistoryDelivery.scss'

const NEXT_STEP_COPY: Record<AccountOrder['status'], { title: string; desc: string }> = {
    pending: { title: 'Tiếp theo: Saponi xác nhận đơn hàng', desc: 'Đơn hàng sẽ sớm được kiểm tra và chuẩn bị.' },
    confirmed: { title: 'Tiếp theo: Bàn giao đơn vị vận chuyển', desc: 'Kiện hàng đang được đóng gói tại kho Saponi.' },
    shipping: { title: 'Tiếp theo: Đang giao đến bạn', desc: 'Nhân viên giao hàng sẽ liên hệ trước khi giao.' },
    delivered: { title: 'Đã giao hàng thành công', desc: 'Cảm ơn bạn đã tin tưởng mua sắm tại Saponi.' },
    returned: { title: 'Đơn hàng đã trả hàng', desc: 'Yêu cầu trả hàng đã được ghi nhận.' },
    cancelled: { title: 'Đơn hàng đã huỷ', desc: 'Đơn hàng này đã dừng xử lý.' },
}

export default function HistoryDelivery({ order, events }: { order: AccountOrder; events: TrackingEvent[] }) {
    const timelineSource: TrackingEvent[] = events.length > 0
        ? [...events].reverse()
        : [{
            id: order.id,
            orderId: order.id,
            status: order.status,
            title: orderStatusLabels[order.status],
            description: `Đơn hàng #${order.id} đang ở trạng thái ${orderStatusLabels[order.status].toLowerCase()}.`,
            location: null,
            createdAt: order.updatedAt ?? order.createdAt,
        }]

    const nextStep = NEXT_STEP_COPY[order.status]

    return (
        <div className="history-delivery-card">
            <h2>Lịch sử vận chuyển</h2>
            <hr />

            <div className="timeline">
                {timelineSource.map((event, index) => {
                    const isLatest = index === 0
                    const date = new Date(event.createdAt)
                    const timeText = Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                    const dateText = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })

                    return (
                        <div key={event.id} className="timeline-item">
                            <div className={`time-col ${isLatest ? 'latest' : ''}`}>
                                <strong>{timeText}</strong>
                                <span>{dateText}</span>
                            </div>

                            <div className="timeline-node">
                                <div className={`node-circle ${isLatest ? 'latest' : 'done'}`}>
                                    {isLatest ? (<div className="inner-dot" />) : (<FontAwesomeIcon icon={faCheck} />)}
                                </div>
                                {index < timelineSource.length - 1 && <div className="line" />}
                            </div>

                            <div className="content-col">
                                <div className={`title-row ${isLatest ? 'latest' : ''}`}>
                                    <h4>{event.title}</h4>
                                    {isLatest && <span className="badge">Mới nhất</span>}
                                </div>
                                <p>{event.location ? `${event.location}. ${event.description}` : event.description}</p>
                            </div>
                        </div>
                    )
                })}
            </div>

            <div className="next-step-box">
                <div className="box-icon" />
                <div className="box-text">
                    <strong>{nextStep.title}</strong>
                    <span>{nextStep.desc}</span>
                </div>
            </div>
        </div>
    )
}
