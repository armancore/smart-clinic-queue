import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'

const mainButton =
  'cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60'
const lightButton =
  'cursor-pointer rounded-lg border border-teal-700 px-4 py-2 font-semibold text-teal-700 hover:bg-teal-50 disabled:cursor-wait disabled:opacity-60'

// "doctor" is the logged-in user
function DoctorDay({ doctor, goToDoctors }) {
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const [offline, setOffline] = useState(false)
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // Get my patients for today. Changing reloadCount runs this again
  useEffect(() => {
    let oldRequest = false

    async function loadPatients() {
      let newPatients = null

      try {
        const res = await fetch('/api/doctor/patients')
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
  }, [reloadCount])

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

    // Close the connection when the doctor leaves this page
    return () => {
      socket.disconnect()
    }
  }, [doctor.id])

  // action is 'start' or 'finish'
  async function changeVisit(patient, action) {
    setMessage('')
    setError('')
    setWorking(true)

    try {
      const res = await fetch(`/api/doctor/appointments/${patient.id}/${action}`, {
        method: 'POST',
      })
      if (res.ok) {
        const text = action === 'start' ? 'Started' : 'Finished'
        setMessage(`${text} token ${patient.token}, ${patient.patient_name}.`)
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

  return (
    <section>
      <button
        type="button"
        className="mb-4 cursor-pointer font-medium text-teal-700 underline hover:text-teal-900"
        onClick={goToDoctors}
      >
        Back to doctors
      </button>

      <h2 className="mb-4 text-2xl font-bold text-gray-900">My patients today</h2>

      <button type="button" className={`mb-4 ${lightButton}`} onClick={reload} disabled={working}>
        Refresh list
      </button>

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
        <p className="text-gray-600">You have no patients today.</p>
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
              <p className="text-gray-600">{patient.start_time || 'Walk-in'}</p>
              {/* Status comes like in_consultation, so show it as in consultation */}
              <p className="text-teal-700">Status: {patient.status.replace('_', ' ')}</p>
            </div>

            {patient.status === 'called' && (
              <button
                type="button"
                className={mainButton}
                onClick={() => changeVisit(patient, 'start')}
                disabled={working}
              >
                Start
              </button>
            )}
            {patient.status === 'in_consultation' && (
              <button
                type="button"
                className={mainButton}
                onClick={() => changeVisit(patient, 'finish')}
                disabled={working}
              >
                Finish
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default DoctorDay