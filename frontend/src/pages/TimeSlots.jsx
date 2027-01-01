import { useEffect, useState } from 'react'

// Today's date in Nepal. The sv-SE format gives 2026-12-28
function getToday() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kathmandu' })
}

// With an appointment, this page changes its time. Without one, it books a new appointment
function TimeSlots({ doctor, appointment, canBook, goBack }) {
  const [date, setDate] = useState(getToday())
  const [slots, setSlots] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [booking, setBooking] = useState(false)
  const [bookingMessage, setBookingMessage] = useState('')
  const [bookingError, setBookingError] = useState('')
  const [bookedId, setBookedId] = useState(null)

  // Get the free slots again every time the date changes
  useEffect(() => {
    let oldRequest = false

    async function loadSlots() {
      let newSlots = []
      let newError = ''

      try {
        const res = await fetch(`/api/doctors/${doctor.id}/slots?date=${date}`)
        const data = await res.json()
        if (res.ok) {
          newSlots = data
        } else {
          newError = data.error
        }
      } catch {
        newError = 'Could not load time slots. Please try again.'
      }

      // If the date was changed while waiting, do not show the old answer
      if (!oldRequest) {
        setSlots(newSlots)
        setError(newError)
        setLoading(false)
      }
    }

    loadSlots()

    return () => {
      oldRequest = true
    }
  }, [doctor.id, date])

  function handleDateChange(event) {
    // The date is empty if the user clears the input, so keep the old one
    if (event.target.value) {
      setDate(event.target.value)
      setLoading(true)
      setBookingMessage('')
      setBookingError('')
    }
  }

  async function handleBook(slot) {
    const time = `${slot.start_time} - ${slot.end_time}`
    const question = appointment
      ? `Move your appointment to ${time} on ${date}? You will get a new token number.`
      : `Book ${time} on ${date} with ${doctor.name}?`
    if (!window.confirm(question)) {
      return
    }

    setBookingMessage('')
    setBookingError('')
    setBooking(true)

    try {
      const url = appointment
        ? `/api/appointments/${appointment.id}/reschedule`
        : '/api/appointments'
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slot_id: slot.id }),
      })
      const data = await res.json()

      if (res.ok) {
        const text = appointment ? 'Moved to' : 'Booked'
        setBookingMessage(`${text} ${time} on ${date}. Your token number is ${data.token}.`)
        // A new booking gives its id. A moved booking keeps the old one
        setBookedId(appointment ? appointment.id : data.id)
      } else {
        setBookingError(data.error)
      }

      // 404 and 409 mean the slot is gone, so remove it from the list too
      if (res.ok || res.status === 404 || res.status === 409) {
        setSlots(slots.filter((item) => item.id !== slot.id))
      }
    } catch {
      setBookingError('Cannot reach the server. Please try again.')
    }
    setBooking(false)
  }

  return (
    <section>
      <button
        type="button"
        className="mb-4 cursor-pointer font-medium text-teal-700 underline hover:text-teal-900"
        onClick={goBack}
      >
        {appointment ? 'Back to my appointments' : 'Back to doctors'}
      </button>

      <h2 className="text-2xl font-bold break-words text-gray-900">{doctor.name}</h2>
      <p className="mb-6 break-words text-gray-600">
        {appointment
          ? `Old time: ${appointment.date}, ${appointment.start_time} to ${appointment.end_time}. Choose a new time.`
          : `${doctor.speciality}, Rs. ${doctor.fee_npr}`}
      </p>

      <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="date">Choose a date</label>
      <input
        className="mb-6 rounded-lg border border-gray-500 bg-white px-3 py-2 text-gray-900 focus:outline-2 focus:outline-teal-600"
        id="date"
        type="date"
        min={getToday()}
        value={date}
        onChange={handleDateChange}
        disabled={booking}
      />

      {bookingMessage && (
        <p role="status" className="mb-4 rounded-lg bg-green-100 px-3 py-2 text-green-800">
          {bookingMessage}{' '}
          <a className="font-medium underline" href={`/api/appointments/${bookedId}/slip`} download>
            Download slip
          </a>
        </p>
      )}

      {bookingError && (
        <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
          {bookingError}
        </p>
      )}

      <h3 className="mb-3 text-lg font-semibold text-gray-900">Free times</h3>

      {loading && <p className="text-gray-600">Loading times...</p>}

      {!loading && error && (
        <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {!loading && !error && slots.length === 0 && (
        <p className="text-gray-600">No free times on this date. Try another date.</p>
      )}

      {!loading && !error && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {slots.map((slot) => (
            <li key={slot.id} className="rounded-lg bg-white px-3 py-2 text-center text-gray-900 shadow">
              {slot.start_time} - {slot.end_time}
              {canBook && (
                <button
                  type="button"
                  className="mt-2 w-full cursor-pointer rounded-lg bg-teal-700 px-3 py-1 font-semibold text-white hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60"
                  aria-label={`${appointment ? 'Move to' : 'Book'} ${slot.start_time} - ${slot.end_time}`}
                  onClick={() => handleBook(slot)}
                  disabled={booking}
                >
                  {appointment ? 'Move here' : 'Book'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default TimeSlots