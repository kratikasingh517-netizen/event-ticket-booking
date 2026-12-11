
import { useState } from 'react'
import API_BASE_URL from './api'

const emptyForm = {
  event_code: '',
  name: '',
  venue: '',
  category: 'Technology',
  event_datetime: '',
  ticket_price: '',
  available_seats: '',
}

function toLocalDateTime(dateString) {
  const date = new Date(dateString)
  const offset = date.getTimezoneOffset()
  const localDate = new Date(date.getTime() - offset * 60 * 1000)

  return localDate.toISOString().slice(0, 16)
}

function AdminDashboard({ events, onEventsChange }) {
  const [formData, setFormData] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const token = localStorage.getItem('access_token')

  const handleChange = (e) => {
    const { name, value } = e.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const resetForm = () => {
    setFormData(emptyForm)
    setEditingId(null)
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    setLoading(true)
    setMessage('')
    setError('')

    const payload = {
      ...formData,
      event_datetime: new Date(formData.event_datetime).toISOString(),
      ticket_price: Number(formData.ticket_price),
      available_seats: Number(formData.available_seats),
    }

    try {
      const url = editingId
        ? `${API_BASE_URL}/api/events/${editingId}`
        : `${API_BASE_URL}/api/events`

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      const data = response.status === 204
        ? null
        : await response.json()

      if (!response.ok) {
        throw new Error(data?.detail || 'Unable to save event.')
      }

      setMessage(
        editingId
          ? 'Event updated successfully.'
          : 'Event created successfully.'
      )

      resetForm()
      await onEventsChange()
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = (event) => {
    setEditingId(event.id)

    setFormData({
      event_code: event.event_code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      event_datetime: toLocalDateTime(event.event_datetime),
      ticket_price: String(event.ticket_price),
      available_seats: String(event.available_seats),
    })

    setMessage('')
    setError('')

    document.getElementById('admin-event-form')?.scrollIntoView({
      behavior: 'smooth',
    })
  }

  const handleDelete = async (eventId) => {
    const shouldDelete = window.confirm(
      'Are you sure you want to delete this event?'
    )

    if (!shouldDelete) return

    setLoading(true)
    setMessage('')
    setError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/events/${eventId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.detail || 'Unable to delete event.')
      }

      setMessage('Event deleted successfully.')
      await onEventsChange()
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  const handleAddSeats = async (eventId) => {
    const input = window.prompt(
      'Enter the number of additional seats:'
    )

    if (input === null) return

    const seats = Number(input)

    if (!Number.isInteger(seats) || seats <= 0) {
      setError('Please enter a valid positive whole number.')
      setMessage('')
      return
    }

    setLoading(true)
    setMessage('')
    setError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/events/${eventId}/add-seats`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ seats }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to add seats.')
      }

      setMessage(`${seats} seats added successfully.`)
      await onEventsChange()
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="events-section admin-section" id="admin-dashboard">
      <div className="section-heading">
        <div>
          <span className="eyebrow">ADMINISTRATION</span>
          <h2>Manage events</h2>
          <p>Create, update and manage your event listings.</p>
        </div>
      </div>

      {message && (
        <div className="auth-message">{message}</div>
      )}

      {error && (
        <div className="auth-error">{error}</div>
      )}

      <div className="admin-form-container" id="admin-event-form">
        <h3>{editingId ? 'Edit event' : 'Create a new event'}</h3>

        <form className="admin-event-form" onSubmit={handleSubmit}>
          <input
            type="text"
            name="event_code"
            placeholder="Event code"
            value={formData.event_code}
            onChange={handleChange}
            required
          />

          <input
            type="text"
            name="name"
            placeholder="Event name"
            value={formData.name}
            onChange={handleChange}
            required
          />

          <input
            type="text"
            name="venue"
            placeholder="Venue"
            value={formData.venue}
            onChange={handleChange}
            required
          />

          <select
            name="category"
            value={formData.category}
            onChange={handleChange}
            required
          >
            <option value="Technology">Technology</option>
            <option value="Music">Music</option>
            <option value="Business">Business</option>
          </select>

          <label>
            Event date and time
            <input
              type="datetime-local"
              name="event_datetime"
              value={formData.event_datetime}
              onChange={handleChange}
              required
            />
          </label>

          <input
            type="number"
            name="ticket_price"
            placeholder="Ticket price"
            min="0"
            step="0.01"
            value={formData.ticket_price}
            onChange={handleChange}
            required
          />

          <input
            type="number"
            name="available_seats"
            placeholder="Available seats"
            min="0"
            step="1"
            value={formData.available_seats}
            onChange={handleChange}
            required
          />

          <div className="admin-form-actions">
            <button
              type="submit"
              className="signup-btn"
              disabled={loading}
            >
              {loading
                ? 'Please wait...'
                : editingId
                  ? 'Update event'
                  : 'Create event'}
            </button>

            {editingId && (
              <button
                type="button"
                className="login-btn"
                onClick={resetForm}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="admin-event-list">
        <h3>Existing events</h3>

        {events.length === 0 ? (
          <p className="empty-state">No events available.</p>
        ) : (
          events.map((event) => (
            <article className="admin-event-item" key={event.id}>
              <div>
                <span className="event-date">
                  {event.event_code}
                </span>

                <h3>{event.name}</h3>

                <p className="venue">
                  {event.venue} · {event.category}
                </p>

                <p>
                  ₹{Number(event.ticket_price).toLocaleString('en-IN')}
                  {' · '}
                  {event.available_seats} seats available
                </p>
              </div>

              <div className="admin-event-actions">
                <button
                  type="button"
                  className="login-btn"
                  onClick={() => handleEdit(event)}
                  disabled={loading}
                >
                  Edit
                </button>

                <button
                  type="button"
                  className="login-btn"
                  onClick={() => handleAddSeats(event.id)}
                  disabled={loading}
                >
                  Add seats
                </button>

                <button
                  type="button"
                  className="book-btn"
                  onClick={() => handleDelete(event.id)}
                  disabled={loading}
                >
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  )
}

export default AdminDashboard
