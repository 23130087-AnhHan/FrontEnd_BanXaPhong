import { useEffect, useRef, useState } from 'react'
import ChatUser, { type ChatMessage } from './ChatUser'
import {
  getChatInitials,
  loadAdminChatConversations,
  saveAdminChatMessage,
  type LocalChatConversation,
} from '../../services/chatLocalStore'
import {
  ADMIN_CHAT_USER,
  chatUsernameFor,
  ensureAdminChatIdentity,
  sendPrivateChatMessage,
} from '../../services/chatSocket'
import './chat-admin.css'

function formatMessageTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

async function fetchChatUserNames(): Promise<Record<string, string>> {
  try {
    const res = await fetch('http://localhost:3001/users')
    if (!res.ok) return {}
    const users = (await res.json()) as { email?: string; hoTen?: string }[]
    const map: Record<string, string> = {}
    for (const user of users) {
      if (user.email && user.hoTen?.trim()) {
        map[chatUsernameFor(user.email)] = user.hoTen.trim()
      }
    }
    return map
  } catch {
    return {}
  }
}

export default function ChatHome() {
  const [conversations, setConversations] = useState<LocalChatConversation[]>([])
  const [userNames, setUserNames] = useState<Record<string, string>>({})
  const userNamesRef = useRef<Record<string, string>>({})
  const [selectedId, setSelectedId] = useState('')
  const [showThreadOnMobile, setShowThreadOnMobile] = useState(false)

  useEffect(() => {
    let active = true
    const refresh = () => setConversations(loadAdminChatConversations())
    const refreshFromStorage = (event: StorageEvent) => {
      if (event.key === 'saponi:adminChat:conversations:v1') refresh()
    }

    async function refreshUserNames() {
      const map = await fetchChatUserNames()
      if (!active) return
      userNamesRef.current = map
      setUserNames(map)
    }

    const onSocketMessage = (event: Event) => {
      const { name, mes } = (event as CustomEvent<{ name: string; mes: string }>).detail
      if (name === ADMIN_CHAT_USER) return
      const displayName = userNamesRef.current[name] || name
      saveAdminChatMessage({ id: name, name: displayName }, mes, 'customer')
      if (!userNamesRef.current[name]) void refreshUserNames()
    }

    refresh()
    void refreshUserNames()
    ensureAdminChatIdentity().catch(() => {})
    window.addEventListener('chat:message', onSocketMessage)
    window.addEventListener('chat:inbox-updated', refresh)
    window.addEventListener('storage', refreshFromStorage)
    return () => {
      active = false
      window.removeEventListener('chat:message', onSocketMessage)
      window.removeEventListener('chat:inbox-updated', refresh)
      window.removeEventListener('storage', refreshFromStorage)
    }
  }, [])

  const visibleConversations = conversations.map((item) => {
    const resolvedName = userNames[item.id] || item.name
    return {
      ...item,
      name: resolvedName,
      initials: getChatInitials(resolvedName),
    }
  })
  const selectedConversation = visibleConversations.find((item) => item.id === selectedId) ?? visibleConversations[0]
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
    } catch {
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
