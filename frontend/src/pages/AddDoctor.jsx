import { useState } from 'react'

const labelStyle = 'mb-1 block text-sm font-medium text-gray-700'
const inputStyle =
  'mb-4 w-full rounded-lg border border-gray-500 px-3 py-2 text-gray-900 focus:outline-2 focus:outline-teal-600'
const buttonStyle =
  'w-full cursor-pointer rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60'

function AddDoctor({ goToDoctors }) {
  const [form, setForm] = useState({
    name: '',
    speciality: '',
    fee_npr: '',
    work_start: '09:00',
    work_end: '17:00',
    phone: '',
    email: '',
    password: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Every input has a name, so one function can update all of them
  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  async function handleSubmit(event) {
    event.preventDefault() // stop the page from reloading
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/doctors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Inputs give text, but the backend needs the fee as a number
        body: JSON.stringify({ ...form, fee_npr: Number(form.fee_npr) }),
      })
      const data = await res.json()

      if (res.ok) {
        goToDoctors() // the new doctor will be in the list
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
    <section className="mx-auto max-w-md rounded-xl bg-white p-6 shadow">
      <h2 className="text-2xl font-bold text-gray-900">Add a doctor</h2>
      <p className="mt-1 text-gray-600">The doctor can log in with this email and password.</p>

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

        <label className={labelStyle} htmlFor="speciality">Speciality</label>
        <input
          className={inputStyle}
          id="speciality"
          name="speciality"
          type="text"
          maxLength={100}
          value={form.speciality}
          onChange={handleChange}
          required
        />

        <label className={labelStyle} htmlFor="fee_npr">Fee (Rs.)</label>
        <input
          className={inputStyle}
          id="fee_npr"
          name="fee_npr"
          type="number"
          min={0}
          max={100000}
          value={form.fee_npr}
          onChange={handleChange}
          required
        />

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelStyle} htmlFor="work_start">Starts at</label>
            <input
              className={inputStyle}
              id="work_start"
              name="work_start"
              type="time"
              value={form.work_start}
              onChange={handleChange}
              required
            />
          </div>
          <div>
            <label className={labelStyle} htmlFor="work_end">Ends at</label>
            <input
              className={inputStyle}
              id="work_end"
              name="work_end"
              type="time"
              value={form.work_end}
              onChange={handleChange}
              required
            />
          </div>
        </div>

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

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}

        <button type="submit" className={buttonStyle} disabled={loading}>
          {loading ? 'Adding doctor...' : 'Add doctor'}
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

export default AddDoctor