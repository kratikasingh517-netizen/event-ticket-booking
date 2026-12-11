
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

  useEffect(() => {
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

    fetchEvents()
  }, [])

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

  return (
    <div className="app">
      <header className="navbar">
        <a href="/" className="brand">event<span>ora.</span></a>

        <nav>
          <a href="#events">Discover</a>
          <a href="#about">About us</a>
        </nav>

        <div className="nav-actions">
          <button className="login-btn">Log in</button>
          <button className="signup-btn">Create account</button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-content">
            <span className="eyebrow">EXPERIENCES WORTH REMEMBERING</span>
            <h1>Find your next<br />great <span>experience.</span></h1>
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
                      <span className="category-tag">{event.category}</span>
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
                          <small>{event.available_seats} seats available</small>
                        </div>
                        <button className="book-btn">View details</button>
                      </div>
                    </div>
                  </article>
                ))
              ) : (
                <p className="empty-state">No matching events found.</p>
              )}
            </div>
          )}
        </section>
      </main>

      <footer id="about">
        <a href="/" className="brand">event<span>ora.</span></a>
        <p>Making it easier to discover and experience events.</p>
        <span>© 2026 Eventora. All rights reserved.</span>
      </footer>
    </div>
  )
}

export default App
