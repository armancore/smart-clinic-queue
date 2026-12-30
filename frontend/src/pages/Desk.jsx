import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'

const mainButton =
  'cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60'
const lightButton =
  'cursor-pointer rounded-lg border border-teal-700 px-4 py-2 font-semibold text-teal-700 hover:bg-teal-50 disabled:cursor-wait disabled:opacity-60'
const labelStyle = 'mb-1 block text-sm font-medium text-gray-700'
const inputStyle =
  'w-full rounded-lg border border-gray-500 px-3 py-2 text-gray-900 focus:outline-2 focus:outline-teal-600'

const emptyForm = { name: '', phone: '' }

function Desk({ doctor, goToDoctors }) {
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const [offline, setOffline] = useState(false)
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [form, setForm] = useState(emptyForm) // the walk-in patient

  // Get today's patients. Changing reloadCount runs this again
  useEffect(() => {
    let oldRequest = false

    async function loadPatients() {
      let newPatients = null

      try {
        const res = await fetch(`/api/desk/doctors/${doctor.id}`)
        if (res.ok) {
          newPatients = await res.json()
        }
      } catch {
        console.log('Could not load patients')
      }

      // If a newer request was sent while waiting, do not show the old answer
      if (oldRequest) {
        return
      }
      if (newPatients) {
        setPatients(newPatients)
        setLoadError('')
      } else {
        setLoadError('Could not load patients. Please refresh the list.')
      }
      setLoading(false)
    }

    loadPatients()

    return () => {
      oldRequest = true
    }
  }, [doctor.id, reloadCount])

  function reload() {
    setReloadCount((count) => count + 1)
  }

  // The server tells us when a queue changes, then we load the list again
  useEffect(() => {
    const socket = io({ path: '/api/socket.io' })

    socket.on('queue_changed', (event) => {
      if (event.doctor_id === doctor.id) {
        reload()
      }
    })

    // Also runs when the internet comes back, so we do not miss a change
    socket.on('connect', () => {
      setOffline(false)
      reload()
    })
    socket.on('disconnect', () => setOffline(true))
    socket.on('connect_error', () => setOffline(true))

    // Close the connection when the receptionist leaves this page
    return () => {
      socket.disconnect()
    }
  }, [doctor.id])

  async function handleCheckIn(patient) {
    setMessage('')
    setError('')
    setWorking(true)

    try {
      const res = await fetch(`/api/desk/appointments/${patient.id}/check-in`, { method: 'POST' })
      if (res.ok) {
        setMessage(`Token ${patient.token}, ${patient.patient_name} is checked in.`)
      } else {
        const data = await res.json()
        setError(data.error)
      }
    } catch {
      setError('Cannot reach the server. Please try again.')
    }
    setWorking(false)
    reload()
  }

  // The patient came late, so they go back to the queue
  async function handleUndo(patient) {
    setMessage('')
    setError('')
    setWorking(true)

    try {
      const res = await fetch(`/api/desk/appointments/${patient.id}/undo-no-show`, {
        method: 'POST',
      })
      if (res.ok) {
        setMessage(`Token ${patient.token}, ${patient.patient_name} is back in the queue.`)
      } else {
        const data = await res.json()
        setError(data.error)
      }
    } catch {
      setError('Cannot reach the server. Please try again.')
    }
    setWorking(false)
    reload()
  }

  async function handleCallNext() {
    setMessage('')
    setError('')
    setWorking(true)

    try {
      const res = await fetch(`/api/desk/doctors/${doctor.id}/call-next`, { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        setMessage(`Now calling token ${data.token}, ${data.patient_name}.`)
      } else {
        setError(data.error)
      }
    } catch {
      setError('Cannot reach the server. Please try again.')
    }
    setWorking(false)
    reload()
  }

  // Both inputs have a name, so one function can update them
  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  // Add a patient who came without a booking
  async function handleAddWalkIn(event) {
    event.preventDefault() // stop the page from reloading
    setMessage('')
    setError('')
    setWorking(true)

    try {
      const res = await fetch(`/api/desk/doctors/${doctor.id}/walk-ins`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (res.ok) {
        setMessage(`${form.name} was added with token ${data.token}.`)
        setForm(emptyForm)
      } else {
        setError(data.error)
      }
    } catch {
      setError('Cannot reach the server. Please try again.')
    }
    setWorking(false)
    reload()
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
      <p className="mb-4 text-gray-600">Today&apos;s patients</p>

      <div className="mb-4 flex flex-wrap gap-3">
        <button type="button" className={mainButton} onClick={handleCallNext} disabled={working}>
          Call next
        </button>
        <button type="button" className={lightButton} onClick={reload} disabled={working}>
          Refresh list
        </button>
      </div>

      <form className="mb-4 rounded-xl bg-white p-4 shadow" onSubmit={handleAddWalkIn}>
        <h3 className="mb-3 font-semibold text-gray-900">Add a walk-in patient</h3>
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelStyle} htmlFor="name">Full name</label>
            <input
              className={inputStyle}
              id="name"
              name="name"
              type="text"
              autoComplete="off"
              maxLength={100}
              value={form.name}
              onChange={handleChange}
              required
            />
          </div>
          <div>
            <label className={labelStyle} htmlFor="phone">Mobile number (10 digits)</label>
            <input
              className={inputStyle}
              id="phone"
              name="phone"
              type="tel"
              autoComplete="off"
              value={form.phone}
              onChange={handleChange}
              required
            />
          </div>
        </div>
        <button type="submit" className={lightButton} disabled={working}>
          Add walk-in
        </button>
      </form>

      {message && (
        <p role="status" className="mb-4 rounded-lg bg-green-100 px-3 py-2 break-words text-green-800">
          {message}
        </p>
      )}

      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {offline && (
        <p role="alert" className="mb-4 rounded-lg bg-yellow-100 px-3 py-2 text-sm text-yellow-900">
          Live updates stopped. Click Refresh list to see changes.
        </p>
      )}

      {loadError && (
        <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
          {loadError}
        </p>
      )}

      {loading && <p className="text-gray-600">Loading patients...</p>}

      {!loading && !loadError && patients.length === 0 && (
        <p className="text-gray-600">No patients for this doctor today.</p>
      )}

      <ul className="grid gap-3">
        {patients.map((patient) => (
          <li
            key={patient.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow"
          >
            <div className="min-w-0">
              <h3 className="font-semibold break-words text-gray-900">
                Token {patient.token}: {patient.patient_name}
              </h3>
              <p className="text-gray-600">
                {patient.start_time ? `${patient.start_time} to ${patient.end_time}` : 'Walk-in'}, phone{' '}
                {patient.phone}
              </p>
              {/* Status comes like checked_in, so show it as checked in */}
              <p className="text-teal-700">Status: {patient.status.replace('_', ' ')}</p>
            </div>

            {patient.status === 'booked' && (
              <button
                type="button"
                className={lightButton}
                onClick={() => handleCheckIn(patient)}
                disabled={working}
              >
                Check in
              </button>
            )}
            {patient.status === 'no_show' && (
              <button
                type="button"
                className={lightButton}
                onClick={() => handleUndo(patient)}
                disabled={working}
              >
                Undo no-show
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default Desk