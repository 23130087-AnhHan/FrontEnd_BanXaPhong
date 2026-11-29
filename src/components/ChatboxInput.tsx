import { useEffect, useRef } from 'react'
import type { FormEvent } from 'react'
import { faPaperPlane } from '@fortawesome/free-regular-svg-icons/faPaperPlane'
import { faLeaf } from '@fortawesome/free-solid-svg-icons/faLeaf'
import { faTag } from '@fortawesome/free-solid-svg-icons/faTag'
import { faDroplet } from '@fortawesome/free-solid-svg-icons/faDroplet'
import { faTruck } from '@fortawesome/free-solid-svg-icons/faTruck'
import Icon from './Icon'

interface ChatboxInputProps {
  value: string
  onChange: (value: string) => void
  onSend: (text: string) => void
}

const quickReplies = [
  { label: 'Da nhạy cảm', prompt: 'Tư vấn giúp mình xà phòng cho da nhạy cảm.', icon: faLeaf },
  { label: 'Dưới 150.000đ', prompt: 'Mình muốn tìm xà phòng dưới 150.000đ.', icon: faTag },
  { label: 'Mùi hương dịu nhẹ', prompt: 'Saponi có những loại xà phòng mùi hương dịu nhẹ nào?', icon: faDroplet },
  { label: 'Giao hàng', prompt: 'Cho mình hỏi về thời gian và phí giao hàng.', icon: faTruck },
]

export default function ChatboxInput({ value, onChange, onSend }: ChatboxInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!value.trim()) return
    onSend(value.trim())
    onChange('')
    inputRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className="chatbox-composer">
      <div className="chatbox-quick-replies" role="group" aria-label="Câu hỏi gợi ý">
        {quickReplies.map((reply) => (
          <button key={reply.label} type="button" title={reply.prompt} onClick={() => onSend(reply.prompt)}>
            <Icon icon={reply.icon} />
            <span>{reply.label}</span>
          </button>
        ))}
      </div>
      <form className="chatbox-form" onSubmit={submitMessage}>
        <input ref={inputRef} type="text" aria-label="Tin nhắn cho Saponi" placeholder="Nhập câu hỏi của bạn..." maxLength={500} value={value} onChange={(event) => onChange(event.target.value)} />
        <button type="submit" aria-label="Gửi tin nhắn" disabled={!value.trim()}>
          <Icon icon={faPaperPlane} />
        </button>
      </form>
    </div>
  )
}
