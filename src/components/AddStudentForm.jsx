import { useState } from 'react'
import { validateStudentForm } from '../utils/studentHelpers'

const INITIAL_FORM_STATE = {
  name: '',
  email: '',
  username: '',
  phone: '',
  city: '',
  company: '',
}

export default function AddStudentForm({ onAddStudent }) {
  const [formData, setFormData] = useState(INITIAL_FORM_STATE)
  const [errors, setErrors] = useState({})
  const [feedback, setFeedback] = useState('')

  function handleChange(event) {
    const { name, value } = event.target
    setFormData((prev) => ({ ...prev, [name]: value }))

    if (feedback) {
      setFeedback('')
    }

    if (errors[name]) {
      const updatedForm = { ...formData, [name]: value }
      const nextErrors = validateStudentForm(updatedForm)
      setErrors((prev) => ({
        ...prev,
        [name]: nextErrors[name],
      }))
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const validationErrors = validateStudentForm(formData)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      setFeedback('')
      return
    }

    const trimmedName = formData.name.trim()
    const trimmedEmail = formData.email.trim()
    const derivedUsername =
      formData.username.trim() ||
      trimmedName.toLowerCase().replace(/\s+/g, '.')

    try {
      await onAddStudent({
        name: trimmedName,
        email: trimmedEmail,
        username: derivedUsername,
        phone: formData.phone.trim() || 'Not provided',
        website: '',
        address: {
          city: formData.city.trim() || 'Main Campus',
        },
        company: {
          name: formData.company.trim() || 'Computer Science',
        },
      })

      setFormData(INITIAL_FORM_STATE)
      setErrors({})
      setFeedback(`Added "${trimmedName}" to the student roster.`)
    } catch (error) {
      setFeedback(error.message)
    }
  }

  function handleReset() {
    setFormData(INITIAL_FORM_STATE)
    setErrors({})
    setFeedback('')
  }

  return (
    <section className="form-card" aria-labelledby="add-student-heading">
      <div className="form-card-header">
        <div>
          <h2 id="add-student-heading" className="form-card-title">
            Add New Student
          </h2>
          <p className="form-card-subtitle">
            Enroll a student directly into the active roster. Name and email are required.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="student-form-grid">
          <div className="form-field">
            <label className="form-label" htmlFor="student-name">
              Full Name<span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              id="student-name"
              name="name"
              type="text"
              className={`form-input ${errors.name ? 'form-input-error' : ''}`}
              placeholder="e.g. Maya Lin"
              value={formData.name}
              onChange={handleChange}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'student-name-error' : undefined}
              required
            />
            {errors.name && (
              <span id="student-name-error" className="field-error" role="alert">
                {errors.name}
              </span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="student-email">
              Email Address<span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              id="student-email"
              name="email"
              type="email"
              className={`form-input ${errors.email ? 'form-input-error' : ''}`}
              placeholder="e.g. maya.lin@university.edu"
              value={formData.email}
              onChange={handleChange}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'student-email-error' : undefined}
              required
            />
            {errors.email && (
              <span id="student-email-error" className="field-error" role="alert">
                {errors.email}
              </span>
            )}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="student-username">
              Username
            </label>
            <input
              id="student-username"
              name="username"
              type="text"
              className="form-input"
              placeholder="e.g. mayalin"
              value={formData.username}
              onChange={handleChange}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="student-phone">
              Phone
            </label>
            <input
              id="student-phone"
              name="phone"
              type="tel"
              className="form-input"
              placeholder="e.g. 555-0148"
              value={formData.phone}
              onChange={handleChange}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="student-city">
              City / Campus
            </label>
            <input
              id="student-city"
              name="city"
              type="text"
              className="form-input"
              placeholder="e.g. Boston"
              value={formData.city}
              onChange={handleChange}
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="student-company">
              Department / Track
            </label>
            <input
              id="student-company"
              name="company"
              type="text"
              className="form-input"
              placeholder="e.g. Data Science"
              value={formData.company}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="form-footer">
          {feedback ? (
            <span className="form-feedback" role="status">
              {feedback}
            </span>
          ) : (
            <span />
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleReset}
            >
              Clear Form
            </button>
            <button type="submit" className="btn btn-primary">
              Add Student
            </button>
          </div>
        </div>
      </form>
    </section>
  )
}
