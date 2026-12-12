export type LocalChatMessage = {
  id: string
  from: 'customer' | 'admin'
  text: string
  time: string
}

export type LocalChatConversation = {
  id: string
  name: string
  initials: string
  color: string
  preview: string
  time: string
  unread: number
  messages: LocalChatMessage[]
}

export type LocalUserChatMessage = {
  id: string
  sender: 'bot' | 'user'
  text: string
  createdAt: string
}

export type LocalUserChatConversation = {
  userId: string
  updatedAt: string
  messages: LocalUserChatMessage[]
}

const STORAGE_KEY = 'saponi:adminChat:conversations:v1'
const USER_STORAGE_KEY = 'saponi:userChat:conversations:v1'

function readStorageList<T>(key: string): T[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(value) ? (value as T[]) : []
  } catch {
    return []
  }
}

export function getChatInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

export function saveAdminChatMessage(user: { id: string; name: string }, text: string, from: LocalChatMessage['from']) {
  const content = text.trim()
  if (!content) return

  const conversations = readStorageList<LocalChatConversation>(STORAGE_KEY)
  const index = conversations.findIndex((conversation) => conversation.id === user.id)
  const previous = index >= 0 ? conversations[index] : null
  const now = new Date()
  const message: LocalChatMessage = {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    from,
    text: content,
    time: now.toISOString(),
}

const name = user.name || user.id
const conversation: LocalChatConversation = {
    id: user.id,
    name,
    initials: getChatInitials(name),
    color: 'green',
    preview: content,
    time: now.toISOString(),
    unread: from === 'customer' ? (previous?.unread ?? 0) + 1 : previous?.unread ?? 0,
    messages: [...(previous?.messages ?? []), message],
}

if (index >= 0) {
        conversations[index] = conversation
}
else  {
        conversations.push(conversation)
}
  localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations))
  window.dispatchEvent(new Event('chat:inbox-updated'))
}

export function loadAdminChatConversations() {
  return readStorageList<LocalChatConversation>(STORAGE_KEY).sort(
    (a, b) => Date.parse(b.time) - Date.parse(a.time),
  )
}

export function saveUserChatMessage(
  userId: string,
  text: string,
  sender: LocalUserChatMessage['sender'] = 'user',
) {
  const content = text.trim()
  if (!content) return

  const conversations = readStorageList<LocalUserChatConversation>(USER_STORAGE_KEY)
  const index = conversations.findIndex((conversation) => conversation.userId === userId)
  const previous = index >= 0 ? conversations[index] : null
  const now = new Date()
  const message: LocalUserChatMessage = {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    sender,
    text: content,
    createdAt: now.toISOString(),
  }

  const conversation: LocalUserChatConversation = {
    userId,
    updatedAt: now.toISOString(),
    messages: [...(previous?.messages ?? []), message],
  }

  if (index >= 0) {
    conversations[index] = conversation
  } else {
    conversations.push(conversation)
  }
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(conversations))
  return message
}

export function loadUserChatMessages(userId: string): LocalUserChatMessage[] {
  const conversations = readStorageList<LocalUserChatConversation>(USER_STORAGE_KEY)
  return conversations.find((conversation) => conversation.userId === userId)?.messages ?? []
}

export function clearUserChatMessages(userId: string) {
  const conversations = readStorageList<LocalUserChatConversation>(USER_STORAGE_KEY).filter(
    (conversation) => conversation.userId !== userId,
  )
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(conversations))
}