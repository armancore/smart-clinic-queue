import { useEffect, useState } from 'react'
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
      <main className="flex min-h-screen items-center justify-center bg-gray-100 p-4">
        <div className="w-full max-w-md rounded-xl bg-white p-6 shadow">
          <h1 className="text-2xl font-bold break-words text-gray-900">Hello, {user.name}</h1>
          <p className="mt-1 mb-6 text-gray-600">You are logged in as {user.role}.</p>
          {error && (
            <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}
          <button
            type="button"
            className="w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </main>
    )
  }

  if (page === 'signup') {
    return <Signup onSignup={setUser} goToLogin={() => setPage('login')} />
  }

  return <Login onLogin={setUser} goToSignup={() => setPage('signup')} />
}

export default App