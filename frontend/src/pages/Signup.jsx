import { useState } from 'react'

const labelStyle = 'mb-1 block text-sm font-medium text-gray-700'
const inputStyle =
  'mb-4 w-full rounded-lg border border-gray-500 px-3 py-2 text-gray-900 focus:outline-2 focus:outline-teal-600'
const buttonStyle =
  'w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60'

function Signup({ onSignup, goToLogin }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault() // stop the page from reloading
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, email, password }),
      })
      const data = await res.json()

      if (res.ok) {
        onSignup(data) // the backend also logs the new patient in
      } else {
        setError(data.error)
        setLoading(false)
      }
    } catch {
      setError('Cannot reach the server. Please try again.')
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold break-words text-gray-900">Create an account</h1>
        <p className="mt-1 text-gray-600">Sign up as a patient to book appointments.</p>

        <form className="my-6" onSubmit={handleSubmit}>
          <label className={labelStyle} htmlFor="name">Full name</label>
          <input
            className={inputStyle}
            id="name"
            type="text"
            autoComplete="name"
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />

          <label className={labelStyle} htmlFor="phone">Mobile number (10 digits)</label>
          <input
            className={inputStyle}
            id="phone"
            type="tel"
            autoComplete="tel-national"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
          />

          <label className={labelStyle} htmlFor="email">Email</label>
          <input
            className={inputStyle}
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label className={labelStyle} htmlFor="password">Password (at least 8 characters)</label>
          <input
            className={inputStyle}
            id="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error && (
            <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}

          <button type="submit" className={buttonStyle} disabled={loading}>
            {loading ? 'Creating account...' : 'Sign up'}
          </button>
        </form>

        <p className="text-gray-600">
          Already have an account?{' '}
          <button
            type="button"
            className="cursor-pointer font-medium text-teal-700 underline hover:text-teal-900"
            onClick={goToLogin}
          >
            Log in
          </button>
        </p>
      </div>
    </main>
  )
}

export default Signup