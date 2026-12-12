import { useEffect, useRef } from 'react'

export interface ChatMessage {
  id: string
  sender: 'bot' | 'user'
  text: string
  createdAt: string
}

export default function ChatboxMessages({ messages }: { messages: ChatMessage[] }) {
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages])

  return (
    <div ref={listRef} className="chatbox-body" role="log" aria-label="Nội dung trò chuyện" aria-relevant="additions">
      {messages.map((message, index) => {
        const previous = messages[index - 1]
        const next = messages[index + 1]
        const isFirstInGroup = !previous || previous.sender !== message.sender
        const showTime = !next || next.sender !== message.sender
        return (
          <div key={message.id} className={`chatbox-message ${message.sender}${index > 0 && isFirstInGroup ? ' is-group-start' : ''}`}>
            <p>{message.text}</p>
            {showTime && (
              <time dateTime={message.createdAt}>
                {message.sender === 'bot' ? 'Saponi' : 'Bạn'} · {new Date(message.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
              </time>
            )}
          </div>
        )
      })}
    </div>
  )
}
