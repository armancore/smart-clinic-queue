import { useEffect, useState } from 'react'

// Today's date in Nepal. The sv-SE format gives 2026-12-28
function getToday() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kathmandu' })
}

function MyAppointments({ goToDoctors, onOpenQueue, onChangeTime }) {
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')

  // Get my appointments from the backend when the page opens
  useEffect(() => {
    async function loadAppointments() {
      try {
        const res = await fetch('/api/appointments')
        if (!res.ok) {
          throw new Error('Request failed')
        }
        setAppointments(await res.json())
      } catch {
        setLoadError('Could not load your appointments. Please try again.')
      }
      setLoading(false)
    }

    loadAppointments()
  }, [])

  async function handleCancel(appointment) {
    const sure = window.confirm(`Cancel your appointment with ${appointment.doctor_name}?`)
    if (!sure) {
      return
    }

    setCancelError('')
    setCancelling(true)

    try {
      const res = await fetch(`/api/appointments/${appointment.id}/cancel`, { method: 'POST' })

      if (res.ok) {
        // Change only the cancelled appointment in the list
        setAppointments(
          appointments.map((item) =>
            item.id === appointment.id ? { ...item, status: 'cancelled', can_cancel: false } : item,
          ),
        )
      } else {
        const data = await res.json()
        setCancelError(data.error)
      }
    } catch {
      setCancelError('Cannot reach the server. Please try again.')
    }
    setCancelling(false)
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

      <h2 className="mb-4 text-2xl font-bold text-gray-900">My appointments</h2>

      {loading && <p className="text-gray-600">Loading appointments...</p>}

      {loadError && (
        <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
          {loadError}
        </p>
      )}

      {cancelError && (
        <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
          {cancelError}
        </p>
      )}

      {!loading && !loadError && appointments.length === 0 && (
        <p className="text-gray-600">You have no appointments yet.</p>
      )}

      <ul className="grid gap-4 sm:grid-cols-2">
        {appointments.map((appointment) => (
          <li key={appointment.id} className="rounded-xl bg-white p-5 shadow">
            <h3 className="text-lg font-semibold break-words text-gray-900">{appointment.doctor_name}</h3>
            <p className="mb-3 break-words text-teal-700">{appointment.speciality}</p>
            <p className="font-semibold text-gray-900">Token number: {appointment.token}</p>
            <p className="text-gray-600">Date: {appointment.date}</p>
            <p className="text-gray-600">
              Time: {appointment.start_time} to {appointment.end_time}
            </p>
            {/* Status comes like no_show, so show it as no show */}
            <p className="text-gray-600">Status: {appointment.status.replace('_', ' ')}</p>

            {/* The server makes the PDF, and the browser downloads it */}
            {appointment.status !== 'cancelled' && (
              <a
                className="mt-2 block w-fit font-medium text-teal-700 underline hover:text-teal-900"
                href={`/api/appointments/${appointment.id}/slip`}
                aria-label={`Download slip for token ${appointment.token}, ${appointment.date}`}
                download
              >
                Download slip
              </a>
            )}

            {/* The queue only moves on the day of the appointment */}
            {appointment.date === getToday() && appointment.status !== 'cancelled' && (
              <button
                type="button"
                className="mt-4 mr-3 cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
                onClick={() => onOpenQueue(appointment)}
              >
                Live queue
              </button>
            )}

            {/* The time can be changed as long as the booking can be cancelled */}
            {appointment.can_cancel && (
              <button
                type="button"
                className="mt-4 mr-3 cursor-pointer rounded-lg border border-teal-700 px-4 py-2 font-semibold text-teal-700 hover:bg-teal-50 disabled:cursor-wait disabled:opacity-60"
                onClick={() => onChangeTime(appointment)}
                disabled={cancelling}
              >
                Change time
              </button>
            )}

            {appointment.can_cancel && (
              <button
                type="button"
                className="mt-4 cursor-pointer rounded-lg border border-red-700 px-4 py-2 font-semibold text-red-700 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                onClick={() => handleCancel(appointment)}
                disabled={cancelling}
              >
                Cancel appointment
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default MyAppointments