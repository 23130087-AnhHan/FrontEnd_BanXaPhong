import { useEffect, useState } from 'react'
import ChatUser, { type ChatMessage } from './ChatUser'
import { loadAdminChatConversations, saveAdminChatMessage, type LocalChatConversation } from '../../services/chatLocalStore'
import { ADMIN_CHAT_USER, ensureAdminChatIdentity, sendPrivateChatMessage } from '../../services/chatSocket'
import './chat-admin.css'

function formatMessageTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

export default function ChatHome() {
  const [conversations, setConversations] = useState<LocalChatConversation[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [showThreadOnMobile, setShowThreadOnMobile] = useState(false)

  useEffect(() => {
    const refresh = () => setConversations(loadAdminChatConversations())
    const refreshFromStorage = (event: StorageEvent) => {
      if (event.key === 'saponi:adminChat:conversations:v1') refresh()
    }

    const onSocketMessage = (event: Event) => {
      const { name, mes } = (event as CustomEvent<{ name: string; mes: string }>).detail
      if (name !== ADMIN_CHAT_USER) 
        saveAdminChatMessage({ id: name, name }, mes, 'customer')
    }

    refresh()
    ensureAdminChatIdentity().catch(() => {})
    window.addEventListener('chat:message', onSocketMessage)
    window.addEventListener('chat:inbox-updated', refresh)
    window.addEventListener('storage', refreshFromStorage)
    return () => {
      window.removeEventListener('chat:message', onSocketMessage)
      window.removeEventListener('chat:inbox-updated', refresh)
      window.removeEventListener('storage', refreshFromStorage)
    }
  }, [])

  const selectedConversation = conversations.find((item) => item.id === selectedId) ?? conversations[0]
  const visibleConversations = conversations
  const messages: ChatMessage[] = (selectedConversation?.messages ?? []).map((message) => ({
    ...message,
    time: formatMessageTime(message.time),
  }))

  function selectConversation(id: string) {
    setSelectedId(id)
    setShowThreadOnMobile(true)
    // markAdminChatRead(id)
  }

  async function sendMessage(text: string) {
    if (!selectedConversation) return
    saveAdminChatMessage({ id: selectedConversation.id, name: selectedConversation.name }, text, 'admin')
    try {
      await ensureAdminChatIdentity()
      await sendPrivateChatMessage(selectedConversation.id, text)
    } catch (error) {
    }
  }

  return (
    <main className="chat-admin-page">
      <section className={`chat-admin-shell${showThreadOnMobile ? ' mobile-thread-active' : ''}`} aria-label="Quản lý tin nhắn">
        <aside className="chat-inbox">
          <div className="conversation-list">
            {visibleConversations.map((conversation) => (
              <button type="button" key={conversation.id} className={`conversation-row${selectedConversation?.id === conversation.id ? ' is-selected' : ''}`} onClick={() => selectConversation(conversation.id)}>
                <span className={`avatar avatar-${conversation.color}`}>{conversation.initials}</span>
                <span className="conversation-copy"><span className="conversation-name">{conversation.name}</span><span className="conversation-preview">{conversation.preview}</span></span>
                <span className="conversation-meta"><time>{formatMessageTime(conversation.time)}</time>{conversation.unread ? <b className="unread-count">{conversation.unread}</b> : null}</span>
              </button>
            ))}
            {visibleConversations.length === 0 && <p className="empty-search">Chưa có khách hàng nhắn tin.</p>}
          </div>
        </aside>
        <ChatUser conversation={selectedConversation} messages={messages} onSend={sendMessage} onBack={() => setShowThreadOnMobile(false)} />
      </section>
    </main>
  )
}
