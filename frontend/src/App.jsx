
import { useEffect, useState } from 'react'
import './App.css'
import API_BASE_URL from './api'

const categoryImages = {
  Technology:
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=900&q=85',
  Music:
    'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=900&q=85',
  Business:
    'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=900&q=85',
}

function App() {
  const [events, setEvents] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Authentication states
  const [authMode, setAuthMode] = useState('')
  const [authUser, setAuthUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')

  // Booking states
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [ticketCount, setTicketCount] = useState(1)
  const [bookingLoading, setBookingLoading] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [bookingMessage, setBookingMessage] = useState('')

  // My bookings states
  const [myBookings, setMyBookings] = useState([])
  const [bookingsLoading, setBookingsLoading] = useState(false)
  const [bookingsError, setBookingsError] = useState('')
  const [showBookings, setShowBookings] = useState(false)
  const [cancellingId, setCancellingId] = useState(null)
  const [cancelMessage, setCancelMessage] = useState('')

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
  })

  // Fetch upcoming events
  const fetchEvents = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/events`)

      if (!response.ok) {
        throw new Error('Unable to load events.')
      }

      const data = await response.json()
      setEvents(data)
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchEvents()
  }, [])

  // Restore logged-in user from saved token
  useEffect(() => {
    const token = localStorage.getItem('access_token')

    if (!token) return

    const fetchProfile = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!response.ok) {
          throw new Error('Session expired')
        }

        const user = await response.json()
        setAuthUser(user)
      } catch {
        localStorage.removeItem('access_token')
        setAuthUser(null)
      }
    }

    fetchProfile()
  }, [])

  // Search and category filtering
  const filteredEvents = events.filter((event) => {
    const matchesSearch =
      event.name.toLowerCase().includes(search.toLowerCase()) ||
      event.venue.toLowerCase().includes(search.toLowerCase())

    const matchesCategory =
      category === 'All' || event.category === category

    return matchesSearch && matchesCategory
  })

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).toUpperCase()
  }

  const formatDateTime = (dateString) => {
    return new Date(dateString).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  }

  // Open login or registration modal
  const openAuth = (mode) => {
    setAuthMode(mode)
    setAuthError('')
    setAuthMessage('')
    setFormData({
      name: '',
      email: '',
      password: '',
    })
  }

  const closeAuth = () => {
    setAuthMode('')
    setAuthError('')
    setAuthMessage('')
  }

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  // Handle registration and login
  const handleAuthSubmit = async (e) => {
    e.preventDefault()
    setAuthError('')
    setAuthMessage('')
    setAuthLoading(true)

    try {
      if (authMode === 'register') {
        const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(formData),
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.detail || 'Registration failed.')
        }

        setAuthMode('login')
        setFormData({
          name: '',
          email: formData.email,
          password: '',
        })

        setAuthMessage(
          'Account created successfully! Please log in.'
        )
      } else {
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: formData.email,
            password: formData.password,
          }),
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.detail || 'Login failed.')
        }

        const token = data.access_token
        localStorage.setItem('access_token', token)

        const profileResponse = await fetch(
          `${API_BASE_URL}/api/auth/me`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        if (!profileResponse.ok) {
          localStorage.removeItem('access_token')
          throw new Error('Unable to load your profile.')
        }

        const user = await profileResponse.json()

        setAuthUser(user)
        closeAuth()
      }
    } catch (err) {
      setAuthError(err.message || 'Something went wrong.')
    } finally {
      setAuthLoading(false)
    }
  }

  // Logout
  const handleLogout = () => {
    localStorage.removeItem('access_token')
    setAuthUser(null)
    setMyBookings([])
    setShowBookings(false)
    setCancelMessage('')
    closeAuth()
  }

  // Open booking form
  const handleBookClick = (event) => {
    if (!authUser) {
      openAuth('login')
      return
    }

    setSelectedEvent(event)
    setTicketCount(1)
    setBookingError('')
    setBookingMessage('')
  }

  // Book tickets using backend API
  const handleBooking = async () => {
    if (!selectedEvent) return

    const token = localStorage.getItem('access_token')

    if (!token) {
      setBookingError('Please log in before booking.')
      return
    }

    if (
      !Number.isInteger(ticketCount) ||
      ticketCount < 1 ||
      ticketCount > selectedEvent.available_seats
    ) {
      setBookingError('Please enter a valid ticket quantity.')
      return
    }

    setBookingError('')
    setBookingMessage('')
    setBookingLoading(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/events/${selectedEvent.id}/book`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            tickets: ticketCount,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Booking failed.')
      }

      setBookingMessage(
        `Booking confirmed! Your booking ID is ${data.id}.`
      )

      setEvents((previousEvents) =>
        previousEvents.map((event) =>
          event.id === selectedEvent.id
            ? {
                ...event,
                available_seats:
                  event.available_seats - ticketCount,
              }
            : event
        )
      )

      setSelectedEvent(null)

      if (showBookings) {
        fetchMyBookings()
      }
    } catch (err) {
      setBookingError(err.message || 'Something went wrong.')
    } finally {
      setBookingLoading(false)
    }
  }

  // Fetch bookings of logged-in user
  const fetchMyBookings = async () => {
    const token = localStorage.getItem('access_token')

    if (!token) return

    setBookingsLoading(true)
    setBookingsError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/bookings/me`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to load bookings.')
      }

      setMyBookings(data)
    } catch (err) {
      setBookingsError(err.message || 'Something went wrong.')
    } finally {
      setBookingsLoading(false)
    }
  }

  // Open My Bookings section
  const handleShowBookings = () => {
    setShowBookings((previous) => !previous)
    setCancelMessage('')

    if (!showBookings) {
      fetchMyBookings()
    }
  }

  // Cancel a booking
  const handleCancelBooking = async (bookingId) => {
    const shouldCancel = window.confirm(
      'Are you sure you want to cancel this booking?'
    )

    if (!shouldCancel) return

    const token = localStorage.getItem('access_token')

    if (!token) {
      setBookingsError('Please log in again.')
      return
    }

    setCancellingId(bookingId)
    setBookingsError('')
    setCancelMessage('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/bookings/${bookingId}/cancel`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Cancellation failed.')
      }

      setCancelMessage(
        `Booking #${bookingId} cancelled successfully.`
      )

      await fetchMyBookings()
      await fetchEvents()
    } catch (err) {
      setBookingsError(err.message || 'Something went wrong.')
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <div className="app">
      <header className="navbar">
        <a href="/" className="brand">
          event<span>ora.</span>
        </a>

        <nav>
          <a href="#events">Discover</a>
          <a href="#about">About us</a>
          {authUser && (
            <button
              className="login-btn"
              onClick={handleShowBookings}
            >
              {showBookings ? 'Hide bookings' : 'My bookings'}
            </button>
          )}
        </nav>

        <div className="nav-actions">
          {authUser ? (
            <>
              <span className="welcome-user">
                Hi, {authUser.name}
              </span>

              <button
                className="login-btn"
                onClick={handleLogout}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <button
                className="login-btn"
                onClick={() => openAuth('login')}
              >
                Log in
              </button>

              <button
                className="signup-btn"
                onClick={() => openAuth('register')}
              >
                Create account
              </button>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-content">
            <span className="eyebrow">
              EXPERIENCES WORTH REMEMBERING
            </span>

            <h1>
              Find your next<br />
              great <span>experience.</span>
            </h1>

            <p>
              Discover inspiring events, connect with people
              and make every moment count.
            </p>

            <a href="#events" className="primary-btn">
              Explore events <span>→</span>
            </a>
          </div>

          <div className="hero-image">
            <img
              src="https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1200&q=90"
              alt="Audience enjoying a live event"
            />

            <div className="image-caption">
              <span>DISCOVER SOMETHING NEW</span>
              <strong>Experiences begin here.</strong>
            </div>
          </div>
        </section>

        <section className="events-section" id="events">
          <div className="section-heading">
            <div>
              <span className="eyebrow">WHAT'S HAPPENING</span>
              <h2>Explore upcoming events</h2>
              <p>Find the right event for your next outing.</p>
            </div>

            <span className="event-count">
              {filteredEvents.length} events
            </span>
          </div>

          <div className="event-toolbar">
            <input
              type="search"
              placeholder="Search by event name or venue..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search events"
            />

            <div className="category-list">
              {['All', 'Technology', 'Music', 'Business'].map((item) => (
                <button
                  key={item}
                  className={category === item ? 'selected' : ''}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="empty-state">Loading events...</p>
          ) : error ? (
            <p className="empty-state">{error}</p>
          ) : (
            <div className="event-grid">
              {filteredEvents.length > 0 ? (
                filteredEvents.map((event) => (
                  <article className="event-card" key={event.id}>
                    <div className="event-image">
                      <img
                        src={
                          categoryImages[event.category] ||
                          categoryImages.Technology
                        }
                        alt={event.name}
                      />

                      <span className="category-tag">
                        {event.category}
                      </span>
                    </div>

                    <div className="event-info">
                      <span className="event-date">
                        {formatDate(event.event_datetime)}
                      </span>

                      <h3>{event.name}</h3>
                      <p className="venue">{event.venue}</p>

                      <div className="card-footer">
                        <div className="price">
                          <small>Tickets from</small>

                          <strong>
                            ₹{event.ticket_price.toLocaleString('en-IN')}
                          </strong>

                          <small>
                            {event.available_seats} seats available
                          </small>
                        </div>

                        <button
                          className="book-btn"
                          onClick={() => handleBookClick(event)}
                          disabled={event.available_seats < 1}
                        >
                          {event.available_seats < 1
                            ? 'Sold out'
                            : 'Book tickets'}
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              ) : (
                <p className="empty-state">
                  No matching events found.
                </p>
              )}
            </div>
          )}
        </section>

        {/* My Bookings Section */}
        {showBookings && (
          <section className="events-section" id="my-bookings">
            <div className="section-heading">
              <div>
                <span className="eyebrow">YOUR ACTIVITY</span>
                <h2>My bookings</h2>
                <p>View and manage your event reservations.</p>
              </div>

              <button
                className="login-btn"
                onClick={fetchMyBookings}
                disabled={bookingsLoading}
              >
                Refresh
              </button>
            </div>

            {bookingsLoading ? (
              <p className="empty-state">Loading your bookings...</p>
            ) : bookingsError ? (
              <p className="empty-state">{bookingsError}</p>
            ) : (
              <>
                {cancelMessage && (
                  <div className="auth-message">
                    {cancelMessage}
                  </div>
                )}

                {myBookings.length === 0 ? (
                  <p className="empty-state">
                    You haven't booked any events yet.
                  </p>
                ) : (
                  <div className="event-grid">
                    {myBookings.map((booking) => {
                      const bookedEvent = events.find(
                        (event) => event.id === booking.event_id
                      )

                      return (
                        <article
                          className="event-card"
                          key={booking.id}
                        >
                          <div className="event-info">
                            <span className="event-date">
                              BOOKING #{booking.id}
                            </span>

                            <h3>
                              {bookedEvent
                                ? bookedEvent.name
                                : `Event #${booking.event_id}`}
                            </h3>

                            <p className="venue">
                              {bookedEvent
                                ? bookedEvent.venue
                                : 'Event details unavailable'}
                            </p>

                            <p>
                              Tickets: {booking.tickets}
                            </p>

                            <p>
                              Price per ticket: ₹
                              {Number(
                                booking.price_at_booking
                              ).toLocaleString('en-IN')}
                            </p>

                            <p>
                              Total: ₹
                              {(
                                booking.price_at_booking *
                                booking.tickets
                              ).toLocaleString('en-IN')}
                            </p>

                            <p>
                              Booked on:{' '}
                              {formatDateTime(
                                booking.booking_datetime
                              )}
                            </p>

                            <p>
                              Status:{' '}
                              <strong>
                                {booking.status.toUpperCase()}
                              </strong>
                            </p>

                            {booking.status === 'confirmed' && (
                              <button
                                className="book-btn"
                                onClick={() =>
                                  handleCancelBooking(booking.id)
                                }
                                disabled={
                                  cancellingId === booking.id
                                }
                              >
                                {cancellingId === booking.id
                                  ? 'Cancelling...'
                                  : 'Cancel booking'}
                              </button>
                            )}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </main>

      <footer id="about">
        <a href="/" className="brand">
          event<span>ora.</span>
        </a>

        <p>Making it easier to discover and experience events.</p>

        <span>© 2026 Eventora. All rights reserved.</span>
      </footer>

      {/* Login and Registration Modal */}
      {authMode && (
        <div
          className="auth-overlay"
          onClick={closeAuth}
        >
          <div
            className="auth-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="auth-close"
              onClick={closeAuth}
              aria-label="Close"
            >
              ×
            </button>

            <span className="eyebrow">
              WELCOME TO EVENTORA
            </span>

            <h2>
              {authMode === 'login'
                ? 'Welcome back.'
                : 'Create your account.'}
            </h2>

            <p>
              {authMode === 'login'
                ? 'Log in to continue exploring events.'
                : 'Join Eventora and discover exciting experiences.'}
            </p>

            {authMessage && (
              <div className="auth-message">
                {authMessage}
              </div>
            )}

            {authError && (
              <div className="auth-error">
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit}>
              {authMode === 'register' && (
                <input
                  type="text"
                  name="name"
                  placeholder="Full name"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  minLength={2}
                />
              )}

              <input
                type="email"
                name="email"
                placeholder="Email address"
                value={formData.email}
                onChange={handleInputChange}
                required
              />

              <input
                type="password"
                name="password"
                placeholder="Password"
                value={formData.password}
                onChange={handleInputChange}
                required
                minLength={8}
              />

              <button
                type="submit"
                className="signup-btn auth-submit"
                disabled={authLoading}
              >
                {authLoading
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Log in'
                    : 'Create account'}
              </button>
            </form>

            <div className="auth-switch">
              {authMode === 'login' ? (
                <>
                  Don't have an account?{' '}
                  <button
                    onClick={() => openAuth('register')}
                  >
                    Sign up
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    onClick={() => openAuth('login')}
                  >
                    Log in
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Booking Confirmation Message */}
      {bookingMessage && (
        <div className="booking-notice">
          {bookingMessage}
          <button onClick={() => setBookingMessage('')}>
            Close
          </button>
        </div>
      )}

      {/* Booking Modal */}
      {selectedEvent && (
        <div
          className="auth-overlay"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="auth-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="auth-close"
              onClick={() => setSelectedEvent(null)}
              aria-label="Close"
            >
              ×
            </button>

            <span className="eyebrow">EVENTORA BOOKING</span>

            <h2>Book your tickets.</h2>

            <p>{selectedEvent.name}</p>
            <p>Venue: {selectedEvent.venue}</p>
            <p>
              Ticket price: ₹
              {selectedEvent.ticket_price.toLocaleString('en-IN')}
            </p>
            <p>
              Available seats: {selectedEvent.available_seats}
            </p>

            <label htmlFor="ticket-count">
              Number of tickets
            </label>

            <input
              id="ticket-count"
              type="number"
              min="1"
              max={selectedEvent.available_seats}
              value={ticketCount}
              onChange={(e) => {
                const value = Number(e.target.value)
                setTicketCount(value)
                setBookingError('')
              }}
            />

            <h3>
              Total: ₹
              {(selectedEvent.ticket_price * ticketCount).toLocaleString('en-IN')}
            </h3>

            {bookingError && (
              <div className="auth-error">
                {bookingError}
              </div>
            )}

            <button
              className="signup-btn auth-submit"
              onClick={handleBooking}
              disabled={
                bookingLoading ||
                !Number.isInteger(ticketCount) ||
                ticketCount < 1 ||
                ticketCount > selectedEvent.available_seats
              }
            >
              {bookingLoading
                ? 'Booking...'
                : 'Confirm booking'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
