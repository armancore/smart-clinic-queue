import { useEffect, useState } from 'react'
import AddDoctor from './pages/AddDoctor.jsx'
import Doctors from './pages/Doctors.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'

function App() {
  const [user, setUser] = useState(null)
  const [page, setPage] = useState('login')
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState('')

  // When the page opens, check if the user is already logged in
  useEffect(() => {
    async function checkLogin() {
      try {
        const res = await fetch('/api/auth/me')
        if (res.ok) {
          setUser(await res.json())
        }
      } catch {
        console.log('Could not check login')
      }
      setChecking(false)
    }

    checkLogin()
  }, [])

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

          {page === 'add-doctor' ? (
            <AddDoctor goToDoctors={() => setPage('doctors')} />
          ) : (
            <>
              {/* The backend also checks that only an admin can add a doctor */}
              {user.role === 'admin' && (
                <button
                  type="button"
                  className="mb-4 cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
                  onClick={() => setPage('add-doctor')}
                >
                  Add doctor
                </button>
              )}
              <Doctors />
            </>
          )}
        </main>
      </div>
    )
  }

  if (page === 'signup') {
    return <Signup onSignup={setUser} goToLogin={() => setPage('login')} />
  }

  return <Login onLogin={setUser} goToSignup={() => setPage('signup')} />
}

export default App