import { useEffect, useState } from 'react'

function Doctors() {
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Get the doctors from the backend when the page opens
  useEffect(() => {
    async function loadDoctors() {
      try {
        const res = await fetch('/api/doctors')
        if (!res.ok) {
          throw new Error('Request failed')
        }
        setDoctors(await res.json())
      } catch {
        setError('Could not load doctors. Please refresh the page.')
      }
      setLoading(false)
    }

    loadDoctors()
  }, [])

  return (
    <section>
      <h2 className="mb-4 text-2xl font-bold text-gray-900">Our doctors</h2>

      {loading && <p className="text-gray-600">Loading doctors...</p>}

      {error && (
        <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {!loading && !error && doctors.length === 0 && (
        <p className="text-gray-600">No doctors have been added yet.</p>
      )}

      <ul className="grid gap-4 sm:grid-cols-2">
        {doctors.map((doctor) => (
          <li key={doctor.id} className="rounded-xl bg-white p-5 shadow">
            <h3 className="text-lg font-semibold break-words text-gray-900">{doctor.name}</h3>
            <p className="mb-3 break-words text-teal-700">{doctor.speciality}</p>
            <p className="text-gray-600">Fee: Rs. {doctor.fee_npr}</p>
            <p className="text-gray-600">
              Hours: {doctor.work_start} to {doctor.work_end}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default Doctors