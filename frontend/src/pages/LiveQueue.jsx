import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'

// What the patient should do now
function getMessage(queue) {
  if (queue.status === 'booked') {
    return 'Please check in at the desk when you arrive.'
  }
  if (queue.status === 'checked_in' && queue.ahead === 0) {
    return 'You are next. Please stay nearby.'
  }
  if (queue.status === 'checked_in') {
    return 'You are checked in. Please wait for your token.'
  }
  if (queue.status === 'called') {
    return 'It is your turn. Please go to the doctor.'
  }
  if (queue.status === 'no_show') {
    return 'You missed your time. If you are at the clinic, please talk to the desk.'
  }
  // Status comes like in_consultation, so show it as in consultation
  return `Status: ${queue.status.replace('_', ' ')}`
}

function LiveQueue({ appointment, goToAppointments }) {
  const [queue, setQueue] = useState(null)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [reloadCount, setReloadCount] = useState(0)

  // Get my place in the queue. Changing reloadCount runs this again
  useEffect(() => {
    let oldRequest = false

    async function loadQueue() {
      let newQueue = null

      try {
        const res = await fetch(`/api/appointments/${appointment.id}/queue`)
        if (res.ok) {
          newQueue = await res.json()
        }
      } catch {
        console.log('Could not load the queue')
      }

      // If a newer request was sent while waiting, do not show the old answer
      if (oldRequest) {
        return
      }
      if (newQueue) {
        setQueue(newQueue)
        setError('')
      } else {
        setError('Could not load the queue. Please try again.')
      }
    }

    loadQueue()

    return () => {
      oldRequest = true
    }
  }, [appointment.id, reloadCount])

  // The server tells us when any queue changes, then we load our data again
  useEffect(() => {
    const socket = io({ path: '/api/socket.io' })

    function reload() {
      setReloadCount((count) => count + 1)
    }

    socket.on('queue_changed', reload)

    // Also runs when the internet comes back, so we do not miss a change
    socket.on('connect', () => {
      setOffline(false)
      reload()
    })
    socket.on('disconnect', () => setOffline(true))
    socket.on('connect_error', () => setOffline(true))

    // Close the connection when the patient leaves this page
    return () => {
      socket.disconnect()
    }
  }, [])

  // Yellow if the patient missed their time, green for everything else
  const messageColor =
    queue && queue.status === 'no_show'
      ? 'bg-yellow-100 text-yellow-900'
      : 'bg-green-100 text-green-800'
  const isWaiting = queue && (queue.status === 'booked' || queue.status === 'checked_in')

  return (
    <section>
      <button
        type="button"
        className="mb-4 cursor-pointer font-medium text-teal-700 underline hover:text-teal-900"
        onClick={goToAppointments}
      >
        Back to my appointments
      </button>

      <h2 className="text-2xl font-bold break-words text-gray-900">{appointment.doctor_name}</h2>
      <p className="mb-4 text-gray-600">
        Live queue for {appointment.date}, {appointment.start_time} to {appointment.end_time}
      </p>

      {offline && (
        <p role="alert" className="mb-4 rounded-lg bg-yellow-100 px-3 py-2 text-sm text-yellow-900">
          Live updates stopped. These numbers may be old.
        </p>
      )}

      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {(offline || error) && (
        <button
          type="button"
          className="mb-4 cursor-pointer rounded-lg border border-teal-700 px-4 py-2 font-semibold text-teal-700 hover:bg-teal-50"
          onClick={() => setReloadCount(reloadCount + 1)}
        >
          Try again
        </button>
      )}

      {!queue && !error && <p className="text-gray-600">Loading the queue...</p>}

      {queue && (
        <>
          {/* role="status" makes screen readers say the new message */}
          <p
            role="status"
            className={`mb-4 rounded-lg px-3 py-2 font-semibold ${messageColor}`}
          >
            {getMessage(queue)}
          </p>

          <div className="grid grid-cols-2 gap-4 text-center">
            <div className="rounded-xl bg-white p-5 shadow">
              <p className="text-gray-600">Last called</p>
              <p className="text-4xl font-bold text-teal-700">{queue.called_token || '-'}</p>
            </div>
            <div className="rounded-xl bg-white p-5 shadow">
              <p className="text-gray-600">Your token</p>
              <p className="text-4xl font-bold text-gray-900">{queue.token}</p>
            </div>
          </div>

          {isWaiting && (
            <p className="mt-4 text-gray-600">Checked-in patients ahead of you: {queue.ahead}</p>
          )}
        </>
      )}
    </section>
  )
}

export default LiveQueue