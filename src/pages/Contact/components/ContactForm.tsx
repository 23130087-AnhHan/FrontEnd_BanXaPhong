import { useEffect, useRef, useState, type FormEvent } from 'react'
import { faPaperPlane } from '@fortawesome/free-solid-svg-icons'
import { contactTopics, sendContactMessage } from '../../../api/contactApi'
import Icon from '../../../components/Icon'
import './ContactForm.css'

export default function ContactForm() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const submittingMessage = useRef(false)
  const activePage = useRef(true)

  useEffect(() => {
    activePage.current = true
    return () => { activePage.current = false }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingMessage.current) return
    const form = event.currentTarget
    const formData = new FormData(form)
    const contactData = {
      fullName: String(formData.get('fullName') ?? ''),
      phone: String(formData.get('phone') ?? ''),
      email: String(formData.get('email') ?? ''),
      topic: String(formData.get('topic') ?? ''),
      message: String(formData.get('message') ?? ''),
    }

    submittingMessage.current = true
    setIsSubmitting(true)
    setError('')
    setSuccessMessage('')
    try {
      await sendContactMessage(contactData)
      if (!activePage.current) return
      form.reset()
      setSuccessMessage('Tin nhắn của bạn đã được ghi nhận. Cảm ơn bạn đã liên hệ Saponi.')
    } catch (error) {
      if (activePage.current) setError(error instanceof Error ? error.message : 'Chưa gửi được tin nhắn. Vui lòng thử lại.')
    } finally {
      submittingMessage.current = false
      if (activePage.current) setIsSubmitting(false)
    }
  }

  return (
    <section className="contact-form-box" aria-labelledby="contact-form-title">
      <h2 id="contact-form-title">Đồng hành cùng sự an lành của bạn</h2>
      <p className="contact-form-description">
        Dù bạn cần gợi ý xà phòng hợp với làn da nhạy cảm hay muốn đặt bộ quà tặng tinh tế cho doanh nghiệp, người thân hoặc bạn bè,
        Saponi sẽ chăm chút từng chi tiết nhỏ nhất.
      </p>

      <form className="contact-form" onSubmit={handleSubmit} onChange={() => { setError(''); setSuccessMessage('') }} aria-busy={isSubmitting}>
        <div className="contact-field">
          <div className="contact-field-heading">
            <label htmlFor="contact-name">Họ và tên của bạn <span aria-hidden="true">*</span></label>
            <span>Ví dụ: Minh Tâm</span>
          </div>
          <input id="contact-name" name="fullName" type="text" autoComplete="name" placeholder="Nhập họ và tên đầy đủ" maxLength={100} pattern={'.*\\S.*'} required disabled={isSubmitting} />
        </div>

        <div className="contact-form-row">
          <div className="contact-field">
            <label htmlFor="contact-phone">Số điện thoại <span aria-hidden="true">*</span></label>
            <input id="contact-phone" name="phone" type="tel" autoComplete="tel" placeholder="09xx xxx xxx" maxLength={20} pattern="(0|[+]84)([ ]*[0-9]){9}" title="Nhập số điện thoại gồm 10 chữ số bắt đầu bằng 0 hoặc dùng mã +84." required disabled={isSubmitting} />
          </div>
          <div className="contact-field">
            <label htmlFor="contact-email">Địa chỉ Email <span aria-hidden="true">*</span></label>
            <input id="contact-email" name="email" type="email" autoComplete="email" placeholder="example@gmail.com" maxLength={254} required disabled={isSubmitting} />
          </div>
        </div>

        <div className="contact-field">
          <label htmlFor="contact-topic">Chủ đề liên hệ bạn quan tâm <span aria-hidden="true">*</span></label>
          <select id="contact-topic" name="topic" defaultValue="product-advice" required disabled={isSubmitting}>
            {contactTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.label}</option>)}
          </select>
        </div>

        <div className="contact-field">
          <div className="contact-field-heading">
            <label htmlFor="contact-message">Lời nhắn & Chi tiết yêu cầu <span aria-hidden="true">*</span></label>
            <span>Ghi chú loại da, số lượng dự kiến...</span>
          </div>
          <textarea id="contact-message" name="message" rows={6} maxLength={2000} placeholder="Chia sẻ với Saponi về tình trạng da của bạn, số lượng quà tặng dự kiến hoặc bất kỳ câu hỏi nào bạn đang quan tâm..." required disabled={isSubmitting} aria-describedby="contact-message-hint" />
          <span className="contact-message-hint" id="contact-message-hint">Tối đa 2000 ký tự.</span>
        </div>

        {error && <p className="contact-form-feedback contact-form-error" role="alert">{error}</p>}
        {successMessage && <p className="contact-form-feedback" role="status">{successMessage}</p>}
        <button type="submit" className="contact-submit" disabled={isSubmitting}>{isSubmitting ? 'Đang gửi...' : 'Gửi tin nhắn cho Saponi'}<Icon icon={faPaperPlane} /></button>
      </form>
    </section>
  )
}
