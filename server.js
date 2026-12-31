import express from 'express'
import crypto from 'crypto'

const app = express()
const PORT = 3000

app.use(express.json())

app.use((request, response, next) => {
  const origin = request.headers.origin
  if (origin === 'http://localhost:5173' || origin === 'http://127.0.0.1:5173') {
    response.header('Access-Control-Allow-Origin', origin)
  }
  response.header('Access-Control-Allow-Headers', 'Content-Type')
  response.header('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS')
  response.header('Access-Control-Allow-Credentials', 'true')

  if (request.method === 'OPTIONS') {
    return response.sendStatus(204)
  }

  next()
})

const COOKIE_NAME = 'scholarhub_session'
const SESSION_MAX_AGE_SECONDS = 28800
const SESSION_SECRET =
  process.env.SESSION_SECRET || 'scholarhub-development-session-secret'

const users = [
  {
    id: 'admin-1',
    name: 'ScholarHub Admin',
    email: 'admin@scholarhub.com',
    password: 'Admin123!',
    role: 'admin',
  },
  {
    id: 'student-1',
    name: 'Student Viewer',
    email: 'student@scholarhub.com',
    password: 'Student123!',
    role: 'student',
  },
]

function parseCookies(cookieHeader = '') {
  return Object.fromEntries(
    cookieHeader
      .split(';')
      .map((cookie) => cookie.trim())
      .filter(Boolean)
      .map((cookie) => {
        const separatorIndex = cookie.indexOf('=')
        return [
          cookie.slice(0, separatorIndex),
          decodeURIComponent(cookie.slice(separatorIndex + 1)),
        ]
      }),
  )
}

function encodeSession(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

function createSessionToken(user) {
  const payload = encodeSession({
    user,
    expiresAt: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  })
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url')

  return `${payload}.${signature}`
}

function verifySessionToken(token) {
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return null

  const expectedSignature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url')

  if (
    signature.length !== expectedSignature.length ||
    !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))
  ) {
    return null
  }

  try {
    const session = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    )
    if (!session.user || session.expiresAt <= Date.now()) return null
    return session
  } catch {
    return null
  }
}

function getSession(request) {
  const cookies = parseCookies(request.headers.cookie)
  const token = cookies[COOKIE_NAME]
  return token ? verifySessionToken(token) : null
}

function requireAuth(request, response, next) {
  const session = getSession(request)
  if (!session) {
    return response.status(401).json({ error: 'Authentication required.' })
  }
  request.user = session.user
  next()
}

function requireRole(role) {
  return (request, response, next) => {
    if (request.user.role !== role) {
      return response.status(403).json({ error: 'You do not have permission for this action.' })
    }
    next()
  }
}

function setSessionCookie(response, token) {
  response.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  )
}

let students = [
  {
    id: 1,
    name: 'Leanne Graham',
    email: 'leanne.graham@university.edu',
    username: 'leanne',
    phone: '555-0101',
    address: { city: 'Boston' },
    company: { name: 'Computer Science' },
  },
  {
    id: 2,
    name: 'Ervin Howell',
    email: 'ervin.howell@university.edu',
    username: 'ervin',
    phone: '555-0102',
    address: { city: 'New York' },
    company: { name: 'Data Science' },
  },
  {
    id: 3,
    name: 'Clementine Bauch',
    email: 'clementine.bauch@university.edu',
    username: 'clementine',
    phone: '555-0103',
    address: { city: 'Chicago' },
    company: { name: 'Engineering' },
  },
]

function validateStudent(body) {
  const errors = {}
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim() : ''

  if (name.length < 2) {
    errors.name = 'Name must be at least 2 characters.'
  }

  if (!email) {
    errors.email = 'Email is required.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Email must be a valid email address.'
  }

  return errors
}

app.get('/', (request, response) => {
  response.json({
    status: 'running',
    message: 'Student API server is online.',
    port: PORT,
  })
})

