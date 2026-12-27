import { useEffect, useState } from 'react'

// Today's date in Nepal. The sv-SE format gives 2026-12-28
function getToday() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kathmandu' })
}

function TimeSlots({ doctor, goToDoctors }) {
  const [date, setDate] = useState(getToday())
  const [slots, setSlots] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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
    }
  }

  return (
    <section>
      <button
        type="button"
        className="mb-4 cursor-pointer font-medium text-teal-700 underline hover:text-teal-900"
        onClick={goToDoctors}
      >
        Back to doctors
      </button>

      <h2 className="text-2xl font-bold break-words text-gray-900">{doctor.name}</h2>
      <p className="mb-6 break-words text-gray-600">
        {doctor.speciality}, Rs. {doctor.fee_npr}
      </p>

      <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="date">Choose a date</label>
      <input
        className="mb-6 rounded-lg border border-gray-500 bg-white px-3 py-2 text-gray-900 focus:outline-2 focus:outline-teal-600"
        id="date"
        type="date"
        min={getToday()}
        value={date}
        onChange={handleDateChange}
      />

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
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default TimeSlots