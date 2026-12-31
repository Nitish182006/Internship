import { useState } from 'react'

const navigation = [
  { label: 'Overview', icon: '⌂' },
  { label: 'Students', icon: '◎' },
  { label: 'Documents', icon: '▤', tab: 'documents' },
  { label: 'AI Assistant', icon: '✦', tab: 'chat' },
  { label: 'Study History', icon: '◷', tab: 'history' },
]

export default function Sidebar({ user, onLogout, onOpenAssistant }) {
  const [collapsed, setCollapsed] = useState(false)
  const [active, setActive] = useState('Overview')

  function select(item) {
    setActive(item.label)
    if (item.tab) onOpenAssistant(item.tab)
    if (item.label === 'Students') {
      document.querySelector('[aria-label="Student list"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    if (item.label === 'Overview') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <aside className={`sidebar ${collapsed ? 'sidebar--collapsed' : ''}`} aria-label="Student navigation">
      <div className="sidebar-brand">
        <span className="sidebar-logo">S</span>
        {!collapsed && <span><strong>ScholarHub</strong><small>Academic workspace</small></span>}
        <button type="button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? '›' : '‹'}
        </button>
      </div>

      <nav className="sidebar-nav">
        <span className="sidebar-caption">{collapsed ? '•' : 'Workspace'}</span>
        {navigation.map((item) => (
          <button
            key={item.label}
            type="button"
            className={active === item.label ? 'active' : ''}
            onClick={() => select(item)}
            title={collapsed ? item.label : undefined}
          >
            <span>{item.icon}</span>
            {!collapsed && item.label}
          </button>
        ))}
      </nav>

      <div className="sidebar-insight">
        {!collapsed && <>
          <span className="sidebar-insight-icon">✦</span>
          <strong>Study smarter</strong>
          <p>Turn your notes into answers, summaries, and practice questions.</p>
          <button type="button" onClick={() => onOpenAssistant('chat')}>Ask your AI tutor</button>
        </>}
      </div>

      {user && (
        <button type="button" className="sidebar-profile" onClick={onLogout} title={`${user.name} · Logout`}>
          <span className="sidebar-avatar">{user.name?.slice(0, 1).toUpperCase()}</span>
          {!collapsed && <span><strong>{user.name}</strong><small>{user.role === 'admin' ? 'Administrator' : 'Student'}</small></span>}
          {!collapsed && <span>↗</span>}
        </button>
      )}
    </aside>
  )
}