app.post('/api/auth/register', (request, response) => {
  const name = typeof request.body.name === 'string' ? request.body.name.trim() : ''
  const email = typeof request.body.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const password = typeof request.body.password === 'string' ? request.body.password : ''

  if (name.length < 2) {
    return response.status(400).json({ error: 'Please enter your full name.' })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return response.status(400).json({ error: 'Please enter a valid email address.' })
  }
  if (password.length < 6) {
    return response.status(400).json({ error: 'Password must be at least 6 characters.' })
  }
  if (users.some((item) => item.email === email)) {
    return response.status(409).json({ error: 'An account with this email already exists.' })
  }

  const newUser = {
    id: `student-${Date.now()}`,
    name,
    email,
    password,
    role: 'student',
  }
  users.push(newUser)

  const sessionUser = {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    role: newUser.role,
  }
  setSessionCookie(response, createSessionToken(sessionUser))
  response.status(201).json({ user: sessionUser })
})

app.post('/api/auth/login', (request, response) => {
  const email = typeof request.body.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const password = typeof request.body.password === 'string' ? request.body.password : ''
  const user = users.find((item) => item.email === email)

  if (!user || user.password !== password) {
    return response.status(401).json({ error: 'Invalid email or password.' })
  }

  const sessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  }
  setSessionCookie(response, createSessionToken(sessionUser))
  response.json({ user: sessionUser })
})

app.get('/api/auth/me', requireAuth, (request, response) => {
  response.json({ user: request.user })
})

app.post('/api/auth/logout', requireAuth, (request, response) => {
  response.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`,
  )
  response.json({ success: true })
})

app.get('/api/students', requireAuth, (request, response) => {
  response.json(students)
})

app.get('/api/students/:id', requireAuth, (request, response) => {
  const id = Number(request.params.id)
  const student = students.find((item) => item.id === id)

  if (!student) {
    return response.status(404).json({
      error: 'Student not found',
      message: `No student exists with ID ${request.params.id}.`,
    })
  }

  response.json(student)
})

app.post('/api/students', requireAuth, requireRole('admin'), (request, response) => {
  const errors = validateStudent(request.body)

  if (Object.keys(errors).length > 0) {
    return response.status(400).json({
      error: 'Validation failed',
      details: errors,
    })
  }

  const name = request.body.name.trim()
  const email = request.body.email.trim()
  const username =
    typeof request.body.username === 'string' && request.body.username.trim()
      ? request.body.username.trim()
      : name.toLowerCase().replace(/\s+/g, '.')

  const duplicateEmail = students.some(
    (student) => student.email.toLowerCase() === email.toLowerCase(),
  )

  if (duplicateEmail) {
    return response.status(400).json({
      error: 'Validation failed',
      details: { email: 'A student with this email already exists.' },
    })
  }

  const maxId = students.reduce(
    (highest, student) => Math.max(highest, Number(student.id) || 0),
    0,
  )

  const newStudent = {
    id: maxId + 1,
    name,
    email,
    username,
    phone:
      typeof request.body.phone === 'string' && request.body.phone.trim()
        ? request.body.phone.trim()
        : 'Not provided',
    address: {
      city:
        typeof request.body.address?.city === 'string' &&
        request.body.address.city.trim()
          ? request.body.address.city.trim()
          : 'Main Campus',
    },
    company: {
      name:
        typeof request.body.company?.name === 'string' &&
        request.body.company.name.trim()
          ? request.body.company.name.trim()
          : 'Computer Science',
    },
  }

  students = [newStudent, ...students]
  response.status(201).json(newStudent)
})

app.delete('/api/students/:id', requireAuth, requireRole('admin'), (request, response) => {
  const id = Number(request.params.id)
  const existingStudent = students.find((item) => item.id === id)

  if (!existingStudent) {
    return response.status(404).json({ error: 'Student not found.' })
  }

  students = students.filter((item) => item.id !== id)
  response.status(204).end()
})

app.listen(PORT, () => {
  console.log(`Student API server running on http://localhost:${PORT}`)
})
