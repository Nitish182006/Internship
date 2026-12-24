import { useEffect, useRef, useState } from 'react'

const CHATBOT_API_URL = 'http://localhost:8000/api/chat'

export default function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Hi! I am the ScholarHub assistant. How can I help you?',
    },
  ])
  const messagesEndRef = useRef(null)

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isOpen])

  async function handleSubmit(event) {
    event.preventDefault()
    const message = input.trim()
    if (!message || isSending) return

    const nextMessages = [...messages, { role: 'user', content: message }]
    setMessages(nextMessages)
    setInput('')
    setIsSending(true)

    try {
      const response = await fetch(CHATBOT_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          history: nextMessages.slice(-12),
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to reach the chatbot.')
      }

      setMessages((current) => [
        ...current,
        { role: 'assistant', content: data.reply || 'I could not generate a response.' },
      ])
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: error.message || 'The chatbot is currently unavailable.',
        },
      ])
    } finally {
      setIsSending(false)
    }
  }

  function clearChat() {
    setMessages([
      {
        role: 'assistant',
        content: 'Hi! I am the ScholarHub assistant. How can I help you?',
      },
    ])
  }

  return (
    <div className="chatbot">
      {isOpen && (
        <section className="chatbot-panel" aria-label="ScholarHub chatbot">
          <header className="chatbot-header">
            <div className="chatbot-heading">
              <span className="chatbot-avatar" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 8V4H8" />
                  <rect width="16" height="12" x="4" y="8" rx="2" />
                  <path d="M2 14h2M20 14h2M9 12v2M15 12v2M9 18v2M15 18v2" />
                </svg>
              </span>
              <div>
                <h2>ScholarHub Assistant</h2>
                <p><span className="chatbot-online-dot" /> Online</p>
              </div>
            </div>
            <div className="chatbot-header-actions">
              <button type="button" onClick={clearChat} aria-label="Clear chat" title="Clear chat">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5" />
                </svg>
              </button>
              <button type="button" onClick={() => setIsOpen(false)} aria-label="Close chat" title="Close chat">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          </header>

          <div className="chatbot-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`chatbot-message-row chatbot-message-row--${message.role}`}
              >
                {message.role === 'assistant' && (
                  <span className="chatbot-message-avatar" aria-hidden="true">S</span>
                )}
                <div className="chatbot-message">{message.content}</div>
              </div>
            ))}
            {isSending && (
              <div className="chatbot-message-row chatbot-message-row--assistant">
                <span className="chatbot-message-avatar" aria-hidden="true">S</span>
                <div className="chatbot-message chatbot-typing" aria-label="Assistant is typing">
                  <span /><span /><span />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form className="chatbot-form" onSubmit={handleSubmit}>
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about students or the website..."
              aria-label="Chat message"
              disabled={isSending}
            />
            <button type="submit" aria-label="Send message" disabled={isSending || !input.trim()}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m22 2-7 20-4-9-9-4Z" />
                <path d="M22 2 11 13" />
              </svg>
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`chatbot-launcher ${isOpen ? 'chatbot-launcher--open' : ''}`}
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? 'Close ScholarHub assistant' : 'Open ScholarHub assistant'}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
            <path d="M8 10h.01M12 10h.01M16 10h.01" />
          </svg>
        )}
      </button>
    </div>
  )
}
