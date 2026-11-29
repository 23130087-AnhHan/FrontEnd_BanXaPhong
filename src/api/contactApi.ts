import { accountRequest } from './accountApi'
import { layNguoiDungHienTai } from './authApi'

export const contactTopics = [
  { id: 'product-advice', label: 'Tư vấn chọn xà phòng thảo dược phù hợp với làn da' },
  { id: 'order-support', label: 'Hỗ trợ đơn hàng và giao nhận' },
  { id: 'wholesale', label: 'Hợp tác bán sỉ và đối tác' },
  { id: 'corporate-gifts', label: 'Quà tặng doanh nghiệp' },
  { id: 'family-gifts', label: 'Quà tặng người thân' },
  { id: 'friend-gifts', label: 'Quà tặng bạn bè' },
  { id: 'feedback', label: 'Góp ý và nội dung khác' },
  { id: 'other', label: 'Khác' },
]

export interface ContactMessageInput {
  fullName: string
  phone: string
  email: string
  topic: string
  message: string
}

export interface ContactMessage extends ContactMessageInput {
  id: string
  userId: string | null
  createdAt: string
}

export async function sendContactMessage(input: ContactMessageInput): Promise<ContactMessage> {
  const contactData = {
    fullName: input.fullName.trim(),
    phone: input.phone.replace(/\s/g, ''),
    email: input.email.trim(),
    message: input.message.trim(),
  }
  const topic = contactTopics.find((topic) => topic.id === input.topic)

  if (!contactData.fullName) throw new Error('Vui lòng nhập họ và tên.')
  if (contactData.fullName.length > 100) throw new Error('Họ và tên không được quá 100 ký tự.')
  if (!/^(0\d{9}|\+84\d{9})$/.test(contactData.phone)) throw new Error('Số điện thoại không hợp lệ. Vui lòng dùng số bắt đầu bằng 0 hoặc +84.')
  if (contactData.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactData.email)) throw new Error('Địa chỉ email không hợp lệ.')
  if (!topic) throw new Error('Vui lòng chọn chủ đề liên hệ hợp lệ.')
  if (!contactData.message) throw new Error('Vui lòng nhập lời nhắn.')
  if (contactData.message.length > 2000) throw new Error('Lời nhắn không được quá 2000 ký tự.')

  return accountRequest<ContactMessage>('/contactMessages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...contactData, userId: layNguoiDungHienTai()?.id ?? null, topic: topic.label, createdAt: new Date().toISOString() }),
  })
}
