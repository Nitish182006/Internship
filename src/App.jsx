import { useEffect, useRef, useState } from 'react'
import './App.css'
import Dashboard from './components/Dashboard'
import Footer from './components/Footer'
import Navbar from './components/Navbar'
import ChatbotWidget from './components/ChatbotWidget'
import Sidebar from './components/Sidebar'
import {
  addStudentRequest,
  deleteStudentRequest,
  filterStudents,
  loadStudentsRequest,
} from './utils/studentHelpers'
import { useAuth } from './auth/AuthContext'
import { useNavigate } from 'react-router-dom'

export default function App({ allowMutations = false, adminMode = false }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState('grid')

  const abortControllerRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    abortControllerRef.current = controller

    loadStudentsRequest(controller.signal, {
      onSuccess: setStudents,
      onError: setError,
      onComplete: () => setLoading(false),
    })

    return () => {
      controller.abort()
    }
  }, [])

  function handleReloadStudents() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    const controller = new AbortController()
    abortControllerRef.current = controller

    setLoading(true)
    setError(null)

    loadStudentsRequest(controller.signal, {
      onSuccess: setStudents,
      onError: setError,
      onComplete: () => setLoading(false),
    })
  }

  async function handleAddStudent(newStudentData) {
    const newStudent = await addStudentRequest({
      ...newStudentData,
    })
    setStudents((prevStudents) => [
      { ...newStudent, isLocal: true },
      ...prevStudents,
    ])
  }

  async function handleDeleteStudent(studentId) {
    await deleteStudentRequest(studentId)
    setStudents((prevStudents) =>
      prevStudents.filter((student) => student.id !== studentId),
    )
  }

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  function handleToggleView() {
    setViewMode((prevMode) => (prevMode === 'grid' ? 'list' : 'grid'))
  }

  const filteredStudents = filterStudents(students, searchQuery)

  return (
    <div className="app-shell">
      <Sidebar
        user={user}
        onLogout={handleLogout}
        onOpenAssistant={(tab) => window.dispatchEvent(new CustomEvent('scholarhub-open-assistant', { detail: tab }))}
      />
      <div className="app-content">
      <Navbar
        totalStudents={students.length}
        viewMode={viewMode}
        onToggleView={handleToggleView}
        onRefresh={handleReloadStudents}
        loading={loading}
        user={user}
        onLogout={handleLogout}
      />

      <Dashboard
        students={students}
        filteredStudents={filteredStudents}
        loading={loading}
        error={error}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        viewMode={viewMode}
        onToggleView={handleToggleView}
        onAddStudent={handleAddStudent}
        onDeleteStudent={handleDeleteStudent}
        onRetryFetch={handleReloadStudents}
        allowMutations={allowMutations}
        user={user}
      />

      <Footer
        totalStudents={students.length}
        visibleStudents={filteredStudents.length}
      />
      <ChatbotWidget />
      </div>
    </div>
  )
}
