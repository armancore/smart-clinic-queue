import { useEffect, useState } from 'react'
import AddDoctor from './pages/AddDoctor.jsx'
import AddReceptionist from './pages/AddReceptionist.jsx'
import CreateSlots from './pages/CreateSlots.jsx'
import Desk from './pages/Desk.jsx'
import DoctorDay from './pages/DoctorDay.jsx'
import Doctors from './pages/Doctors.jsx'
import LiveQueue from './pages/LiveQueue.jsx'
import Login from './pages/Login.jsx'
import MyAppointments from './pages/MyAppointments.jsx'
import Signup from './pages/Signup.jsx'
import TimeSlots from './pages/TimeSlots.jsx'

function App() {
  const [user, setUser] = useState(null)
  const [page, setPage] = useState('login')
  const [doctor, setDoctor] = useState(null) // the doctor the user clicked
  const [appointment, setAppointment] = useState(null) // for the live queue and changing the time
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState('')

  // When the page opens, check if the user is already logged in
  useEffect(() => {
    async function checkLogin() {
      try {
        const res = await fetch('/api/auth/me')
        if (res.ok) {
          handleLogin(await res.json())
        }
      } catch {
        console.log('Could not check login')
      }
      setChecking(false)
    }

    checkLogin()
  }, [])

  function handleLogin(newUser) {
    setUser(newUser)
    setPage('doctors')
  }

  function goToDoctors() {
    setPage('doctors')
  }

  function openDoctorPage(newPage, chosenDoctor) {
    setDoctor(chosenDoctor)
    setPage(newPage)
  }

  function openQueue(chosenAppointment) {
    setAppointment(chosenAppointment)
    setPage('live-queue')
  }

  function openChangeTime(chosenAppointment) {
    setAppointment(chosenAppointment)
    setPage('change-time')
  }

  async function handleLogout() {
    setError('')
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' })
      if (!res.ok) {
        throw new Error('Logout failed')
      }
      setUser(null)
      setPage('login')
    } catch {
      setError('Could not log out. Please try again.')
    }
  }

  if (checking) {
    return <p className="p-6 text-center text-gray-600">Loading...</p>
  }

  if (user) {
    return (
      <div className="min-h-screen bg-gray-100">
        <header className="bg-white shadow">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 p-4">
            <div className="min-w-0">
              <h1 className="font-bold break-words text-gray-900">Hello, {user.name}</h1>
              <p className="text-sm text-gray-600">You are logged in as {user.role}.</p>
            </div>
            <button
              type="button"
              className="shrink-0 cursor-pointer rounded-lg border border-teal-700 px-4 py-2 font-semibold text-teal-700 hover:bg-teal-50"
              onClick={handleLogout}
            >
              Log out
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-4xl p-4">
          {error && (
            <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}

          {page === 'add-doctor' && <AddDoctor goToDoctors={goToDoctors} />}
          {page === 'add-receptionist' && <AddReceptionist goToDoctors={goToDoctors} />}
          {page === 'desk' && <Desk doctor={doctor} goToDoctors={goToDoctors} />}
          {page === 'my-patients' && <DoctorDay doctor={user} goToDoctors={goToDoctors} />}
          {page === 'my-appointments' && (
            <MyAppointments
              goToDoctors={goToDoctors}
              onOpenQueue={openQueue}
              onChangeTime={openChangeTime}
            />
          )}
          {page === 'live-queue' && (
            <LiveQueue
              appointment={appointment}
              goToAppointments={() => setPage('my-appointments')}
            />
          )}
          {page === 'create-slots' && <CreateSlots doctor={doctor} goToDoctors={goToDoctors} />}
          {page === 'time-slots' && (
            <TimeSlots doctor={doctor} canBook={user.role === 'patient'} goBack={goToDoctors} />
          )}
          {page === 'change-time' && (
            <TimeSlots
              doctor={{ id: appointment.doctor_id, name: appointment.doctor_name }}
              appointment={appointment}
              canBook
              goBack={() => setPage('my-appointments')}
            />
          )}

          {page === 'doctors' && (
            <>
              {/* The backend also checks the role, so hiding a button is not the only protection */}
              {user.role === 'admin' && (
                <div className="mb-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
                    onClick={() => setPage('add-doctor')}
                  >
                    Add doctor
                  </button>
                  <button
                    type="button"
                    className="cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
                    onClick={() => setPage('add-receptionist')}
                  >
                    Add receptionist
                  </button>
                </div>
              )}
              {user.role === 'patient' && (
                <button
                  type="button"
                  className="mb-4 cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
                  onClick={() => setPage('my-appointments')}
                >
                  My appointments
                </button>
              )}
              {user.role === 'doctor' && (
                <button
                  type="button"
                  className="mb-4 cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
                  onClick={() => setPage('my-patients')}
                >
                  My patients today
                </button>
              )}
              <Doctors
                isAdmin={user.role === 'admin'}
                isStaff={user.role === 'admin' || user.role === 'receptionist'}
                onSeeTimes={(chosenDoctor) => openDoctorPage('time-slots', chosenDoctor)}
                onCreateSlots={(chosenDoctor) => openDoctorPage('create-slots', chosenDoctor)}
                onOpenDesk={(chosenDoctor) => openDoctorPage('desk', chosenDoctor)}
              />
            </>
          )}
        </main>
      </div>
    )
  }

  if (page === 'signup') {
    return <Signup onSignup={handleLogin} goToLogin={() => setPage('login')} />
  }

  return <Login onLogin={handleLogin} goToSignup={() => setPage('signup')} />
}

export default App