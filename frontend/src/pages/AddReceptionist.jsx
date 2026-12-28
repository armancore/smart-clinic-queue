import { useState } from 'react'

const labelStyle = 'mb-1 block text-sm font-medium text-gray-700'
const inputStyle =
  'mb-4 w-full rounded-lg border border-gray-500 px-3 py-2 text-gray-900 focus:outline-2 focus:outline-teal-600'
const buttonStyle =
  'w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60'

const emptyForm = { name: '', phone: '', email: '', password: '' }

function AddReceptionist({ goToDoctors }) {
  const [form, setForm] = useState(emptyForm)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Every input has a name, so one function can update all of them
  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  async function handleSubmit(event) {
    event.preventDefault() // stop the page from reloading
    setMessage('')
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/receptionists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()

      if (res.ok) {
        setMessage(`${form.name} was added and can log in now.`)
        setForm(emptyForm)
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
      <h2 className="text-2xl font-bold text-gray-900">Add a receptionist</h2>
      <p className="mt-1 text-gray-600">The receptionist can log in with this email and password.</p>

      <form className="mt-6" onSubmit={handleSubmit}>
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

        <label className={labelStyle} htmlFor="email">Email</label>
        <input
          className={inputStyle}
          id="email"
          name="email"
          type="email"
          autoComplete="off"
          value={form.email}
          onChange={handleChange}
          required
        />

        <label className={labelStyle} htmlFor="password">Password (at least 8 characters)</label>
        <input
          className={inputStyle}
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          value={form.password}
          onChange={handleChange}
          required
        />

        {message && (
          <p
            role="status"
            className="mb-4 rounded-lg bg-green-100 px-3 py-2 text-sm break-words text-green-800"
          >
            {message}
          </p>
        )}

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}

        <button type="submit" className={buttonStyle} disabled={loading}>
          {loading ? 'Adding receptionist...' : 'Add receptionist'}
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

export default AddReceptionist