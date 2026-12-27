import { useState } from 'react'

const labelStyle = 'mb-1 block text-sm font-medium text-gray-700'
const inputStyle =
  'mb-4 w-full rounded-lg border border-gray-500 px-3 py-2 text-gray-900 focus:outline-2 focus:outline-teal-600'
const buttonStyle =
  'w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60'

// Today's date in Nepal. The sv-SE format gives 2026-12-28
function getToday() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kathmandu' })
}

function CreateSlots({ doctor, goToDoctors }) {
  const [date, setDate] = useState(getToday())
  const [minutes, setMinutes] = useState('15')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault() // stop the page from reloading
    setMessage('')
    setError('')
    setLoading(true)

    try {
      const res = await fetch(`/api/doctors/${doctor.id}/slots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Inputs give text, but the backend needs the minutes as a number
        body: JSON.stringify({ date, minutes: Number(minutes) }),
      })
      const data = await res.json()

      if (res.ok) {
        setMessage(`${data.created} slots created for ${date}`)
      } else {
        setError(data.error)
      }
    } catch {
      setError('Cannot reach the server. Please try again.')
    }
    setLoading(false)
  }

  return (
    <section className="mx-auto max-w-md rounded-xl bg-white p-6 shadow">
      <h2 className="text-2xl font-bold text-gray-900">Create time slots</h2>
      <p className="mt-1 break-words text-gray-600">
        {doctor.name} works from {doctor.work_start} to {doctor.work_end}. These hours will be split
        into slots.
      </p>

      <form className="mt-6" onSubmit={handleSubmit}>
        <label className={labelStyle} htmlFor="date">Date</label>
        <input
          className={inputStyle}
          id="date"
          type="date"
          min={getToday()}
          value={date}
          onChange={(event) => setDate(event.target.value)}
          required
        />

        <label className={labelStyle} htmlFor="minutes">Minutes for each slot (5 to 120)</label>
        <input
          className={inputStyle}
          id="minutes"
          type="number"
          min={5}
          max={120}
          value={minutes}
          onChange={(event) => setMinutes(event.target.value)}
          required
        />

        {message && (
          <p role="status" className="mb-4 rounded-lg bg-green-100 px-3 py-2 text-sm text-green-800">
            {message}
          </p>
        )}

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}

        <button type="submit" className={buttonStyle} disabled={loading}>
          {loading ? 'Creating slots...' : 'Create slots'}
        </button>
        <button
          type="button"
          className="mt-3 w-full cursor-pointer font-medium text-teal-700 underline hover:text-teal-900"
          onClick={goToDoctors}
        >
          Back to doctors
        </button>
      </form>
    </section>
  )
}

export default CreateSlots